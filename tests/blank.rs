//! Protect each end independently when positioning a real blank at joint datums.
use serde_json::{json,Value};
use velodraft::{model::Design,shop::schedule,solve::solve};

#[test]
fn shell_widths_are_independent_of_bender_preferences(){
    let d=Design::default();let s=solve(&d).unwrap();
    for id in ["bb","ht"]{
        let m=&s.tubes[id];
        let a=schedule(m,&d.tubes[id],&json!({"lead":22,"extra":18,"reverse":true})).unwrap();
        close(n(&a["total"]),m.length);
        close(n(&a["lead"])+n(&a["extra"]),0.);
    }
}

fn n(v:&Value)->f64{v.as_f64().unwrap()}
fn close(x:f64,y:f64){assert!((x-y).abs()<1e-7,"{x} versus {y}");}

#[test]
fn a_negative_trim_extends_the_blank_and_every_reverse_feed_station(){
    let d=Design::default();
    let s=solve(&d).unwrap();
    for id in ["ss","cs","ssL","csL"]{
        let t=&d.tubes[&id[..2]];let m=&s.tubes[id];
        assert!(m.trim_b<0.);
        let f=schedule(m,t,&json!({})).unwrap();
        let r=schedule(m,t,&json!({"reverse":true})).unwrap();
        close(n(&f["total"]),n(&r["total"]));
        close(n(&f["extra"]),n(&r["lead"]));
        close(n(&f["requestedExtra"]),0.);
        assert!(n(&f["extra"])>=-m.trim_b);
        assert!(n(&f["extra"])< -m.trim_b+0.01);
        assert!(n(&f["tipBFromEdge"])>=-1e-7);
        close(n(&f["total"]),m.blank+n(&f["tipAFromEdge"])+n(&f["tipBFromEdge"]));
        for (a,b) in f["rows"].as_array().unwrap().iter().zip(r["rows"].as_array().unwrap().iter().rev()){
            close(n(&a["mark"])+n(&b["finish"]),n(&f["total"]));
            close(n(&a["finish"])+n(&b["mark"]),n(&f["total"]));
        }
    }
}

#[test]
fn sufficient_allowance_counts_once_and_a_tip_datum_keeps_its_own_clearance(){
    let d=Design::default();let s=solve(&d).unwrap();
    let t=&d.tubes["ss"];
    let mut m=s.tubes["ss"].clone();
    m.trim_a=-2.719;m.trim_b=-13.165;
    m.blank=m.length-m.trim_a-m.trim_b;
    let a=schedule(&m,t,&json!({"lead":11,"extra":4})).unwrap();
    close(n(&a["lead"]),11.);
    close(n(&a["extra"]),13.17);
    close(n(&a["tipAFromEdge"]),11.+m.trim_a);
    close(n(&a["tipBFromEdge"]),0.005);
    close(n(&a["total"]),m.length+11.+13.17);
    for reverse in [false,true]{
        let b=schedule(&m,t,&json!({"fromTips":true,"lead":11,"extra":4,"reverse":reverse})).unwrap();
        close(n(&b["total"]),m.blank+15.);
        close(n(&b["tipAFromEdge"]),if reverse{4.}else{11.});
        close(n(&b["tipBFromEdge"]),if reverse{11.}else{4.});
    }
}

#[test]
fn an_unresolved_miter_never_claims_a_verified_edge(){
    let d=Design::default();let s=solve(&d).unwrap();
    let mut m=s.tubes["ss"].clone();
    let mut t=d.tubes["ss"].clone();
    m.pattern_ok=false;
    let a=schedule(&m,&t,&json!({})).unwrap();
    assert!(a["provisional"]==true&&a["tipAFromEdge"].is_null()&&a["tipBFromEdge"].is_null());
    assert!(schedule(&m,&t,&json!({"fromTips":true})).is_err());
    m.pattern_ok=true;
    t.stock=m.length;t.loss=0.;t.raw_butts=true;
    let b=schedule(&m,&t,&json!({"lead":14.})).unwrap();
    assert!(b["stockWarning"]==true&&b["cropWarning"]==true);
}
