//! Private, portable bag presets live beside shop settings, outside the
//! application bundle and AI exchange. A library copy contains no bike,
//! fabrication marks or other graphics from the project it was drawn on.
use crate::{bags::Bag, project::verify_bag_images, storage};
use serde_json::{Value, json};
use std::{
    fs,
    path::{Path, PathBuf},
};

fn key(id: &str) -> bool {
    (8..=48).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
}
fn path(root: &Path, id: &str) -> Result<PathBuf, String> {
    if !key(id) {
        return Err("Choose a saved bag from My bags.".into());
    }
    Ok(root.join(format!("{id}.json")))
}
fn payload(v: &Value) -> Result<Value, String> {
    let bag: Bag = serde_json::from_value(v["bag"].clone())
        .map_err(|e| format!("Check the bag design. {e}"))?;
    bag.check()?;
    let name = bag.name.trim();
    if name.is_empty() || name.chars().any(char::is_control) {
        return Err("Enter a name for this bag.".into());
    }
    let mut bag = json!(bag);
    bag["name"] = json!(name);
    let mut assets = json!({});
    if let Some(id) = bag["finish"]["print"]["asset"].as_str() {
        assets[id] = v["assets"][id].clone();
        if !assets[id].is_string() {
            return Err(
                "The fabric print is missing. Replace it or remove it before saving.".into(),
            );
        }
        verify_bag_images(&json!({"bagAssets":assets}))?;
    }
    Ok(json!({"format":"velodraft-bag-1","bag":bag,"assets":assets}))
}
fn open(root: &Path, id: &str) -> Result<Value, String> {
    let p = path(root, id)?;
    if !p
        .symlink_metadata()
        .is_ok_and(|m| m.is_file() && m.len() < 9 * 1024 * 1024)
    {
        return Err("This library item has moved or is too large. Refresh My bags.".into());
    }
    let source = storage::read_json(&p)?;
    if source["format"] != "velodraft-bag-1" || !source["revision"].as_str().is_some_and(key) {
        return Err("This bag needs a newer version of Velodraft.".into());
    }
    let mut value = payload(&source)?;
    value["revision"] = source["revision"].clone();
    Ok(value)
}
fn index(root: &Path) -> Result<Value, String> {
    let mut skipped = 0;
    let mut rows = Vec::new();
    if root.is_dir() {
        for entry in fs::read_dir(root).map_err(storage::explain)? {
            let entry = entry.map_err(storage::explain)?;
            let p = entry.path();
            if p.extension().is_none_or(|x| x != "json") {
                continue;
            }
            let id = p.file_stem().and_then(|s| s.to_str()).unwrap_or("");
            let Ok(v) = open(root, id) else {
                skipped += 1;
                continue;
            };
            let b = &v["bag"];
            rows.push(json!({"id":id,"revision":v["revision"],"name":b["name"],"kind":b["kind"],"width":b["width"],
                "side":b["side"],"points":b["points"].as_array().map(Vec::len),"color":b["finish"]["face"]["color"],
                "fabric":b["finish"]["face"]["name"],"art":b["finish"]["print"].is_object()}));
        }
    }
    rows.sort_by_cached_key(|v| v["name"].as_str().unwrap_or("").to_lowercase());
    Ok(json!({"rows":rows,"skipped":skipped}))
}
fn edit(root: &Path, cmd: &str, args: &Value) -> Result<Value, String> {
    if cmd == "list_bags" {
        return index(root);
    }
    let id = args["id"].as_str().unwrap_or("");
    if cmd == "load_bag" {
        return open(root, id);
    }
    fs::create_dir_all(root).map_err(storage::explain)?;
    // Separate windows can share one library. Never silently replace an
    // item changed after the dialog was opened.
    let lock = fs::File::options()
        .write(true)
        .create(true)
        .truncate(false)
        .open(root.join("library.lock"))
        .map_err(storage::explain)?;
    lock.try_lock()
        .map_err(|_| "My bags is busy in another window. Try again.")?;
    if !id.is_empty() {
        let prev = open(root, id)?;
        if prev["revision"] != args["revision"] {
            return Err("This bag has changed. Refresh My bags before editing it.".into());
        }
    }
    if cmd == "remove_bag" {
        let archive = root.join("Archive");
        fs::create_dir_all(&archive).map_err(storage::explain)?;
        fs::rename(path(root, id)?, path(&archive, &storage::unique())?)
            .map_err(storage::explain)?;
        return index(root);
    }
    if cmd != "save_bag" {
        return Err("Unknown bag library action.".into());
    }
    let mut v = payload(args)?;
    let name = v["bag"]["name"].as_str().unwrap().to_lowercase();
    if index(root)?["rows"]
        .as_array()
        .unwrap()
        .iter()
        .any(|row| row["id"] != id && row["name"].as_str().unwrap().to_lowercase() == name)
    {
        return Err(
            "You already have a bag with that name. Choose a new name or update the saved copy."
                .into(),
        );
    }
    v["revision"] = json!(storage::unique());
    let file = if id.is_empty() {
        path(root, &storage::unique())?
    } else {
        path(root, id)?
    };
    storage::save_json(&file, &v, !id.is_empty())?;
    index(root)
}
pub fn request(cmd: &str, args: &Value) -> Result<Value, String> {
    edit(&storage::data_dir().join("Bag library"), cmd, args)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn partials_are_independent_and_conflicts_are_visible() {
        let tmp = tempfile::tempdir().unwrap();
        let call = |cmd: &str, v: Value| edit(tmp.path(), cmd, &v);
        let a = json!({"bag":{"name":"My wedge","kind":"partial","depth":108},"assets":{"private":"other image"},"mounts":[{}]});
        let saved = call("save_bag", a.clone()).unwrap();
        let k = &saved["rows"][0];
        assert!(call("save_bag", a).is_err());
        assert!(call("load_bag", json!({"id":"../12345678"})).is_err());
        let mut copy = call("load_bag", k.clone()).unwrap();
        assert_eq!(copy["assets"], json!({}));
        assert!(copy.get("mounts").is_none());
        copy["bag"]["depth"] = json!(135);
        copy["id"] = k["id"].clone();
        let revised = call("save_bag", copy).unwrap();
        assert!(call("remove_bag", k.clone()).is_err());
        assert_eq!(call("load_bag", k.clone()).unwrap()["bag"]["depth"], 135.);
        assert_eq!(
            call("remove_bag", revised["rows"][0].clone()).unwrap()["rows"],
            json!([])
        );
        assert!(
            tmp.path()
                .join("Archive")
                .read_dir()
                .unwrap()
                .next()
                .is_some()
        );
    }
}
