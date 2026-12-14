use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::{Value, json};
use velodraft::project::*;
fn drawing() -> Value {
    let mut doc = new_bike(&json!({"bike":"trail"})).unwrap();
    let mut data = Vec::new();
    for n in [1f32, 2., 3., 4., 5., 6., 8., 0., 4.] {
        data.extend(n.to_le_bytes())
    }
    data.extend([0, 0, 1, 0, 2, 0]);
    doc["drawing"]["models"] = json!([{"side":"pair","mount":"dropout","x":0,"y":0,"z":0,"turn":0,
        "codec":"tri1","vertices":3,"faces":1,"data":STANDARD.encode(data),"visible":true,"flip":false}]);
    doc
}
#[test]
fn drawing_mesh_survives_changes_without_entering_geometry() {
    let before = drawing();
    let file = normalize(before.clone()).unwrap();
    let out = update(&file, &json!({"g":{"reach":477}})).unwrap();
    assert_eq!(file["drawing"]["models"], out["drawing"]["models"]);
    assert_eq!(file["drawing"]["models"], before["drawing"]["models"]);
    assert!(!out["design"].to_string().contains("tri1"));
    assert!(!out["hardware"].to_string().contains("tri1"));
}
#[test]
fn reject_bad_mesh_before_the_viewer_allocates() {
    let patch = |delta: Value| {
        let mut doc = drawing();
        merge(&mut doc["drawing"]["models"][0], &delta);
        assert!(normalize(doc).is_err(), "{delta}");
    };
    for value in [
        json!({"codec":"unknown"}),
        json!({"faces":1_000_000}),
        json!({"faces":1.5}),
        json!({"data":"invalid"}),
        json!({"turn":900}),
        json!({"x":1001}),
        json!({"vertices":4}),
        json!({"side":"whole"}),
        json!({"url":"ignore"}),
    ] {
        patch(value)
    }
    for (offset, bytes) in [
        (0, f32::NAN.to_le_bytes()),
        (4, (-4000f32).to_le_bytes()),
        (36, 3u32.to_le_bytes()),
    ] {
        let mut raw = STANDARD
            .decode(drawing()["drawing"]["models"][0]["data"].as_str().unwrap())
            .unwrap();
        raw[offset..offset + 4].copy_from_slice(&bytes);
        patch(json!({"data":STANDARD.encode(raw)}));
    }
    let mut doc = drawing();
    let mut model = doc["drawing"]["models"][0].clone();
    model["side"] = json!("left");
    doc["drawing"]["models"].as_array_mut().unwrap().push(model);
    assert!(normalize(doc).is_err());
}

#[test]
fn library_references_validate_locally_and_respect_the_index() {
    use velodraft::{reference_mesh::*, storage::save_json};
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let models = &drawing()["drawing"]["models"];
    let record = store(dir, models).unwrap();
    let key = record["key"].as_str().unwrap();
    assert_eq!(record["count"], 1);
    assert_eq!(&recall(dir, key).unwrap(), models);
    assert!(store(dir, &json!([])).is_err());
    assert!(store(dir, &json!([{"codec":"fake","data":"a"}])).is_err());
    for k in [
        "",
        "hello",
        "..",
        "../bike.velo",
        "0-../bike",
        "a--b",
        "a-0/",
        "C:\\file",
        "a-123456789012345678901234567890123",
    ] {
        assert!(recall(dir, k).is_err());
        assert!(retire(dir, k).is_err());
    }
    let index = dir.join("settings.json");
    save_json(&index, &json!({"parts":[{"reference":record}]}), true).unwrap();
    retire(dir, key).unwrap();
    assert_eq!(&recall(dir, key).unwrap(), models);
    save_json(&index, &json!({"parts":[]}), true).unwrap();
    retire(dir, key).unwrap();
    assert!(recall(dir, key).is_err());
    assert!(index.exists());
}
