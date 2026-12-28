//! Supplier PDF or product-page transcription by the client. No parser,
//! network or filesystem access. Keep incomplete callouts out of the bike.
use super::components::Preview;
use serde::Deserialize;
use serde_json::{json, Value};
use velodraft::{
    project::{available, solve_doc, update},
    sections::Station,
    storage::unique,
};

pub fn schemas(mut add: impl FnMut(&str, &str, Value, &[&str], bool)) {
    let n = json!({"type":"number","minimum":0});
    let butt = json!({"type":"object","additionalProperties":false,"properties":{"wall":n,"length":n,"transition":n},"required":["wall","length","transition"]});
    add("preview_tube_profile",
        "Review a supplier drawing, linked PDF or measured stock in mm. The AI must read the source and check the exact SKU. Give source distances in increasing order from the named physical end. H is height in side view, W across the bike. Box requires outside corner radius. Include both ends. List unreadable or unspecified details in missing for a blocked review. Existing bends stay with the frame. No writes.",
        json!({
            "tube":{"type":"string","enum":["tt","dt","st","brace","x1","x2","x3","x4","x5","x6","x7","x8","cs","csL","ss","ssL","fb"]},
            "name":{"type":"string","maxLength":100},"partNumber":{"type":"string","maxLength":90},
            "basis":{"type":"string","enum":["manufacturer","measured","estimate"]},
            "source":{"type":"string","maxLength":500,"description":"HTTPS manufacturer drawing / listing or measurement reference."},
            "page":{"type":"string","maxLength":48},"notes":{"type":"string","maxLength":600},
            "units":{"type":"string","enum":["mm"]},
            "from":{"type":"string","enum":["A","B"],"description":"Physical end at the source's station zero. Stays and fork blades A dropout. TT A seat tube. DT and ST A bottom bracket. Brace A seat tube."},
            "material":{"type":"string","enum":["Steel","Stainless","Titanium","Aluminium","Carbon"]},
            "stock":{"type":"number","exclusiveMinimum":0,"maximum":50000,"description":"Usable stock length before cropping, mm."},
            "crop":{"type":"number","minimum":0,"description":"From usable stock A to the longest finished A tip, always measured from A. Omit to preview zero."},
            "wall":{"type":"number","exclusiveMinimum":0,"description":"Main wall in mm. Omit if unknown and report in missing."},
            "wallType":{"type":"string","enum":["uniform","butted"]},
            "startButt":butt,"endButt":butt,
            "sections":{"type":"array","maxItems":32,"items":{"type":"object","additionalProperties":false,
                "properties":{"at":n,"h":n,"w":n,"shape":{"type":"string","enum":["round","oval","box"]},"radius":n},
                "required":["at","h","w","shape"]}},
            "missing":{"type":"array","maxItems":32,"items":{"type":"string","maxLength":180},"description":"Unconfirmed callouts including oval location, corner radius, orientation or wall. An incomplete drawing never gets a previewId."}
        }),&["tube","name","source","basis","units"],true);
    add("propose_tube_profile",
        "Send the latest complete tube preview to the shared desktop window. Requires read_open_bike and an unchanged drawing. The builder chooses to save a local profile, apply it, both or neither.",
        json!({"previewId":{"type":"string"}}),&["previewId"],false);
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Butt {
    wall: f64,
    length: f64,
    transition: f64,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Input {
    tube: String,
    name: String,
    source: String,
    basis: String,
    units: String,
    #[serde(default)]
    part_number: String,
    #[serde(default)]
    page: String,
    #[serde(default)]
    notes: String,
    from: Option<String>,
    material: Option<String>,
    stock: Option<f64>,
    crop: Option<f64>,
    wall: Option<f64>,
    wall_type: Option<String>,
    start_butt: Option<Butt>,
    end_butt: Option<Butt>,
    #[serde(default)]
    sections: Vec<Station>,
    #[serde(default)]
    missing: Vec<String>,
}
pub fn preview(doc: &Value, args: &Value) -> Result<(Option<Preview>, Value), String> {
    let mut a: Input = serde_json::from_value(args.clone())
        .map_err(|e| format!("Check drawing dimensions. {e}"))?;
    let id = a.tube.as_str();
    if !matches!(
        id,
        "tt" | "dt" | "st" | "brace" | "cs" | "ss" | "csL" | "ssL" | "fb"
    ) && !(velodraft::extra::valid_id(id) && doc["design"]["tubes"][id].is_object()) {
        return Err("Choose an active main tube, extra tube, brace, stay or custom fork blade.".into());
    }
    if a.units != "mm" {
        return Err("Convert all dimensions to mm and set units to mm.".into());
    }
    if a.basis == "manufacturer"
        && (!a.source.strip_prefix("https://").is_some_and(|s| {
            let host = s.split('/').next().unwrap_or("");
            host.contains('.')
                && !host.contains('@')
                && !host.starts_with('.')
                && !host.ends_with('.')
        }) || a.source.chars().any(char::is_whitespace))
    {
        return Err("Give the HTTPS URL of the product page or technical drawing.".into());
    }
    if a.part_number.chars().any(char::is_control)
        || a.part_number.chars().count() > 90
        || a.missing.len() > 32
        || a.missing
            .iter()
            .any(|x| x.chars().any(char::is_control) || x.chars().count() > 180)
    {
        return Err("Check the part number and missing callouts.".into());
    }
    if a.from.is_none() {
        a.missing.push("Which end the source measures from".into())
    }
    if a.stock.is_none() {
        a.missing.push("Usable stock length".into())
    }
    if a.material.is_none() {
        a.missing.push("Material".into())
    }
    if a.wall.is_none() {
        a.missing.push("Main wall thickness".into())
    }
    if a.wall_type.is_none() {
        a.missing.push("Confirm uniform or butted wall".into())
    }
    if a.sections.len() < 2 {
        a.missing
            .push("At least two sections including both ends".into())
    }
    if a.wall_type.as_deref() == Some("butted") && (a.start_butt.is_none() || a.end_butt.is_none())
    {
        a.missing.push("Specify both end walls, lengths and transitions in source order. Use the main wall and zero lengths for an unbutted end.".into())
    }
    for (i, s) in a.sections.iter().enumerate() {
        if s.shape == velodraft::sections::Shape::Box && s.radius.is_none() {
            a.missing
                .push(format!("Section {} outside corner radius", i + 1))
        }
    }
    if !a.missing.is_empty() {
        return Ok((
            None,
            json!({"ready":false,"applied":false,"saved":false,"missing":a.missing,
            "next":"Check the drawing or measure the missing details. Never infer a dimension by scaling a picture."}),
        ));
    }
    let (length, from, wall, material) = (
        a.stock.unwrap(),
        a.from.unwrap(),
        a.wall.unwrap(),
        a.material.unwrap(),
    );
    if !matches!(
        material.as_str(),
        "Steel" | "Stainless" | "Titanium" | "Aluminium" | "Carbon"
    ) {
        return Err("Check stock material.".into());
    }
    if !matches!(a.wall_type.as_deref(), Some("uniform" | "butted"))
        || a.wall_type.as_deref() == Some("uniform")
            && (a.start_butt.is_some() || a.end_butt.is_some())
    {
        return Err("Use uniform without butt fields or butted with both ends.".into());
    }
    if length <= 0.
        || a.sections[0].at != 0.
        || (a.sections.last().unwrap().at - length).abs() > 1e-6
    {
        return Err(
            "Include sections at zero and at the full usable length from the reference end.".into(),
        );
    }
    let uniform = || Butt {
        wall,
        length: 0.,
        transition: 0.,
    };
    let mut start = a.start_butt.unwrap_or_else(uniform);
    let mut end = a.end_butt.unwrap_or_else(uniform);
    if start.length + end.length + start.transition + end.transition > length + 1e-6 {
        return Err("Both butt lengths and transitions must fit on the stock.".into());
    }
    if from == "B" {
        a.sections.reverse();
        for row in &mut a.sections {
            row.at = length - row.at
        }
        a.sections[0].at = 0.;
        std::mem::swap(&mut start, &mut end);
    }
    let reference = json!({"name":a.name,"source":a.source,"basis":a.basis,"from":from,"page":a.page,"notes":a.notes,"edited":false});
    let values = json!({"sectionRef":reference,"spec":a.part_number,"material":material,"stock":length,"loss":0.0,"crop":a.crop.unwrap_or(0.),
        "rawButts":true,"customDensity":0.0,"taperStart":0.0,"taper":0.0,"wall":wall,"wa":start.wall,"wb":end.wall,
        "la":start.length,"lb":end.length,"ta":start.transition,"tb":end.transition,"sections":a.sections});
    let patch = json!({"tubes":{(id):values}});
    let next = update(doc, &patch)?;
    let s = solve_doc(&next)?;
    let g: velodraft::model::Geometry =
        serde_json::from_value(next["design"]["g"].clone()).map_err(|e| e.to_string())?;
    if !available(&s, &g, id) {
        return Err("Choose a tube present in this drawing.".into());
    }
    let m = &s.tubes[id];
    let token = unique();
    let item = json!({"group":"tube","tube":id,"patch":patch});
    let reverse = from == "B";
    let proposal = json!({"previewId":token,"ready":true,"applied":false,"saved":false,"tubeProfile":item,
        "reversedFromSource":reverse,"cropDefaulted":a.crop.is_none(),"bendsRetained":m.bends.len(),
        "stockFit":{"usable":length,"blank":m.pattern_ok.then_some(m.blank),"remainingB":m.pattern_ok.then_some(m.stock_plan.crop_b),
            "stockOK":m.stock_plan.stock_ok,"mitersOK":m.pattern_ok,"formed":m.form_ok},
        "next":"Verify station order, H and W, wall, actual stock length and crop. Reference ends now run A to B. For an open drawing, use propose_tube_profile with the previewId. For a private copy, use preview_changes on tubeProfile.patch."});
    Ok((
        Some(Preview {
            id: token,
            doc: next,
            component: item,
        }),
        proposal,
    ))
}
