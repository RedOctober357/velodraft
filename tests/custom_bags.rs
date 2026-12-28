//! Exact flat-panel geometry, mounting coordinates, fit and weight.
use serde_json::{Value, json};
use std::f64::consts::{FRAC_PI_2, PI};
use velodraft::{
    bags::{self, Bag, Kind, Plan, PoseSide, SegmentKind, Side},
    form::rotate,
    math::{O, V, Z, forward, up, xy},
    model::Design,
    mounts::Envelope,
    project::{new_bike, parse_doc, solve_doc, update},
    setups::{action, adopt},
    solve::solve,
};

fn trail() -> Design {
    let doc = new_bike(&json!({"bike":"trail"})).unwrap();
    let mut d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    d.g.bottle_dt = false;
    d.g.bottle_st = false;
    d.mounts.clear();
    d
}
fn bag(v: Value) -> Bag {
    serde_json::from_value(v).unwrap()
}
fn rect(kind: &str, x: f64, y: f64, w: f64, h: f64) -> Value {
    json!({"kind":kind,"width":65,"gap":10,"points":[
        {"x":x,"y":y},{"x":x+w,"y":y},{"x":x+w,"y":y+h},{"x":x,"y":y+h}]})
}
fn arch() -> Value {
    let mut v = rect("custom", 0., 0., 100., 100.);
    v["points"][2]["curve"] = json!([0, 100, 0, 100]);
    v
}
fn finish() -> Value {
    json!({"face":{"name":"Main","color":"#445566","gsm":200},
      "edge":{"name":"Side","color":"#661B01","gsm":250},
      "reinforcement":{"name":"Patch","color":"#a6b1ac","gsm":400},
      "trim":"#778899","zip":"#303039","patchArea":20})
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-5, "{a} != {b}")
}
fn same(a: V, b: V) {
    close(a.distance(b), 0.)
}
fn area(p: &[V]) -> f64 {
    p.iter()
        .zip(p.iter().cycle().skip(1))
        .map(|(a, b)| a.cross(*b).z)
        .sum::<f64>()
        / 2.
}
fn has(p: &Plan, s: &str) -> bool {
    p.warnings.iter().any(|w| w.contains(s))
}
fn ccw(p: &Plan) {
    for curve in [&p.profile, &p.outline] {
        assert!(
            curve.len() >= 3 && area(curve) > 0.,
            "{:?} {:?}",
            p.spec.kind,
            curve
        );
        assert_ne!(curve.first(), curve.last());
    }
    for (a, b) in p.path.iter().zip(p.path.iter().cycle().skip(1)) {
        same(a.b, b.a);
        assert!(a.length > 0.);
    }
}

#[test]
fn tangent_fillet_is_exact_in_both_click_orders_and_measures_inside_corners() {
    let mut v = rect("custom", 10., 20., 100., 60.);
    for q in v["points"].as_array_mut().unwrap() {
        q["r"] = json!(10)
    }
    let mut d = trail();
    d.bags.push(bag(v.clone()));
    v["points"].as_array_mut().unwrap().reverse();
    d.bags.push(bag(v));
    d.bags.push(bag(json!({"kind":"custom","points":[
        {"x":0,"y":0},{"x":200,"y":0},{"x":200,"y":50},
        {"x":100,"y":50,"r":10},{"x":100,"y":150},{"x":0,"y":150}]})));
    let s = solve(&d).unwrap();
    for (i, p) in s.bags[..2].iter().enumerate() {
        ccw(p);
        close(p.area, 6000. - (4. - PI) * 100.);
        close(p.perimeter, 240. + 20. * PI);
        close(p.length, 100.);
        close(p.depth, 60.);
        assert_eq!(p.path.len(), 8);
        for (j, pair) in p.path.chunks(2).enumerate() {
            let (arc, line) = (pair[0], pair[1]);
            assert_eq!((arc.kind, line.kind), (SegmentKind::Arc, SegmentKind::Line));
            assert_eq!((arc.i, line.i), (j, j));
            close(
                arc.sweep.unwrap(),
                if i == 0 { FRAC_PI_2 } else { -FRAC_PI_2 },
            );
            close(arc.length, 10. * FRAC_PI_2);
            let c = arc.center.unwrap();
            close(c.distance(arc.a), 10.);
            close(c.distance(arc.b), 10.);
            close(c.distance(arc.mid.unwrap()), 10.);
            close(
                arc.mid.unwrap().distance(arc.a),
                arc.mid.unwrap().distance(arc.b),
            );
            close((arc.b - c).dot(line.b - line.a), 0.);
        }
    }
    let inner = &s.bags[2];
    ccw(inner);
    close(inner.path[3].sweep.unwrap(), -FRAC_PI_2);
    close(inner.area, 20000. + 100. - 25. * PI);
}

#[test]
fn cubic_handles_are_relative_and_area_extrema_and_length_are_analytic() {
    let mut d = trail();
    d.bags.push(bag(arch()));
    let p = &solve(&d).unwrap().bags[0];
    ccw(p);
    let arch = p.path[2];
    assert_eq!(arch.kind, SegmentKind::Curve);
    same(arch.c1.unwrap(), xy(100., 200.));
    same(arch.c2.unwrap(), xy(0., 200.));
    same(arch.mid.unwrap(), xy(50., 175.));
    // B'(t) has speed 300*(1−2t+2t²), integral 200.
    close(arch.length, 200.);
    close(p.area, 16000.);
    close(p.perimeter, 500.);
    close(p.length, 100.);
    close(p.depth, 175.);
    close(p.liters, 1.04);
    same(p.poses[0].origin, O);
    assert_eq!(p.profile, p.outline);
    // A sampled area is close but intentionally not the material bill.
    assert!((area(&p.profile) - p.area).abs() < 4.);
}

#[test]
fn legacy_shapes_keep_cylinder_and_explicit_empty_straps_are_preserved() {
    let mut d = trail();
    d.bags = [
        Kind::Full,
        Kind::Partial,
        Kind::Top,
        Kind::Bar,
        Kind::Saddle,
    ]
    .map(Bag::preset)
    .to_vec();
    assert!(d.bags.iter().all(|q| !q.extended()));
    d.bags[2].attachments = Some(vec![]);
    assert!(d.bags[2].extended());
    let s = solve(&d).unwrap();
    for p in &s.bags {
        ccw(p);
        assert_eq!(p.outline, p.profile);
        assert_eq!(p.poses.len(), 1);
        let pose = p.poses[0];
        same(pose.world(xy(34., 55.) + Z * 2.), xy(34., 55.) + Z * 2.);
        let raw = serde_json::to_value(p).unwrap();
        assert!(raw["totalGrams"].is_number() && raw["fabricGrams"].is_number());
        if p.spec.kind == Kind::Top {
            assert!(p.anchors.is_empty() && p.ties.is_empty());
            assert_eq!(raw["spec"]["attachments"], json!([]));
        } else {
            assert!(raw["spec"].get("attachments").is_none());
            assert!(raw["spec"].get("points").is_none());
        }
    }
    let roll = &s.bags[3];
    close(roll.area, PI * roll.spec.depth.powi(2) / 4.);
    close(roll.perimeter, PI * roll.spec.depth);
    assert!(roll.path.iter().all(|q| q.kind == SegmentKind::Arc));
}

#[test]
fn pair_capacity_mass_patch_units_and_manual_override_are_unambiguous() {
    let mut d = trail();
    let bare = solve(&d).unwrap();
    let mut v = rect("fork", -50., 80., 100., 200.);
    v["side"] = json!("both");
    v["finish"] = finish();
    d.bags.push(bag(v));
    let first = solve(&d).unwrap();
    let p = &first.bags[0];
    close(p.area, 20000.);
    close(p.perimeter, 600.);
    close(p.liters, 2.6);
    // Both 0.02 m² faces, 0.039 m² gusset, 0.002 m² reinforcement.
    close(p.fabric_grams, 8. + 9.75 + 0.8);
    close(p.total_grams, 37.1);
    close(
        first.m["completeBikeMass"] - bare.m["completeBikeMass"],
        37.1,
    );
    close(first.m["bareFrameMass"], bare.m["bareFrameMass"]);
    assert!(first.mounts.is_empty());
    d.bags[0].grams = 310.;
    let second = solve(&d).unwrap();
    close(second.bags[0].fabric_grams, 18.55);
    close(second.bags[0].total_grams, 620.);
    close(bags::grams(&d), 620.);
    close(
        second.m["completeBikeMass"] - bare.m["completeBikeMass"],
        620.,
    );
    d.bags[0].enabled = false;
    let off = solve(&d).unwrap();
    assert!(off.bags[0].poses.is_empty() && off.bags[0].path.is_empty());
    close(off.m["completeBikeMass"], bare.m["completeBikeMass"]);
}

#[test]
fn bar_pose_faces_forward_and_projects_thickness_instead_of_panel_width() {
    let mut d = trail();
    let mut v = rect("handlebar", -200., -140., 360., 165.);
    v["width"] = json!(95);
    d.bags.push(bag(v));
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    ccw(p);
    let pose = p.poses[0];
    same(pose.u, -Z);
    same(pose.v, xy(0., 1.));
    same(pose.n, xy(1., 0.));
    same(
        pose.origin,
        s.p["bar"] + xy(d.g.bar_clamp / 2. + 10. + 47.5, 0.),
    );
    close(p.length, 360.);
    close(p.depth, 165.);
    close(area(&p.outline), 95. * 165.);
    for at in [-60., 0., 45., 105.] {
        let (center, r) = bags::bar_station(&d, &s, at).unwrap();
        close(center.z, at);
        assert!(r >= 10.);
    }
    assert!(bags::bar_station(&d, &s, 800.).is_none());
}

#[test]
fn angled_fork_panels_are_mirrored_with_identical_footprint() {
    let mut d = trail();
    let mut v = rect("fork", -55., 105., 110., 160.);
    v["side"] = json!("both");
    v["angle"] = json!(30);
    d.bags.push(bag(v));
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    ccw(p);
    let axis = up(d.g.head_angle);
    let f = forward(d.g.head_angle);
    assert_eq!(p.poses.len(), 2);
    for pose in &p.poses {
        let sign = pose.side.sign();
        same(pose.u.cross(pose.v), pose.n * sign);
        same(pose.v, axis);
        close(pose.n.dot(f), 0.5);
        close(pose.n.z, sign * 30_f64.to_radians().cos());
        close((pose.origin - s.p["front"]).dot(axis), 0.);
        let v = xy(31., 22.) + Z * 8.;
        same(pose.local(pose.world(v)), v);
        let (mount, r) = bags::fork_station(&d, &s, pose.side, 180.).unwrap();
        close((mount - s.p["front"]).dot(axis), 180.);
        close((pose.origin - mount).dot(pose.n), r + 10. + 65. / 2.);
        assert!(bags::fork_station(&d, &s, pose.side, 1000.).is_none());
    }
    same(p.poses[0].origin.side(), p.poses[1].origin.side());
    close(p.poses[0].origin.z, -p.poses[1].origin.z);
    close(
        area(&p.outline),
        (30_f64.to_radians().cos() * 110. + 65. * 0.5) * 160.,
    );
    assert!(!has(p, "Opposite fork bag"), "{:?}", p.warnings);
}

#[test]
fn coincident_elevations_do_not_imply_a_fork_or_handlebar_collision() {
    let mut d = trail();
    let mut right = bag(rect("fork", -45., 95., 90., 170.));
    right.side = Some(Side::Right);
    let mut left = right.clone();
    left.side = Some(Side::Left);
    let a = bag(rect("handlebar", 55., -45., 80., 90.));
    let b = bag(rect("handlebar", -135., -45., 80., 90.));
    d.bags = vec![right, left, a, b];
    let s = solve(&d).unwrap();
    for i in [0, 2] {
        assert_eq!(s.bags[i].outline, s.bags[i + 1].outline);
        assert!(
            !has(&s.bags[i], &format!("Bag {}", i + 2)),
            "{:?}",
            s.bags[i].warnings
        );
    }
    d.bags[1].side = Some(Side::Right);
    d.bags[3] = d.bags[2].clone();
    let contact = solve(&d).unwrap();
    for i in [0, 2] {
        assert!(has(&contact.bags[i], &format!("Bag {}", i + 2)));
        assert!(has(&contact.bags[i + 1], &format!("Bag {}", i + 1)));
    }
}

#[test]
fn fork_fit_uses_resolved_blades_and_axial_rather_than_developed_stations() {
    let v = rect("fork", -50., 100., 100., 180.);
    let doc = update(
        &new_bike(&json!({"bike":"trail"})).unwrap(),
        &json!({"forkBuild":{"lower":true,"bendOut":3.,"lead":2.5},"bags":[v]}),
    )
    .unwrap();
    let d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    let s = solve_doc(&doc).unwrap();
    let p = &s.bags[0];
    let leg = bags::fork_leg(&d, &s, PoseSide::Right);
    assert!(leg.len() > 2);
    let axis = up(d.g.head_angle);
    let (pt, r) = bags::fork_station(&d, &s, PoseSide::Right, 160.).unwrap();
    close((pt - s.p["front"]).dot(axis), 160.);
    assert!(p.poses[0].origin.z >= pt.z + r + 10. + p.spec.width / 2. - 1e-6);
    for (pt, _) in leg {
        assert!(s.tubes["fb"].stations.iter().any(|q| q.p == pt));
    }
}

#[test]
fn lateral_load_and_extraction_are_checked_in_real_depth() {
    let mut d = trail();
    d.bags.push(bag(rect("fork", -55., 95., 110., 170.)));
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    let start = p.poses[0].world(xy(-20., 135.)).side();
    let axis = forward(d.g.head_angle);
    let mut env = Envelope {
        start,
        end: start + axis * 40.,
        axis,
        normal: axis.perp(),
        width: 30.,
    };
    assert!(bags::cargo_gap(p, &env, 0.).unwrap() > 20.);
    let side = Z * p.poses[0].origin.z;
    env.start = env.start + side;
    env.end = env.end + side;
    close(bags::cargo_gap(p, &env, 0.).unwrap(), 0.);
    env.start = env.start - axis * 100.;
    env.end = env.end - axis * 100.;
    close(bags::cargo_gap(p, &env, 0.).unwrap(), 25.);
    close(bags::cargo_gap(p, &env, 30.).unwrap(), 0.);
}

#[test]
fn attached_custom_panel_keeps_click_order_name_and_material_across_locked_pitch() {
    let mut v = arch();
    v["name"] = json!("Day trip");
    v["notes"] = json!("Sketch\nRevision B");
    v["finish"] = finish();
    v["attachments"] = json!([]);
    let base = new_bike(&json!({"bike":"trail"})).unwrap();
    let doc = update(&base, &json!({"bags":[v,rect("fork",-60.,105.,120.,150.)]})).unwrap();
    assert_eq!(doc["version"], 13);
    let locked = action(&doc, &json!({"action":"lock","name":""})).unwrap();
    let changed = update(
        &locked,
        &json!({"choices":{"fork":"lyrik150"},"g":{"sag":33.}}),
    )
    .unwrap();
    let a = solve_doc(&locked).unwrap();
    let b = solve_doc(&changed).unwrap();
    let pitch = (a.m["headAngle"] - b.m["headAngle"]).to_radians();
    assert!(pitch.abs() > 1e-4);
    close(a.bags[0].area, b.bags[0].area);
    close(a.bags[0].perimeter, b.bags[0].perimeter);
    for (p, q) in a.bags[0].path.iter().zip(&b.bags[0].path) {
        same(rotate(p.a, Z, pitch), q.a);
        if let Some(c) = p.c1 {
            same(rotate(c, Z, pitch), q.c1.unwrap())
        }
        if let Some(c) = p.c2 {
            same(rotate(c, Z, pitch), q.c2.unwrap())
        }
    }
    assert_eq!(changed["design"]["bags"][1], locked["design"]["bags"][1]);
    let mut incoming = changed.clone();
    incoming["design"]["bags"] = locked["design"]["bags"].clone();
    let adopted = adopt(&locked, &incoming).unwrap();
    let moved = solve_doc(&adopted).unwrap();
    same(moved.bags[0].path[2].a, b.bags[0].path[2].a);
    let mut restyled = locked["design"]["bags"].clone();
    restyled[0]["name"] = json!("Printed edition");
    let combined = update(
        &locked,
        &json!({"choices":{"fork":"lyrik150"},"g":{"sag":33.},"bags":restyled}),
    )
    .unwrap();
    assert_eq!(combined["design"]["bags"][0]["name"], "Printed edition");
    same(
        solve_doc(&combined).unwrap().bags[0].path[2].a,
        b.bags[0].path[2].a,
    );
    assert_eq!(
        parse_doc(&changed.to_string(), "Day trip").unwrap(),
        changed
    );
}

#[test]
fn reject_malformed_or_impossible_drafts_with_actionable_messages() {
    let mut v = rect("custom", 0., 0., 100., 60.);
    v["points"][0]["r"] = json!(31.);
    v["points"][3]["r"] = json!(31.);
    let mut c = arch();
    c["points"][3]["r"] = json!(1.);
    let mut repeated = arch();
    repeated["points"]
        .as_array_mut()
        .unwrap()
        .push(json!({"x":0,"y":0}));
    for (input, message) in [
        (v, "Reduce either radius"),
        (c, "before curving"),
        (repeated, "closes automatically"),
        (
            json!({"kind":"custom","points":[{"x":0,"y":0},{"x":100,"y":100},{"x":0,"y":100},{"x":100,"y":0}]}),
            "crossing",
        ),
        (json!({"kind":"custom","points":[]}), "3–64"),
        (
            json!({"kind":"custom","points":[{"x":0,"y":0},{"x":20,"y":100},{"x":10,"y":50}]}),
            "doubles back",
        ),
        (json!({"kind":"bar","side":"left"}), "Only fork"),
        (json!({"kind":"fork","angle":91}), "fork bag angle"),
        (
            json!({"kind":"full","name":"x".repeat(101)}),
            "100 characters",
        ),
        (
            json!({"kind":"full","notes":"x".repeat(2001)}),
            "2000 characters",
        ),
    ] {
        let err = serde_json::from_value::<Bag>(input)
            .unwrap_err()
            .to_string();
        assert!(err.contains(message), "{message} missing in {err}");
    }
    for bad in [
        json!({"kind":"partial","points":[{"x":0,"y":0}]}),
        json!({"kind":"custom","points":[{"x":0,"y":0,"curve":[1,2,3]},{"x":1,"y":0},{"x":2,"y":3}]}),
        json!({"kind":"partial","width":null}),
        json!({"kind":"top","attachments":null}),
        json!({"kind":"top","finish":null}),
        json!({"kind":"saddle","notes":"control\u{0007}"}),
        json!({"kind":"top","attachments":[{}]}),
    ] {
        assert!(serde_json::from_value::<Bag>(bad).is_err())
    }
}

#[test]
fn attachment_and_finish_wire_contract_is_strict() {
    let valid = json!({"kind":"full","finish":finish(),"attachments":[
        {"kind":"lace","tube":"x3","at":150,"count":3,"pitch":26,"width":14,"color":"#44aa55"}
    ]});
    let mut base = valid;
    let print = json!({"asset":format!("cloth-{}","a9".repeat(16)),"mode":"repeat","face":"all",
        "size":128,"x":-45,"y":26,"rotation":90});
    base["finish"]["print"] = print;
    let round = serde_json::to_value(bag(base.clone())).unwrap();
    assert_eq!(
        round["finish"]["print"]["asset"],
        base["finish"]["print"]["asset"]
    );
    assert_eq!(round["finish"]["print"]["rotation"].as_f64(), Some(90.));
    assert_eq!(round["attachments"][0]["tube"], "x3");
    assert_eq!(round["attachments"][0]["pitch"].as_f64(), Some(26.));
    assert_eq!(serde_json::to_value(bag(round.clone())).unwrap(), round);
    for (key, value) in [
        ("tube", json!("x9")),
        ("tube", json!("ht")),
        ("pitch", json!(0)),
        ("at", json!(-1)),
        ("width", json!(0)),
        ("count", json!(33)),
        ("color", json!("#fez111")),
        ("kind", json!("unknown")),
        ("extra", json!(2)),
    ] {
        let mut bad = base.clone();
        bad["attachments"][0][key] = value;
        assert!(serde_json::from_value::<Bag>(bad).is_err(), "{key}");
    }
    for (key, value) in [
        ("size", json!(0)),
        ("asset", json!("file.png")),
        ("asset", json!(format!("cloth-{}", "FF".repeat(16)))),
        ("face", json!("back")),
        ("rotation", json!(-361)),
        ("x", json!(5001)),
    ] {
        let mut bad = base.clone();
        bad["finish"]["print"][key] = value;
        assert!(serde_json::from_value::<Bag>(bad).is_err());
    }
    let mut bad = base.clone();
    bad["finish"]["reinforcement"]["gsm"] = json!(-1);
    assert!(serde_json::from_value::<Bag>(bad).is_err());
    let mut bad = base;
    bad["finish"]["patchArea"] = json!(100001);
    assert!(serde_json::from_value::<Bag>(bad).is_err());
}

#[test]
fn explicit_steering_check_finds_a_collision_only_at_turn() {
    let mut d = trail();
    d.bags.push(bag(rect("handlebar", 260., -25., 40., 50.)));
    let first = solve(&d).unwrap();
    let p = &first.bags[0];
    let base = p.poses[0].world(xy(280., 0.));
    let pivot = first.p["crown"];
    let turned = pivot + rotate(base - pivot, up(d.g.head_angle), -FRAC_PI_2);
    assert!(base.z.abs() > 220.);
    let mut fixed = rect("custom", turned.x - 12., turned.y - 12., 24., 24.);
    fixed["width"] = json!(turned.z.abs() * 2. + 30.);
    d.bags.push(bag(fixed));
    let solved = solve(&d).unwrap();
    for (i, p) in solved.bags.iter().enumerate() {
        assert!(
            p.warnings
                .iter()
                .any(|w| w.contains(&format!("Bag {}", 2 - i)) && w.contains("steering")),
            "{:?}",
            p.warnings
        );
    }
}

#[test]
fn trail_front_wheel_and_lower_corner_clear_with_a_forward_standoff() {
    let mut d = trail();
    d.bags.push(Bag::preset(Kind::Full));
    let w = d.g.bar_width * 0.245;
    let mut panel = rect("handlebar", -w, -115., w * 2., 157.);
    panel["width"] = json!(110);
    panel.as_object_mut().unwrap().remove("gap");
    for q in panel["points"].as_array_mut().unwrap() {
        q["r"] = json!(16)
    }
    d.bags.push(bag(panel));
    let s = solve(&d).unwrap();
    assert!(!has(&s.bags[0], "Front tire"), "{:?}", s.bags[0].warnings);
    assert!(!has(&s.bags[1], "Head tube"), "{:?}", s.bags[1].warnings);
    d.bags[1].gap = 10.;
    let closer = solve(&d).unwrap();
    assert!(
        has(&closer.bags[1], "Head tube touches"),
        "{:?}",
        closer.bags[1].warnings
    );
}

#[test]
fn fork_and_bar_do_not_swing_independently_but_fork_compresses_under_bar() {
    let mut d = trail();
    let v = rect("fork", -20., 250., 40., 40.);
    d.bags.push(bag(v));
    let first = solve(&d).unwrap();
    let fork = &first.bags[0];
    let base = fork.poses[0].world(xy(0., 270.));
    let at_bump = base + first.p["bottomOutAxle"] - first.p["front"];
    let bar = first.p["bar"];
    let mut front = rect(
        "handlebar",
        -at_bump.z - 10.,
        at_bump.y - bar.y - 10.,
        20.,
        20.,
    );
    front["width"] = json!(150);
    front["gap"] = json!(0);
    let offset = bar.x + d.g.bar_clamp / 2. + 75. - at_bump.x;
    let f = forward(d.g.head_angle);
    let mut shifted = rect("fork", offset / f.x - 20., 250., 40., 40.);
    shifted["width"] = json!(65);
    for q in front["points"].as_array_mut().unwrap() {
        q["y"] = json!(q["y"].as_f64().unwrap() + offset * f.y / f.x)
    }
    d.bags = vec![bag(shifted), bag(front)];
    let s = solve(&d).unwrap();
    assert!(
        s.bags[0]
            .warnings
            .iter()
            .any(|w| w.contains("Bag 2") && w.contains("fork travel")),
        "{:?}",
        s.bags[0].warnings
    );
}

#[test]
fn lowered_seat_pack_meets_a_panel_only_at_dropper_travel() {
    let mut d = trail();
    d.g.post_type = "dropper".into();
    d.g.post_travel = 190.;
    d.g.post_shim = 0.;
    d.bags = vec![Bag::preset(Kind::Saddle)];
    let s = solve(&d).unwrap();
    let q = &s.bags[0].profile;
    let center = q.iter().copied().fold(O, |a, b| a + b) / q.len() as f64;
    let lowered = center + s.p["dropSaddle"] - s.p["saddle"];
    d.bags.push(bag(rect(
        "custom",
        lowered.x - 10.,
        lowered.y - 10.,
        20.,
        20.,
    )));
    for _ in 0..2 {
        let solved = solve(&d).unwrap();
        for q in solved.bags {
            assert!(has(&q, "dropper travel"), "{:?}", q.warnings);
        }
        d.bags.reverse();
    }
}

#[test]
fn a_blade_boss_sweeps_with_its_own_leg_and_cannot_hit_the_opposite_bag() {
    let doc = update(
        &new_bike(&json!({"bike":"trail"})).unwrap(),
        &json!({"forkBuild":{}}),
    )
    .unwrap();
    let mut d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    d.g.bottle_dt = false;
    d.g.bottle_st = false;
    d.mounts = vec![velodraft::mounts::Mount {
        tube: "fb".into(),
        offset: 120.,
        count: 2,
        pitch: 64.,
        cargo: false,
        height: 18.,
        ..Default::default()
    }];
    let mut right = bag(rect("fork", -80., 60., 160., 200.));
    right.gap = 4.;
    let mut left = right.clone();
    left.side = Some(Side::Left);
    d.bags = vec![right, left];
    let s = solve(&d).unwrap();
    assert!(!s.mounts[0].marks.is_empty());
    assert!(has(&s.bags[0], "Row 1 boss"), "{:?}", s.bags[0].warnings);
    assert!(!has(&s.bags[1], "Row 1 boss"), "{:?}", s.bags[1].warnings);
}

#[test]
fn edge_on_projection_does_not_collapse_the_panel_or_lose_pair_capacity() {
    let mut d = trail();
    let mut q = bag(rect("fork", -50., 100., 100., 195.));
    q.side = Some(Side::Both);
    for a in [-90., -45., 0., 45., 90.] {
        q.angle = a;
        d.bags.push(q.clone())
    }
    for p in solve(&d).unwrap().bags {
        ccw(&p);
        let (sin, cos) = p.spec.angle.to_radians().sin_cos();
        close(
            area(&p.outline),
            195. * (100. * cos.abs() + p.spec.width * sin.abs()),
        );
        close(p.liters, 2. * 100. * 195. * 65. / 1e6);
    }
}

// Run explicitly when tuning the interactive preview. Reports full solve
// per edit, including validation, motion, pairwise contacts and load rows.
#[test]
#[ignore]
fn profile_edit_latency() {
    use std::time::Instant;
    let mut d = trail();
    let mut values = vec![
        arch(),
        rect("handlebar", -130., -145., 260., 180.),
        rect("fork", -60., 145., 120., 210.),
    ];
    values[2]["side"] = json!("both");
    values[2]["angle"] = json!(15);
    for q in &mut values[1..] {
        for pt in q["points"].as_array_mut().unwrap() {
            pt["r"] = json!(30)
        }
    }
    for (n, distinct) in [(0, false), (1, false), (3, false), (12, false), (12, true)] {
        d.bags = values.iter().cloned().map(bag).cycle().take(n).collect();
        if distinct {
            for (i, q) in d.bags.iter_mut().enumerate() {
                q.gap = 15. + 2. * i as f64;
                if q.kind == Kind::Fork {
                    q.angle = 5. * i as f64 - 27.;
                }
                for c in &mut q.points {
                    c.y += 10. * i as f64
                }
            }
            d.g.bottle_dt = true;
        }
        let mut m = Vec::new();
        for _ in 0..9 {
            let start = Instant::now();
            let s = solve(std::hint::black_box(&d)).unwrap();
            std::hint::black_box(s);
            m.push(start.elapsed());
        }
        m.sort();
        let scenario = if distinct {
            "varied with cargo"
        } else {
            "repeated"
        };
        eprintln!(
            "{n} bags · {scenario} · median {:?}, slowest {:?}",
            m[4], m[8]
        );
    }
}
