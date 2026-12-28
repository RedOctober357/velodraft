use serde_json::{Value, json};
use velodraft::{
    project::{new_bike, normalize, solve_doc, update},
    rear_parts::{PARTS, source},
    setups,
};

fn part(d: &Value, slot: &str, id: &str) -> Result<Value, String> {
    update(d, &json!({"framePart":{"slot":slot,"id":id}}))
}
fn trail() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}

#[test]
fn every_catalog_option_is_a_reversible_draft() {
    let original = trail();
    let mut ids = std::collections::HashSet::new();
    for (slot, specs) in PARTS.as_object().unwrap() {
        for row in specs.as_array().unwrap() {
            let id = row["id"].as_str().unwrap();
            assert!(ids.insert(id));
            assert!(source(slot, id, false).is_some());
            let after = part(&original, slot, id).unwrap_or_else(|err| panic!("{id}: {err}"));
            let g = &after["design"]["g"];
            for key in [
                "hubWidth",
                "chainstay",
                "bbWidth",
                "headAngle",
                "rearDia",
                "reach",
                "rearTire",
            ] {
                assert_eq!(g[key], original["design"]["g"][key], "{id}: {key}");
            }
            assert_eq!(after["hardware"]["choices"][slot], id);
            for group in ["stayJoints", "hoods"] {
                for j in after["design"][group].as_array().into_iter().flatten() {
                    assert_eq!(j["draft"], true, "{} {:?}", id, j)
                }
            }
            if slot == "yoke" {
                assert_eq!(
                    after["design"]["stayJoints"].as_array().unwrap().len(),
                    if row["single"] == true { 1 } else { 2 }
                );
                assert_eq!(g["yokeDs"], row["single"] == true);
            } else if row["kind"] == "hood" {
                let pads = &after["design"]["hoods"];
                let mixed = row["leftPlug"].is_number();
                assert_eq!(pads.as_array().unwrap().len(), if mixed { 3 } else { 4 });
                if mixed {
                    let joints = after["design"]["stayJoints"].as_array().unwrap();
                    assert!(pads.as_array().unwrap().iter().all(|v| v["id"] != "csL"));
                    assert!(joints.iter().any(|j| j["id"] == "csL"
                        && j["kind"] == "plug"
                        && j["diameter"] == row["leftPlug"]));
                    assert_eq!(g["asymmetric"], true);
                }
            }
            let saved = normalize(after.clone()).unwrap();
            assert_eq!(saved["hardware"], after["hardware"]);
            solve_doc(&saved).unwrap();
        }
    }
    assert!(ids.len() >= 36);
}
#[test]
fn hardware_updates_preserve_the_other_end_and_measured_weights() {
    let d = update(&trail(), &json!({"weights":{"yoke":200,"dropouts":162}})).unwrap();
    let first = part(&d, "dropout", "dso22").unwrap();
    let second = part(&first, "yoke", "jb38").unwrap();
    let y = &second["design"]["stayJoints"];
    assert_eq!(second["design"]["hoods"], first["design"]["hoods"]);
    assert_eq!(y[0]["diameter"], 17.2);
    assert_eq!(y[0]["depth"].as_f64(), Some(6.));
    let third = part(&second, "dropout", "lr29a2").unwrap();
    assert_eq!(&third["design"]["stayJoints"], y);
    let t = &third["design"];
    assert_eq!(t["g"]["sliderModel"], "fixed");
    assert_eq!(t["g"]["sliderLift"].as_f64(), Some(0.0));
    assert_eq!(t["hoods"][0]["od"].as_f64(), Some(63.6));
    assert_eq!(t["hoods"][1]["od"].as_f64(), Some(30.));
    let fourth = part(&third, "yoke", "cobra-v19").unwrap();
    assert_eq!(fourth["design"]["stayJoints"].as_array().unwrap().len(), 1);
    let fifth = part(&fourth, "yoke", "none").unwrap();
    assert!(fifth["design"]["stayJoints"].is_null());
    assert_eq!(fifth["design"]["g"]["yoke"], false);
    assert_eq!(fifth["design"]["hoods"], t["hoods"]);
    assert_eq!(fifth["hardware"]["choices"]["dropout"], "lr29a2");
    assert!(fifth["hardware"]["choices"]["yoke"].is_null());
    assert_eq!(fifth["design"]["weights"], d["design"]["weights"]);
}
#[test]
fn avoid_mistaken_replacement() {
    let d = trail();
    assert!(part(&d, "yoke", "dso22").is_err());
    assert!(part(&d, "dropout", "").is_err());
    assert!(
        part(
            &setups::action(&d, &json!({"action":"lock"})).unwrap(),
            "dropout",
            "dso22"
        )
        .is_err()
    );
    assert!(
        update(
            &d,
            &json!({"framePart":{"slot":"dropout","id":"dso22"},"g":{"reach":2}})
        )
        .is_err()
    );
    let mut placed = d.clone();
    placed["drawing"]["models"] = json!([{"mount":"dropout"}]);
    assert!(
        part(&placed, "dropout", "dso22")
            .unwrap_err()
            .contains("placed")
    );
    let full = new_bike(&json!({"bike":"trail","layout":"horst"})).unwrap();
    assert!(part(&full, "dropout", "dso22").is_err());
    let udh = part(&d, "dropout", "c82").unwrap();
    let g = &udh["design"]["g"];
    assert_eq!(g["axleThread"].as_f64(), Some(1.));
    let vgs = part(&udh, "dropout", "vgs").unwrap();
    let g = &vgs["design"]["g"];
    assert_eq!(g["sliderModel"], "custom");
    assert_eq!(g["rearBrakeMount"], "IS");
    assert_eq!(g["hanger"], "sliding");
    assert_eq!(vgs["hardware"]["choices"]["hanger"], "sliding");
}

fn apply(d: &Value, part: Value) -> Value {
    update(d, &json!({"framePart":part})).unwrap()
}
#[test]
fn matching_inserts_retain_measured_hangers_and_welded_stays() {
    let d = trail();
    let start = apply(
        &d,
        json!({"slot":"dropout","id":"dso22","insert":"DR4137/DR4027"}),
    );
    let before = solve_doc(&start).unwrap();
    assert_eq!(start["design"]["g"]["rearAxle"].as_f64(), Some(12.));
    assert_eq!(start["design"]["g"]["rearBrakeMount"], "Post mount");
    let trial = apply(&start, json!({"slot":"insert","id":"DR4145/DR4146"}));
    let after = solve_doc(&trial).unwrap();
    for id in ["cs", "csL", "ss", "ssL", "tt", "dt", "st"] {
        assert!((before.tubes[id].length - after.tubes[id].length).abs() < 1e-6);
    }
    let g = &trial["design"]["g"];
    assert_eq!(g["sliderTravel"].as_f64(), Some(4.));
    assert_eq!(g["sliderOffset"].as_f64(), Some(9.));
    assert!((after.p["rear"].x - before.p["rear"].x + 9.).abs() < 1e-6);
    assert_eq!(g["axleThread"].as_f64(), Some(1.));
    assert_eq!(g["csEndX"].as_f64(), Some(53.));
    let back = apply(&trial, json!({"slot":"insert","id":"DR4137/DR4041"}));
    let g = &back["design"]["g"];
    assert_eq!(g["sliderPosition"].as_f64(), Some(9.));
    assert_eq!(g["sliderTravel"].as_f64(), Some(20.));
    assert_eq!(g["rearBrakeMount"], "Flat mount");
    let unchanged = apply(
        &start,
        json!({"slot":"insert","id":"DR4145/DR4146","keep":"axle","offset":8.5}),
    );
    let new = solve_doc(&unchanged).unwrap();
    assert!((before.p["rear"].x - new.p["rear"].x).abs() < 1e-6);
    assert_eq!(unchanged["design"]["g"]["csEndX"].as_f64(), Some(52.5));
    assert!((before.tubes["cs"].length - new.tubes["cs"].length).abs() > 5.);
    let fixed = part(&back, "dropout", "x12").unwrap();
    assert!(fixed["hardware"]["choices"]["insert"].is_null());
    assert_eq!(fixed["design"]["g"]["sliderOffset"].as_f64(), Some(0.));
}
#[test]
fn fitting_families_cannot_cross_or_reset_stay_landings() {
    use velodraft::rear_parts::FITTINGS;
    let start = trail();
    for row in FITTINGS.as_object().unwrap().values() {
        let mut keys = std::collections::HashSet::new();
        for s in row.as_array().unwrap() {
            assert!(keys.insert(s["id"].as_str().unwrap()));
            assert!(!s["title"].as_str().unwrap().is_empty());
        }
    }
    let first = apply(
        &start,
        json!({"slot":"dropout","id":"ds0030","fitting":"DR4147/DR4048"}),
    );
    assert_eq!(first["design"]["g"]["rearBrakeMount"], "Flat mount");
    assert_eq!(first["design"]["g"]["rearAxle"].as_f64(), Some(12.));
    assert_eq!(first["hardware"]["choices"]["fitting"], "DR4147/DR4048");
    for mismatch in [
        json!({"slot":"insert","id":"DR4145/DR4146"}),
        json!({"slot":"fitting","id":"DR4145/DR4146"}),
        json!({"slot":"fitting","id":"single-post"}),
        json!({"slot":"dropout","id":"vgs","fitting":"DR4147/DR4048"}),
        json!({"slot":"dropout","id":"ds0001","fitting":"DR4147/DR4048","insert":"DR4145/DR4146"}),
        json!({"slot":"yoke","id":"jb38","fitting":"bare"}),
    ] {
        assert!(update(&first, &json!({"framePart":mismatch})).is_err());
    }
    let mut moved = first.clone();
    moved["design"]["g"]["csEndX"] = json!(61.2);
    let geared = part(&moved, "fitting", "DR4015/DR4016").unwrap();
    let g = &geared["design"]["g"];
    assert_eq!(g["csEndX"], 61.2);
    assert_eq!(g["rearAxle"].as_f64(), Some(10.));
    assert_eq!(g["rearBrakeMount"], "IS");
    assert_eq!(g["axleThread"].as_f64(), Some(0.));
    let mut changed = geared.clone();
    changed["design"]["g"]["rearAxle"] = json!(12);
    let study = solve_doc(&changed).unwrap();
    assert!(
        study
            .issues
            .iter()
            .any(|i| i.area == "dropout" && i.text.contains("differs from the selected fitting"))
    );
    let mut protected = first.clone();
    protected["drawing"]["models"] = json!([{"mount":"dropout"}]);
    assert!(part(&protected, "fitting", "DR4015/DR4016").is_err());
    let locked = setups::action(&first, &json!({"action":"lock"})).unwrap();
    assert!(part(&locked, "fitting", "DR4015/DR4016").is_err());
    let vgs = apply(
        &first,
        json!({"slot":"dropout","id":"vgs","fitting":"geared-post"}),
    );
    let ss = part(&vgs, "fitting", "single-is").unwrap();
    assert_eq!(ss["design"]["hoods"], vgs["design"]["hoods"]);
    assert_eq!(ss["design"]["g"]["hanger"], "fixed");
    assert_eq!(ss["design"]["g"]["rearBrakeMount"], "IS");
    let conventional = apply(
        &ss,
        json!({"slot":"dropout","id":"adg400","insert":"DR4145/DR4146"}),
    );
    assert!(conventional["hardware"]["choices"]["fitting"].is_null());
    assert!(
        solve_doc(&conventional)
            .unwrap()
            .issues
            .iter()
            .any(|i| i.text.contains("ADG-400"))
    );
}

#[test]
fn tange_plug_is_brake_side_only_and_requires_measurements() {
    let tange = part(&trail(), "dropout", "tange-lr26").unwrap();
    let d = &tange["design"];
    assert_eq!(d["g"]["asymmetric"], true);
    let pads = d["hoods"].as_array().unwrap();
    assert_eq!(pads.len(), 3);
    assert!(pads.iter().all(|p| p["draft"] == true && p["id"] != "csL"));
    let joints = d["stayJoints"].as_array().unwrap();
    assert_eq!(joints.len(), 1);
    let j = &joints[0];
    assert_eq!(j["kind"], "plug");
    assert_eq!(j["id"], "csL");
    assert_eq!(j["diameter"], 14.5);
    assert_eq!(j["draft"], true);
    assert_eq!(j["depth"].as_f64(), Some(0.));
    let yoke = part(&tange, "yoke", "strato-mtb-bsa").unwrap();
    assert_eq!(yoke["design"]["stayJoints"][0], *j);
}

#[test]
fn disallow_mismatched_axles_brakes_and_windows() {
    let d = trail();
    let start = part(&d, "dropout", "ds1007").unwrap();
    for id in [
        "DR4145/DR4027",
        "DR4137/DR4146",
        "DR4006/DR4041",
        "DR4139/DR4009",
        "DR4137",
        "DR4005/DR9999",
    ] {
        assert!(part(&start, "insert", id).is_err());
    }
    assert!(part(&d, "insert", "DR4137/DR4027").is_err());
    for opt in [
        json!({"slot":"insert","id":"DR4145/DR4146","offset":28}),
        json!({"slot":"insert","id":"DR4145/DR4146","position":4.01}),
    ] {
        assert!(update(&start, &json!({"framePart":opt})).is_err());
    }
}
#[test]
fn all_listed_pairs_fit_conventional_bodies_and_clear_after_replacement() {
    use velodraft::inserts::INSERTS;
    let d = trail();
    let mut count = 0;
    for r in INSERTS["drive"].as_array().unwrap() {
        for l in r["allowed"].as_array().unwrap() {
            let id = format!("{}/{}", r["id"].as_str().unwrap(), l.as_str().unwrap());
            let start = apply(&d, json!({"slot":"dropout","id":"ds1001","insert":id}));
            assert_eq!(start["hardware"]["choices"]["insert"], id);
            let after = part(&start, "dropout", "c82").unwrap();
            assert_eq!(after["hardware"]["choices"]["dropout"], "c82");
            assert!(after["hardware"]["choices"]["insert"].is_null());
            count += 1;
        }
    }
    assert_eq!(count, 29);
}

#[test]
fn matched_window_cannot_be_expanded_in_trial_or_raw_patch() {
    let d = velodraft::project::new_bike(&json!({"bike":"trail"})).unwrap();
    let n = apply(
        &d,
        json!({"slot":"dropout","id":"ds1001","insert":"DR4145/DR4146"}),
    );
    for patch in [
        json!({"g":{"sliderTravel":20.3}}),
        json!({"g":{"sliderOffset":-2.}}),
        json!({"g":{"sliderOffset":16.4}}),
    ] {
        assert!(velodraft::project::update(&n, &patch).is_err());
    }
    let changed =
        velodraft::project::update(&n, &json!({"g":{"sliderPosition":3.4,"sliderTravel":3.8}}))
            .unwrap();
    assert_eq!(changed["hardware"]["choices"]["insert"], "DR4145/DR4146");
}
