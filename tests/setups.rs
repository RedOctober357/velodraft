use serde_json::{Value, json};
use velodraft::{
    project::{new_bike, normalize, solve_doc, update},
    setups::{action, adopt},
};
fn bike() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}
fn ride(d: &Value, op: &str, n: &str) -> Value {
    action(d, &json!({"action":op,"name":n})).unwrap()
}
fn check_stays(original: &Value, changed: &Value) {
    let a = solve_doc(original).unwrap();
    let b = solve_doc(changed).unwrap();
    for id in ["tt", "dt", "st", "ht", "cs", "ss"] {
        if let (Some(t), Some(n)) = (a.tubes.get(id), b.tubes.get(id)) {
            assert!(
                (t.length - n.length).abs() < 1e-5,
                "{id} {} {}",
                t.length,
                n.length
            );
        }
    }
}
#[test]
fn older_forks_default_to_auto_independently_in_every_saved_setup() {
    let first = new_bike(&json!({"bike":"trail","choices":{"fork":"fox32sc-29-100-44"}})).unwrap();
    let mut older = ride(&ride(&first, "duplicate", "Short"), "duplicate", "Long");
    older["design"]["g"].as_object_mut().unwrap().remove("forkArch");
    for saved in older["setups"]["saved"].as_array_mut().unwrap() {
        saved["g"].as_object_mut().unwrap().remove("forkArch");
    }
    let restored = velodraft::project::parse_doc(&older.to_string(), "Earlier drawing").unwrap();
    assert_eq!(restored["design"]["g"]["forkArch"], "auto");
    assert!(restored["setups"]["saved"].as_array().unwrap().iter().all(|row| row["g"]["forkArch"]=="auto"));
    let changed = update(&restored, &json!({"g":{"forkArch":"front"}})).unwrap();
    let original = ride(&changed, "switch", "Original");
    assert_eq!(original["design"]["g"]["forkArch"], "auto");
    assert_eq!(original["design"]["g"]["forkModel"], "fox32sc");
    assert_eq!(ride(&original,"switch","Short")["design"]["g"]["forkArch"], "auto");
    let again = ride(&original, "switch", "Long");
    assert_eq!(again["design"]["g"]["forkArch"], "front");
    check_stays(&first,&again);
    let mut bad = original;
    bad["setups"]["saved"][0]["g"]["forkArch"] = json!("sideways");
    assert!(normalize(bad).is_err());
}

#[test]
fn locked_swaps_save_reopen_and_restore() {
    let first = update(&bike(), &json!({"weights":{"post":481,"frame":2300}})).unwrap();
    let d = ride(&first, "duplicate", "Park");
    assert_eq!(d["version"], 11);
    assert_eq!(d["setups"]["locked"], true);
    let alt=update(&d,&json!({"choices":{"rear":"mx25","fork":"lyrik150","crank":"xxwide","post":"v3-31.6-150"},"g":{"sag":33.},"weights":{"post":null,"frame":2450}})).unwrap();
    let on_disk = velodraft::project::parse_doc(&alt.to_string(), "Ride").unwrap();
    assert_eq!(on_disk, alt);
    let restore = ride(&on_disk, "switch", "Original");
    let a = solve_doc(&first).unwrap();
    let b = solve_doc(&restore).unwrap();
    for k in [
        "reach",
        "stack",
        "headAngle",
        "seatAngle",
        "wheelbase",
        "trail",
        "bbHeight",
        "forkAC",
        "saddleY",
        "barY",
        "pedalGround",
    ] {
        assert!((a.m[k] - b.m[k]).abs() < 1e-5, "{k}: {} {}", a.m[k], b.m[k])
    }
    assert_eq!(restore["design"]["weights"]["post"], 481.);
    assert_eq!(restore["design"]["weights"]["frame"], 2450.);
    assert_eq!(restore["hardware"]["choices"], first["hardware"]["choices"]);
    assert_ne!(a.m["bbHeight"], solve_doc(&alt).unwrap().m["bbHeight"]);
    let again = ride(&restore, "switch", "Park");
    assert_eq!(again["design"]["g"]["rearBsd"], 584.);
    assert!(again["design"]["weights"]["post"].is_null());
    check_stays(&first, &alt);
    check_stays(&first, &again);
}

#[test]
fn locked_pitch_follows_reordered_bag_geometry_in_patches_and_proposals() {
    let zipper = json!({"face":"outer","a":[20,300],"b":[90,300],"width":5,"color":"#222222"});
    let panel = json!({
        "kind":"custom","name":"Wedge","attachments":[],"zippers":[zipper],
        "points":[{"x":0,"y":150,"curve":[45,40,-40,-45]},{"x":200,"y":370},{"x":0,"y":340}]
    });
    let roll = json!({"kind":"bar","zippers":[zipper]});
    let base = update(&bike(), &json!({"bags":[{"kind":"top"},roll,panel]})).unwrap();
    let locked = ride(&base, "lock", "");
    let mut patch = json!({"choices":{"fork":"lyrik150"},"g":{"sag":33}});
    let mut candidate = update(&locked, &patch).unwrap();
    let old = &locked["design"]["bags"];
    let mut expected = candidate["design"]["bags"][2].clone();
    assert_ne!(expected["points"], old[2]["points"]);
    assert_ne!(expected["zippers"], old[2]["zippers"]);

    // Remove the first row, reverse the others and add an edited copy.
    // A newly anchored preset already knows how to follow its solved pose.
    let mut renamed = old[2].clone();
    renamed["name"] = json!("Wedge B");
    expected["name"] = renamed["name"].clone();
    let mut anchored = old[1].clone();
    anchored["zipperBasis"] = json!([540., 620., 0.]);
    let mut edited = old[2].clone();
    edited["points"][1]["x"] = json!(210.);
    edited["zippers"][0]["b"][0] = json!(95.);
    patch["bags"] = json!([renamed, anchored, edited]);
    candidate["design"]["bags"] = patch["bags"].clone();

    let applied = update(&locked, &patch).unwrap();
    let reviewed = adopt(&locked, &candidate).unwrap();
    let repeated = adopt(&locked, &applied).unwrap();
    for result in [applied, reviewed, repeated] {
        assert_eq!(
            result["design"]["bags"],
            json!([expected, anchored, edited])
        );
    }
}

#[test]
fn frame_edits_cannot_sneak_through_the_lock() {
    let d = ride(&bike(), "lock", "");
    for patch in [
        json!({"g":{"reach":470}}),
        json!({"g":{"hubWidth":157}}),
        json!({"choices":{"shell":"t47"}}),
        json!({"g":{"headAngle":69},"choices":{"fork":"lyrik150"}}),
        json!({"tubes":{"tt":{"wall":1.5}}}),
        json!({"linkage":{"layout":"horst"}}),
        json!({"mounts":[]}),
        json!({"g":{"stFirst":false}}),
    ] {
        assert!(update(&d, &patch).is_err(), "{patch}");
    }
    assert!(adopt(&d, &update(&bike(), &json!({"g":{"reach":470}})).unwrap()).is_err());
    let e = update(&d, &json!({"g":{"sag":10}})).unwrap();
    assert_eq!(e["design"]["g"]["sag"], 10.);
    check_stays(&e, &d);
    assert!(adopt(&d, &e).is_ok());
    let bare = ride(&e, "unlock", "");
    assert!(bare.get("setups").is_none());
    assert!(bare["version"].as_i64().unwrap() < 11);
    assert!(update(&bare, &json!({"g":{"reach":470}})).is_ok());
}
#[test]
fn retain_edited_frame_across_setup_changes() {
    let d = ride(&bike(), "duplicate", "Bike park");
    let d = update(&d, &json!({"choices":{"fork":"lyrik150"}})).unwrap();
    let custom = update(
        &ride(&d, "unlock", ""),
        &json!({"g":{"reach":476},"tubes":{"tt":{"wall":1.1}},"notes":"A revised front"}),
    )
    .unwrap();
    let other = ride(&custom, "switch", "Original");
    check_stays(&custom, &other);
    assert_eq!(other["notes"], custom["notes"]);
    assert_eq!(other["design"]["tubes"], custom["design"]["tubes"]);
    let mut corrupt = other.clone();
    corrupt["setups"]["saved"][0]["g"]["reach"] = json!(400.);
    assert!(normalize(corrupt).is_err());
    for bad in ["", "original", "bike park", "       ", "Two\nlines"] {
        assert!(action(&other, &json!({"action":"duplicate","name":bad})).is_err())
    }
    let x = ride(&other, "rename", "New trail");
    let y = ride(&x, "remove", "Bike park");
    assert_eq!(y["setups"]["saved"], json!([]));
}
#[test]
fn horst_sag_and_wheels_keep_the_links() {
    let d = update(&bike(), &json!({"linkage":{"layout":"horst"}})).unwrap();
    let e = ride(&d, "duplicate", "MX");
    let f = update(
        &e,
        &json!({"linkage":{"sag":23},"g":{"sag":30},"choices":{"rear":"mx25"}}),
    )
    .unwrap();
    check_stays(&d, &f);
    assert_eq!(f["design"]["linkage"]["sag"], 23.);
    let g = ride(&f, "switch", "Original");
    assert_eq!(g["design"]["linkage"]["sag"], d["design"]["linkage"]["sag"]);
    let a = solve_doc(&d).unwrap();
    let b = solve_doc(&g).unwrap();
    for k in [
        "saggedReach",
        "saggedHeadAngle",
        "saggedBbHeight",
        "rearTravel",
        "rearSag",
    ] {
        assert!((a.m[k] - b.m[k]).abs() < 1e-5, "{k}")
    }
    assert!(update(&g, &json!({"linkage":{"stroke":42}})).is_err());
}
#[test]
fn constrained_fit_and_catalog_angle_conventions() {
    for mode in ["hands", "bar", "wheelbase", "front", "top", "triangle"] {
        let d = update(&bike(), &json!({"g":{"frontMode":mode,"bbMode":"pedal"}})).unwrap();
        let e = ride(&d, "lock", "");
        let f = update(&e, &json!({"g":{"crank":161,"stem":90}})).unwrap();
        check_stays(&d, &f);
    }
    let e = ride(&bike(), "lock", "");
    let r =
        velodraft::build_trial::preview(&e, &json!({"choices":{"fork":"lyrik150","rear":"mx25"}}))
            .unwrap();
    let f = update(&e, &r["patch"]).unwrap();
    check_stays(&e, &f);
}

#[test]
fn only_reviewed_setup_names_reach_a_locked_drawing() {
    let d = ride(&bike(), "lock", "");
    let c = ride(&d, "duplicate", "MX");
    let n = update(&c, &json!({"choices":{"rear":"mx25","fork":"lyrik150"}})).unwrap();
    assert_eq!(adopt(&d, &n).unwrap()["setups"], d["setups"]);
    let apply = |v: &Value| action(&d, &json!({"action":"adopt","reviewed":true,"next":v}));
    let on = apply(&n).unwrap();
    assert_eq!(on["setups"], n["setups"]);
    assert_eq!(on["design"]["g"]["rearBsd"], 584.);
    check_stays(&d, &on);
    let off = ride(&n, "unlock", "");
    assert!(apply(&off).is_err());
    let e = ride(
        &update(&off, &json!({"g":{"reach":490}})).unwrap(),
        "lock",
        "",
    );
    assert!(apply(&e).is_err());
}
