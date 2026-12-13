use velodraft::{project::*,request,math::{Z,xy,unit}};
use serde_json::json;
fn job()->serde_json::Value{
 let base=new_bike(&json!({"bike":"trail"})).unwrap();
 let q=solve_doc(&base).unwrap();
 let mut hoods=vec![];
 for k in ["cs","csL","ss","ssL"]{
    let m=&q.tubes[k];
    let a=m.a-q.p["rear"];
    hoods.push(json!({"id":k,"od":36.0,"x":a.x,"y":a.y,"inner":a.z.abs()-q.m["hubOLD"]/2.-22.,
        "width":44.0,"clock":m.start_dir().angle(),"arc":130,"thickness":2.0}));
 }
 update(&base,&json!({"hoods":hoods})).unwrap()
}
#[test]
fn cylindrical_pads_close_at_both_widths_and_have_actual_3d_contact(){
 let doc=job();
 let s=solve_doc(&doc).unwrap();
 let v=request("patterns",&json!({"design":doc["design"]})).unwrap();
 let mut count=0;
 for row in v.as_array().unwrap().iter().filter(|p|p["into"]=="hood"){
    assert!(row["issue"].is_null(),"{:?}",row["issue"]);
    assert_eq!(row["hood"]["coverage"],720);
    let id=row["id"].as_str().unwrap();
    let m=&s.tubes[id];
    let tangent=m.start_dir();
    let normal=tangent.perp().norm();
    let lateral=tangent.cross(normal);
    let f=&m.stations[0];
    let cx=row["hood"]["center"]["x"].as_f64().unwrap();
    let cy=row["hood"]["center"]["y"].as_f64().unwrap();
    for (i,point) in row["points"].as_array().unwrap().iter().enumerate(){
        let a=unit(i as f64*0.5);
        let p=m.a+normal*(f.h*0.5*a.x)+lateral*(f.w*0.5*a.y)+tangent*point[1].as_f64().unwrap();
        assert!(((p-xy(cx,cy)).cross(Z).len()-18.).abs()<1e-6)
    }
    count+=1
 }
 assert_eq!(count,4)
}
#[test]
fn no_wrap_or_guide_on_an_incomplete_pad(){
 let doc=job();
 for (k,v,word) in [("width",10.,"edge"),("arc",20.,"arc"),("od",6.,"misses")]{
   let mut bad=doc.clone();
   bad["design"]["hoods"][0][k]=json!(v);
   let d=bad["design"].clone();
   let result=request("hood_trial",&json!({"design":d})).unwrap();
   assert!(result["results"][0]["pat"]["issue"].as_str().unwrap().contains(word),"{word}: {}",result["results"][0]["pat"]["issue"]);
   assert!(!solve_doc(&bad).unwrap().tubes["cs"].pattern_ok);
   assert!(request("guide",&json!({"design":d,"id":"cs","end":"A","options":{"clearance":0.25,"body":15,"split":true,"wall":2.4,"ring":false}})).is_err());
 }
}
#[test]
fn moving_axle_keeps_the_pad_trim(){
 let doc=job();
 let slot=doc;
 let s=solve_doc(&slot).unwrap();
 let trial=request("slider_range",&json!({"design":slot["design"],"position":17.5,"angle":-6.,"at":4.25,"lift":22.28,"model":"custom"})).unwrap();
 let changed=update(&slot,&trial["patch"]).unwrap();
 let final_s=solve_doc(&changed).unwrap();
 for id in ["cs","csL","ss","ssL"]{
    assert!((s.tubes[id].trim_a-final_s.tubes[id].trim_a).abs()<1e-6);
 }
}