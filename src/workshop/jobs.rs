//! Workshop-only physical job records. Validate relationships before
//! showing a restored log or comparing an archived packet.
use super::{check, estimate, fields, flags, options, range, text, Check};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

const TUBES: &str = "tt dt st ht bb cs csL ss ssL brace cbr sbr";

fn strings<'a>(a: &'a Value, max: usize, n: usize) -> Result<Vec<&'a str>, String> {
    let list = a
        .as_array()
        .filter(|v| v.len() <= max)
        .ok_or("Check fabrication details.")?;
    list.iter()
        .map(|s| {
            s.as_str()
                .filter(|s| s.chars().count() <= n && !s.chars().any(char::is_control))
                .ok_or_else(|| "Invalid fabrication text.".to_owned())
        })
        .collect()
}
fn hex(s: &str, len: usize) -> bool {
    s.len() == len && s.bytes().all(|c| c.is_ascii_hexdigit())
}
fn packet(v: &Value) -> Check {
    fields(
        v,
        "job packet",
        "version name revision scope at sheets id pages mode layout",
    )?;
    text(v, "name", 340, true)?;
    text(v, "revision", 340, false)?;
    text(v, "scope", 340, true)?;
    options(v, "mode", "full")?;
    let sheets = strings(&v["sheets"], 5000, 64)?;
    if v["version"] != 1
        || sheets.len() < 2
        || !sheets.iter().all(|s| hex(s, 64))
        || v["pages"] != sheets.len()
        || !hex(text(v, "id", 64, true)?, 64)
        || !v["at"]
            .as_u64()
            .is_some_and(|n| n > 0 && n < 8640000000000000)
    {
        return Err("Incomplete packet fingerprint.".into());
    }
    let p = &v["layout"];
    fields(
        p,
        "job layout",
        "scope sections byTube longWraps paper margin overlap",
    )?;
    options(p, "scope", "all")?;
    flags(p, "byTube longWraps")?;
    options(p, "paper", "Letter A4 A3 Tabloid Roll")?;
    range(p, "margin", 5.0, 22.0)?;
    range(p, "overlap", 6.0, 30.0)?;
    let list = strings(&p["sections"], 64, 40)?;
    let codes="geometry spec weights wheels fit gaps arms jig cut tracker rear hardware slayer stock rack records saws mills passes contacts guides wraps strips layouts frame";
    if list.is_empty()
        || list.iter().collect::<HashSet<_>>().len() != list.len()
        || list
            .iter()
            .any(|k| !codes.split_whitespace().any(|s| s == *k))
    {
        return Err("Invalid job packet layout.".into());
    }
    Ok(())
}
pub(super) fn validate(v: &Value) -> Check {
    let mut keys = HashSet::new();
    let mut refs = HashSet::new();
    for job in v.as_array().ok_or("Check the fabrication job list.")? {
        fields(
            job,
            "fabrication job",
            "key ref project date editions entries",
        )?;
        let reference = text(job, "ref", 32, true)?.trim().to_lowercase();
        if !refs.insert(reference) || !keys.insert(text(job, "key", 160, true)?) {
            return Err("Duplicate fabrication job.".into());
        }
        text(job, "date", 30, true)?;
        text(job, "project", 100, true)?;
        let mut versions = HashMap::new();
        for setup in job["editions"]
            .as_array()
            .filter(|a| !a.is_empty())
            .ok_or("Missing job setup.")?
        {
            fields(
                setup,
                "job setup",
                "key at signature shop print record ops hardware orders paired estimate",
            )?;
            let key = text(setup, "key", 160, true)?;
            text(setup, "at", 64, true)?;
            text(setup, "signature", 64, true)?;
            flags(setup, "paired")?;
            check(
                &json!({"format":"velodraft.workshop","version":1,"shop":setup["shop"],"print":setup["print"]}),
            )?;
            packet(&setup["record"])?;
            if let Some(e) = setup.get("estimate") {
                estimate(e, None)?;
                if e["project"] != job["project"] {
                    return Err("Estimate belongs to another job.".into());
                }
            }
            fields(&setup["orders"], "first ends", TUBES)?;
            for id in setup["orders"].as_object().unwrap().keys() {
                options(&setup["orders"], id, "A B")?;
            }
            for h in setup["hardware"]
                .as_array()
                .ok_or("Check job components.")?
            {
                fields(h, "component record", "slot ref identity")?;
                text(h, "slot", 128, true)?;
                text(h, "ref", 1024, false)?;
                text(h, "identity", 100, true)?;
            }
            let mut ops = HashSet::new();
            for op in setup["ops"]
                .as_array()
                .filter(|a| !a.is_empty())
                .ok_or("Missing fabrication operations.")?
            {
                fields(op, "job operation", "id tube title details hold hash")?;
                let id = text(op, "id", 80, true)?;
                options(op, "tube", &format!("{TUBES} linkage"))?;
                if !ops.insert(id) || id.split_once('.').map(|p| p.0) != op["tube"].as_str() {
                    return Err("Invalid physical part or operation ID.".into());
                }
                text(op, "title", 320, true)?;
                text(op, "hold", 4096, false)?;
                text(op, "hash", 64, true)?;
                strings(&op["details"], 32, 4096)?;
            }
            if versions.insert(key, ops).is_some() {
                return Err("Duplicate setup in a job.".into());
            }
        }
        for e in job["entries"].as_array().ok_or("Missing job log.")? {
            fields(e, "job entry", "key at edition op state reading note")?;
            let key = text(e, "key", 160, true)?;
            text(e, "at", 64, true)?;
            text(e, "reading", 60, false)?;
            options(e, "state", "active hold rework done")?;
            text(
                e,
                "note",
                300,
                e["state"] == "hold" || e["state"] == "rework",
            )?;
            let version = text(e, "edition", 160, true)?;
            let id = text(e, "op", 80, true)?;
            if !keys.insert(key) || !versions.get(version).is_some_and(|a| a.contains(id)) {
                return Err("Job log has an unknown operation, setup or repeated entry.".into());
            }
        }
    }
    Ok(())
}
