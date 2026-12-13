use serde_json::{Value,json};
use velodraft::{project::new_bike,shop_tools,workshop,storage::read_json};

fn profile()->Value{
    let mut data=workshop::BASE.clone();
    data["shop"]["dies"][0]=json!({"id":"measured","name":"Test profile","material":"Steel","diameter":16,
        "wall":0.8,"radius":115,"percent":10,"comp":1,"adjust":1,
        "window":{"clock":0,"from":"A","plane":90.,"width":16,"low":2.,"high":4.}});
    data
}
fn practice()->Value{
    new_bike(&json!({"bike":"trail","patch":{"tubes":{"cs":{"h":16,"w":16,"h2":16,"w2":16,"wa":0.8,"wall":0.8,"wb":0.8}}}})).unwrap()
}
fn check(d:&Value,shop:&Value,id:&str)->Value{
    let s=shop_tools::shared(shop).unwrap();
    shop_tools::preview(d,&s,&json!({"tube":id,"dies":["measured",""]})).unwrap()["schedule"]["rows"][0]["machine"].clone()
}
#[test]
fn measured_calibration_only_applies_in_range_and_to_matching_stock_and_orientation(){
    let d=practice();
    let shop=&profile()["shop"];
    let ok=check(&d,shop,"cs");
    assert!((ok["scale"].as_f64().unwrap()-4.3).abs()<1e-6);
    assert!((ok["pointer"].as_f64().unwrap()-81.).abs()<1e-6);
    assert!(check(&d,shop,"csL")["scale"].is_null());
    for (path,val) in [("/material",json!("Stainless")),("/window/plane",json!(180)),("/window/clock",json!(90)),("/window/from",json!("B")),
        ("/window/high",json!(2.5)),("/window/width",json!(17)),("/wall",json!(1)),("/window/retired",json!(true))]{
        let mut bad=shop.clone();
        if let Some(k)=path.strip_prefix("/window/"){bad["dies"][0]["window"][k]=val}
        else{bad["dies"][0][&path[1..]]=val}
        let x=check(&d,&bad,"cs");
        assert!(x["scale"].is_null()&&x["pointer"].is_null()&&!x["warnings"].as_array().unwrap().is_empty(),"{path}");
    }
    let mut blend=d.clone();
    blend["design"]["tubes"]["cs"]["wa"]=json!(1.2);
    blend["design"]["tubes"]["cs"]["ta"]=json!(50);
    assert!(check(&blend,shop,"cs")["scale"].is_null());
}
#[test]
fn record_backup_is_optional_and_cannot_cross_the_shop_bridge(){
    let d=tempfile::tempdir().unwrap();
    let mut settings=profile();
    let log=json!({"version":1,"scale":[{"key":"weigh","serial":"secret-id","bike":"Trail","frame":"f",
        "stage":"metal","revision":"A","date":"2026-10-05","grams":2200,"estimate":2170,"items":["Hanger"]}],"bends":[],"calibrations":[]});
    settings["book"]=log.clone();
    let backup=workshop::snapshot(&settings);
    workshop::check(&backup).unwrap();
    assert_eq!(backup["book"],log);
    assert!(!shop_tools::shared(&settings["shop"]).unwrap().to_string().contains("secret-id"));
    let other=workshop::BASE.clone();
    let prev=workshop::restore(d.path(),&settings,&other).unwrap();
    assert_eq!(read_json(&prev).unwrap()["book"],log);
    assert_eq!(read_json(&d.path().join("settings.json")).unwrap()["book"],log);
    let mut bad=backup.clone();
    bad["book"]["scale"][0]["grams"]=json!(-2.);
    assert!(workshop::check(&bad).is_err());
    bad=backup;
    bad["shop"]["dies"][0]["window"]["high"]=json!(1.);
    assert!(workshop::check(&bad).is_err());
}
