use velodraft::{project::*,shop::schedule,model::Design,solve::solve,storage::ensure_name};
use serde_json::json;

#[test]
fn all_starters_fit_their_chosen_components(){
    for item in CATALOG["bikes"].as_array().unwrap(){
        let doc=new_bike(&json!({"bike":item["id"]})).unwrap();
        let s=solve_doc(&doc).unwrap();
        assert!(s.issues.is_empty(),"{} {:?}",item["id"],s.issues);
        assert!(s.m["ringGap"]>5. && s.m["crankGap"]>5. && s.m["chainstayGap"]>5.);
        assert!((s.m["saggedHeadAngle"]-s.m["headAngle"]).abs()<1e-7);
        assert!((s.m["saggedWheelbase"]-s.m["wheelbase"]).abs()<1e-7);
        assert!(s.m["bottomOutHeadAngle"]+1e-6>=s.m["unloadedHeadAngle"]);
        let loaded=parse_doc(&doc.to_string(),"roundtrip").unwrap();
        assert_eq!(doc["name"],loaded["name"]);
        let solved=solve_doc(&loaded).unwrap();
        assert!((solved.m["trail"]-s.m["trail"]).abs()<1e-7);
    }
}
#[test]
fn choices_are_writable_parameters(){
    let doc=new_bike(&json!({"bike":"trail"})).unwrap();
    assert_eq!(doc["design"]["g"]["hubWidth"],148.);
    assert_eq!(doc["design"]["g"]["frontHub"],110.);
    let m=solve_doc(&doc).unwrap().m;
    assert_eq!(m["bareFrameMin"],155.);
    assert_eq!(m["bareFrameMax"],158.);
    assert_eq!(m["udhAxleL1"],175.);
    let other=update(&doc,&json!({"choices":{"front":"32","hub":"super"}})).unwrap();
    let g=&other["design"]["g"];
    assert_eq!(g["frontBsd"],686.);
    assert_eq!(g["hubWidth"],157.);
    assert!(solve_doc(&other).unwrap().issues.iter().any(|i|i.area=="fork"&&i.level=="error"));
    assert!(update(&doc,&json!({"g":{"typo":143}})).is_err());
    assert!(update(&doc,&json!({"g":{"frontMode":"nonsense"}})).is_err());
    assert!(update(&doc,&json!({"g":{"stack":42}})).is_err());
    assert!(update(&doc,&json!({"choices":{"hub":"missing"}})).is_err());
}
#[test]
fn switching_preserves_a_sloped_mixed_wheel_design(){
    let mut doc=new_bike(&json!({"bike":"mixed"})).unwrap();
    let s=solve_doc(&doc).unwrap();
    for (group,modes) in [
        ("frontMode","front horizontal wheelbase top actual bar triangle hands stack"),
        ("rearMode","gap horizontal axle length"),("bbMode","height pedal drop"),
        ("forkMode","axial direct"),("seatMode","ct cc"),("saddleMode","xy polar"),("extMode","edge center")
    ] {
        for mode in modes.split_whitespace(){
            doc=update(&doc,&json!({"g":{(group):mode}})).unwrap();
            let b=solve_doc(&doc).unwrap();
            for k in ["topLength","seatCT","stack","reach","chainstay","wheelbase","headLength","saddleY","standover"]{
                assert!((s.m[k]-b.m[k]).abs()<1e-5,"{group} {mode} {k} {} vs {}",s.m[k],b.m[k]);
            }
        }
    }
}
#[test]
fn stock_roll_and_end_for_end(){
    let mut d=Design::default();
    d.tubes.get_mut("cs").unwrap().bends[1].roll=43.;
    let s=solve(&d).unwrap();
    let t=&d.tubes["cs"];let cs=&s.tubes["cs"];
    let a=schedule(cs,t,&json!({"lead":15,"extra":23})).unwrap();
    let b=schedule(cs,t,&json!({"reverse":true,"lead":23,"extra":15})).unwrap();
    let l=schedule(&s.tubes["csL"],t,&json!({})).unwrap();
    let n=|v:&serde_json::Value|v.as_f64().unwrap();
    let close=|x:f64,y:f64|assert!((x-y).abs()<1e-5,"{x} vs {y}");
    close(n(&a["rows"][0]["mark"]),110.);
    close(n(&a["rows"][1]["feed"]),155.);
    close(n(&a["rows"][1]["roll"]),-n(&l["rows"][1]["roll"]));
    close(n(&a["rows"][1]["roll"]),n(&b["rows"][1]["roll"]));
    close(n(&a["rows"][0]["mark"])+n(&b["rows"][1]["finish"]),n(&a["total"]));
    close(n(&b["remaining"]),110.);
}
#[test]
fn workspace_files_are_leaf_names(){
    for p in ["..","../e.velo","..\\x","c:\\x","NUL.json","A:ads","file. ","con.txt","a?.velo"]{assert!(ensure_name(p).is_err())}
    assert!(ensure_name("Front 32 option 4.velo").is_ok());
}
#[test]
fn bend_limit_is_a_real_insertion_limit(){
    let doc=new_bike(&json!({"bike":"trail","patch":{"g":{"postClearDepth":165.}}})).unwrap();
    let s=solve_doc(&doc).unwrap();
    assert!(s.m["postMargin"]<0. && s.issues.iter().any(|i|i.area=="fit"));
    let doc=update(&doc,&json!({"g":{"postClearDepth":0.},"tubes":{"st":{"mode":"feed","bends":[{"straight":240,"angle":10,"radius":200}]}}})).unwrap();
    let s=solve_doc(&doc).unwrap();
    assert!(s.m["postAvailable"]<180.);
}

