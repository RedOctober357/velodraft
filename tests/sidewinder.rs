use serde_json::{Value, json};
use velodraft::{
    math::*,
    project::{new_bike, normalize, parse_doc, solve_doc, update},
    request,
};

fn stock(model: &str) -> Value {
    let d = new_bike(&json!({"bike":"trail"})).unwrap();
    update(&d, &json!({"framePart":{"slot":"yoke","id":model}})).unwrap()
}
fn near(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} expected {b}")
}
fn drive(d: &Value) -> velodraft::connections::Fit {
    solve_doc(d)
        .unwrap()
        .stay_joints
        .into_iter()
        .find(|f| f.spec.id == "cs" && f.spec.end == "B")
        .unwrap()
}

#[test]
fn the_plug_stays_square_to_the_spindle_for_all_eight_arms() {
    for (id, reach, drop, radius) in [
        ("cobra-v9", 95., 0., 19.05),
        ("cobra-v10", 95., 0., 19.05),
        ("cobra-v11", 101.35, 0., 25.4),
        ("cobra-v12", 0., 0., 25.4),
        ("cobra-v16", 116., 0., 19.05),
        ("cobra-v17", 122.35, 0., 25.4),
        ("cobra-v18", 99.488, 0., 0.),
        ("cobra-v19", 95., 6., 19.05),
    ] {
        let d = stock(id);
        assert_eq!(d["design"]["yokeModel"], id);
        let g = &d["design"]["g"];
        assert_eq!(g["yokeFixed"], true);
        let p = g["yokePitch"].as_f64().unwrap();
        let f = drive(&d);
        assert!(f.spec.draft);
        near(f.axis.dot(Z), 0.);
        near(f.axis.angle_to(-unit(-p)), 0.);
        near(f.yoke_axis.unwrap().distance(f.axis), 0.);
        near(f.stop.dot(f.axis.perp()), drop);
        if reach != 0. {
            near(f.stop.dot(f.axis), reach);
            near(f.tip.distance(f.stop), 6.);
        }
        let changed = update(
            &d,
            &json!({"g":{"csEndY":-23.,"csShift":12.,"csInset":-12.}}),
        )
        .unwrap();
        let q = drive(&changed);
        near(q.axis.distance(f.axis), 0.);
        near(q.stop.distance(f.stop), 0.);
        let rotated = update(&changed, &json!({"g":{"yokePitch":-13.75}})).unwrap();
        let t = drive(&rotated);
        near(t.axis.angle_to(-unit(13.75)), 0.);
        near(t.stop.dot(t.axis.perp()), drop);
        if radius != 0. {
            let matching=update(&rotated,&json!({"tubes":{"bb":{"h":2.*radius,"h2":2.*radius,"w":2.*radius,"w2":2.*radius}}})).unwrap();
            assert!(t.holds.iter().any(|h| h.contains("Stock miter")));
            assert!(
                !drive(&matching)
                    .holds
                    .iter()
                    .any(|h| h.contains("Stock miter"))
            );
        }
        let saved = normalize(rotated.clone()).unwrap();
        assert_eq!(saved["design"], rotated["design"]);
        let removed = update(&d, &json!({"framePart":{"slot":"yoke","id":"none"}})).unwrap();
        assert!(removed["design"].get("yokeModel").is_none());
    }
}

#[test]
fn imported_pairs_keep_the_measured_points_and_hand() {
    for pair in [false, true] {
        let xml = format!(
            r#"<properties>
    <entry key="FCD textfield">650</entry><entry key="Head angle">68</entry>
    <entry key="Chain stay trad wish yoke">2</entry>
    <entry key="Yoke type">COBRA_SIDEWINDER_V9</entry><entry key="SingleYokeX2">{pair}</entry>
    <entry key="CHAINSTAY_X">96.08</entry><entry key="CHAINSTAY_Z">51</entry>
    <entry key="CHAINSTAYASYMMETRIC">true</entry>
    <entry key="nCHAINSTAY_X">94</entry><entry key="nCHAINSTAY_Z">48</entry>
    <entry key="BB diameter">38.1</entry><entry key="yoke to BB">0</entry>
    </properties>"#
        );
        let d = parse_doc(&xml, "Import").unwrap();
        assert_eq!(d["hardware"]["choices"]["yoke"], "cobra-v9");
        assert_eq!(d["design"]["g"]["yokeDs"], !pair);
        let s = solve_doc(&d).unwrap();
        assert_eq!(s.stay_joints.len(), if pair { 2 } else { 1 });
        for f in &s.stay_joints {
            let left = f.spec.id == "csL";
            near(f.stop.z, if left { -48. } else { 51. });
            near(f.stop.side().len(), if left { 94. } else { 96.08 });
            near(f.axis.z, 0.);
            near(f.cut.distance(f.stop), 0.);
        }
        let unrelated = parse_doc(
            &xml.replace("COBRA_SIDEWINDER_V9", "SHOP_COBRA_SIDEWINDER_V9"),
            "Custom",
        )
        .unwrap();
        assert!(unrelated["design"].get("yokeModel").is_none());
        if pair {
            let plain = solve_doc(&unrelated).unwrap();
            for id in ["cs", "csL"] {
                near(s.tubes[id].b.distance(plain.tubes[id].b), 0.)
            }
        }
    }
}

#[test]
fn paired_arms_do_not_replace_measured_drive_or_left_joints() {
    let d = stock("cobra-v11");
    let mut contacts = d["design"]["stayJoints"].clone();
    contacts[0]["depth"] = json!(5.8);
    let customized = update(&d, &json!({"stayJoints":contacts})).unwrap();
    let pair = update(&customized, &json!({"g":{"yokeDs":false}})).unwrap();
    assert_eq!(pair["design"]["yokeModel"], "cobra-v11");
    assert_eq!(
        pair["design"]["stayJoints"][0],
        customized["design"]["stayJoints"][0]
    );
    assert_eq!(pair["design"]["stayJoints"][1]["id"], "csL");
    let single = update(&pair, &json!({"g":{"yokeDs":true}})).unwrap();
    assert_eq!(solve_doc(&single).unwrap().stay_joints.len(), 1);
    let again = update(&single, &json!({"g":{"yokeDs":false}})).unwrap();
    assert_eq!(again["design"]["stayJoints"], pair["design"]["stayJoints"]);
    let paired = update(
        &d,
        &json!({"framePart":{"slot":"yoke","id":"cobra-v16","bothSides":true}}),
    )
    .unwrap();
    assert_eq!(solve_doc(&paired).unwrap().stay_joints.len(), 2);
    assert!(
        update(
            &paired,
            &json!({"framePart":{"slot":"yoke","id":"cobra-v19","bothSides":true}})
        )
        .is_err()
    );
    assert!(update(&stock("cobra-v19"), &json!({"g":{"yokeDs":false}})).is_err());
}

#[test]
fn a_bad_approach_is_visible_and_never_passes_as_a_cut() {
    let d = stock("cobra-v19");
    let mut item = d["design"]["stayJoints"][0].clone();
    item["draft"] = json!(false);
    item["gap"] = json!(0.45);
    let edited = update(
        &d,
        &json!({"tubes":{"cs":{"bends":[]},"bb":{"h":38.1,"w":38.1,"h2":38.1,"w2":38.1}},
  "g":{"csInset":1.},"stayJoints":[item]}),
    )
    .unwrap();
    let f = drive(&edited);
    near(f.cut.distance(f.stop + f.axis * 0.45), 0.);
    near(f.axis.z, 0.);
    assert!(f.deviation > 1.);
    assert!(f.holds.iter().any(|h| h.contains("terminal straight")));
    assert!(!solve_doc(&edited).unwrap().tubes["cs"].pattern_ok);
    let trial = request("hardware_fit", &json!({"design":edited["design"]})).unwrap();
    near(trial["fits"][0]["deviation"].as_f64().unwrap(), f.deviation);
    let mut copy = edited.clone();
    copy["design"]["stayJoints"][0]["axis"] = json!({"elevation":4.,"splay":2.});
    let pinned = drive(&normalize(copy).unwrap());
    near(pinned.axis.z, sin(2.));
    near(pinned.yoke_axis.unwrap().z, 0.);
    assert!(pinned.notes.iter().any(|s| s.contains("Measured axis")));
}

#[test]
fn matching_the_stay_to_both_plugs_clears_the_angle_hold_without_moving_the_bb() {
    let d = update(
        &stock("cobra-v9"),
        &json!({"g":{"yokeDs":false},"tubes":{
            "bb":{"h":38.1,"w":38.1,"h2":38.1,"w2":38.1},
            "cs":{"bends":[],"h":19.,"w":19.,"h2":19.,"w2":19.,
            "wall":0.9,"wa":0.9,"wb":0.9,"la":0.,"lb":0.}}}),
    )
    .unwrap();
    let original = drive(&d);
    let mut joints = d["design"]["stayJoints"].clone();
    for j in joints.as_array_mut().unwrap() {
        j["draft"] = json!(false);
    }
    let inset = d["design"]["g"]["hubWidth"].as_f64().unwrap() / 2. - 53.;
    let matched = update(&d, &json!({"g":{"csInset":inset},"stayJoints":joints})).unwrap();
    let s = solve_doc(&matched).unwrap();
    assert_eq!(s.stay_joints.len(), 2);
    for f in &s.stay_joints {
        near(f.deviation, 0.);
        near(f.stop.side().distance(original.stop.side()), 0.);
        near(f.stop.z.abs(), 53.);
        near(f.axis.z, 0.);
        assert!(f.holds.is_empty(), "{:?}", f.holds);
    }
    let tilted = update(&matched, &json!({"g":{"csInset":inset-2.}})).unwrap();
    assert!(
        drive(&tilted)
            .holds
            .iter()
            .any(|s| s.contains("terminal straight"))
    );
    let wrong = update(
        &matched,
        &json!({"tubes":{"bb":{"h":40.,"h2":40.,"w":40.,"w2":40.}}}),
    )
    .unwrap();
    assert!(
        drive(&wrong)
            .holds
            .iter()
            .any(|s| s.contains("Stock miter"))
    );
}

#[test]
fn hood_landing_matches_the_stock_plug_only_if_it_reaches_the_flange() {
    let frame = new_bike(&json!({"bike":"trail"})).unwrap();
    let body = update(
        &frame,
        &json!({"framePart":{
            "slot":"dropout","id":"dso22","insert":"DR4137/DR4027"
        }}),
    )
    .unwrap();
    for model in ["cobra-v9", "cobra-v19"] {
        let stock = update(
            &body,
            &json!({"framePart":{
                "slot":"yoke","id":model,"bothSides":model=="cobra-v9"
            }}),
        )
        .unwrap();
        let doc = update(
            &stock,
            &json!({"tubes":{
                "bb":{"h":38.1,"w":38.1,"h2":38.1,"w2":38.1},
                "cs":{"h":19,"w":19,"h2":19,"w2":19,"wall":0.9,"wa":0.9,"wb":0.9,
                      "la":0,"lb":0,"mode":"points","bends":[]}
            }}),
        )
        .unwrap();
        let bent = update(
            &doc,
            &json!({"tubes":{"cs":{"bends":[
                {"at":27,"rise":2,"side":8,"radius":98},
                {"at":67,"rise":0,"side":-14,"radius":95}
            ]}}}),
        )
        .unwrap();
        let s = solve_doc(&bent).unwrap();
        for joint in s.stay_joints.iter().filter(|f| f.yoke_axis.is_some()) {
            let id = &joint.spec.id;
            assert!(joint.spec.axis.is_none());
            assert!(joint.deviation > 0.1);
            let trial = |d: &Value| {
                request(
                    "hardware_fit",
                    &json!({"design":d["design"],
                "landing":{"id":id,"matchYoke":true}}),
                )
            };
            assert!(trial(&doc).unwrap_err().contains("outside the hood"));
            let patch = trial(&bent).unwrap()["patch"].clone();
            let after = solve_doc(&update(&bent, &patch).unwrap()).unwrap();
            let aligned = after
                .stay_joints
                .iter()
                .find(|f| &f.spec.id == id && f.yoke_axis.is_some())
                .unwrap();
            near(aligned.deviation, 0.);
            near(aligned.stop.distance(joint.stop), 0.);
            near(aligned.axis.distance(joint.axis), 0.);
            assert!(aligned.spec.draft);
        }
    }
}

#[test]
fn earlier_drafts_keep_their_original_centers() {
    let mut doc = stock("cobra-v19");
    let g = &mut doc["design"]["g"];
    g["yokeLength"] = json!(95.102);
    g["yokeRise"] = json!(0.);
    g["yokeFixed"] = json!(false);
    doc["design"].as_object_mut().unwrap().remove("yokeModel");
    let before = drive(&doc);
    let saved = normalize(doc).unwrap();
    let after = drive(&saved);
    near(before.stop.distance(after.stop), 0.);
    near(after.axis.z, 0.);
    near(after.stop.dot(after.axis.perp()), 6.);
    assert!(after.notes.iter().any(|s| s.contains("Retained shoulder")));
}

#[test]
fn measured_bb_seats_are_per_arm_and_remain_independent_of_later_shell_edits() {
    let d = update(
        &stock("cobra-v9"),
        &json!({"framePart":{"slot":"yoke","id":"cobra-v18","bothSides":true}}),
    )
    .unwrap();
    assert!(drive(&d).holds.iter().any(|s| s.contains("Uncut blank")));
    let mut joints = d["design"]["stayJoints"].clone();
    joints[0]["bbMiterOd"] = json!(40.);
    let cut = update(&d, &json!({"stayJoints":joints})).unwrap();
    let f = drive(&cut);
    assert_eq!(f.spec.bb_miter_od, Some(40.));
    assert!(f.notes.iter().any(|s| s.contains("Measured BB miter")));
    assert!(
        !f.holds
            .iter()
            .any(|s| s.contains("miter") || s.contains("Uncut blank"))
    );
    assert!(
        solve_doc(&cut)
            .unwrap()
            .stay_joints
            .iter()
            .find(|f| f.spec.id == "csL")
            .unwrap()
            .holds
            .iter()
            .any(|s| s.contains("Uncut blank"))
    );
    let changed = update(
        &cut,
        &json!({"tubes":{"bb":{"h":38.1,"h2":38.1,"w":38.1,"w2":38.1}}}),
    )
    .unwrap();
    assert!(
        drive(&changed)
            .holds
            .iter()
            .any(|s| s.contains("Measured miter"))
    );
    let too_short = update(&cut, &json!({"g":{"yokeOffset":19.,"yokeLength":118.488}})).unwrap();
    assert!(
        drive(&too_short)
            .holds
            .iter()
            .any(|s| s.contains("falls short"))
    );
    joints[0]["bbMiterOd"] = json!(-1.);
    assert!(update(&d, &json!({"stayJoints":joints})).is_err());
}
