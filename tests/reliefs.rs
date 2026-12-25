use serde_json::json;
use velodraft::{model::Design,project::{new_doc,update,solve_doc},relief::Relief,solve::solve};

fn spec()->Relief{Relief{offset:140.,..Default::default()}}
#[test]
fn reversing_the_edge_and_changing_diameter_to_width_preserve_the_mark(){
    let mut d=Design::default();
    for id in ["cs","csL","ss","ssL"]{
        for outside in [false,true]{
            let a=Relief{tube:id.into(),outside,..spec()};
            d.reliefs=vec![a.clone()];
            let s=solve(&d).unwrap();
            let q=&s.reliefs[0];let mark=q.mark.as_ref().unwrap();
            assert!(q.holds.is_empty());
            assert_eq!(mark.normal.y>0.,outside!=id.ends_with('L'));
            let span=mark.last.unwrap()-mark.first.unwrap();
            assert!((span-q.width).abs()<0.01);
            assert!((q.width-32.49615361854).abs()<1e-9);
            d.reliefs=vec![Relief{from_b:true,offset:mark.edge_b,width_mode:true,size:q.width,..a}];
            let r=solve(&d).unwrap();
            let b=r.reliefs[0].mark.as_ref().unwrap();
            assert!(mark.center.distance(b.center)<1e-8&&mark.pin.distance(b.pin)<1e-8);
            assert!((mark.run+mark.back-r.m[&format!("{id}Run")]).abs()<1e-9);
            assert!((b.station-mark.station).abs()<1e-8);
            assert_eq!(s.m,r.m);
        }
    }
}
#[test]
fn only_the_affected_outlines_are_held(){
    let mut d=Design::default();
    d.reliefs=vec![spec(),Relief{offset:145.,..spec()},Relief{offset:250.,..spec()},
        Relief{tube:"csL".into(),..spec()},Relief{enabled:false,offset:250.,..spec()}];
    let s=solve(&d).unwrap();
    for (i,r) in s.reliefs.iter().enumerate(){assert_eq!(!r.holds.is_empty(),i<2);}
    assert_eq!(s.issues.iter().filter(|q|q.text.starts_with("Relief ")).count(),4);
    d.reliefs=vec![Relief{depth:10.,..spec()},Relief{depth:9.,outside:true,..spec()}];
    assert!(solve(&d).unwrap().reliefs.iter().all(|a|a.holds.iter().any(|t|t.contains("opposing"))));
    d.reliefs=vec![Relief{offset:0.,..spec()},Relief{offset:800.,..spec()},Relief{size:6.,..spec()},
        Relief{depth:18.,..spec()},Relief{width_mode:true,size:3.,..spec()}];
    assert!(solve(&d).unwrap().reliefs.iter().all(|a|!a.holds.is_empty()));
    d.reliefs=vec![Relief{tube:"tt".into(),..spec()}];assert!(solve(&d).is_err());
    d.reliefs=vec![spec();33];assert!(solve(&d).is_err());
}
#[test]
fn legacy_flip_uses_the_other_end_and_only_enabled_rows_flag(){
    let xml=r#"<properties><entry key="FCD textfield">725</entry><entry key="Head angle">65</entry>
     <entry key="carve CSAUX0 X">150</entry><entry key="carve CSAUX0 D">70</entry>
     <entry key="carve CSAUX0 Y">4</entry><entry key="carve CSAUX0 flip">false</entry>
     <entry key="carve nCSAUX1 X">70</entry><entry key="carve nCSAUX1 D">34</entry>
     <entry key="carve nCSAUX1 Y">4</entry><entry key="carve nCSAUX1 flip">true</entry>
     <entry key="carve nCSAUX1 WorD">1</entry><entry key="carve nCSAUX1 show">false</entry></properties>"#;
    let d=velodraft::interchange::read(xml,None).unwrap().design;
    assert_eq!(d.reliefs.len(),2);
    let a=&d.reliefs[0];let b=&d.reliefs[1];
    assert!(a.enabled&&!a.outside&&!a.from_b&&!a.width_mode&&a.offset==150.);
    assert!(b.outside&&b.from_b&&b.width_mode&&!b.enabled&&b.offset==70.&&b.tube=="csL");
    let doc=new_doc("test",&Design::default());
    let next=update(&doc,&json!({"reliefs":d.reliefs})).unwrap();
    let s=solve_doc(&next).unwrap();
    assert_eq!(s.reliefs.len(),2);assert_eq!(s.reliefs[1].diameter,76.25);
    assert!(update(&doc,&json!({"reliefs":[{"size":-2.}]})).is_err());
    assert!(update(&doc,&json!({"reliefs":[{"width":75.}]})).is_err());
    let clear=update(&next,&json!({"reliefs":[]})).unwrap();
    assert!(solve_doc(&clear).unwrap().reliefs.is_empty());
}
