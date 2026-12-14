use serde_json::{json, Value};
use std::f64::consts::PI;
use velodraft::{
    guide, miter,
    model::Design,
    project::{new_bike, normalize, solve_doc, update},
    sections::Cross,
};

fn near(value: f64, expected: f64) {
    assert!((value - expected).abs() < 1e-5, "{value} vs {expected}");
}
fn round(at: f64, h: f64) -> Value {
    json!({"at":at,"shape":"round","h":h,"w":h})
}
fn rect(at: f64, h: f64, w: f64, r: f64) -> Value {
    json!({"at":at,"shape":"box","h":h,"w":w,"radius":r})
}
fn oval(at: f64, h: f64, w: f64) -> Value {
    json!({"at":at,"shape":"oval","h":h,"w":w})
}
fn frame() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}
fn patch(id: &str, length: f64, sections: Vec<Value>) -> Value {
    json!({"tubes":{(id):{"stock":length,"loss":0,"crop":0,"sections":sections,"wall":0.7,"wa":0.7,"wb":0.7,"la":0,"lb":0,"ta":0,"tb":0,"taperStart":0,"taper":0,"rawButts":true,"bends":[]}}})
}
fn data(doc: &Value) -> Design {
    serde_json::from_value(doc["design"].clone()).unwrap()
}

#[test]
fn round_oval_and_box_perimeter_and_area() {
    let sec = Cross {
        h: 24.,
        w: 16.,
        flat_h: 9.,
        flat_w: 5.,
    };
    let len = 4. * (9. + 5.) + PI * 6.;
    near(sec.perimeter_at(2. * PI), len);
    near(
        sec.wall_area(1.),
        (24. * 16. - (4. - PI) * 9.) - (22. * 14. - (4. - PI) * 4.),
    );
    let mut perimeter = 0.;
    let mut prev = (12., 0.);
    for i in 0..=7200 {
        let (s, c) = (2. * PI * i as f64 / 7200.).sin_cos();
        let (x, y) = sec.point(c, s);
        let (r, u, v) = sec.edge(c, s);
        assert!(r > 0. && r <= 24_f64.hypot(16.) / 2.);
        near(u.hypot(v), 1.);
        near((x.abs() - 9.).max(0.).hypot((y.abs() - 5.).max(0.)), 3.);
        perimeter += (x - prev.0).hypot(y - prev.1);
        assert!((sec.perimeter_at(2. * PI * i as f64 / 7200.) - perimeter).abs() < 0.00003);
        prev = (x, y);
    }
    let square = Cross {
        h: 20.,
        w: 20.,
        flat_h: 10.,
        flat_w: 10.,
    };
    near(square.wall_area(1.), 76.);
    near(
        square.edge(2_f64.sqrt() / 2., 2_f64.sqrt() / 2.).0,
        10. * 2_f64.sqrt(),
    );
    near(Cross::ellipse(30., 20.).wall_area(1.), 24. * PI);
}

#[test]
fn fixed_stock_coordinates_retain_millimeters_through_miters_crops_and_fit() {
    let tube = patch(
        "tt",
        800.,
        vec![
            round(0., 26.),
            round(70., 26.),
            oval(170., 33., 24.),
            oval(361.2, 33., 24.),
            round(436., 30.),
            round(800., 30.),
        ],
    );
    let mut doc = update(&frame(), &tube).unwrap();
    assert_eq!(doc["version"], 3);
    for (crop, reach) in [(0., 445.), (25., 445.), (10., 460.)] {
        doc = update(
            &doc,
            &json!({"tubes":{"tt":{"crop":crop}},"g":{"reach":reach}}),
        )
        .unwrap();
        let s = solve_doc(&doc).unwrap();
        let m = &s.tubes["tt"];
        assert!(m.pattern_ok, "{:?}", s.issues);
        let o = m.stock_origin.unwrap();
        near(o + m.trim_a, crop);
        near(m.stock_plan.crop_b, 800. - crop - m.blank);
        near(m.section_at(170. - o).h, 33.);
        near(m.section_at(220. - o).w, 24.);
        near(m.section_at(120. - o).w, 25.);
        assert!(m.stations.iter().any(|p| (p.d + o - 361.2).abs() < 1e-7));
        let pat = miter::pattern(&data(&doc), &s, "tt", false, 720).unwrap();
        near(pat.stock.run, 70. - o);
    }
    let reopened = normalize(doc.clone()).unwrap();
    assert_eq!(doc, reopened);
    assert!(update(&doc, &json!({"tubes":{"tt":{"h":32}}})).is_err());
    let plain = update(&doc, &json!({"tubes":{"tt":{"sections":[]}}})).unwrap();
    assert_eq!(plain["version"], 1);
}

#[test]
fn constant_box_uses_flat_faces_for_trim_mass_and_guides() {
    let doc = update(
        &frame(),
        &patch(
            "dt",
            900.,
            vec![rect(0., 26., 20., 2.), rect(900., 26., 20., 2.)],
        ),
    )
    .unwrap();
    let doc = update(&doc, &json!({"g":{"stFirst":false}})).unwrap();
    let d = data(&doc);
    let s = solve_doc(&doc).unwrap();
    let m = &s.tubes["dt"];
    assert!(m.pattern_ok, "{:?}", s.issues);
    near(
        m.mass,
        m.length * d.tubes["dt"].density() * m.stations[0].cross().wall_area(0.7),
    );
    let pat = miter::pattern(&d, &s, "dt", false, 720).unwrap();
    assert!(pat.issue.is_none(), "{:?}", pat.issue);
    near(pat.width, 4. * (11. + 8.) + 4. * PI);
    assert!(pat.points.windows(2).all(|p| p[1][0] > p[0][0]));
    near(pat.hi, 20.);
    near(pat.lo, (400_f64 - 169.).sqrt());
    let mesh = guide::mesh(&pat, &guide::Options::default(), 0).unwrap();
    assert!(mesh.iter().flatten().all(|v| v.finite()));
    let r = mesh
        .iter()
        .flatten()
        .filter(|v| v.z == 0.)
        .map(|v| (v.y.abs() - 11.).max(0.).hypot((v.x.abs() - 8.).max(0.)))
        .fold(f64::INFINITY, f64::min);
    near(r, 2.25);
}

#[test]
fn section_changes_at_a_joint_are_held_and_partial_drawings_rejected() {
    let doc = update(
        &frame(),
        &patch(
            "dt",
            900.,
            vec![
                rect(0., 28., 22., 2.),
                oval(165., 30., 24.),
                round(400., 30.),
                round(900., 30.),
            ],
        ),
    )
    .unwrap();
    let s = solve_doc(&doc).unwrap();
    let pat = miter::pattern(&data(&doc), &s, "dt", false, 720).unwrap();
    assert!(pat.issue.as_deref().unwrap().contains("formed transition"));
    assert!(pat.setups.iter().all(|setup| setup.hole_saw.is_none()));
    assert!(guide::mesh(&pat, &guide::Options::default(), 0).is_err());
    for sections in [
        vec![round(1., 18.), round(500., 18.)],
        vec![round(0., 18.), round(400., 18.)],
        vec![
            round(0., 18.),
            oval(289., 18., 14.),
            round(269., 20.),
            round(500., 18.),
        ],
        vec![round(0., 18.), rect(500., 24., 12., 7.)],
        vec![
            round(0., 18.),
            json!({"at":500,"shape":"box","h":22,"w":12}),
        ],
        vec![
            round(0., 18.),
            json!({"at":500,"shape":"round","h":22,"w":12}),
        ],
    ] {
        assert!(update(&frame(), &patch("ss", 500., sections)).is_err());
    }
    assert!(update(
        &frame(),
        &patch("ht", 500., vec![round(0., 38.), round(500., 38.)])
    )
    .is_err());
}

#[test]
fn boxed_receiver_and_fitting_use_the_actual_faces() {
    let doc = update(
        &frame(),
        &patch(
            "st",
            600.,
            vec![rect(0., 36., 34., 3.), rect(600., 36., 34., 3.)],
        ),
    )
    .unwrap();
    let doc = update(
        &doc,
        &json!({"routes":[{"tube":"st","kind":"guide","service":"brake","clock":45,"offset":135}]}),
    )
    .unwrap();
    let s = solve_doc(&doc).unwrap();
    let fit = &s.routes[0];
    let mark = fit.mark.as_ref().unwrap();
    assert!(mark.skin.distance(mark.center) > 22.);
    assert!(!fit.wrap_issue.is_empty());
    let p = miter::pattern(&data(&doc), &s, "tt", false, 720).unwrap();
    assert!(p.issue.is_none(), "{:?}", p.issue);
    assert!(p.setups[0].shaped);
    assert!(matches!(
        p.setups[0].hole_saw,
        Some(miter::HoleSaw::Profile)
    ));
}

#[test]
fn square_midsection_changes_clearance_on_both_stays() {
    let mut current = vec![];
    for box_center in [false, true] {
        let section = |at| {
            if box_center {
                rect(at, 21., 16., 1.)
            } else {
                oval(at, 21., 16.)
            }
        };
        let mut doc = update(
            &frame(),
            &patch(
                "cs",
                525.,
                vec![
                    round(0., 15.),
                    section(40.),
                    section(380.),
                    round(400., 19.),
                    round(525., 19.),
                ],
            ),
        )
        .unwrap();
        // A straight stay touches the tire on its side face in either case.
        // A rise puts the limiting contact on the corner.
        doc = update(
            &doc,
            &json!({"g":{"csRoot":24},"tubes":{"cs":{
                "mode":"points","bends":[{"at":78,"rise":15,"side":0,"radius":80}]
            }}}),
        )
        .unwrap();
        let s = solve_doc(&doc).unwrap();
        near(s.m["csGap"], s.m["csLGap"]);
        current.push(s.m["csGap"]);
    }
    assert!(current[1] < current[0] - 0.001, "{current:?}");
}
