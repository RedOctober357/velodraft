use serde_json::{Value, json};
use velodraft::{hood::trace::measure, math::*, model::Design};

fn near(value: &Value, expected: f64) {
    let n = value.as_f64().unwrap();
    assert!((n - expected).abs() < 1e-7, "{n} versus {expected}");
}
fn heading(value: &Value, expected: f64) {
    let n = value.as_f64().unwrap();
    assert!(
        ((n - expected + 180.).rem_euclid(360.) - 180.).abs() < 1e-7,
        "clock {n} versus {expected}"
    );
}

#[test]
fn traces_an_interior_witness_on_either_sweep_and_across_the_angle_seam() {
    let mut g = Design::default().g;
    g.slider_model = "fixed".into();
    g.slider_lift = 22.28;
    g.slider_position = 10.;
    g.slider_axis = 15.;
    for i in 0..19 {
        let a = -182. + i as f64 * 20.5;
        let c = xy(-40.5 + i as f64 * 4., 17.1 - i as f64 * 0.73);
        for arc in [2., 20., 45., 90., 130., 179., 180., 191., 257., 315., 358.] {
            for od in [8., 34.925, 62., 300.] {
                let mark = |f: f64| {
                    let v = c + unit(a + arc * f) * (od / 2.);
                    [v.x, v.y]
                };
                for sign in [-1., 1.] {
                    let mut q =
                        json!({"points":[mark(-0.5*sign),mark(0.19),mark(0.5*sign),mark(-0.379)]});
                    for lock in [false, true] {
                        if lock {
                            q["diameter"] = json!(od);
                        }
                        let r = measure(&g, &q).unwrap();
                        near(&r["body"]["x"], c.x);
                        near(&r["body"]["y"], c.y);
                        near(&r["body"]["od"], od);
                        near(&r["arc"], arc);
                        near(&r["measuredArc"], arc);
                        heading(&r["clock"], a);
                        heading(&r["body"]["clock"], a);
                        near(&r["peakError"], 0.);
                        assert_eq!(r["checks"][1]["inside"], true);
                    }
                }
            }
        }
    }
}

#[test]
fn trace_inverts_the_actual_slot_position_and_lift() {
    let mut g = Design::default().g;
    g.slider_model = "custom".into();
    g.slider_position = -6.;
    g.slider_lift = 22.28;
    for axis in [-123., -19.57, 0., 16., 117.] {
        g.slider_axis = axis;
        for (y, clock) in [(-6., -45.), (6., 45.)] {
            let center =
                unit(axis) * (g.slider_position + 37.) + unit(axis).perp() * (g.slider_lift + y);
            let point = |angle: f64| {
                let p = center + unit(axis + clock + angle) * 17.4625;
                [p.x, p.y]
            };
            let r = measure(
                &g,
                &json!({"points":[point(-45.),point(0.),point(45.)],"diameter":34.925}),
            )
            .unwrap();
            near(&r["center"]["x"], center.x);
            near(&r["center"]["y"], center.y);
            near(&r["body"]["x"], 37.);
            near(&r["body"]["y"], y);
            near(&r["body"]["od"], 34.925);
            heading(&r["body"]["clock"], clock);
            near(&r["peakError"], 0.);
        }
    }
}

#[test]
fn held_diameter_uses_chord_and_check_points_never_move_the_hood() {
    let g = Design::default().g;
    let q = json!({"points":[[0,-12],[4.5,0],[0,12]],"diameter":40});
    let r = measure(&g, &q).unwrap();
    near(&r["od"], 40.);
    near(&r["center"]["x"], -16.);
    near(&r["checks"][0]["radial"], 0.5);
    near(&r["checks"][0]["nearest"]["x"], 4.);
    near(&r["peakError"], 0.5);
    let extra = json!({"points":[[0,-12],[4.5,0],[0,12],[-36,0],[3.25,0]],"diameter":40});
    let more = measure(&g, &extra).unwrap();
    assert_eq!(r["body"], more["body"]);
    assert_eq!(more["checks"][1]["inside"], false);
    near(&more["peakError"], 36.0_f64.hypot(12.));
    near(&more["checks"][2]["radial"], -0.75);
    let long = measure(
        &g,
        &json!({"points":[[0,-12],[36.4,0],[0,12]],"diameter":40}),
    )
    .unwrap();
    near(&long["center"]["x"], 16.);
    near(&long["peakError"], 0.4);
    near(&long["arc"], 360. - r["arc"].as_f64().unwrap());
}

#[test]
fn rejects_singular_or_misscaled_traces_and_non_drawing_data() {
    let g = Design::default().g;
    for points in [
        vec![[0., 0.]; 2],
        vec![[2., 5.], [0., 1.], [2., 5.]],
        vec![[1., 0.], [2., 0.], [3., 0.]],
        vec![[1., 2.], [1., 2.], [9., 2.]],
        [[2., 0.], [2., 20.], [0., 1.]]
            .into_iter()
            .cycle()
            .take(33)
            .collect(),
        vec![[1., 0.], [2., 0.00001], [3., 0.]],
        vec![[999., -5.], [1004., 0.], [999., 5.]],
    ] {
        assert!(measure(&g, &json!({"points":points})).is_err());
    }
    for bad in [
        json!({"points":[[0,-12],[4,0],[0,12]],"diameter":23.99}),
        json!({"points":[[1,2],[2,4],[4,2]],"diameter":301}),
        json!({"points":[[0,2],[1,3],[2,2]],"gap":1}),
        json!({"points":[[0,2,1],[1,3],[2,2]]}),
    ] {
        assert!(measure(&g, &bad).is_err());
    }
}
