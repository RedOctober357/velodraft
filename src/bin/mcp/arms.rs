//! Round tubes on moving suspension links. Trials never touch the private
//! document. The separate STL tool exports only the current solved design.
use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::{Value, json};
use velodraft::{
    linkage::{self, members},
    model::Design,
    project,
    storage::{atomic, documents, unique},
};

const CODES: [&str; 9] = ["AB", "BC", "AR", "RF", "AF", "BR", "CR", "AE", "JH"];
pub fn schemas(mut add: impl FnMut(&str, &str, Value, &[&str], bool)) {
    let code = json!({"type":"string","enum":CODES});
    let side = json!({"type":"string","enum":["drive","non-drive"]});
    let joint = json!({"type":"string","enum":["A","B","C","E","F","R","H","J"]});
    let num = |lo: f64, hi: f64| json!({"type":"number","minimum":lo,"maximum":hi});
    let optional = |lo: f64, hi: f64| json!({"type":["number","null"],"minimum":lo,"maximum":hi});
    let end = json!({"type":"object","additionalProperties":false,
        "description":"Shift only this tube end outward from its pivot plane. Target is the measured transverse barrel, never the bearing. Center is outward from frame CL. Null center follows the tube end. Null target removes this cut.",
        "properties":{"shift":num(-250.,250.),"target":{"type":["object","null"],"additionalProperties":false,
            "properties":{"diameter":num(3.,250.),"width":num(1.,500.),"center":optional(0.,500.)}}}});
    let bend = json!({"type":"object","additionalProperties":false,"required":["at","radius"],
        "description":"Intersection of extended tangents. Increasing at in percent along projected pivot line. Rise is positive to the left of directed line in side view. Outward is positive on either side. Radius is centerline, die is a reference only.",
        "properties":{"at":num(0.01,99.99),"rise":num(-300.,300.),"outward":num(-300.,300.),
            "radius":num(1.,5000.),"die":{"type":"string","maxLength":150}}});
    let stock = json!({"type":"object","additionalProperties":false,
        "description":"Round stock. Lead and tail extend past pivot axes. Die clock clockwise from top facing feed. Material is a label. Density g/cm3. Null OD, wall or density follows hardware. Supply the whole bends array.",
        "properties":{"od":optional(4.,120.),"wall":optional(0.1,20.),"density":optional(0.1,30.),
            "material":{"type":"string","maxLength":90},"spec":{"type":"string","maxLength":240,"description":"Optional supplier / stock number. Match product, material and section in the shop. A nonempty number requires project version 8."},"lead":num(0.,2000.),"tail":num(0.,2000.),
            "dieClock":num(0.,360.),"start":end,"finish":end,
            "bends":{"type":"array","maxItems":6,"items":bend}}});
    let mut left = stock.clone();
    left["type"] = json!(["object", "null"]);
    let pair = json!({"type":["object","null"],"additionalProperties":false,
        "description":"Drive inputs are shared by default. Supply independent left inputs in full when first separating non-drive. Null left returns to sharing. Null pair restores the basic arm.",
        "properties":{"drive":stock,"left":left}});
    add(
        "arm_study",
        "Inspect custom moving tubes or try a members patch by arm code. Call with no arguments to list available codes. Returns lengths, bend turns, support widths, spindle directions, holds and clearance misses. Set arm and side for one tube and detail true for 3D stations. Add joint for its wrap points. No changes or cut approval.",
        json!({"members":{"type":"object","minProperties":1,"propertyNames":{"enum":CODES},"additionalProperties":pair},
            "arm":code,"side":side,"detail":{"type":"boolean"},"joint":joint}),
        &[],
        true,
    );
    add(
        "export_arm_guide",
        "Write a new moving-arm tracing guide STL, split pair or bore test ring in AI projects. Specify the actual pivot letter on an active arm. Check arm_study first. Uses the current private design, never an uncommitted trial. Clearance is radial, body is grip after the deepest root. Trace on scrap only.",
        json!({"arm":code,"side":side,"joint":joint,"clearance":num(0.,3.),"body":num(5.,180.),"wall":num(0.8,10.),
            "split":{"type":"boolean"},"ring":{"type":"boolean"}}),
        &["arm", "side", "joint"],
        false,
    );
}

fn selected<'a>(args: &'a Value, key: &str) -> Result<Option<&'a str>, String> {
    args.get(key)
        .map(|v| {
            v.as_str()
                .ok_or_else(|| format!("Supply {key} as a string."))
        })
        .transpose()
}

/// A short, keyed companion to the fixed-frame cut list. A broken path
/// may still have nominal dimensions in the study. Suppress held cuts.
pub fn lengths(motion: Option<&Value>) -> Value {
    let mut out = json!({});
    if let Some(rows) = motion.and_then(|s|s["armTubes"].as_array()) {
        for r in rows {
            let Some(code) = r["code"].as_str() else {continue};
            let tag = if r["side"] == "Drive" { "D" } else { "N" };
            let allowed = |field:&str| (r["wrapReady"] == true).then_some(&r[field]);
            out[format!("{code}-{tag}")] = json!({
                "code":code, "side":r["side"], "material":r["material"], "spec":r["spec"],
                "od":r["od"],"wall":r["wall"],"density":r["density"],
                "feedFrom":r["cuts"][0]["joint"],"finishAt":r["cuts"][1]["joint"],
                "chord":r["chord"],"projected":r["projected"],"developed":r["developed"],
                "tipToTip":allowed("tipSpan"),"miterToMiter":allowed("rootSpan"),"centerTrim":allowed("centerTrim"),
                "blankWithAllowances":r["blank"],"roughCut":r["roughCut"],"grams":r["grams"],
                "missing":r["missing"],"holds":r["holds"],"issues":r["issues"]
            });
        }
    }
    out
}

/// Avoid embedding thousands of unnecessary outline samples in an ordinary
/// suspension or bend report. A detailed call selects one hand and one rim.
pub fn compact(row: &mut Value, detail: bool, joint: Option<&str>) {
    if !detail && let Some(obj) = row.as_object_mut() {
        obj.remove("controls");
        obj.remove("path");
    }
    if let Some(bends) = row["bends"].as_array_mut() {
        for b in bends {
            let turn = b["stockTurn"].as_f64().unwrap_or_default();
            b["turnDirection"] = json!(if turn.abs() < 1e-7 {
                "Hold position"
            } else if turn > 0. {
                "Clockwise"
            } else {
                "Counterclockwise"
            });
            if !detail {
                let g = &b["geometry"];
                b["geometry"] = json!({"turn":g["turn"],"radius":g["radius"],"arc":g["arc"]});
            }
        }
    }
    let formed = row["developed"].is_number();
    if let Some(cuts) = row["cuts"].as_array_mut() {
        for c in cuts {
            let show = joint.is_some() && joint == c["joint"].as_str();
            if !show && let Some(contact) = c["contact"].as_object_mut() {
                contact.remove("wrap");
            }
            if !formed {
                *c = json!({"joint":c["joint"],"holds":c["holds"],"setup":"Hold. Resolve the bend path first."});
                continue;
            }
            c["localStraight"] = json!(if c["tilt"].as_f64().unwrap_or_default().abs() < 0.005 {
                "Level"
            } else if c["rise"] == true {
                "Rises to the right"
            } else {
                "Drops to the right"
            });
            if !detail && let Some(obj) = c.as_object_mut() {
                for key in ["direction", "single", "double", "pivot"] {
                    obj.remove(key);
                }
            }
        }
    }
}

pub fn study(doc: &Value, args: &Value) -> Result<Value, String> {
    let arm = selected(args, "arm")?;
    let side = match selected(args, "side")? {
        None => None,
        Some("drive") => Some("Drive"),
        Some("non-drive") => Some("Non-drive"),
        _ => return Err("Specify drive or non-drive.".into()),
    };
    let joint = selected(args, "joint")?;
    let verbose = args.get("detail").map_or(Ok(false), |v| {
        v.as_bool().ok_or("Use true or false for detail.")
    })?;
    if (verbose || joint.is_some()) && (arm.is_none() || side.is_none()) {
        return Err("Select one arm and side for detailed coordinates or a wrap.".into());
    }
    if !doc["design"]["linkage"].is_object() {
        return Err("Choose a suspension mechanism first.".into());
    }
    let (proposal, patch) = if let Some(m) = args.get("members") {
        if m.as_object().is_none_or(|p| p.is_empty()) {
            return Err(
                "Supply a nonempty members patch or omit it to inspect current arms.".into(),
            );
        }
        let p = json!({"linkage":{"hardware":{"members":m}}});
        (project::update(doc, &p)?, p)
    } else {
        (doc.clone(), Value::Null)
    };
    let d: Design =
        serde_json::from_value(proposal["design"].clone()).map_err(|e| e.to_string())?;
    let a = linkage::setup(&d)?;
    let available = members::codes(a.layout);
    if let Some(k) = arm
        && !available.contains(&k)
    {
        return Err(format!("No moving tube {k} on this layout."));
    }
    if let Some(j) = joint
        && !arm.unwrap_or_default().chars().any(|c| c.to_string() == j)
    {
        return Err("Use an actual joint letter on the selected arm.".into());
    }
    let s = project::solve_doc(&proposal)?;
    let mut data = linkage::sweep::report(
        &d,
        &s,
        &json!({"samples":3,"gears":false,"rows":false,"clearance":true,"wraps":joint.is_some()}),
    )?;
    let mut rows = data["armTubes"]
        .take()
        .as_array()
        .cloned()
        .unwrap_or_default();
    rows.retain(|r| arm.is_none_or(|id| r["code"] == id) && side.is_none_or(|k| r["side"] == k));
    if rows.is_empty() && (verbose || joint.is_some()) {
        return Err("Choose an active custom arm.".into());
    }
    for r in &mut rows {
        compact(r, verbose, joint);
    }
    let gaps = data["gaps"].as_array().ok_or("No suspension gaps.")?;
    let misses = gaps
        .iter()
        .filter(|g| g["value"].as_f64() < g["minimum"].as_f64())
        .collect::<Vec<_>>();
    Ok(
        json!({"layout":a.layout,"available":available,"preview":!patch.is_null(),"patch":patch,"saved":false,
        "armTubes":rows,"holds":data["hardware"]["holds"],"warnings":data["warnings"],
        "tightest":gaps.first(),"belowTarget":misses,
        "units":"mm, degrees, grams before end cuts. Top-out BB origin, X forward, Y up, Z drive. Developed follows the centerline between pivot axes. Marks follow the raw blank from its start. RoughCut rounds the nominal blank upward to 0.01 mm at the finish only. Missing or held ends withhold roughCut. Positive stockTurn is clockwise looking from start along the feed. Use stockTurn to index a fixed die. Geometry turn is bend angle, rotation is a plane change. No springback correction.",
        "orientation":"Start is the first letter. For each notch put that cut under the vertical spindle, stock to the right and drive up. Follow localStraight for the straight beside the saw. The other tip may bend the opposite way. From the cut end 12 is spindle, 3 toward you, 6 toward the vise table, 9 away. Stripe clocks are clockwise degrees from 12. Wrap pairs are [arc from single toward double, axial distance from this joint into stock].",
        "next":"Use members with drive for each code, including both measured target diameters and widths for wraps. Inspect holds, missing targets, bend fit and all gaps. This is nominal mock-up geometry. Call preview_changes with the patch before changing the private design. Use export_arm_guide only after review."}),
    )
}

pub fn guide(doc: &Value, args: &Value) -> Result<Value, String> {
    let d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    let s = project::solve_doc(doc)?;
    let mut opts = json!({"clearance":0.25,"body":30.,"wall":2.4,"ring":false,"split":false});
    for k in ["clearance", "body", "wall", "ring", "split"] {
        if let Some(v) = args.get(k) {
            opts[k] = v.clone();
        }
    }
    let mut result = members::collars::make_guide(
        &d,
        &s,
        &json!({"arm":args["arm"],"side":args["side"],"joint":args["joint"],"options":opts}),
    )?;
    let key = unique();
    let mut written = vec![];
    let files = result["files"].take();
    for file in files.as_array().ok_or("No guide geometry.")? {
        // Names use only codes and sides validated by the native study.
        let title = file["name"].as_str().ok_or("Missing guide name.")?;
        let path = documents().join(format!("{title}-{key}.stl"));
        let bytes = STANDARD
            .decode(file["base64"].as_str().ok_or("Missing mesh.")?)
            .map_err(|e| e.to_string())?;
        atomic(&path, &bytes, false)?;
        written.push(path);
    }
    result["files"] = json!(written);
    result["options"] = opts;
    Ok(result)
}
