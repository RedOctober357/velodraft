use serde_json::json;
use velodraft::project::{new_bike, normalize, solve_doc, update};

#[test]
fn cable_sketch_is_independent_of_workshop_fittings() {
    for layout in ["hardtail", "six"] {
        let doc = new_bike(&json!({"bike":"trail","layout":layout})).unwrap();
        assert!(doc["design"].get("cables").is_none());
        let before = solve_doc(&doc).unwrap();
        let a = update(&doc,&json!({"cables":{
            "brake":{"pins":[{"target":"dt","at":0.86,"offset":12.0,"port":true,"order":1},
                             {"target":"AB","at":0.44,"order":2}]},
            "frontBrake":{"pins":[{"target":"fork","at":0.54}],"bow":85},
            "power":{"pins":[{"x":104,"y":332},{"x":-100,"y":36}]}
        }})).unwrap();
        let after = solve_doc(&a).unwrap();
        assert!(after.routes.is_empty());
        assert_eq!(before.m, after.m);
        assert_eq!(before.tubes["dt"].blank, after.tubes["dt"].blank);
        assert_eq!(doc["version"],a["version"]);
        assert_eq!(a["design"]["cables"]["brake"]["pins"][0]["port"],true);
        assert_eq!(a["design"]["cables"]["brake"]["bow"],100.);
        assert_eq!(normalize(a.clone()).unwrap(),a);
        let b = update(&a,&json!({"cables":{"brake":null,"power":{"manual":true}}})).unwrap();
        assert!(b["design"]["cables"].get("brake").is_none());
        assert_eq!(a["design"]["cables"]["frontBrake"],b["design"]["cables"]["frontBrake"]);
        assert_eq!(b["design"]["cables"]["power"]["pins"],json!([]));
        let c = update(&b,&json!({"cables":{"power":null,"frontBrake":null}})).unwrap();
        assert_eq!(c,doc);
    }
}

#[test]
fn cable_order_changes_no_cut_or_mark() {
    let doc = new_bike(&json!({"bike":"trail","patch":{"routes":[
        {"kind":"port","length":26,"offset":111},{"kind":"guide","offset":290}
    ]}})).unwrap();
    let mut rows=doc["design"]["routes"].clone();
    assert!(rows[0].get("order").is_none());
    rows[0]["order"]=json!(2);
    rows[1]["order"]=json!(1);
    let changed=update(&doc,&json!({"routes":rows})).unwrap();
    let original=solve_doc(&doc).unwrap();
    let edited=solve_doc(&changed).unwrap();
    assert_eq!(original.routes.len(),2);
    for (a,b) in original.routes.iter().zip(&edited.routes) {
        assert_eq!(json!(a.mark),json!(b.mark));
        assert_eq!(a.band,b.band);
        assert_eq!(a.holds,b.holds);
        assert_eq!(a.spec.kind,b.spec.kind);
    }
    assert_eq!(edited.routes[0].spec.order,Some(2));
}

#[test]
fn malformed_sketch_is_rejected_without_dropping_existing_inputs() {
    let doc=new_bike(&json!({"bike":"trail"})).unwrap();
    for value in [
        json!({"gear":{}}), json!({"brake":{"pins":[{"target":"wheel"}]}}),
        json!({"shift":{"pins":[{"target":"dt","at":1.1}]}}),
        json!({"brake":{"pins":[{"x":1e18}]}}),json!({"power":{"bow":-1}}),
        json!({"power":{"pins":vec![json!({});65]}}),
        json!({"dropper":{"pins":[{"bore":6}]}}),json!({"shift":[]}),
        json!({"frontBrake":{"pins":[{"offset":999}]}}),
        json!({"other":null}),json!({"brake":{"pins":[{"order":-1}]}}),
    ] {
        assert!(update(&doc,&json!({"cables":value})).is_err(),"{value}");
    }
    assert!(doc["design"].get("cables").is_none());
}

#[test]
fn route_motion_fields_are_optional_and_round_trip(){
    let doc=new_bike(&json!({"bike":"trail"})).unwrap();
    let saved=update(&doc,&json!({"cables":{"frontBrake":{"manual":true,"pins":[{"target":"fork","at":0.5,"z":-68.,"lower":true}],"serviceLoop":35.,"available":930.}}})).unwrap();
    assert_eq!(saved["version"],15);
    assert_eq!(saved,normalize(saved.clone()).unwrap());
    assert_eq!(saved["design"]["cables"]["frontBrake"]["pins"][0]["z"],-68.);
    for item in [json!({"pins":[{"z":-2500.}]}),json!({"pins":[{"target":"dt","lower":true}]}),json!({"serviceLoop":-20}),json!({"available":50000})]{
        assert!(update(&doc,&json!({"cables":{"brake":item}})).is_err())
    }
    let reset=update(&saved,&json!({"cables":{"frontBrake":null}})).unwrap();
    assert_eq!(reset["version"],doc["version"]);
}

#[test]
fn removing_the_last_non_drive_pin_recomputes_the_version_after_motion_edits() {
    let bike = new_bike(&json!({"bike":"trail","layout":"horst"})).unwrap();
    let routed = update(
        &bike,
        &json!({"cables":{"brake":{"manual":true,"pins":[{"target":"ABL","at":0.7}]}}}),
    )
    .unwrap();
    assert_eq!(routed["version"], 7);
    let extended = update(&routed, &json!({"cables":{"frontBrake":{"available":820}}})).unwrap();
    assert_eq!(extended["version"], 15);
    let old = update(&extended, &json!({"cables":{"frontBrake":null}})).unwrap();
    assert_eq!(old, routed);
    let empty = update(&old, &json!({"cables":{"brake":null}})).unwrap();
    assert_eq!(empty, bike);

    // Only an explicit edit may remove the final versioned feature.
    let mut incomplete = bike;
    incomplete["version"] = json!(7);
    assert!(normalize(incomplete).is_err());
}
