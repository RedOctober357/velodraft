//! Scoped, source-attributed component proposals. The client does the
//! research. This server never follows a URL or writes desktop preferences.
use serde_json::{json, Value};
use std::sync::LazyLock;
use velodraft::{project::update, storage::unique};

static GROUPS: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(include_str!("../../component_fields.json")).unwrap());

pub fn schemas(mut add: impl FnMut(&str, &str, Value, &[&str], bool)) {
    let keys: Vec<_> = GROUPS.as_object().unwrap().keys().collect();
    let group = json!({"type":"string","enum":keys});
    add("component_fields",
        "Return the allowed dimension keys and current values for a custom part. Use the exact product variant and reliable sources. The client researches the part. This offline tool does not look it up.",
        json!({"group":group}), &["group"],true);
    add("preview_custom_component",
        "Preview one reusable component. Supply only sourced fields from component_fields, with a reference and optional SKU. Missing fields stay on the bike and are excluded from the preset. No frame tubes change. Returns a previewId for propose_custom_component.",
        json!({
            "group":group, "name":{"type":"string","minLength":1,"maxLength":110},
            "partNumber":{"type":"string","maxLength":90},
            "basis":{"type":"string","enum":["manufacturer","measured","estimate"]},
            "source":{"type":"string","minLength":1,"maxLength":640,"description":"Manufacturer HTTPS page, measurement record or explanation of the estimate. Displayed as plain text."},
            "notes":{"type":"string","maxLength":500,"description":"Mark variant, covers, assumptions and missing measurements for review."},
            "values":{"type":"object","minProperties":1,"description":"Only g keys listed by component_fields, in mm, degrees or the listed setting type."},
            "grams":{"type":"number","exclusiveMinimum":0,"maximum":100000}
        }), &["group","name","basis","source","values"],true);
    add("propose_custom_component",
        "Send the exact latest component preview for manual review in its shared Velodraft window. The user can save a local preset without changing the bike, apply once, or do both. Requires read_open_bike followed by preview_custom_component, with no private edits.",
        json!({"previewId":{"type":"string"}}), &["previewId"],false);
}

fn group<'a>(a: &'a Value) -> Result<(&'a str, &'static Value), String> {
    let id = a["group"].as_str().ok_or("Specify a component group.")?;
    Ok((
        id,
        GROUPS
            .get(id)
            .ok_or("Unsupported component group. See component_fields.")?,
    ))
}

pub fn fields(doc: &Value, a: &Value) -> Result<Value, String> {
    let (id, info) = group(a)?;
    let mut allowed = json!({});
    for key in info["g"].as_str().unwrap().split_whitespace() {
        allowed[key] = doc["design"]["g"][key].clone();
    }
    Ok(
        json!({"group":id,"category":info["category"],"current":allowed,
        "massKey":info["mass"],"note":info["note"],
        "units":"mm and degrees. Counts are unitless. grams is available only if massKey is present.",
        "scope":"Only include dimensions confirmed for this variant. Omitted fields keep their current values and are not copied to the library."}),
    )
}

pub struct Preview {
    pub id: String,
    pub doc: Value,
    pub component: Value,
}
fn field<'a>(a: &'a Value, k: &str, limit: usize, required: bool) -> Result<&'a str, String> {
    let s = match a.get(k) {
        Some(Value::String(v)) => v.trim(),
        None if !required => "",
        _ => return Err(format!("Specify {k} as text.")),
    };
    if (required && s.is_empty())
        || s.chars().count() > limit
        || s.chars()
            .any(|c| c.is_control() && (k != "notes" || !matches!(c, '\r' | '\n')))
    {
        return Err(format!("Check {k} (up to {limit} characters)."));
    }
    Ok(s)
}

pub fn preview(doc: &Value, a: &Value) -> Result<(Preview, Value), String> {
    let (id, info) = group(a)?;
    let name = field(a, "name", 110, true)?;
    let sku = field(a, "partNumber", 90, false)?;
    let basis = field(a, "basis", 20, true)?;
    let source = field(a, "source", 640, true)?;
    let notes = field(a, "notes", 500, false)?;
    if !matches!(basis, "manufacturer" | "measured" | "estimate") {
        return Err("Choose manufacturer, measured or estimate.".into());
    }
    if basis == "manufacturer"
        && (!source.strip_prefix("https://").is_some_and(|s| {
            let host = s.split('/').next().unwrap_or("");
            host.contains('.')
                && !host.contains('@')
                && !host.starts_with('.')
                && !host.ends_with('.')
        }) || source.chars().any(char::is_whitespace))
    {
        return Err("Include the manufacturer's HTTPS product or technical page.".into());
    }
    let supplied = a["values"]
        .as_object()
        .filter(|m| !m.is_empty())
        .ok_or("Provide at least one component dimension.")?;
    let mut retained = fields(doc, a)?["current"].clone();
    let mut checks = Vec::new();
    let mut inputs = json!({});
    for (key, value) in supplied {
        let prior=retained.as_object_mut().unwrap().remove(key)
            .ok_or_else(||format!("{key} is outside the {id} preset. Use component_fields to inspect its allowed dimensions."))?;
        if value.is_null()
            || value.is_object()
            || value
                .as_str()
                .is_some_and(|s| s.chars().count() > 240 || s.chars().any(char::is_control))
        {
            return Err(format!("Check the value of {key}."));
        }
        if id == "headset" {
            let n = value.as_f64().ok_or("Headset dimensions use mm.")?;
            let stack = key.ends_with("Stack");
            if n < 0. || n > 200. || (!stack && n < 1.) {
                return Err(format!("Check the headset dimension {key} in mm."));
            }
            if !stack && prior.as_f64() != Some(n) {
                checks.push(format!(
                    "{key} differs from the current setup. Confirm the frame and fork interfaces."
                ));
            }
        }
        inputs[key] = json!({"before":prior,"proposed":value});
    }
    if id == "fork" && supplied.contains_key("forkMode") && !supplied.contains_key("forkLength") {
        return Err("Provide forkLength with forkMode.".into());
    }
    let mut patch = json!({"g":supplied});
    if id=="stem" {
        if supplied.contains_key("stemReach")!=supplied.contains_key("stemStack"){
            return Err("Provide both stemReach and stemStack, or omit both.".into())
        }
        let table=supplied.get("stemReach").and_then(Value::as_f64).unwrap_or(0.)>0.;
        if table && !(supplied.contains_key("stem") && supplied.contains_key("stemAngle")){
            return Err("Include nominal stem and stemAngle with the stem reach and stack.".into())
        }
        // A new component with conventional dimensions must not inherit a
        // previous part's bar coordinates. Reflect the reset in the review.
        if !table && !supplied.contains_key("stemReach") &&
            (supplied.contains_key("stem")||supplied.contains_key("stemAngle")) {
            for key in ["stemReach","stemStack"]{
                let old=retained.as_object_mut().unwrap().remove(key).unwrap_or_default();
                inputs[key]=json!({"before":old,"proposed":0});
                patch["g"][key]=json!(0);
            }
        }
        if table && !supplied.contains_key("stemOffset") && doc["design"]["g"]["stemOffset"].as_f64()!=Some(0.){
            checks.push("Existing rise offset adds to the supplied stem stack. Confirm or set stemOffset to zero.".to_owned());
        }
    }
    if id == "headset" {
        patch["g"]["headset"] = json!(name);
        if retained.as_object().is_some_and(|m| !m.is_empty()) {
            checks
                .push("Incomplete headset data. Confirm the retained values independently.".into());
        }
    }
    if let Some(weight) = a.get("grams") {
        let mass = info["mass"]
            .as_str()
            .ok_or("No standalone mass slot for this group.")?;
        if !weight.as_f64().is_some_and(|n| n > 0. && n <= 100000.) {
            return Err("Enter the measured or published mass in grams.".into());
        }
        patch["weights"] = json!({(mass):weight})
    }
    let mut next = update(doc, &patch)?;
    if doc["design"]["tubes"] != next["design"]["tubes"] {
        return Err("A component preset cannot change a frame tube.".into());
    }
    let component = json!({"group":id,"category":info["category"],"name":name,"partNumber":sku,
        "basis":basis,"source":source,"notes":notes,"patch":patch,"checks":checks,
        "omitted":retained.as_object().unwrap().keys().collect::<Vec<_>>()});
    if !next["hardware"]["components"].is_object() {
        next["hardware"]["components"] = json!({});
    }
    next["hardware"]["components"][id] = component.clone();
    let token = unique();
    let result = json!({"previewId":token,"component":component,"fields":inputs,"retained":retained,
        "tubeProfilesChanged":false,"applied":false,"saved":false,
        "next":"Check the variant, source, retained settings and geometry. With an unedited read_open_bike copy use propose_custom_component for desktop review."});
    Ok((
        Preview {
            id: token,
            doc: next,
            component,
        },
        result,
    ))
}
