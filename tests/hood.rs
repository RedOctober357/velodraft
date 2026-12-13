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
    let raw:velodraft::model::Design=serde_json::from_value(doc["design"].clone()).unwrap();
    let cx=row["hood"]["center"]["x"].as_f64().unwrap();
    let cy=row["hood"]["center"]["y"].as_f64().unwrap();
    for (i,point) in row["points"].as_array().unwrap().iter().enumerate(){
        let a=unit(i as f64*0.5);
        let d=point[1].as_f64().unwrap();
        let t=&raw.tubes[&id[..2]];
        let k=t.progress(d,m.length);
        let p=m.a+normal*(t.height(k)*0.5*a.x)+lateral*(t.width(k)*0.5*a.y)+tangent*d;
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

#[test]
fn flange_guides_follow_local_tapers_up_to_the_first_bend(){
 let doc=job();
 let d:velodraft::model::Design=serde_json::from_value(doc["design"].clone()).unwrap();
 let s=solve_doc(&doc).unwrap();
 for id in ["ss","ssL","cs","csL"]{
    let t=&d.tubes[&id[..2]];
    let m=&s.tubes[id];
    let p=velodraft::miter::pattern(&d,&s,id,false,720).unwrap();
    let round=id.starts_with("ss");
    assert_eq!(p.cone>0.,round);
    assert_eq!(p.approximation,!round);
    assert_eq!(p.stock.split(),!round);
    assert!((p.stock.run-m.bends[0].run).abs()<1e-7);
    assert!(p.issue.is_none());
    let opt=velodraft::guide::Options{clearance:0.,split:!round,..Default::default()};
    let too_long=velodraft::guide::Options{body:p.stock.run-p.hi+0.1,..opt.clone()};
    assert!(velodraft::guide::mesh(&p,&too_long,0).is_err());
    if !round{
        let closed=velodraft::guide::Options{split:false,..opt.clone()};
        assert!(velodraft::guide::mesh(&p,&closed,0).unwrap_err().contains("Split pair"))
    }
    let mut matched=[false;720];
    for part in 0..if opt.split{2}else{1}{
        let mesh=velodraft::guide::mesh(&p,&opt,part).unwrap();
        for v in mesh.iter().flatten(){
            let dist=p.hi+opt.body-v.z;
            let f=t.progress(dist,m.length);
            let (w,h)=(t.width(f)/2.,t.height(f)/2.);
            let radius=(v.x/w).hypot(v.y/h);
            assert!(radius>=1.-1e-7);
            if (radius-1.).abs()>1e-7{continue}
            let phase=(v.x/w).atan2(v.y/h).to_degrees().rem_euclid(360.);
            let i=(2.*phase).round() as usize%720;
            if (dist-p.points[i][1]).abs()<1e-7{matched[i]=true;}
        }
    }
    assert!(matched.iter().all(|v|*v));
 }
}

#[test]
fn local_taper_limits_grip_before_the_bend(){
 let mut doc=job();
 doc["design"]["tubes"]["ss"]["taper"]=json!(42.);
 let d:velodraft::model::Design=serde_json::from_value(doc["design"].clone()).unwrap();
 let s=solve_doc(&doc).unwrap();
 let p=velodraft::miter::pattern(&d,&s,"ss",false,720).unwrap();
 assert!(p.issue.is_none()&&p.cone>0.&&p.straight>42.&&(p.stock.run-42.).abs()<1e-9,"{:?} {} {} {:?}",p.issue,p.cone,p.straight,p.stock);
 for delta in [0.,0.001]{
    let opt=velodraft::guide::Options{body:42.-p.hi+delta,..Default::default()};
    assert_eq!(velodraft::guide::mesh(&p,&opt,0).is_ok(),delta==0.);
 }
 doc["design"]["tubes"]["ss"]["taper"]=json!(15.);
 let s=solve_doc(&doc).unwrap();
 let d:velodraft::model::Design=serde_json::from_value(doc["design"].clone()).unwrap();
 let p=velodraft::miter::pattern(&d,&s,"ss",false,720).unwrap();
 assert!(p.issue.as_ref().unwrap().contains("profile"));
 assert!(p.setups[0].hole_saw.is_none());
 assert!(!s.tubes["ss"].pattern_ok);
}

#[test]
fn partial_taper_can_finish_at_b_and_still_have_a_parallel_a_end(){
 let mut d=velodraft::model::Design::default();
 let t=d.tubes.get_mut("tt").unwrap();
 t.w=25.4;t.h=25.4;t.w2=31.8;t.h2=31.8;t.taper_start=405.;t.taper=0.;
 let s=velodraft::solve::solve(&d).unwrap();
 let a=velodraft::miter::pattern(&d,&s,"tt",false,720).unwrap();
 let b=velodraft::miter::pattern(&d,&s,"tt",true,720).unwrap();
 assert!(a.issue.is_none()&&b.issue.is_none());
 assert!((a.stock.run-405.).abs()<1e-9);
 assert_eq!(a.cone,0.);
 assert!(b.cone<0.&&b.stock.split());
 let length=s.tubes["tt"].length;
 assert!((length-405.-b.stock.run).abs()<1e-8);
 assert!((b.cone+3.2/b.stock.run).abs()<1e-9);
 for split in [false,true]{
    let opts=velodraft::guide::Options{split,..Default::default()};
    assert_eq!(velodraft::guide::mesh(&b,&opts,0).is_ok(),split)
 }
}
