use super::*;
use std::{
    fs,
    path::{Path, PathBuf},
};
use velodraft::storage::{explain, read_json, save_json};
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(deny_unknown_fields)]
pub(super) struct Receipt {
    pub id: String,
    pub created: u64,
    pub updated: u64,
    pub state: String,
    pub release: Option<String>,
    pub removed: Option<u64>,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Local {
    pub id: String,
    pub rev: u64,
    pub created: u64,
    pub changed: u64,
    pub payload: Payload,
    pub sealed: Option<String>,
    pub remote: Option<Receipt>,
    pub unread: bool,
    #[serde(default)]
    pub imported: bool,
    // A saved draft can keep a human-only choice without granting any
    // new permission in a locally exported or remotely delivered payload.
    #[serde(default, skip_serializing_if="Option::is_none")]
    pub draft_review: Option<bool>,
}
impl Local {
    pub fn summary(&self) -> Value {
        let r = self.remote.as_ref();
        let state = r
            .map(|v| v.state.as_str())
            .unwrap_or(if self.sealed.is_some() {
                "Unconfirmed"
            } else {
                "Local"
            });
        json!({"id":self.id,"rev":self.rev,"created":self.created,"updated":self.changed,"kind":self.payload.kind,"area":self.payload.context.as_ref().map(|c|c.area.as_str()).unwrap_or(""),
   "version":self.payload.version,"priority":self.payload.priority,"state":state,"ai":self.review_allowed(),
   "picture":self.payload.image.is_some(),"sent":r.is_some(),"pending":self.sealed.is_some()&&r.is_none(),"unread":self.unread,
   "sender":self.payload.sender,"preview":self.payload.note.chars().take(116).collect::<String>(),"removed":r.and_then(|v|v.removed),"release":r.and_then(|v|v.release.clone()),"imported":self.imported})
    }
    pub fn view(&self) -> Value {
        json!({"report":self.summary(),"payload":self.payload})
    }
    fn new(payload: Payload, imported: bool) -> Result<Self> {
        let now = millis();
        Ok(Self {
            id: remote::hex(&remote::random::<16>()?),
            rev: 1,
            created: now,
            changed: now,
            payload,
            sealed: None,
            remote: None,
            unread: false,
            imported,
            draft_review: None,
        })
    }
    pub fn check(&self, a: &Value) -> Result<()> {
        if a["rev"].as_u64() != Some(self.rev) {
            Err("This note changed in another view. Reopen it before continuing.".into())
        } else {
            Ok(())
        }
    }
    pub fn review_allowed(&self) -> bool {
        if self.sealed.is_none() && !self.imported {
            self.draft_review.unwrap_or(true)
        } else {
            self.payload.ai
        }
    }
    pub fn selected(self) -> Result<Selected> {
        let allowed = self.review_allowed();
        let mut payload = self.payload;
        payload.ai = allowed;
        if !payload.ai {
            return Err("This report was marked human review only.".into());
        }
        if self.remote.as_ref().is_some_and(|r| r.removed.is_some()) {
            return Err(
                "The hosted copy was removed. Use a fresh local note for a new review.".into(),
            );
        }
        Ok(Selected {
            id: self.id,
            created: self.created,
            state: self.remote.map(|r| r.state).unwrap_or("Local".into()),
            payload,
        })
    }
    pub fn apply(&mut self, new: Receipt, notify: bool) -> bool {
        if self.remote.as_ref() == Some(&new) {
            return false;
        }
        self.changed = millis();
        self.rev += 1;
        self.unread = notify
            && self
                .remote
                .as_ref()
                .is_none_or(|v| v.state != new.state || v.release != new.release);
        self.remote = Some(new);
        true
    }
}
pub(super) struct Store {
    pub root: PathBuf,
}
impl Store {
    pub fn system() -> Self {
        Self {
            root: velodraft::storage::data_dir().join("Feedback"),
        }
    }
    fn folder(&self) -> PathBuf {
        self.root.join("Notes")
    }
    fn filename(&self, id: &str) -> Result<PathBuf> {
        if !valid_id(id) {
            return Err("Select a feedback note.".into());
        }
        let file = self.folder().join(format!("{id}.json"));
        if file.is_symlink() || self.folder().is_symlink() || self.root.is_symlink() {
            return Err("Use the original feedback folder.".into());
        }
        Ok(file)
    }
    pub fn lock(&self) -> Result<fs::File> {
        if self.root.is_symlink() {
            return Err("Use the original feedback folder.".into());
        }
        fs::create_dir_all(&self.root).map_err(explain)?;
        let file = fs::OpenOptions::new()
            .create(true)
            .read(true)
            .write(true)
            .truncate(false)
            .open(self.root.join("inbox.lock"))
            .map_err(explain)?;
        file.try_lock()
            .map_err(|_| "Another Velodraft window is updating feedback. Try again.")?;
        Ok(file)
    }
    pub fn read(&self, id: &str) -> Result<Local> {
        let path = self.filename(id)?;
        if !fs::metadata(&path).is_ok_and(|m| m.is_file() && m.len() <= 2_200_000) {
            return Err("The note is missing or too large.".into());
        }
        let r: Local = serde_json::from_value(read_json(&path)?)
            .map_err(|_| "This note requires a compatible Velodraft version.")?;
        if r.id != id
            || r.remote
                .as_ref()
                .is_some_and(|v| v.id != id || !known("states", &v.state))
        {
            return Err("Inconsistent note identifier.".into());
        }
        r.payload.validate()?;
        Ok(r)
    }
    pub fn write(&self, r: &Local, new: bool) -> Result<()> {
        save_json(&self.filename(&r.id)?, &json!(r), !new)
    }
    pub fn list(&self) -> Result<(Vec<Value>, usize)> {
        let mut items = vec![];
        let mut skipped = 0;
        let dir = self.folder();
        if dir.is_dir() {
            if dir.is_symlink() {
                return Err("Use the original feedback folder.".into());
            }
            for entry in fs::read_dir(dir).map_err(explain)?.flatten() {
                let path = entry.path();
                if path.extension().is_some_and(|s| s == "json")
                    && let Some(id) = path
                        .file_stem()
                        .and_then(|s| s.to_str())
                        .filter(|s| valid_id(s))
                {
                    match self.read(id) {
                        Ok(r) => items.push(r.summary()),
                        Err(_) => skipped += 1,
                    }
                }
            }
        }
        items.sort_by_key(|v| std::cmp::Reverse(v["updated"].as_u64()));
        Ok((items, skipped))
    }
    pub fn save(&self, a: &Value) -> Result<Value> {
        let mut p: Payload = serde_json::from_value(a["payload"].clone())
            .map_err(|_| "Check the note and screen details.")?;
        p.sender = p.sender.trim().into();
        p.note = p.note.trim().into();
        p.expected = p.expected.trim().into();
        p.version = env!("CARGO_PKG_VERSION").into();
        picture::normalize(&mut p)?;
        let _guard = self.lock()?;
        let (mut draft, new) = if let Some(id) = a["id"].as_str() {
            let mut v = self.read(id)?;
            v.check(a)?;
            if v.sealed.is_some() || v.imported {
                return Err("This note is read-only. Start a new note instead.".into());
            }
            // Keep the build where the behavior was recorded, even after updating.
            p.version.clone_from(&v.payload.version);
            v.payload = p;
            v.rev += 1;
            v.changed = millis();
            (v, false)
        } else {
            (Local::new(p, false)?, true)
        };
        if let Some(review) = a["review"].as_bool() {
            draft.draft_review = if review { None } else { Some(false) };
        }
        if draft.draft_review == Some(false) { draft.payload.ai = false; }
        self.write(&draft, new)?;
        Ok(draft.view())
    }
    pub fn import(&self, path: &Path) -> Result<Value> {
        let payload = super::archive::read(path)?;
        let record = Local::new(payload, true)?;
        let _guard = self.lock()?;
        self.write(&record, true)?;
        Ok(record.view())
    }
    pub fn delete(&self, a: &Value) -> Result<Value> {
        let _guard = self.lock()?;
        let r = self.read(id(a)?)?;
        r.check(a)?;
        if a["confirmed"] != true {
            return Err("Confirm removal of this local copy.".into());
        }
        fs::remove_file(self.filename(&r.id)?).map_err(explain)?;
        Ok(Value::Null)
    }
    pub fn mark_read(&self, id: &str) -> Result<Value> {
        let _guard = self.lock()?;
        let mut r = self.read(id)?;
        if r.unread {
            r.unread = false;
            r.rev += 1;
            self.write(&r, false)?
        }
        Ok(r.view())
    }
    pub fn deliver(&self, a: &Value) -> Result<Value> {
        let _guard = self.lock()?;
        let mut r = self.read(id(a)?)?;
        r.check(a)?;
        if r.imported || a["confirmed"] != true || r.remote.is_some() {
            return Err("Review a local note before sending.".into());
        }
        if r.sealed.is_none() {
            r.draft_review = None;
            r.sealed = Some(remote::new_receipt()?);
            r.rev += 1;
            r.changed = millis();
            // Commit the exact approved copy and its protected receipt before touching the network.
            self.write(&r, false)?;
        }
        let remote = remote::send(&r)?;
        r.apply(remote, false);
        self.write(&r, false)?;
        Ok(r.view())
    }
    pub fn refresh(&self, id: &str, op: &str, notify: bool) -> Result<Value> {
        let r = self.read(id)?;
        if r.remote.is_none() {
            return Err("This note has no confirmed receipt.".into());
        }
        let latest = remote::update(&r, op)?;
        let _guard = self.lock()?;
        let mut current = self.read(id)?;
        if current.remote == r.remote && current.apply(latest, notify) {
            self.write(&current, false)?
        }
        Ok(current.view())
    }
    pub fn alerts(&self, on: Option<bool>) -> Result<bool> {
        let path = self.root.join("notifications.json");
        if let Some(value) = on {
            save_json(&path, &json!({"on":value}), true)?
        }
        Ok(read_json(&path).ok().is_some_and(|v| v["on"] == true))
    }
}
