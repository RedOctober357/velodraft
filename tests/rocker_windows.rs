use serde_json::{Value, json};
use std::f64::consts::TAU;
use velodraft::{
    linkage::{
        motion::Mechanism,
        plates::{self, Plate},
        window::{WindowSpec, shape},
        *,
    },
    project::{new_bike, normalize, solve_doc, update},
};

fn plate_patch(doc: &Value, settings: Value) -> Result<Value> {
    update(doc, &json!({"linkage":{"hardware":{"plates":settings}}}))
}
fn stock(layout: &str) -> Value {
    let old = new_bike(&json!({"bike":"trail","layout":layout})).unwrap();
    plate_patch(&old, json!({})).unwrap()
}
fn config(doc: &Value) -> Assembly {
    serde_json::from_value(doc["design"]["linkage"].clone()).unwrap()
}
fn reports(doc: &Value) -> Vec<Plate> {
    let a = config(doc);
    let p = a.pose(solve_doc(doc).unwrap().p["rear"]).unwrap();
    plates::reports(&a, &p)
}
fn close(a: f64, b: f64, tol: f64) {
    assert!((a - b).abs() < tol, "{a} != {b} within {tol}")
}
#[test]
fn both_windows_save_clear_and_revert_the_version() {
    let old = stock("six");
    assert_eq!(old["version"], 4);
    let both = plate_patch(
        &old,
        json!({"window":{"rim":9.1},"secondWindow":{"seatWeb":6.3}}),
    )
    .unwrap();
    assert_eq!(both["version"], 5);
    assert_eq!(
        normalize(serde_json::from_str(&both.to_string()).unwrap()).unwrap(),
        both
    );
    for key in ["window", "secondWindow"] {
        let partial = plate_patch(&both, json!({(key):null})).unwrap();
        assert_eq!(partial["version"], 5);
        assert_eq!(
            reports(&partial)
                .iter()
                .map(|p| p.window.is_some())
                .collect::<Vec<_>>(),
            vec![key != "window", key != "secondWindow"]
        );
        assert_eq!(
            plate_patch(&partial, json!({"window":null,"secondWindow":null})).unwrap(),
            old
        );
    }
    let disabled = plate_patch(&both, json!({"enabled":false})).unwrap();
    assert!(reports(&disabled).is_empty());
    assert_eq!(disabled["version"], 5);
    assert_eq!(
        plate_patch(&disabled, json!({"enabled":true})).unwrap(),
        both
    );
    let reset = update(&both, &json!({"linkage":{"layout":"horst"}})).unwrap();
    assert_eq!(reset["version"], 2);
    let mut missing = old.clone();
    missing["version"] = json!(5);
    assert!(normalize(missing).is_err());
    let one = stock("horst");
    assert!(plate_patch(&one, json!({"secondWindow":{}})).is_err());
    for w in [
        json!({"rim":0}),
        json!({"radius":0.4}),
        json!({"seatWeb":251}),
        json!({"web":10}),
        json!(true),
    ] {
        assert!(plate_patch(&one, json!({"window":w})).is_err());
    }
}

#[test]
fn holds_are_visible_and_never_count_impossible_savings() {
    let old = stock("horst");
    for w in [
        json!({"rim":2.9}),
        json!({"seatWeb":2.95}),
        json!({"radius":120}),
        json!({"rim":120}),
        json!({"seatWeb":140}),
    ] {
        let doc = plate_patch(&old, json!({"window":w})).unwrap();
        let a = config(&doc);
        let p = a.pose(solve_doc(&doc).unwrap().p["rear"]).unwrap();
        let r = &plates::reports(&a, &p)[0];
        assert!(
            !r.cut_holds.is_empty() && r.window.is_none() && r.mass.is_none() && r.volume.is_none()
        );
        close(
            hardware::plate_mass(&a, &p),
            r.area * r.thickness * 2. * 2.70 / 1000.,
            1e-7,
        )
    }
    let mut r = reports(&old).remove(0);
    r.holes[2].local = [-52., 0.];
    assert!(shape(WindowSpec::default(), &r, 2.7, 3.).is_err());
}

fn dist([x, y]: Pair, [u, v]: Pair) -> f64 {
    (x - u).hypot(y - v)
}
fn side([x, y]: Pair, [u, v]: Pair, [a, b]: Pair) -> f64 {
    ((x - u) * (b - v) - (y - v) * (a - u)) / (a - u).hypot(b - v)
}
fn segment([x, y]: Pair, a: Pair, b: Pair) -> f64 {
    let [u, v] = [b[0] - a[0], b[1] - a[1]];
    let k = (((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v)).clamp(0., 1.);
    dist([x, y], [a[0] + k * u, a[1] + k * v])
}
// Independently trace circular corners and their straight joins. Measure
// material by testing the sampled boundary, not the solver's eroded core.
fn trace(r: &Plate, spec: WindowSpec) {
    let w = shape(spec, r, 2.7, 3.).unwrap();
    let ps = &w.centers;
    let n = ps.len();
    assert!((3..=6).contains(&n));
    let mut out = vec![];
    for i in 0..n {
        let [x, y] = ps[i];
        let [u, v] = ps[(i + n - 1) % n];
        let [a, b] = ps[(i + 1) % n];
        let start = (u - x).atan2(y - v);
        let sweep = ((x - a).atan2(b - y) - start).rem_euclid(TAU);
        assert!(sweep > 0. && sweep < TAU / 2.);
        let steps = (sweep * 720.).ceil() as usize;
        for j in 0..=steps {
            let angle = start + sweep * (j as f64) / (steps as f64);
            out.push([x + spec.radius * angle.cos(), y + spec.radius * angle.sin()])
        }
    }
    let mut outer: Vec<_> = r.holes.iter().map(|h| h.local).collect();
    if side(outer[2], outer[0], outer[1]) > 0. {
        outer.swap(1, 2)
    }
    let (mut area, mut perimeter) = (0., 0.);
    let (mut edge, mut webs) = (f64::INFINITY, [f64::INFINITY; 3]);
    for (i, &p) in out.iter().enumerate() {
        let q = out[(i + 1) % out.len()];
        area += 0.5 * (p[0] * q[1] - p[1] * q[0]);
        perimeter += dist(p, q);
        for j in 0..3 {
            edge = edge.min(r.radius - side(p, outer[j], outer[(j + 1) % 3]));
            webs[j] = webs[j].min(segment(r.holes[j].local, p, q) - r.holes[j].diameter / 2.);
        }
    }
    close(area, w.area, 0.002);
    close(perimeter, w.perimeter, 0.0001);
    close(w.edge, edge, 1e-5);
    assert!(edge >= spec.rim - 1e-5);
    for (a, b) in w.webs.iter().zip(webs) {
        close(*a, b, 1e-5);
        assert!(b >= spec.seat_web - 1e-5)
    }
    close(w.saved, area * 2.7 * 2. * r.thickness / 1000., 0.0001);
}
#[test]
fn trace_corners_on_both_hands_and_compare_derived_mass() {
    let mut good = 0;
    for layout in ["horst", "driven", "twin", "high", "floating", "six"] {
        let old = stock(layout);
        let d = plate_patch(
            &old,
            if layout == "six" {
                json!({"window":{},"secondWindow":{}})
            } else {
                json!({"window":{}})
            },
        )
        .unwrap();
        for (base, r) in reports(&old).iter().zip(reports(&d)) {
            let w = r.window.as_ref().unwrap();
            close(base.mass.unwrap() - r.mass.unwrap(), w.saved, 1e-7);
            close(
                base.volume.unwrap() - r.volume.unwrap(),
                w.area * r.thickness,
                1e-7,
            );
            assert_eq!(r.fit_holds, base.fit_holds);
            for i in 0..36 {
                let spec = if i == 0 {
                    WindowSpec::default()
                } else {
                    WindowSpec {
                        rim: 3. + (i * 13 % 28) as f64,
                        seat_web: 3. + (i * 11 % 14) as f64,
                        radius: 0.5 + (i * 7 % 27) as f64,
                    }
                };
                if shape(spec, &r, 2.7, 3.).is_err() {
                    continue;
                }
                let mut reflected = r.clone();
                for h in &mut reflected.holes {
                    h.local[1] *= -1.
                }
                trace(&r, spec);
                trace(&reflected, spec);
                good += 2;
            }
        }
    }
    println!("{good} sampled profiles");
    assert!(good > 200);
}
#[test]
fn openings_do_not_waive_motion_warnings() {
    let solid = stock("horst");
    let open = plate_patch(&solid, json!({"window":{}})).unwrap();
    fn gaps(doc: &Value) -> Value {
        let s = solve_doc(doc).unwrap();
        let a = config(doc);
        let m = Mechanism::new(&a, s.p["rear"]).unwrap();
        let d = serde_json::from_value(doc["design"].clone()).unwrap();
        json!(clearance::evaluate(&d, &s, &m).unwrap())
    }
    assert_eq!(gaps(&solid), gaps(&open));
}
