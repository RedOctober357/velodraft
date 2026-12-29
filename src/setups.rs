//! Named riding setups share one physical frame. Only removable equipment and
//! suspension settings are captured. Switching a setup never restores old
//! welds, project headers, artwork, measured frame data or shop records.
use crate::{model::Design, project, swap};
use serde_json::{Value, json};
use std::collections::HashSet;

const LOCK: &str =
    "Frame locked. Unlock the frame to change its geometry, tubing or mounting points.";
const FIELDS:&str="
forkType forkLength forkMode forkModel forkTrim forkArch forkBsd forkMaxEdge forkMaxDiameter forkMaxWidth
forkMinBrake forkMaxBrake forkHub forkAxle stanchion travel sag rake crownDepth
frontDia rearDia frontBsd rearBsd frontTire rearTire frontRim rearRim frontSpokes rearSpokes
frontErd rearErd frontFd frontFn rearFd rearFn frontPd frontPn rearPd rearPn
frontCross rearCross frontPattern rearPattern frontRimWidth rearRimWidth frontRimOffset rearRimOffset
frontCrossNd rearCrossNd frontSpokeAdjust rearSpokeAdjust frontHub frontAxle
frontBrakeMount frontNativeRotor frontRotor rearRotor frontRotorMount rearRotorMount rotorThick
frontRotorBolts rearRotorBolts brakes rotorOffset
armMode armLeft armRight armBoot armBootSpan armGuard crankCheckStart crankCheckEnd
referenceCrank legacyRingProfile crankMount crankBolts crankBcd crankThick crank crankAngle
chainlineMid chainLine spindle ringThick ringSpacing ring ring2 ring3 ringDia innerRingDia thirdRingDia
ringOffset qFactor pedalHoles holeStep pedalWidth pedalStack cassette gearCount smallCog bigCog
sprocket drive chainPitch driveWidth freehub derailleur shiftControl mechModel
stem stemAngle collar collarDia stemClamp stemFace stemOffset stemReach stemStack spacers
barStyle barMethod barStock barWidth barMinWidth barSweep barUpsweep barClamp barRise barReach
barAngle barStraight barClampMax handPosition barDrop flare gripWidth gripX gripY steerAngle
postDia postLength postSetback postType postTravel postShim postStack postMinimum
saddleHeight saddleShift saddleRails saddleAxisPitch saddleLimits saddleMinSlide saddleMaxSlide
saddleRailX saddleRailAngle saddleRefX saddleRefY saddleLength saddleWidth saddleNose saddleShape saddleTilt saddleDepth
frontRack rearRack rearRackLength frontRackLength rearRackGap frontRackGap fenders
frontFenderGap rearFenderGap frontFenderDepth rearFenderDepth bottleDia bottleHeight";
const FAMILIES: &[&str] = &[
    "fork", "front", "rear", "post", "saddle", "stem", "bar", "crank", "gearing", "brake",
];
const INSTALLED: &[&str] = &[
    "FORK",
    "WHEELS",
    "SEATPOST",
    "STEM",
    "CRANKS",
    "HANDLEBAR",
    "REARBRAKE",
    "FRONTBRAKE",
    "FRONTDISCBRAKE",
    "REARDISCBRAKE",
    "SPROCKETS",
    "SADDLE",
    "RACK",
    "FRONTRACK",
    "FENDERS",
];
const GLOBAL: &str = "hipSetback hipRise wristBack wristRise ankleFromHeel ankleAbove fitWidth standoverMode standoverX standoverAt height inseam torso arm shoulders foot femur tibia forearm torsoAngle ankleAngle riderMass bikeMass frontMass minGap shoeLength cleat";
const MAX: usize = 12;
pub fn locked(doc: &Value) -> bool {
    doc["setups"]["locked"] == true
}

fn name(v: &Value) -> Result<&str, String> {
    v.as_str()
        .filter(|x| {
            !x.is_empty()
                && x.trim() == *x
                && x.chars().count() <= 48
                && !x.chars().any(char::is_control)
        })
        .ok_or_else(|| "Use a setup name of 1 to 48 characters.".into())
}
fn subset(v: &Value, keys: &[&str]) -> Value {
    let mut out = json!({});
    for &k in keys {
        if let Some(x) = v.get(k) {
            out[k] = x.clone()
        }
    }
    out
}
fn masses() -> &'static [&'static str] {
    let all = crate::weights::SLOTS;
    &all[all
        .iter()
        .position(|&id| id == "fork")
        .expect("fork mass slot")..]
}
fn hardware(doc: &Value) -> Value {
    let h = &doc["hardware"];
    json!({"choices":subset(&h["choices"],FAMILIES),"components":subset(&h["components"],FAMILIES),
        "installed":subset(&h["installed"],INSTALLED)})
}
fn snapshot(doc: &Value) -> Value {
    let d = &doc["design"];
    json!({"name":doc["setups"]["active"],"g":subset(&d["g"],&FIELDS.split_whitespace().collect::<Vec<_>>()),
        "angle":d["g"]["headAngle"],"rearSag":d["linkage"]["sag"],"customFork":d["forkBuild"].is_object(),
        "hardware":hardware(doc),"weights":subset(&d["weights"],masses())})
}
pub fn check(doc: &Value) -> Result<(), String> {
    let Some(bag) = doc.get("setups") else {
        return Ok(());
    };
    let rows = bag["saved"].as_array().ok_or("Missing riding setups.")?;
    if !bag["locked"].is_boolean() || rows.len() >= MAX {
        return Err("Check the frame lock and number of setups.".into());
    }
    let mut names = HashSet::from([name(&bag["active"])?.to_lowercase()]);
    let keys = FIELDS.split_whitespace().collect::<Vec<_>>();
    for row in rows {
        if !names.insert(name(&row["name"])?.to_lowercase()) {
            return Err("Use a different name for each setup.".into());
        }
        let fields = &row["g"];
        let h = &row["hardware"];
        if !row["customFork"].is_boolean()
            || !row["angle"].is_number()
            || !(row["rearSag"].is_null()
                || row["rearSag"]
                    .as_f64()
                    .is_some_and(|n| (0.0..=100.).contains(&n)))
            || !fields.is_object()
            || keys.iter().any(|k| fields.get(k).is_none())
            || !matches!(fields["forkArch"].as_str(), Some("auto" | "front" | "rear"))
            || subset(fields, &keys) != *fields
            || hardware(row) != *h
            || subset(&row["weights"], masses()) != row["weights"]
        {
            return Err("Incomplete riding setup or unexpected frame dimensions.".into());
        }
        let mut g = doc["design"]["g"].clone();
        project::merge(&mut g, fields);
        serde_json::from_value::<crate::model::Geometry>(g)
            .map_err(|_| "Invalid stored component dimensions.")?;
        for (_, w) in row["weights"].as_object().unwrap() {
            if !w.as_f64().is_some_and(|v| v >= 0.) {
                return Err("Check stored component masses.".into());
            }
        }
        for part in ["choices", "installed"] {
            if h[part]
                .as_object()
                .unwrap()
                .values()
                .any(|v| !v.is_string())
            {
                return Err("Invalid saved component label.".into());
            }
        }
    }
    Ok(())
}

fn same(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(x), Value::Number(y)) => {
            (x.as_f64().unwrap() - y.as_f64().unwrap()).abs() < 1e-7
        }
        (Value::Array(x), Value::Array(y)) => {
            x.len() == y.len() && x.iter().zip(y).all(|(f, g)| same(f, g))
        }
        (Value::Object(x), Value::Object(y)) => {
            x.len() == y.len() && x.iter().all(|(k, v)| y.get(k).is_some_and(|w| same(v, w)))
        }
        _ => a == b,
    }
}

// An edit replaces the whole list and may add, remove, rename or reorder
// bags. Match unchanged geometry, not its index. Within a kind the pitch
// transform is identical, so duplicate outlines get the same correction.
fn carry_panels(before: &Value, aligned: &Value, incoming: &mut Value) {
    let (Some(prior), Some(rotated), Some(rows)) = (
        before["bags"].as_array(),
        aligned["bags"].as_array(),
        incoming.get_mut("bags").and_then(Value::as_array_mut),
    ) else {
        return;
    };
    for row in rows {
        for key in ["points", "zippers"] {
            if !row[key].is_array()
                || (key == "points" && row["kind"] != "custom")
                || (key == "zippers" && row.get("zipperBasis").is_some())
            {
                continue;
            }
            let matches = |bag: &Value| {
                row["kind"] == bag["kind"]
                    && (key != "zippers" || bag.get("zipperBasis").is_none())
                    && same(&row[key], &bag[key])
            };
            // A reviewed proposal can already contain the pitched geometry.
            if rotated.iter().any(matches) {
                continue;
            }
            if let Some(i) = prior.iter().position(matches) {
                row[key] = rotated[i][key].clone();
            }
        }
    }
}

// A second check on the actual final solve covers typed fields, presets,
// imported parts, advisory AI proposals and the full-build comparison alike.
fn fixed(previous: &Value, patch: &Value, reference: Option<f64>) -> Result<Value, String> {
    let doc = project::normalize(previous.clone())?;
    let d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    let s = project::solve_doc(&doc)?;
    let mut requested = doc["design"]["g"].clone();
    if let Some(choices) = patch.get("choices") {
        project::merge(&mut requested, &project::standard_patch(choices)?["g"]);
    }
    if let Some(g) = patch.get("g") {
        project::merge(&mut requested, g)
    }
    let g = serde_json::from_value::<crate::model::Geometry>(requested.clone())
        .map_err(|e| format!("Check component dimensions. {e}"))?;
    let suspended = g.fork_type == "suspension";
    let ac = if g.fork_mode == "axial" {
        g.fork_length.hypot(g.rake)
    } else {
        g.fork_length
    };
    let rolling = json!({"ac":ac,"rake":g.rake,"frontDia":g.front_dia,"rearDia":g.rear_dia,
        "sag":if suspended{g.sag}else{0.},"travel":if suspended{g.travel}else{0.},
        "crownDepth":g.crown_depth,"captureFrame":true});
    let trial = swap::preview(&d, &s, &rolling)?;
    let pitch = trial["pitch"].as_f64().ok_or("Missing setup pitch.")?;
    let axle = serde_json::from_value(trial["atSag"]["axle"].clone())
        .map_err(|_| "Missing setup axle.")?;
    let mut correction = trial["patch"].clone();
    // Retain the catalog's length convention, travel and fork identity. Only
    // the pose of the existing frame comes from the rolling calculation.
    for k in [
        "forkLength",
        "forkMode",
        "forkType",
        "sag",
        "travel",
        "rake",
        "crownDepth",
        "frontDia",
        "rearDia",
    ] {
        correction["g"].as_object_mut().unwrap().remove(k);
    }
    let mut actual = correction.clone();
    project::merge(&mut actual, patch);
    carry_panels(&doc["design"], &correction, &mut actual);
    if let Some(angle) = reference {
        for k in ["barAngle", "saddleTilt", "saddleAxisPitch"] {
            if k == "saddleAxisPitch" && g.saddle_rails {
                continue;
            }
            if let Some(n) = patch["g"][k].as_f64() {
                actual["g"][k] = json!(n + angle - d.g.head_angle + pitch)
            }
        }
    }
    let mut target = doc["design"].clone();
    project::merge(&mut target, &correction);
    let editable = |k: &str| {
        FIELDS
            .split_whitespace()
            .chain(GLOBAL.split_whitespace())
            .any(|id| id == k)
    };
    if let Some(changes) = actual["g"].as_object() {
        for (k, v) in changes {
            if !editable(k) && !same(v, &target["g"][k]) {
                return Err(LOCK.into());
            }
        }
    }
    for key in ["tubes", "forkBuild", "routes", "mounts", "reliefs"] {
        if patch.get(key).is_some() {
            return Err(LOCK.into());
        }
    }
    let result = project::edit(&doc, &actual)?;
    let next = &result["design"];
    for (k, v) in next["g"].as_object().unwrap() {
        if !editable(k) && !same(v, &target["g"][k]) {
            return Err(LOCK.into());
        }
    }
    if let Some(l) = target["linkage"].as_object_mut() {
        l.insert("sag".into(), next["linkage"]["sag"].clone());
    }
    for key in [
        "tubes",
        "extraTubes",
        "forkBuild",
        "routes",
        "mounts",
        "reliefs",
        "hoods",
        "stayJoints",
        "linkage",
    ] {
        if !same(&next[key], &target[key]) {
            return Err(LOCK.into());
        }
    }
    let solved = project::solve_doc(&result)?;
    swap::drift(&d, &s, &solved, pitch, axle, false)?;
    Ok(result)
}
pub fn update(doc: &Value, patch: &Value) -> Result<Value, String> {
    if !locked(doc)
        || ![
            "g",
            "choices",
            "tubes",
            "extraTubes",
            "linkage",
            "hoods",
            "stayJoints",
            "mounts",
            "routes",
            "forkBuild",
            "reliefs",
        ]
        .iter()
        .any(|k| patch.get(*k).is_some())
    {
        return project::edit(doc, patch);
    }
    fixed(doc, patch, None)
}

// Full-document proposals cannot disable the active lock or silently
// overwrite a different set of saved configurations.
pub fn adopt(doc: &Value, candidate: &Value) -> Result<Value, String> {
    if !locked(doc) {
        return Ok(candidate.clone());
    }
    let mut incoming = project::normalize(candidate.clone())?;
    let mut patch = json!({"g":{}});
    let base = &doc["design"];
    let design = &incoming["design"];
    for (k, v) in design["g"].as_object().unwrap() {
        if !same(v, &base["g"][k]) {
            patch["g"][k] = v.clone()
        }
    }
    if patch["g"].get("stemStack").is_some() || patch["g"].get("stemReach").is_some() {
        for key in ["stemStack", "stemReach"] {
            patch["g"][key] = design["g"][key].clone()
        }
    }
    for k in [
        "linkage",
        "stayJoints",
        "hoods",
        "mounts",
        "routes",
        "tubes",
        "extraTubes",
        "forkBuild",
        "reliefs",
    ] {
        if !same(&design[k], &base[k]) {
            patch[k] = design[k].clone()
        }
    }
    let aligned = fixed(doc, &patch, None)?;
    carry_panels(base, &aligned["design"], &mut incoming["design"]);
    let target = incoming["design"].as_object_mut().unwrap();
    for k in ["g", "linkage", "hoods", "stayJoints", "extraTubes"] {
        if let Some(value) = aligned["design"].get(k) {
            target.insert(k.into(), value.clone());
        }
    }
    incoming["setups"] = doc["setups"].clone();
    project::normalize(incoming)
}

fn restore(doc: &Value, row: &Value) -> Result<Value, String> {
    if row["customFork"] != doc["design"]["forkBuild"].is_object() {
        return Err("This setup uses a different fork construction. Match the custom fork before switching.".into());
    }
    let mut patch = json!({"g":row["g"],"weights":{}});
    for k in masses() {
        patch["weights"][k] = row["weights"][k].clone()
    }
    if let Some(n) = row["rearSag"].as_f64() {
        if doc["design"]["linkage"].is_object() {
            patch["linkage"] = json!({"sag":n});
        }
    }
    let mut next = fixed(doc, &patch, row["angle"].as_f64())?;
    for (group, allowed) in [
        ("choices", FAMILIES),
        ("installed", INSTALLED),
        ("components", FAMILIES),
    ] {
        let bag = &mut next["hardware"][group];
        if bag.is_null() {
            *bag = json!({})
        }
        let items = bag
            .as_object_mut()
            .ok_or("Invalid component information.")?;
        for k in allowed {
            items.remove(*k);
            if let Some(n) = row["hardware"][group].get(*k) {
                items.insert(k.to_string(), n.clone());
            }
        }
    }
    project::solve_doc(&next)?;
    Ok(next)
}
pub fn action(input: &Value, args: &Value) -> Result<Value, String> {
    let mut doc = project::normalize(input.clone())?;
    let op = args["action"].as_str().unwrap_or("");
    if op == "adopt" {
        let mut accepted = adopt(&doc, &args["next"])?;
        if locked(&doc) && args["reviewed"] == true {
            // A named setup proposal may be approved in the review window.
            // Check the welds before importing the names and never unlock.
            if !locked(&args["next"]) {
                return Err(
                    "Unlock the frame in the editor before accepting an unlocked proposal.".into(),
                );
            }
            accepted["setups"] = args["next"]["setups"].clone();
            return project::normalize(accepted);
        }
        return Ok(accepted);
    }
    if doc.get("setups").is_none() {
        doc["setups"] = json!({"locked":false,"active":"Original","saved":[]})
    }
    let bag = &doc["setups"];
    let saved = bag["saved"].as_array().unwrap();
    match op {
        "lock" | "unlock" => doc["setups"]["locked"] = json!(op == "lock"),
        "duplicate" | "rename" => {
            let n = name(&args["name"])?;
            if op == "duplicate" {
                if saved.len() >= MAX - 1 {
                    return Err(format!("Keep at most {MAX} setups per bike."));
                }
                let row = snapshot(&doc);
                doc["setups"]["saved"].as_array_mut().unwrap().push(row);
                doc["setups"]["locked"] = json!(true);
            }
            doc["setups"]["active"] = json!(n);
        }
        "switch" | "remove" => {
            let n = name(&args["name"])?;
            let i = saved
                .iter()
                .position(|v| v["name"] == n)
                .ok_or("Choose an inactive setup.")?;
            if op == "remove" {
                doc["setups"]["saved"].as_array_mut().unwrap().remove(i);
            } else {
                let previous = snapshot(&doc);
                let mut next = restore(&doc, &saved[i])?;
                next["setups"]["active"] = json!(n);
                next["setups"]["saved"][i] = previous;
                next["setups"]["locked"] = json!(true);
                doc = next;
            }
        }
        _ => return Err("Choose lock, unlock, duplicate, switch, rename or remove.".into()),
    }
    if !locked(&doc)
        && doc["setups"]["active"] == "Original"
        && doc["setups"]["saved"].as_array().is_some_and(Vec::is_empty)
    {
        doc.as_object_mut().unwrap().remove("setups");
        doc["version"] = json!(1);
    }
    project::normalize(doc)
}
