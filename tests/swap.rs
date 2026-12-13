use serde_json::{Value,json};
use velodraft::{model::Design,project,solve::solve,swap};

fn close(a:f64,b:f64){assert!((a-b).abs()<0.000001,"{a} / {b}")}
fn preview(d:&Design,opts:Value)->Value{
    swap::preview(d,&solve(d).unwrap(),&opts).unwrap()
}
fn applied(d:&Design,q:&Value)->Design{
    let doc=project::new_doc("Swap test",d);
    let next=project::update(&doc,&q["patch"]).unwrap();
    serde_json::from_value(next["design"].clone()).unwrap()
}
#[test]
fn same_pose_does_not_switch_input_modes(){
    let d=Design::default();
    let q=preview(&d,json!({}));
    assert_eq!(q["reframed"],false);
    assert_eq!(q["patch"],json!({"g":{}}));
    let q=preview(&d,json!({"frontTire":67.}));
    assert_eq!(q["patch"]["g"],json!({"frontTire":67.}));
}
#[test]
fn swap_and_return_preserve_both_saddle_layouts(){
    for rails in [false,true]{
        let mut d=Design::default();
        d.g.saddle_rails=rails;
        d.g.post_setback=17.;
        d.g.saddle_shift=14.;
        d.g.saddle_tilt=2.;
        let base=solve(&d).unwrap();
        let q=preview(&d,json!({"choices":{"fork":"lyrik150","front":"trail25","rear":"mx25"},"frontDia":761.}));
        assert!(q["checks"]["maxDrift"].as_f64().unwrap()<0.00001);
        assert!(q["checks"]["stations"].as_u64().unwrap()>100);
        assert!(q["pitch"].as_f64().unwrap().abs()>0.2);
        let n=applied(&d,&q);
        close(n.g.front_dia,761.);
        close(n.g.rear_bsd,584.);
        let trial=solve(&n).unwrap();
        for k in ["headAngle","seatAngle","wheelbase","frontCenter","reach","stack","trail","bbHeight","pedalGround"]{
            close(trial.m[k],q["atSag"][k].as_f64().unwrap());
        }
        for k in ["headLength","chainstay","seatCT","postInsertion","rideRailHeight"]{
            close(trial.m[k],base.m[k]);
        }
        let back=preview(&n,json!({"ac":base.m["forkAC"],"travel":0.,"sag":0.,"rake":d.g.rake,"frontDia":d.g.front_dia,"rearDia":d.g.rear_dia,"frontTire":d.g.front_tire,"rearTire":d.g.rear_tire}));
        let original=solve(&applied(&n,&back)).unwrap();
        for id in ["rear","front","saddle","post","clamp","hands","htTop","bar","stTop"]{close(base.p[id].distance(original.p[id]),0.);}
    }
}
#[test]
fn preserve_spoke_build_unless_rim_size_changes_or_requested(){
    let mut d=Design::default();
    d.g.front_bsd=622.;d.g.front_erd=599.72;d.g.front_rim_offset=1.65;
    let q=preview(&d,json!({"choices":{"front":"trail25","rear":"mx25"}}));
    assert_eq!(q["kept"],json!({"front":true,"rear":false}));
    let n=applied(&d,&q);
    close(n.g.front_erd,599.72);close(n.g.front_rim_offset,1.65);
    close(n.g.front_tire,63.);
    let replace=preview(&d,json!({"choices":{"front":"trail25"},"keepFront":false}));
    assert_ne!(applied(&d,&replace).g.front_erd,599.72);
}
#[test]
fn incompatible_changes_do_not_produce_a_patch(){
    let d=Design::default();let s=solve(&d).unwrap();
    for bad in [json!({"choices":{"hub":"boost"}}),json!({"choices":{"rear":"mx25"},"keepRear":true}),
        json!({"frontDia":300.}),json!({"rearTire":-1}),json!({"sag":120,"travel":55}),json!({"rake":800})]{
        assert!(swap::preview(&d,&s,&bad).is_err(),"{bad}");
    }
}
