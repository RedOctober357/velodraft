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


#[test]
fn bend_schedules_include_braces(){
 let mut d=Design::default();d.g.brace=true;
 let out=solve(&d).unwrap();
 let runs=velodraft::shop::schedules(&d,&out,&json!({}));
 assert_eq!(runs["brace"]["id"],"brace");
 assert!(runs["brace"]["total"].as_f64().unwrap()>0.);
}


#[test]
fn solving_the_tail_keeps_die_angles_and_the_design_unchanged(){
 let mut d=Design::default();
 let bend=&mut d.tubes.get_mut("cs").unwrap().bends[1];
 bend.straight=375.;bend.roll=-26.;
 assert!(!solve(&d).unwrap().tubes["cs"].form_ok);
 let proposal=form::fit_tail(&d,"cs",35.).unwrap();
 assert_eq!(d.tubes["cs"].bends[1].straight,375.);
 assert_eq!(d.tubes["cs"].bends[1].radius,proposal.bends[1].radius);
 assert_eq!(d.tubes["cs"].bends[1].angle,proposal.bends[1].angle);
 assert_eq!(d.tubes["cs"].bends[1].roll,proposal.bends[1].roll);
 d.tubes.insert("cs".into(),proposal);
 let solution=solve(&d).unwrap();
 for id in ["cs","csL"]{
  let t=&solution.tubes[id];let b=t.bends.last().unwrap();
  assert!(t.form_ok);
  assert!((t.length-b.run-b.arc-35.).abs()<1e-6);
 }
}



#[test]
fn travel_sweep_is_a_rigid_pitch_about_the_back_axle(){
 let doc=project::new_bike(&json!({"bike":"trail"})).unwrap();
 let d:Design=serde_json::from_value(doc["design"].clone()).unwrap();
 let s=solve(&d).unwrap();
 let curve=velodraft::mtb::travel_curve(&d,&s,&json!({})).unwrap();
 for key in ["reach","stack","headAngle","seatAngle","bbHeight","trail","frontCenter","wheelbase","frontGap"]{
    assert!((curve["sagged"][key].as_f64().unwrap()-s.m[key]).abs()<1e-8,"{key}");
 }
 let swap=json!({"frontDia":804,"rearDia":716,"ac":590,"rake":45,"travel":155,"sag":36.5,"steps":31});
 let curve=velodraft::mtb::travel_curve(&d,&s,&swap).unwrap();
 let rows=curve["rows"].as_array().unwrap();
 assert_eq!(rows.len(),32);
 for row in rows {
    let a:velodraft::math::V=serde_json::from_value(row["axle"].clone()).unwrap();
    let difference=a-s.p["rear"];
    let phi=row["pitch"].as_f64().unwrap().to_radians();
    assert!((difference.x*phi.sin()+difference.y*phi.cos()-44.).abs()<1e-9);
    let height=(590_f64.powi(2)-45_f64.powi(2)).sqrt()-row["compression"].as_f64().unwrap();
    assert!((a.distance(s.p["crown"])-height.hypot(45.)).abs()<1e-9);
 }
 assert!(velodraft::mtb::travel_curve(&d,&s,&json!({"ac":50,"rake":60})).is_err());
 assert!(velodraft::mtb::travel_curve(&d,&s,&json!({"sag":500})).is_err());
}


#[test]
fn wheel_dish_is_relative_to_the_drilled_rim_bed(){
 let mut d=Design::default();
 d.g.rear_cross=3.;d.g.rear_cross_nd=2.;
 d.g.rear_rim_offset=-4.;d.g.rear_spoke_adjust=-1.2;
 let s=solve(&d).unwrap();
 let g=&d.g;
 for (k,p,c,d) in [("DS",g.rear_pd,3.,g.rear_fd),("ND",g.rear_pn,2.,-g.rear_fn)]{
    let angle=4.*std::f64::consts::PI*c/g.rear_spokes;
    let x=g.rear_erd/2.-p/2.*angle.cos();
    let y=p/2.*angle.sin();
    let z=d-g.rear_rim_offset;
    assert!((x.hypot(y).hypot(z)-1.2-s.m[&format!("rearAdjustedSpoke{k}")]).abs()<1e-9);
 }
}


#[test]
fn tapered_guides_follow_a_true_cone_and_split_on_the_large_end(){
 let mut d=Design::default();
 let t=d.tubes.get_mut("tt").unwrap();
 t.h=25.4;t.w=25.4;t.h2=28.6;t.w2=28.6;t.bends.clear();t.taper_start=0.;t.taper=0.;
 let s=solve(&d).unwrap();
 for b in [false,true]{
   let p=miter::pattern(&d,&s,"tt",b,720).unwrap();
   assert!(p.issue.is_none()&&!p.approximation&&p.cone.abs()>0.);
   let opt=guide::Options{clearance:0.18,..Default::default()};
   assert_eq!(guide::mesh(&p,&opt,0).is_err(),b);
   let opt=guide::Options{split:true,..opt};
   let mut matches=[false;720];
   for part in [0,1]{
     let shape=guide::mesh(&p,&opt,part).unwrap();
     for v in shape.iter().flatten(){
       let d=p.hi+opt.body-v.z;
       let expected=p.height/2.+p.cone*d+opt.clearance;
       assert!(v.x.hypot(v.y)>=expected-1e-7);
       if (v.x.hypot(v.y)-expected).abs()>1e-7{continue}
       let a=(if b{-v.x}else{v.x}).atan2(v.y).to_degrees().rem_euclid(360.);
       let i=(a*2.).round() as usize%720;
       if (p.points[i][1]-d).abs()<1e-7{matches[i]=true;}
     }
   }
   assert!(matches.iter().all(|x|*x));
 }
}



#[test]
fn compound_stay_clock_follows_the_material_in_both_feed_directions(){
    let mut d=Design::default();
    let t=d.tubes.get_mut("cs").unwrap();
    t.bends[0].roll=37.;t.bends[0].angle=8.;
    t.bends[1].roll=222.;t.bends[1].angle=13.;
    let z=solve(&d).unwrap();
    let close=|a:f64,b:f64|assert!(((a-b+180.).rem_euclid(360.)-180.).abs()<1e-7,"{a} vs {b}");
    for id in ["cs","csL"]{
        let n=|val:&serde_json::Value|val.as_f64().unwrap();
        let mut far=None;
        for reverse in [false,true]{
            for die in [0.,90.,180.,200.75,270.]{
                let m=&z.tubes[id];
                let out=velodraft::shop::schedule(m,&d.tubes["cs"],&json!({"reverse":reverse,"dieClock":die})).unwrap();
                assert_eq!(out["reverse"],reverse);
                let mut clock=0.;
                for row in out["rows"].as_array().unwrap(){
                    clock+=n(&row["stockTurn"]);
                    close(clock,n(&row["stripeClock"]));
                    close(clock+n(&row["blankClock"]),die);
                }
                let roll=n(&out["farEndRoll"]);
                assert!(roll.abs()>0.1);
                if let Some(expected)=far{close(roll,expected);}
                far=Some(roll);
                // Project the as-installed far reference into the die frame.
                let last=out["rows"].as_array().unwrap().last().unwrap();
                let b=&m.bends[last["index"].as_u64().unwrap() as usize];
                let axis=if reverse{-m.start_dir()}else{m.end_dir()};
                let upper=axis.perp().norm()*if reverse{-1.}else{1.};
                let normal=(b.center-if reverse{b.start}else{b.end}).norm();
                close(clock-roll,die-form::phase(axis,upper,normal));
            }
        }
    }
}

#[test]
fn no_lead_bend_uses_exact_end_tangent(){
    let mut d=Design::default();
    d.tubes.get_mut("cs").unwrap().bends[0].straight=0.;
    let out=solve(&d).unwrap();
    let m=&out.tubes["cs"];let b=&m.bends[0];
    assert!(m.start_dir().distance((b.corner-b.start).norm())<1e-10);
    assert!(m.start_dir().dot(b.center-b.start).abs()<1e-8);
}
