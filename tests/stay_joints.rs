use serde_json::{Value, json};
use velodraft::{project::*, request};
fn near(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-5, "{a} vs {b}")
}
fn bike() -> Value {
    new_bike(&json!({"bike":"trail","patch":{"g":{"yoke":true,"yokeLength":95.583,"yokeWidth":48},
        "tubes":{"cs":{"bends":[],"h":19,"w":19,"h2":19,"w2":19,"wall":0.9,"wa":0.9,"wb":0.9,"la":0,"lb":0}}}})).unwrap()
}
fn joint(id: &str, end: &str, kind: &str, datum: &str) -> Value {
    json!({"id":id,"end":end,"kind":kind,"datum":datum,"diameter":if kind=="plug"{17.1}else{19.2},
        "depth":14,"gap":0.25,"wall":1.5,"draft":false,"name":"Practice"})
}
#[test]
fn socket_and_plug_use_physical_stops_on_both_hands() {
    let doc = bike();
    let s = solve_doc(&doc).unwrap();
    for kind_a in ["socket", "plug"] {
        for kind_b in ["plug", "socket"] {
            let rows = ["cs", "csL"]
                .into_iter()
                .flat_map(|id| {
                    [
                        joint(id, "A", kind_a, "part"),
                        joint(id, "B", kind_b, "part"),
                    ]
                })
                .collect::<Vec<_>>();
            let edit = update(&doc, &json!({"stayJoints":rows})).unwrap();
            assert_eq!(edit["version"], 9);
            let after = solve_doc(&edit).unwrap();
            assert_eq!(after.stay_joints.len(), 4);
            let shift = |k: &str| if k == "plug" { 0.25 } else { -13.75 };
            for fit in &after.stay_joints {
                let id = &fit.spec.id;
                let m = &after.tubes[id];
                let old = &s.tubes[id];
                near(m.length, old.length - shift(kind_a) - shift(kind_b));
                near(m.blank, m.length);
                near(fit.cut.distance(fit.stop), 0.25);
                near(fit.tip.distance(fit.stop), 14.);
                near(fit.tip.distance(fit.cut), 13.75);
                let a = fit.spec.end == "A";
                near(fit.reference.distance(if a { old.a } else { old.b }), 0.);
                near(fit.face.distance(fit.reference), 0.);
                near(
                    fit.axis.dot(if a { m.start_dir() } else { -m.end_dir() }),
                    1.,
                );
                let plug = if a { kind_a } else { kind_b } == "plug";
                near(fit.clearance.unwrap(), if plug { 0.1 } else { 0.2 });
                near(fit.tube_id, 17.2);
                assert!(fit.holds.is_empty(), "{:?}", fit.holds);
                assert!(
                    m.pattern_ok
                        && m.stock_plan.stock_ok
                        && m.target_a.is_empty()
                        && m.target_b.is_empty()
                );
            }
            let pats = request("patterns", &json!({"design":edit["design"]})).unwrap();
            assert!(
                pats.as_array()
                    .unwrap()
                    .iter()
                    .all(|p| p["id"] != "cs" && p["id"] != "csL")
            );
            assert_eq!(normalize(edit.clone()).unwrap(), edit);
            let old = update(&edit, &json!({"stayJoints":[]})).unwrap();
            assert_eq!(old, doc);
            let mut broken = edit.clone();
            broken["design"]["stayJoints"] = json!([]);
            assert!(normalize(broken).is_err());
        }
    }
}
#[test]
fn cut_datum_keeps_the_centers_and_inverts_the_hardware_face() {
    let doc = bike();
    let old = solve_doc(&doc).unwrap();
    let rows = [
        joint("cs", "A", "socket", "cut"),
        joint("cs", "B", "plug", "cut"),
    ];
    let edit = update(&doc, &json!({"stayJoints":rows})).unwrap();
    let s = solve_doc(&edit).unwrap();
    near(s.tubes["cs"].length, old.tubes["cs"].length);
    for (j, dist) in s.stay_joints.iter().zip([13.75, -0.25]) {
        near(j.shift, 0.);
        near(j.reference.distance(j.cut), 0.);
        near((j.face - j.cut).dot(j.tangent), dist);
    }
}
#[test]
fn follows_each_bent_tangent_and_measures_the_proper_straight() {
    let doc = new_bike(&json!({"bike":"trail"})).unwrap();
    let rows = [
        joint("cs", "A", "socket", "part"),
        joint("cs", "B", "plug", "part"),
    ];
    let edit = update(
        &doc,
        &json!({"g":{"yoke":true,"yokeLength":65.},"stayJoints":rows}),
    )
    .unwrap();
    let s = solve_doc(&edit).unwrap();
    let m = &s.tubes["cs"];
    assert!(m.form_ok && m.bends.len() == 2);
    let (a, b) = (&s.stay_joints[0], &s.stay_joints[1]);
    assert!((m.b - m.a).angle_to(a.axis) > 0.1);
    near((a.cut - a.reference).dot(m.start_dir()), -13.75);
    near((b.cut - b.reference).dot(m.end_dir()), -0.25);
    near(a.straight, m.bends[0].run);
    near(b.straight, m.length - m.bends[1].run - m.bends[1].arc);
    for f in &s.stay_joints {
        near(f.cut.distance(f.stop), 0.25);
    }
    let mut bad = edit;
    bad["design"]["stayJoints"][0]["depth"] = json!(115);
    let s = solve_doc(&bad).unwrap();
    assert!(
        s.stay_joints[0]
            .holds
            .iter()
            .any(|r| r.contains("straight"))
    );
    assert!(!s.tubes["cs"].pattern_ok && !s.tubes["cs"].stock_plan.stock_ok);
}
#[test]
fn whole_insertion_checks_a_wall_step_crop_and_a_measured_bore() {
    let mut j = joint("cs", "A", "plug", "part");
    let doc=update(&bike(),&json!({"stayJoints":[j],"tubes":{"cs":{"wa":0.8,"wall":1.1,"la":16.77,"rawButts":true,"stock":550.,"crop":4.}}})).unwrap();
    let s = solve_doc(&doc).unwrap();
    let f = &s.stay_joints[0];
    near(f.tube_id, 17.4);
    near(f.limiting_diameter, 16.8);
    near(f.limiting_at, 12.77);
    near(f.clearance.unwrap(), -0.3);
    assert!(f.holds.iter().any(|s| s.contains("Interference")));
    let edit = update(&doc, &json!({"tubes":{"cs":{"crop":1}}})).unwrap();
    assert!(solve_doc(&edit).unwrap().stay_joints[0].holds.is_empty());
    j["tubeLimit"] = json!(16.96);
    let edit = update(&edit, &json!({"stayJoints":[j]})).unwrap();
    near(
        solve_doc(&edit).unwrap().stay_joints[0].clearance.unwrap(),
        -0.14,
    );
}
#[test]
fn shaped_stock_uses_all_stations_including_tiny_lips() {
    let doc = update(
        &bike(),
        &json!({"stayJoints":[joint("cs","A","socket","cut")],"tubes":{"cs":{
        "stock":550,"loss":0,"crop":1,"rawButts":true,"taper":0,"taperStart":0,
        "sections":[{"at":0,"shape":"round","h":16,"w":16},
            {"at":7.01,"shape":"round","h":16,"w":16},
            {"at":7.131,"shape":"box","h":16,"w":16,"radius":1},
            {"at":7.145,"shape":"round","h":16,"w":16},
            {"at":550,"shape":"round","h":16,"w":16}]
        }}}),
    )
    .unwrap();
    let s = solve_doc(&doc).unwrap();
    let fit = &s.stay_joints[0];
    near(fit.limiting_at, 6.131);
    near(fit.limiting_diameter, 14. * 2f64.sqrt() + 2.);
    near(fit.tube_od, 16.);
    assert!(!fit.holds.is_empty());
    assert!(!s.tubes["cs"].pattern_ok);
    near(s.tubes["cs"].stock_origin.unwrap(), 1.);
}
#[test]
fn draft_missing_data_conflicting_hardware_and_wrong_axis_hold() {
    let mut j = joint("cs", "A", "plug", "part");
    let doc = bike();
    assert!(update(&doc, &json!({"stayJoints":[j,j]})).is_err());
    assert!(update(&doc,&json!({"stayJoints":[j],"hoods":[{"id":"cs","x":10,"y":20,"od":32,"width":22,"inner":4,"arc":90,"clock":45,"thickness":2}]})).is_err());
    assert!(
        update(
            &doc,
            &json!({"stayJoints":[joint("ss","B","socket","part")]})
        )
        .is_err()
    );
    j.as_object_mut().unwrap().remove("draft");
    for (key, value) in [
        ("depth", json!(0)),
        ("diameter", json!(0)),
        ("gap", json!(15)),
        ("axis", json!({"elevation":25,"splay":15})),
    ] {
        let mut bad = j.clone();
        bad[key] = value;
        let s = solve_doc(&update(&doc, &json!({"stayJoints":[bad]})).unwrap()).unwrap();
        assert!(s.stay_joints[0].holds.len() >= 2, "{key}");
        assert!(!s.tubes["cs"].pattern_ok);
    }
}
#[test]
fn slider_receives_original_face_and_preserves_locked_joint_axes() {
    let doc = bike();
    let mut rows = [
        joint("cs", "A", "socket", "part"),
        joint("cs", "B", "plug", "part"),
        joint("csL", "A", "plug", "part"),
        joint("csL", "B", "socket", "part"),
    ];
    let base=update(&doc,&json!({"stayJoints":rows,"g":{"sliderModel":"dso22","sliderLift":22.28,"sliderPosition":4,"sliderAxis":-3.5}})).unwrap();
    let first = solve_doc(&base).unwrap();
    for (row, f) in rows.iter_mut().zip(&first.stay_joints) {
        row["axis"] = json!(f.angles);
    }
    let mut base = update(&base, &json!({"stayJoints":rows})).unwrap();
    for t in [20., 0., 12.5, 4.] {
        let v = request(
            "slider_range",
            &json!({"design":base["design"],"steps":2,"position":t}),
        )
        .unwrap();
        assert!(v["hold"].is_null(), "{}", v["hold"]);
        base = update(&base, &v["patch"]).unwrap();
        let s = solve_doc(&base).unwrap();
        for (prev, f) in first.stay_joints.iter().zip(&s.stay_joints) {
            near(prev.cut.distance(prev.face), f.cut.distance(f.face));
            near(prev.face.len(), f.face.len());
            near(prev.tip.len(), f.tip.len());
            near(f.deviation, 0.);
            assert!(f.holds.is_empty(), "{:?}", f.holds);
        }
    }
}
#[test]
fn independent_yoke_points_and_drive_only_never_hide_the_bb_end() {
    let doc=update(&bike(),&json!({"g":{"yokeSplit":true,"leftYokeLength":107.88,"leftYokeWidth":41,"leftYokeRise":8.5},"stayJoints":[joint("csL","B","socket","cut")]})).unwrap();
    let s = solve_doc(&doc).unwrap();
    near(s.tubes["cs"].b.z, 48.);
    near(s.tubes["csL"].b.z, -41.);
    near(s.tubes["csL"].b.side().len(), 107.88f64.hypot(8.5));
    let drive = update(&doc, &json!({"g":{"yokeDs":true}})).unwrap();
    let solved = solve_doc(&drive).unwrap();
    assert!(solved.stay_joints.is_empty());
    assert_eq!(solved.tubes["csL"].target_b, "bb");
    let suspended = update(&doc, &json!({"linkage":{"layout":"horst"}})).unwrap();
    assert!(solve_doc(&suspended).unwrap().stay_joints.is_empty());
}

fn hood_case() -> Value {
    let origin = bike();
    let doc=update(&origin,&json!({"g":{"asymmetric":true,"sliderModel":"dso22","sliderPosition":4.,"sliderAxis":-4.31602,"sliderLift":22.28},
        "tubes":{"cs":{"h":16,"h2":16,"w":16,"w2":16,"taper":0,"mode":"points","bends":[{"at":47,"rise":6,"side":9,"radius":98}]}}})).unwrap();
    let hoods=["cs","csL"].map(|id|json!({"id":id,"x":36.54,"y":-5.45,"od":34.925,"inner":8,"width":22,"clock":-45,"arc":90,"thickness":2}));
    update(&doc, &json!({"hoods":hoods})).unwrap()
}
#[test]
fn bent_hood_landing_does_not_move_the_hood_or_the_other_stay() {
    let doc = hood_case();
    let start = solve_doc(&doc).unwrap();
    let mut last = None;
    for a in [-22., -30., -35.] {
        let moved = request(
            "hardware_fit",
            &json!({"design":doc["design"],"landing":{"id":"cs","angle":a,"out":18.2,"back":8.1}}),
        )
        .unwrap();
        let l = &moved["rows"]["cs"]["hood"]["landing"];
        near(l["angle"].as_f64().unwrap(), a);
        near(l["out"].as_f64().unwrap(), 18.2);
        near(l["back"].as_f64().unwrap(), 8.1);
        assert_eq!(moved["patch"]["hoods"][0]["draft"], true);
        assert_eq!(moved["patch"]["hoods"][1]["draft"], false);
        let trial = update(&doc, &moved["patch"]).unwrap();
        let next = solve_doc(&trial).unwrap();
        for k in ["csL", "ss", "ssL"] {
            near(next.tubes[k].a.distance(start.tubes[k].a), 0.)
        }
        let actual = next.tubes["cs"].a + next.tubes["cs"].start_dir() * 8.1;
        let center: velodraft::math::V =
            serde_json::from_value(moved["rows"]["cs"]["hood"]["fit"]["center"].clone()).unwrap();
        let offset = actual - center;
        near(offset.side().len(), 34.925 / 2.);
        near(offset.angle(), a - 4.31602);
        near(
            offset.z,
            doc["design"]["g"]["hubWidth"].as_f64().unwrap() / 2. + 18.2,
        );
        if let Some(c) = last {
            assert_eq!(c, center)
        }
        last = Some(center);
        assert!(!next.tubes["cs"].pattern_ok);
    }
    assert!(
        request(
            "hardware_fit",
            &json!({"design":doc["design"],"landing":{"id":"cs","angle":180,"back":8}})
        )
        .is_err()
    );
}
#[test]
fn automatic_centering_uses_both_margins_and_preserves_slot_motion() {
    let doc = hood_case();
    let trial = request(
        "hardware_fit",
        &json!({"design":doc["design"],"landing":{"id":"cs","center":true,"back":9}}),
    )
    .unwrap();
    let contact = &trial["rows"]["cs"]["hood"];
    assert!(contact["issue"].is_null(), "{contact}");
    assert_eq!(contact["fit"]["coverage"], 720);
    let mut patch = trial["patch"].clone();
    patch["hoods"][0]["draft"] = json!(false);
    let measured = update(&doc, &patch).unwrap();
    let first = solve_doc(&measured).unwrap();
    assert!(first.tubes["cs"].pattern_ok);
    let change = request(
        "slider_range",
        &json!({"design":measured["design"],"steps":3,"position":19.5}),
    )
    .unwrap();
    assert!(change["hold"].is_null(), "{}", change["hold"]);
    let moved = update(&measured, &change["patch"]).unwrap();
    let after = request("hardware_fit", &json!({"design":moved["design"]})).unwrap();
    for field in ["angle", "out", "back"] {
        near(
            after["rows"]["cs"]["hood"]["landing"][field]
                .as_f64()
                .unwrap(),
            contact["landing"][field].as_f64().unwrap(),
        );
    }
    let s = solve_doc(&moved).unwrap();
    near(s.tubes["cs"].blank, first.tubes["cs"].blank);
    patch["hoods"][0]["reserve"] = json!(6.);
    let held = update(&doc, &patch).unwrap();
    let s = solve_doc(&held).unwrap();
    assert!(!s.tubes["cs"].pattern_ok);
    assert!(s.issues.iter().any(|i| i.text.contains("smallest margin")));
}
#[test]
fn socket_drawings_offer_only_active_dimensions_and_preserve_yoke_offset() {
    let text = |mode: i32| {
        format!(
            r#"<properties>
        <entry key="FCD textfield">655</entry><entry key="Head angle">68</entry>
        <entry key="Chain stay trad wish yoke">2</entry><entry key="CHAINSTAY_X">95.583</entry>
        <entry key="CHAINSTAY_Z">48</entry><entry key="yoke to BB">-12.5</entry>
        <entry key="Dropout spacing">148</entry><entry key="DropoutParamOrStatic">{mode}</entry>
        <entry key="StaticDropout">STRATO_DSO-22</entry><entry key="DROPOUT STYLE">SOCKET_STYLE_DROPOUT</entry>
        <entry key="Dropout joint 12">6</entry><entry key="Dropout joint 13">1</entry>
        <entry key="Dropout joint 0">44</entry><entry key="Dropout joint 1">-13</entry><entry key="Dropout joint 2">19</entry>
        <entry key="Dropout joint 3">45</entry><entry key="Dropout joint 4">17</entry><entry key="Dropout joint 5">18</entry>
    </properties>"#
        )
    };
    let f = parse_doc(&text(0), "Practice").unwrap();
    assert_eq!(f["design"]["g"]["dropoutType"], "socket");
    near(f["hardware"]["socket"]["depth"].as_f64().unwrap(), 6.);
    near(f["hardware"]["socket"]["wall"].as_f64().unwrap(), 1.);
    let g = &f["design"]["g"];
    near(g["yokeLength"].as_f64().unwrap(), 83.083);
    near(g["yokeOffset"].as_f64().unwrap(), -12.5);
    let f = parse_doc(&text(1), "Practice").unwrap();
    assert!(f["hardware"]["socket"].is_null());
    let result = request("hardware_fit", &json!({"design":f["design"]})).unwrap();
    for (id, p) in [("cs", [44., -13., 19.]), ("ss", [45., 17., 18.])] {
        for (key, n) in ["x", "y", "z"].into_iter().zip(p) {
            near(result["rows"][id]["body"][key].as_f64().unwrap(), n)
        }
    }
}

#[test]
fn manual_anchor_changes_hold_only_affected_ends_and_reserve_requires_v9() {
    let mut ds = hood_case();
    let mut pads = ds["design"]["hoods"].clone();
    pads[0]["reserve"] = json!(0.25);
    ds = update(&ds, &json!({"hoods":pads})).unwrap();
    assert_eq!(ds["version"], 9);
    let moved = update(&ds, &json!({"g":{"csEndX":46.55}})).unwrap();
    assert_eq!(moved["design"]["hoods"][0]["draft"], true);
    assert_eq!(moved["design"]["hoods"][1]["draft"], false);
    let mut b = bike();
    b = update(
        &b,
        &json!({"stayJoints":[joint("cs","A","plug","part"),joint("cs","B","socket","part")]}),
    )
    .unwrap();
    let m = update(&b, &json!({"g":{"yokeWidth":51}})).unwrap();
    assert_eq!(m["design"]["stayJoints"][0]["draft"], false);
    assert_eq!(m["design"]["stayJoints"][1]["draft"], true);
    let m = update(&b, &json!({"g":{"csInset":13}})).unwrap();
    assert_eq!(m["design"]["stayJoints"][0]["draft"], true);
    assert_eq!(m["design"]["stayJoints"][1]["draft"], false);
}

#[test]
fn two_valid_footprints_can_overlap_on_one_hood() {
    let doc = bike();
    let hood = |id: &str| json!({"id":id,"x":36,"y":0,"od":36,"inner":0,"width":28,"clock":0,"arc":180,"thickness":2,"draft":false});
    let doc=update(&doc,&json!({"g":{"yoke":false,"csEndX":36,"csEndY":0,"csInset":-15,"ssEndX":36,"ssEndY":0,"ssInset":-15},
       "tubes":{"ss":{"h":15.9,"w":15.9,"h2":15.9,"w2":15.9,"bends":[]}},
       "hoods":[hood("cs"),hood("ss")]})).unwrap();
    let mut data = doc["design"].clone();
    let patterns = request("patterns", &json!({"design":data})).unwrap();
    for id in ["cs", "ss"] {
        let p = patterns
            .as_array()
            .unwrap()
            .iter()
            .find(|p| p["id"] == id && p["end"] == "A")
            .unwrap();
        assert_eq!(p["hood"]["complete"], true, "{id} {:?}", p["issue"]);
        assert_eq!(p["hood"]["neighbor"]["overlap"], true);
        assert!(p["issue"].as_str().unwrap().contains("overlap"));
        assert!(p["setups"][0]["holeSaw"].is_null());
    }
    let trial = request(
        "hardware_fit",
        &json!({"design":data,"landing":{"id":"cs","angle":-27.,"out":15}}),
    )
    .unwrap();
    let a = &trial["rows"]["cs"]["hood"];
    assert_eq!(a["fit"]["neighbor"]["overlap"], false);
    assert!(a["fit"]["neighbor"]["gap"].as_f64().unwrap() > 1.);
    // Opposite sides of a 360 degree seam must not hide a collision.
    for row in data["hoods"].as_array_mut().unwrap() {
        row["arc"] = json!(360);
        row["clock"] = json!(170);
    }
    let full = request("hardware_fit", &json!({"design":data})).unwrap();
    assert_eq!(
        full["rows"]["ss"]["hood"]["fit"]["neighbor"]["overlap"],
        true
    );
    assert_eq!(
        full["rows"]["ss"]["hood"]["fit"]["neighbor"]["outline"]
            .as_array()
            .unwrap()
            .len(),
        720
    );
    let d: velodraft::model::Design = serde_json::from_value(data).unwrap();
    let compact = velodraft::hood::landing::preview(&d, &json!({}), false).unwrap();
    assert!(
        compact["rows"]["ss"]["hood"]["fit"]["neighbor"]
            .get("outline")
            .is_none()
    );
}

#[test]
fn registered_yoke_holds_shoulder_while_moving_stays_and_matches_real_bends() {
    for kind in ["plug", "socket"] {
        for mode in ["straight", "points", "feed"] {
            let start = hood_case();
            let mut patch =
                json!({"g":{"yokeFixed":true,"yokePitch":6.25,"yokeRise":1.5,"yokeWidth":48}});
            if mode == "straight" {
                patch["tubes"] = json!({"cs":{"bends":[]}})
            }
            if mode == "feed" {
                patch["tubes"] = json!({"cs":{"mode":"feed","bends":[{"straight":85,"angle":5.,"roll":22.,"radius":96.}]}})
            }
            let doc = update(&start, &patch).unwrap();
            let calc = |doc: &Value, q: Value| {
                request("hardware_fit", &json!({"design":doc["design"],"landing":q})).unwrap()
            };
            let base = calc(&doc, json!({"id":"cs","angle":-27.,"out":18.5,"back":9.}));
            let mut spec = joint("cs", "B", kind, "part");
            spec["gap"] = json!(0.);
            spec["diameter"] = json!(if kind == "plug" { 14.0 } else { 16.2 });
            // Establish a known-good tangent with the actual insertion,
            // then pin that direction, disturb A and recover the contact.
            let doc = update(&doc, &base["patch"]).unwrap();
            let doc = update(&doc, &json!({"stayJoints":[spec]})).unwrap();
            let expected = calc(&doc, Value::Null);
            let back = expected["rows"]["cs"]["hood"]["landing"]["back"]
                .as_f64()
                .unwrap();
            spec["axis"] = expected["rows"]["cs"]["anglesB"].clone();
            let doc = update(&doc, &json!({"stayJoints":[spec]})).unwrap();
            let first = solve_doc(&doc).unwrap();
            let moved = calc(&doc, json!({"id":"cs","angle":-34.,"out":20.,"back":back}));
            let later = update(&doc, &moved["patch"]).unwrap();
            let second = solve_doc(&later).unwrap();
            near(
                first.stay_joints[0]
                    .face
                    .distance(second.stay_joints[0].face),
                0.,
            );
            assert!(second.stay_joints[0].deviation > 0.01);
            let solved = calc(&later, json!({"id":"cs","matchYoke":true,"back":back}));
            let after = update(&later, &solved["patch"]).unwrap();
            let last = solve_doc(&after).unwrap();
            assert!(last.stay_joints[0].deviation < 1e-6, "{mode} {kind}");
            near(first.tubes["cs"].a.distance(last.tubes["cs"].a), 0.);
            near(first.tubes["cs"].b.distance(last.tubes["cs"].b), 0.);
            assert_eq!(after["design"]["tubes"], doc["design"]["tubes"]);
            assert_eq!(after["design"]["stayJoints"], doc["design"]["stayJoints"]);
            assert_eq!(solved["patch"]["hoods"][0]["draft"], true);
        }
    }
}
#[test]
fn axis_match_refuses_unlocked_missing_or_incompatible_yoke() {
    let mut doc = hood_case();
    let bad = |doc: &Value| {
        request(
            "hardware_fit",
            &json!({"design":doc["design"],"landing":{"id":"cs","matchYoke":true}}),
        )
        .unwrap_err()
    };
    assert!(bad(&doc).contains("lock the yoke"));
    doc = update(&doc, &json!({"g":{"yokeFixed":true,"yokePitch":6.}})).unwrap();
    assert!(bad(&doc).contains("plug or socket"));
    let mut spec = joint("cs", "B", "plug", "part");
    doc = update(&doc, &json!({"stayJoints":[spec]})).unwrap();
    assert!(bad(&doc).contains("measured hardware axis"));
    spec["axis"] = json!({"elevation":180,"splay":0});
    doc = update(&doc, &json!({"stayJoints":[spec]})).unwrap();
    assert!(bad(&doc).contains("aligned landing"));
    assert!(
        request(
            "hardware_fit",
            &json!({"design":doc["design"],"landing":{"id":"cs","matchYoke":true,"center":true}})
        )
        .is_err()
    );
}
