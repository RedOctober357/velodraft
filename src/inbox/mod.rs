//! Feedback is kept out of preference files, the live drawing and workshop backups.
//! An ordered queue keeps disk, image and HTTPS work off the editor thread.
mod archive;
mod github;
mod local;
mod picture;
mod remote;
#[cfg(test)]
mod tests;
use crate::Ui;
use local::{Local, Receipt, Store};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{path::PathBuf, sync::mpsc};
use velodraft::feedback::{
    self, MAX_SHARED, Payload, Review, Selected, known, millis, valid_id, valid_version,
};

type Result<T> = std::result::Result<T, String>;
fn id(a: &Value) -> Result<&str> {
    a["id"]
        .as_str()
        .filter(|s| valid_id(s))
        .ok_or_else(|| "Select a report.".into())
}
fn ids(a: &Value) -> Result<Vec<String>> {
    let mut ids = Vec::new();
    for v in a["ids"].as_array().ok_or("Choose at least one note.")? {
        let key = v
            .as_str()
            .filter(|s| valid_id(s))
            .ok_or("Invalid selection.")?
            .to_string();
        if ids.contains(&key) || ids.len() >= MAX_SHARED {
            return Err("Select up to 12 different notes.".into());
        }
        ids.push(key)
    }
    if ids.is_empty() {
        return Err("Choose at least one note.".into());
    }
    Ok(ids)
}
fn list_owner() -> Result<Value> {
    let mut args = json!({"limit":60});
    let mut all = vec![];
    for _ in 0..85 {
        let mut response = remote::owner("list", &args)?;
        all.append(
            response["items"]
                .as_array_mut()
                .ok_or("Invalid inbox reply.")?,
        );
        if response["next"].is_null() {
            return Ok(json!({"items":all,"cloud":response["cloud"]==true}));
        }
        args["cursor"] = response["next"].take()
    }
    Err("More than 5,100 reports. Update Velodraft to view the full inbox.".into())
}
struct Inbox {
    store: Store,
    share: Review,
    testing: bool,
}
impl Inbox {
    fn selection(&self, a: &Value, export: bool) -> Result<Vec<Selected>> {
        let keys = ids(a)?;
        let mut batch = vec![];
        for key in keys {
            if a["owner"] == true {
                self.require_owner()?;
                let (row, payload) = remote::read_owner(&key)?;
                if !payload.ai {
                    return Err("Human-only submissions stay in the reviewer inbox.".into());
                }
                batch.push(Selected {
                    id: key,
                    created: row["created"].as_u64().unwrap_or(0),
                    state: row["state"].as_str().unwrap_or("New").to_string(),
                    payload,
                })
            } else {
                let r = self.store.read(&key)?;
                if export {
                    if (r.imported || r.sealed.is_some())
                        && !r.payload.ai
                        && a["ids"].as_array().is_some_and(|items| items.len() > 1)
                    {
                        return Err("Export a human-only report individually.".into());
                    }
                    batch.push(Selected {
                        id: key,
                        created: r.created,
                        state: "Local".into(),
                        payload: r.payload,
                    })
                } else {
                    batch.push(r.selected()?)
                }
            }
        }
        Ok(batch)
    }
    fn require_owner(&self) -> Result<()> {
        if self.testing || !remote::configured() {
            return Err("Maintainer access is unavailable on this PC.".into());
        }
        Ok(())
    }
    fn local_list(&self) -> Result<Value> {
        let (items, skipped) = self.store.list()?;
        Ok(
            json!({"items":items,"skipped":skipped,"owner":!self.testing&&remote::configured(),"alerts":self.store.alerts(None)?}),
        )
    }
    fn run(&mut self, op: &str, a: &Value, path: Option<PathBuf>) -> Result<Value> {
        let store = &self.store;
        if self.testing && matches!(op, "feedbackSend" | "feedbackRemote" | "feedbackPoll") {
            return Err("Test profiles stay offline.".into());
        }
        match op {
            "feedbackList" => self.local_list(),
            "feedbackAlerts" => Ok(json!(store.alerts(a["on"].as_bool())?)),
            "feedbackSave" => {
                let result = store.save(a)?;
                if a["id"].as_str().is_some() {
                    self.share.stop()?
                }
                Ok(result)
            }
            "feedbackRead" => store.mark_read(id(a)?),
            "feedbackImport" => match path {
                Some(path) => store.import(&path),
                None => Ok(Value::Null),
            },
            "feedbackDelete" => {
                self.share.stop()?;
                store.delete(a)
            }
            "feedbackSend" => {
                self.share.stop()?;
                store.deliver(a)
            }
            "feedbackRemote" => {
                let op = a["action"].as_str().unwrap_or("");
                if op != "status" && a["confirmed"] != true {
                    return Err("Confirm this action on the receipt.".into());
                }
                if op == "remove" {
                    self.share.stop()?
                }
                store.refresh(id(a)?, op, false)
            }
            "feedbackPoll" => {
                // At most one network operation per queue turn. Normal note, revoke
                // and review actions can run between auto-checks on a slow link.
                if !store.alerts(None)? {
                    return Ok(Value::Null);
                }
                let key = id(a)?;
                let v = store.read(key)?.summary();
                if v["sent"] != true
                    || !v["removed"].is_null()
                    || matches!(v["state"].as_str(), Some("Released" | "Closed"))
                {
                    return Ok(Value::Null);
                }
                let mut updated = store.refresh(key, "status", true)?;
                Ok(updated["report"].take())
            }
            "feedbackShare" => {
                let batch = self.selection(a, false)?;
                self.share.publish(batch)
            }
            "feedbackUnshare" => {
                self.share.stop()?;
                Ok(Value::Null)
            }
            "feedbackExport" => archive::export(self.selection(a, true)?),
            "feedbackIssue" => {
                self.require_owner()?;
                let number = a["issue"]
                    .as_u64()
                    .filter(|n| *n > 0)
                    .ok_or("Choose a linked issue.")?;
                let url =
                    format!("https://github.com/RedOctober357/velodraft-feedback/issues/{number}");
                std::process::Command::new("explorer.exe")
                    .arg(url)
                    .spawn()
                    .map_err(velodraft::storage::explain)?;
                Ok(Value::Null)
            }
            "feedbackInbox" => {
                self.require_owner()?;
                list_owner()
            }
            "feedbackInspect" => {
                self.require_owner()?;
                let (report, payload) = remote::read_owner(id(a)?)?;
                Ok(json!({"report":report,"payload":payload}))
            }
            "feedbackResolve" => {
                self.require_owner()?;
                let action = a["state"]
                    .as_str()
                    .filter(|s| known("states", s))
                    .ok_or("Select a status.")?;
                if action == "Released" {
                    github::verify_release(a["release"].as_str().unwrap_or(""))?
                }
                let out = remote::owner(
                    "set",
                    &json!({"id":id(a)?,"rev":a["rev"],"state":action,"release":a["release"],"duplicate":a["duplicate"]}),
                )?;
                Ok(out)
            }
            "feedbackErase" => {
                self.require_owner()?;
                if a["confirmed"] != true {
                    return Err("Confirm removal of the original report.".into());
                }
                self.share.stop()?;
                remote::owner("erase", &json!({"id":id(a)?,"rev":a["rev"]}))
            }
            "feedbackSync" => {
                self.require_owner()?;
                if a["confirmed"] != true {
                    return Err("Review the private tracker fields before syncing.".into());
                }
                let keys = ids(a)?;
                let _guard = store.lock()?;
                let data = list_owner()?;
                let reports: Vec<Value> = data["items"]
                    .as_array()
                    .ok_or("Refresh the inbox.")?
                    .iter()
                    .filter(|v| keys.iter().any(|id| v["id"] == *id))
                    .cloned()
                    .collect();
                if reports.len() != keys.len() {
                    return Err("Refresh the selected reports.".into());
                }
                github::sync(&reports)
            }
            _ => Err("Unknown feedback action.".into()),
        }
    }
}
type Job = (u64, String, Value, Option<PathBuf>);
pub fn start(proxy: tao::event_loop::EventLoopProxy<Ui>, testing: bool) -> mpsc::SyncSender<Job> {
    let (tx, rx) = mpsc::sync_channel::<Job>(12);
    if !testing && remote::configured() {
        let _ = std::thread::Builder::new()
            .name("feedback-retry".into())
            .spawn(github::resume_pending);
    }
    std::thread::spawn(move || {
        let mut service = Inbox {
            store: Store::system(),
            testing,
            share: Review::default(),
        };
        feedback::cleanup();
        while let Ok((n, op, args, path)) = rx.recv() {
            let response = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                service.run(&op, &args, path)
            }))
            .unwrap_or_else(|_| {
                Err("Feedback is temporarily unavailable. Your drawing is unchanged.".into())
            });
            if proxy.send_event(Ui::Reply(n, response)).is_err() {
                break;
            }
        }
    });
    tx
}
