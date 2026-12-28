//! Orthographic bar-bag profiles. Analytical reference shapes never depend
//! on display sampling, camera angle or a particular third-party model.
use serde_json::{Value, json};
use velodraft::{
    bags::{Bag, Kind, cargo_gap},
    math::xy,
    model::Design,
    mounts::Envelope,
    project::{new_bike, parse_doc, update},
    solve::solve,
};

fn base() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}
fn bike() -> Design {
    serde_json::from_value(base()["design"].clone()).unwrap()
}
fn wedge() -> Value {
    json!({"kind":"handlebar","width":100,"points":[
        {"x":-150,"y":-100},{"x":150,"y":-100},{"x":150,"y":100},{"x":-150,"y":100}],
        "sideProfile":[{"level":0,"back":0,"front":0.5},{"level":1,"back":0,"front":1}],
        "finish":{"face":{"name":"Main","gsm":200,"color":"#EF7311"},
            "edge":{"name":"Edge","gsm":300,"color":"#223344"},
            "reinforcement":{"name":"Patch","gsm":300,"color":"#445566"},"patchArea":0,
            "trim":"#112233","zip":"#EE5511","piping":{"diameter":4,"color":"#331122"}}})
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}")
}
#[test]
fn wedge_follows_front_face_preserves_nominal_depth_and_solves_volume_mass_and_contact() {
    let mut d = bike();
    let mut w = wedge();
    d.bags = vec![serde_json::from_value(w.clone()).unwrap()];
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    close(p.liters, 4.5);
    close(p.area, 60000.);
    close(p.panel_area, 60000. + 300. * 200_f64.hypot(50.));
    close(p.gusset_area, 300. * 150. + 2. * 200. * 75.);
    close(
        p.fabric_grams,
        (p.panel_area * 200. + p.gusset_area * 300.) / 1e6,
    );
    close(p.fabric_grams, p.total_grams);
    close(p.outline[0].x, p.poses[0].origin.x);
    close(p.outline[1].x - p.outline[0].x, 50.);
    let start = p.poses[0].origin + xy(30., -90.);
    let env = Envelope {
        start,
        end: start + xy(10., 0.),
        axis: xy(1., 0.),
        normal: xy(0., 1.),
        width: 10.,
    };
    // Closest corner to the slope z=0.25*y+25 in local coordinates.
    close(
        cargo_gap(p, &env, 0.).unwrap(),
        (30. - (25. - 85. * 0.25)) / 1.0625_f64.sqrt(),
    );
    w.as_object_mut().unwrap().remove("sideProfile");
    d.bags = vec![serde_json::from_value(w).unwrap()];
    let straight = solve(&d).unwrap();
    close(straight.bags[0].liters, 6.);
    close(cargo_gap(&straight.bags[0], &env, 0.).unwrap(), 0.);
}

#[test]
fn variable_back_depth_moves_attachment_contacts_and_handles_concavity() {
    let mut d = bike();
    let mut w = wedge();
    w["sideProfile"] = json!([{"level":0,"back":0.1,"front":1},{"level":0.5,"back":0.3,"front":0.9},{"level":1,"back":0.1,"front":1}]);
    w["points"] = json!([{"x":-150,"y":-100},{"x":150,"y":-100},{"x":150,"y":100},
      {"x":30,"y":100},{"x":30,"y":-10},{"x":-30,"y":-10},{"x":-30,"y":100},{"x":-150,"y":100}]);
    d.bags = vec![serde_json::from_value(w).unwrap()];
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    let notch = 60. * (100. * 75. + 10. * 61.5);
    close(p.liters, (300. * 200. * 75. - notch) / 1e6);
    assert_eq!(p.outline.len(), 6);
    assert_eq!(p.ties.len(), 2);
    for t in &p.ties {
        let local = p.poses[0].local(t.at);
        close(local.z, -20. - local.y.abs() * 0.2);
    }
    let start = p.poses[0].origin + xy(0., 30.);
    let env = Envelope {
        start,
        end: start + xy(10., 0.),
        axis: xy(1., 0.),
        normal: xy(0., 1.),
        width: 10.,
    };
    close(cargo_gap(p, &env, 0.).unwrap(), 25.);
}

#[test]
fn new_data_roundtrips_only_when_requested_and_rejects_bad_dimensions() {
    let doc = update(&base(), &json!({"bags":[wedge()]})).unwrap();
    assert_eq!(doc["version"], 14);
    let read = parse_doc(&doc.to_string(), "Reference").unwrap();
    assert_eq!(doc["design"]["bags"], read["design"]["bags"]);
    let mut row = wedge();
    let plain = row.as_object_mut().unwrap();
    plain.remove("sideProfile");
    plain.remove("finish");
    assert_eq!(update(&doc, &json!({"bags":[row]})).unwrap()["version"], 13);
    for path in [
        json!(null),
        json!([]),
        json!([{"back":0,"front":1,"level":0}]),
        json!([{"back":0,"front":1,"level":0},{"back":0.99,"front":1,"level":1}]),
        json!([{"back":0,"front":1,"level":0},{"back":0,"front":1,"level":0.995},{"back":0,"front":1,"level":1}]),
        json!([{"back":0,"front":1,"level":0},{"back":0,"front":1.2,"level":1}]),
    ] {
        let mut bad = wedge();
        bad["sideProfile"] = path;
        assert!(serde_json::from_value::<Bag>(bad).is_err());
    }
    for field in [
        json!(null),
        json!({"diameter":13,"color":"#223344"}),
        json!({"diameter":2,"color":"red"}),
    ] {
        let mut bad = wedge();
        bad["finish"]["piping"] = field;
        assert!(serde_json::from_value::<Bag>(bad).is_err());
    }
    let mut wrong = wedge();
    wrong["kind"] = json!("fork");
    assert!(serde_json::from_value::<Bag>(wrong).is_err());
}
#[test]
fn bar_suggestions_avoid_controls_and_custom_placements_keep_reviewable_warnings() {
    let mut d = bike();
    d.g.bar_width = 500.;
    d.g.grip_width = 130.;
    d.g.bar_style = "flat".into();
    d.bags = vec![Bag::preset(Kind::Bar)];
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    assert_eq!(p.ties.len(), 2);
    close(p.ties[0].station, -p.ties[1].station);
    assert!(p.ties[0].station.abs() + 8. <= 86.);
    let mut w = wedge();
    w["attachments"] = json!([{"kind":"lace","tube":"bar","width":3,"count":5,"pitch":32,"at":60,"color":"#445566"}]);
    d.bags = vec![serde_json::from_value(w).unwrap()];
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    assert_eq!(p.ties.len(), 5);
    close(p.ties[4].station, 188.);
    assert!(p.warnings.iter().any(|s| s.contains("lever room")));
    assert!(p.warnings.iter().any(|s| s.contains("edge of the bag")));
}
