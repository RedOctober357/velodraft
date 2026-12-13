use serde_json::{Value,json};
use velodraft::{joint_fit,model::Design,project::{new_bike,update,solve_doc},solve::solve,miter,guide};

fn bike(patch:Value)->(Value,Design){
    let doc=new_bike(&json!({"bike":"trail","patch":patch})).unwrap();
    let d=serde_json::from_value(doc["design"].clone()).unwrap();
    (doc,d)
}
fn trial(d:&Design,id:&str)->Value{
    joint_fit::preview(d,&json!({"tube":id})).unwrap()
}
#[test]
fn distinguishes_a_closed_end_from_adequate_clearance(){
    let (doc,d)=bike(json!({"g":{"csRoot":34}}));
    let before=json!(&d);
    let a=trial(&d,"cs");
    assert_eq!(before,json!(&d));
    let end=&a["current"]["rows"][0]["ends"][0];
    let arc=&end["coverage"]["sectors"][0];
    assert_eq!(arc["cause"],"face");
    let (start,sweep)=(arc["start"].as_f64().unwrap(),arc["sweep"].as_f64().unwrap());
    assert!(start<270.&&start+sweep>270.);
    let mirror=&a["current"]["rows"][1]["ends"][0]["coverage"]["sectors"][0];
    assert!((mirror["sweep"].as_f64().unwrap()-sweep).abs()<1e-6);
    assert!((mirror["start"].as_f64().unwrap()+start+sweep-360.).abs()<1e-6);
    let nearest=&a["options"][0];
    let target=&a["options"][1];
    assert_eq!(nearest["root"],28.5);
    assert_eq!(nearest["meetsGap"],false);
    assert_eq!(target["root"],22.5);
    assert_eq!(target["meetsGap"],true);
    assert_eq!(target["affected"],json!(["cs","csL"]));
    assert_eq!(target["patch"],json!({"g":{"csRoot":22.5}}));
    let after=update(&doc,&target["patch"]).unwrap();
    let s=solve_doc(&after).unwrap();
    for (i,id) in ["cs","csL"].into_iter().enumerate(){
        let m=&s.tubes[id];
        assert!(m.form_ok&&m.pattern_ok);
        let value=m.length-m.bends[1].run-m.bends[1].arc-m.stock_plan.deep_b;
        assert!((value-target["rows"][i]["clear"].as_f64().unwrap()).abs()<1e-6);
    }
    assert!(s.m["ringGap"]>=d.g.min_gap);
    assert_eq!(s.m["wheelbase"],solve_doc(&doc).unwrap().m["wheelbase"]);
}
#[test]
fn blocks_negative_clearance_or_an_incomplete_receiver(){
    let (_,d)=bike(json!({"g":{"csRoot":34,"ssRoot":15}}));
    let preview=|v:f64|joint_fit::preview(&d,&json!({"tube":"cs","manual":{"root":v}})).unwrap();
    let r=preview(31.);
    assert_eq!(r["options"][0]["applicable"],false);
    assert!(r["options"][0]["ring"].as_f64().unwrap()<0.);
    let through=preview(1.);
    assert_eq!(through["options"][0]["applicable"],false);
    assert!(through["options"][0]["blocks"].as_array().unwrap().iter().any(|b|b.as_str().unwrap().contains("center plane")));
    let ss=trial(&d,"ss");
    assert_eq!(ss["current"]["rows"][0]["ends"][0]["coverage"]["sectors"][0]["cause"],"miss");
    assert_eq!(ss["options"][0]["patch"],json!({"g":{"ssRoot":14.5}}));
    let p=miter::pattern(&d,&solve(&d).unwrap(),"ss",true,720).unwrap();
    assert!(p.setups.iter().all(|s|s.hole_saw.is_none()));
    assert!(guide::mesh(&p,&guide::Options::default(),0).is_err());
}
#[test]
fn repairs_a_feed_overrun_and_measures_straight_after_the_cut(){
    let (doc,mut d)=bike(json!({}));
    d.tubes.get_mut("cs").unwrap().bends[1].straight+=90.;
    let a=joint_fit::preview(&d,&json!({"tube":"csL","clear":35.,"range":0})).unwrap();
    assert_eq!(a["current"]["rows"][0]["form"],false);
    assert!(a["current"]["rows"][0]["ends"][0]["coverage"].is_null());
    let o=&a["options"][0];
    let patch=&o["patch"];
    assert_eq!(o["applicable"],true);
    assert!(patch.get("g").is_none()&&patch["tubes"].get("csL").is_none());
    let bends=patch["tubes"]["cs"]["bends"].as_array().unwrap();
    for (i,b) in bends.iter().enumerate(){
        for k in ["radius","angle","roll"]{assert_eq!(b[k],doc["design"]["tubes"]["cs"]["bends"][i][k])}
        assert!(o["rows"][i]["clear"].as_f64().unwrap()>=35.);
    }
    let frozen=joint_fit::preview(&d,&json!({"tube":"cs","range":0.,"bends":false})).unwrap();
    assert!(frozen["options"].as_array().unwrap().is_empty());
}
#[test]
fn independent_bends_and_shared_root_keep_their_scope(){
    let (_,mut d)=bike(json!({"g":{"asymmetric":true}}));
    let right=d.tubes["cs"].clone();
    d.tubes.get_mut("csL").unwrap().bends[1].straight+=100.;
    let a=trial(&d,"csL");
    let opt=&a["options"][0];
    assert_eq!(opt["affected"],json!(["csL"]));
    assert!(opt["patch"]["tubes"].get("cs").is_none());
    assert_eq!(json!(d.tubes["cs"]),json!(right));
    d.g.ss_root=15.;
    assert_eq!(trial(&d,"ssL")["options"][0]["affected"],json!(["ss","ssL"]));
}
#[test]
fn avoids_moving_yokes_or_absent_receivers(){
    let (_,mut d)=bike(json!({}));
    assert_eq!(trial(&d,"cs")["already"],true);
    d.g.yoke=true;
    let a=trial(&d,"cs");
    assert_eq!(a["attached"],false);
    assert_eq!(a["already"],false);
    assert!(a["options"].as_array().unwrap().is_empty());
    d.g.ss_mount="topTube".into();
    d.g.top_present=false;
    assert!(!solve(&d).unwrap().tubes["ss"].pattern_ok);
    let b=trial(&d,"ss");
    assert_eq!(b["attached"],false);
    assert!(b["options"].as_array().unwrap().is_empty());
    for bad in [json!({"tube":"tt"}),json!({"tube":"ss","step":0.2}),json!({"tube":"ss","range":51}),json!({"tube":"ss","clear":-1})]{
        assert!(joint_fit::preview(&d,&bad).is_err());
    }
}

#[test]
fn both_ends_keep_unmodeled_datums_separate_from_misses(){
    let (_,d)=bike(json!({}));
    let a=trial(&d,"cs");
    assert!(a["current"]["bridge"].is_null());
    for row in a["current"]["rows"].as_array().unwrap(){
        assert_eq!(row["ends"].as_array().unwrap().len(),1);
        let end=&row["ends"][0];
        assert_eq!(end["end"],"B");
        assert!(end["face"].as_f64().unwrap()>0.);
        assert!((end["land"].as_f64().unwrap()-row["clear"].as_f64().unwrap()).abs()<1e-6);
        assert_eq!(row["tangents"].as_array().unwrap().len(),4);
    }
}
#[test]
fn folder_stay_reasons_are_per_side_and_skip_secondary_misses(){
    let (mut doc,_)=bike(json!({"g":{"asymmetric":true}}));
    let scan=|doc:&Value|velodraft::collection::card(doc).unwrap()["review"]["pairFlags"].clone();
    assert_eq!(scan(&doc),json!([]));
    doc["design"]["tubes"]["csL"]["bends"][1]["straight"]=json!(299.);
    assert_eq!(scan(&doc),json!([{"id":"csL","end":"B","reason":"bend"}]));
    let d:Design=serde_json::from_value(doc["design"].clone()).unwrap();
    let a=trial(&d,"csL");
    let b=&a["current"]["rows"][1]["ends"][0];
    assert!(b["straight"].is_number()&&b["depth"].is_null()&&b["land"].is_null());
    let hold=miter::pattern(&d,&solve(&d).unwrap(),"csL",true,720).unwrap();
    assert!(hold.setups.iter().all(|p|p.hole_saw.is_none()));
    assert!(guide::mesh(&hold,&guide::Options::default(),0).is_err());
    doc["design"]["tubes"]["csL"]["bends"][1]["straight"]=json!(310.);
    assert_eq!(scan(&doc),json!([{"id":"csL","reason":"layout"}]));
    let (mirror,_)=bike(json!({"g":{"csRoot":34}}));
    assert_eq!(scan(&mirror),json!([{"id":"cs","reason":"receiver","end":"B"},{"id":"csL","reason":"receiver","end":"B"}]));
}
#[test]
fn conflicts_on_the_other_side_or_the_bridge_remain_inspection_only(){
    let (_,mut d)=bike(json!({"g":{"csRoot":23,"asymmetric":true}}));
    d.tubes.get_mut("cs").unwrap().w2=30.;
    d.tubes.get_mut("csL").unwrap().w2=22.;
    let a=joint_fit::preview(&d,&json!({"tube":"cs","manual":{"root":10}})).unwrap();
    let before=&a["current"]["rows"];
    let opt=&a["options"][0];
    assert_eq!(before[0]["closed"],false);
    assert_eq!(before[1]["closed"],true);
    assert!(before[1]["tire"].as_f64().unwrap()>0.);
    assert_eq!(opt["rows"][0]["closed"],true);
    assert!(opt["rows"][1]["tire"].as_f64().unwrap()<0.);
    assert_eq!(opt["applicable"],false);
    let (doc,d)=bike(json!({"g":{"enableCSBridge":true,"bridgeCSMode":"run","bridgeCS":800}}));
    let a=joint_fit::preview(&d,&json!({"tube":"cs","manual":{"root":22}})).unwrap();
    assert_eq!(a["options"][0]["bridge"]["ok"],false);
    assert_eq!(a["options"][0]["applicable"],false);
    assert!(trial(&d,"ss")["current"]["bridge"].is_null());
    let review=velodraft::collection::card(&doc).unwrap();
    assert_eq!(review["review"]["pairFlags"],json!([{"id":"cbr","reason":"bridge"}]));
}
