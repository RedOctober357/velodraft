//! Geometry and fit checks for strap-mounted bags.
use serde_json::json;
use std::f64::consts::PI;
use velodraft::{
    bags::{self, Bag, Kind, Plan},
    linkage::{self, Layout},
    math::{V, xy},
    model::Design,
    mounts::{self, Envelope, Mount},
    project,
    solve::solve,
};

fn trail() -> Design {
    let doc = project::new_bike(&json!({"bike":"trail"})).unwrap();
    let mut d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    d.g.bottle_dt = false;
    d.g.bottle_st = false;
    d.mounts.clear();
    d
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-5, "{a} != {b}")
}
fn area(p: &[V]) -> f64 {
    p.iter()
        .zip(p.iter().cycle().skip(1))
        .map(|(a, b)| a.cross(*b).z)
        .sum::<f64>()
        / 2.
}
fn expects(p: &Plan, needle: &str) {
    assert!(
        p.warnings.iter().any(|m| m.contains(needle)),
        "Expected {needle} in {:?}",
        p.warnings
    )
}

#[test]
fn sparse_inputs_inherit_the_right_style_and_invalid_data_is_refused() {
    let mut d = trail();
    let raw = serde_json::to_value(&d).unwrap();
    assert!(raw.get("bags").is_none());
    assert!(solve(&d).unwrap().bags.is_empty());
    let bar: Bag = serde_json::from_value(json!({"kind":"bar","offset":-28})).unwrap();
    close(bar.width, 410.);
    close(bar.depth, 155.);
    close(bar.offset, -28.);
    for bad in [
        json!({"kind":"vest"}),
        json!({"kind":"full","widh":65}),
        json!({"kind":"top","offset":-20}),
        json!({"kind":"saddle","grams":-1}),
        json!({"width":0}),
        json!({"depth":9999}),
        json!({"gap":-1}),
    ] {
        assert!(serde_json::from_value::<Bag>(bad).is_err())
    }
    d.bags = vec![bar; 12];
    assert!(bags::validate(&d).is_ok());
    d.bags.push(Bag::default());
    assert!(bags::validate(&d).is_err());
    d.bags.truncate(1);
    d.bags[0].gap = f64::NAN;
    assert!(bags::validate(&d).is_err());
}

#[test]
fn five_styles_produce_ccw_outlines_and_external_volume_without_drilling_or_changing_frame_mass() {
    let mut d = trail();
    let before = solve(&d).unwrap();
    d.bags = [
        Kind::Full,
        Kind::Partial,
        Kind::Top,
        Kind::Bar,
        Kind::Saddle,
    ]
    .map(Bag::preset)
    .to_vec();
    d.bags[1].grams = 223.;
    d.bags[3].grams = 380.;
    let s = solve(&d).unwrap();
    assert_eq!(s.bags.len(), 5);
    assert!(s.mounts.is_empty());
    close(s.m["bossCount"], 0.);
    close(s.m["bareFrameMass"], before.m["bareFrameMass"]);
    close(bags::grams(&d), 603.);
    close(s.m["completeBikeMass"] - before.m["completeBikeMass"], 603.);
    for plan in &s.bags {
        let shape = &plan.outline;
        assert!(shape.len() >= 3, "{:?} {:?}", plan.spec.kind, plan.warnings);
        assert_eq!(
            plan.anchors.len(),
            if plan.spec.kind == Kind::Full { 4 } else { 2 }
        );
        assert!(plan.anchors.iter().all(|p| p.finite()));
        assert!(plan.length > 0. && plan.depth > 0.);
        assert!(area(shape) > 0.);
        assert_ne!(shape[0], *shape.last().unwrap());
        assert!(plan.gap.is_some_and(|x| x >= 0. && x.is_finite()));
        let profile = if plan.spec.kind == Kind::Bar {
            PI * 155. * 155. / 4.
        } else {
            area(shape)
        };
        close(plan.liters, profile * plan.spec.width / 1e6);
    }
    let bar = &s.bags[3];
    close(bar.depth, 155.);
    close(bar.length, 155.);
    assert!(bar.anchors[0].z < 0. && bar.anchors[1].z > 0.);
    let tt = (s.p["ttB"] - s.p["ttA"]).norm();
    for plan in &s.bags[..3] {
        assert!((plan.anchors[1] - plan.anchors[0]).dot(tt) > 0.)
    }
    d.bags[3].enabled = false;
    close(bags::grams(&d), 223.);
    let off = &solve(&d).unwrap().bags[3];
    assert!(off.outline.is_empty() && off.anchors.is_empty() && off.warnings.is_empty());
    assert_eq!(off.gap, None);
}

#[test]
fn larger_skin_gap_reduces_volume_and_bent_tapered_skin_is_followed() {
    let mut d = trail();
    d.bags = vec![Bag::preset(Kind::Full)];
    let first = solve(&d).unwrap();
    d.bags[0].gap = 14.;
    let extra = solve(&d).unwrap();
    assert!(extra.bags[0].liters > 0. && extra.bags[0].liters < first.bags[0].liters);
    let top = d.tubes.get_mut("tt").unwrap();
    top.mode.clear();
    top.h2 = top.h + 6.;
    top.taper_start = 140.;
    top.taper = 220.;
    top.bends = serde_json::from_value(json!([{"at":50,"rise":-23,"radius":140}])).unwrap();
    let s = solve(&d).unwrap();
    let p = &s.bags[0];
    assert!(p.outline.len() > 6, "{:?}", p.warnings);
    let skin = &s.tubes["tt"].outlines;
    let mut on_skin = 0;
    for &point in &p.outline {
        let gap = skin
            .windows(2)
            .map(|w| point.distance(point.closest(w[0], w[1])))
            .fold(f64::INFINITY, f64::min);
        assert!(gap >= p.spec.gap - 0.005);
        if gap < p.spec.gap + 0.01 {
            on_skin += 1
        }
    }
    assert!(on_skin > 4);
}

#[test]
fn invalid_frame_placements_hold_without_losing_the_other_bags() {
    let mut d = trail();
    d.bags = vec![
        Bag::preset(Kind::Full),
        Bag::preset(Kind::Top),
        Bag::preset(Kind::Bar),
    ];
    d.g.top_present = false;
    let a = solve(&d).unwrap();
    for p in &a.bags[..2] {
        expects(p, "top tube");
        assert!(p.outline.is_empty())
    }
    assert!(!a.bags[2].outline.is_empty());
    d.g.top_present = true;
    d.g.down_present = false;
    d.bags[1].offset = 1800.;
    let b = solve(&d).unwrap();
    expects(&b.bags[0], "down tube");
    expects(&b.bags[1], "shorten");
    assert!(b.bags[1].anchors.is_empty());
    d.g.down_present = true;
    let mut x = solve(&d).unwrap();
    x.tubes.get_mut("tt").unwrap().form_ok = false;
    bags::evaluate(&d, &mut x);
    assert!(x.bags[0].outline.is_empty());
    expects(&x.bags[0], "Resolve");
}

#[test]
fn cargo_contacts_are_reciprocal_and_placement_excludes_bag_space() {
    let mut d = trail();
    d.mounts = vec![Mount {
        offset: 240.,
        length: 145.,
        width: 60.,
        ..Default::default()
    }];
    let bare = solve(&d).unwrap();
    let scan = mounts::positions(&d, &bare, 0, 0.).unwrap();
    let accepted = |v: &serde_json::Value| {
        v["ranges"].as_array().unwrap().iter().any(|range| {
            let lo = range[0].as_u64().unwrap();
            let hi = range[1].as_u64().unwrap();
            (lo..=hi).contains(&240)
        })
    };
    assert!(accepted(&scan), "{scan}");
    d.bags = vec![Bag::preset(Kind::Full), Bag::preset(Kind::Partial)];
    let s = solve(&d).unwrap();
    assert_eq!(s.bags[0].gap, Some(0.));
    expects(&s.bags[0], "Cargo row 1");
    expects(&s.bags[0], "Bag 2");
    expects(&s.bags[1], "Bag 1");
    assert_eq!(s.mounts[0].gap, Some(0.));
    assert_eq!(s.mounts[0].nearest, "Bag 1");
    assert!(!accepted(&mounts::positions(&d, &s, 0, 0.).unwrap()));
}

#[test]
fn a_clear_bottle_can_still_hit_a_bag_when_pulled_out() {
    let mut d = trail();
    d.bags = vec![Bag::preset(Kind::Bar)];
    d.mounts = vec![Mount {
        extract: 90.,
        ..Default::default()
    }];
    let mut s = solve(&d).unwrap();
    let p = &s.bags[0];
    let left = p
        .outline
        .iter()
        .min_by(|a, b| a.x.total_cmp(&b.x))
        .copied()
        .unwrap();
    let test = Envelope {
        start: left - xy(100., 0.),
        end: left - xy(20., 0.),
        width: 55.,
        axis: xy(1., 0.),
        normal: xy(0., 1.),
    };
    close(bags::cargo_gap(p, &test, 0.).unwrap(), 20.);
    close(bags::cargo_gap(p, &test, 10.).unwrap(), 10.);
    close(bags::cargo_gap(p, &test, 90.).unwrap(), 0.);
    s.mounts[0].envelope = Some(test.clone());
    bags::evaluate(&d, &mut s);
    expects(&s.bags[0], "Cargo row 1 removal");
    d.bags[0].enabled = false;
    bags::evaluate(&d, &mut s);
    assert_eq!(bags::cargo_gap(&s.bags[0], &test, 90.), None);
}

#[test]
fn internal_members_and_controls_get_specific_warnings() {
    let mut d = trail();
    d.g.brace = true;
    d.g.brace_a = 190.;
    d.g.brace_b = 330.;
    let mut bar = Bag::preset(Kind::Bar);
    bar.width = 1000.;
    d.bags = vec![Bag::preset(Kind::Full), bar];
    let mut s = solve(&d).unwrap();
    expects(&s.bags[0], "Cross brace");
    expects(&s.bags[1], "controls");
    let brace = s.tubes["brace"].clone();
    s.tubes.insert("x1".into(), brace);
    bags::evaluate(&d, &mut s);
    expects(&s.bags[0], "x1");
}

#[test]
fn travel_checks_use_the_horst_layout_with_and_without_a_bag() {
    let mut d = trail();
    let rear = solve(&d).unwrap().p["rear"];
    d.linkage = Some(linkage::preset(Layout::Horst, rear));
    d.bags = vec![Bag::preset(Kind::Full)];
    let s = solve(&d).unwrap();
    assert!(!s.bags[0].outline.is_empty());
    expects(&s.bags[0], "shock stroke");
    assert_eq!(s.bags[0].gap, Some(0.));
    // Isolate a load at the shock eye to test the bottle-only path without
    // relying on a particular stock placement or taper.
    d.bags.clear();
    d.mounts = vec![Mount::default()];
    let mut bare = solve(&d).unwrap();
    let eye = linkage::v(d.linkage.as_ref().unwrap().points["E"]);
    bare.mounts[0].envelope = Some(Envelope {
        start: eye - xy(20., 0.),
        end: eye + xy(20., 0.),
        axis: xy(1., 0.),
        normal: xy(0., 1.),
        width: 65.,
    });
    bare.mounts[0].gap = None;
    bags::evaluate(&d, &mut bare);
    assert_eq!(bare.mounts[0].gap, Some(0.));
    assert!(bare.mounts[0].nearest.contains("shock stroke"));
}

#[test]
fn saddle_checks_include_the_lowered_dropper() {
    let mut d = trail();
    d.g.post_type = "dropper".into();
    d.g.post_travel = 190.;
    d.g.post_shim = 0.;
    let mut bag = Bag::preset(Kind::Saddle);
    bag.depth = 190.;
    bag.length = 320.;
    d.bags = vec![bag];
    let s = solve(&d).unwrap();
    expects(&s.bags[0], "post lowered");
}

#[test]
fn preview_rows_consume_bag_space_without_creating_physical_obstructions() {
    let mut d = trail();
    d.bags = vec![Bag::preset(Kind::Full)];
    d.mounts = vec![Mount {
        offset: 240.,
        load: mounts::Load::Brad,
        rail: 3,
        slide: 20.,
        mockup: true,
        height: 16.,
        lift: 18.,
        ..Default::default()
    }];
    let s = solve(&d).unwrap();
    expects(&s.bags[0], "Cargo row 1");
    assert!(s.mounts[0].marks.is_empty());
    close(s.m["bossCount"], 0.);
    assert!(!s.bags[0].warnings.iter().any(|w| w.contains("boss")));
    d.mounts[0].mockup = false;
    let installed = solve(&d).unwrap();
    expects(&installed.bags[0], "Row 1 boss");
    close(installed.m["bossCount"], 2.);
}

#[test]
fn straps_fit_the_straight_section_and_offsets_follow_their_hosts() {
    let mut d = trail();
    d.g.bar_straight = 90.;
    d.bags = vec![
        Bag::preset(Kind::Bar),
        Bag::preset(Kind::Saddle),
        Bag::preset(Kind::Top),
    ];
    let first = solve(&d).unwrap();
    close(first.bags[0].anchors[1].z, 90. * 0.67 - 9.);
    d.g.bar_straight = 30.;
    for b in &mut d.bags {
        b.offset += 30.
    }
    let second = solve(&d).unwrap();
    expects(&second.bags[0], "beside the stem");
    close(second.bags[0].anchors[1].z, 30. * 0.67 - 9.);
    close(
        first.bags[0].outline[0].y - second.bags[0].outline[0].y,
        30.,
    );
    close(
        first.bags[1].outline[0].distance(second.bags[1].outline[0]),
        30.,
    );
    let tt = (first.p["ttB"] - first.p["ttA"]).norm();
    let advance = first.bags[2].anchors[0] - second.bags[2].anchors[0];
    close(advance.dot(tt), 30.);
}

#[test]
fn missing_front_and_dropper_travel_are_called_out() {
    let mut d = trail();
    d.g.post_type = "dropper".into();
    d.g.post_travel = 0.;
    d.g.travel = 0.;
    d.g.sag = 0.;
    d.bags = vec![Bag::preset(Kind::Saddle), Bag::preset(Kind::Bar)];
    let s = solve(&d).unwrap();
    expects(&s.bags[0], "dropper travel");
    expects(&s.bags[1], "Front travel is incomplete");
}

#[test]
fn all_stock_bikes_support_every_bag_style() {
    for bike in [
        "trail",
        "xc",
        "downcountry",
        "mixed",
        "enduro",
        "big32",
        "big",
        "gravel",
        "road",
        "tour",
        "city",
        "track",
    ] {
        let doc = project::new_bike(&json!({"bike":bike})).unwrap();
        let mut d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
        d.bags = [
            Kind::Full,
            Kind::Partial,
            Kind::Top,
            Kind::Bar,
            Kind::Saddle,
        ]
        .map(Bag::preset)
        .to_vec();
        let s = solve(&d).unwrap();
        for p in s.bags {
            assert!(
                p.liters > 0. && area(&p.outline) > 0.,
                "{bike} {:?} {:?}",
                p.spec.kind,
                p.warnings
            )
        }
    }
}
