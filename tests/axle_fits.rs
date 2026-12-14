use serde_json::{Value, json};
use velodraft::linkage::{Assembly, hardware, plates};
use velodraft::project::{new_bike, normalize, solve_doc, update};
fn eq(a: &Value, b: f64) {
    assert!((a.as_f64().unwrap() - b).abs() < 1e-7, "{a} != {b}");
}
fn baseline() -> Value {
    let mut fixture: Value =
        serde_json::from_str(include_str!("../packaging/hardware-practice.json")).unwrap();
    fixture["bike"] = json!("trail");
    new_bike(&fixture).unwrap()
}
fn patch(d: &Value, axles: Value) -> Value {
    update(
        d,
        &json!({"linkage":{"hardware":{"plates":{"axles":axles}}}}),
    )
    .unwrap()
}
fn report(d: &Value) -> Value {
    let a: Assembly = serde_json::from_value(d["design"]["linkage"].clone()).unwrap();
    let p = a.pose(solve_doc(d).unwrap().p["rear"]).unwrap();
    hardware::report(&a, &p, 148.)
}
fn plan(d: &Value, id: &str) -> Value {
    let r = report(d);
    r["rockers"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|p| p["holes"].as_array().unwrap().iter())
        .find(|h| h["id"] == id)
        .unwrap()["axle"]
        .clone()
}

#[test]
fn through_bolts_and_two_lug_bolts_have_independent_datum_planes() {
    let doc = baseline();
    assert_eq!(doc["version"], 6);
    assert_eq!(doc, normalize(doc.clone()).unwrap());
    let r = report(&doc);
    assert_eq!(r["holds"], json!([]));
    for (id, grip, head, receiver) in [
        ("D", 94., 47., -47.),
        ("C", 34.5, 36., 70.5),
        ("F", 94., 47., -47.),
    ] {
        let p = plan(&doc, id);
        assert_eq!(p["split"], id == "C");
        let lines = p["paths"].as_array().unwrap();
        assert_eq!(lines.len(), if id == "C" { 2 } else { 1 });
        for (i, path) in lines.iter().enumerate() {
            let s = if i == 0 { 1. } else { -1. };
            eq(&path["head"], head * s);
            eq(&path["receiver"], receiver * s);
            eq(&path["grip"], grip);
            eq(&path["measuredGrip"], grip);
            let f = &path["fit"];
            assert_eq!(f, &path["measuredFit"]);
            eq(&f["overlap"], 7.);
            eq(&f["bottomRoom"], 0.5);
            eq(&f["targetMargin"], 1.);
            eq(&f["tail"], -1.);
            eq(&f["shoulderRoom"], 6.);
        }
    }
    eq(&r["hardwareMass"]["total"], 252.72);
    eq(&r["eyes"][1]["grip"], 94.);
    let asymmetric = patch(&doc, json!({"F":{"left":{"cap":2.5,"capOd":14.0}}}));
    eq(&report(&asymmetric)["eyes"][1]["grip"], 95.5);
    let flip = patch(&doc, json!({"D":{"headOnDrive":false},"F":null}));
    let line = &plan(&flip, "D")["paths"][0];
    eq(&line["head"], -47.);
    eq(&line["receiver"], 47.);
    eq(&line["fit"]["overlap"], 7.);
    assert!(plan(&flip, "F").is_null());
    eq(&report(&flip)["eyes"][1]["grip"], 92.);
    eq(&report(&flip)["hardwareMass"]["total"], 245.82);
    let weights = json!(solve_doc(&doc).unwrap().weights.items);
    let item = weights
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["key"] == "pivotHardware")
        .unwrap();
    assert!(item.to_string().contains("3 measured hardware"));
    let gone = patch(&flip, json!({"D":null,"C":null}));
    assert_eq!(gone["version"], 6); // The extended ring is still present.
    let plain = update(
        &gone,
        &json!({"linkage":{"hardware":{"banks":{"D":{"bearing":"6902"}}}}}),
    )
    .unwrap();
    assert_eq!(plain["version"], 4);
    assert_eq!(plain, normalize(plain.clone()).unwrap());
    let a: Assembly = serde_json::from_value(plain["design"]["linkage"].clone()).unwrap();
    assert!(plates::active(&a).unwrap().axles.is_empty());
}

#[test]
fn matching_overall_does_not_cancel_a_side_error() {
    let doc = baseline();
    let offset = patch(
        &doc,
        json!({"D":{"drive":{"spacer":4.1},"left":{"spacer":7.35}}}),
    );
    let p = plan(&offset, "D");
    eq(&p["paths"][0]["measuredGrip"], 94.);
    eq(&p["ends"][0]["residual"], 0.1);
    eq(&p["ends"][1]["residual"], -0.1);
    assert_eq!(p["holds"].as_array().unwrap().len(), 2);
    let fit = patch(&offset, json!({"D":{"tolerance":0.1}}));
    assert_eq!(plan(&fit, "D")["holds"], json!([]));
    let bad = patch(
        &offset,
        json!({"D":{"drive":{"spacer":3.6},"left":{"spacer":7.25}}}),
    );
    let q = plan(&bad, "D");
    let path = &q["paths"][0];
    eq(&path["measuredGrip"], 93.4);
    eq(&path["fit"]["bottomRoom"], 0.5);
    eq(&path["measuredFit"]["bottomRoom"], -0.1);
    assert!(q["holds"].to_string().contains("blind floor"));
    let partial = patch(&doc, json!({"D":{"left":{"spacer":null,"shims":[]}}}));
    assert!(plan(&partial, "D")["paths"][0]["measuredFit"].is_null());
    let single = patch(
        &doc,
        json!({"C":{"left":{"spacer":9.2,"spacerOd":17.5,"cap":2.,"capOd":17.5}}}),
    );
    let p = plan(&single, "C");
    eq(&p["paths"][0]["measuredGrip"], 34.5);
    eq(&p["paths"][1]["measuredGrip"], 35.2);
    assert_eq!(p["holds"].as_array().unwrap().len(), 1);
}

#[test]
fn detect_incompatible_shoulders_receivers_and_cap_contacts() {
    let doc = baseline();
    for (change, issue) in [
        (json!({"bolt":{"start":96}}), "plain shoulder"),
        (json!({"bolt":{"end":94}}), "no usable thread"),
        (json!({"bolt":{"bottom":10.0}}), "blind floor"),
        (json!({"bolt":{"target":7.1}}), "entered target"),
        (json!({"bolt":{"diameter":15.1}}), "nominal bore"),
        (json!({"bolt":{"diameter":11,"headOd":15}}), "head OD"),
        (json!({"bolt":{"diameter":11,"nutOd":14.5}}), "receiver OD"),
        (json!({"drive":{"cap":0.5}}), "below the plate"),
        (json!({"drive":{"capOd":25}}), "cannot clear"),
        (json!({"drive":{"capOd":null}}), "Measure its OD"),
        (json!({"drive":{"spacerOd":15}}), "no land"),
    ] {
        let p = plan(&patch(&doc, json!({"D":change})), "D");
        assert!(p["holds"].to_string().contains(issue), "{change} {p}");
    }
    let open = patch(&doc, json!({"D":{"bolt":{"bottom":null,"length":106}}}));
    let p = plan(&open, "D");
    assert!(p["paths"][0]["fit"]["bottomRoom"].is_null());
    eq(&p["paths"][0]["fit"]["tail"], 1.);
    let split = patch(&doc, json!({"C":{"bolt":{"headHeight":37}}}));
    assert!(
        plan(&split, "C")["holds"]
            .to_string()
            .contains("meet or overlap")
    );
}

#[test]
fn invalid_trials_and_stale_fields_are_rejected() {
    let doc = baseline();
    for bad in [
        json!({"A":{}}),
        json!({"J":null}),
        json!({"Z":{}}),
        json!({"D":{"drive":{"shims":[-0.1]}}}),
        json!({"D":{"drive":{"shims":vec![0.1;17]}}}),
        json!({"D":{"drive":{"spacer":null}}}),
        json!({"F":{"grams":0}}),
        json!({"D":{"tolerance":6}}),
        json!({"C":{"headOnDrive":false}}),
        json!({"D":{"bolt":{"diameter":23}}}),
        json!({"D":{"bolt":{"end":105}}}),
        json!({"D":{"bolt":{"start":102}}}),
        json!({"D":{"bolt":{"depth":11}}}),
        json!({"D":{"bolt":{"bottom":14}}}),
        json!({"D":{"bolt":{"bottom":11}}}),
        json!({"D":{"bolt":{"allowance":4}}}),
        json!({"D":{"bolt":{"target":0}}}),
    ] {
        let e = update(
            &doc,
            &json!({"linkage":{"hardware":{"plates":{"axles":bad}}}}),
        );
        assert!(e.is_err(), "{bad}");
    }
}

#[test]
fn wheel_check_resolves_the_head_edge_in_three_dimensions() {
    use velodraft::linkage::{clearance, motion::Mechanism};
    // Top out C(-208,303) and R(-455,12) share the same rigid link.
    // The tire section centerline radius is 372 - 61/2. The two bolt
    // heads extend from |Z| = 36 toward the center plane.
    let radial = 247f64.hypot(291.) - 11. - (372. - 30.5);
    for height in [5., 12., 20., 28.] {
        let d = patch(&baseline(), json!({"C":{"bolt":{"headHeight":height}}}));
        let scene = solve_doc(&d).unwrap();
        let design: velodraft::model::Design = serde_json::from_value(d["design"].clone()).unwrap();
        let a = design.linkage.as_ref().unwrap();
        let m = Mechanism::new(a, scene.p["rear"]).unwrap();
        let gaps = clearance::evaluate(&design, &scene, &m).unwrap();
        let expected = radial.hypot(36. - height) - 30.5;
        for side in ["Drive", "Non-drive"] {
            let g = gaps
                .iter()
                .find(|g| g.side == side && g.check == "Tire / plate hardware")
                .unwrap();
            assert_eq!(g.detail, "C-head");
            assert!(
                (g.value - expected).abs() < 1e-7,
                "{} != {expected}",
                g.value
            );
            assert_eq!(g.value < 0., height == 28.);
            assert!((g.start.distance(g.end) - expected.abs()).abs() < 1e-6);
        }
    }
}

#[test]
fn measured_set_weight_tracks_physical_parts_not_review_limits() {
    let doc = baseline();
    for settings in [
        json!({"headOnDrive":false}),
        json!({"tolerance":0.15}),
        json!({"bolt":{"target":6.8}}),
    ] {
        eq(
            &plan(&patch(&doc, json!({"D":settings})), "D")["spec"]["grams"],
            39.5,
        );
    }
    for settings in [
        json!({"drive":{"spacer":4.3}}),
        json!({"left":null}),
        json!({"bolt":null}),
        json!({"drive":{"shims":[0.15]}}),
        json!({"bolt":{"nutHeight":12}}),
    ] {
        let edit = patch(&doc, json!({"D":settings}));
        assert!(plan(&edit, "D")["spec"]["grams"].is_null());
        eq(&report(&edit)["hardwareMass"]["total"], 229.22);
    }
    let updated = patch(&doc, json!({"D":{"drive":{"spacer":4.3},"grams":42}}));
    eq(&plan(&updated, "D")["spec"]["grams"], 42.);
}

#[test]
fn actual_body_and_reservoir_replace_the_generic_shock_without_losing_bolts() {
    use velodraft::linkage::{clearance, motion::Mechanism};
    for at_f in [false, true] {
        let d=update(&baseline(),&json!({"linkage":{"hardware":{"bodyAtF":at_f,"shockFit":{"reference":"fox-x2-cross"}}}})).unwrap();
        let scene = solve_doc(&d).unwrap();
        let design: velodraft::model::Design = serde_json::from_value(d["design"].clone()).unwrap();
        let a = design.linkage.as_ref().unwrap();
        let m = Mechanism::new(a, scene.p["rear"]).unwrap();
        let gaps = clearance::evaluate(&design, &scene, &m).unwrap();
        for check in ["Plate hardware / shock", "Plate hardware / reservoir"] {
            for side in ["Drive", "Non-drive"] {
                let g = gaps
                    .iter()
                    .find(|g| g.check == check && g.side == side)
                    .unwrap();
                assert!(g.detail.contains('-') && g.detail.contains('·'));
                assert!(
                    (g.start.distance(g.end) - g.value.abs()).abs() < 1e-6,
                    "{} {} {} {}",
                    side,
                    check,
                    g.value,
                    g.detail
                );
            }
        }
    }
}

#[test]
fn reversed_lug_contacts_and_second_rocker_keep_each_grip_separate() {
    let inside=update(&baseline(),&json!({"linkage":{"hardware":{"offsets":{"C":[20,21]},"plates":{"seats":{"C":{"join":"inboard","supportWidth":16}}}}}})).unwrap();
    let p = plan(&inside, "C");
    eq(&p["paths"][0]["head"], 47.);
    eq(&p["paths"][0]["receiver"], 12.);
    eq(&p["paths"][0]["grip"], 35.);
    eq(&p["paths"][1]["head"], -47.);
    eq(&p["paths"][1]["receiver"], -13.);
    eq(&p["paths"][1]["grip"], 34.);
    for layout in ["horst", "high", "driven", "twin", "floating", "six"] {
        let d = new_bike(&json!({"bike":"trail","layout":layout})).unwrap();
        let mut axles = json!({"D":{},"C":{},"F":{"drive":{"cap":3.5,"capOd":16.}}});
        if layout == "six" {
            for key in ["G", "J", "H"] {
                axles[key] = json!({})
            }
        }
        let doc = patch(&d, axles);
        let r = report(&doc);
        let plates = r["rockers"].as_array().unwrap();
        assert_eq!(plates.len(), if layout == "six" { 2 } else { 1 });
        for plate in plates {
            for h in plate["holes"].as_array().unwrap() {
                let id = h["id"].as_str().unwrap();
                let count = if ["C", "J", "H"].contains(&id) { 2 } else { 1 };
                assert_eq!(
                    h["axle"]["paths"].as_array().unwrap().len(),
                    count,
                    "{layout} {id}"
                );
                if id == "F" {
                    let grip = plate["outer"].as_f64().unwrap() + 7.;
                    eq(&r["eyes"][1]["grip"], grip);
                    eq(&h["axle"]["paths"][0]["grip"], grip);
                }
            }
        }
        assert_eq!(doc, normalize(doc.clone()).unwrap());
    }
}
