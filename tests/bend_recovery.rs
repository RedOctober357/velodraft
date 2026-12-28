use serde_json::{Value, json};
use velodraft::{bend_recovery::preview, project, shop};
fn trial(id: &str, reverse: bool, from_tips: bool, done: usize) -> Value {
    let doc = project::new_bike(&json!({})).unwrap();
    let opts =
        json!({"reverse":reverse,"dieClock":90.,"lead":18.,"extra":26.,"fromTips":from_tips});
    let s = project::solve_doc(&doc).unwrap();
    let d = serde_json::from_value(doc["design"].clone()).unwrap();
    let schedules = shop::schedules(&d, &s, &opts);
    let sc = &schedules[id];
    let actual = &sc["rows"].as_array().unwrap()[..done];
    json!({"doc":doc,"id":id,"options":opts,"actual":actual,"blank":sc["cutLength"],"refine":true,"copy":true})
}
fn num(v: &Value) -> f64 {
    v.as_f64().unwrap()
}
#[test]
fn either_orientation_and_side_preserves_bends_and_opposite_stay() {
    for id in ["cs", "ss", "csL", "ssL"] {
        for reverse in [false, true] {
            for tips in [false, true] {
                let q = trial(id, reverse, tips, 2);
                let r = preview(&q).unwrap();
                assert_eq!(r["ok"], true, "{id} {}", r["holds"]);
                assert!(num(&r["after"]["miss"]) < 1e-6);
                assert!(num(&r["newIndexDelta"]).abs() < 1e-6);
                let s0 = project::solve_doc(&q["doc"]).unwrap();
                let s1 = project::solve_doc(&r["doc"]).unwrap();
                for k in ["cs", "ss", "csL", "ssL"] {
                    for (a, b) in s0.tubes[k].bends.iter().zip(&s1.tubes[k].bends) {
                        assert!(a.corner.distance(b.corner) < 1e-5)
                    }
                }
            }
        }
    }
}
#[test]
fn actual_is_frozen_and_suffix_improves_landing() {
    for id in ["csL", "ss"] {
        let mut q = trial(id, false, true, 1);
        let a = &mut q["actual"][0];
        a["turn"] = json!(num(&a["turn"]) + 0.7);
        a["mark"] = json!(num(&a["mark"]) + 0.84);
        a["stockTurn"] = json!(num(&a["stockTurn"]) - 1.5);
        let r = preview(&q).unwrap();
        assert_eq!(r["ok"], true, "{}", r["holds"]);
        for k in ["mark", "turn", "stockTurn", "radius"] {
            assert_eq!(r["steps"][0][k], q["actual"][0][k])
        }
        assert!(num(&r["after"]["miss"]) < num(&r["before"]["miss"]) * 0.5);
        let peer = if id == "csL" { "cs" } else { "ssL" };
        let a = project::solve_doc(&q["doc"]).unwrap();
        let b = project::solve_doc(&r["doc"]).unwrap();
        assert!(
            a.tubes[peer].bends[0]
                .corner
                .distance(b.tubes[peer].bends[0].corner)
                < 1e-6
        );
        assert!(
            a.tubes[id].bends[0]
                .corner
                .distance(b.tubes[id].bends[0].corner)
                > 0.5
        );
        assert!((num(&r["schedule"]["total"]) - num(&q["blank"])).abs() < 1e-5);
    }
}
#[test]
fn held_blanks_and_tooling_do_not_return_a_copy() {
    let mut q = trial("cs", false, true, 1);
    let blank = q["blank"].clone();
    q["blank"] = json!(330.);
    let r = preview(&q).unwrap();
    assert!(!r["ok"].as_bool().unwrap() && r["doc"].is_null());
    q["blank"] = blank;
    q["doc"]["design"]["tubes"]["cs"]["bends"][1]["die"] = json!("Shop test");
    q["dies"] = json!([{"id":"Shop test","material":"Any","radius":115.,"before":500.}]);
    let r = preview(&q).unwrap();
    assert_eq!(r["ok"], false);
    assert!(
        r["holds"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.as_str().unwrap().contains("straight"))
    );
    q["actual"][0]["turn"] = json!(-0.5);
    assert!(preview(&q).is_err());
    let mut q = trial("cs", false, false, 2);
    q["actual"][1]["mark"] = json!(81.);
    assert!(preview(&q).is_err());
}
