use serde_json::{Value, json};
use std::collections::BTreeSet;
use velodraft::{
    linkage::{
        board::{Board, study},
        motion::Mechanism,
        *,
    },
    math::xy,
};
const STYLES: [Layout; 7] = [
    Layout::Direct,
    Layout::Horst,
    Layout::Driven,
    Layout::Twin,
    Layout::High,
    Layout::Floating,
    Layout::Six,
];

#[test]
fn every_card_remains_rigid_through_the_exact_circuit() {
    let rear = xy(-445., 12.);
    let mut total = 0;
    for kind in STYLES {
        for path in [Chain::Direct, Chain::Arm, Chain::Rocker, Chain::Fixed] {
            if kind == Layout::Direct && path == Chain::Rocker {
                continue;
            }
            for brake in [Brake::Carrier, Brake::Arm] {
                let mut a = preset(kind, rear);
                a.brake = brake;
                a.chain = path;
                a.points.insert("I".into(), [-44., 192.]);
                let m = Mechanism::new(&a, rear).unwrap();
                let b = Board::from(&a, &m.base);
                let mut all: BTreeSet<&str> = b.fixed.iter().copied().collect();
                let pins: BTreeSet<&str> = a.nodes().into_iter().map(|i| KEYS[i]).collect();
                for c in &b.cards {
                    all.extend(c.pins.iter().copied());
                    assert_eq!(c.centers[c.pins[0]], [0., 0.]);
                    assert!(c.centers[c.pins[1]][0] > 0.);
                    assert_eq!(c.centers[c.pins[1]][1], 0.);
                }
                assert_eq!(all, pins);
                let uses = |k| {
                    b.cards.iter().filter(|c| c.pins.contains(&k)).count()
                        + usize::from(b.fixed.contains(&k))
                };
                for k in pins {
                    let expected = match k {
                        "I" | "E" | "F" => 1,
                        "R" if brake != Brake::Arm => 1,
                        _ => 2,
                    };
                    assert_eq!(uses(k), expected, "{kind:?} {k}");
                }
                for (i, j) in a.edges() {
                    assert!(
                        b.cards
                            .iter()
                            .any(|c| c.pins.contains(&KEYS[i]) && c.pins.contains(&KEYS[j]))
                    );
                }
                for q in m.positions(101).unwrap() {
                    let coords = a.points_at(&q.p);
                    for k in &b.fixed {
                        assert!(v(coords[*k]).distance(v(a.points[*k])) < 1e-7)
                    }
                    for c in &b.cards {
                        let start = v(coords[c.pins[0]]);
                        let delta = v(coords[c.pins[1]]) - start;
                        let u = delta / delta.len();
                        for k in &c.pins {
                            let [x, y] = c.centers[*k];
                            let built = start + u * x + u.perp() * y;
                            assert!(built.distance(v(coords[*k])) < 2e-6, "{kind:?} {k}");
                        }
                    }
                    total += 1;
                }
            }
        }
    }
    assert_eq!(total, 5454);
}

#[test]
fn horst_paper_carrier_and_plate_use_one_reference() {
    let rear = xy(-445., 12.);
    let mut a = preset(Layout::Horst, rear);
    let m = Mechanism::new(&a, rear).unwrap();
    let b = Board::from(&a, &m.base);
    assert_eq!(b.fixed, vec!["A", "D", "E"]);
    assert_eq!(
        b.cards.iter().map(|c| c.key.as_str()).collect::<Vec<_>>(),
        ["AB", "BCR", "DCF"]
    );
    let [x, y] = b.cards[2].centers["F"];
    assert!((x + 1.480359).abs() < 1e-5 && (y + 90.015602).abs() < 1e-5);
    let data = study(
        &m,
        &json!({"readings":[
         {"axis":"eye","at":m.eye,"point":"R","measured":[-442.,8.]},
         {"axis":"shockPercent","at":a.sag,"point":"F"},
         {"axis":"travel","at":m.at(m.stroke).unwrap().travel,"point":"C"},
         {"axis":"travelPercent","at":0.,"point":"A"},
         {"axis":"shock","at":m.stroke*a.sag/100.,"point":"R","measured":[-430.,50.]}
        ]}),
    )
    .unwrap();
    let check = &data["checks"];
    assert_eq!(check[0]["distance"], 5.);
    assert_eq!(check[0]["delta"], json!([3., -4.]));
    assert_eq!(check[1]["expected"], data["poses"][1]["points"]["F"]);
    assert_eq!(check[2]["expected"], data["poses"][2]["points"]["C"]);
    assert_eq!(check[3]["expected"], data["poses"][0]["points"]["A"]);
    assert!(check[3].get("delta").is_none());
    assert_eq!(check[4]["expected"], data["poses"][1]["points"]["R"]);
    a.layout = Layout::Floating;
    let p = Board::from(&a, &a.pose(rear).unwrap());
    assert!(!p.fixed.contains(&"E"));
    assert!(p.cards[0].pins.contains(&"E"));
}

#[test]
fn rounded_gauge_stops_keep_the_entered_value() {
    let rear = xy(-445., 12.);
    let mut a = preset(Layout::Horst, rear);
    a.stroke = 54.997;
    let m = Mechanism::new(&a, rear).unwrap();
    let check =
        |axis: &str, x: f64| study(&m, &json!({"readings":[{"point":"R","axis":axis,"at":x}]}));
    let report = check("shock", 55.).unwrap();
    let end = &report["checks"][0];
    assert_eq!(end["at"], 55.);
    assert_eq!(end["usedAt"], 54.997);
    assert_eq!(end["expected"], report["poses"][2]["points"]["R"]);
    assert_eq!(
        check("eye", 155.).unwrap()["checks"][0]["expected"],
        end["expected"]
    );
    for x in [54.9971, 54.998, 55.00001, 55.003] {
        assert!(check("shock", x).is_err());
    }
    for x in [0., 54.994, 54.997] {
        assert!(
            check("shock", x).unwrap()["checks"][0]
                .get("usedAt")
                .is_none()
        );
    }
    assert!(check("shockPercent", 100.001).is_err());
    assert!(check("shock", -0.000000001).is_err());
}

#[test]
fn board_rejects_foreign_points_invalid_measurements_and_unreachable_stroke() {
    let rear = xy(-445., 12.);
    let a = preset(Layout::Horst, rear);
    let m = Mechanism::new(&a, rear).unwrap();
    for q in [
        json!({}),
        json!({"axis":"shock","at":0,"point":"I"}),
        json!({"point":"E","at":0}),
        json!({"point":"R","axis":"travel","at":1.,"measured":[1]}),
        json!({"point":"R","axis":"shock","at":5.,"measured":[1,-11000.]}),
        json!({"point":"R","axis":"eyelength","at":123}),
        json!({"point":"R","axis":"eye","at":500}),
        json!({"point":"R","axis":"shockPercent","at":110}),
        json!({"point":"R","axis":"travelPercent","at":-1}),
    ] {
        assert!(study(&m, &json!({"readings":[q]})).is_err());
    }
    assert!(study(&m, &json!({"readings":vec![Value::Null;65]})).is_err());
}
