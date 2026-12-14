use serde_json::{Value, json};
use velodraft::{
    linkage::{hardware, motion::Mechanism, shocks, *},
    math::xy,
    project::{new_bike, normalize, solve_doc, update},
};
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}")
}
fn trail() -> Value {
    new_bike(&json!({"bike":"trail","layout":"horst"})).unwrap()
}
fn patch(doc: &Value, value: Value) -> Value {
    update(doc, &json!({"linkage":{"hardware":value}})).unwrap()
}
fn config(doc: &Value) -> Assembly {
    serde_json::from_value(doc["design"]["linkage"].clone()).unwrap()
}
fn gear(doc: &Value) -> Value {
    let a = config(doc);
    let p = a.pose(solve_doc(doc).unwrap().p["rear"]).unwrap();
    hardware::report(&a, &p, 148.)
}
fn fit(doc: &Value) -> Value {
    gear(doc)["shockFit"].clone()
}
#[test]
fn overrides_never_leak_between_references() {
    let a = trail();
    let b = patch(
        &a,
        json!({"shockFit":{"reference":"fox-x2-cross","flipped":true,"measures":{"length":107,"other":24}}}),
    );
    assert_eq!(b["version"], 4);
    assert_eq!(b, normalize(b.clone()).unwrap());
    assert_eq!(patch(&b, json!({"shockFit":null})), a);
    let q = fit(&b);
    close(q["values"]["length"].as_f64().unwrap(), 107.);
    assert!(
        q["unknown"]
            .as_array()
            .unwrap()
            .iter()
            .all(|k| k != "length" && k != "other")
    );
    close(q["room"].as_f64().unwrap(), 2.);
    let c = patch(&b, json!({"shockFit":{"measures":{"length":null}}}));
    let reset = fit(&c);
    assert!(
        reset["unknown"]
            .as_array()
            .unwrap()
            .contains(&json!("length"))
    );
    close(reset["values"]["other"].as_f64().unwrap(), 24.);
    let d = patch(
        &b,
        json!({"shockFit":{"reference":"rs-coil-standard","measures":{"drive":33}}}),
    );
    let new = fit(&d);
    assert_eq!(new["values"]["drive"], 33.);
    assert!(new["unknown"].as_array().unwrap().contains(&json!("other")));
    assert!(
        new["unknown"]
            .as_array()
            .unwrap()
            .contains(&json!("length"))
    );
    assert_eq!(new["flipped"], true);
    assert_eq!(new["listed"], true);
    for bad in [
        json!({"reference":"420"}),
        json!({"measures":{"other":-1}}),
        json!({"measures":{"reach":0}}),
        json!({"measures":{"face":28}}),
        json!({"measures":{"length":-1}}),
        json!({"measures":{"start":90,"end":17}}),
        json!({"measures":{"tubeDia":90}}),
        json!({"measures":{"shaft":"12"}}),
        json!({"drive":90}),
    ] {
        assert!(
            update(&d, &json!({"linkage":{"hardware":{"shockFit":bad}}})).is_err(),
            "{bad}"
        )
    }
}
#[test]
fn catalog_has_separate_sources_sides_and_compatible_sizes() {
    let cases = [
        ("fox-x2-cross", 0.5, 63.1, 64.5),
        ("fox-x2-parallel", 0.5, 95.7, 65.3),
        ("fox-x2-trunnion", -24.5, 38.1, 64.5),
        ("fox-dhx2-cross", 0.5, 63.1, 64.5),
        ("fox-dhx2-parallel", 0.5, 95.7, 65.3),
        ("fox-dhx2-trunnion", -24.5, 38.1, 64.5),
        ("rs-air-standard", -3.5, 95.85 + 6.1, 58.5),
        ("rs-air-trunnion", -28.5, 70.85 + 6.1, 58.5),
        ("rs-coil-standard", -11.39, 87.96 + 6.1, 63.),
        ("rs-coil-trunnion", -36.39, 62.96 + 6.1, 63.),
    ];
    assert_eq!(shocks::catalog().references.len(), cases.len());
    for (id, start, end, reach) in cases {
        let f: shocks::Fit = serde_json::from_value(json!({"reference":id})).unwrap();
        f.validate().unwrap();
        let r = f.spec().unwrap();
        assert!(shocks::approved_url(&r.sheet) && shocks::approved_url(&r.source));
        assert!(!shocks::approved_url(&format!("{}?other", r.sheet)));
        close(r.drawing["start"], start);
        close(r.drawing["end"], end);
        close(r.drawing["reach"], reach);
        assert!(r.drawing.keys().all(|k| !r.trial.contains_key(k)));
        let mut overrides = f.clone();
        overrides.measures = r.trial.iter().map(|(k, v)| (k.clone(), Some(*v))).collect();
        overrides.validate().unwrap();
        assert_eq!(overrides.report(210., 55.).unwrap()["unknown"], json!([]));
        if r.maker == "RockShox" {
            for (i, eye) in [190., 210., 230., 250.].into_iter().enumerate() {
                let nominal = eye - if r.trunnion { 25. } else { 0. };
                for inc in [-10., -7.5, -5., -2.5, 0., 2.5] {
                    let q = f.report(nominal, 45. + 10. * i as f64 + inc).unwrap();
                    assert_eq!(q["listed"], (-7.5..=0.).contains(&inc));
                }
            }
        } else {
            assert_eq!(r.widths.len(), 2);
            assert_eq!(r.trial["other"], r.trial["drive"]);
            assert_eq!(r.trial["drive"], r.widths[1]);
            assert!(f.report(210., 55.).unwrap()["listed"].is_null());
        }
    }
}
#[test]
fn all_ten_shocks_roll_and_compress_at_either_end_of_all_seven_mechanisms() {
    let axle = xy(-455., 12.);
    for layout in [
        Layout::Horst,
        Layout::Direct,
        Layout::Driven,
        Layout::High,
        Layout::Twin,
        Layout::Six,
        Layout::Floating,
    ] {
        let base = preset(layout, axle);
        let original = Mechanism::new(&base, axle).unwrap();
        let poses = (0..=100)
            .map(|i| original.at(base.stroke * i as f64 / 100.).unwrap().p)
            .collect::<Vec<_>>();
        for r in &shocks::catalog().references {
            for head in [false, true] {
                for flip in [false, true] {
                    let mut a = base.clone();
                    a.hardware.body_at_f = head;
                    a.hardware.shock_fit=Some(serde_json::from_value(json!({"reference":r.id,"flipped":flip,"measures":{"drive":39,"other":28}})).unwrap());
                    let m = Mechanism::new(&a, axle).unwrap();
                    let vals = a
                        .hardware
                        .shock_fit
                        .as_ref()
                        .unwrap()
                        .report(m.eye, a.stroke)
                        .unwrap()["values"]
                        .clone();
                    let n = |k: &str| vals[k].as_f64().unwrap();
                    for (i, expected) in poses.iter().enumerate() {
                        let p = m.at(m.stroke * i as f64 / 100.).unwrap().p;
                        assert_eq!(&p, expected);
                        let bb = shocks::reservoir(&a, &p).unwrap();
                        let (x, y) = if head { (p[F], p[E]) } else { (p[E], p[F]) };
                        let u = (y - x).norm();
                        let z = if flip { -1. } else { 1. };
                        let [v, w, e, f] = bb.corners;
                        close((v - x).dot(u), n("start"));
                        close((w - x).dot(u), n("end"));
                        close((f - v).dot(u.perp()), n("reach") * z);
                        close((w - e).dot(u.perp()), -n("reach") * z);
                        close(bb.hi, if flip { 28. } else { 39. });
                        close(bb.lo, if flip { -39. } else { -28. });
                        let bars = hardware::shock(&a, &p);
                        let b = bars.last().unwrap();
                        close(b.radius, n("diameter") / 2.);
                        if r.style == shocks::Style::Reverse {
                            close((y - b.end).dot(u), n("first"))
                        } else {
                            close((b.start - x).dot(u), n("first"))
                        }
                        if r.style == shocks::Style::Coil {
                            close(b.length, x.distance(y) - n("first") - n("last"))
                        } else {
                            close(b.length, n("length"))
                        }
                    }
                }
            }
        }
    }
}
#[test]
fn trial_positions_are_replayable_and_match_clearance_witnesses() {
    let bike = patch(
        &trail(),
        json!({"plates":{},"shockFit":{"reference":"fox-x2-cross"}}),
    );
    let out = velodraft::request("shock_fit", &json!({"design":bike["design"]})).unwrap();
    let rows = out["positions"].as_array().unwrap();
    assert_eq!(rows.len(), 4);
    assert!(rows[0]["reservoir"]["value"].as_f64().unwrap() > 37.);
    assert_eq!(rows[2]["reservoir"]["status"], "Review");
    assert_eq!(rows[3]["reservoir"]["status"], "Overlap");
    for r in rows {
        let trial = update(&bike, &r["patch"]).unwrap();
        let d = serde_json::from_value(trial["design"].clone()).unwrap();
        let s = solve_doc(&trial).unwrap();
        let a = config(&trial);
        let m = Mechanism::new(&a, s.p["rear"]).unwrap();
        let gaps = clearance::evaluate(&d, &s, &m).unwrap();
        for key in ["body", "reservoir"] {
            let name = if key == "body" { "shock" } else { key };
            let first = gaps
                .iter()
                .find(|g| g.check.to_lowercase().contains(name))
                .unwrap();
            assert_eq!(json!(first), r[key]);
        }
        for key in [
            "Front tire / reservoir",
            "Reservoir / frame",
            "Reservoir / links",
            "Tire / reservoir",
            "Plate / reservoir",
            "Ring / reservoir",
            "Crank / reservoir",
            "Plate / shock",
            "Tire / shock",
            "Shock / frame",
        ] {
            assert!(gaps.iter().any(|g| g.check == key), "{key}");
        }
        let worst = gaps.iter().find(|g| g.check == r["limiting"]).unwrap();
        let actual = frame(&a, &m.at(worst.compression).unwrap().p, 148.);
        assert_eq!(actual["reservoir"], r["frame"]["reservoir"]);
        close(s.m["rearTravel"], 139.864972);
    }
}
#[test]
fn mounting_checks_use_effective_trunnion_and_stack_holds() {
    let tr = patch(
        &trail(),
        json!({"plates":{},"bodyAtF":true,"shockFit":{"reference":"rs-air-trunnion"}}),
    );
    let h = gear(&tr);
    assert!(
        h["holds"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.as_str().unwrap().contains("trunnion"))
    );
    assert_eq!(h["eyes"][1]["trunnion"], true);
    assert_eq!(h["shockFit"]["listed"], false);
    let b = patch(
        &tr,
        json!({"shockFit":{"reference":"rs-coil-standard","measures":{"length":103}}}),
    );
    let h = gear(&b);
    assert_eq!(h["eyes"][1]["trunnion"], false);
    close(h["room"].as_f64().unwrap(), -20.);
    assert!(
        h["holds"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.as_str().unwrap().contains("collapsed room"))
    );
    assert_eq!(h["shockFit"]["listed"], true);
    assert_eq!(
        config(&patch(&b, json!({"shockFit":null})))
            .hardware
            .trunnion(),
        false
    );
}
