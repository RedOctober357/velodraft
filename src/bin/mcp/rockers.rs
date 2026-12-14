//! Read-only pivot research and paired rocker previews. No web requests,
//! live writes, merchant names from the shop or shop defaults are needed.
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use velodraft::{
    linkage::{
        self,
        plates::{self, SOURCES},
    },
    model::Design,
    project,
};

const ZONES: [&str; 9] = [
    "all", "upper", "lower", "rear", "shock", "coupler", "horst", "main", "other",
];
const HARDWARE: [&str; 10] = [
    "plates", "banks", "rocker", "offsets", "boltF", "widthF", "spacerF", "gapF", "minimum", "od",
];

pub fn schemas(mut add: impl FnMut(&str, &str, Value, &[&str], bool)) {
    let text = json!({"type":"string","minLength":1,"maxLength":80});
    let size = |lo: f64, hi: f64| json!({"type":"number","minimum":lo,"maximum":hi});
    let limits = json!({"id":size(2.,80.),"od":size(5.,130.),"width":size(1.,75.)});
    add(
        "pivot_bearings",
        "Search the offline pivot bearing study before or after opening a design. Brand and model are substrings, code is an exact family. Dimensions in mm. Zone upper includes rocker hardware. Returns prevalence, dimensions and supplier evidence, never an engineering recommendation. Enable sources for frame-level citations. Set extended true for a separate Enduro product list, filtered by part code or family, id, od and body width or span. The product list makes no frame assignments.",
        json!({"brand":text,"model":text,"zone":{"type":"string","enum":ZONES},"code":text,
         "id":limits["id"],"od":limits["od"],"width":limits["width"],"sources":{"type":"boolean"},"extended":{"type":"boolean"}}),
        &[],
        true,
    );
    let bank = json!({"type":"object","additionalProperties":false,
   "properties":{"bearing":{"oneOf":[{"type":"string","enum":plates::available_presets()},
      {"type":"object","additionalProperties":false,"required":["id","od","width"],"properties":limits},{"type":"null"}]},
      "extension":{"type":["object","null"],"additionalProperties":false,"required":["inside","outside"],
       "description":"Mirrored inner race projection in mm beyond each outer ring face. Inside faces the bicycle center. Enter both projections explicitly for an extended preset. Optional diameter is the projecting ring OD. Count two per pivot. Null clears measured extension.",
       "properties":{"inside":size(0.,50.),"outside":size(0.,50.),"diameter":{"type":["number","null"],"minimum":2,"maximum":130}}},
      "gramsEach":{"type":["number","null"],"minimum":0.01,"maximum":5000,"description":"Measured mass of one bearing. Null restores the catalog or scaled estimate. A different part resets the reading."},
      "count":{"type":["integer","null"],"minimum":1,"maximum":8}}});
    let seat = json!({"type":"object","additionalProperties":false,"properties":{
   "face":{"type":"string","enum":["inside","outside","through"]},"land":size(0.,40.),"recess":size(0.,50.),
   "join":{"enum":["inboard","outboard",null]},"supportWidth":{"type":["number","null"],"minimum":0.1,"maximum":360},
   "shift":size(-180.,180.)}});
    let map = |ids: &str, item: Value| json!({"type":"object","propertyNames":{"enum":ids.chars().map(|v|v.to_string()).collect::<Vec<_>>()},"additionalProperties":item});
    let window = json!({"type":["object","null"],"additionalProperties":false,
      "description":"Nominal through window. Minimum rim and seat web in mm, plus tangent corner radius. Null restores the solid plate. The motion sweep still checks the solid region.",
      "properties":{"rim":size(0.1,250.),"seatWeb":size(0.1,250.),"radius":size(0.5,200.)}});
    let optional = |lo: f64, hi: f64| json!({"type":["number","null"],"minimum":lo,"maximum":hi});
    let pack = json!({"type":"object","additionalProperties":false,
      "description":"Measured spacer or F stand-off plus individual shim thicknesses. Null spacer is unmeasured and requires empty shims. Cap is an axial collar at the opposite ring face or an outer washer at F. Enter maximum contacting ODs.",
      "properties":{"spacer":optional(0.,360.),"shims":{"type":"array","maxItems":16,"items":size(0.001,25.)},
         "spacerOd":optional(1.,180.),"cap":size(0.,100.),"capOd":optional(1.,180.)}});
    let mut other = pack.clone();
    other["type"] = json!(["object", "null"]);
    let bolt = json!({"type":["object","null"],"additionalProperties":false,
      "description":"External receiver only. Measure length to tip, first usable thread start and last usable thread end from under head. Receiver inset, thread depth and optional blind bottom measured from its seat. Target is your overlap requirement. Supply all dimensions on first entry. Partial edits are allowed afterwards. Null clears.",
      "properties":{"diameter":size(1.,80.),"headOd":size(1.,180.),"headHeight":size(0.1,120.),
         "length":size(0.1,800.),"start":size(0.,800.),"end":size(0.1,800.),
         "nutOd":size(1.,180.),"nutHeight":size(0.1,180.),"inset":size(0.,180.),"depth":size(0.01,180.),
         "bottom":optional(0.01,180.),"target":optional(0.001,180.)}});
    let axle = json!({"type":["object","null"],"additionalProperties":false,
      "description":"One trial per plate hole. Empty object enables a spacer check. Null deletes it. Left omitted initially or set to null mirrors drive. Independent left is a complete pack. Use headOnDrive for through bolts only. Grams covers both sides together without bearings. Tolerance applies to each spacer separately.",
      "properties":{"drive":pack,"left":other,"headOnDrive":{"type":"boolean"},"tolerance":size(0.,5.),"bolt":bolt,"grams":optional(0.01,5000.)}});
    let spec = json!({"type":["object","null"],"additionalProperties":false,
   "description":"Matched pairs. Enable with enabled true. D/G are frame bosses. C/H/J are moving lugs. F is the shock eye. Gap is inside to inside, land is radial and shift is positive toward drive. Density in g per cubic cm.",
   "properties":{"enabled":{"type":"boolean"},"gap":size(1.,360.),"secondGap":size(1.,360.),"edge":size(0.1,75.),
     "minimumWeb":size(0.,100.),"density":size(0.1,25.),"seats":map("CDGHJ",seat),"axles":map("CDFGHJ",axle),"window":window,"secondWindow":window}});
    let hw = json!({"type":"object","minProperties":1,"additionalProperties":false,
   "description":"Optional trial patch to linkage.hardware only. Omit for the current design. rocker is stock thickness. offsets are positive [drive, non-drive] mm from center. Matched plates use two bearings per pivot.",
   "properties":{"plates":spec,"banks":map("ABCDGHJ",bank),"rocker":size(1.,45.),
      "offsets":map("ABCDFGHJ",json!({"type":"array","minItems":2,"maxItems":2,"items":size(0.,250.)})),
      "boltF":size(2.,50.),"widthF":size(1.,150.),"spacerF":size(0.,100.),"gapF":size(1.,200.),
      "minimum":size(0.,100.),"od":size(4.,120.)}});
    add(
        "rocker_study",
        "Inspect the current suspension pivots and optional paired plates. Supply hardware to preview a change without applying it. For a first Horst study try hardware.plates.enabled true. Returns a candidate patch, actual bearing banks, both faces per hand with any opening, bolt and spacer stacks, optional plates.axles trials for external receivers, holds and sampled plate clearances. Check physical loads and fit. No fabrication approval.",
        json!({"hardware":hw}),
        &[],
        true,
    );
}

fn norm(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}
fn filter(args: &Value, k: &str) -> Result<String, String> {
    let Some(s) = args.get(k) else {
        return Ok(String::new());
    };
    let s = s.as_str().ok_or_else(|| format!("Enter text for {k}."))?;
    let n = norm(s);
    if s.chars().count() > 80 || n.is_empty() {
        return Err(format!("Use 1 to 80 characters for {k}."));
    }
    Ok(n)
}
fn string(v: &Value, k: &str) -> String {
    v[k].as_str().unwrap_or_default().to_owned()
}

pub fn search(args: &Value) -> Result<Value, String> {
    let brand = filter(args, "brand")?;
    let model = filter(args, "model")?;
    let code = filter(args, "code")?;
    let zone = if let Some(v) = args.get("zone") {
        v.as_str()
            .filter(|s| ZONES.contains(s))
            .ok_or("Choose a listed zone.")?
    } else {
        "all"
    };
    for (k, lo, hi) in [("id", 2., 80.), ("od", 5., 130.), ("width", 1., 75.)] {
        if let Some(n) = args.get(k) {
            n.as_f64()
                .filter(|n| (lo..=hi).contains(n))
                .ok_or_else(|| format!("Enter {k} in mm within {lo} to {hi}."))?;
        }
    }
    let sources = if let Some(v) = args.get("sources") {
        v.as_bool().ok_or("sources must be true or false.")?
    } else {
        !brand.is_empty() || !model.is_empty() || !code.is_empty()
    };
    // Collapse model variants according to the complete multiset of
    // sizes and quantities in the selected zone, prior to size filtering.
    let mut groups = vec![];
    for g in SOURCES["groups"].as_array().unwrap() {
        if !norm(&string(g, "brand")).contains(&brand) {
            continue;
        }
        let frames = g["frames"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|v| norm(&string(v, "model")).contains(&model))
            .collect::<Vec<_>>();
        if frames.is_empty() {
            continue;
        }
        let uses = g["uses"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|v| zone == "all" || v["zone"] == zone)
            .collect::<Vec<_>>();
        if uses.is_empty() {
            continue;
        }
        let mut list = BTreeMap::<String, u64>::new();
        for v in &uses {
            *list.entry(string(v, "code")).or_default() += v["qty"].as_u64().unwrap();
        }
        groups.push((g, frames, uses, list))
    }
    let n = groups.iter().map(|(_, f, _, _)| f.len()).sum::<usize>();
    let lists = groups
        .iter()
        .map(|(_, _, _, list)| list)
        .collect::<BTreeSet<_>>()
        .len();
    let mut result = vec![];
    let mut picked = BTreeSet::new();
    for b in SOURCES["bearings"].as_array().unwrap() {
        let key = string(b, "code");
        if !code.is_empty() && norm(&key) != code {
            continue;
        }
        let same = |k: &str, t: &str| {
            args[k]
                .as_f64()
                .is_some_and(|d| (d - b[t].as_f64().unwrap()).abs() < 1e-6)
        };
        if ["id", "od", "width"].iter().any(|k| {
            args.get(k).is_some() && !same(k, k) && !(*k == "width" && same("width", "span"))
        }) {
            continue;
        }
        let mut tally = 0;
        let mut distinct = BTreeSet::new();
        let mut brands = BTreeSet::new();
        for (g, frames, _, list) in &groups {
            if !list.contains_key(&key) {
                continue;
            }
            distinct.insert(list);
            brands.insert(string(g, "brand"));
            tally += frames.len();
        }
        if tally == 0 {
            continue;
        }
        picked.insert(key.clone());
        result.push(json!({"family":b,"preset":plates::can_apply(&key),"builds":tally,"inventories":distinct.len(),"brands":brands}))
    }
    result.sort_by_key(|r| {
        (
            std::cmp::Reverse(r["builds"].as_u64()),
            std::cmp::Reverse(r["brands"].as_array().unwrap().len()),
            string(&r["family"], "code"),
        )
    });
    let mut response = json!({
     "date":SOURCES["date"],"zone":zone,"units":"mm. gramsEach refers to the example only. id is bore, od outside diameter. Check width, span, seal, variants and retention separately.",
     "scope":{"builds":n,"inventories":lists},"families":result,
     "method":"One hit per build. Inventories collapse identical size and quantity lists in the chosen zone. Scope is calculated before the size filter. The sample favors Yeti and Santa Cruz. Prevalence is not a load rating or a part recommendation.",
     "evidence":{"part":"Enduro on the service parts list","model":"Enduro named on the model specification","platform":"Brand listed by Enduro only, frame supplier unconfirmed","listed":"No supplier confirmed"},
     "manufacturerReference":SOURCES["references"]["supplier"]
    });
    if let Some(extra) = args.get("extended")
        && extra.as_bool().ok_or("extended must be true or false.")?
    {
        let variants: Vec<_> = plates::races::PRODUCTS
            .iter()
            .filter(|v| {
                let family = v.code.split('-').next().unwrap().trim_start_matches("DR");
                let matches = |key: &str, value: f64| {
                    args[key].as_f64().is_none_or(|q| (q - value).abs() < 1e-6)
                };
                (code.is_empty()
                    || code == norm(&v.code)
                    || code == norm(&v.part)
                    || code == norm(family))
                    && matches("id", v.id)
                    && matches("od", v.od)
                    && (matches("width", v.width) || matches("width", v.span))
            })
            .collect();
        response["extended"] = json!({
            "parts":variants,
            "note":"Separate supplier examples, independent of frame, brand and zone. Width is the seat body. Span is total. Confirm the projecting ring, installed direction and projection OD on the actual part. Set bearing to the code, count to 2 and extension.inside + extension.outside to span minus width. If innerConfirmed is false, verify which ring projects and use a measured bearing before clearing fit."
        });
    }
    if sources {
        let mut refs = vec![];
        for (g, frames, uses, _) in groups {
            let matched = uses
                .into_iter()
                .filter(|v| picked.contains(&string(v, "code")))
                .collect::<Vec<_>>();
            if !matched.is_empty() {
                refs.push(json!({"brand":g["brand"],"frames":frames,"location":g["location"],"note":g["note"],"uses":matched}))
            }
        }
        response["sources"] = json!(refs);
    }
    Ok(response)
}

// Derive every flip from the same top-out datum. The first two nodes
// register each physical plate in the same +X direction after a flip.
fn faces(p: &Value) -> Vec<Value> {
    let holes = p["holes"].as_array().unwrap();
    let mut out = vec![];
    for (i, side) in ["drive", "non-drive"].iter().enumerate() {
        for face in ["inside", "outside"] {
            let sign = if (i == 0) == (face == "outside") {
                1.
            } else {
                -1.
            };
            let mut centers = vec![];
            for h in holes {
                let q = &h["local"];
                let y = q[1].as_f64().unwrap() * sign;
                let pocket = if h["face"] == "through" {
                    "through"
                } else if h["face"] == face {
                    "opens here"
                } else {
                    "reverse"
                };
                centers.push(json!({"id":h["id"],"x":q[0],"y":if y.abs()<1e-9{0.}else{y},
          "seat":pocket,"pivotSpacer":h["stack"]["spacer"][i]}))
            }
            let mut view = json!({"side":side,"faceUp":face,"centers":centers});
            if let Some(corners) = p["window"]["centers"].as_array() {
                let arcs: Vec<Value> = corners
                    .iter()
                    .enumerate()
                    .map(|(j, q)| {
                        let y = q[1].as_f64().unwrap() * sign;
                        json!({"id":format!("W{}",j+1),"x":q[0],"y":if y.abs()<1e-9{0.}else{y}})
                    })
                    .collect();
                view["windowCenters"] = json!(arcs);
            }
            out.push(view)
        }
    }
    out
}
pub fn study(doc: &Value, args: &Value) -> Result<Value, String> {
    let (proposal, patch) = if let Some(hw) = args.get("hardware") {
        let fields = hw
            .as_object()
            .filter(|v| !v.is_empty())
            .ok_or("Provide a nonempty hardware patch or omit it to inspect the current design.")?;
        for key in fields.keys() {
            if !HARDWARE.contains(&key.as_str()) {
                return Err(format!("Use preview_changes for hardware.{key}."));
            }
        }
        if !doc["design"]["linkage"].is_object() {
            return Err("Choose a suspension mechanism first.".into());
        }
        let patch = json!({"linkage":{"hardware":hw}});
        (project::update(doc, &patch)?, patch)
    } else {
        (doc.clone(), Value::Null)
    };
    let d: Design =
        serde_json::from_value(proposal["design"].clone()).map_err(|e| e.to_string())?;
    let a = linkage::setup(&d)?;
    let s = project::solve_doc(&proposal)?;
    let detail = linkage::sweep::report(
        &d,
        &s,
        &json!({"samples":3,"gears":false,"rows":false,"clearance":true}),
    )?;
    let h = &detail["hardware"];
    let mut pairs = h["rockers"].as_array().cloned().unwrap_or_default();
    for p in &mut pairs {
        let views = faces(p);
        let ok = ["cutHolds", "fitHolds"]
            .iter()
            .all(|k| p[k].as_array().is_some_and(|v| v.is_empty()));
        p["templateStatus"] = json!(if ok { "Nominal mock-up only" } else { "Hold" });
        p["views"] = json!(views);
    }
    let plate_gaps = detail["gaps"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|g| string(g, "check").to_lowercase().contains("plate"))
        .collect::<Vec<_>>();
    let misses = plate_gaps
        .iter()
        .filter(|g| g["value"].as_f64() < g["minimum"].as_f64())
        .count();
    let note = if a.layout == linkage::Layout::Direct {
        "A direct swingarm has no matched rocker pair."
    } else if pairs.is_empty() {
        "Preview hardware.plates.enabled true for two plates with one bearing per plate at each pivot."
    } else {
        "Mock-up dimensions only. Check both plate faces against the physical assembly. Verify loads, fasteners, fit, seals, clearance and retention separately. No structural approval."
    };
    Ok(
        json!({"layout":a.layout,"preview":!patch.is_null(),"patch":patch,"saved":false,
    "units":"mm, degrees and grams. Plate mass is for two plates. Opening area is per plate in square mm, saved grams per pair. Window webs follow the hole order. W1 onwards mark tangent arc centers in physical order, mirrored on a face flip. Hole world coordinates are top-out BB X forward and Y up. Local coordinates are drive outside. Axle paths use signed Z from bike center, positive drive. Spacer residual above zero is short. Measured grip assumes the entered parts touch. Compare it with the required grip. Thread intervals are geometric only.",
    "orientation":"Place the first letter of the key at zero, the second to the right. Read +Y up on the selected face. Stack pairs are [drive, non-drive]. The section seen from behind puts drive on the right. Reverse pockets open on the other face. Negative spacer means interference.",
    "settings":a.hardware.plates,"bearingCount":h["bearings"],"hardwareMass":h["hardwareMass"],"pivots":h["pivots"],"shockEnds":h["eyes"],
    "rockers":pairs,"holds":h["holds"],"plateGaps":plate_gaps,"belowTarget":misses,
    "screening":"Plate sweep treats each outline as solid across its holes and openings. Sleeves and spacer diameters, fasteners, loads and detailed lug shapes are not validated. See suspension_report for other checks.",
    "note":note,"next":"Read the holds, then preview_changes with patch before any private change. Use the desktop Rockers tab for a 1:1 paper mock-up and DXF."}),
    )
}
