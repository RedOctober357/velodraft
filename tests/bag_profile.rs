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
fn tapered_round_panels_measure_true_arcs_at_any_angle_and_winding() {
    let mut d = bike();
    // These small radii used to fail STEP or STL verification: the display
    // chords displaced more volume than the CAD writers' tolerance.
    for (w, h, r, angle, reverse) in [
        (30., 30., 14., 0_f64, false),
        (42., 33., 16., 0., true),
        (100., 100., 49., 0., false),
        (80., 80., 39., 0.37, true),
        (160., 85., 30., -0.58, false),
    ] {
        let (sin, cos) = angle.sin_cos();
        let mut corners = [(-1., -1.), (1., -1.), (1., 1.), (-1., 1.)].map(|(i, j)| {
            let x = i * w * 0.5;
            let y = j * h * 0.5;
            json!({"x":80.7+x*cos-y*sin,"y":-31.8+x*sin+y*cos,"r":r})
        });
        if reverse {
            corners.reverse();
        }
        let mut bag = wedge();
        bag["points"] = json!(corners);
        bag["sideProfile"] = json!([
            {"level":0,"back":0.14,"front":0.76},
            {"level":1,"back":0,"front":1}
        ]);
        d.bags = vec![serde_json::from_value(bag).unwrap()];
        let solved = solve(&d).unwrap();
        let p = &solved.bags[0];
        // A rounded rectangle is an inset rectangle dilated by a disc.
        let height = (w - 2. * r) * sin.abs() + (h - 2. * r) * cos.abs() + 2. * r;
        let corner = 4. - std::f64::consts::PI;
        let area = w * h - corner * r * r;
        let perimeter = 2. * (w + h) - 2. * corner * r;
        close(p.depth, height);
        close(p.outline[0].y, p.poses[0].origin.y - 31.8 - height / 2.);
        close(p.outline[1].y, p.poses[0].origin.y - 31.8 + height / 2.);
        close(p.area, area);
        // By symmetry both area- and perimeter-weighted mean depths are 81.
        close(p.liters * 1e6, area * 81.);
        close(p.gusset_area, perimeter * 81.);
        close(
            p.panel_area,
            area * (1_f64.hypot(14. / height) + 1_f64.hypot(24. / height)),
        );
    }
}

#[test]
fn cubic_crosses_a_side_level_twice_with_a_known_volume_and_gusset() {
    let mut d = bike();
    let mut bag = wedge();
    // The roof is y = 110 - x²/120. It crosses the sloped lid at x = ±30.
    bag["points"] = json!([
        {"x":-60,"y":0},{"x":60,"y":0},
        {"x":60,"y":80,"curve":[-40,40,40,40]},{"x":-60,"y":80}
    ]);
    bag["sideProfile"] = json!([
        {"level":0,"back":0,"front":1},{"level":102.5/110.,"back":0,"front":1},
        {"level":1,"back":0,"front":0.25}
    ]);
    d.bags = vec![serde_json::from_value(bag).unwrap()];
    let solved = solve(&d).unwrap();
    let p = &solved.bags[0];
    close(p.depth, 110.);
    close(p.area, 12000.);
    // Projected cap area 300 mm², mean depth loss 30 mm, front slope -10.
    close(p.liters * 1e6, 12000. * 100. - 300. * 30.);
    close(p.panel_area, 24000. + 300. * (101_f64.sqrt() - 1.));
    // With u=x/60, integrate (75 - 300u²) sqrt(1 + u²) over the cap.
    let u = 0.5_f64;
    let i0 = (u * u.hypot(1.) + u.asinh()) / 2.;
    let i2 = (u * (1. + 2. * u * u) * u.hypot(1.) - u.asinh()) / 8.;
    let perimeter = 280. + 60. * (2_f64.sqrt() + 1_f64.asinh());
    close(
        p.gusset_area,
        perimeter * 100. - 120. * (75. * i0 - 300. * i2),
    );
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
