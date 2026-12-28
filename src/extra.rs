//! Additional frame members are an ordered graph of tube attachments.
//! Stations are developed centreline distances on the solved host. A free
//! end uses a chord in the frame plane with a square cut at its far end.
use crate::{
    form::{at_d, build as form},
    math::{V, unit},
    model::{Design, Profile, Solved},
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

pub(crate) const IDS: [&str; 8] = ["x1", "x2", "x3", "x4", "x5", "x6", "x7", "x8"];
const EPS: f64 = 1e-6;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Endpoint {
    pub tube: String,
    pub at: f64,
    #[serde(default, skip_serializing_if = "is_false")]
    pub from_b: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub angle: Option<f64>,
}
fn is_false(v: &bool) -> bool {
    !*v
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Tube {
    pub id: String,
    pub a: Endpoint,
    pub b: Endpoint,
}

pub fn valid_id(id: &str) -> bool {
    IDS.contains(&id)
}

pub fn active(d: &Design, id: &str) -> bool {
    valid_id(id) && d.extra_tubes.iter().any(|x| x.id == id)
}

pub fn default_profile(id: &str) -> Profile {
    // Start each added member with unused stock. A modified cross brace
    // might include bends, purchased sections or an already trimmed blank.
    let mut t = Design::default().tubes["brace"].clone();
    t.label = format!("Extra tube {}", id.trim_start_matches('x'));
    t
}

pub(crate) fn targets<'a>(d: &'a Design, id: &str) -> Option<(&'a str, &'a str)> {
    d.extra_tubes.iter().find(|t| t.id == id).map(|t| {
        (
            t.a.tube.as_str(),
            if t.b.tube == "free" {
                ""
            } else {
                t.b.tube.as_str()
            },
        )
    })
}

fn identifiers(rows: &[Tube]) -> Result<(), String> {
    if rows.len() > IDS.len() {
        return Err("Use up to eight extra tubes.".into());
    }
    for (i, t) in rows.iter().enumerate() {
        if !valid_id(&t.id) || rows[..i].iter().any(|u| u.id == t.id) {
            return Err("Give each extra tube a different ID from x1 to x8.".into());
        }
    }
    Ok(())
}

pub fn validate(d: &Design) -> Result<(), String> {
    let rows = &d.extra_tubes;
    identifiers(rows)?;
    for id in d.tubes.keys().filter(|id| id.starts_with('x')) {
        if !active(d, id) {
            return Err(format!("Tube profile {id} has no matching extra tube."));
        }
    }
    for id in d.weights.keys().filter_map(|k| k.strip_prefix("tube.")) {
        if valid_id(id) && !active(d, id) {
            return Err(format!("Weight for {id} has no matching extra tube."));
        }
    }
    for (i, t) in rows.iter().enumerate() {
        for (end, p) in [("A", &t.a), ("B", &t.b)] {
            let issue = |msg: &str| format!("{} · End {end} · {msg}", t.id);
            if !(0.0..=10000.).contains(&p.at) {
                return Err(issue("Measure from 0 to 10000 mm along the tube."));
            }
            if p.tube == "free" {
                if end != "B"
                    || p.from_b
                    || p.at < 1.
                    || !p.angle.is_some_and(|a| (-360.0..=360.).contains(&a))
                {
                    return Err(issue(
                        "Only End B can be free. Use a length of at least 1 mm and an angle within ±360° from +X.",
                    ));
                }
                continue;
            }
            if p.angle.is_some() {
                return Err(issue("Use an angle only for a free end."));
            }
            match p.tube.as_str() {
                "ht" | "st" => (),
                "tt" if !d.g.top_present => {
                    return Err(issue("Enable the top tube or choose another attachment."));
                }
                "dt" if !d.g.down_present => {
                    return Err(issue("Enable the down tube or choose another attachment."));
                }
                "brace" if !d.g.brace || !d.g.down_present => {
                    return Err(issue(
                        "Enable the cross brace and down tube or choose another attachment.",
                    ));
                }
                "tt" | "dt" | "brace" => (),
                id if rows[..i].iter().any(|u| u.id == id) => (),
                id if valid_id(id) => {
                    return Err(issue(&format!(
                        "{id} must be an earlier extra tube. Move this connection before removing or reordering it."
                    )));
                }
                _ => {
                    return Err(issue(
                        "Attach to a main tube, cross brace or earlier extra tube.",
                    ));
                }
            }
        }
    }
    Ok(())
}

/// Treat the array as one ordered edit, preserving the profile of every
/// retained ID. Remove paint and measured mass for deleted IDs so reusing
/// an empty slot cannot accidentally bring back the previous dimensions.
pub(crate) fn edit(doc: &mut Value, patch: &Value) -> Result<(), String> {
    let Some(v) = patch.get("extraTubes") else {
        return Ok(());
    };
    let rows: Vec<Tube> =
        serde_json::from_value(v.clone()).map_err(|e| format!("Check the extra tube list. {e}"))?;
    identifiers(&rows)?;
    let d = &mut doc["design"];
    let profiles = d["tubes"]
        .as_object_mut()
        .ok_or("Missing frame tube profiles.")?;
    let removed = profiles
        .keys()
        .filter(|id| valid_id(id) && !rows.iter().any(|t| &t.id == *id))
        .cloned()
        .collect::<Vec<_>>();
    for id in &removed {
        profiles.remove(id);
    }
    for t in &rows {
        profiles
            .entry(t.id.clone())
            .or_insert_with(|| json!(default_profile(&t.id)));
    }
    d["extraTubes"] = json!(rows);
    for id in &removed {
        if let Some(w) = doc["design"]
            .get_mut("weights")
            .and_then(Value::as_object_mut)
        {
            w.remove(&format!("tube.{id}"));
        }
        if let Some(p) = doc["style"]
            .get_mut("paintTubes")
            .and_then(Value::as_object_mut)
        {
            p.remove(id);
        }
        if let Some(masks) = doc["style"].get_mut("paintMasks").and_then(Value::as_array_mut) {
            masks.retain(|m| m["tube"] != *id);
        }
    }
    Ok(())
}

pub(crate) fn rotate_patch(d: &Design, patch: &mut Value, pitch: f64) {
    if pitch.abs() < 1e-10 || !d.extra_tubes.iter().any(|x| x.b.tube == "free") {
        return;
    }
    let mut rows = d.extra_tubes.clone();
    for t in &mut rows {
        if let Some(a) = &mut t.b.angle {
            *a = (*a + pitch + 180.).rem_euclid(360.) - 180.;
        }
    }
    patch["extraTubes"] = json!(rows);
}

fn station(s: &Solved, id: &str, end: &str, p: &Endpoint) -> Result<V, String> {
    let key = &p.tube;
    let host = s
        .tubes
        .get(key)
        .ok_or_else(|| format!("{id} · End {end} · Missing receiving tube {key}."))?;
    if !host.form_ok {
        return Err(format!(
            "{id} · End {end} · Resolve the bends on {key} before placing this connection."
        ));
    }
    if p.at > host.length + EPS {
        let from = if p.from_b { "B" } else { "A" };
        return Err(format!(
            "{id} · End {end} · {:.2} mm from {key} {from} is beyond its {:.2} mm length. Move the connection.",
            p.at, host.length
        ));
    }
    let distance = if p.from_b { host.length - p.at } else { p.at };
    Ok(at_d(host, distance.clamp(0., host.length)))
}

pub(crate) fn build(d: &Design, s: &mut Solved) -> Result<(), String> {
    for spec in &d.extra_tubes {
        let id = &spec.id;
        if (spec.a.tube == "brace" || spec.b.tube == "brace")
            && (!(0.0..=s.tubes["st"].length).contains(&d.g.brace_a)
                || !(0.0..=s.tubes["dt"].length).contains(&d.g.brace_b))
        {
            return Err(format!(
                "{id} · Move both cross brace ends onto their receiving tubes first."
            ));
        }
        let a = station(s, id, "A", &spec.a)?;
        let b = if spec.b.tube == "free" {
            a + unit(spec.b.angle.ok_or("Missing free end angle.")?) * spec.b.at
        } else {
            station(s, id, "B", &spec.b)?
        };
        if !a.finite() || !b.finite() || a.distance(b) < 1. - EPS {
            return Err(format!(
                "{id} · Separate the tube endpoints by at least 1 mm."
            ));
        }
        let member = form(id, a, b, &d.tubes[id], &d.g, &mut s.issues);
        s.pt(&format!("{id}A"), a);
        s.pt(&format!("{id}B"), b);
        s.set(&format!("{id}Length"), member.length);
        s.tubes.insert(id.clone(), member);
    }
    Ok(())
}

// A joint with its own host is intentional. Screen all other fixed
// members once, with the same section bounds used for suspension. This
// is conservative for an oval and around formed corners.
pub(crate) fn check(d: &Design, s: &mut Solved) {
    use crate::linkage::clearance::{fixed_frame, segment, tire};
    use std::collections::BTreeSet;
    if d.extra_tubes.is_empty() {
        return;
    }
    let fixed = fixed_frame(d, s);
    let g = &d.g;
    let front = s.p["front"];
    let start = s.p.get("unloadedAxle").copied().unwrap_or(front);
    let end = s.p.get("bottomOutAxle").copied().unwrap_or(front);
    let samples = if start.distance(end) > EPS { 10 } else { 0 };
    for (i, t) in d.extra_tubes.iter().enumerate() {
        let id = &t.id;
        if !s.tubes[id].form_ok {
            continue;
        }
        let mut nearby = BTreeSet::new();
        let others = fixed
            .iter()
            .filter(|bar| {
                let key = &bar.code;
                key != &t.a.tube
                    && key != &t.b.tube
                    && (!valid_id(key) || d.extra_tubes[..i].iter().any(|r| &r.id == key))
            })
            .collect::<Vec<_>>();
        for a in fixed.iter().filter(|bar| &bar.code == id) {
            for &b in &others {
                let (u, v, x, y) = (a.start, a.end, b.start, b.end);
                let limit = a.radius + b.radius + g.min_gap.max(0.);
                if u.x.min(v.x) > x.x.max(y.x) + limit
                    || u.x.max(v.x) < x.x.min(y.x) - limit
                    || u.y.min(v.y) > x.y.max(y.y) + limit
                    || u.y.max(v.y) < x.y.min(y.y) - limit
                {
                    continue;
                }
                if segment(u, v, x, y, a.radius, b.radius).0 < g.min_gap.max(EPS) {
                    nearby.insert(b.part.as_str());
                }
            }
            // The full-suspension inspector samples its own tire sweeps.
            if d.linkage.is_none() {
                if tire(
                    a.start,
                    a.end,
                    a.radius,
                    s.p["rear"],
                    g.rear_dia / 2.,
                    g.rear_tire,
                )
                .0 < g.min_gap.max(EPS)
                {
                    nearby.insert("rear tire");
                }
                if (0..=samples).any(|k| {
                    let axle = start.lerp(end, k as f64 / samples.max(1) as f64);
                    tire(
                        a.start,
                        a.end,
                        a.radius,
                        axle,
                        g.front_dia / 2.,
                        g.front_tire,
                    )
                    .0 < g.min_gap.max(EPS)
                }) {
                    nearby.insert("front tire");
                }
            }
        }
        if !nearby.is_empty() {
            let names = nearby.into_iter().collect::<Vec<_>>().join(", ");
            s.flag(
                "warning",
                id,
                "extraTubes",
                format!("{} · Check clearance to {names}. The estimated tube envelope reaches the requested gap.",d.tubes[id].label)
            );
        }
    }
}
