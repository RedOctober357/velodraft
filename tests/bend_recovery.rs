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

#[test]
fn exact_blank_from_miter_tips_keeps_the_remaining_bends() {
    for id in ["tt", "dt"] {
        let source = project::new_bike(&json!({})).unwrap();
        let doc = project::update(
            &source,
            &json!({"tubes":{(id):{"mode":"feed","bends":[
                {"angle":3,"roll":0,"radius":115,"straight":120},
                {"angle":-6,"roll":10,"radius":115,"straight":230}
            ]}}}),
        )
        .unwrap();
        let s = project::solve_doc(&doc).unwrap();
        let d = serde_json::from_value(doc["design"].clone()).unwrap();
        for reverse in [false, true] {
            let opts = json!({"reverse":reverse,"lead":0,"extra":0,"fromTips":true});
            let sc = &shop::schedules(&d, &s, &opts)[id];
            assert!(num(&sc["endTrim"]) > 5.);
            let r=preview(&json!({"doc":doc,"id":id,"options":opts,"actual":[sc["rows"][0]],"blank":sc["cutLength"],"refine":true,"copy":true})).unwrap();
            assert!(
                r["ok"] == true && r["doc"].is_object(),
                "{id}, reverse {reverse}: {}",
                r["holds"]
            );
            assert!(num(&r["after"]["miss"]) < 1e-5);
            for k in ["mark", "turn", "stockTurn", "radius"] {
                assert_eq!(
                    r["steps"][1][k], sc["rows"][1][k],
                    "exact bend changed {k} on {id}, reverse {reverse}"
                );
            }
        }
    }
}

#[test]
fn refine_can_shift_a_start_that_falls_in_the_last_finished_arc() {
    let source = project::new_bike(&json!({})).unwrap();
    let doc = project::update(
        &source,
        &json!({"tubes":{"dt":{"mode":"feed","bends":[
            {"angle":3,"roll":0,"radius":115,"straight":200},
            {"angle":-4,"roll":15,"radius":115,"straight":1}
        ]}}}),
    )
    .unwrap();
    let s = project::solve_doc(&doc).unwrap();
    let d = serde_json::from_value(doc["design"].clone()).unwrap();
    let options = json!({"lead":20,"extra":20,"fromTips":true});
    let sc = &shop::schedules(&d, &s, &options)["dt"];
    let mut args = json!({"doc":doc,"id":"dt","options":options,"actual":[sc["rows"][0]],"blank":sc["cutLength"],"refine":false});
    args["actual"][0]["mark"] = json!(num(&sc["rows"][0]["mark"]) + 5.);
    assert!(preview(&args).unwrap_err().contains("completed arc"));
    args["refine"] = json!(true);
    let r = preview(&args).unwrap();
    assert!(r["ok"] == true && r["before"].is_null(), "{}", r["holds"]);
    assert_eq!(r["steps"][0]["mark"], args["actual"][0]["mark"]);
    let shift = num(&r["steps"][1]["mark"]) - num(&sc["rows"][1]["mark"]);
    assert!((3.9999..=12.0001).contains(&shift));
    args["actual"][0]["mark"] = json!(num(&sc["rows"][0]["mark"]) + 14.);
    assert!(preview(&args).unwrap_err().contains("completed arc"));
}
