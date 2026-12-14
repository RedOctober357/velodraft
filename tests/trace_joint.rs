use serde_json::{Value, json};
use velodraft::{
    connections::trace::preview,
    project::{new_bike, solve_doc, update},
};
fn near(a: &Value, b: f64) {
    assert!((a.as_f64().unwrap() - b).abs() < 1e-7, "{a} instead of {b}")
}
fn bike(split: bool) -> Value {
    new_bike(&json!({"bike":"trail","patch":{"g":{"asymmetric":split,"yokeSplit":split,"yokeDs":false,
       "sliderModel":"custom","sliderPosition":5,"sliderAxis":11,"sliderLift":20},
       "tubes":{"cs":{"bends":[],"h":19,"w":19,"h2":19,"w2":19,"wall":0.9,"wa":0.9,"wb":0.9,"la":0,"lb":0}}}})).unwrap()
}
#[test]
fn flat_joint_finds_two_fixed_centers_both_hands_and_ends() {
    for split in [true, false] {
        let doc = bike(split);
        let pristine = doc.clone();
        for end in ["A", "B"] {
            let b = end == "B";
            for id in ["cs", "csL", "ss", "ssL"] {
                if b && id.starts_with("ss") {
                    continue;
                }
                for kind in ["plug", "socket"] {
                    let male = kind == "plug";
                    let sign = if male { 1. } else { -1. };
                    let (x, y, z, ax, ay, az) = if b {
                        (-96., 12., 48., -12., 4., 3.)
                    } else {
                        (35., 5., -6., 12., 4., -3.)
                    };
                    let q = json!({"id":id,"end":end,"kind":kind,"diameter":if male{17.1}else{19.2},"gap":0.5,
                      "face":[x,y,z],"limit":[x+sign*ax,y+sign*ay,z+sign*az],"wall":if male{0.}else{1.9}});
                    let r = preview(&doc, &q).unwrap();
                    let n = if split { 1 } else { 2 };
                    assert_eq!(r["fits"].as_array().unwrap().len(), n);
                    near(&r["depth"], 13.);
                    near(&r["engagement"], 12.5);
                    near(&r["axis"]["elevation"], 4_f64.atan2(12.).to_degrees());
                    near(&r["axis"]["splay"], (az / 13_f64).asin().to_degrees());
                    let trial = update(&doc, &r["patch"]).unwrap();
                    let s = solve_doc(&trial).unwrap();
                    let rear = s.p["rear"];
                    let width = doc["design"]["g"]["hubWidth"].as_f64().unwrap();
                    for f in r["fits"].as_array().unwrap() {
                        let k = f["spec"]["id"].as_str().unwrap();
                        if split {
                            assert_eq!(id, k);
                        }
                        assert!(f["spec"]["draft"].as_bool().unwrap());
                        assert_eq!(f["spec"]["kind"], kind);
                        let h = if k.ends_with('L') { -1. } else { 1. };
                        let origin = if b {
                            [0.; 3]
                        } else {
                            [rear.x, rear.y, width / 2.]
                        };
                        let d = if male { 0.5 } else { -12.5 };
                        for (i, a) in ["x", "y", "z"].iter().enumerate() {
                            let side = if i == 2 { h } else { 1. };
                            let base = origin[i] + [x, y, z][i];
                            let u = [ax, ay, az][i] / 13.;
                            near(&f["face"][a], side * base);
                            near(&f["cut"][a], side * (base + u * d));
                        }
                    }
                    assert_eq!(pristine, doc);
                }
            }
        }
    }
}
#[test]
fn replace_only_affected_hood_preserve_other_hardware() {
    let joint = |id: &str| json!({"id":id,"kind":"plug","end":"B","tubeLimit":16.8,"diameter":17.,"depth":16.,"datum":"part","draft":false});
    let pad = |id: &str| json!({"id":id,"x":26.,"y":1.,"inner":-14.,"width":25.,"od":36.,"thickness":2.,"arc":180.,"clock":0.});
    let doc=update(&bike(true),&json!({"g":{"yoke":true},"hoods":[pad("cs"),pad("csL"),pad("ssL")],"stayJoints":[joint("cs"),joint("csL")]})).unwrap();
    let mut q = json!({"id":"csL","end":"A","kind":"plug","face":[41.,-10.,-5.],"limit":[53.,-14.,-8.],"diameter":17.1});
    let r = preview(&doc, &q).unwrap();
    assert_eq!(r["replacedHoods"], json!(["csL"]));
    assert_eq!(r["patch"]["stayJoints"].as_array().unwrap().len(), 3);
    assert_eq!(r["patch"]["hoods"].as_array().unwrap().len(), 2);
    q["end"] = json!("B");
    q["face"] = json!([-94, 10, 48]);
    q["limit"] = json!([-108, 12, 50]);
    let b = preview(&doc, &q).unwrap();
    assert!(b["patch"].get("hoods").is_none());
    near(&b["fits"][0]["spec"]["tubeLimit"], 16.8);
}
#[test]
fn reject_bad_sides_unknown_offsets_and_zero_overlap() {
    let doc = bike(false);
    let q = json!({"id":"cs","end":"B","kind":"socket","face":[-96.,12.,48.],"limit":[-84.,8.,45.],"diameter":19.2,"wall":1.9});
    assert!(preview(&doc, &q).is_ok());
    for (key, val) in [
        ("id", json!("ss")),
        ("kind", json!("plug")),
        ("limit", json!([-84, 8])),
        ("face", json!([6., 12., 48.])),
        ("limit", json!([-96, 12, 46])),
        ("gap", json!(13)),
        ("wall", json!(0)),
        ("unknown", json!(true)),
    ] {
        let mut bad = q.clone();
        bad[key] = val;
        assert!(preview(&doc, &bad).is_err(), "{key}");
    }
    let one = update(&doc, &json!({"g":{"yoke":true,"yokeDs":true}})).unwrap();
    assert_eq!(preview(&one, &q).unwrap()["affected"], json!(["cs"]));
    let mut left = q;
    left["id"] = json!("csL");
    assert!(preview(&one, &left).is_err());
}
