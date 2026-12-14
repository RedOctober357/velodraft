use serde_json::{json, Value};
use velodraft::{
    project::{new_bike, solve_doc, update},
    shop_tools::{fixture_preview, shared},
    workshop,
};

fn read(doc: &Value, query: Value) -> Value {
    fixture_preview(doc, &workshop::BASE["shop"], &query).unwrap()
}
fn at(f: &Value, id: &str) -> f64 {
    f["readings"]
        .as_array()
        .unwrap()
        .iter()
        .find(|r| r["code"] == id)
        .unwrap()["reference"]
        .as_f64()
        .unwrap()
}
fn n(v: &Value) -> f64 {
    v.as_f64().unwrap()
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-7, "{a} != {b}");
}

#[test]
fn independent_rear_and_head_coordinates() {
    for layout in ["hardtail", "horst", "six"] {
        let a = new_bike(&json!({"bike":"trail","layout":layout})).unwrap();
        let b = update(&a, &json!({"g":{"headAngle":70.0}})).unwrap();
        // Change only rear length. A different BB drop would move the BB
        // relative to both wheels and hence change the physical head position.
        let c = update(&a, &json!({"g":{"rearMode":"horizontal","chainX":469.0}})).unwrap();
        let s = solve_doc(&a).unwrap();
        for key in [
            "anvil",
            "arctos",
            "pithy",
            "sputnik",
            "engin",
            "benchmark",
            "level",
        ] {
            let q = json!({"system":key});
            let fa = read(&a, q.clone());
            let fb = read(&b, q.clone());
            let fc = read(&c, q);
            close(at(&fa, "R1"), -s.p["rear"].x);
            close(at(&fa, "R2"), s.p["rear"].y);
            close(at(&fa, "H1"), s.p["htBottom"].x);
            close(at(&fa, "H2"), s.p["htBottom"].y);
            close(at(&fa, "H3"), s.m["headAngle"]);
            close(at(&fa, "S1"), s.m["seatAngle"]);
            for code in ["R1", "R2"] {
                close(at(&fa, code), at(&fb, code));
            }
            for code in ["H1", "H2", "H3"] {
                close(at(&fa, code), at(&fc, code));
            }
            close(at(&fb, "H3"), 70.);
            close(at(&fc, "R2"), s.p["rear"].y);
            assert!((at(&fc, "R1") - at(&fa, "R1")).abs() > 5.);
        }
        let orig = read(&a, json!({}));
        close(at(&orig, "H1"), s.m["htx"]);
        close(at(&orig, "R2"), s.m["day"]);
        close(at(&orig, "S1"), s.m["staDiff"]);
        assert!((at(&orig, "R1") - at(&read(&b, json!({})), "R1")).abs() > 0.01);
    }
}

#[test]
fn tool_face_moves_with_steerer_and_arm_uses_actual_length() {
    let a = new_bike(&json!({"bike":"trail","patch":{"g":{"drop":-10.0}}})).unwrap();
    let s = solve_doc(&a).unwrap();
    for face in ["bottom", "middle", "top"] {
        let base = match face {
            "bottom" => s.p["htBottom"],
            "top" => s.p["htTop"],
            _ => (s.p["htBottom"] + s.p["htTop"]) * 0.5,
        };
        let h = s.m["headAngle"].to_radians();
        let f = read(
            &a,
            json!({"system":"anvil2","face":face,"extension":31.,"normal":-12.}),
        );
        close(at(&f, "H1"), base.x + 31. * h.cos() - 12. * h.sin());
        close(at(&f, "H2"), base.y - 31. * h.sin() - 12. * h.cos());
        close(at(&f, "R1"), s.m["chainstay"]);
        close(
            at(&f, "R2"),
            (-10.0_f64 / s.m["chainstay"]).asin().to_degrees(),
        );
        let c = read(
            &a,
            json!({"system":"creator","face":face,"extension":31.,"normal":-12.}),
        );
        close(n(&f["points"]["diagonal"]), n(&c["points"]["diagonal"]));
        let level = read(&a, json!({"system":"level","face":face}));
        close(at(&level, "H1"), base.x);
        close(at(&level, "H2"), base.y);
        assert_eq!(level["readings"][4]["direction"], "Down");
    }
}

#[test]
fn independent_settings_and_scale_limits_survive_workshop_checks() {
    let mut t = workshop::BASE.clone();
    let a = new_bike(&json!({"bike":"trail","patch":{"g":{"headAngle":61.0}}})).unwrap();
    t["shop"]["jigMemory"] = json!({"creator":t["shop"]["jig"]});
    t["shop"]["jig"]["system"] = json!("anvil");
    t["shop"]["jig"]["htx"] = json!(4.25);
    t["shop"]["jig"]["seatAngle"] = json!(-1.);
    t["shop"]["jig"]["extension"] = json!(8.);
    t["shop"]["jig"]["range"] = json!({"seatAngle":{"hi":62.}});
    workshop::check(&t).unwrap();
    let public = shared(&t["shop"]).unwrap();
    assert!(public.get("jigMemory").is_none());
    let f = fixture_preview(&a, &public, &json!({})).unwrap();
    close(n(&f["readings"][0]["correction"]), 4.25);
    assert!(f["warnings"][0].as_str().unwrap().contains("S1"));
    let other = fixture_preview(&a, &public, &json!({"system":"engin"})).unwrap();
    close(n(&other["readings"][0]["correction"]), 0.);
    assert!(other["warnings"][0].as_str().unwrap().contains("H3"));
    assert!(fixture_preview(&a, &public, &json!({"system":"mystery"})).is_err());
    t["shop"]["jigMemory"]["level"] = t["shop"]["jig"].clone();
    assert!(workshop::check(&t).is_err());
}
