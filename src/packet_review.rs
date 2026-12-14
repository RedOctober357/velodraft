//! A short-lived, opt-in checklist for one desktop print preview.
//! This uses a separate lease from live design sharing. Only fixed codes,
//! booleans and page numbers cross this boundary. Never copy a Sheet, a
//! print history, a shop record or the text of an issue into the exchange.
use crate::storage::{data_dir, save_json, unique};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::LazyLock,
    time::{Duration, SystemTime},
};

type Result<T> = std::result::Result<T, String>;
const INACTIVE: &str = "No active packet with that code. Open Print & export → Workshop packet → Packet check and select Share checks with AI. Leave the preview open.";
const BAD: &str =
    "Unrecognized packet checks. Reopen the preview in a compatible Velodraft version.";
const TTL: Duration = Duration::from_secs(45);
const MAX_BYTES: u64 = 2 * 1024 * 1024;
static CODES: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../ui/print/packetCodes.json")).expect("Checklist codes")
});

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Block {
    first: u32,
    last: u32,
    section: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    part: Option<String>,
    scale: String,
    orientation: String,
    included: bool,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Check {
    page: u32,
    status: String,
    topic: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    part: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    end: Option<String>,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    version: u32,
    paper: String,
    scope: String,
    mode: String,
    portrait: String,
    landscape: String,
    checks: Vec<Check>,
    blocks: Vec<Block>,
}

fn known(group: &str, code: &str) -> bool {
    CODES[group].get(code).is_some_and(Value::is_string)
}
fn part(code: &Option<String>) -> bool {
    code.as_ref().is_none_or(|s| known("parts", s))
}
fn unit(ok: bool) -> Result<()> {
    if ok { Ok(()) } else { Err(BAD.into()) }
}
impl Block {
    fn len(&self) -> u32 {
        self.last - self.first + 1
    }
}
impl Manifest {
    fn selected(&self) -> u32 {
        self.blocks
            .iter()
            .filter(|b| b.included)
            .map(Block::len)
            .sum()
    }
    fn pages(&self) -> u32 {
        self.blocks.last().map_or(0, |b| b.last)
    }
    fn validate(&self) -> Result<()> {
        unit(
            self.version == 1
                && matches!(
                    self.paper.as_str(),
                    "Letter" | "A4" | "A3" | "Tabloid" | "Roll"
                ),
        )?;
        unit(
            known("parts", &self.scope) || matches!(self.scope.as_str(), "all" | "main" | "stays"),
        )?;
        unit(!self.blocks.is_empty() && self.blocks.len() <= 6000 && self.checks.len() <= 5000)?;
        let mut next = 1;
        for b in &self.blocks {
            unit(
                b.first == next
                    && b.first <= b.last
                    && b.last <= 100_000
                    && known("sections", &b.section)
                    && part(&b.part),
            )?;
            unit(
                matches!(b.scale.as_str(), "reference" | "gauge" | "actual")
                    && matches!(b.orientation.as_str(), "portrait" | "landscape"),
            )?;
            unit(
                (b.section == "printer") == (b.scale == "gauge")
                    && (b.section == "contents") == (b.first == 1),
            )?;
            if self.mode == "partial" && !b.included {
                unit(b.scale == "actual")?
            }
            next = b.last + 1;
        }
        unit(self.blocks[0].last == 1)?;
        let n = self.selected();
        unit(
            n > 0
                && match self.mode.as_str() {
                    "complete" => n == self.pages(),
                    "partial" => n < self.pages(),
                    "one" => n == 1,
                    _ => false,
                },
        )?;
        for (dir, state) in [("portrait", &self.portrait), ("landscape", &self.landscape)] {
            let used = self
                .blocks
                .iter()
                .any(|b| b.included && b.orientation == dir && b.scale != "reference");
            unit(if used {
                matches!(
                    state.as_str(),
                    "noProfile" | "changed" | "missing" | "different" | "recorded"
                )
            } else {
                state == "unused"
            })?;
        }
        let review_end = self
            .blocks
            .iter()
            .take_while(|b| matches!(b.section.as_str(), "contents" | "review"))
            .last()
            .unwrap()
            .last;
        for c in &self.checks {
            unit(c.page > 0 && c.page <= review_end && known("topics", &c.topic) && part(&c.part))?;
            unit(c.end.as_deref().is_none_or(|v| matches!(v, "A" | "B")))?;
            unit(matches!(
                c.status.as_str(),
                "HOLD" | "Omitted" | "Review" | "Estimate" | "Import" | "End wraps"
            ))?;
        }
        Ok(())
    }
    fn report(&self, ticket: &str, offset: usize, limit: usize) -> Value {
        let count = |status: &str| self.checks.iter().filter(|c| c.status == status).count();
        let holds = count("HOLD");
        let omissions = count("Omitted");
        let n = self.selected();
        let bad_scale = |v: &str| matches!(v, "different" | "changed");
        let flagged = bad_scale(&self.portrait) || bad_scale(&self.landscape);
        let sizes = |k: &str| {
            self.blocks
                .iter()
                .filter(|b| b.included && b.scale == k)
                .map(Block::len)
                .sum::<u32>()
        };
        let actual = sizes("actual");
        let gauges = sizes("gauge");
        let has = |dir: &str, scale: &str| {
            self.blocks
                .iter()
                .any(|b| b.included && b.orientation == dir && b.scale == scale)
        };
        let missing_tests = ["portrait", "landscape"]
            .into_iter()
            .filter(|d| has(d, "actual") && !has(d, "gauge"))
            .collect::<Vec<_>>();
        let summary = if holds > 0 {
            "HOLD"
        } else if omissions > 0
            || self.mode != "complete"
            || flagged
            || !missing_tests.is_empty()
            || !self.checks.is_empty()
        {
            "Review"
        } else {
            "Physical verification required"
        };
        let mut tasks = Vec::new();
        if holds > 0 {
            tasks.push("Stop on the affected parts. Resolve holds in Velodraft before relying on those setups.")
        }
        if omissions > 0 {
            tasks.push("Check omitted sheets and guide files. The remaining sheets may not cover the operation.")
        }
        if self.mode == "one" {
            tasks.push(
                "Only one sheet is selected. Check all holds in the full preview before using it.",
            )
        }
        if self.mode == "partial" {
            tasks.push("Tiles are excluded. Match the preview numbers and registration marks to a complete set.")
        }
        if flagged {
            tasks.push("The saved print check differs or refers to another page setup. Retest the affected orientation.")
        }
        if !missing_tests.is_empty() {
            tasks
                .push("At least one orientation lacks a printer test sheet. Print a separate size check first.")
        }
        if actual > 0 || gauges > 0 {
            tasks.push("Print at actual size. Measure both 100 mm axes on this print for each orientation used. A saved reading does not verify this print.")
        }
        tasks.push("Check the current revision, physical stock, part hand and fixtures. Keep the operator responsible for completing physical work.");
        let mut ranges = vec![];
        let mut page = 1;
        let mut out = std::collections::BTreeMap::new();
        for (i, b) in self.blocks.iter().enumerate() {
            let mut dest = None;
            if b.included {
                dest = Some([page, page + b.len() - 1]);
                if matches!(b.section.as_str(), "review" | "contents") {
                    for j in b.first..=b.last {
                        out.insert(j, page + j - b.first);
                    }
                }
                page += b.len()
            }
            if i >= offset && i < offset + limit {
                ranges.push(json!({"section":CODES["sections"][&b.section],"part":part_name(&b.part),
                    "preview":[b.first,b.last],"output":dest,"scale":b.scale,"orientation":b.orientation}));
            }
        }
        let rows=self.checks.iter().enumerate().skip(offset).take(limit).map(|(i,c)|json!({
            "index":i+1,"previewPage":c.page,"outputPage":out.get(&c.page),"status":c.status,
            "part":part_name(&c.part),"end":c.end,"topic":c.topic,"action":CODES["topics"][&c.topic]
        })).collect::<Vec<_>>();
        let next =
            (offset + limit < self.blocks.len().max(self.checks.len())).then_some(offset + limit);
        json!({"ticket":ticket,"status":summary,"mode":self.mode,"scope":self.scope,"paper":self.paper,
         "previewSheets":self.pages(),"outputSheets":n,"excluded":self.pages()-n,
         "printer":{"actualSizeSheets":actual,"testSheets":gauges,"missingTestOrientations":missing_tests,"portrait":self.portrait,"landscape":self.landscape,
          "meaning":"Recorded means a prior reading. No profile, changed, missing and different each need a new test. Unused means no actual-size sheets selected in that orientation."},
         "totals":{"checks":self.checks.len(),"holds":holds,"omitted":omissions,"toReview":self.checks.len()-holds-omissions,"ranges":self.blocks.len()},
         "checks":rows,"sections":ranges,"nextOffset":next,"actions":tasks,
         "limits":"This anonymous checklist describes a live preview only. Saving and fabrication require separate actions. Page numbers start at 1. Null output means excluded. Checks cover the preview, even on a partial reprint. Ask the user to review the local wording. No design, price, completion or free text is shared by this tool."})
    }
}
fn part_name(p: &Option<String>) -> Option<&'static str> {
    p.as_ref().and_then(|v| CODES["parts"][v].as_str())
}
fn folder() -> PathBuf {
    data_dir().join("Packet checks")
}
fn valid_id(id: &str) -> bool {
    let Some((pid, t)) = id.split_once('-') else {
        return false;
    };
    !pid.is_empty()
        && pid.len() <= 8
        && (12..=32).contains(&t.len())
        && pid.bytes().chain(t.bytes()).all(|c| c.is_ascii_hexdigit())
}
fn path(root: &Path, id: &str) -> Result<PathBuf> {
    if !valid_id(id) {
        return Err("Use the packet ticket shown in the print preview.".into());
    }
    Ok(root.join(format!("{id}.review")))
}
fn read(p: &Path) -> Result<Manifest> {
    let meta = p.symlink_metadata().map_err(|_| INACTIVE)?;
    unit(meta.file_type().is_file() && meta.len() <= MAX_BYTES)?;
    if !meta
        .modified()
        .ok()
        .and_then(|v| v.elapsed().ok())
        .is_some_and(|age| age < TTL)
    {
        return Err(INACTIVE.into());
    }
    let data = fs::read(p).map_err(|_| INACTIVE)?;
    let summary: Manifest = serde_json::from_slice(&data).map_err(|_| BAD)?;
    summary.validate()?;
    Ok(summary)
}

/// The desktop alone owns its lease. A late cleanup from an older preview
/// cannot cancel a later one, nor can an expired ticket be resumed.
#[derive(Default)]
pub struct Lease {
    active: Option<(String, PathBuf)>,
}
impl Lease {
    pub fn publish(&mut self, data: &Value) -> Result<Value> {
        self.start(&folder(), data)
    }
    fn start(&mut self, root: &Path, data: &Value) -> Result<Value> {
        self.close();
        let view: Manifest = serde_json::from_value(data.clone()).map_err(|_| BAD)?;
        view.validate()?;
        let id = unique();
        let file = path(root, &id)?;
        let sanitized = json!(view);
        unit(sanitized.to_string().len() <= MAX_BYTES as usize)?;
        save_json(&file, &sanitized, false)
            .map_err(|_| "Unable to share these checks on this computer.")?;
        self.active = Some((id.clone(), file));
        Ok(json!({"ticket":id}))
    }
    pub fn renew(&self, id: &str) -> Result<()> {
        let (_, file) = self
            .active
            .as_ref()
            .filter(|(key, _)| key == id)
            .ok_or(INACTIVE)?;
        read(file)?;
        fs::File::options()
            .write(true)
            .open(file)
            .and_then(|f| f.set_modified(SystemTime::now()))
            .map_err(|_| INACTIVE.into())
    }
    pub fn revoke(&mut self, id: &str) {
        if self.active.as_ref().is_some_and(|(key, _)| key == id) {
            self.close()
        }
    }
    pub fn close(&mut self) {
        if let Some((_, p)) = self.active.take() {
            let _ = fs::remove_file(p);
        }
    }
}
impl Drop for Lease {
    fn drop(&mut self) {
        self.close()
    }
}
pub fn review(args: &Value) -> Result<Value> {
    lookup(&folder(), args)
}
fn lookup(root: &Path, args: &Value) -> Result<Value> {
    let props = args.as_object().ok_or(BAD)?;
    if props
        .keys()
        .any(|k| !matches!(k.as_str(), "ticket" | "offset" | "limit"))
    {
        return Err(
            "Only ticket, offset and limit are available. No document or file access.".into(),
        );
    }
    let offset = args
        .get("offset")
        .map_or(Some(0), Value::as_u64)
        .filter(|n| *n <= 6000)
        .ok_or("Use an offset from 0 to 6000.")? as usize;
    let limit = args
        .get("limit")
        .map_or(Some(50), Value::as_u64)
        .filter(|n| (1..=100).contains(n))
        .ok_or("Use 1 to 100 rows per list.")? as usize;
    if let Some(id) = args.get("ticket") {
        let key = id.as_str().ok_or(INACTIVE)?;
        return Ok(read(&path(root, key)?)?.report(key, offset, limit));
    }
    let mut live = vec![];
    for f in fs::read_dir(root).into_iter().flatten().flatten() {
        let p = f.path();
        if p.extension().and_then(|e| e.to_str()) != Some("review") {
            continue;
        }
        let Some(id) = p
            .file_stem()
            .and_then(|n| n.to_str())
            .filter(|s| valid_id(s))
        else {
            continue;
        };
        if let Ok(r) = read(&p) {
            live.push((id.to_string(), r))
        }
    }
    match live.len() {
        0 => Err(INACTIVE.into()),
        1 => Ok(live[0].1.report(&live[0].0, offset, limit)),
        _ => Ok(
            json!({"select":"Several print previews are shared. Choose the matching ticket shown in Velodraft.","tickets":live.iter().map(|(s,_)|s).collect::<Vec<_>>()}),
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> Value {
        json!({"version":1,"scope":"stays","paper":"A4","mode":"partial",
        "portrait":"different","landscape":"unused",
        "checks":[{"page":2,"part":"csL","topic":"contour","status":"HOLD","end":"B"},
                  {"page":2,"part":"csL","topic":"wrap","status":"Omitted"}],
        "blocks":[
         {"first":1,"last":1,"section":"contents","scale":"reference","orientation":"portrait","included":true},
         {"first":2,"last":2,"section":"review","scale":"reference","orientation":"portrait","included":true},
         {"first":3,"last":3,"section":"printer","scale":"gauge","orientation":"portrait","included":true},
         {"first":4,"last":6,"section":"wrap","part":"cs","scale":"actual","orientation":"portrait","included":true},
         {"first":7,"last":8,"section":"wrap","part":"cs","scale":"actual","orientation":"portrait","included":false},
         {"first":9,"last":11,"section":"art","part":"csL","scale":"actual","orientation":"portrait","included":true}
        ]})
    }
    #[test]
    fn live_renumbering_lifecycle_and_no_stale_reuse() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let mut a = Lease::default();
        let mut b = Lease::default();
        let no = json!({});
        assert!(lookup(root, &no).is_err());
        let id = a.start(root, &fixture()).unwrap();
        let r = lookup(root, &no).unwrap();
        assert_eq!(r["previewSheets"], 11);
        assert_eq!(r["outputSheets"], 9);
        assert_eq!(r["sections"][4]["output"], Value::Null);
        assert_eq!(r["sections"][5]["output"], json!([7, 9]));
        assert_eq!(r["checks"][0]["part"], "Non-drive chainstay");
        assert_eq!(r["totals"]["omitted"], 1);
        assert_eq!(r["status"], "HOLD");
        let second = b.start(root, &fixture()).unwrap();
        assert_eq!(
            lookup(root, &no).unwrap()["tickets"]
                .as_array()
                .unwrap()
                .len(),
            2
        );
        let test = lookup(
            root,
            &json!({"ticket":second["ticket"],"limit":1,"offset":1}),
        )
        .unwrap();
        assert_eq!(test["nextOffset"], 2);
        assert_eq!(test["checks"][0]["topic"], "wrap");
        drop(b);
        assert!(lookup(root, &second).is_err());
        let next = a.start(root, &fixture()).unwrap();
        let old = id["ticket"].as_str().unwrap();
        a.revoke(old);
        assert!(lookup(root, &id).is_err());
        assert!(a.renew(old).is_err());
        let token = next["ticket"].as_str().unwrap();
        a.renew(token).unwrap();
        assert_eq!(lookup(root, &no).unwrap()["ticket"], token);
        let file = path(root, token).unwrap();
        fs::File::options()
            .write(true)
            .open(&file)
            .unwrap()
            .set_modified(SystemTime::now() - TTL - Duration::from_secs(1))
            .unwrap();
        assert!(lookup(root, &next).is_err());
        assert!(a.renew(token).is_err());
        assert!(lookup(root, &no).is_err());
        a.revoke(token);
        assert!(!file.exists());
    }

    #[test]
    fn closed_vocabulary_rejects_private_text_and_inconsistent_ranges() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let mut a = Lease::default();
        for (path, val) in [
            ("/scope", json!("customer name")),
            ("/checks/1/part", json!("123 private")),
            ("/checks/0/topic", json!("private note")),
            ("/checks/0/end", json!("other")),
            ("/checks/0/page", json!(3)),
            ("/blocks/2/section", json!("custom title")),
            ("/blocks/0/first", json!(2)),
            ("/blocks/2/last", json!(500)),
            ("/portrait", json!("unused")),
            ("/mode", json!("complete")),
            ("/landscape", json!("changed")),
            ("/version", json!(2)),
        ] {
            let mut v = fixture();
            *v.pointer_mut(path).unwrap() = val;
            let err = a.start(root, &v).unwrap_err();
            assert!(!err.contains("private"));
        }
        let mut v = fixture();
        v["checks"][1]["cost"] = json!(900);
        assert!(a.start(root, &v).is_err());
        let r = a.start(root, &fixture()).unwrap();
        let ticket = r["ticket"].as_str().unwrap();
        let mut bad = fixture();
        bad["blocks"][0]["description"] = json!("private history");
        save_json(&path(root, ticket).unwrap(), &bad, true).unwrap();
        assert!(lookup(root, &r).is_err());
        assert!(lookup(root, &json!({})).is_err());
        for arg in [
            json!({"ticket":"../x"}),
            json!({"offset":-1}),
            json!({"limit":101}),
            json!({"complete":true}),
        ] {
            assert!(lookup(root, &arg).is_err());
        }
    }
}
