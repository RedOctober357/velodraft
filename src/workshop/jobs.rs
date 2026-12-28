//! Workshop-only physical job records. Validate relationships before
//! showing a restored log or comparing an archived packet.
use super::{Check, check, estimate, fields, flags, options, range, text};
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};

const TUBES: &str = "tt dt st ht bb cs csL ss ssL brace cbr sbr fs fb fbL fc fcL";

// Versioned shop data can predate the separate arm log. Only accept a
// moving component with a real joint pair, its hand and an intact sequence.
fn arm_key(key: &str) -> Option<&str> {
    use crate::linkage::{Layout, members::codes};
    let (pair, side) = key.split_once('-')?;
    (matches!(side, "D" | "N")
        && [
            Layout::Horst,
            Layout::Direct,
            Layout::Twin,
            Layout::Floating,
            Layout::Six,
        ]
        .into_iter()
        .any(|layout| codes(layout).contains(&pair)))
    .then_some(pair)
}

fn arm_orders(setup: &Value, arms: &HashMap<&str, Vec<&str>>) -> Check {
    if let Some(kit) = setup.get("armKit") {
        if !kit.is_boolean() || arms.is_empty() {
            return Err("Check the moving arm guide setting.".into());
        }
    }
    if let Some(first) = setup.get("armFirst") {
        for (key, end) in first.as_object().ok_or("Check the moving arm order.")? {
            let pair = arm_key(key).ok_or("Unknown moving arm hand.")?;
            if !arms.contains_key(key.as_str())
                || !end
                    .as_str()
                    .is_some_and(|s| s == &pair[0..1] || s == &pair[1..])
            {
                return Err("Use a joint on the selected moving tube.".into());
            }
        }
    }
    for (&key, ops) in arms {
        let pair = arm_key(key).ok_or("Unknown tube in setup.")?;
        let (a, b) = pair.split_at(1);
        let (start, finish) = if setup["armFirst"][key] == b {
            (b, a)
        } else {
            (a, b)
        };
        let count = ops.len();
        if !(5..=11).contains(&count)
            || ops[0] != "identify"
            || ops[1] != "layout"
            || ops[count - 1] != "fit"
            || ops[count - 3] != format!("joint.{start}")
            || ops[count - 2] != format!("joint.{finish}")
            || ops[2..count - 3]
                .iter()
                .enumerate()
                .any(|(i, step)| *step != format!("bend.{}", i + 1))
        {
            return Err(format!("Check the bend numbers and first joint on {key}."));
        }
    }
    Ok(())
}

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
    let codes = super::PACKET_SECTIONS;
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
    // Archived operations remain valid even when their originating
    // project or the extra tube itself is no longer on this computer.
    let tubes=format!("{TUBES} {}",crate::extra::IDS.join(" "));
    let operations=format!("{tubes} linkage");
    let mut keys = HashSet::new();
    let mut refs = HashSet::new();
    for job in v.as_array().ok_or("Check the fabrication job list.")? {
        fields(
            job,
            "fabrication job",
            "key ref project date editions entries usage",
        )?;
        let reference = text(job, "ref", 32, true)?.trim().to_lowercase();
        if !refs.insert(reference) || !keys.insert(text(job, "key", 160, true)?) {
            return Err("Duplicate fabrication job.".into());
        }
        text(job, "date", 30, true)?;
        text(job, "project", 100, true)?;
        let mut versions = HashMap::new();
        let mut bills = HashMap::new();
        for setup in job["editions"]
            .as_array()
            .filter(|a| !a.is_empty())
            .ok_or("Missing job setup.")?
        {
            fields(
                setup,
                "job setup",
                "key at signature shop print record ops hardware orders paired estimate pricedAt armFirst armKit",
            )?;
            let key = text(setup, "key", 160, true)?;
            text(setup, "at", 64, true)?;
            text(setup, "signature", 64, true)?;
            flags(setup, "paired")?;
            check(
                &json!({"format":"velodraft.workshop","version":1,"shop":setup["shop"],"print":setup["print"]}),
            )?;
            packet(&setup["record"])?;
            if setup.get("pricedAt").is_some() {
                super::rates::timestamp(setup, "pricedAt")?;
                if setup["estimate"].is_null() {
                    return Err("No pinned estimate.".into());
                }
            }
            if let Some(e) = setup.get("estimate") {
                estimate(e, None)?;
                if e["project"] != job["project"] {
                    return Err("Estimate belongs to another job.".into());
                }
                // Earlier versions could pin a stale draft. Keep it readable,
                // but never post new expenses to a different revision.
                if e["revision"] == setup["record"]["revision"] {
                    for line in e["rows"].as_array().unwrap() {
                        if e["scope"] == "full" || line["group"] != "Components" {
                            bills.insert((key, text(line, "key", 256, true)?), line);
                        }
                    }
                } else if setup.get("pricedAt").is_some() {
                    return Err("A late estimate needs the same saved revision.".into());
                }
            }
            fields(&setup["orders"], "first ends", &tubes)?;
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
            let mut arms: HashMap<&str, Vec<&str>> = HashMap::new();
            for op in setup["ops"]
                .as_array()
                .filter(|a| !a.is_empty())
                .ok_or("Missing fabrication operations.")?
            {
                fields(op, "job operation", "id tube title details hold hash")?;
                let id = text(op, "id", 80, true)?;
                let tube = text(op, "tube", 12, true)?;
                if arm_key(tube).is_some() {
                    arms.entry(tube)
                        .or_default()
                        .push(id.split_once('.').ok_or("Missing arm step.")?.1);
                } else {
                    options(op, "tube", &operations)?;
                }
                if !ops.insert(id) || id.split_once('.').map(|p| p.0) != op["tube"].as_str() {
                    return Err("Invalid physical part or operation ID.".into());
                }
                text(op, "title", 320, true)?;
                text(op, "hold", 4096, false)?;
                text(op, "hash", 64, true)?;
                strings(&op["details"], 32, 4096)?;
            }
            arm_orders(setup, &arms)?;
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
        if let Some(log) = job.get("usage") {
            let mut filled = HashSet::new();
            for e in log.as_array().ok_or("Check the job cost history.")? {
                fields(
                    e,
                    "recorded job cost",
                    "key at edition line identity unit qty rate source note planned",
                )?;
                if !keys.insert(text(e, "key", 160, true)?) {
                    return Err("Duplicate job cost entry.".into());
                }
                super::rates::timestamp(e, "at")?;
                let version = text(e, "edition", 160, true)?;
                let id = text(e, "line", 256, true)?;
                let l = bills
                    .get(&(version, id))
                    .ok_or("Cost belongs to an unknown setup or item.")?;
                flags(e, "?planned")?;
                if e["identity"] != l["identity"]
                    || e["unit"] != l["unit"]
                    || ["qty", "rate", "source", "note"]
                        .iter()
                        .any(|k| e.get(*k).is_none())
                {
                    return Err("Cost details do not match this item.".into());
                }
                text(e, "source", 1000, false)?;
                text(e, "note", 300, e["qty"].is_null())?;
                if e["qty"].is_null() {
                    if e["planned"] == true
                        || !e["rate"].is_null()
                        || !filled.remove(&(version, id))
                    {
                        return Err("Only a recorded job cost can be cleared.".into());
                    }
                } else {
                    let qty = super::minor(e, "qty", 1_000_000_000)?;
                    if qty > 0 || !e["rate"].is_null() || e["planned"] == true {
                        super::minor(e, "rate", 1_000_000_000)?;
                    }
                    if e["planned"] == true && l["rate"] != e["rate"] {
                        return Err("The planned rate differs from the saved setup.".into());
                    }
                    filled.insert((version, id));
                }
            }
        }
    }
    Ok(())
}
