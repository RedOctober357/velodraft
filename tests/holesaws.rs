use serde_json::json;
use velodraft::{math::Z,miter::{HoleSaw,pattern,pattern_with_saws},model::Design,solve::solve};

#[test]
fn use_the_receiver_diameter_on_each_pass_and_hold_an_open_end(){
    let mut d=Design::default();
    let seat=d.tubes.get_mut("st").unwrap();
    seat.h=35.;seat.w=35.;seat.h2=35.;seat.w2=35.;
    let s=solve(&d).unwrap();
    let a=pattern(&d,&s,"tt",false,720).unwrap();
    assert!(matches!(a.setups[0].hole_saw,Some(HoleSaw::Exact{diameter:35.})));
    let dt=pattern(&d,&s,"dt",false,720).unwrap();
    assert!(matches!(dt.setups[0].hole_saw,Some(HoleSaw::Exact{diameter:40.})));
    assert!(matches!(dt.setups[1].hole_saw,Some(HoleSaw::Exact{diameter:35.})));
    let t=d.tubes.get_mut("tt").unwrap();
    t.w=43.; t.w2=43.;
    let held=pattern(&d,&solve(&d).unwrap(),"tt",false,720).unwrap();
    assert!(held.issue.is_some()&&held.setups[0].hole_saw.is_none());
}

#[test]
fn saw_does_not_change_finished_stock_or_pass_through_the_finished_edge(){
    for (bottom,top) in [(50.,46.),(46.,54.),(58.,45.)]{
        let mut d=Design::default();
        let head=d.tubes.get_mut("ht").unwrap();
        head.h=bottom;head.h2=top;head.w=bottom;head.w2=top;
        let s=solve(&d).unwrap();
        let ht=&s.tubes["ht"];
        for tube in ["tt","dt"]{
            let base=pattern(&d,&s,tube,true,720).unwrap();
            let m=&s.tubes[tube];
            for opt in [json!({"mode":"midpoint"}),json!({"mode":"inch"}),json!({"mode":"minimum"}),json!({"mode":"rack","rack":[44.45,45.,52.,100.]})]{
                let p=pattern_with_saws(&d,&s,tube,true,720,&opt).unwrap();
                assert!(p.issue.is_none(),"{:?}",p.issue);
                let a=&p.setups[0];
                let Some(HoleSaw::Taper{min,max})=a.hole_saw else{panic!()};
                let t=p.trial.as_ref().unwrap();
                let diameter=t.diameter.unwrap();
                assert_eq!(p.points,base.points);
                assert!(min>bottom.min(top)&&max<bottom.max(top)&&min<max);
                assert!((a.angle+a.tilt-90.).abs()<1e-8);
                assert!((a.axis.len()-1.).abs()<1e-8);
                assert!(diameter<=t.midpoint+1e-7);
                if opt["mode"]=="minimum"{assert_eq!(diameter,min)}
                let n=m.end_dir().perp().norm();
                let axis=m.b+a.direction*a.along;
                let mut low=f64::INFINITY;
                let mut high=0f64;
                for (i,point) in p.points.iter().enumerate(){
                    let (sin,cos)=(i as f64*std::f64::consts::TAU/720.).sin_cos();
                    let q=m.b+n*(cos*p.height/2.)+Z*(sin*p.breadth/2.)+a.direction*point[1];
                    let od=2.*(q-ht.a).cross((ht.b-ht.a).norm()).len();
                    low=low.min(od);high=high.max(od);
                    assert!((q-axis).cross(a.axis).len()>=diameter/2.-1e-7);
                }
                assert!((low-min).abs()<1e-6&&(high-max).abs()<1e-6);
            }
            let missed=pattern_with_saws(&d,&s,tube,true,720,&json!({"mode":"rack","rack":[20.,80.]})).unwrap();
            assert!(missed.trial.unwrap().reason.is_some());
        }
    }
}

#[test]
fn straight_lands_and_ovals_have_different_saw_rules(){
    let mut d=Design::default();
    let ht=d.tubes.get_mut("ht").unwrap();
    ht.taper_start=44.;ht.taper=12.;
    let s=solve(&d).unwrap();
    let a=pattern(&d,&s,"tt",true,720).unwrap();
    assert!(matches!(a.setups[0].hole_saw,Some(HoleSaw::Exact{diameter:46.})));
    assert!(a.trial.is_none());
    let st=d.tubes.get_mut("st").unwrap();
    st.w=35.;st.w2=35.;
    let b=pattern(&d,&solve(&d).unwrap(),"tt",false,720).unwrap();
    assert!(matches!(b.setups[0].hole_saw,Some(HoleSaw::Profile)));
}
