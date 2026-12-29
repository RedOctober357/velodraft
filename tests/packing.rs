use serde_json::{Value, json};
use velodraft::{
    model::Design,
    mounts::removal,
    project::{new_bike, normalize, solve_doc, update},
    setups::action,
};

fn bike(patch: Value) -> Value {
    new_bike(&json!({"bike":"trail","patch":patch})).unwrap()
}
fn strap(tube: &str, at: f64) -> Value {
    json!({"kind":"wrap","tube":tube,"at":at,"count":1,"pitch":64,"width":16,"color":"#314867"})
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} vs {b}")
}

#[test]
fn all_modes_preserve_boss_marks_and_overrides_even_on_locked_frame() {
    let doc = bike(json!({
        "mounts":[
            {"tube":"dt","offset":224,"base":15,"grams":90,"contentsGrams":600},
            {"tube":"st","offset":155,"base":15,"grams":100,"contentsGrams":123,"mockup":true},
            {"tube":"dt","offset":114,"base":15,"grams":20,"contentsGrams":1000,"enabled":false}
        ],
        "bags":[
            {"kind":"bar","grams":169,"contentsGrams":488},
            {"kind":"fork","side":"both","grams":88,"contentsGrams":240,
             "points":[{"x":-50,"y":50},{"x":50,"y":50},{"x":0,"y":180}]},
            {"kind":"partial","grams":92,"contentsGrams":42,"enabled":false}
        ],
        "weights":{"bags":411,"cargo":103}
    }));
    let packed = action(&doc, &json!({"action":"duplicate","name":"Luggage"})).unwrap();
    let solved = solve_doc(&packed).unwrap();
    let totals = &solved.weights.loadout;
    close(totals.contents, 600. + 488. + 2. * 240.);
    close(totals.empty - totals.bike, 411. + 103.);
    close(totals.packed - totals.empty, totals.contents);
    close(solved.weights.complete, totals.packed);
    let mut d = packed.clone();
    for (mode, mass) in [
        ("bike", totals.bike),
        ("empty", totals.empty),
        ("packed", totals.packed),
    ] {
        d = normalize(update(&d, &json!({"loadout":mode})).unwrap()).unwrap();
        assert_eq!(d["version"], 15);
        assert_eq!(d["setups"]["locked"], true);
        for k in ["g", "bags", "mounts", "weights"] {
            assert_eq!(d["design"][k], packed["design"][k])
        }
        let s = solve_doc(&d).unwrap();
        close(s.weights.complete, mass);
        close(s.m["completeBikeMass"], mass);
        assert_eq!(s.m["bossCount"], 2.);
        assert_eq!(s.mounts[0].marks[0].a, 224.);
        assert!(s.mounts[1].marks.is_empty());
        assert_eq!(s.mounts[1].proposed.len(), 2);
        assert_eq!(s.bags[0].ties.len(), solved.bags[0].ties.len());
        let items = serde_json::to_value(s.weights.items).unwrap();
        let sum = items
            .as_array()
            .unwrap()
            .iter()
            .filter(|q| q["frame"] == false)
            .map(|q| q["grams"].as_f64().unwrap())
            .sum::<f64>();
        close(sum, s.weights.parts)
    }
    assert_eq!(d["design"], packed["design"])
}

#[test]
fn optional_fields_do_not_upgrade_existing_drawings() {
    let old = bike(json!({"bags":[{"kind":"bar","attachments":[strap("bar",100.)]}]}));
    assert_eq!(old["version"], 13);
    let off = update(&old, &json!({"loadout":"bike"})).unwrap();
    assert_eq!(off["version"], 15);
    let restored = update(&off, &json!({"loadout":"packed"})).unwrap();
    assert_eq!(old["design"], restored["design"]);
    assert_eq!(restored["version"], 13);
    for patch in [
        json!({"loadout":"unknown"}),
        json!({"bags":[{"kind":"bar","attachmentGap":-1}]}),
        json!({"bags":[{"kind":"bar","attachmentGap":201}]}),
        json!({"bags":[{"kind":"bar","contentsGrams":-1}]}),
        json!({"mounts":[{"tube":"dt","contentsGrams":-12}]}),
    ] {
        assert!(update(&old, &patch).is_err(), "{patch}")
    }
}

#[test]
fn mirrored_stations_and_tab_offsets_are_opposite() {
    let mut a = strap("bar", -110.);
    a["mirrored"] = json!(true);
    a["pitch"] = json!(220);
    a["count"] = json!(2);
    a["offset"] = json!(9);
    let doc = bike(json!({"bags":[{"kind":"bar","attachments":[a]}]}));
    assert_eq!(doc["version"], 15);
    let s = solve_doc(&doc).unwrap();
    let ties = &s.bags[0].ties;
    assert_eq!(ties.len(), 2);
    assert!(update(&doc, &json!({"bags":[{"kind":"top","attachments":[a]}]})).is_err());
    close(ties[0].station, -ties[1].station);
    close(ties[0].at.z, -ties[1].at.z);
    close(ties[0].at.x, ties[1].at.x);
    close(ties[0].at.y, ties[1].at.y);
    for (key, value) in [
        ("tube", json!("tt")),
        ("kind", json!("lace")),
        ("at", json!(-109)),
        ("count", json!(1)),
        ("pitch", json!(219.9)),
    ] {
        let mut invalid = a.clone();
        invalid[key] = value;
        assert!(
            update(
                &doc,
                &json!({"bags":[{"kind":"bar","attachments":[invalid]}]})
            )
            .is_err(),
            "{key}"
        )
    }
}

#[test]
fn gap_is_bidirectional_accepts_exact_touch_and_does_not_move_saved_stations() {
    let make = |at| {
        bike(json!({"bags":[
            {"kind":"bar","attachmentGap":5,"attachments":[strap("bar",70.)]},
            {"kind":"bar","attachmentGap":12,"attachments":[strap("bar",at)]}
        ]}))
    };
    for (at, expected) in [(97.95, true), (98., false), (98.01, false)] {
        let s = solve_doc(&make(at)).unwrap();
        assert_eq!(s.bags[1].ties[0].station, at);
        for plan in s.bags {
            assert_eq!(
                plan.warnings.iter().any(|m| m.contains("Less than 12 mm")),
                expected
            )
        }
    }
    let mut a = strap("tt", 220.);
    a["count"] = json!(2);
    a["pitch"] = json!(23.);
    let s = solve_doc(&bike(
        json!({"bags":[{"kind":"partial","attachmentGap":8,"attachments":[a]}]}),
    ))
    .unwrap();
    assert!(
        s.bags[0]
            .warnings
            .iter()
            .any(|m| m.contains("between straps"))
    );
}

#[test]
fn removal_detects_the_first_intersection_and_is_not_a_layout_edit() {
    let doc = bike(json!({"mounts":[{"tube":"dt","offset":210,"base":18}]}));
    let d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    let s = solve_doc(&doc).unwrap();
    let r = removal(&d, &s, 0, 260., 5.).unwrap();
    let contact = r["contact"]["at"].as_f64().unwrap();
    let margin = r["margin"]["at"].as_f64().unwrap();
    assert_eq!(r["contact"]["nearest"], "Top tube");
    assert!(contact > 237. && contact < 240.);
    assert!(margin < contact && margin > 220.);
    for (distance, threshold, hit) in [
        (margin - 0.1, 5., false),
        (margin + 0.1, 5., true),
        (contact - 0.1, 0.01, false),
        (contact + 0.1, 0.01, true),
    ] {
        // Compare with the ordinary solved Slide out field on either side.
        let mut rows = doc["design"]["mounts"].clone();
        rows[0]["extract"] = json!(distance);
        let reserved = update(&doc, &json!({"mounts":rows})).unwrap();
        let gap = solve_doc(&reserved).unwrap().mounts[0].gap.unwrap();
        assert_eq!(gap < threshold, hit);
    }
    assert_eq!(s.mounts[0].spec.extract, 0.);
    close(s.mounts[0].gap.unwrap(), r["seated"].as_f64().unwrap());
    assert_eq!(s.mounts[0].marks[0].a, 210.);
    assert!(removal(&d, &s, 0, 1001., 0.).is_err());
    assert!(removal(&d, &s, 1, 50., 0.).is_err());
}

#[test]
fn removal_keeps_the_project_axle_datum_and_reused_boss_allowance() {
    let doc = bike(json!({"mounts":[
        {"tube":"dt","cargo":false,"offset":210},
        {"tube":"dt","offset":210,"mockup":true,"base":18,"lift":7}
    ]}));
    let d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    let s = solve_doc(&doc).unwrap();
    let r = removal(&d, &s, 1, 50., 5.).unwrap();
    close(r["seated"].as_f64().unwrap(), s.mounts[1].gap.unwrap());
    assert!(r["margin"].is_null());

    // The full-suspension frame is solved at top-out. Treating its front
    // axle as sagged shifts the wheel sweep and can hide a real collision.
    let doc = bike(json!({"linkage":{"layout":"horst"},"mounts":[
        {"tube":"dt","offset":250,"base":20,"below":true,"length":160}
    ]}));
    let d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    let s = solve_doc(&doc).unwrap();
    let r = removal(&d, &s, 0, 125., 5.).unwrap();
    close(r["seated"].as_f64().unwrap(), s.mounts[0].gap.unwrap());
    assert_eq!(r["contact"]["nearest"], "Front tire travel");
    assert_eq!(r["contact"]["at"], 0);
    assert_eq!(r["incomplete"], false);
}

#[test]
fn removal_includes_visible_trials_and_ignores_simultaneous_pulls() {
    let base = bike(json!({"mounts":[
        {"tube":"dt","offset":125,"base":15,"length":110},
        {"tube":"dt","offset":340,"base":15,"length":110,"extract":170,"reverse":true,"mockup":true}
    ]}));
    let d: Design = serde_json::from_value(base["design"].clone()).unwrap();
    let s = solve_doc(&base).unwrap();
    let r = removal(&d, &s, 0, 250., 5.).unwrap();
    assert_eq!(r["contact"]["nearest"], "Row 2");
    assert!(r["contact"]["at"].as_f64().unwrap() > 50.);
    assert!(r["seated"].as_f64().unwrap() > 5.);
    let obstacles = update(&base, &json!({"bags":[{"kind":"full"}]})).unwrap();
    let d: Design = serde_json::from_value(obstacles["design"].clone()).unwrap();
    let r = removal(&d, &solve_doc(&obstacles).unwrap(), 0, 250., 5.).unwrap();
    assert_eq!(r["contact"]["at"], 0);
    assert_eq!(r["contact"]["nearest"], "Bag 1");
}
