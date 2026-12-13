use serde_json::json;
use velodraft::project::{CATALOG,new_bike,update,solve_doc,normalize};

#[test]
fn pairings_reset_on_each_change_and_only_infer_mount_at_creation(){
    let mut stored=new_bike(&json!({"bike":"trail"})).unwrap();
    assert_eq!(stored["design"]["g"]["shiftControl"],"wireless");
    for part in CATALOG["gearing"].as_array().unwrap(){
        let choices=json!({"gearing":part["id"]});
        let new=new_bike(&json!({"bike":"trail","choices":choices})).unwrap();
        let g=&new["design"]["g"];
        let cogs:Vec<usize>=g["cassette"].as_str().unwrap().split(',').map(|v|v.parse().unwrap()).collect();
        assert!(cogs.windows(2).all(|v|v[0]<v[1]));
        assert!(cogs.contains(&(g["sprocket"].as_f64().unwrap() as usize)));
        assert_eq!(cogs.len(),g["gearCount"].as_f64().unwrap() as usize);
        if g["drive"]=="derailleur"{
            let full=matches!(g["derailleur"].as_str(),Some("Eagle Transmission"|"XPLR Full Mount"));
            assert_eq!(g["hanger"],if full{"full"}else{"udh"});
        }
        stored=update(&stored,&json!({"choices":choices})).unwrap();
        let old=&stored["design"]["g"];
        assert_eq!(old["hanger"],"full");
        assert_eq!(old["mechModel"],part["g"]["mechModel"]);
        assert_eq!(old["shiftControl"],part["g"]["shiftControl"]);
        let s=solve_doc(&stored).unwrap();
        assert!(!s.issues.iter().any(|i|i.text.contains("differs from its")));
    }
    let explicit=new_bike(&json!({"choices":{"gearing":"xs1275","hanger":"udh"}})).unwrap();
    assert!(solve_doc(&explicit).unwrap().issues.iter().any(|i|i.text.contains("Full Mount")));
}
#[test]
fn unknown_control_does_not_guess_from_old_cassette(){
    let mut d=new_bike(&json!({"bike":"trail"})).unwrap();
    let g=d["design"]["g"].as_object_mut().unwrap();
    g.remove("shiftControl");g.remove("mechModel");
    g.insert("cassette".to_string(),json!("10,12,14,16,18,21,24,28,32,36,42,52"));
    let old=normalize(d).unwrap();
    assert_eq!(old["design"]["g"]["shiftControl"],"unknown");
    assert_eq!(old["design"]["g"]["mechModel"],"");
    assert_eq!(old["design"]["g"]["cassette"],"10,12,14,16,18,21,24,28,32,36,42,52");
}
#[test]
fn stored_lines_and_two_clock_references_survive_wireless(){
    let d=new_bike(&json!({"bike":"trail","choices":{"gearing":"eagle90"}})).unwrap();
    let cabled=update(&d,&json!({"routes":[{"service":"brake"},{"service":"shift","tube":"tt"},
        {"tube":"ss","kind":"boss","service":"bottle","clock":68,"fromB":false,"offset":160},
        {"tube":"ssL","kind":"boss","service":"bottle","clock":292,"fromB":false,"offset":160}]})).unwrap();
    assert!(!solve_doc(&cabled).unwrap().issues.iter().any(|p|p.text.contains("shift line")));
    let changed=update(&cabled,&json!({"choices":{"gearing":"xs1275"}})).unwrap();
    assert_eq!(changed["design"]["routes"],cabled["design"]["routes"]);
    let s=solve_doc(&changed).unwrap();
    assert!(s.issues.iter().any(|p|p.target.as_deref()==Some("fitting/2")&&p.text.contains("shift line")));
    let a=s.routes[2].mark.as_ref().unwrap();
    let b=s.routes[3].mark.as_ref().unwrap();
    assert!((a.skin.x-b.skin.x).abs()<1e-6&&(a.skin.y-b.skin.y).abs()<1e-6&&(a.skin.z+b.skin.z).abs()<1e-6);
    assert!((a.blank_a+b.blank_a-360.).abs()<1e-6);
    let mut off=changed.clone();
    off["design"]["routes"][1]["enabled"]=json!(false);
    assert!(!solve_doc(&off).unwrap().issues.iter().any(|p|p.text.contains("shift line")));
    assert!(update(&d,&json!({"routes":[{"kind":"port","service":"bottle"}]})).is_err());
    assert!(update(&d,&json!({"g":{"shiftControl":"invalid"}})).is_err());
}
