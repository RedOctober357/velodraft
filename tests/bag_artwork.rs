use serde_json::{Value, json};
use velodraft::project::{new_bike, parse_doc, solve_doc, update};

const PRINT: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const FIRST: &str = "cloth-11111111111111111111111111111111";
const SECOND: &str = "cloth-22222222222222222222222222222222";

fn printed(kind: &str, asset: &str, enabled: bool) -> Value {
    let cloth = json!({"name":"Ripstop","gsm":110,"color":"#45635f"});
    json!({"kind":kind,"enabled":enabled,"finish":{
        "face":cloth,"edge":cloth,"reinforcement":cloth,"patchArea":0,"trim":"#263443","zip":"#ed8f32",
        "print":{"asset":asset,"mode":"single","face":"both","size":100,"x":0,"y":0,"rotation":0}
    }})
}

fn reopen(doc: &Value) -> Value {
    let reopened = parse_doc(&doc.to_string(), "Printed bags").unwrap();
    solve_doc(&reopened).unwrap();
    reopened
}

#[test]
fn remove_only_unreferenced_prints_after_full_list_edits() {
    let base = new_bike(&json!({"bike":"trail"})).unwrap();
    let mut source = update(
        &base,
        &json!({"bags":[printed("partial",FIRST,true),printed("bar",FIRST,false),printed("top",SECOND,true)]}),
    )
    .unwrap();
    source["drawing"]["bagAssets"] = json!({(FIRST):PRINT,(SECOND):PRINT});
    let opened = reopen(&source);
    assert_eq!(opened, source);
    assert_eq!(opened["version"], 13);

    let mut disabled = opened["design"]["bags"][1].clone();
    let one = update(&opened, &json!({"bags":[disabled]})).unwrap();
    assert_eq!(one["drawing"]["bagAssets"], json!({(FIRST):PRINT}));
    assert_eq!(reopen(&one), one);
    disabled["enabled"] = json!(true);
    let active = update(&one, &json!({"bags":[disabled]})).unwrap();
    assert_eq!(reopen(&active)["drawing"]["bagAssets"][FIRST], PRINT);

    let removed = update(&active, &json!({"bags":[]})).unwrap();
    assert!(removed["drawing"].get("bagAssets").is_none());
    assert!(!removed.to_string().contains(PRINT));
    assert_eq!(removed["version"], base["version"]);
    assert_eq!(reopen(&removed), removed);
    assert_eq!(opened["drawing"]["bagAssets"][SECOND], PRINT);
}

#[test]
fn validate_omitted_and_unreferenced_artwork_on_open() {
    let mut shared = new_bike(&json!({"patch":{"bags":[printed("top",FIRST,true)]}})).unwrap();
    // A live AI snapshot has the print reference but no drawing images.
    assert_eq!(reopen(&shared), shared);
    shared["drawing"]["bagAssets"] = json!({(SECOND):"broken"});
    assert!(parse_doc(&shared.to_string(), "Bad image").is_err());
    shared["drawing"]["bagAssets"] = json!({(SECOND):PRINT});
    assert!(reopen(&shared)["drawing"].get("bagAssets").is_none());
}
