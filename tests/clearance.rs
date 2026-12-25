use serde_json::json;
use velodraft::{model::Design,project::{new_bike,solve_doc,update},solve::solve};

#[test]
fn imported_ring_planes_use_the_center_and_preserve_reference(){
    let xml=r#"<properties><entry key="CRANK_SPIDER">0</entry>
      <entry key="Crank Q factor">176</entry><entry key="Crank thickness">14</entry>
      <entry key="CHNG_CRNK_CLEAR">21</entry><entry key="CHNG_THICK">3</entry>
      <entry key="Number of chainrings">0</entry><entry key="Teeth on chainring 0">32</entry>
      <entry key="Teeth on chainring 1">39</entry><entry key="CHNG_SPACING">8</entry></properties>"#;
    let import=|bytes:&str|velodraft::interchange::read(bytes,Some(Design::default())).unwrap().design;
    let d=import(xml);let s=solve(&d).unwrap();
    assert_eq!(d.g.chain_line,53.);
    let outer=s.gaps.iter().find(|q|q.kind=="ring").unwrap();
    assert_eq!(outer.face,51.5);assert!(!outer.measured);
    assert!((outer.high-67.98458745735238).abs()<1e-8);
    let belt=import(&xml.replace("</properties>",r#"<entry key="BELTorCHAIN">0</entry><entry key="Number of cogs">0</entry><entry key="BELT_PITCH">11</entry><entry key="BELT_WIDTH">11</entry></properties>"#));
    assert_eq!(belt.g.drive,"belt");assert_eq!(belt.g.chain_pitch,11.);
    assert_eq!(belt.g.drive_width,11.);
    let high=solve(&belt).unwrap().gaps.into_iter().find(|c|c.kind=="ring").unwrap().high;
    assert!((high-11./(2.*(std::f64::consts::PI/32.).sin())+1.).abs()<1e-8);
    let two=xml.replace(r#"rings">0"#,r#"rings">1"#).replace(">32<",">53<");
    let two=import(&two);
    let s=solve(&two).unwrap();
    assert!(two.g.chainline_mid);
    assert_eq!(two.g.chain_line,49.);
    assert_eq!(s.m["outerRingLine"],53.);
    let r=s.gaps.iter().filter(|q|q.kind=="ring").collect::<Vec<_>>();
    assert_eq!(r[1].face,43.5);
    assert!((r[0].high-12.7/(2.*(std::f64::consts::PI/53.).sin())-3.28).abs()<1e-8);
    let mut doc=velodraft::project::new_doc("test",&d);
    doc["hardware"]=json!({"sourcePost":"","count":80,"legacycad":24.5});
    doc["design"]["g"].as_object_mut().unwrap().remove("legacyRingProfile");
    doc["design"]["g"]["chainLine"]=json!(51.5);
    let old=velodraft::project::normalize(doc).unwrap();
    assert_eq!(old["design"]["g"]["chainLine"],51.5);
    assert_eq!(old["hardware"]["importVersion"],24.5);
    assert!(old["hardware"].get("legacycad").is_none());
    assert_eq!(old["sourceWarnings"].as_array().unwrap().len(),1);
    let saved=velodraft::project::normalize(old).unwrap();
    assert_eq!(saved["sourceWarnings"].as_array().unwrap().len(),1);
    let measured=update(&saved,&json!({"g":{"legacyRingProfile":true,"ringDia":145.}})).unwrap();
    let changed=update(&measured,&json!({"choices":{"crank":"mtb8"}})).unwrap();
    assert_eq!(changed["design"]["g"]["legacyRingProfile"],false);
    assert_eq!(changed["design"]["g"]["ringDia"],0.);
}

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
    assert!(!s.issues.iter().any(|i|i.area=="cs"&&matches!(i.target.as_deref(),Some("clearance"|"ringGap"|"armGap"))));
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

