//! Read-only projection catalog and four independent mounting previews.
use serde_json::{Value, json};
use std::collections::BTreeMap;
use velodraft::{
    linkage::{self, shocks},
    model::Design,
    project,
};

pub fn schemas(mut add: impl FnMut(&str, &str, Value, &[&str], bool)) {
    let catalog = shocks::catalog();
    let mut keys = BTreeMap::new();
    let mut ids = vec!["list", "current"];
    for r in &catalog.references {
        ids.push(&r.id);
        for key in r.drawing.keys().chain(r.trial.keys()) {
            let (lo, hi) = shocks::limits(key);
            keys.insert(
                key,
                json!({"type":["number","null"],"minimum":lo,"maximum":hi}),
            );
        }
    }
    add(
        "shock_fit",
        "List ten offline FOX and RockShox drawing projections without opening a bike. Supply a reference ID, or current on a suspension bike with a projection, to compare E and F with both rolls. Optional initial-roll measurements in mm. Returns trial fields, holds, closest gaps and a candidate patch per position. No writes, no SKU guarantee and no fit approval.",
        json!({"reference":{"type":"string","enum":ids,"default":"list"},"measures":{"type":"object","properties":keys,"additionalProperties":false,
        "description":"Overrides by field. Use keys from the selected projection only. Null restores a drawing or trial value. drive and other are positive reaches at initial roll. Changing projection clears measurements."}}),
        &[],
        true,
    )
}
pub fn run(doc: Option<&Value>, args: &Value) -> Result<Value, String> {
    let k = match args.get("reference") {
        None => "list",
        Some(q) => q.as_str().ok_or("Select a projection or list.")?,
    };
    if k == "list" {
        if args.get("measures").is_some() {
            return Err("Select a reference before entering measurements.".into());
        }
        let cat = shocks::catalog();
        return Ok(
            json!({"references":cat.references,"rockShoxSizes":cat.metric,
        "datum":"All dimensions in mm. Start and end from the reservoir mount toward the other eye. Negative is behind the mount. Reach normal is +90 degrees from that axis looking at the drive side, X forward and Y up. Drive and other are both positive lateral reaches in the initial roll. Rolling 180 degrees swaps them.",
        "body":"Air uses first from the reservoir mount. Reverse uses first from the opposite eye. Length is a fixed sleeve length and last an allowance for the other end. Coil uses first and last seat distances from their respective mounts. Length is minimum permitted compressed stack, face from the far eye to the retainer. Boss and neck are head diameter and forward end. Back is rear overhang.",
        "scope":"Drawing values come from the linked projection. Trial values require measurement. Enter actual overrides in measures. The RockShox table checks eye, stroke and mount, not SKU availability. No force, spring or stroke changes."}),
        );
    }
    let doc =
        doc.ok_or("Use new_bike with a suspension layout or open a suspension study first.")?;
    let h = &doc["design"]["linkage"]["hardware"];
    if !h.is_object() {
        return Err("Choose a suspension layout first.".into());
    }
    let reference = if k == "current" {
        h["shockFit"]["reference"].as_str().ok_or(
            "The current shock is generic. Choose a projection from shock_fit with no arguments.",
        )?
    } else {
        k
    };
    if !shocks::catalog()
        .references
        .iter()
        .any(|q| q.id == reference)
    {
        return Err("Unknown shock drawing.".into());
    }
    let mut fit = json!({"reference":reference});
    if let Some(values) = args.get("measures") {
        if !values.is_object() {
            return Err("Provide a measurement object.".into());
        }
        fit["measures"] = values.clone()
    }
    let edited = project::update(doc, &json!({"linkage":{"hardware":{"shockFit":fit}}}))?;
    let d: Design = serde_json::from_value(edited["design"].clone()).map_err(|e| e.to_string())?;
    let mut out = shocks::compare(&d, &project::solve_doc(&edited)?, false)?;
    out["saved"] = json!(false);
    out["preview"] = json!(true);
    out["current"] = json!({"reference":h["shockFit"]["reference"],"bodyAtF":h["bodyAtF"],"flipped":h["shockFit"]["flipped"]});
    out["layout"] = json!(linkage::setup(&d)?.layout);
    Ok(out)
}
