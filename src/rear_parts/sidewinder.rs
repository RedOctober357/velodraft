//! Register a one-piece yoke to the BB. The seat is a cylinder parallel to
//! the spindle. The turned end is square to that spindle even on a bent stay.
use super::{builtin, joint, n};
use crate::{connections, math::*, model::Design, project};
use serde_json::{Value, json};

fn catalog(id: &str) -> Option<&'static Value> {
    builtin("yoke", id).filter(|row| row["sidewinder"] == true)
}

fn imported(code: &str) -> Option<&'static Value> {
    let suffix = code.strip_prefix("COBRA_SIDEWINDER_V")?;
    catalog(&format!("cobra-v{suffix}"))
}

/// Keep the solve-only input usable by the editor, exports and stdio clients.
/// The project owns the choice. Never infer it from a builder's joint name.
pub fn sync(doc: &mut Value) {
    let enabled = doc["design"]["g"]["yoke"] == true;
    let hw = &mut doc["hardware"];
    let row = if enabled {
        if let Some(id) = hw["choices"]["yoke"].as_str() {
            catalog(id)
        } else {
            hw["yoke"].as_str().and_then(imported)
        }
    } else {
        None
    };
    if let Some(row) = row {
        if !hw["choices"].is_object() {
            hw["choices"] = json!({})
        }
        hw["choices"]["yoke"] = row["id"].clone();
        doc["design"]["yokeModel"] = row["id"].clone();
    } else if let Some(data) = doc["design"].as_object_mut() {
        data.remove("yokeModel");
    }
}

pub fn from_drawing(d: &mut Design, hardware: &mut Value, pair: bool, notes: &mut Vec<String>) {
    if !d.g.yoke {
        return;
    }
    let Some(row) = hardware["yoke"].as_str().and_then(imported) else {
        return;
    };
    d.yoke_model = row["id"].as_str().map(str::to_owned);
    hardware["choices"]["yoke"] = row["id"].clone();
    d.g.yoke_ds = !pair;
    // Keep the file's X, F, E and Z (including split locations). No movement
    // of a saved shoulder to agree with a different revision of a drawing.
    for id in if pair {
        &["cs", "csL"][..]
    } else {
        &["cs"][..]
    } {
        if let Ok(j) = serde_json::from_value(joint(row, id, true)) {
            d.stay_joints.push(j);
        }
    }
    notes.push("Sidewinder shoulder positions retained. Verify each BB miter, plug and stay direction in Hardware fit.".into());
}

pub fn part(d: &Design) -> Option<&'static Value> {
    d.g.yoke.then_some(())?;
    catalog(d.yoke_model.as_deref()?)
}

/// Switch between a single arm and a pair without overwriting measured
/// hardware. Removing an arm just makes its contact inactive.
pub fn change_sides(previous: &Value, doc: &mut Value) -> Result<(), String> {
    let Some(id) = previous["design"]["yokeModel"].as_str() else {
        return Ok(());
    };
    let Some(row) = catalog(id) else {
        return Ok(());
    };
    let d = &doc["design"];
    if doc["hardware"]["choices"]["yoke"] != id
        || d["g"]["yoke"] != true
        || d["g"]["yokeDs"] != false
        || previous["design"]["g"]["yokeDs"] != true
    {
        return Ok(());
    }
    if id == "cobra-v19" {
        return Err("The offset V19 is drive side only.".into());
    }
    let mut contacts = d["stayJoints"].as_array().cloned().unwrap_or_default();
    if !contacts.iter().any(|j| j["id"] == "csL" && j["end"] == "B") {
        contacts.push(joint(row, "csL", true));
        doc["design"]["stayJoints"] = json!(contacts);
    }
    Ok(())
}

/// New stock starts at F = 0. Aim the plug line at the actual dropout
/// landing, then register the pitch to the shell so moving the dropouts
/// cannot change the orientation of a part already fitted in the jig.
pub fn register(doc: &Value, row: &Value, g: &mut Value) -> Result<(), String> {
    let rise = n(row, "rise", 0.);
    let s = project::solve_doc(doc)?;
    if let Some(cs) = s.tubes.get("cs") {
        let a = s.p.get("csReferenceA").unwrap_or(&cs.a).side();
        let pitch = a.y.atan2(-a.x) - (rise / a.len().max(1.)).clamp(-1., 1.).asin();
        g["yokePitch"] = json!(pitch.to_degrees());
        g["yokeFixed"] = json!(true);
    }
    g["yokeOffset"] = json!(0.);
    g["yokeRise"] = json!(rise);
    Ok(())
}

/// Decompose the *saved* shoulder into a run and an offset normal to the
/// plug. For example, the V19 axis is 6 mm below the BB, even on older files
/// that recorded only the diagonal distance to the shoulder.
pub fn direction(row: &Value, shoulder: V) -> V {
    let v = shoulder.side();
    let rise = n(row, "rise", 0.);
    let sin = (rise / v.len().max(1e-9)).clamp(-1., 1.);
    let u = v.norm();
    u * leg(1., sin) + u.perp() * sin
}

pub fn stock(d: &Design, j: &connections::Joint) -> Option<&'static Value> {
    if j.end != "B" || j.kind != connections::Kind::Plug {
        return None;
    }
    part(d)
}

pub fn verify(
    d: &Design,
    row: &Value,
    j: &connections::Joint,
    stop: V,
    holds: &mut Vec<String>,
    notes: &mut Vec<String>,
) {
    let left = j.id == "csL" && d.g.yoke_split;
    let f = if left {
        d.g.left_yoke_offset
    } else {
        d.g.yoke_offset
    };
    let a = direction(row, stop);
    let distance = stop.dot(a);
    let nominal = row["shellOD"].as_f64();
    if let Some(od) = j.bb_miter_od.or(nominal) {
        let shell = d.tubes["bb"].h;
        let kind = if j.bb_miter_od.is_some() {
            "Measured"
        } else {
            "Stock"
        };
        let half = n(row, "tube", 0.) * 0.5 + n(row, "rise", 0.).abs();
        if od / 2. <= half || distance <= od / 2. {
            holds.push("The BB cut cannot fit the web height or shoulder station.".into());
        } else if nominal.is_none() && f > leg(od / 2., half) + 1e-5 {
            holds.push("The front of the blank falls short of the shell cut. Check F and the shoulder distance.".into());
        }
        if j.bb_miter_od.is_some() {
            notes.push(format!(
                "Measured BB miter Ø{od} mm. Check the finished shoulder station on the part."
            ));
        }
        if !d.g.bb_present {
            holds.push("A pre-mitered yoke needs a BB shell.".into());
        } else if (shell - od).abs() > 1e-5 {
            holds.push(format!(
                "{kind} miter Ø{od} mm and BB Ø{shell} mm differ. Verify the shell and cut."
            ));
        }
        if nominal.is_some() && f.abs() > 1e-5 {
            holds.push("Set F to 0 for the stock BB miter.".into());
        }
        if nominal.is_some()
            && let Some(run) = row["length"].as_f64()
            && (distance - run).abs() > 0.005
        {
            notes.push(format!("Retained shoulder projects {distance:.2} mm from BB center. Stock reference is {run} mm. Verify the measured part."));
        }
    } else {
        holds.push("Uncut blank. Measure the finished BB miter and check the shoulder before cutting the stay.".into());
    }
    if j.id == "csL" && row["id"] == "cobra-v19" {
        holds.push("V19 is drive side only. Confirm the non-drive hardware separately.".into());
    }
    if let Some(axis) = j.axis
        && axis
            .vector(true, if j.id == "csL" { -1. } else { 1. })
            .angle_to(a)
            > 1e-5
    {
        notes.push(
            "Measured axis differs from the illustrated stock plug. Verify the modified part."
                .into(),
        );
    }
}
