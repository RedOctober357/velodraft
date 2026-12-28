use serde_json::{Value, json};
use velodraft::{
    as_built::study,
    math::{cos, forward, sin, up, xy},
    project::{new_bike, normalize, solve_doc, update},
    workshop::BASE,
};
fn near(value: &Value, goal: f64) {
    let val = value.as_f64().unwrap();
    assert!((val - goal).abs() < 0.0005, "got {val}, expected {goal}");
}
fn shop(system: &str) -> Value {
    let mut j = BASE["shop"]["jig"].clone();
    j["system"] = json!(system);
    j
}
fn sample() -> Value {
    new_bike(&json!({})).unwrap()
}
// Independent forward measurements. Rotate the fixture on the bench
// relative to the position in which both wheels meet the ground.
fn readings(d: &Value, j: &Value, h: f64, a: f64, r: f64, drop: f64, c: f64, tilt: f64) -> Value {
    let s = solve_doc(d).unwrap();
    let g = &d["design"]["g"];
    let n = |k: &str| g[k].as_f64().unwrap();
    let z = |k: &str| j[k].as_f64().unwrap_or(0.);
    let l = s.m["headLength"];
    let ht_y =
        drop + (n("frontDia") - n("rearDia")) / 2. + (s.m["forkSagged"] + n("lowerStack")) * sin(h)
            - n("rake") * cos(h);
    let face = if j["face"] == "top" {
        l
    } else if j["face"] == "middle" {
        l / 2.
    } else {
        0.
    };
    let cone =
        xy(r + l * cos(h), ht_y) + up(h) * (face - z("extension")) + forward(h) * z("normal");
    let axle = xy(-(c * c - drop * drop).sqrt(), drop);
    let cobra = j["system"] == "creator";
    let rot = if cobra { h - 90. } else { tilt };
    let mut out = json!({"H1":cone.x*cos(rot)-cone.y*sin(rot)+z("htx"),"H2":cone.x*sin(rot)+cone.y*cos(rot)+z("hty"),
        "R1": -axle.x*cos(rot)+axle.y*sin(rot)+z("dax"),"R2":axle.x*sin(rot)+axle.y*cos(rot)+z("day"),
        "S1":if cobra{a-h+z("diff")}else{a-rot+z("seatAngle")},"S2":s.m["jigSeatOffset"]+z("seat")});
    if !cobra {
        out["H3"] = json!(h - rot + z("headAngle"))
    }
    if j["system"] == "anvil2" {
        out["R1"] = json!(c + z("arm"));
        out["R2"] = json!(drop.atan2(-axle.x).to_degrees() - rot + z("armAngle"))
    }
    out
}
#[test]
fn welded_front_holds_its_shape_on_every_jig() {
    let d = sample();
    let s = solve_doc(&d).unwrap();
    let m = &s.m;
    let h = m["headAngle"];
    for (system, _) in velodraft::workshop::FIXTURES.as_object().unwrap() {
        let mut j = shop(system);
        for (key, v) in [
            ("htx", 4.5),
            ("hty", -6.),
            ("extension", 25.),
            ("normal", 4.),
            ("diff", -0.1),
            ("headAngle", 0.08),
            ("seatAngle", 0.2),
            ("seat", -2.),
            ("day", 1.5),
            ("dax", -1.75),
            ("armAngle", 0.35),
            ("arm", 4.),
        ] {
            j[key] = json!(v)
        }
        j["face"] = json!("middle");
        let mut actual = readings(&d, &j, h, 75.8, 442., 60., 450., 1.2);
        let raw = readings(&d, &j, h, 75.8, 442., 60., 450., 0.);
        actual
            .as_object_mut()
            .unwrap()
            .retain(|k, _| !k.starts_with('R'));
        let r = study(&json!({"doc":d,"jig":j,"readings":actual,"stage":"front"})).unwrap();
        let t = &r["trials"][0];
        assert!(t["ok"] == true, "{system} {t}");
        for (key, n) in [
            ("headAngle", h),
            ("reach", 442.),
            ("drop", 60.),
            ("seatAngle", 75.8),
            ("chainstay", 450.),
        ] {
            near(&t["values"][key], n);
        }
        for key in ["H1", "H2", "R1", "R2", "S1"] {
            near(&t["values"][key], raw[key].as_f64().unwrap())
        }
        let alternative = &r["trials"][1];
        near(&alternative["values"]["drop"], 58.);
        near(&alternative["values"]["headAngle"], 66.1533);
        near(&alternative["values"]["seatAngle"], 75.9533);
        near(&r["trials"][2]["values"]["reach"], 445.);
        assert_eq!(r["trials"].as_array().unwrap().len(), 4);
    }
}
#[test]
fn reconstruct_complete_frame_without_prioritizing_design() {
    let d=update(&sample(),&json!({"g":{"rearDia":705.,"forkMode":"axial","forkLength":543.,"sag":28.,"seatOffset":1.,"extMode":"edge","seatMode":"cc","bbMode":"height","saddleMode":"xy"}})).unwrap();
    for system in ["creator", "level", "anvil2"] {
        let mut j = shop(system);
        j["face"] = json!("top");
        let actual = readings(&d, &j, 65.8, 76.1, 444., 61., 451.4, -1.6);
        let r =
            study(&json!({"doc":d,"jig":j,"readings":actual,"stage":"complete","copy":"actual"}))
                .unwrap();
        let t = &r["trials"][0];
        assert_eq!(r["trials"].as_array().unwrap().len(), 1);
        assert_eq!(t["rank"], 5, "{t}");
        assert!(t["ok"] == true, "{system} {t}");
        for (k, n) in [
            ("headAngle", 65.8),
            ("seatAngle", 76.1),
            ("drop", 61.),
            ("reach", 444.),
            ("chainstay", 451.4),
        ] {
            near(&t["values"][k], n)
        }
        let copy = normalize(t["doc"].clone()).unwrap();
        near(&json!(solve_doc(&copy).unwrap().m["seatAngle"]), 76.1);
        assert_ne!(copy["name"], d["name"]);
    }
}
#[test]
fn missing_conflicting_or_impossible_readings_cannot_make_a_copy() {
    let d = sample();
    let j = shop("creator");
    for readings in [
        json!({"S1":9.5,"H1":666.0,"H2":258.,"R1":384.}),
        json!({"headAngle":66.,"seatAngle":75.5,"reach":445.,"drop":58.,"chainstay":450.,"S1":10.5}),
    ] {
        let r =
            study(&json!({"doc":d,"jig":j,"stage":"complete","readings":readings,"copy":"actual"}))
                .unwrap();
        assert_eq!(r["trials"][0]["ok"], false);
        assert!(r["trials"][0]["doc"].is_null());
    }
    for input in [
        json!({"H1":600.}),
        json!({"H3":66.}),
        json!({"tt.tips":-5.}),
        json!({"bad":5.}),
    ] {
        assert!(study(&json!({"doc":d,"jig":j,"stage":"front","readings":input})).is_err());
    }
    let bad = study(&json!({"doc":d,"jig":j,"readings":{"S2":6.},"copy":"closest"})).unwrap();
    assert_eq!(bad["trials"][0]["ok"], false);
    assert!(
        bad["trials"][0]["errors"]
            .as_array()
            .unwrap()
            .iter()
            .any(|s| s.as_str().unwrap().contains("Seat tube"))
    );
    let mut limited = j;
    limited["range"] = json!({"day":{"hi":100.}});
    let test =
        study(&json!({"doc":d,"jig":limited,"readings":{"drop":60.},"copy":"closest"})).unwrap();
    assert_eq!(test["trials"][0]["ok"], false);
    assert!(test["trials"][0]["doc"].is_null());
}
#[test]
fn real_tip_and_root_values_preserve_original_and_locked_setup() {
    let d = velodraft::setups::action(&sample(), &json!({"action":"duplicate","name":"Travel"}))
        .unwrap();
    let old = d.clone();
    let j = shop("creator");
    let s = solve_doc(&d).unwrap();
    let dt = &s.tubes["dt"];
    let actual = json!({"tt.tips":s.tubes["tt"].blank-1.5,"dt.roots":dt.length-dt.stock_plan.deep_a-dt.stock_plan.deep_b-0.8,"seatAngle":75.5});
    let result = study(&json!({"doc":d,"jig":j,"readings":actual,"copy":"headAngle"})).unwrap();
    let t = &result["trials"][0];
    assert_eq!(t["ok"], true, "{t}");
    for k in ["tt.tips", "dt.roots", "seatAngle"] {
        near(&t["residuals"][k], 0.)
    }
    assert!(!t["doc"]["setups"].is_object());
    assert_eq!(d, old);
    assert!(d["setups"]["locked"] == true);
}

#[test]
fn workshop_preview_uses_same_fit_without_copy_action() {
    let d = sample();
    let shop = velodraft::shop_tools::source(None).unwrap();
    let opt = json!({"measurements":{"H1":663.28507,"H2":260.982,"S1":9.8},"stage":"front","copy":"headAngle"});
    let result = velodraft::shop_tools::fixture_preview(&d, &shop, &opt).unwrap();
    let t = &result["study"]["trials"][0];
    assert_eq!(result["study"]["trials"].as_array().unwrap().len(), 4);
    near(&t["values"]["reach"], 442.);
    near(&t["values"]["drop"], 60.);
    assert!(t["doc"].is_null());
}

#[test]
fn tilted_scales_cannot_silently_assume_the_frame_is_level() {
    let d = sample();
    for system in [
        "level",
        "anvil",
        "anvil2",
        "arctos",
        "pithy",
        "sputnik",
        "engin",
        "benchmark",
    ] {
        let mut j = shop(system);
        j["headAngle"] = json!(-1.1);
        j["armAngle"] = json!(1.7);
        j["htx"] = json!(-6.2);
        j["hty"] = json!(2.75);
        j["dax"] = json!(-2.7);
        j["day"] = json!(3.1);
        j["normal"] = json!(4.5);
        j["extension"] = json!(14.);
        j["face"] = json!("top");
        for tilt in [-3.9, 3.5] {
            let actual = readings(&d, &j, 65.85, 76.06, 442.77, 58.34, 450.83, tilt);
            let mut args =
                json!({"doc":d,"jig":j,"stage":"complete","readings":actual,"copy":"actual"});
            args["readings"].as_object_mut().unwrap().remove("H3");
            assert!(study(&args).unwrap_err().contains("H3"));
            args["readings"]["H3"] = actual["H3"].clone();
            let tr = &study(&args).unwrap()["trials"][0];
            assert!(tr["ok"] == true, "{system} {tr}");
            for (k, n) in [
                ("drop", 58.34),
                ("chainstay", 450.83),
                ("reach", 442.77),
                ("headAngle", 65.85),
                ("seatAngle", 76.06),
            ] {
                near(&tr["values"][k], n);
            }
        }
        let mut level = readings(&d, &j, 65.85, 76.06, 442.77, 58.34, 450.83, 0.);
        level.as_object_mut().unwrap().remove("H3");
        let tr=&study(&json!({"doc":d,"jig":j,"stage":"complete","readings":level,"levelDatum":true,"copy":"actual"})).unwrap()["trials"][0];
        assert!(tr["ok"] == true, "{system} {tr}");
        near(&tr["values"]["headAngle"], 65.85);
    }
}

#[test]
fn measurement_precision_cannot_bias_an_inspection_or_create_rank() {
    let d = sample();
    let j = shop("creator");
    let direct = json!({"headAngle":66.5,"seatAngle":75.65,"chainstay":450.034,"drop":58.16,"reach":445.011});
    for (linear, angular) in [(0.01, 0.5), (0.0001, 1.), (5., 0.0001), (0.15, 0.03)] {
        let mut args = json!({"doc":d,"jig":j,"stage":"complete","readings":direct,"tolerance":linear,"angleTolerance":angular,"copy":"actual"});
        let tr = &study(&args).unwrap()["trials"][0];
        assert!(tr["ok"] == true, "{tr}");
        for (key, n) in direct.as_object().unwrap() {
            near(&tr["values"][key], n.as_f64().unwrap());
        }
        // A third length for the rear repeats what the two rotated
        // coordinates tell us, regardless of the precision of S1.
        let mut actual = readings(&d, &j, 66., 75.5, 445., 58., 450., 0.);
        actual
            .as_object_mut()
            .unwrap()
            .retain(|k, _| matches!(k.as_str(), "R1" | "R2" | "S1"));
        actual["chainstay"] = json!(450.);
        actual["reach"] = json!(445.);
        args["readings"] = actual;
        let tr = &study(&args).unwrap()["trials"][0];
        assert!(
            tr["ok"] == false && tr["rank"] == 4 && tr["values"].is_null() && tr["doc"].is_null(),
            "{tr}"
        );
    }
}

#[test]
fn direct_rear_scale_changes_and_clamp_limit_checks() {
    let d = sample();
    for system in ["anvil2", "anvil"] {
        let mut j = shop(system);
        j["arm"] = json!(0.4);
        j["dax"] = json!(-0.5);
        let mut actual = readings(&d, &j, 66., 75.5, 445., 58., 451.25, 0.);
        actual.as_object_mut().unwrap().remove("R2");
        let mut args =
            json!({"doc":d,"jig":j,"stage":"front","readings":actual,"copy":"headAngle"});
        let r = study(&args).unwrap();
        let trial = &r["trials"][0];
        assert!(r["freeRear"] == true && trial["ok"] == true, "{trial}");
        near(&trial["values"]["chainstay"], 451.25);
        args["jig"]["range"] = json!({"headAngle":{"lo":62.}});
        args["readings"] = readings(&d, &j, 66., 75.5, 445., 58., 451.25, 5.);
        let tr = &study(&args).unwrap()["trials"][0];
        assert!(
            tr["holds"]
                .as_array()
                .unwrap()
                .iter()
                .any(|msg| msg.as_str().unwrap().contains("H3")),
            "{tr}"
        );
        assert!(tr["doc"].is_null());
    }
}

#[test]
fn a_rear_diagonal_and_horizontal_distance_cannot_tell_bb_rise_from_drop() {
    let d = sample();
    let s = solve_doc(&d).unwrap();
    let mut args = json!({"doc":d,"jig":shop("creator"),"stage":"complete","readings":{
        "reach":445.,"chainstay":450.,"chainX":s.m["chainX"],"seatAngle":75.5,"headAngle":66.
    },"copy":"actual"});
    let tr = &study(&args).unwrap()["trials"][0];
    assert_eq!(tr["rank"], 5);
    assert!(!tr["ok"].as_bool().unwrap() && tr["values"].is_null() && tr["doc"].is_null());
    assert!(tr["holds"][0].as_str().unwrap().contains("rise"));
    args["readings"]["drop"] = json!(58.);
    let tr = &study(&args).unwrap()["trials"][0];
    assert!(tr["doc"].is_object());
    near(&tr["values"]["drop"], 58.);
}
