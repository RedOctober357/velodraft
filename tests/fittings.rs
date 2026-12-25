use velodraft::{interchange,model::Design,solve::solve,shop,math::*,routes::Fitting,project,mounts::Mount};
use serde_json::json;
fn eq(x:f64,y:f64){assert!((x-y).abs()<1e-6,"{x} != {y}")}
fn sample()->Design{
    let doc=project::new_bike(&json!({"bike":"trail"})).unwrap();
    serde_json::from_value(doc["design"].clone()).unwrap()
}
#[test]
fn clocks_are_read_toward_the_other_end(){
    let mut d=sample();
    for tube in ["dt","tt","st"]{
        for clock in [0.,45.,90.,180.,270.,359.]{
            d.routes=vec![Fitting{tube:tube.into(),clock,..Default::default()}];
            let s=solve(&d).unwrap();let p=&s.routes[0];let m=p.mark.as_ref().unwrap();
            eq(m.b,90.);eq(m.clock_a,clock);eq(m.clock_b,(360.-clock)%360.);
            eq(m.a+m.b,p.length);eq(m.axis.dot(m.ray),0.);eq(m.axis.dot(m.normal),0.);
            eq(m.ray.dot(Z),sin(clock));
            eq(m.ray.dot(m.axis.perp()),cos(clock));
            eq(m.tip_a.unwrap()+m.tip_b.unwrap(),s.tubes[tube].blank);
        }
    }
}
#[test]
fn side_datum_and_two_transport_directions_agree(){
    let mut d=sample();
    d.tubes.get_mut("cs").unwrap().bends[1].roll=37.;
    for tube in ["cs","csL"]{
        d.routes=vec![Fitting{tube:tube.into(),clock:89.,offset:34.,..Default::default()}];
        let s=solve(&d).unwrap();let p=&s.routes[0];let m=p.mark.as_ref().unwrap();
        let forward=shop::schedule(&s.tubes[tube],&d.tubes["cs"],&json!({})).unwrap();
        let far=forward["farEndRoll"].as_f64().unwrap();
        eq((m.blank_a-m.clock_a+far+180.).rem_euclid(360.),180.);
        eq(m.blank_b,m.clock_b);
        assert_ne!(p.length,p.projected);
        d.routes[0].side=true;d.routes[0].from_b=false;d.routes[0].offset=m.side_a;
        let s2=solve(&d).unwrap();
        let b=s2.routes[0].mark.as_ref().unwrap();
        eq(b.skin.distance(m.skin),0.);eq(b.a,m.a);eq(b.side_a+b.side_b,p.projected);
        d.routes[0].side=false;d.routes[0].offset=s.tubes[tube].bends[0].run+3.;
        let v=solve(&d).unwrap();
        assert!(v.routes[0].holds.iter().any(|x|x.contains("bend")));
        eq(v.routes[0].band,0.);
    }
}
#[test]
fn stop_changes_fit_and_checked_flush_removes_it(){
    let mut d=sample();
    let clear=solve(&d).unwrap().m["postAvailable"];
    d.routes=vec![Fitting{tube:"st".into(),kind:"port".into(),length:26.,offset:150.,..Default::default()}];
    let s=solve(&d).unwrap();
    eq(s.m["fittingStop"],137.);eq(s.m["postAvailable"],137.);
    assert!(s.routes[0].holds.iter().any(|x|x.contains("post")));
    d.routes[0].flush=true;
    eq(solve(&d).unwrap().m["postAvailable"],clear);
    d.routes[0].flush=false;d.routes[0].enabled=false;
    eq(solve(&d).unwrap().m["postAvailable"],clear);
}
#[test]
fn overlap_or_unsupported_surface_holds_band(){
    let mut d=sample();
    d.routes=vec![Fitting{offset:215.,from_b:false,clock:0.,..Default::default()};2];
    let s=solve(&d).unwrap();assert!(s.routes.iter().all(|r|r.band==0.&&!r.holds.is_empty()));
    d.routes[0].enabled=false;
    assert!(solve(&d).unwrap().routes[1].band>0.);
    d.mounts=vec![Mount{offset:215.,..Default::default()}];
    let result=solve(&d).unwrap();
    assert!(result.routes[1].holds.iter().any(|x|x.contains("boss")));
    assert!(result.mounts[0].holds.iter().any(|x|x.contains("fitting 2")));
    let ranges=velodraft::mounts::positions(&d,&result,0,0.).unwrap();
    assert!(ranges["ranges"].as_array().unwrap().iter().all(|r|r[0].as_u64().unwrap()>215||r[1].as_u64().unwrap()<215));
    d.mounts.clear();
    d.tubes.get_mut("dt").unwrap().w-=3.;
    let s=solve(&d).unwrap();assert_eq!(s.routes[1].band,0.);assert!(!s.routes[1].wrap_issue.is_empty());
    d.routes[1].offset=3000.;assert!(solve(&d).unwrap().routes[1].mark.is_none());
    d.routes[1].clock=390.;assert!(solve(&d).is_err());
}
#[test]
fn hidden_groups_remain_disabled_and_port_dimensions_are_separate(){
    let xml=r#"<properties><entry key="FCD textfield">450</entry><entry key="Head angle">65</entry>
      <entry key="Display CABLE_GUIDES">false</entry><entry key="CblGuide nCSSIDE0 show">true</entry>
      <entry key="CblGuide nCSSIDE0 X">85</entry><entry key="CblGuide nCSSIDE0 THETA">270</entry>
      <entry key="CblGuide nCSSIDE0 SWCH">true</entry><entry key="CblGuide nCSSIDE0 STYLE">1</entry>
      <entry key="CblGuide nCSSIDE0 D2">8</entry><entry key="CblGuide nCSSIDE0 L2">24</entry></properties>"#;
    let a=interchange::read(xml,None).unwrap();let r=&a.design.routes[0];
    assert_eq!(r.tube,"csL");assert!(r.from_b&&r.side&&!r.enabled);assert_eq!(r.kind,"port");
    eq(r.clock,180.);eq(r.width,8.);eq(r.length,24.);
}
