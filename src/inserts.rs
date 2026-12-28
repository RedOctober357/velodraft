//! Paragon conventional sliders. The right insert fixes the axle and
//! derailleur interface. The left insert fixes the brake. Adjustment is
//! measured from the selected pair's stop, not the front of the bare slot.
use crate::{
    model::{Design, Solved},
    project, rear_parts, slider,
};
use serde_json::{Value, json};
use std::sync::LazyLock;
pub static INSERTS: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(include_str!("slider_inserts.json")).unwrap());

pub fn pair(key: &str) -> Option<(&'static Value, &'static Value)> {
    let (drive, brake) = key.split_once('/')?;
    let right = INSERTS["drive"]
        .as_array()?
        .iter()
        .find(|r| r["id"] == drive)?;
    if !right["allowed"].as_array()?.iter().any(|k| k == brake) {
        return None;
    }
    Some((
        right,
        INSERTS["brake"]
            .as_array()?
            .iter()
            .find(|r| r["id"] == brake)?,
    ))
}
pub fn body(choices: &Value, model: &str) -> Option<&'static Value> {
    let id = choices["dropout"].as_str().unwrap_or(model);
    rear_parts::builtin("dropout", id).filter(|row| row["inserts"] == "conventional")
}
pub fn update(doc: &Value, key: &str, opt: &Value, new_body: bool) -> Result<Value, String> {
    rear_parts::ensure(doc, "dropout")?;
    let prev = &doc["design"]["g"];
    let model = prev["sliderModel"].as_str().unwrap_or("fixed");
    let base = body(&doc["hardware"]["choices"], model)
        .filter(|_| model != "fixed")
        .ok_or("Choose a conventional flanged or flat sliding body first.")?;
    let travel = base["travel"].as_f64().ok_or("Check the dropout travel.")?;
    let clearing = key == "none";
    let (ds, nds) = if clearing {
        (&Value::Null, &Value::Null)
    } else {
        pair(key).ok_or("Choose a matched drive and brake insert pair for this body.")?
    };
    let usable = ds["limit"].as_f64().unwrap_or(travel).min(travel);
    let fallback = ds["offset"].as_f64().unwrap_or(0.);
    let offset = if let Some(input) = opt.get("offset") {
        input
            .as_f64()
            .filter(|v| *v >= 0. && *v + usable <= travel + 1e-6)
            .ok_or("Keep the insert's adjustment window inside the body travel.")?
    } else {
        fallback
    };
    let old =
        prev["sliderPosition"].as_f64().unwrap_or(0.) + prev["sliderOffset"].as_f64().unwrap_or(0.);
    let at = if let Some(input) = opt.get("position") {
        input
            .as_f64()
            .filter(|v| (0.0..=usable).contains(v))
            .ok_or("This axle position is outside the selected insert range.")?
    } else {
        (old - offset).clamp(0., usable)
    };
    let keep = match opt["keep"].as_str().unwrap_or("frame") {
        "frame" => !new_body,
        "axle" => false,
        _ => return Err("Choose frame or axle as the fixed reference.".into()),
    };
    let mut patch = if keep {
        let d =
            serde_json::from_value::<Design>(doc["design"].clone()).map_err(|e| e.to_string())?;
        let s = project::solve_doc(doc)?;
        slider::change_insert(&d, &s, offset, usable, at)?
    } else {
        // Place a new body around the bike's current axle, carrying the
        // existing contact points with it. Any changed welds need review.
        let delta = offset + at - old;
        let angle = prev["sliderAxis"].as_f64().unwrap_or_default().to_radians();
        let mut g = json!({"sliderOffset":offset,"sliderTravel":usable,"sliderPosition":at});
        if delta.abs() > 1e-6 {
            for (x, y) in [
                ("csEndX", "csEndY"),
                ("ssEndX", "ssEndY"),
                ("leftCsX", "leftCsY"),
                ("leftSsX", "leftSsY"),
            ] {
                g[x] = json!(prev[x].as_f64().unwrap_or(0.) + delta * angle.cos());
                g[y] = json!(prev[y].as_f64().unwrap_or(0.) + delta * angle.sin());
            }
        }
        let mut result = json!({"g":g});
        if delta.abs() > 1e-6 {
            for field in ["hoods", "stayJoints"] {
                if let Some(mut rows) = doc["design"][field].as_array().cloned() {
                    for j in &mut rows {
                        if field == "hoods" || j["end"] == "A" {
                            j["draft"] = json!(true)
                        }
                    }
                    result[field] = json!(rows);
                }
            }
        }
        result
    };
    let mut next = doc.clone();
    let hw = &mut next["hardware"];
    if !hw["choices"].is_object() {
        hw["choices"] = json!({});
    }
    hw["choices"]["dropout"] = base["id"].clone();
    if clearing {
        hw["choices"].as_object_mut().unwrap().remove("insert");
    } else {
        hw["choices"]["insert"] = json!(key);
        let g = &mut patch["g"];
        g["rearAxle"] = ds["axle"].clone();
        g["axleThread"] = json!(ds["pitch"].as_f64().unwrap_or(0.));
        let full = prev["hanger"] == "full"
            || matches!(
                prev["derailleur"].as_str(),
                Some("Eagle Transmission" | "DH Transmission" | "XPLR Full Mount")
            );
        g["hanger"] = if full && ds["hanger"] == "udh" {
            json!("full")
        } else {
            ds["hanger"].clone()
        };
        hw["choices"]["hanger"] = g["hanger"].clone();
        if let Some(mount) = nds["mount"].as_str() {
            g["rearBrakeMount"] = json!(mount);
        }
        if let Some(rotor) = nds["rotor"].as_u64() {
            g["rearNativeRotor"] = json!(rotor);
        }
    }
    project::edit(&next, &patch)
}

pub fn validate_window(doc: &Value) -> Result<(), String> {
    let choices = &doc["hardware"]["choices"];
    let Some(key) = choices["insert"].as_str() else {
        return Ok(());
    };
    let g = &doc["design"]["g"];
    let (r, _) = pair(key).ok_or("Choose a compatible insert pair.")?;
    let model = g["sliderModel"].as_str().unwrap_or("fixed");
    let base = body(choices, model).ok_or("Choose a compatible sliding body.")?;
    let max = base["travel"].as_f64().unwrap_or(0.);
    let offset = g["sliderOffset"].as_f64().unwrap_or(0.);
    let travel = g["sliderTravel"].as_f64().unwrap_or(0.);
    if offset < 0.
        || travel > r["limit"].as_f64().unwrap_or(max) + 1e-6
        || offset + travel > max + 1e-6
    {
        return Err("Keep the travel inside the selected insert's adjustment window.".into());
    }
    Ok(())
}

fn check_fitting(d: &Design, s: &mut Solved, choices: &Value, key: &str) {
    let id = choices["dropout"].as_str().unwrap_or("");
    let family = if id.starts_with("local-") {
        choices["fittingFamily"].as_str()
    } else {
        rear_parts::builtin("dropout", id).and_then(|b| b["family"].as_str())
    };
    let Some(spec) = family
        .and_then(|k| rear_parts::FITTINGS[k].as_array())
        .and_then(|rows| rows.iter().find(|r| r["id"] == key))
    else {
        s.error(
            "dropout",
            "The fitting does not belong to the selected dropout body. Review Frame → Dropouts.",
        );
        return;
    };
    let g = &d.g;
    let axle = spec["axle"].as_f64();
    let hanger = spec["hanger"].as_str();
    if axle.is_some_and(|v| v != g.rear_axle)
        || spec["pitch"].as_f64().is_some_and(|v| v != g.axle_thread)
        || hanger.is_some_and(|h| h != g.hanger && !(h == "udh" && g.hanger == "full"))
    {
        s.error(
            "dropout",
            "Axle, thread or hanger differs from the selected fitting. Review Frame → Dropouts.",
        );
    }
    if hanger == Some("fixed") && g.drive == "derailleur" {
        s.warn(
            "dropout",
            "This fitting has no derailleur hanger. Check your drivetrain.",
        );
    }
    if (axle == Some(10.) && g.hub_width >= 142.) || (axle == Some(12.) && g.hub_width < 142.) {
        s.warn(
            "dropout",
            "Check the selected fitting against the hub width.",
        );
    }
    if g.brakes == "disc"
        && (spec["brake"]
            .as_str()
            .is_some_and(|v| v != g.rear_brake_mount)
            || spec["rotor"]
                .as_f64()
                .is_some_and(|v| v != g.rear_native_rotor || g.rear_rotor < v))
    {
        s.warn(
            "dropout",
            "Check the selected fitting against the brake mount and native rotor size.",
        );
    }
}

pub fn check(d: &Design, s: &mut Solved, choices: &Value) {
    if d.linkage.is_some() {
        return;
    }
    if let Some(key) = choices["fitting"].as_str() {
        if choices["insert"].is_string() {
            s.error(
                "dropout",
                "Choose one interface for this dropout. Review Frame → Dropouts.",
            );
        } else {
            check_fitting(d, s, choices, key);
        }
        return;
    }
    let g = &d.g;
    let Some(id) = choices["insert"].as_str() else {
        return;
    };
    let Some((r, l)) = pair(id) else {
        s.error(
            "dropout",
            "Unrecognized insert pair. Review the rear hardware.",
        );
        return;
    };
    let Some(base) = body(choices, &g.slider_model) else {
        s.error(
            "dropout",
            "Check that the dropout body takes conventional sliding inserts.",
        );
        return;
    };
    let h = r["hanger"].as_str().unwrap_or("");
    if g.slider_model == "fixed"
        || g.rear_axle != r["axle"].as_f64().unwrap_or(0.)
        || g.axle_thread != r["pitch"].as_f64().unwrap_or(0.)
        || !(g.hanger == h || h == "udh" && g.hanger == "full")
    {
        s.error("dropout","The current axle, pitch or hanger differs from the selected slider inserts. Check Frame → Dropouts.")
    }
    if h == "fixed" && g.drive == "derailleur" {
        s.warn(
            "dropout",
            "The selected insert has no hanger. Check your drivetrain or choose a geared insert.",
        )
    }
    if g.brakes == "disc" {
        if l["mount"] != g.rear_brake_mount {
            s.warn(
                "dropout",
                if l["mount"].is_null() {
                    "No disc mount on the selected insert. Confirm the separate brake mount."
                } else {
                    "The caliper mount differs from the brake-side insert."
                },
            )
        }
        if let Some(dia) = l["rotor"].as_f64() {
            if g.rear_native_rotor != dia || g.rear_rotor < dia {
                s.warn(
                    "dropout",
                    "Check the insert's native rotor diameter and selected rear rotor.",
                )
            }
        }
    }
    if h == "udh" && base["id"] == "adg400" {
        s.warn("dropout","DR4145/DR4146 with ADG-400 is a layout trial. Verify clearance and stops. Paragon recommends its own conventional bodies.")
    }
    if h == "udh" && base["id"] == "dso22" {
        s.warn("dropout","DR4145/DR4146 with DSO-22 is a layout trial. Check clearance and measured stops. Paragon recommends its conventional bodies for this pair.")
    }
    let max = base["travel"].as_f64().unwrap_or(0.);
    if g.slider_travel > r["limit"].as_f64().unwrap_or(max) + 1e-6
        || g.slider_offset + g.slider_travel > max + 1e-6
    {
        s.error("dropout", "The travel exceeds the selected insert window.")
    }
}
