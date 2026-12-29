use serde_json::{Value, json};
use velodraft::{
    project::{new_bike, normalize, parse_doc, solve_doc, update},
    setups,
};

fn close(actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() < 1e-7,
        "{actual} | expected {expected}"
    );
}
fn yoke(doc: &Value, id: &str) -> Value {
    update(doc, &json!({"framePart":{"slot":"yoke","id":id}})).unwrap()
}
fn initial() -> Value {
    new_bike(&json!({"bike":"trail","choices":{"shell":"t4773"}})).unwrap()
}
fn number(g: &Value, k: &str) -> f64 {
    g[k].as_f64().unwrap()
}

#[test]
fn strato_t47_starts_one_quarter_inch_further_rearward_once() {
    for family in ["mtb", "gravel"] {
        let x = if family == "mtb" { 95.583 } else { 107.88 };
        let z = if family == "mtb" { 48. } else { 41. };
        for standard in ["t4768", "t4773", "t47855", "t47865"] {
            let before = new_bike(&json!({"bike":"trail","choices":{"shell":standard}})).unwrap();
            let name = format!("strato-{family}-t47");
            let doc = yoke(&before, &name);
            let again = yoke(&doc, &name);
            let bsa = yoke(&doc, &format!("strato-{family}-bsa"));
            let stock = &doc["design"]["g"];
            let g = &bsa["design"]["g"];
            close(number(stock, "yokeOffset"), 6.35);
            close(number(stock, "yokeWidth"), z);
            close(number(stock, "yokeLength"), x + 6.35);
            close(number(g, "yokeLength"), x);
            close(number(g, "yokeOffset"), 0.);
            assert_eq!(stock, &again["design"]["g"]);
            assert_eq!(
                bsa["design"]["tubes"]["bb"],
                before["design"]["tubes"]["bb"]
            );
            assert_eq!(stock["bbWidth"], before["design"]["g"]["bbWidth"]);
            let a = solve_doc(&bsa).unwrap();
            let b = solve_doc(&doc).unwrap();
            for id in ["cs", "csL"] {
                let (p, q) = (&a.tubes[id], &b.tubes[id]);
                close(p.a.distance(q.a), 0.);
                close(p.b.distance(q.b), 6.35);
                close(q.b.z.abs(), z);
                close(q.b.side().len(), x + 6.35);
                assert!(q.b.x < p.b.x);
                assert!(q.chord < p.chord);
            }
            close(a.m["wheelbase"], b.m["wheelbase"]);
            close(a.m["chainstay"], b.m["chainstay"]);
        }
    }
}

#[test]
fn signed_placement_along_a_pitched_yoke_keeps_length_rise_and_chosen_shell() {
    let d = yoke(&initial(), "strato-mtb-t47");
    let mut d = update(
        &d,
        &json!({"g":{"yokeFixed":true,"yokePitch":9.,"yokeRise":2.}}),
    )
    .unwrap();
    let axis = -velodraft::math::unit(-9.);
    let old = solve_doc(&d).unwrap();
    for offset in [0., -15., -15., 6.35, 6.35, -0.01, 11., 0.] {
        d = update(&d, &json!({"g":{"yokeOffset":offset}})).unwrap();
        let g = &d["design"]["g"];
        close(number(g, "yokeLength"), 95.583 + offset);
        close(number(g, "yokeOffset"), offset);
        assert_eq!(d["hardware"]["choices"]["yoke"], "strato-mtb-t47");
        let next = solve_doc(&d).unwrap();
        for key in ["cs", "csL"] {
            let step = next.tubes[key].b - old.tubes[key].b;
            close(step.distance(axis * (offset - 6.35)), 0.);
        }
        let saved = normalize(d.clone()).unwrap();
        assert_eq!(saved["design"]["g"], *g);
    }
    // An older file can have zero on the same model. Neither normalize
    // nor selecting a new BB is a request to add another offset.
    let newer = update(&d, &json!({"choices":{"shell":"bsa73"}})).unwrap();
    close(number(&newer["design"]["g"], "yokeOffset"), 0.);
    close(number(&newer["design"]["g"], "yokeLength"), 95.583);
    let both = update(&d, &json!({"g":{"yokeOffset":6.35,"yokeLength":99.25}})).unwrap();
    close(number(&both["design"]["g"], "yokeLength"), 99.25);
    let roundtrip = update(&both, &json!({"g":both["design"]["g"]})).unwrap();
    close(number(&roundtrip["design"]["g"], "yokeLength"), 99.25);
    assert!(update(&d, &json!({"g":{"yokeOffset":-100.}})).is_err());
    assert!(update(&d, &json!({"g":{"yokeOffset":1001.}})).is_err());
    let locked = setups::action(&d, &json!({"action":"lock"})).unwrap();
    assert!(update(&locked, &json!({"g":{"yokeOffset":6.35}})).is_err());
}

#[test]
fn changing_one_offset_only_reopens_its_measured_joint() {
    let d = yoke(&initial(), "strato-gravel-t47");
    let mut joints = d["design"]["stayJoints"].as_array().unwrap().clone();
    for j in &mut joints {
        j["draft"] = json!(false);
        j["diameter"] = json!(13.);
        j["depth"] = json!(5.);
    }
    let d=update(&d,&json!({"g":{"yokeSplit":true,"leftYokeOffset":2.,"leftYokeLength":100.,"leftYokeWidth":42.},"stayJoints":joints})).unwrap();
    let next = update(&d, &json!({"g":{"leftYokeOffset":-3.}})).unwrap();
    let g = &next["design"]["g"];
    close(number(g, "leftYokeLength"), 95.);
    close(number(g, "yokeLength"), 114.23);
    close(number(g, "yokeOffset"), 6.35);
    let a = solve_doc(&d).unwrap();
    let b = solve_doc(&next).unwrap();
    close(a.tubes["cs"].b.distance(b.tubes["cs"].b), 0.);
    close(a.tubes["csL"].b.distance(b.tubes["csL"].b), 5.);
    for j in next["design"]["stayJoints"].as_array().unwrap() {
        assert_eq!(j["draft"], j["id"] == "csL");
        close(number(j, "depth"), 5.);
    }
    let shared = update(&d, &json!({"g":{"yokeSplit":false}})).unwrap();
    let moved = update(&shared, &json!({"g":{"yokeOffset":0.}})).unwrap();
    assert!(
        moved["design"]["stayJoints"]
            .as_array()
            .unwrap()
            .iter()
            .all(|j| j["draft"] == true)
    );
}

#[test]
fn earlier_imports_keep_their_own_offsets_on_each_side() {
    let xml = r#"<properties>
    <entry key="FCD textfield">650</entry><entry key="Head angle">68</entry>
    <entry key="Chain stay trad wish yoke">2</entry><entry key="Yoke type">STRATO_MTB</entry>
    <entry key="CHAINSTAY_X">95.583</entry><entry key="CHAINSTAY_Z">48</entry>
    <entry key="yoke to BB">6.35</entry><entry key="BB diameter">50</entry>
    <entry key="CHAINSTAYASYMMETRIC">true</entry><entry key="nyoke to BB">-3.25</entry>
    <entry key="nCHAINSTAY_X">100</entry><entry key="nCHAINSTAY_Z">46</entry>
    </properties>"#;
    let d = parse_doc(xml, "Reference").unwrap();
    let g = &d["design"]["g"];
    close(number(g, "yokeLength"), 101.933);
    close(number(g, "leftYokeLength"), 96.75);
    assert_eq!(g["yokeSplit"], true);
    let saved = normalize(d.clone()).unwrap();
    let m = update(&saved, &json!({"g":{"yokeOffset":0.}})).unwrap();
    close(number(&m["design"]["g"], "yokeLength"), 95.583);
    close(number(&m["design"]["g"], "leftYokeLength"), 96.75);
    let stock = yoke(&saved, "cobra-v11");
    close(number(&stock["design"]["g"], "yokeOffset"), 0.);
    close(number(&stock["design"]["g"], "yokeLength"), 101.35);
}
