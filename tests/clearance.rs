use serde_json::json;
use velodraft::{model::Design,project::{new_bike,solve_doc,update},solve::solve};

#[test]
fn held_bends_exclude_preview_chords_from_readings_and_reports(){
    let mut doc=new_bike(&json!({"bike":"trail"})).unwrap();
    doc["design"]["tubes"]["cs"]["bends"][0]["straight"]=json!(610.);
    let d:Design=serde_json::from_value(doc["design"].clone()).unwrap();
    let s=solve_doc(&doc).unwrap();
    assert!(!s.tubes["cs"].form_ok);
    assert!(s.gaps.iter().filter(|c|c.id.starts_with("cs")).all(|c|!c.valid));
    for id in ["ringGap","crankGap","csGap","csLGap","chainstayGap"]{assert_eq!(s.m[id],999.);}
    assert!(s.issues.iter().any(|i|i.area=="cs"&&i.target.as_deref()==Some("bend")));
    assert!(!s.issues.iter().any(|i|i.area=="cs"&&i.target.as_deref()==Some("clearance")));
    let q=velodraft::collection::card(&doc).unwrap();
    let a=&q["review"];
    assert_eq!(a["heldStays"].as_array().unwrap().len(),2);
    assert!(a["ring"].is_null()&&a["arm"].is_null());
    assert!(a["tire"]["tube"].as_str().unwrap().starts_with("ss"));
    let trial=velodraft::clearance::limits(&d,&s,&json!({})).unwrap();
    assert!(trial["gap"].is_null()&&trial["gaps"]["cs"].is_null());
    for k in ["rings","tires"]{assert_eq!(trial[k],json!([]));}
}

#[test]
fn closest_points_lie_on_the_same_local_section_and_feature(){
    let d=Design::default();
    let s=solve(&d).unwrap();
    assert_eq!(s.gaps.len(),7);
    for c in &s.gaps{
        assert!(c.valid&&c.gap>0.);
        assert!((c.target.distance(c.surface)-c.gap).abs()<1e-7);
        let delta=c.surface-c.center;
        let u=c.tangent.perp().norm();
        let w=c.tangent.cross(u);
        assert!(c.tangent.dot(delta).abs()<1e-7);
        assert!(((2.*delta.dot(u)/c.h).hypot(2.*delta.dot(w)/c.w)-1.).abs()<1e-7);
        if c.kind=="tire"{
            let r=c.target.side().distance(c.axis);
            assert!(((r-(c.high+c.low)/2.).hypot(c.target.z)-d.g.rear_tire/2.).abs()<1e-6);
        }
    }
    assert!((s.m["csGap"]-s.m["csLGap"]).abs()<1e-7);
    assert!((s.m["csArmGap"]-s.m["csLArmGap"]).abs()<1e-7);
}
#[test]
fn midpoint_and_outer_references_describe_the_same_physical_double(){
    let doc=new_bike(&json!({"bike":"road"})).unwrap();
    let before=solve_doc(&doc).unwrap();
    assert!((before.m["outerRingLine"]-48.75).abs()<1e-9);
    let after=update(&doc,&json!({"g":{"chainLine":48.75,"chainlineMid":false}})).unwrap();
    let after=solve_doc(&after).unwrap();
    assert!((before.m["ringGap"]-after.m["ringGap"]).abs()<1e-8);
    let rings:Vec<_>=before.gaps.iter().filter(|a|a.kind=="ring").collect();
    assert_eq!(rings.len(),2);
    assert!((rings[0].face-rings[1].face-7.5).abs()<1e-8);
    assert!(rings[1].gap<rings[0].gap);
}
#[test]
fn custom_diameter_expires_on_tooth_change_and_interference_is_signed(){
    let doc=new_bike(&json!({"bike":"trail"})).unwrap();
    let doc=update(&doc,&json!({"g":{"ringDia":144.2,"chainLine":39.}})).unwrap();
    let s=solve_doc(&doc).unwrap();
    let c=s.gaps.iter().find(|a|a.kind=="ring").unwrap();
    assert!(c.measured&&c.high==72.1);
    assert!(c.gap<0.);
    assert!((c.target.distance(c.surface)+c.gap).abs()<1e-6);
    let doc=update(&doc,&json!({"g":{"ring":36}})).unwrap();
    assert_eq!(doc["design"]["g"]["ringDia"].as_f64(),Some(0.));
    let doc=update(&doc,&json!({"g":{"ring":34,"ringDia":147.8}})).unwrap();
    assert_eq!(doc["design"]["g"]["ringDia"].as_f64(),Some(147.8));
}



#[test]
fn trial_does_not_move_the_frame_and_round_tire_limit_is_conservative(){
    let d=Design::default();
    let s=solve(&d).unwrap();
    let trial=velodraft::clearance::limits(&d,&s,&json!({})).unwrap();
    assert!((trial["gaps"]["cs"].as_f64().unwrap()-s.m["csGap"]).abs()<1e-8);
    let limit=trial["maxWidth"].as_f64().unwrap();
    for (w,pass) in [(limit,true),(limit+0.2,false)]{
        let test=velodraft::clearance::limits(&d,&s,&json!({"width":w})).unwrap();
        assert_eq!(test["gap"].as_f64().unwrap()>=d.g.min_gap,pass);
    }
    let oversize=velodraft::clearance::limits(&d,&s,&json!({"diameter":1200})).unwrap();
    assert!(oversize["maxWidth"].is_null());
    assert!(oversize["gap"].as_f64().unwrap()<0.);
}

