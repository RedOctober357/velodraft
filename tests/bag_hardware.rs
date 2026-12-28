use serde_json::{Value, json};
use velodraft::{
    bags::{Bag, preview},
    math::{O, Z},
    model::Design,
    mounts::Mount,
    project::{new_bike, update},
    solve::solve,
};
fn group(t: &str, at: f64) -> Value {
    json!({"kind":"cage","tube":t,"count":3,"width":62,"pitch":64,"at":at,"color":"#445566"})
}
fn bike(fork: bool) -> Design {
    let doc = new_bike(&json!({"bike":"trail"})).unwrap();
    let doc = if fork {
        update(&doc, &json!({"forkBuild":{}})).unwrap()
    } else {
        doc
    };
    let mut d: Design = serde_json::from_value(doc["design"].clone()).unwrap();
    d.g.bottle_dt = false;
    d.g.bottle_st = false;
    d.mounts.clear();
    let q = if fork {
        json!({"kind":"fork","side":"both","angle":22,
     "points":[{"x":-66,"y":88},{"x":64,"y":88},{"x":64,"y":328},{"x":-66,"y":328}],
     "attachments":[group("fork",110.)]})
    } else {
        json!({"kind":"full","attachments":[group("dt",245.)]})
    };
    d.bags = vec![serde_json::from_value(q).unwrap()];
    d
}
fn install(d: &mut Design) -> Result<Value, String> {
    let v = preview(d, &solve(d)?, 1, 1)?;
    d.mounts = serde_json::from_value(v["patch"]["mounts"].clone()).unwrap();
    Ok(v)
}
#[test]
fn explicit_row_no_double_drill_or_occupied_reuse() {
    let mut d = bike(false);
    let s = solve(&d).unwrap();
    assert_eq!(s.bags[0].ties.len(), 3);
    assert!(s.mounts.is_empty());
    assert_eq!(preview(&d, &s, 1, 1).unwrap()["added"], 3);
    assert!(d.mounts.is_empty());
    install(&mut d).unwrap();
    let row = &mut d.mounts[0];
    row.from_b = true;
    row.offset = s.tubes["dt"].length - (245. + 128.);
    row.height = 3.2;
    let v = install(&mut d).unwrap();
    assert_eq!(v["reused"], 1);
    assert_eq!(v["added"], 0);
    assert_eq!(d.mounts.len(), 1);
    assert_eq!(d.mounts[0].height, 3.2);
    assert!(d.mounts[0].from_b);
    d.mounts[0].cargo = true;
    assert!(install(&mut d).unwrap_err().contains("load"));
    d.mounts[0].cargo = false;
    d.mounts[0].count = 2;
    assert!(install(&mut d).unwrap_err().contains("Partial overlap"));
    d.mounts.clear();
    d.bags.push(d.bags[0].clone());
    assert!(install(&mut d).unwrap_err().contains("Another bag"));
    d.bags[1].enabled = false;
    assert_eq!(install(&mut d).unwrap()["added"], 3);
}
#[test]
fn paired_blades_mirror_and_level_but_do_not_cross_a_bend() {
    let mut d = bike(true);
    let r = install(&mut d).unwrap();
    assert_eq!(r["added"], 6);
    let s = solve(&d).unwrap();
    assert_eq!(s.mounts.len(), 2);
    let r = s.mounts.iter().find(|r| r.spec.tube == "fb").unwrap();
    let l = s.mounts.iter().find(|r| r.spec.tube == "fbL").unwrap();
    assert!(r.holds.is_empty() && l.holds.is_empty());
    let mut plane = None::<f64>;
    for (right, left) in r.marks.iter().zip(&l.marks) {
        assert!(right.normal.z > 0.8 && left.normal.z < -0.8);
        assert!(right.normal.x > 0.);
        assert!((right.skin.x - left.skin.x).abs() < 1e-6);
        assert!((right.skin.z + left.skin.z).abs() < 1e-6);
        assert!(right.normal.dot(right.axis).abs() < 1e-7);
        let n = right.normal;
        let elevation = (right.skin + n * (r.spec.height + right.shim)).dot(n);
        assert!((plane.get_or_insert(elevation).to_owned() - elevation).abs() < 1e-5);
        assert!(right.shim >= 0.);
        assert!((right.shim - left.shim).abs() < 1e-6);
    }
    assert!(r.marks.iter().any(|m| m.shim > 0.1));
    assert_eq!(install(&mut d).unwrap()["reused"], 2);
    d.mounts.retain(|m| m.tube == "fbL");
    d.mounts[0].count = 2;
    assert!(install(&mut d).is_err());
    assert_eq!(d.mounts.len(), 1);
    d.mounts.clear();
    d.bags[0].attachments.as_mut().unwrap()[0].at = 300.;
    assert!(install(&mut d).is_err());
    assert!(d.mounts.is_empty());
    let bags = d.bags;
    d = bike(false);
    d.bags = bags;
    assert!(install(&mut d).unwrap_err().contains("reference only"));
    d.mounts.push(Mount {
        tube: "fb".into(),
        cargo: false,
        ..Default::default()
    });
    assert!(solve(&d).is_err());
}
#[test]
fn stations_and_bucket_validation() {
    let mut d = bike(false);
    let bag:Bag=serde_json::from_value(json!({"kind":"handlebar","points":[{"x":-150,"y":-80},{"x":150,"y":-80},{"x":150,"y":10},{"x":-150,"y":10}],
        "attachments":[{"kind":"webbing","tube":"bar","width":18,"count":2,"pitch":148,"at":-74,"color":"#445566","offset":4}]})).unwrap();
    d.bags = vec![bag];
    let s = solve(&d).unwrap();
    let points = &s.bags[0].ties;
    assert_eq!(points.len(), 2);
    assert_eq!(points[0].hub.dot(Z), -74.);
    assert_eq!(points[1].hub.dot(Z), 74.);
    assert!(points.iter().all(|p| p.hub != O
        && p.at.finite()
        && p.skin.finite()
        && (p.normal.len() - 1.).abs() < 1e-7));
    assert!(preview(&d, &s, 1, 1).is_err());
    assert!(preview(&d, &s, 0, 1).is_err());
    d.bags[0].attachments = Some(vec![]);
    assert!(solve(&d).unwrap().bags[0].ties.is_empty());
    let mut d = bike(false);
    d.bags[0].attachments.as_mut().unwrap()[0].below = true;
    assert!(install(&mut d).unwrap_err().contains("points away"));
    d.mounts.push(Mount {
        azimuth: 10.,
        ..Default::default()
    });
    assert!(solve(&d).is_err())
}
