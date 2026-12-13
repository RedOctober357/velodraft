use serde_json::json;
use velodraft::{form,guide,miter,model::Design,project,solve::solve};

#[test]
fn bend_entry_is_reversible_in_three_dimensions(){
 let mut d=Design::default();
 let t=d.tubes.get_mut("cs").unwrap();
 t.bends[0].roll=31.25;t.bends[1].roll=-7.;t.bends[1].die="Measured".into();
 let before=solve(&d).unwrap();
 for id in ["cs","csL"]{
    let mut temp=d.clone();
    temp.tubes.insert("cs".into(),form::convert(&d,id,false).unwrap());
    let copy=form::convert(&temp,id,true).unwrap();
    assert_eq!(copy.bends[1].die,"Measured");
    temp.tubes.insert("cs".into(),copy);
    let finished=solve(&temp).unwrap();
    for side in ["cs","csL"]{
        for (a,b) in before.tubes[side].bends.iter().zip(&finished.tubes[side].bends){
            assert!(a.start.distance(b.start)<1e-7&&a.end.distance(b.end)<1e-7);
        }
    }
 }
}

#[test]
fn enabling_asymmetry_copies_both_dropout_coordinates_and_profiles(){
 let mut d=Design::default();
 d.g.cs_inset=12.;d.g.ss_end_y=26.;d.g.ss_end_x=7.;
 let doc=project::new_doc("asymmetric",&d);
 let out=project::update(&doc,&json!({"g":{"asymmetric":true,"leftCsX":31.}})).unwrap();
 let g=&out["design"]["g"];
 assert_eq!(g["leftCsInset"],12.);assert_eq!(g["leftSsY"],26.);
 assert_eq!(g["leftCsX"],31.);assert_eq!(g["leftSsX"],7.);
 assert_eq!(out["design"]["tubes"]["csL"],out["design"]["tubes"]["cs"]);
}

#[test]
fn cutter_clock_is_physical_on_both_ends_of_an_oval(){
 let mut d=Design::default();
 let t=d.tubes.get_mut("tt").unwrap();
 t.h=26.;t.w=22.;t.h2=26.;t.w2=22.;
 let s=solve(&d).unwrap();
 for b in [false,true]{
  let p=miter::pattern(&d,&s,"tt",b,720).unwrap();
  assert!(p.issue.is_none());
  let i=p.points.iter().position(|x|(x[1]-p.lo).abs()<1e-9).unwrap();
  let r=(i as f64*0.5).to_radians();
  let expected=(11.*r.sin()).atan2(13.*r.cos()).to_degrees().rem_euclid(360.);
  assert!((expected-p.longest).abs()<1e-6);
  let setup=&p.setups[0];
  assert!(((setup.drive-setup.stripe).rem_euclid(360.)-(if b{270.}else{90.})).abs()<1e-6);
  assert!(setup.angle>=0.&&setup.tilt>=0.);
  assert!((setup.angle+setup.tilt-90.).abs()<1e-8);
  assert_eq!(setup.rise,setup.direction.dot(setup.axis)>=0.);
 }
}

#[test]
fn guide_edge_matches_paper_for_every_angle(){
 let d=Design::default();let s=solve(&d).unwrap();
 for id in ["dt","tt"]{
  for b in [false,true]{
   let p=miter::pattern(&d,&s,id,b,720).unwrap();
   let opt=guide::Options{clearance:0.,..Default::default()};
   let faces=guide::mesh(&p,&opt,0).unwrap();
   let mut rim=[f64::NEG_INFINITY;720];
   for v in faces.iter().flatten(){
    let i=((if b{-v.x}else{v.x})/p.breadth).atan2(v.y/p.height).to_degrees().rem_euclid(360.);
    let j=(2.*i).round() as usize%720;
    let rho=(v.x*2./p.breadth).hypot(v.y*2./p.height);
    if (rho-1.).abs()<1e-7{rim[j]=rim[j].max(v.z);}
   }
   for (i,z) in rim.iter().enumerate(){
     assert!((opt.body+p.hi-z-p.points[i][1]).abs()<1e-7,"{id} {b} {i}");
   }
  }
 }
}

#[test]
fn no_silent_sleeve_across_a_taper(){
 let mut d=Design::default();let z=solve(&d).unwrap().tubes["tt"].length;
 let t=d.tubes.get_mut("tt").unwrap();
 t.h=24.;t.w=24.;t.h2=32.;t.w2=32.;t.taper=z-75.;
 let s=solve(&d).unwrap();
 let p=miter::pattern(&d,&s,"tt",true,720).unwrap();
 assert!(guide::mesh(&p,&guide::Options::default(),0).is_ok());
 assert!(guide::mesh(&p,&guide::Options{body:105.,..Default::default()},0).is_err());
}

