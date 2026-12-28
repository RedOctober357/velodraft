use super::*;
use base64::{Engine, engine::general_purpose::STANDARD};
use std::io::Cursor;
use velodraft::feedback::Context;
fn sample() -> Payload {
    let mut raw = vec![];
    let mut enc = png::Encoder::new(&mut raw, 144, 96);
    enc.set_color(png::ColorType::Rgba);
    enc.add_text_chunk("Title".into(), "excluded metadata".into())
        .unwrap();
    let mut writer = enc.write_header().unwrap();
    writer
        .write_image_data(&[29, 62, 98, 255].repeat(144 * 96))
        .unwrap();
    writer.finish().unwrap();
    Payload {
        version: env!("CARGO_PKG_VERSION").into(),
        kind: "Idea".into(),
        sender: String::new(),
        note: "Synthetic delivery test. No action required.".into(),
        expected: "Confirm receipt, then close.".into(),
        priority: false,
        ai: true,
        image: Some(STANDARD.encode(raw)),
        context: Some(Context {
            area: "Notching".into(),
            tool: "Top tube".into(),
            units: "mm".into(),
            end: "B".into(),
            scale: 150,
        }),
    }
}
fn store() -> (tempfile::TempDir, Store) {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("Feedback workbench");
    (temp, Store { root: path })
}
#[test]
fn marked_crop_only() {
    let mut p = sample();
    picture::normalize(&mut p).unwrap();
    let bytes = STANDARD.decode(p.image.as_ref().unwrap()).unwrap();
    assert!(!bytes.windows(8).any(|w| w == b"excluded"));
    let mut reader = png::Decoder::new(Cursor::new(bytes)).read_info().unwrap();
    assert_eq!(reader.info().color_type, png::ColorType::Rgb);
    let mut pixels = vec![0; reader.output_buffer_size().unwrap()];
    reader.next_frame(&mut pixels).unwrap();
    assert_eq!(pixels, [29, 62, 98].repeat(144 * 96));
    assert!(picture::clean(&[0; 60]).is_err());
    assert!(picture::clean(&[137, 80, 78, 71, 13, 10, 26, 10]).is_err())
}
#[test]
fn optional_credit_round_trip() {
    let (_temp, db) = store();
    let mut p = sample();
    p.sender = "  Atelier · River  ".into();
    let v = db.save(&json!({"payload":p})).unwrap();
    assert_eq!(v["report"]["sender"], "Atelier · River");
    assert_eq!(
        db.read(id(&v["report"]).unwrap()).unwrap().payload.sender,
        "Atelier · River"
    );
    for bad in [
        "x\ny".to_owned(),
        "x\u{202e}y".to_owned(),
        "x".repeat(65),
        "🚲".repeat(33),
    ] {
        p.sender = bad;
        assert!(db.save(&json!({"payload":p})).is_err());
    }
    p.sender = "   ".into();
    let clean = db.save(&json!({"payload":p})).unwrap();
    assert!(clean["payload"].get("sender").is_none());
}
#[test]
fn draft_round_trip_and_lock() {
    let (_d, db) = store();
    let v = db.save(&json!({"payload":sample()})).unwrap();
    let id = id(&v["report"]).unwrap();
    assert!(db.read("../../arbitrary").is_err());
    assert_eq!(db.list().unwrap().0.len(), 1);
    assert!(db.read(id).unwrap().sealed.is_none());
    let lock = db.lock().unwrap();
    assert!(db.lock().is_err());
    drop(lock);
    let mut next = sample();
    next.note = "Updated".into();
    let args = json!({"id":id,"rev":1,"payload":next});
    let updated = db.save(&args).unwrap();
    assert_eq!(updated["report"]["rev"], 2);
    assert!(db.save(&args).is_err());
    assert!(db.delete(&json!({"id":id,"rev":2})).is_err());
    assert_eq!(db.read(id).unwrap().payload.note, "Updated");
    db.delete(&json!({"id":id,"rev":2,"confirmed":true}))
        .unwrap();
    assert_eq!(db.list().unwrap().0.len(), 0);
}
#[test]
fn human_only_draft_remembers_review_after_disk_reload() {
    let (_temp, db) = store();
    let v=db.save(&json!({"payload":sample(),"review":false})).unwrap();
    let key=id(&v["report"]).unwrap();
    assert_eq!(db.read(key).unwrap().summary()["ai"],false);
    assert!(!db.read(key).unwrap().payload.ai);
    assert!(db.read(key).unwrap().selected().is_err());
    db.save(&json!({"id":key,"rev":1,"payload":sample()})).unwrap();
    assert!(db.read(key).unwrap().selected().is_err());
    db.save(&json!({"id":key,"rev":2,"payload":sample(),"review":true})).unwrap();
    assert!(db.read(key).unwrap().review_allowed());
}
#[test]
fn archive_contains_no_receipt_and_honors_review_permission() {
    let (temp, db) = store();
    let mut p = sample();
    p.ai = false;
    p.sender = "Atelier Example".into();
    let v = db.save(&json!({"payload":p})).unwrap();
    let id = id(&v["report"]).unwrap();
    let mut r = db.read(id).unwrap();
    r.sealed = Some("test-placeholder".into());
    let zip = archive::export(vec![Selected {
        id: r.id.clone(),
        created: 0,
        state: "Local".into(),
        payload: r.payload.clone(),
    }])
    .unwrap();
    assert!(r.selected().is_err());
    let bytes = STANDARD.decode(zip["base64"].as_str().unwrap()).unwrap();
    assert!(
        !bytes
            .windows(16)
            .any(|w| w == b"test-placeholder" || w == id[..16].as_bytes())
    );
    let path = temp.path().join("sample.zip");
    std::fs::write(&path, bytes).unwrap();
    let report = db.import(&path).unwrap();
    assert_eq!(report["payload"]["note"], p.note);
    assert!(report["payload"].get("sender").is_none());
    assert_eq!(report["payload"]["ai"], false);
    let key = report["report"]["id"].as_str().unwrap();
    assert!(db.read(key).unwrap().selected().is_err());
    assert!(
        db.deliver(&json!({"id":key,"rev":1,"confirmed":true}))
            .is_err()
    )
}
#[test]
fn local_status_and_notification() {
    let (_d, db) = store();
    let draft = db.save(&json!({"payload":sample()})).unwrap();
    let key = id(&draft["report"]).unwrap();
    assert!(!db.alerts(None).unwrap());
    db.alerts(Some(true)).unwrap();
    assert!(db.alerts(None).unwrap());
    let mut r = db.read(key).unwrap();
    let mut receipt = Receipt {
        id: r.id.clone(),
        state: "Reviewed".into(),
        created: r.created,
        updated: r.changed,
        removed: None,
        release: None,
    };
    assert!(r.apply(receipt.clone(), false));
    assert!(!r.unread);
    receipt.state = "Released".into();
    receipt.release = Some("1.0.0".into());
    assert!(r.apply(receipt.clone(), true));
    assert!(r.unread);
    assert!(!r.apply(receipt, true));
    db.write(&r, false).unwrap();
    db.mark_read(key).unwrap();
    assert!(!db.read(key).unwrap().unread);
}
#[test]
#[ignore = "Explicit maintainer release check. Sends and removes one synthetic report in the real service and mirrors a closed tracking issue."]
#[cfg(windows)]
fn published_feedback_roundtrip() {
    let (_d, db) = store();
    let v = db.save(&json!({"payload":sample()})).unwrap();
    let code = id(&v["report"]).unwrap();
    println!("Synthetic delivery {}", code);
    let before = db.read(code).unwrap();
    assert!(before.sealed.is_none());
    let delivered = db
        .deliver(&json!({"id":code,"rev":1,"confirmed":true}))
        .unwrap();
    assert_eq!(delivered["report"]["state"], "New");
    // This test never calls desktop sync. Verify hosted delivery before
    // a receipt retry or an inbox refresh could wake the fallback queue.
    let wait_for = |state: &str| {
        for _ in 0..30 {
            let (r, payload) = remote::read_owner(code).unwrap();
            assert_eq!(sample().note, payload.note);
            assert!(payload.image.is_some());
            if r["issue"].is_number() && r["trackerPending"] == false && r["state"] == state {
                println!("Automatic tracker issue {} at {state}", r["issue"]);
                return r;
            }
            std::thread::sleep(std::time::Duration::from_millis(1250));
        }
        panic!("Private tracker did not reach {state}. Inspect this synthetic report in the inbox.")
    };
    let r = wait_for("New");
    let record = db.read(code).unwrap();
    let same = remote::send(&record).unwrap();
    assert_eq!(record.remote.as_ref(), Some(&same));
    let first = remote::owner("set", &json!({"id":code,"rev":r["rev"],"state":"Fixed"})).unwrap();
    assert_eq!(wait_for("Fixed")["issue"], r["issue"]);
    assert_eq!(
        db.refresh(code, "status", true).unwrap()["report"]["unread"],
        true
    );
    assert_eq!(
        db.refresh(code, "reopen", false).unwrap()["report"]["state"],
        "Reopened"
    );
    let reopened = wait_for("Reopened");
    assert_eq!(reopened["issue"], r["issue"]);
    assert_ne!(first["rev"], reopened["rev"]);
    remote::owner(
        "set",
        &json!({"id":code,"rev":reopened["rev"],"state":"Closed"}),
    )
    .unwrap();
    assert_eq!(wait_for("Closed")["issue"], r["issue"]);
    assert_eq!(
        db.refresh(code, "status", false).unwrap()["report"]["state"],
        "Closed"
    );
    assert!(db.refresh(code, "remove", false).unwrap()["report"]["removed"].is_number());
    assert!(remote::read_owner(code).is_err());
    println!("Hosted sync, receipt retry, reopen, closure and removal confirmed")
}

#[test]
#[ignore = "Explicit recheck of a previously closed synthetic issue"]
fn published_sync_retry() {
    let id = std::env::var("VELODRAFT_TEST_RECEIPT").unwrap();
    let items = list_owner().unwrap();
    let target = items["items"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| {
            v["id"] == id
                && v["state"] == "Closed"
                && v["removed"].is_number()
                && v["issue"].is_number()
        })
        .unwrap();
    let sync = github::sync(std::slice::from_ref(target)).unwrap();
    assert_eq!(sync["links"][0]["issue"], target["issue"]);
}

#[test]
fn rejected_edits_and_relaunch_keep_receipt_separate() {
    let (_tmp, db) = store();
    let mut note = sample();
    note.image = None;
    note.context = None;
    note.ai = false;
    let saved = db.save(&json!({"payload":note})).unwrap();
    let key = id(&saved["report"]).unwrap();
    let mut old = db.read(key).unwrap();
    old.payload.version = "1.0.0-rc.20".into();
    db.write(&old, false).unwrap();
    let bad = json!({"id":key,"rev":1,"payload":{"kind":"Bug","note":"invalid"}});
    assert!(db.save(&bad).is_err());
    let held = db.lock().unwrap();
    assert!(db.save(&json!({"id":key,"rev":1,"payload":note})).is_err());
    drop(held);
    let reopened = Store {
        root: db.root.clone(),
    };
    let original = reopened.read(key).unwrap();
    assert_eq!(original.payload.note, note.note);
    let edited = reopened
        .save(&json!({"id":key,"rev":1,"payload":note}))
        .unwrap();
    assert_eq!(edited["payload"]["version"], "1.0.0-rc.20");
    assert!(!edited["report"]["sent"].as_bool().unwrap());
    let mut pending = reopened.read(key).unwrap();
    pending.sealed = Some("unconfirmed".into());
    reopened.write(&pending, false).unwrap();
    assert!(db.save(&json!({"id":key,"rev":2,"payload":note})).is_err());
    assert_eq!(db.read(key).unwrap().summary()["state"], "Unconfirmed");
    let broken = reopened
        .root
        .join("Notes")
        .join(format!("{}.json", "c".repeat(32)));
    std::fs::write(&broken, b"{").unwrap();
    let (rows, skipped) = reopened.list().unwrap();
    assert_eq!((rows.len(), skipped), (1, 1));
    assert_eq!(std::fs::read(&broken).unwrap(), b"{");
    assert!(!rows[0].to_string().contains("unconfirmed"));
}
#[test]
fn no_send_in_test_or_without_confirmation() {
    let (_tmp, db) = store();
    let mut desk = Inbox {
        store: db,
        share: Review::default(),
        testing: true,
    };
    let saved = desk
        .run("feedbackSave", &json!({"payload":sample()}), None)
        .unwrap();
    let key = id(&saved["report"]).unwrap();
    for op in [
        "feedbackSend",
        "feedbackPoll",
        "feedbackRemote",
        "feedbackResolve",
        "feedbackErase",
        "feedbackInspect",
        "feedbackInbox",
        "feedbackSync",
        "feedbackIssue",
    ] {
        assert!(
            desk.run(
                op,
                &json!({"id":key,"ids":[key],"confirmed":true,"rev":1}),
                None
            )
            .is_err()
        );
    }
    assert!(desk.store.deliver(&json!({"id":key,"rev":1})).is_err());
    assert!(desk.store.read(key).unwrap().sealed.is_none());
}
#[test]
#[ignore = "Read-only release metadata check against the official GitHub repository"]
fn published_release_guard() {
    github::verify_release("1.0.0-rc.22").unwrap();
    assert!(github::verify_release("1.0.0-rc.x").is_err());
}
