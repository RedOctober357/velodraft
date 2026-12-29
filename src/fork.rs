//! Rigid fork construction. Lengths parallel to the steering axis are positive
//! toward the axle. The crown-race seat is the origin. Positive lead is forward
//! in the offset direction, perpendicular to the steerer. Z is drive side.
use crate::{math::*, model::*, project::merge};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::LazyLock;
mod checks;
mod fixture;
pub use fixture::{report, Jig};

pub static EXAMPLE: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(include_str!("fork.json")).unwrap());
pub fn member(id: &str) -> bool {
    matches!(id, "fs" | "fb" | "fbL" | "fc" | "fcL")
}

#[derive(Debug, Copy, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Unicrown,
    Segmented,
    Socket,
}
#[derive(Debug, Copy, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Tip {
    Socket,
    Barrel,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Fork {
    pub kind: Kind,
    #[serde(default)]
    pub bend_die: String,
    #[serde(default)]
    pub shoulder_die: String,
    pub joint: f64,
    pub tail: f64,
    pub above: f64,
    pub gap: f64,
    pub span: f64,
    pub drop: f64,
    pub lead: f64,
    pub radius: f64,
    pub cap: f64,
    pub insertion: f64,
    pub dropout: Tip,
    pub rise: f64,
    pub shift: f64,
    pub outset: f64,
    pub boss_diameter: f64,
    pub boss_width: f64,
    pub lower: bool,
    pub bend_height: f64,
    pub bend_offset: f64,
    pub bend_out: f64,
    pub bend_radius: f64,
    pub end_grams: f64,
    pub crown_grams: f64,
}
impl Fork {
    pub fn dies(&self) -> Vec<String> {
        let mut dies = vec![];
        if self.lower {
            dies.push(self.bend_die.clone());
        }
        if self.kind == Kind::Unicrown {
            dies.push(self.shoulder_die.clone());
        }
        dies
    }
    pub fn validate(&self, d: &Design) -> Result<(), String> {
        if [&self.bend_die, &self.shoulder_die]
            .iter()
            .any(|x| x.len() > 240 || x.chars().any(char::is_control))
        {
            return Err("Invalid fork die ID.".into());
        }
        let g = &d.g;
        if g.fork_type != "rigid" || g.travel != 0. || g.sag != 0. || !g.fork_model.is_empty() {
            return Err(
                "A fabricated fork is rigid. Remove the fork build before selecting suspension."
                    .into(),
            );
        }
        for (name, v, min, max) in [
            ("joint below race", self.joint, 0., 300.),
            ("steerer below race", self.tail, 1., 450.),
            ("spacers above stem", self.above, 0., 250.),
            ("preload gap", self.gap, 0., 50.),
            ("crown width", self.span, 20., 420.),
            ("shoulder drop", self.drop, 0., 250.),
            ("shoulder lead", self.lead, -180., 180.),
            ("shoulder radius", self.radius, 1., 600.),
            ("blade extension", self.cap, 0., 200.),
            ("socket depth", self.insertion, 0., 180.),
            ("tip above axle", self.rise, 0., 250.),
            ("tip offset", self.shift, -200., 200.),
            ("tip from hub face", self.outset, -50., 200.),
            ("barrel OD", self.boss_diameter, 2., 160.),
            ("barrel width", self.boss_width, 1., 160.),
            ("lower bend height", self.bend_height, 1., 700.),
            ("lower bend offset", self.bend_offset, -300., 300.),
            ("lower bend splay", self.bend_out, -150., 150.),
            ("lower bend radius", self.bend_radius, 1., 3000.),
            ("dropout pair weight", self.end_grams, 0., 3000.),
            ("crown weight", self.crown_grams, 0., 3000.),
            ("front hub width", g.front_hub, 30., 300.),
            ("axle diameter", g.front_axle, 1., 60.),
            ("tire width", g.front_tire, 1., g.front_dia.min(300.)),
            ("crown depth", g.crown_depth, 0., 300.),
            ("steerer diameter", g.steerer, 10., 100.),
            ("race diameter", g.crown_race, 10., 120.),
        ] {
            if !(min..=max).contains(&v) {
                return Err(format!("Check fork {name}. Enter {min} to {max}."));
            }
        }
        if g.front_hub / 2. + self.outset <= 0. {
            return Err("The fork ends have crossed the hub center.".into());
        }
        for id in ["fs", "fb", "fc"] {
            let t = d
                .tubes
                .get(id)
                .ok_or("Missing fork stock. Reopen the fork build.")?;
            if !t.bends.is_empty() || !matches!(t.mode.as_str(), "points" | "") {
                return Err("Edit fork bends in the fork layout.".into());
            }
            if id != "fb"
                && ((t.h - t.w).abs() > 1e-6
                    || (t.h2 - t.w2).abs() > 1e-6
                    || id == "fc" && (t.h - t.h2).abs() > 1e-6)
            {
                return Err("Steerers and segmented crown tubes need round stock. Use parallel crown tubes.".into());
            }
            if id == "fs"
                && ((t.h2 - g.steerer).abs() > 1e-6
                    || (t.taper_start - self.tail).abs() > 1e-6
                    || ((t.h - t.h2).abs() > 1e-6 && t.taper <= 0.))
            {
                return Err("Check the steerer OD, taper length and race position.".into());
            }
        }
        Ok(())
    }
}

// Edits are transactional. Preserve the installed crown position on conversion,
// including the hardtail's modeled sag, unless a new length was supplied.
pub(crate) fn edit(doc: &mut Value, base: &mut Value, patch: &Value) -> Result<(), String> {
    let current = doc["design"]["forkBuild"].is_object();
    let pick = patch["choices"].get("fork").is_some()
        || base["g"]["forkType"] == "suspension"
        || base["g"]["forkModel"]
            .as_str()
            .is_some_and(|v| !v.is_empty());
    let cfg = patch.get("forkBuild");
    if pick && cfg.is_some_and(Value::is_object) {
        return Err("Choose a catalog fork or a custom build in one edit.".into());
    }
    if pick || cfg.is_some_and(Value::is_null) {
        if current {
            doc["design"].as_object_mut().unwrap().remove("forkBuild");
            for id in ["fs", "fb", "fc"] {
                doc["design"]["tubes"].as_object_mut().unwrap().remove(id);
            }
        }
        return Ok(());
    }
    if !current && cfg.is_none() {
        return Ok(());
    }
    if let Some(c) = cfg {
        if !c.is_object() {
            return Err("Supply forkBuild dimensions or null to remove the custom fork.".into());
        }
    }
    if !current {
        let g = &doc["design"]["g"];
        let mut set = json!({"forkType":"rigid","forkMode":"axial","forkModel":"","forkTrim":"","forkArch":"auto","forkBsd":0,
     "sag":0,"travel":0,"forkHub":0,"forkAxle":0,"forkMinBrake":0,"forkMaxBrake":0,
     "forkMaxEdge":0,"forkMaxWidth":0,"forkMaxDiameter":0});
        if patch["g"].get("forkLength").is_none() {
            let s = crate::project::solve_doc(doc)?;
            let height = s.p["crown"] - s.p["front"];
            let axial = height.dot(up(g["headAngle"].as_f64().unwrap_or(70.)));
            let rake = base["g"]["rake"]
                .as_f64()
                .or_else(|| g["rake"].as_f64())
                .unwrap_or(0.);
            base["g"]["forkLength"] = json!(if patch["g"]["forkMode"] == "direct" {
                axial.hypot(rake)
            } else {
                axial
            });
        }
        if patch["g"].get("forkMode").is_none() {
            base["g"]["forkMode"] = json!("axial");
        }
        if patch["g"].get("crownDepth").is_none() {
            base["g"]["crownDepth"] = json!(45.);
        }
        merge(&mut set, &base["g"]);
        base["g"] = set;
        doc["design"]["forkBuild"] = EXAMPLE["forkBuild"].clone();
        merge(&mut doc["design"]["tubes"], &EXAMPLE["tubes"]);
        let dia = if g_dia(doc, &base["g"], "crownRace") < 35. {
            g_dia(doc, &base["g"], "steerer")
        } else {
            38.1
        };
        for k in ["h", "w"] {
            doc["design"]["tubes"]["fs"][k] = json!(dia)
        }
        for (section, key) in [
            ("choices", "fork"),
            ("components", "fork"),
            ("installed", "FORK"),
        ] {
            if let Some(m) = doc["hardware"][section].as_object_mut() {
                m.remove(key);
            }
        }
    }
    if let Some(c) = cfg {
        if c["dropout"] == "barrel"
            && doc["design"]["forkBuild"]["dropout"] != "barrel"
            && c.get("outset").is_none()
        {
            let width = c["bossWidth"]
                .as_f64()
                .or_else(|| doc["design"]["forkBuild"]["bossWidth"].as_f64())
                .unwrap_or(30.);
            doc["design"]["forkBuild"]["outset"] = json!(width / 2.);
        }
        merge(&mut doc["design"]["forkBuild"], c);
    }
    Ok(())
}
fn g_dia(doc: &Value, base: &Value, key: &str) -> f64 {
    base[key]
        .as_f64()
        .or_else(|| doc["design"]["g"][key].as_f64())
        .unwrap_or_default()
}
pub(crate) fn sync(doc: &mut Value, patch: &Value) -> Result<(), String> {
    let d = &mut doc["design"];
    if d["forkBuild"].is_object() {
        for (k, v) in [
            ("taperStart", d["forkBuild"]["tail"].clone()),
            ("h2", d["g"]["steerer"].clone()),
            ("w2", d["g"]["steerer"].clone()),
        ] {
            if patch["tubes"]["fs"]
                .get(k)
                .is_some_and(|n| n.as_f64() != v.as_f64())
            {
                return Err(
                    "Set the steerer top OD in Headset and its lower extension in Fork.".into(),
                );
            }
            d["tubes"]["fs"][k] = v;
        }
    }
    Ok(())
}

// A blade runs from its dropout seat (or barrel axis) to the crown. In a
// segmented fork the blade runs beyond the crown-tube axis to its cap.
pub(crate) fn build(d: &Design, out: &mut Solved) -> Result<(), String> {
    let Some(f) = &d.fork_build else {
        return Ok(());
    };
    let c = out.p["crown"];
    let g = &d.g;
    let u = up(g.head_angle);
    let v = forward(g.head_angle);
    let axle = out.p["front"];
    let axial = out.m["forkAxial"];
    let bar = f.dropout == Tip::Barrel;
    let rise = if bar { 0. } else { f.rise };
    let shift = if bar { 0. } else { f.shift };
    let low = c - u * f.tail;
    let cut = out.m["steererLength"] + f.above - f.gap;
    if cut < 5. {
        return Err("The steerer stops below the crown race. Check the preload gap.".into());
    }
    let top = c + u * cut;
    let joint = c - u * f.joint;
    let height = f.joint + if f.kind == Kind::Socket { 0. } else { f.drop };
    let room = axial - height - rise;
    if room < 10. {
        return Err("The crown and fork-end seats overlap. Check the fork length.".into());
    }
    if f.lower && f.bend_height >= room - 1. {
        return Err("The rake bend must lie below the shoulder and above the tip.".into());
    }
    let steer = crate::form::build("fs", low, top, &d.tubes["fs"], g, &mut out.issues);
    out.tubes.insert("fs".into(), steer);
    out.pt("forkSeat", joint);
    out.pt("forkBase", low);
    out.pt("forkCut", top);
    for (hand, blade, tube) in [(1., "fb", "fc"), (-1., "fbL", "fcL")] {
        let z = Z * hand;
        let a = axle + u * rise + v * shift + z * (g.front_hub / 2. + f.outset);
        let shoulder = c - u * height + v * f.lead + z * (f.span * 0.5);
        let mut corners = vec![];
        let mut prev = a;
        if f.lower {
            let bend = a
                + u * f.bend_height
                + v * (f.bend_offset - shift - g.rake)
                + z * (f.bend_out
                    + (f.span / 2. - g.front_hub / 2. - f.outset) * f.bend_height / room);
            corners.push((bend, f.bend_radius));
            prev = bend;
        }
        let b = match f.kind {
            Kind::Unicrown => {
                corners.push((shoulder, f.radius));
                joint
            }
            Kind::Segmented => {
                // Crown tubes run inboard at A to outboard at B.
                let mut t =
                    crate::form::build(tube, joint, shoulder, &d.tubes["fc"], g, &mut out.issues);
                t.fork_angle = g.head_angle;
                out.tubes.insert(tube.into(), t);
                shoulder + (shoulder - prev).norm() * f.cap
            }
            Kind::Socket => shoulder,
        };
        let mut t = crate::form::with_corners(
            blade,
            a,
            b,
            &d.tubes["fb"],
            g,
            &mut out.issues,
            Some(corners),
        );
        t.fork_angle = g.head_angle;
        t.fork_dies = f.dies();
        if t.bends.len() != t.fork_dies.len() && t.form_ok {
            t.form_ok = false;
            t.pattern_ok = false;
            out.error(blade,"One fork bend is straight. Disable the lower bend or change its offset before using the schedule.");
        }
        if f.kind == Kind::Socket {
            out.pt(&format!("{blade}Mouth"), b - t.end_dir() * f.insertion);
            if f.insertion
                > t.bends
                    .last()
                    .map_or(t.length, |bend| t.length - bend.run - bend.arc)
            {
                t.form_ok = false;
                t.pattern_ok = false;
                out.error(
                    blade,
                    "The crown socket reaches into the curved blade. Check insertion depth.",
                );
            }
        }
        out.pt(&format!("{blade}Shoulder"), shoulder);
        out.pt(&format!("{blade}Hub"), axle + z * (g.front_hub / 2.));
        out.tubes.insert(blade.into(), t);
    }
    for (key, n) in [
        ("forkSeatSpan", g.front_hub + 2. * f.outset),
        ("forkShoulderSpan", f.span),
        ("steererAboveRace", cut),
        ("steererCut", cut + f.tail),
        ("crownToJoint", f.joint),
        ("forkEndRise", rise),
        ("forkEndShift", shift),
        ("forkOpening", f.span - d.tubes["fb"].w2),
    ] {
        out.set(key, n)
    }
    Ok(())
}

pub(crate) fn targets(d: &Design, id: &str) -> (&'static str, &'static str) {
    let Some(f) = &d.fork_build else {
        return ("", "");
    };
    match id {
        "fb" | "fbL" => (
            if f.dropout == Tip::Barrel {
                "forkBoss"
            } else {
                ""
            },
            if f.kind == Kind::Unicrown { "fs" } else { "" },
        ),
        "fc" => ("fs", "fb"),
        "fcL" => ("fs", "fbL"),
        _ => ("", ""),
    }
}
// The single stripe on a blade is the rear meridian in the installed side
// view. For a truly transverse tangent use the rearward offset direction.
// Crown tubes always start with the steerer-up reference at both ends.
pub(crate) fn stripe(id: &str, d: V, head: f64) -> Option<V> {
    let v = if matches!(id, "fc" | "fcL") {
        let u = up(head);
        (u - d * u.dot(d)).norm()
    } else if matches!(id, "fb" | "fbL") {
        if d.side().len() < 1e-7 {
            -forward(head)
        } else {
            d.perp().norm()
        }
    } else {
        return None;
    };
    Some(v)
}
pub(crate) fn finish(d: &Design, s: &mut Solved) {
    if let Some(f) = &d.fork_build {
        let mut held = false;
        let mut mass = 0.;
        for m in s.tubes.values().filter(|m| member(&m.id)) {
            let ok = m.form_ok && m.pattern_ok && m.blank > 0. && m.cut_mass < m.mass;
            held |= !ok;
            mass += if ok { m.mass - m.cut_mass } else { m.mass };
        }
        s.set("forkTubeMass", mass);
        s.set(
            "forkBuildMass",
            mass + f.end_grams
                + if f.kind == Kind::Socket {
                    f.crown_grams
                } else {
                    0.
                },
        );
        s.set("forkHeld", if held { 1. } else { 0. });
        checks::evaluate(d, f, s)
    }
}
