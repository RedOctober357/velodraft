//! An offset is measured along the yoke, independently of pitch and lateral width.
//! Only a deliberate shell edit (or enabling follow) moves a saved shoulder.
use super::builtin;
use serde_json::{Value, json};

// One and a half inches exactly, in millimeters.
pub(crate) const STRATO_OD: f64 = 38.1;

fn strato(doc: &Value) -> bool {
    let hw = &doc["hardware"];
    if let Some(id) = hw["choices"]["yoke"].as_str() {
        return builtin("yoke", id).is_some_and(|row| row["bbReferenceOd"].is_number());
    }
    matches!(hw["yoke"].as_str(), Some("STRATO_MTB" | "STRATO_GRAVEL"))
}

pub(crate) fn initialize(raw: &Value, doc: &mut Value) {
    if doc["design"]["g"]["yoke"] == true && strato(doc) {
        let g = &mut doc["design"]["g"];
        g["yokeReferenceOd"] = json!(STRATO_OD);
        if raw["design"]["g"].get("yokeFollowBb").is_none() {
            g["yokeFollowBb"] = json!(true);
        }
    }
}

// Normalize binary noise from exact decimal ODs (e.g. 50.8 and 38.1).
pub(super) fn for_shell(od: f64, reference: f64) -> f64 {
    ((od - reference) * 0.5 * 1e10).round() / 1e10
}

fn match_variant(doc: &mut Value) -> bool {
    let hw = &doc["hardware"];
    let Some(id) = hw["choices"]["yoke"].as_str() else {
        return false;
    };
    let Some(old) = builtin("yoke", id) else {
        return false;
    };
    if !old["bbReferenceOd"].is_number() {
        return false;
    }
    let suffix = match doc["design"]["g"]["bbStandard"].as_str() {
        Some("BSA") => "bsa",
        Some("T47") => "t47",
        _ => return false,
    };
    let Some((family, prior)) = id.rsplit_once('-') else {
        return false;
    };
    if suffix == prior {
        return false;
    }
    let Some(new) = builtin("yoke", &format!("{family}-{suffix}")) else {
        return false;
    };
    doc["hardware"]["choices"]["yoke"] = new["id"].clone();
    // Preserve individual names, measured interfaces, approval at the other
    // ends and split datums. Loading a preset here would reset all of them.
    let name = |row: &Value| {
        format!(
            "{} {}",
            row["brand"].as_str().unwrap_or(""),
            row["title"].as_str().unwrap_or("")
        )
    };
    if let Some(joints) = doc["design"]
        .get_mut("stayJoints")
        .and_then(Value::as_array_mut)
    {
        for j in joints
            .iter_mut()
            .filter(|j| j["end"] == "B" && j["name"] == name(old))
        {
            j["name"] = json!(name(new));
        }
    }
    true
}

pub(crate) fn on_shell_edit(
    previous: &Value,
    doc: &mut Value,
    patch: &Value,
) -> Result<(), String> {
    let before = &previous["design"];
    let now = &doc["design"];
    if now["g"]["yoke"] != true || before["g"]["yoke"] != true || now["linkage"].is_object() {
        return Ok(());
    }
    let Some(old) = before["tubes"]["bb"]["h"].as_f64() else {
        return Ok(());
    };
    let Some(od) = now["tubes"]["bb"]["h"].as_f64() else {
        return Ok(());
    };
    let changed = (old - od).abs() > 1e-9;
    let standard = before["g"]["bbStandard"] != now["g"]["bbStandard"];
    let follow = now["g"]["yokeFollowBb"] == true;
    let enabled = follow && before["g"]["yokeFollowBb"] != true;
    // Installing a catalog model supplies an explicit length. Preserve that
    // choice even if a different shell designation is currently on the bike.
    let resumed = enabled && patch["g"].get("yokeLength").is_none();
    let paired = follow && (standard || resumed) && match_variant(doc);
    if !changed && !paired && !enabled {
        return Ok(());
    }
    let strato = strato(doc);
    let g = &mut doc["design"]["g"];
    let drive_only = g["yokeDs"] == true;
    let split = g["yokeSplit"] == true && !drive_only;
    let reference = if strato {
        STRATO_OD
    } else {
        g["yokeReferenceOd"].as_f64().unwrap_or(0.)
    };
    if follow && (changed || enabled) {
        for (f, length, left) in [
            ("yokeOffset", "yokeLength", false),
            ("leftYokeOffset", "leftYokeLength", true),
        ] {
            if left && !split {
                continue;
            }
            // Complete snapshots and explicit dimensions already specify a final placement.
            if patch["g"].get(f).is_some() || patch["g"].get(length).is_some() {
                continue;
            }
            let old_f = g[f].as_f64().unwrap_or(0.);
            let run = g[length]
                .as_f64()
                .ok_or("Check the installed yoke length.")?;
            let next = if reference > 0. {
                for_shell(od, reference)
            } else {
                old_f + for_shell(od, old)
            };
            if (next - old_f).abs() <= 1e-10 {
                continue;
            }
            let total = run - old_f + next;
            if total <= 0. || next.abs() > 1000. {
                return Err("The BB offset would move the shoulder past its limit. Check the yoke length or turn off Follow BB OD.".into());
            }
            g[f] = json!(next);
            g[length] = json!(total);
        }
    }
    // Direct tube edits have no g patch. A full snapshot may include approvals
    // for the old shell. A new BB fit still needs inspection in both cases.
    if (changed || paired)
        && let Some(joints) = doc["design"]
            .get_mut("stayJoints")
            .and_then(Value::as_array_mut)
    {
        for j in joints {
            if j["end"] == "B" && (!drive_only || j["id"] == "cs") {
                j["draft"] = json!(true);
            }
        }
    }
    Ok(())
}
