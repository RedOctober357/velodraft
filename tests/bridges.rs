use velodraft::{model::Design,solve::solve,project::{new_bike,normalize,update},math::*,miter,bridges,guide};
use serde_json::json;
fn close(a:f64,b:f64){assert!((a-b).abs()<1e-6,"{a} vs {b}");}
fn both()->Design{
    let mut d:Design=serde_json::from_value(new_bike(&json!({"bike":"trail"})).unwrap()["design"].clone()).unwrap();
    d.g.enable_c_s_bridge=true;
    d.g.enable_s_s_bridge=true;
    d
}
#[test]
fn position_from_crown_drilled_face_and_formed_distance(){
    let mut d=both();
    let s=solve(&d).unwrap();
    close(s.m["bridgeCSClear"],d.g.cs_bridge_from_tyre);
    close(s.m["bridgeSSClear"],d.g.ss_bridge_from_tyre);
    close(s.m["bridgeSSAxle"],(d.g.rear_dia+d.tubes["sbr"].h)/2.+d.g.ss_bridge_from_tyre);
    let a=s.p["bridgeSSD"];let b=s.p["bridgeCSL"];
    d.g.bridge_s_s_mode="hole".into();
    d.g.bridge_s_s=s.m["bridgeSSHole"];
    d.g.bridge_c_s_mode="run".into();
    d.g.bridge_c_s=s.m["bridgeCSLeftRun"];
    let v=solve(&d).unwrap();
    close(v.p["bridgeSSD"].distance(a),0.);
    close(v.p["bridgeCSL"].distance(b),0.);
    close((v.p["bridgeSSFace"]-v.p["rear"]).side().len(),d.g.bridge_s_s);
    d.g.bridge_c_s_mode="axle".into();
    d.g.bridge_c_s=s.m["bridgeCSAxle"];
    let w=solve(&d).unwrap();
    close(w.p["bridgeCSL"].distance(b),0.);
}
#[test]
fn transverse_clock_matches_top_and_front_for_both_ends(){
    let d=both();
    let s=solve(&d).unwrap();
    for part in ["cbr","sbr"]{
        let tube=&s.tubes[part];
        assert!(tube.a.z>0.&&tube.b.z<0.);
        assert!(tube.form_ok&&tube.pattern_ok);
        assert!(tube.mass>0.&&tube.length>tube.blank&&tube.blank>10.);
        let a=miter::pattern(&d,&s,part,false,720).unwrap();
        let b=miter::pattern(&d,&s,part,true,720).unwrap();
        close(a.width,std::f64::consts::PI*d.tubes[part].h);
        for (i,q) in a.points.iter().enumerate(){close(q[1],b.points[i][1]);}
        for p in [&a,&b]{
            let tool=&p.setups[0];let dir=tool.direction;
            let upright=(tool.axis-dir*dir.dot(tool.axis)).norm();
            let recover=|angle:f64|upright*cos(angle)+dir.cross(upright)*sin(angle);
            close(recover(tool.stripe).distance(xy(0.,1.)),0.);
            close(recover(tool.drive).distance(xy(1.,0.)),0.);
            assert!(p.issue.is_none());
            assert!(guide::files(p,&guide::Options::default()).is_ok());
        }
    }
}
#[test]
fn independent_non_drive_station_and_fixed_frame_trials(){
    let mut d=both();d.g.bridge_s_s_left=6.;
    let s=solve(&d).unwrap();
    let v=&s.tubes["sbr"];
    close(s.m["bridgeSSLeftRun"]-s.m["bridgeSSRun"],6.);
    close(s.p["bridgeSS"].z,0.);
    assert!(s.m["bridgeSSSkew"]>1.);
    assert!(bridges::tire_gap(v,s.p["rear"],d.g.rear_dia+8.,d.g.rear_tire)<s.m["bridgeSSClear"]-3.99);
    let mut too_far=d.clone();
    too_far.g.bridge_s_s_mode="axle".into();
    too_far.g.bridge_s_s=800.;
    let outside=solve(&too_far).unwrap();
    assert!(!outside.tubes["sbr"].form_ok);
    for p in miter::all(&too_far,&outside).iter().filter(|p|p.id=="sbr"){
        assert!(p.issue.is_some());
        assert!(guide::files(p,&guide::Options::default()).is_err());
    }
}
#[test]
fn older_v1_stations_retain_stock_size_and_developed_distance(){
    let mut raw=new_bike(&json!({"bike":"trail"})).unwrap();
    let tubes=raw["design"]["tubes"].as_object_mut().unwrap();
    tubes.remove("cbr");tubes.remove("sbr");
    raw["design"]["g"]["bridgeDia"]=json!(13.25);
    let doc=normalize(raw).unwrap();
    for part in ["cbr","sbr"]{
        for k in ["h","h2","w","w2"]{assert_eq!(doc["design"]["tubes"][part][k],13.25);}
    }
    assert_eq!(doc["design"]["g"]["bridgeCSMode"],"run");
    let invalid=json!({"tubes":{"cbr":{"h":18.}}});
    let before=doc.clone();
    assert!(update(&doc,&invalid).is_err());
    assert_eq!(before,doc);
}

