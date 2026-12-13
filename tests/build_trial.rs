use serde_json::{json,Value};
use velodraft::{build_trial::preview,project::{new_bike,solve_doc,update}};

fn source(kind:&str)->Value{new_bike(&json!({"bike":kind})).unwrap()}
#[test]
fn mixed_wheels_and_a_full_build_are_rigid_in_weld_coordinates(){
    for (kind,parts) in [("trail",json!({"rear":"mx25","fork":"lyrik150","post":"v3-31.6-150","bar":"v2-800-50","crank":"xxwide"})),
        ("mixed",json!({"front":"29","rear":"29"})),("big32",json!({"crank":"xxwide"}))]{
        let doc=source(kind);
        let r=preview(&doc,&json!({"choices":parts})).unwrap();
        assert_eq!(r["applicable"],true,"{kind} {:?}",r["holds"]);
        assert!(r["audit"]["maxDrift"].as_f64().unwrap()<1e-6);
        assert!(r["audit"]["stations"].as_i64().unwrap()>12);
        let after=update(&doc,&r["patch"]).unwrap();
        let s=solve_doc(&after).unwrap();
        assert_eq!(r["after"]["metrics"]["complete"],s.weights.complete);
        for k in ["reach","stack","headAngle","trail","bbHeight","postInsertion"]{
            assert_eq!(r["after"]["metrics"][k],s.m[k])
        }
        for k in ["tire","ring","arm","front"]{assert!(r["after"]["gaps"][k]["gap"].is_number())}
        assert_eq!(source(kind),doc);
    }
}
#[test]
fn equal_and_catalog_sag_and_a_round_trip(){
    let mut doc=source("trail");
    let initial=solve_doc(&doc).unwrap();
    let equal=preview(&doc,&json!({"choices":{"fork":"lyrik150","rear":"mx25"}})).unwrap();
    let spec=preview(&doc,&json!({"choices":{"fork":"lyrik150","rear":"mx25"},"sag":"stated"})).unwrap();
    assert_ne!(equal["after"]["metrics"]["sag"],spec["after"]["metrics"]["sag"]);
    let n=|k:&str|equal[k]["metrics"]["sagPercent"].as_f64().unwrap();
    assert!((n("before")-n("after")).abs()<1e-8);
    doc=update(&doc,&spec["patch"]).unwrap();
    let back=preview(&doc,&json!({"choices":{"fork":"pike130","rear":"trail"},"sag":"stated"})).unwrap();
    let restored=solve_doc(&update(&doc,&back["patch"]).unwrap()).unwrap();
    for k in ["reach","stack","headAngle","trail","bbHeight","postInsertion","chainstay","wheelbase","headLength","csGap"]{
        assert!((restored.m[k]-initial.m[k]).abs()<1e-5,"{k}")
    }
    assert!((restored.weights.complete-initial.weights.complete).abs()<0.1);
}
#[test]
fn measured_replacements_require_decisions_and_incompatible_options_cannot_apply(){
    let doc=update(&source("trail"),&json!({"weights":{"fork":1712,"post":435,"bar":260}})).unwrap();
    let choices=json!({"fork":"lyrik150","post":"v3-31.6-150"});
    let pending=preview(&doc,&json!({"choices":choices})).unwrap();
    assert_eq!(pending["pending"],json!(["fork","post"]));
    assert_eq!(pending["applicable"],false);
    let done=preview(&doc,&json!({"choices":choices,"mass":{"fork":"clear","post":"keep"}})).unwrap();
    let updated=update(&doc,&done["patch"]).unwrap();
    assert_eq!(updated["design"]["weights"],json!({"post":435.,"bar":260.}));
    assert_eq!(done["applicable"],true);
    for parts in [json!({"front":"32"}),json!({"post":"v3-34.9-240"})]{
        let blocked=preview(&source("trail"),&json!({"choices":parts})).unwrap();
        assert_eq!(blocked["applicable"],false);
        assert!(!blocked["holds"].as_array().unwrap().is_empty());
    }
    let redesign=preview(&source("trail"),&json!({"mode":"redesign","choices":{"fork":"lyrik150"}})).unwrap();
    assert!(redesign["audit"].is_null());
    assert!(!redesign["fixed"].as_bool().unwrap());
    assert!(preview(&doc,&json!({"tuning":{"reach":500}})).is_err());
}
