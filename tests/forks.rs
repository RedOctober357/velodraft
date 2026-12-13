use serde_json::json;
use velodraft::{model::Design,project,solve::solve,swap};

#[test]
fn specified_axial_height_survives_fixed_frame_swaps() {
    let doc=project::new_bike(&json!({"bike":"trail"})).unwrap();
    let d:Design=serde_json::from_value(doc["design"].clone()).unwrap();
    let original=solve(&d).unwrap();
    let mut count=0;
    for f in project::CATALOG["fork"].as_array().unwrap() {
        let id=f["id"].as_str().unwrap();
        if !id.starts_with("fox"){continue;}
        count+=1;
        let trial=swap::preview(&d,&original,&json!({"choices":{"fork":id}})).unwrap();
        let next=project::update(&doc,&trial["patch"]).unwrap();
        let s=project::solve_doc(&next).unwrap();
        let axial=f["g"]["forkLength"].as_f64().unwrap();
        assert_eq!(next["design"]["g"]["forkTrim"],"Factory");
        assert_eq!(next["design"]["g"]["forkMode"],"axial");
        assert!((s.m["forkAxial"]-axial).abs()<1e-8,"{id}");
        assert!((s.m["forkAC"]-axial.hypot(f["g"]["rake"].as_f64().unwrap())).abs()<1e-8,"{id}");
        assert!(trial["checks"]["maxDrift"].as_f64().unwrap()<0.001,"{id}");
    }
    assert!(count>=63);
}

#[test]
fn axle_and_brake_standards_follow_the_chassis() {
    let doc=project::new_bike(&json!({"bike":"trail","choices":{"fork":"fox36sl-29-140-44"}})).unwrap();
    assert_eq!(doc["design"]["g"]["frontNativeRotor"],180.0);
    let set=|id:&str|project::update(&doc,&json!({"choices":{"fork":id}})).unwrap();
    let long=set("fox36-29-160-44");
    assert_eq!(long["design"]["g"]["frontNativeRotor"],200.0);
    assert!((project::solve_doc(&long).unwrap().m["forkAxial"]-576.).abs()<1e-8);
    let dh=set("fox40-29-203-52");
    assert_eq!(dh["design"]["g"]["forkAxle"],20.0);
    assert!(project::solve_doc(&dh).unwrap().issues.iter().any(|i|i.text.contains("20 × 110")));
    let other=set("pike130");
    assert_eq!(other["design"]["g"]["forkTrim"],"");
    assert_eq!(other["design"]["g"]["forkMaxEdge"],0.0);
    assert_eq!(other["design"]["g"]["forkModel"],"pike");
    let gravel=set("fox32tc-700-40-50");
    assert_eq!(gravel["design"]["g"]["frontBrakeMount"],"Flat mount");
    let legacy=set("fox38prev-29-170-44");
    let new=set("fox38-29-170-44");
    assert_eq!(legacy["design"]["g"]["forkMinBrake"],180.0);
    assert_eq!(new["design"]["g"]["forkMinBrake"],200.0);
    assert_ne!(legacy["design"]["g"]["forkLength"],new["design"]["g"]["forkLength"]);
}
