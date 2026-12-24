use serde_json::{Value, json};
use velodraft::{
    library::merge_component,
    math::{forward, up},
    project::{CATALOG, new_bike, parse_doc, solve_doc, update},
};

fn mm(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-7, "{a} != {b}")
}
fn road() -> Value {
    new_bike(&json!({"bike":"road"})).unwrap()
}

#[test]
fn all_enve_sizes_project_the_table_in_steerer_axes() {
    let aero = [
        (79.8, 12.5, 170),
        (89.7, 10.4, 176),
        (99.5, 8.2, 177),
        (109.3, 5.8, 179),
        (119.1, 3.4, 190),
        (128.9, 0.8, 194),
    ];
    let high = [
        (77.3, 43.5, 175),
        (87.3, 44.9, 173),
        (97.3, 46.2, 179),
        (107.3, 47.3, 185),
        (117.3, 48.2, 188),
        (127.3, 49., 197),
    ];
    assert_eq!(
        CATALOG["stem"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|p| p["id"].as_str().unwrap().starts_with("enve-"))
            .count(),
        12
    );
    for (name, angle, table) in [("aero", -7., aero), ("high", 12., high)] {
        for (i, (reach, stack, grams)) in table.into_iter().enumerate() {
            let size = 80 + 10 * i;
            let id = format!("enve-{name}-{size}");
            let base = new_bike(&json!({"bike":"road","choices":{"stem":id}})).unwrap();
            assert_eq!(base["version"], 10);
            let saved = parse_doc(&base.to_string(), "catalog").unwrap();
            let g = &saved["design"]["g"];
            assert_eq!(g["stem"].as_f64().unwrap(), size as f64);
            assert_eq!(g["stemAngle"].as_f64().unwrap(), angle);
            assert_eq!(g["stemClamp"], 31.8);
            for h in [68., 73., 77.] {
                let doc = update(
                    &saved,
                    &json!({"g":{"headAngle":h,"spacers":17.,"upperStack":11.}}),
                )
                .unwrap();
                let s = solve_doc(&doc).unwrap();
                let offset = s.p["bar"] - s.p["htTop"];
                mm(offset.dot(forward(h)), reach);
                mm(offset.dot(up(h)), stack + 28.);
                mm((s.p["steerTop"] - s.p["stemFoot"]).len(), 39.5);
                mm((s.p["bar"] - s.p["stemBase"]).angle(), 90. - h + angle);
                let weights = serde_json::to_value(s.weights).unwrap();
                let stem = weights["items"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .find(|r| r["key"] == "stem")
                    .unwrap();
                assert_eq!(stem["grams"].as_f64(), Some(grams as f64));
                assert_eq!(stem["basis"], "Published");
                assert!(stem["source"].as_str().unwrap().starts_with("enve"));
            }
        }
    }
}
#[test]
fn nominal_and_mapped_stems_switch_without_residue() {
    let a = update(&road(), &json!({"choices":{"stem":"enve-high-100"}})).unwrap();
    let b = update(&a, &json!({"choices":{"stem":"enve-aero-100"}})).unwrap();
    let h = a["design"]["g"]["headAngle"].as_f64().unwrap();
    let s = solve_doc(&a).unwrap();
    let delta = s.p["bar"] - solve_doc(&b).unwrap().p["bar"];
    mm(delta.dot(up(h)), 38.);
    mm(delta.dot(forward(h)), -2.2);
    let saved = update(&a, &json!({"g":{"collar":51.5}})).unwrap();
    let tall = solve_doc(&saved).unwrap();
    mm(tall.p["bar"].distance(s.p["bar"]), 0.);
    mm(tall.m["steererLength"] - s.m["steererLength"], 12.);
    for patch in [
        json!({"g":{"stem":95}}),
        json!({"g":{"stemAngle":9}}),
        json!({"choices":{"stem":"s-100"}}),
    ] {
        let n = update(&a, &patch).unwrap();
        assert!(n["version"].as_u64().unwrap() < 10);
        assert_eq!(n["design"]["g"]["stemReach"].as_f64(), Some(0.));
    }
    let mut legacy = a.clone();
    merge_component(&mut legacy, &a["design"], "STEM").unwrap();
    assert_eq!(legacy["design"]["g"]["stemStack"].as_f64(), Some(0.));
    let mut corrupt = a.clone();
    corrupt["design"]["g"]
        .as_object_mut()
        .unwrap()
        .remove("stemStack");
    assert!(parse_doc(&corrupt.to_string(), "corrupt").is_err());
    for patch in [
        json!({"stemReach":55}),
        json!({"stemStack":3}),
        json!({"stemReach":0,"stemStack":19}),
        json!({"stemReach":-10,"stemStack":0}),
    ] {
        assert!(update(&a, &json!({"g":patch})).is_err());
    }
    let fixed = update(&a, &json!({"g":{"frontMode":"bar"}})).unwrap();
    let swapped = update(&fixed, &json!({"choices":{"stem":"enve-aero-110"}})).unwrap();
    let locked = solve_doc(&swapped).unwrap();
    mm(locked.p["bar"].distance(s.p["bar"]), 0.);
}

#[test]
fn aero_spacer_and_steerer_checks_apply_only_to_this_model() {
    let select = |name: &str, spacers: f64, steerer: f64| {
        let doc = update(
            &road(),
            &json!({"choices":{"stem":name},"g":{"spacers":spacers,"steerer":steerer}}),
        )
        .unwrap();
        solve_doc(&doc)
            .unwrap()
            .issues
            .into_iter()
            .filter(|q| q.text.contains("Aero Road"))
            .map(|q| q.level)
            .collect::<Vec<_>>()
    };
    assert!(select("enve-aero-100", 40., 28.575).is_empty());
    assert_eq!(select("enve-aero-100", 40.1, 28.6), ["warning"]);
    assert_eq!(select("enve-aero-100", 30., 31.8), ["error"]);
    assert!(select("enve-high-100", 41., 28.6).is_empty());
    assert!(select("s-100", 45., 25.4).is_empty());
}
