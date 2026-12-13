use serde_json::json;
use velodraft::project::{new_bike,update,solve_doc,parse_doc};

#[test]
fn flat_and_sampled_faces_agree_and_custom_offsets_are_independent(){
    let doc=new_bike(&json!({"choices":{"crank":"mtb8"},"patch":{"g":{"crankCheckStart":110,"crankCheckEnd":182,"crankThick":16,"qFactor":174}}})).unwrap();
    let flat=solve_doc(&doc).unwrap();
    let measured=update(&doc,&json!({"g":{"armMode":"measured","armRight":[[110,71],[182,71]],"armLeft":[[110,71],[145,71],[182,71]]}})).unwrap();
    let m=solve_doc(&measured).unwrap();
    for k in ["csArmGap","csLArmGap"]{assert!((m.m[k]-flat.m[k]).abs()<1e-6)}
    let changed=update(&measured,&json!({"g":{"armRight":[[110,71],[149,68],[167,49],[182,71]]}})).unwrap();
    let c=solve_doc(&changed).unwrap();
    assert!((c.m["csLArmGap"]-m.m["csLArmGap"]).abs()<1e-7);
    assert!(c.m["csArmGap"]<0.);
    for a in c.gaps.iter().filter(|a|a.kind=="arm"){
        assert!((a.surface.distance(a.target)-a.gap.abs()).abs()<1e-7);
        assert_eq!(a.measured,true);
    }
    assert_eq!(changed["design"],parse_doc(&changed.to_string(),"test.velo").unwrap()["design"]);
    for invalid in [json!([]),json!([[50,63]]),json!([[60,63],[50,64]]),json!([[50,61],[50,62]]),json!([[50,60],[150,0]])]{
        assert!(update(&measured,&json!({"g":{"armRight":invalid}})).is_err());
    }
    let reset=update(&changed,&json!({"choices":{"crank":"road4"}})).unwrap();
    assert_eq!(reset["design"]["g"]["armLeft"],json!([]));
    assert_eq!(reset["design"]["g"]["armMode"],"flat");
}

#[test]
fn sram_reference_and_boot_apply_at_correct_radii(){
    for (crank,left,right) in [("transmission",61.,73.5),("xxsl55",56.3,70.5),("eagledh",69.8,79.),("crank70",65.1,76.5)]{
        let doc=new_bike(&json!({"choices":{"crank":crank},"patch":{"g":{"crank":165}}})).unwrap();
        let s=solve_doc(&doc).unwrap();
        let l=s.gaps.iter().find(|a|a.kind=="arm"&&a.id=="csL").unwrap();
        assert_eq!(l.outline[0],[25.,left]);
        assert_eq!(l.outline[6][0],180.);
        let r=s.gaps.iter().find(|a|a.kind=="arm"&&a.id=="cs").unwrap();
        assert_eq!(r.outline,vec![[107.25,right],[180.,right]]);
        let boot=update(&doc,&json!({"g":{"armBoot":1.5,"armBootSpan":40}})).unwrap();
        let check=solve_doc(&boot).unwrap();
        assert!(check.m["crankGap"]<s.m["crankGap"]);
        let a=check.gaps.iter().find(|a|a.kind=="arm"&&a.id=="cs").unwrap();
        assert_eq!(a.outline,vec![[107.25,right],[140.,right],[140.,right-1.5],[180.,right-1.5],[181.5,right-1.5]]);
        let mismatch=update(&doc,&json!({"g":{"qFactor":161}})).unwrap();
        let flat=solve_doc(&mismatch).unwrap();
        assert!(flat.issues.iter().any(|i|i.area=="crank"&&i.text.contains("flat arm estimate")));
    }
}
