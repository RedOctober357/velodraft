use velodraft::{miter,model::Design,slayer::{self,Options},solve::solve};
use serde_json::json;

#[test]
fn pin_rotation_with_a_up_matches_a_pinned_example_and_is_directional(){
    let mut o=Options::default();
    let p=slayer::pivot(&o,20.);
    assert!((p.screen_x-31.448).abs()<0.001);
    assert_eq!(p.level_height,99.);
    let opposite=slayer::pivot(&o,-20.);
    assert!(opposite.screen_x < -p.screen_x-4.);
    let r=40f64.hypot(99.);
    for tilt in [-65.,-44.,-20.,0.,23.,70.]{
        let q=slayer::pivot(&o,tilt);
        assert!(((q.toward_b+40.).hypot(q.tilted_height)-r).abs()<1e-8)
    }
    o.left=true;
    assert_eq!(slayer::pivot(&o,20.).screen_x,-p.screen_x);
    assert!(slayer::read(&json!({"post":-9})).is_err());
    assert!(slayer::read(&json!({"station":0})).is_err());
}

#[test]
fn actual_dropouts_reference_the_axle_tip_bar_only_adds_half_rod(){
    let d=Design::default();
    let s=solve(&d).unwrap();
    let pats=miter::all(&d,&s);
    let o=Options::default();
    let [cs,ss]=slayer::both(&d,&s,&pats,&o);
    assert!(cs.holds.is_empty()&&ss.holds.is_empty());
    assert!(cs.pivot.is_none()&&ss.pivot.is_some()&&cs.preview&&ss.preview);
    assert!(!ss.tip_holds.is_empty());
    for (key,q) in [("cs",&cs),("ss",&ss)]{
        let a=&q.sides[0];
        assert_eq!(a.axle,a.scale);
        assert!((a.axle-(a.joint-s.p["rear"]).dot(a.direction)).abs()<1e-7);
        let rod=slayer::plan(&d,&s,&pats,&Options{rod:true,..o.clone()},key);
        assert_eq!(rod.sides[0].scale,a.a_to_joint+4.);
        assert!((a.raise.abs()+a.angle-90.).abs()<1e-7);
    }
    let flipped=slayer::plan(&d,&s,&pats,&Options{flip:true,..o.clone()},"ss");
    assert_eq!(flipped.sides[0].raise,-ss.sides[0].raise);
    assert!((flipped.sides[0].axle_height+ss.sides[0].axle_height-2.*o.post).abs()<1e-7);
    let free=slayer::plan(&d,&s,&pats,&Options{pinned:false,..o.clone()},"ss");
    assert!(free.pivot.is_none());
    let g=cs.spacer.unwrap();
    assert!((g.gap-g.drive-g.other).abs()<1e-7);
    let stock=g.stock.unwrap();
    assert_eq!(stock%2.,0.);
    assert!((stock+g.extra_drive.unwrap()+g.extra_other.unwrap()-g.gap).abs()<1e-6);
}

#[test]
fn unequal_dropouts_are_not_averaged_and_yokes_do_not_use_the_shell_stop(){
    let mut d=Design::default();
    d.g.asymmetric=true;
    d.g.left_ss_y=d.g.ss_end_y+7.;
    d.g.left_ss_x=d.g.ss_end_x;
    d.g.left_ss_inset=d.g.ss_inset;
    let s=solve(&d).unwrap();
    let ss=slayer::plan(&d,&s,&miter::all(&d,&s),&Options::default(),"ss");
    assert!(ss.holds.iter().any(|x|x.contains("separate setups"))&&ss.pivot.is_none());
    d.g.yoke=true;
    let s=solve(&d).unwrap();
    let cs=slayer::plan(&d,&s,&miter::all(&d,&s),&Options::default(),"cs");
    assert!(!cs.holds.is_empty()&&cs.spacer.is_none())
}
