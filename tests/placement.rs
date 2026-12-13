use serde_json::json;
use velodraft::{stock::{placement,Placement},shop::schedule,model::{Design,Member,Profile},solve::solve};
fn near(a:f64,b:f64){assert!((a-b).abs()<1e-6,"{a} ≠ {b}");}
fn demo()->(Member,Profile){
 let d=Design::default();
 let s=solve(&d).unwrap();
 let mut m=s.tubes["tt"].clone();
 m.length=600.;m.trim_a=4.;m.trim_b=-4.;m.blank=600.;
 m.stock_plan.deep_a=16.;m.stock_plan.deep_b=11.;
 let mut t=d.tubes["tt"].clone();
 t.stock=705.;t.loss=5.;t.crop=0.;t.raw_butts=true;
 t.la=110.;t.lb=90.;t.ta=20.;t.tb=20.;t.wa=0.9;t.wb=0.9;t.wall=0.55;
 (m,t)
}
fn verify(p:&Placement,expected:f64,min:f64,max:f64){
 near(p.balance.unwrap(),expected);near(p.min_a,min);near(p.max_a,max);
 assert!(expected>=p.min_a-1e-7&&expected<=p.max_a+1e-7)
}
#[test]
fn feasible_interval_protects_both_allowances_and_deepest_cuts(){
 let (m,mut t)=demo();
 let p=placement(&m,&t,20.,30.,15.);
 assert_eq!(p.status,"move");verify(&p,61.5,40.,70.);
 near(p.required,655.);near(p.room,50.);
 near(p.ideal_a.unwrap(),36.5);near(p.ideal_b.unwrap(),36.5);
 t.crop=p.balance.unwrap();
 let p=placement(&m,&t,20.,30.,15.);
 near(p.rough_a,41.5);near(p.rough_b,8.5);assert_eq!(p.status,"ready");
 near(p.retained_a.unwrap(),36.5);near(p.retained_b.unwrap(),36.5);
 let clipped=placement(&m,&t,65.,30.,15.);
 verify(&clipped,65.,65.,70.);
 let issue=placement(&m,&t,20.,30.,37.);
 assert_eq!(issue.status,"reserve");assert!(issue.balance.is_none());
}
#[test]
fn straight_and_single_butt_profiles_choose_the_right_end(){
 let (m,mut t)=demo();
 t.la=0.;t.ta=0.;
 verify(&placement(&m,&t,12.,13.,2.),87.,27.,87.);
 t.la=110.;t.lb=0.;t.tb=0.;
 verify(&placement(&m,&t,12.,13.,2.),12.,12.,87.);
 t.la=0.;t.raw_butts=false;
 verify(&placement(&m,&t,12.,13.,2.),49.5,12.,87.);
 t.stock=630.;
 let tight=placement(&m,&t,12.,13.,0.);
 verify(&tight,12.,12.,12.);
 t.stock-=0.001;
 assert_eq!(placement(&m,&t,12.,13.,0.).status,"short");
}
#[test]
fn raw_stock_checks_reject_unlocated_or_overlapping_butts(){
 let (m,mut t)=demo();
 t.raw_butts=false;
 assert_eq!(placement(&m,&t,0.,0.,0.).status,"datum");
 t.raw_butts=true;t.la=480.;t.lb=240.;
 assert_eq!(placement(&m,&t,0.,0.,0.).status,"overlap");
 t.stock=0.;assert_eq!(placement(&m,&t,0.,0.,0.).status,"measure");
 t.stock=725.;t.la=140.;t.lb=140.;t.crop=50.;t.w2+=2.;
 assert_eq!(placement(&m,&t,0.,0.,0.).status,"taper");
 let mut bad=m.clone();bad.pattern_ok=false;
 assert!(schedule(&bad,&t,&json!({})).unwrap()["placement"].is_null());
 assert!(schedule(&m,&t,&json!({"reserve":-0.1})).is_err());
}
#[test]
fn placed_solution_agrees_with_production_evaluator_in_both_directions(){
 let mut d=Design::default();
 let first=solve(&d).unwrap();
 for id in ["tt","dt","cs","ss"]{
    let t=d.tubes.get_mut(id).unwrap();
    t.stock=first.tubes[id].blank+70.;t.loss=5.;t.crop=30.;t.raw_butts=true;
    t.la=110.;t.lb=115.;t.ta=10.;t.tb=10.;
 }
 let s=solve(&d).unwrap();
 for id in ["tt","dt","cs","ss"]{
    let a=schedule(&s.tubes[id],&d.tubes[id],&json!({"lead":15,"extra":9,"reserve":4})).unwrap();
    let b=schedule(&s.tubes[id],&d.tubes[id],&json!({"reverse":true,"lead":9,"extra":15,"reserve":4})).unwrap();
    for key in ["minA","maxA","balance","retainedA","retainedB","room"]{
       near(a["placement"][key].as_f64().unwrap(),b["placement"][key].as_f64().unwrap());
    }
    let plan=&a["placement"];
    d.tubes.get_mut(id).unwrap().crop=plan["balance"].as_f64().unwrap();
    let check=solve(&d).unwrap();
    near(check.tubes[id].stock_plan.kept_a,plan["idealA"].as_f64().unwrap());
    near(check.tubes[id].stock_plan.kept_b,plan["idealB"].as_f64().unwrap());
    assert!(check.tubes[id].stock_plan.stock_ok);
 }
}