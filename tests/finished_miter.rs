use serde_json::{Value, json};
use velodraft::{bend_recovery::preview, miter, model::Design, project, shop};

fn n(v: &Value) -> f64 {
    v.as_f64().unwrap()
}

fn anchored(id: &str, end: &str, done: usize) -> Value {
    let mut doc = project::new_bike(&json!({})).unwrap();
    if matches!(id, "tt" | "dt") {
        doc = project::update(
            &doc,
            &json!({"tubes":{(id):{"mode":"feed","bends":[
                {"angle":3.3,"roll":12,"radius":115,"straight":135},
                {"angle":-5.4,"roll":19,"radius":115,"straight":220}
            ]}}}),
        )
        .unwrap();
    }
    let d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    let s = project::solve_doc(&doc).unwrap();
    let options = json!({"fromTips":true,"reverse":end=="B","lead":0,"extra":30,"dieClock":90});
    let sc = &shop::schedules(&d, &s, &options)[id];
    let rows = &sc["rows"].as_array().unwrap()[..done];
    json!({"doc":doc,"options":options,"actual":rows,"refine":true,"copy":true,
          "blank":sc["total"],"id":id,"protected":end,"grip":15})
}

fn check(q: &Value) {
    let r = preview(q).unwrap_or_else(|e| panic!("{} {} {e}", q["id"], q["protected"]));
    assert_eq!(
        r["ok"], true,
        "{} {} {}",
        q["id"], q["protected"], r["holds"]
    );
    assert_eq!(r["protected"]["end"], q["protected"]);
    assert_eq!(r["tilt"], 0.);
    assert_eq!(r["lead"], 0.);
    assert!(n(&r["newIndexDelta"]).abs() < 1e-6);
    assert!(n(&r["after"]["miss"]) < 1e-6);
    assert!(n(&r["protected"]["profileDelta"]) < 1e-6);
    assert!(
        r["doc"]["notes"]
            .as_str()
            .unwrap()
            .contains("already mitered")
    );
    for (i, actual) in q["actual"].as_array().unwrap().iter().enumerate() {
        for key in ["turn", "mark", "radius", "stockTurn"] {
            assert_eq!(r["steps"][i][key], actual[key]);
            assert!(
                (n(&r["schedule"]["rows"][i][key]) - n(&actual[key])).abs() < 1e-5,
                "{key}"
            )
        }
    }
    let id = q["id"].as_str().unwrap();
    let b = q["protected"] == "B";
    let src = project::solve_doc(&q["doc"]).unwrap();
    let dst = project::solve_doc(&r["doc"]).unwrap();
    let a = &src.tubes[id];
    let t = &dst.tubes[id];
    assert!(a.a.distance(t.a) < 1e-6 && a.b.distance(t.b) < 1e-6);
    assert!(
        (if b {
            a.end_dir().angle_to(t.end_dir())
        } else {
            a.start_dir().angle_to(t.start_dir())
        }) < 1e-6
    );
    let pattern = |doc: &Value, s| {
        miter::pattern(
            &serde_json::from_value(doc["design"].clone()).unwrap(),
            s,
            id,
            b,
            1440,
        )
        .unwrap()
    };
    let p = pattern(&q["doc"], &src);
    let next = pattern(&r["doc"], &dst);
    assert_eq!(p.source, next.source);
    for (a, b) in p.points.iter().zip(next.points) {
        assert!((a[0] - b[0]).hypot(a[1] - b[1]) < 1e-6);
    }
    assert!((n(&r["schedule"]["total"]) - n(&q["blank"])).abs() < 1e-5);
    if q["actual"].as_array().unwrap().len() == 1 {
        let grip = &r["protected"]["available"][0];
        assert!(n(&grip["before"]) >= 15. && n(&grip["after"]) >= 15.);
        assert_eq!(grip["bend"], 2);
    }
}
#[test]
fn both_finished_ends_keep_their_original_rim_and_clock() {
    for (id, end) in [
        ("tt", "A"),
        ("tt", "B"),
        ("dt", "A"),
        ("dt", "B"),
        ("cs", "B"),
        ("ss", "B"),
        ("csL", "B"),
        ("ssL", "B"),
    ] {
        let q = anchored(id, end, 1);
        check(&q);
        let mut q = q;
        let first = &mut q["actual"][0];
        first["turn"] = json!(n(&first["turn"]) + 0.12);
        first["stockTurn"] = json!(n(&first["stockTurn"]) - 0.35);
        first["mark"] = json!(n(&first["mark"]) + 0.46);
        check(&q);
    }
}
#[test]
fn no_rotation_when_there_is_no_editable_bend() {
    let mut q = anchored("dt", "B", 2);
    check(&q);
    q["actual"][0]["turn"] = json!(n(&q["actual"][0]["turn"]) + 0.01);
    assert!(preview(&q).unwrap_err().contains("All bends"));
    let mut q = anchored("tt", "A", 1);
    q["actual"][0]["mark"] = json!(n(&q["actual"][0]["mark"]) + 1.);
    q["refine"] = json!(false);
    assert!(preview(&q).unwrap_err().contains("cannot be rotated"));
    q["refine"] = json!(true);
    q["actual"][0]["turn"] = json!(53.);
    assert!(preview(&q).unwrap_err().contains("No closing trial"));
}
#[test]
fn no_trick_to_shift_the_finished_datum_or_fit_short_stock() {
    let mut q = anchored("tt", "A", 1);
    for (k, v) in [
        ("reverse", json!(true)),
        ("fromTips", json!(false)),
        ("lead", json!(2.)),
    ] {
        let was = q["options"][k].clone();
        q["options"][k] = v;
        assert!(preview(&q).unwrap_err().contains("longest tip"));
        q["options"][k] = was;
    }
    q["protected"] = json!("AB");
    assert!(preview(&q).unwrap_err().contains("one protected end"));
    q["protected"] = json!("A");
    for grip in [0, 500] {
        q["grip"] = json!(grip);
        let r = preview(&q).unwrap();
        assert!(r["holds"].to_string().contains("grip") && r["doc"].is_null())
    }
    q["grip"] = json!(8);
    q["blank"] = json!(n(&q["blank"]) - 34.);
    let r = preview(&q).unwrap();
    assert!(r["holds"].to_string().contains("tips") && r["doc"].is_null());
    q["actual"][0]["mark"] = json!(0.);
    assert!(preview(&q).unwrap_err().contains("deepest"));
    let q = anchored("cs", "A", 1);
    assert!(preview(&q).unwrap_err().contains("resolved miter"));
}

#[test]
fn a_crop_moves_to_preserve_the_same_raw_wall_when_b_is_cut() {
    let mut q = anchored("dt", "B", 1);
    let original = project::solve_doc(&q["doc"]).unwrap();
    let length = original.tubes["dt"].blank;
    q["doc"] = project::update(
        &q["doc"],
        &json!({"tubes":{"dt":{
            "stock":length+160.,"loss":0,"crop":80.,"rawButts":true,
            "la":145.,"lb":140.,"ta":25.,"tb":25.
        }}}),
    )
    .unwrap();
    q["actual"][0]["turn"] = json!(n(&q["actual"][0]["turn"]) + 0.12);
    let r = preview(&q).unwrap();
    assert_eq!(r["ok"], true, "{}", r["holds"]);
    let change = project::solve_doc(&r["doc"]).unwrap();
    let m = &change.tubes["dt"];
    assert!((m.stock_plan.crop_b - 80.).abs() < 1e-5);
    assert!((m.stock_plan.crop_a - 80.).abs() > 1e-5);
    assert_eq!(n(&q["doc"]["design"]["tubes"]["dt"]["crop"]), 80.);
}
