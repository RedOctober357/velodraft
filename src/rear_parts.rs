//! Supplier dimensions and measured local references are starting points.
//! A catalog choice must never sign off the builder's fit or copy a different
//! project, and changing one end must not erase measurements at the other end.
pub(crate) mod bb_offset;
pub(crate) mod sidewinder;
use crate::{project, setups, storage};
use serde_json::{Value, json};
use std::sync::LazyLock;
pub static PARTS: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(include_str!("rear_catalog.json")).unwrap());
/// Non-conventional inserts are identified by their own interface family.
/// A reference without axle or brake facts only changes the part label.
pub static FITTINGS: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(include_str!("rear_fittings.json")).unwrap());
const KEYS: [&str; 4] = ["id", "brand", "title", "kind"];

pub fn builtin(slot: &str, id: &str) -> Option<&'static Value> {
    PARTS[slot].as_array()?.iter().find(|v| v["id"] == id)
}

/// A shop can add local measurements without editing a package, running a
/// script, or shipping its suppliers' drawings with a shared frame. Only
/// numeric references and short labels are accepted. No files or URLs.
fn validate(row: &Value, yoke: bool) -> bool {
    let Some(kv) = row.as_object() else {
        return false;
    };
    if KEYS.iter().take(if yoke { 3 } else { 4 }).any(|&k| {
        !row[k].as_str().is_some_and(|s| {
            !s.is_empty()
                && s.trim() == s
                && s.chars().count() <= 48
                && !s.chars().any(char::is_control)
        })
    }) {
        return false;
    }
    if !row["id"].as_str().is_some_and(|s| {
        s.starts_with("local-") && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
    }) {
        return false;
    }
    if yoke {
        if !row["length"]
            .as_f64()
            .is_some_and(|n| (10.0..=350.).contains(&n))
            || !row["width"]
                .as_f64()
                .is_some_and(|n| (1.0..=150.).contains(&n))
        {
            return false;
        }
    } else if !matches!(
        row["kind"].as_str(),
        Some(
            "hood" | "socket" | "plug" | "plate" | "track" | "thru" | "qr" | "reference" | "insert"
        )
    ) {
        return false;
    }
    kv.iter().all(|(k, v)| match k.as_str() {
        "id" | "brand" | "title" => true,
        "kind" => !yoke,
        "family" => !yoke && v.as_str().is_some_and(|k| FITTINGS.get(k).is_some()),
        "fitting" => !yoke && fitting(row, v.as_str().unwrap_or("")).is_some(),
        "single" => yoke && v.is_boolean(),
        "merge" => {
            !yoke
                && v.as_str()
                    .is_some_and(|id| builtin("dropout", id).is_some())
        }
        "note" => v
            .as_str()
            .is_some_and(|s| s.chars().count() <= 220 && !s.chars().any(char::is_control)),
        "hanger" => !yoke && matches!(v.as_str(), Some("udh" | "fixed" | "hanger" | "sliding")),
        "brake" => !yoke && matches!(v.as_str(), Some("IS" | "Post mount" | "Flat mount")),
        "axle" => !yoke && v.as_f64().is_some_and(|n| (5.0..=30.).contains(&n)),
        "pitch" => !yoke && v.as_f64().is_some_and(|n| (0.5..=3.).contains(&n)),
        "cs" | "ss" => {
            !yoke
                && v.as_array().is_some_and(|xyz| {
                    xyz.len() == 3
                        && xyz
                            .iter()
                            .all(|r| r.as_f64().is_some_and(|n| n.abs() <= 180.))
                })
        }
        "body" => {
            !yoke
                && v.as_array().is_some_and(|a| {
                    a.len() == 2
                        && a.iter()
                            .all(|r| r.as_f64().is_some_and(|n| (1.0..=500.).contains(&n)))
                })
        }
        "length" | "width" | "tube" | "plug" | "depth" | "wall" | "bore" | "shellOD" | "csOD"
        | "ssOD" | "slot" | "travel" | "lift" => v.as_f64().is_some_and(|n| n > 0. && n <= 350.),
        _ => false,
    })
}

fn read_local(s: &str) -> Result<Value, String> {
    let mut out = json!({"yoke":[],"dropout":[]});
    let raw: Value =
        serde_json::from_str(s).map_err(|_| "Check the format of rear-hardware.json.")?;
    let mut seen = std::collections::HashSet::new();
    for slot in ["yoke", "dropout"] {
        if let Some(rows) = raw.get(slot) {
            for row in rows.as_array().ok_or("Supply a list of rear hardware.")? {
                if seen.len() >= 1024
                    || !validate(row, slot == "yoke")
                    || !seen.insert(row["id"].as_str().unwrap())
                {
                    return Err(
                        "Check part labels, dimensions and unique IDs in rear-hardware.json."
                            .into(),
                    );
                }
                out[slot].as_array_mut().unwrap().push(row.clone())
            }
        }
    }
    Ok(out)
}

fn read_catalog(name: &str) -> Result<Value, String> {
    let path = storage::data_dir().join(name);
    if !path.exists() {
        return Ok(json!({"yoke":[],"dropout":[]}));
    }
    if !path.is_file() || path.is_symlink() || path.metadata().map_or(true, |m| m.len() > 1048576) {
        return Err("The shop hardware library must be a local file up to 1 MiB.".into());
    }
    read_local(&storage::read(&path)?)
}

/// Keep optional drawing packs separate from a shop's original catalog.
/// A pack can supply more descriptive names and interface choices for an ID.
/// Models captured in existing projects always retain their stored dimensions.
pub fn local() -> Result<Value, String> {
    let mut rows = read_catalog("rear-hardware.json")?;
    let overlay = read_catalog("rear-layouts.json")?;
    for key in ["dropout", "yoke"] {
        let group = rows[key].as_array_mut().unwrap();
        for row in overlay[key].as_array().unwrap() {
            if let Some(found) = group.iter_mut().find(|r| r["id"] == row["id"]) {
                *found = row.clone();
            } else {
                group.push(row.clone());
            }
        }
    }
    Ok(rows)
}

/// Display-only coordinates, kept outside projects, exports and MCP part lists.
/// The renderer validates path lengths, indices and coordinates before use.
pub fn views() -> Result<Value, String> {
    let path = storage::data_dir().join("rear-views.json");
    if !path.exists() {
        return Ok(Value::Null);
    }
    if path.is_symlink()
        || !path.is_file()
        || path.metadata().map_or(true, |m| m.len() > 12 * 1024 * 1024)
    {
        return Err("Use a local drawing pack up to 12 MiB.".into());
    }
    let data: Value =
        serde_json::from_str(&storage::read(&path)?).map_err(|_| "Check rear-views.json.")?;
    if data["version"] != 1 || !data["outlines"].is_array() || !data["parts"].is_object() {
        return Err("Check the version and part drawings in rear-views.json.".into());
    }
    Ok(data)
}

pub fn list(slot: &str) -> Result<Value, String> {
    let mut rows = PARTS[slot]
        .as_array()
        .ok_or("Choose dropout or yoke.")?
        .clone();
    for item in local()?[slot].as_array().unwrap() {
        if let Some(merged) = item["merge"].as_str() {
            if let Some(row) = rows.iter_mut().find(|r| r["id"] == merged) {
                row["body"] = item["body"].clone();
            }
        } else if item["kind"] != "insert" {
            rows.push(item.clone())
        }
    }
    Ok(json!(rows))
}

pub fn source(slot: &str, id: &str, drawing: bool) -> Option<&'static str> {
    builtin(slot, id)?[if drawing { "drawing" } else { "source" }]
        .as_str()
        .filter(|u| u.starts_with("https://"))
}

fn n(row: &Value, key: &str, default: f64) -> f64 {
    row[key].as_f64().unwrap_or(default)
}

fn joint(row: &Value, id: &str, yoke: bool) -> Value {
    let socket = row["kind"] == "socket";
    json!({"id":id,"end":if yoke{"B"}else{"A"},"kind":if socket{"socket"}else{"plug"},"datum":"part",
        "diameter":n(row,if socket{"bore"}else{"plug"},0.),"depth":n(row,"depth",0.),
        "draft":true,"name":format!("{} {}", row["brand"].as_str().unwrap_or(""),row["title"].as_str().unwrap_or(""))})
}

fn yoke_patch(row: &Value, joints: &mut Vec<Value>, both: bool, shell_od: f64) -> Value {
    if row.is_null() {
        return json!({"g":{"yoke":false,"yokeDs":false,"yokeSplit":false,"yokeFollowBb":false,"yokeReferenceOd":0}});
    }
    let single = row["single"] == true && !both;
    let reference = n(row, "bbReferenceOd", 0.);
    let mut g = json!({"yoke":true,"yokeDs":single,"yokeSplit":false,
        "yokeFollowBb":reference>0.,"yokeReferenceOd":reference});
    if row["length"].is_number() && row["width"].is_number() {
        // Catalog X is independent of shell placement F. Initialize both only
        // on selection. Opening a saved design never reapplies these defaults.
        let offset = if reference > 0. { bb_offset::for_shell(shell_od, reference) } else { 0. };
        let run = n(row, "length", 0.) + offset;
        project::merge(
            &mut g,
            &json!({"yokeLength":run,"yokeWidth":row["width"],"yokeFixed":false,
            "leftYokeFixed":false,"yokePitch":0,"leftYokePitch":0,"yokeOffset":offset,"leftYokeOffset":0,"yokeRise":0}),
        );
    }
    joints.push(joint(row, "cs", true));
    if !single {
        joints.push(joint(row, "csL", true))
    }
    json!({"g":g})
}

// Body coordinates in the forward-stop system. The third number is
// outboard from the hub face. For a plain plate it is the trial landing.
// Unspecified hood locations and radii are provisional, always on hold.
fn body(row: &Value, cs: bool) -> [f64; 3] {
    if let Some(a) = row[if cs { "cs" } else { "ss" }].as_array() {
        return [
            a[0].as_f64().unwrap(),
            a[1].as_f64().unwrap(),
            a[2].as_f64().unwrap(),
        ];
    }
    if row["travel"].is_number() {
        return if cs {
            [44., -13., 19.]
        } else {
            [45., 17., 18.]
        };
    }
    let out = n(row, "width", 20.) / 2. + 5.;
    if row["id"] == "lr29a2" {
        return if cs { [23., 1., out] } else { [7., 42., out] };
    }
    if row["kind"] == "track" {
        return if cs { [30., 0., 4.] } else { [17., 21., 4.] };
    }
    if cs { [19., 0., out] } else { [13., 21., out] }
}
/// A separate component import replaces the selected end A interfaces only.
/// Imported anchor coordinates are cut datums. Never inherit a confirmed hood
/// or socket from the part we are replacing.
pub(crate) fn imported_contacts(doc: &mut Value) {
    let d = &doc["design"];
    let g = &d["g"];
    let mut joints = d["stayJoints"].as_array().cloned().unwrap_or_default();
    joints.retain(|j| j["end"] == "B");
    let mut hoods = vec![];
    for (id, x, y, off) in [
        ("cs", "csEndX", "csEndY", "csInset"),
        ("csL", "leftCsX", "leftCsY", "leftCsInset"),
        ("ss", "ssEndX", "ssEndY", "ssInset"),
        ("ssL", "leftSsX", "leftSsY", "leftSsInset"),
    ] {
        match g["dropoutType"].as_str() {
            Some("socket") => {
                let socket = &doc["hardware"]["socket"];
                joints.push(
                    json!({"id":id,"end":"A","kind":"socket","datum":"cut","diameter":0.,
                    "depth":n(socket,"depth",0.),"wall":n(socket,"wall",0.),"draft":true}),
                );
            }
            Some("hooded") => hoods.push(hood(
                &Value::Null,
                id,
                n(g, x, 0.),
                n(g, y, 0.),
                -n(g, off, 0.),
            )),
            _ => {}
        }
    }
    doc["design"]["stayJoints"] = json!(joints);
    doc["design"]["hoods"] = json!(hoods);
}

fn hood(row: &Value, id: &str, x: f64, y: f64, z: f64) -> Value {
    let cs = id.starts_with("cs");
    let width = n(
        row,
        if cs { "csWidth" } else { "ssWidth" },
        n(row, "width", 22.),
    );
    let od = n(row, if cs { "csOD" } else { "ssOD" }, 34.925);
    // Body-local surfaces. The side and 3D previews read the same dimensions.
    // An approximate envelope is never a confirmed manufacturing dimension.
    let face = &row[if cs { "csHood" } else { "ssHood" }];
    let (cx, cy, arc, clock) = if face.is_object() {
        (
            n(face, "x", x),
            n(face, "y", y),
            n(face, "arc", 90.),
            n(face, "clock", 0.),
        )
    } else if cs {
        (x - od * 0.25, y, 105., 0.)
    } else {
        (x - od * 0.15, y - od * 0.18, 110., 50.)
    };
    json!({"id":id,"x":cx,"y":cy,"od":od,"width":width,"arc":arc,"clock":clock,"thickness":n(face,"thickness",2.),
        "inner":n(face,"inner",z-width/2.),"reserve":0,"draft":true})
}

fn dropout_patch(row: &Value, old: &Value, joints: &mut Vec<Value>) -> Value {
    let id = row["id"].as_str().unwrap();
    let kind = row["kind"].as_str().unwrap();
    let sliding = row["travel"].is_number();
    let lift = n(row, "lift", 0.);
    let model = if !sliding {
        "fixed"
    } else if matches!(id, "dso22" | "ds0001") {
        id
    } else {
        "custom"
    };
    let typ = if sliding {
        "slider"
    } else {
        match kind {
            "hood" => "hooded",
            "plug" | "socket" => "socket",
            "reference" => {
                if old["rearAxle"].as_f64() == Some(12.) {
                    "thru"
                } else {
                    "plate"
                }
            }
            k => k,
        }
    };
    let mut g = json!({"sliderModel":model,"sliderAxis":0,"sliderPosition":0,"sliderOffset":0,"sliderLift":lift,
        "sliderTravel":n(row,"travel",20.),"dropoutType":typ});
    for (k, dest) in [
        ("axle", "rearAxle"),
        ("pitch", "axleThread"),
        ("brake", "rearBrakeMount"),
    ] {
        if !row[k].is_null() {
            g[dest] = row[k].clone()
        }
    }
    if row["hanger"].is_string() {
        g["hanger"] = if row["hanger"] == "udh" && old["hanger"] == "full" {
            json!("full")
        } else {
            row["hanger"].clone()
        };
    }
    let mut hoods = vec![];
    for (id, keys) in [
        ("cs", ["csEndX", "csEndY", "csInset"]),
        ("ss", ["ssEndX", "ssEndY", "ssInset"]),
        ("csL", ["leftCsX", "leftCsY", "leftCsInset"]),
        ("ssL", ["leftSsX", "leftSsY", "leftSsInset"]),
    ] {
        // A single casting can use a plug for the brake-side chainstay
        // while the other stay ends still meet finite hood surfaces.
        let plug = id == "csL" && row["leftPlug"].is_number();
        let [x, y, out] = if plug {
            g["asymmetric"] = json!(true);
            serde_json::from_value(row["leftCs"].clone()).expect("brake-side plug stop")
        } else {
            body(row, id.starts_with("cs"))
        };
        g[keys[0]] = json!(x);
        g[keys[1]] = json!(y + lift);
        g[keys[2]] = json!(-out);
        if plug {
            let mut j = joint(row, id, false);
            j["diameter"] = row["leftPlug"].clone();
            joints.push(j);
        } else if kind == "hood" {
            hoods.push(hood(row, id, x, y, out))
        } else if matches!(kind, "socket" | "plug") {
            joints.push(joint(row, id, false))
        }
    }
    json!({"g":g,"hoods":hoods})
}

pub fn ensure(doc: &Value, slot: &str) -> Result<(), String> {
    if setups::locked(doc) {
        return Err("Unlock the frame before changing rear hardware.".into());
    }
    if doc["design"]["linkage"].is_object() {
        return Err("Edit moving rear hardware in Suspension.".into());
    }
    if doc["drawing"]["models"]
        .as_array()
        .is_some_and(|m| m.iter().any(|p| p["mount"] == slot))
    {
        return Err(format!(
            "Remove the placed {slot} model before replacing this part."
        ));
    }
    Ok(())
}

pub fn clear(doc: &mut Value, slot: &str) {
    for group in ["choices", "localParts"] {
        if let Some(ids) = doc["hardware"]
            .get_mut(group)
            .and_then(Value::as_object_mut)
        {
            ids.remove(slot);
        }
    }
    if let Some(hw) = doc["hardware"].as_object_mut() {
        hw.remove(slot);
        if slot == "dropout" {
            hw.remove("socket");
            if let Some(ids) = hw.get_mut("choices").and_then(Value::as_object_mut) {
                ids.remove("insert");
                ids.remove("fitting");
                ids.remove("fittingFamily");
            }
            hw.remove("insert");
            if let Some(installed) = hw.get_mut("installed").and_then(Value::as_object_mut) {
                installed.remove("REARDROPOUTS");
            }
        }
    }
}

fn fitting(part: &Value, key: &str) -> Option<&'static Value> {
    FITTINGS[part["family"].as_str()?]
        .as_array()?
        .iter()
        .find(|r| r["id"] == key)
}

fn fit(doc: &Value, part: &Value, key: &str) -> Result<Value, String> {
    let spec = fitting(part, key).ok_or("Choose a fitting listed for this dropout body.")?;
    let mut next = doc.clone();
    let choices = &mut next["hardware"]["choices"];
    choices["fitting"] = json!(key);
    if part["id"]
        .as_str()
        .is_some_and(|id| id.starts_with("local-"))
    {
        // Keep just the interface name with the choice for standalone solve
        // and validation. The part's measured geometry remains unchanged.
        choices["fittingFamily"] = part["family"].clone();
        next["hardware"]["localParts"]["dropout"]["family"] = part["family"].clone();
    }
    let choices = &mut next["hardware"]["choices"];
    let mut g = json!({});
    for (field, target) in [
        ("axle", "rearAxle"),
        ("pitch", "axleThread"),
        ("brake", "rearBrakeMount"),
        ("rotor", "rearNativeRotor"),
    ] {
        if let Some(v) = spec.get(field) {
            g[target] = v.clone();
        }
    }
    if spec["axle"] == 10 {
        g["axleThread"] = json!(0.);
    }
    if let Some(h) = spec["hanger"].as_str() {
        let prior = &doc["design"]["g"];
        let full = prior["hanger"] == "full"
            || matches!(
                prior["derailleur"].as_str(),
                Some("Eagle Transmission" | "DH Transmission" | "XPLR Full Mount")
            );
        g["hanger"] = json!(if h == "udh" && full { "full" } else { h });
        choices["hanger"] = g["hanger"].clone();
    }
    project::edit(&next, &json!({"g":g}))
}

pub fn select(doc: &Value, opt: &Value) -> Result<Value, String> {
    let slot = opt["slot"]
        .as_str()
        .filter(|v| matches!(*v, "dropout" | "yoke" | "insert" | "fitting"))
        .ok_or("Choose a dropout, yoke, insert or fitting.")?;
    let id = opt["id"].as_str().ok_or("Choose a rear hardware model.")?;
    let both = opt["bothSides"] == true;
    if opt.get("bothSides").is_some()
        && (!opt["bothSides"].is_boolean()
            || slot != "yoke"
            || !builtin("yoke", id).is_some_and(|p| p["sidewinder"] == true)
            || both && id == "cobra-v19")
    {
        return Err(
            "Choose two arms only for a reversible Sidewinder. V19 fits the drive side.".into(),
        );
    }
    if let Some(insert) = opt.get("insert") {
        if slot != "dropout" || !insert.is_string() {
            return Err("Use the insert field only with a conventional dropout body.".into());
        }
    }
    if opt.get("fitting").is_some()
        && (slot != "dropout" || !opt["fitting"].is_string() || opt.get("insert").is_some())
    {
        return Err("Choose a single fitting for a dropout.".into());
    }
    if slot == "fitting" {
        ensure(doc, "dropout")?;
        let body = doc["hardware"]["choices"]["dropout"]
            .as_str()
            .ok_or("Select a dropout body first.")?;
        let local = &doc["hardware"]["localParts"]["dropout"];
        let part = builtin("dropout", body)
            .or_else(|| (local["id"] == body && validate(local, false)).then_some(local))
            .ok_or("Select a dropout body first.")?;
        if part["family"].is_null() && body.starts_with("local-") {
            // A saved reference can predate a shop's fitting list. Look up
            // the exact ID and add only the interface on explicit selection.
            let library = self::local()?;
            let entry = library["dropout"]
                .as_array()
                .unwrap()
                .iter()
                .find(|r| r["id"] == body && r["kind"] != "insert" && r.get("merge").is_none())
                .ok_or("Choose the matching local dropout before changing its fitting.")?;
            return fit(doc, entry, id);
        }
        if part["family"].is_null() {
            return Err("Choose a fitting for this body.".into());
        }
        return fit(doc, part, id);
    }
    if slot == "insert" {
        return crate::inserts::update(doc, id, opt, false);
    }
    ensure(doc, slot)?;
    let yoke = slot == "yoke";
    let custom;
    let row = if yoke && id == "none" {
        &Value::Null
    } else if let Some(row) = builtin(slot, id) {
        row
    } else {
        custom = local()?;
        custom[slot]
            .as_array()
            .unwrap()
            .iter()
            .find(|r| r["id"] == id && r.get("merge").is_none())
            .ok_or("Unknown rear hardware model.")?
    };
    if !yoke && row["kind"] == "insert" {
        return Err("Select a dropout body first and choose a matched insert pair.".into());
    }
    let mut joints = doc["design"]["stayJoints"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    joints.retain(|j| j["end"] == if yoke { "A" } else { "B" });
    let mut patch = if yoke {
        let mut patch = yoke_patch(row, &mut joints, both, n(&doc["design"]["tubes"]["bb"], "h", 0.));
        if row["sidewinder"] == true {
            sidewinder::register(doc, row, &mut patch["g"])?;
        }
        patch
    } else {
        dropout_patch(row, &doc["design"]["g"], &mut joints)
    };
    patch["stayJoints"] = json!(joints);
    let mut next = doc.clone();
    clear(&mut next, slot);
    let hw = &mut next["hardware"];
    if !hw["choices"].is_object() {
        hw["choices"] = json!({})
    }
    if !row.is_null() {
        hw["choices"][slot] = json!(id);
        if id.starts_with("local-") {
            if !hw["localParts"].is_object() {
                hw["localParts"] = json!({})
            }
            hw["localParts"][slot] = row.clone();
        }
    }
    if !yoke {
        if let Some(hanger) = patch["g"]["hanger"].as_str() {
            hw["choices"]["hanger"] = json!(hanger)
        }
    }
    let result = project::edit(&next, &patch)?;
    if let Some(code) = opt["insert"].as_str() {
        if yoke {
            return Err("Choose inserts on the dropout body.".into());
        }
        return crate::inserts::update(&result, code, opt, true);
    }
    if !yoke && let Some(key) = opt.get("fitting").unwrap_or(&row["fitting"]).as_str() {
        return fit(&result, row, key);
    }
    Ok(result)
}
