use serde_json::{json, Value};
use std::f64::consts::PI;
use velodraft::{
    miter,
    model::Design,
    project::{new_bike, normalize, solve_doc, update, CATALOG},
    solve::solve,
    weights,
};
fn near(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-5, "{a} vs {b}");
}
fn bike() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}
fn result(doc: &Value) -> Value {
    json!(solve_doc(doc).unwrap().weights)
}
fn find<'a>(weights: &'a Value, key: &str) -> &'a Value {
    weights["items"]
        .as_array()
        .unwrap()
        .iter()
        .find(|r| r["key"] == key)
        .unwrap_or_else(|| panic!("Missing {key}"))
}

#[test]
fn all_starters_add_up_without_rider_or_legacy_fit_mass() {
    for template in CATALOG["bikes"].as_array().unwrap() {
        let d = new_bike(&json!({"bike":template["id"]})).unwrap();
        let sol = solve_doc(&d).unwrap();
        let w = json!(&sol.weights);
        assert!(sol.weights.held.is_empty());
        assert!(sol.weights.cut_tubes < sol.m["frameMass"]);
        let parts = w["items"].as_array().unwrap();
        let sum = |frame: bool| {
            parts.iter().filter(|v| v["frame"] == frame).map(|v| v["grams"].as_f64().unwrap()).sum::<f64>()
        };
        near(sum(true), sol.m["bareFrameMass"]);
        near(sum(false), sol.m["componentMass"]);
        near(sum(true) + sum(false), sol.m["completeBikeMass"]);
        if template["id"]=="balance12" {
            assert!(sum(true)>500. && sum(true)<1200.);
            assert!(parts.iter().any(|v|v["key"]=="rearRotor"));
            assert!(!parts.iter().any(|v|matches!(v["key"].as_str(),Some("cranks"|"chain"|"frontRotor"|"pedals"|"bbUnit"))));
        } else {
            assert!(sum(true) > 1000. && sum(false) > 3500.);
        }
        for item in parts {
            let key = item["key"].as_str().unwrap();
            weights::check_key(key).unwrap();
            assert_eq!(parts.iter().filter(|v| v["key"] == key).count(), 1);
        }
        let change = update(&d, &json!({"g":{"riderMass":92,"bikeMass":21,"crankAngle":80}})).unwrap();
        assert_eq!(w, result(&change));
        if template["id"] == "trail" {
            let next = solve_doc(&update(&d, &json!({"g":{"sag":0}})).unwrap()).unwrap();
            assert!(next.m["headLength"] < sol.m["headLength"]);
            assert!(next.m["bareFrameMass"] < sol.m["bareFrameMass"]);
        }
    }
}

#[test]
fn circular_constant_wall_integrates_the_signed_cut_depth() {
    let mut d = Design::default();
    let t = d.tubes.get_mut("tt").unwrap();
    t.wa = 0.85;
    t.wb = 0.85;
    t.wall = 0.85;
    t.h = 31.8;
    t.h2 = 31.8;
    t.w = 31.8;
    t.w2 = 31.8;
    let s = solve(&d).unwrap();
    let m = &s.tubes["tt"];
    let mut loss = 0.;
    for end in [true, false] {
        let p = miter::pattern(&d, &s, "tt", end, 720).unwrap();
        assert!(p.issue.is_none());
        loss += p.points.iter().take(720).map(|v| v[1]).sum::<f64>() / 720.;
    }
    let scale = PI * 0.85 * (31.8 - 0.85) * 0.00785;
    near(m.mass, m.length * scale);
    near(m.cut_mass, loss * scale);
    let mass = |d: &Design| solve(d).unwrap().m["bareFrameMass"];
    let base = mass(&d);
    d.tubes.get_mut("tt").unwrap().custom_density = 3.925;
    assert!((base - mass(&d) - (m.mass - m.cut_mass) * 0.5).abs() < 0.11);
}

#[test]
fn published_presets_are_distinct_and_edited_parts_revert_to_estimates() {
    let d = bike();
    let base = result(&d);
    for (k, n) in [("bar", 235.), ("post", 498.), ("stem", 163.)] {
        near(find(&base, k)["grams"].as_f64().unwrap(), n);
        assert_eq!(find(&base, k)["basis"], "Published");
    }
    for (k, n) in [("alu-800-35", 337.), ("e-800-35", 238.)] {
        let d = update(&d, &json!({"choices":{"bar":k}})).unwrap();
        near(find(&result(&d), "bar")["grams"].as_f64().unwrap(), n);
    }
    let edit = update(&d, &json!({"g":{"barWidth":760,"postShim":10,"stem":47}})).unwrap();
    let w = result(&edit);
    assert!(find(&w, "bar")["grams"].as_f64().unwrap() < 235.);
    assert_eq!(find(&w, "bar")["basis"], "Estimate");
    assert_eq!(find(&w, "post")["basis"], "Published");
    assert_eq!(find(&w, "stem")["basis"], "Estimate");
    let custom = update(&edit, &json!({"g":{"postLength":480}})).unwrap();
    assert_eq!(find(&result(&custom), "post")["basis"], "Estimate");
}
#[test]
fn grams_override_auto_values_and_a_weighed_frame_replaces_the_sum_once() {
    let d = bike();
    let w = solve_doc(&d).unwrap().weights;
    let a = update(&d, &json!({"weights":{"pedals":0,"post":510.5,"tube.st":101.1,"frame":2142}})).unwrap();
    let b = normalize(serde_json::from_str(&a.to_string()).unwrap()).unwrap();
    let s = solve_doc(&b).unwrap();
    near(s.weights.frame, 2142.);
    near(s.weights.complete, 2142. + w.parts - 370. + 12.5);
    near(s.m["frameMass"], solve_doc(&d).unwrap().m["frameMass"]);
    assert_eq!(d["design"]["g"], b["design"]["g"]);
    let reset = update(&b, &json!({"weights":{"frame":null}})).unwrap();
    near(s.weights.calculated_frame, solve_doc(&reset).unwrap().weights.frame);
    let orig = update(&reset, &json!({"weights":{"pedals":null,"post":null,"tube.st":null}})).unwrap();
    assert_eq!(result(&orig), result(&d));
    assert!(orig["design"].get("weights").is_none());
    for weights in [
        json!({"bad":12}),
        json!({"bad":null}),
        json!({"fork":-1}),
        json!({"post":100001}),
        json!({"frame":0}),
        json!({"bar":"0"}),
        json!(false),
    ] {
        assert!(update(&d, &json!({"weights":weights})).is_err());
    }
}

#[test]
fn disabled_items_do_not_add_mass_or_erase_user_data() {
    let d =
        update(&bike(), &json!({"weights":{"rearMech":900,"frontRotor":400,"remote":60,"tube.tt":77}})).unwrap();
    let switched =
        update(&d, &json!({"choices":{"post":"mtb","brake":"none","gearing":"single"},"g":{"topPresent":false}}))
            .unwrap();
    let w = result(&switched);
    for key in ["rearMech", "frontRotor", "remote", "tube.tt"] {
        assert!(w["inactive"].as_array().unwrap().contains(&json!(key)));
        assert!(w["items"].as_array().unwrap().iter().all(|a| a["key"] != key));
    }
    let refitted = update(&switched, &json!({"choices":{"gearing":"xs1275"}})).unwrap();
    near(find(&result(&refitted), "rearMech")["grams"].as_f64().unwrap(), 900.);
}

#[test]
fn asymmetric_legacy_templates_can_share_the_right_profile() {
    let mut d = Design::default();
    d.g.asymmetric = true;
    d.tubes.remove("csL");
    d.tubes.remove("ssL");
    let w = json!(solve(&d).unwrap().weights);
    for id in ["tube.csL", "tube.ssL"] {
        assert!(find(&w, id)["grams"].as_f64().unwrap() > 0.)
    }
}

#[test]
fn paired_stays_bridges_hardware_and_held_contours() {
    let base = bike();
    let d = update(
        &base,
        &json!({"g":{"enableCSBridge":true,"enableSSBridge":true,"sliderModel":"dso22"},
        "mounts":[{"tube":"dt","offset":205,"count":3},{"enabled":false}],
        "routes":[{"enabled":false},{"kind":"guide","tube":"tt","offset":132}]}),
    )
    .unwrap();
    let w = result(&d);
    for k in ["tube.cs", "tube.csL", "tube.ss", "tube.ssL", "tube.sbr", "tube.cbr", "inserts"] {
        assert!(find(&w, k)["grams"].as_f64().unwrap() > 0.)
    }
    near(find(&w, "dropouts")["grams"].as_f64().unwrap(), 190.);
    near(
        find(&w, "fittings")["grams"].as_f64().unwrap()
            - find(&result(&base), "fittings")["grams"].as_f64().unwrap(),
        17.,
    );
    let held = update(&base, &json!({"tubes":{"tt":{"w":85,"w2":85}}})).unwrap();
    let s = solve_doc(&held).unwrap();
    assert!(s.weights.held.iter().any(|name| name == "Top tube"));
    near(s.tubes["tt"].cut_mass, 0.);
}
