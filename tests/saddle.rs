use serde_json::{Value,json};
use velodraft::{interchange,math::*,model::Design,project,solve::solve,saddle,mtb};
fn eq(a:f64,b:f64){assert!((a-b).abs()<1e-6,"{a} vs {b}");}
fn measured()->Design{
    let mut d=Design::default();let g=&mut d.g;
    g.saddle_rails=true;g.saddle_rail_x=-9.;g.saddle_depth=51.;g.post_setback=21.;
    g.saddle_rail_angle=7.;g.saddle_tilt=2.5;g.saddle_shift=4.;g.saddle_ref_x=-3.;g.saddle_ref_y=1.5;
    d
}
#[test]
fn clamp_reference_and_rail_offsets_are_physical(){
    for a in [62.,74.,87.]{
        for setback in [-5.,0.,25.]{
            let mut d=measured();d.g.seat_angle=a;d.g.post_setback=setback;d.g.seat_offset=18.;
            let s=solve(&d).unwrap();
            let norm=forward(a);
            let u=up(a);
            let clamp=s.p["clamp"];
            let fit=s.p["saddle"];
            let base=s.p["saddleBase"];
            eq((clamp-s.p["seatOrigin"]).dot(norm),-setback);
            eq((clamp-s.p["post"]).dot(u),0.);
            let ref0=unit(2.5)* -3.+unit(92.5)*1.5;
            let delta=unit(2.5)* -9.+unit(92.5)*51.+unit(9.5)*4.;
            eq((fit-base).distance(ref0),0.);
            eq((base-clamp).distance(delta),0.);
            eq(fit.len(),d.g.saddle_height);
            eq((s.p["post"]-s.p["stTop"]).dot(u),s.m["postShown"]);
        }
    }
}
#[test]
fn switch_position_modes_and_rear_datums_without_drift(){
    for mode in ["length","gap","horizontal","axle"]{
        let mut d=measured();
        d.g.rear_mode=mode.into();
        d.g.seat_offset=14.;
        let a=solve(&d).unwrap();
        d.g.saddle_mode="xy".into();
        d.g.saddle_x=a.m["saddleX"];d.g.saddle_y=a.m["saddleY"];
        d.g.seat_angle=69.;
        let b=solve(&d).unwrap();
        for k in ["seatAngle","saddleHeight","saddleX","saddleY","postShown","reach","seatOffset","wheelbase"]{eq(a.m[k],b.m[k])}
    }
}
#[test]
fn a_new_post_can_match_the_old_fit_reference(){
    for rails in [true,false]{
        let mut d=measured();d.g.saddle_rails=rails;
        let doc=project::new_doc("Exercise",&d);
        let s=solve(&d).unwrap();
        let trial=saddle::trial(&d,&json!({"holdContact":true,"postSetback":0.,"minimum":-80.,"maximum":80.})).unwrap();
        assert_eq!(trial["withinLimits"],true);
        let changed=project::update(&doc,&trial["patch"]).unwrap();
        let solved=project::solve_doc(&changed).unwrap();
        eq(solved.p["saddle"].distance(s.p["saddle"]),0.);
        eq(solved.m["postInsertion"]-s.m["postInsertion"],trial["change"]["postInsertion"].as_f64().unwrap());
        let again:Design=serde_json::from_value(changed["design"].clone()).unwrap();
        assert!(again.g.saddle_limits);
        let over=saddle::trial(&again,&json!({"saddleShift":81.})).unwrap();
        assert_eq!(over["withinLimits"],false);
        assert_eq!(over["limits"]["remaining"],-1.);
        assert!(over["issues"].as_array().unwrap().iter().any(|q|q["text"].as_str().unwrap().contains("marked range")));
    }
}
#[test]
fn dropper_import_uses_the_stored_dimensions(){
    let xml=r#"<properties><entry key="DROPPER">true</entry><entry key="Seatpost diameter">31.6</entry>
        <entry key="Seatpost LENGTH">500</entry><entry key="Seatpost LEN2">290</entry>
        <entry key="Seatpost TRAVEL">180</entry><entry key="Seatpost type">Example 200mm</entry>
        <entry key="Saddle P">-4</entry><entry key="Saddle thickness">41</entry>
        <entry key="Saddle ANGLE_SYMB">9</entry><entry key="SEATRAILSHIFT">6</entry></properties>"#;
    let f=interchange::read(xml,Some(Design::default())).unwrap();
    let g=f.design.g;
    assert!(g.saddle_rails);eq(g.saddle_shift,6.);eq(g.saddle_rail_angle,9.);
    assert_eq!(g.post_type,"dropper");eq(g.post_stack,30.);eq(g.post_travel,180.);
    assert!(f.warnings.iter().any(|t|t.contains("Saved label")));
}
#[test]
fn v3_setback_preview_matches_the_applied_preset(){
    let d=measured();
    let s=solve(&d).unwrap();
    let report=mtb::compare_posts(&d,&s,31.6).unwrap();
    let doc=project::new_doc("Post trials",&d);
    for row in report["rows"].as_array().unwrap(){
        let next=project::update(&doc,&json!({"choices":{"post":row["id"]},"g":{"postShim":row["shim"]}})).unwrap();
        let t=project::solve_doc(&next).unwrap();
        for (k,target) in [("postInsertion","insertion"),("dropperExtension","collar"),("postMargin","reserve")]{
            eq(t.m[k],row[target].as_f64().unwrap());
        }
        eq(t.m["saddleX"]-s.m["saddleX"],report["saddleDeltaX"].as_f64().unwrap());
        eq(t.m["saddleY"]-s.m["saddleY"],report["saddleDeltaY"].as_f64().unwrap());
    }
    assert_ne!(report["saddleDeltaX"],Value::Null);
}