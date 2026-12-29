//! Two-shell fabrication is an explicit drawing operation. The master keeps
//! its own bill of materials. Rear members are solved about the second BB
//! before translation, not moved from a one-rider solution as a rigid unit.
mod joint;
mod rear;
use crate::{
    form,
    math::*,
    miter::{self, Pattern},
    model::{Design, Member, Profile, Solved},
    shop,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeMap;

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields, default)]
struct Stock {
    od: Option<f64>,
    wall: Option<f64>,
    length: Option<f64>,
    material: Option<String>,
}
#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields, default)]
struct Build {
    stock: BTreeMap<String, Stock>,
    allowance: Option<f64>,
    width: Option<f64>,
    square_drops: bool,
    split_brace: bool,
    split_lateral: bool,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Layout {
    span: f64,
    rise: f64,
    rear: f64,
    back_seat: f64,
    back_tube: f64,
    join_drop: f64,
    seat_drop: f64,
    #[serde(rename = "stOD")]
    st_od: f64,
    layout: String,
    #[serde(default)]
    brace: bool,
    #[serde(default)]
    lateral_drop: Option<f64>,
    #[serde(default)]
    lateral_head: Option<f64>,
    #[serde(default)]
    brace_foot: f64,
    #[serde(default)]
    fabrication: Build,
}
fn limits(n: f64, lo: f64, hi: f64, name: &str) -> Result<(), String> {
    if (lo..=hi).contains(&n) {
        Ok(())
    } else {
        Err(format!("Check the tandem {name} ({lo} to {hi})."))
    }
}
impl Build {
    fn check(&self) -> Result<(), String> {
        if let Some(n) = self.width {
            limits(n, 40., 200., "stoker BB width")?;
        }
        if let Some(n) = self.allowance {
            limits(n, 0., 300., "allowance per tip")?;
        }
        for (id, t) in &self.stock {
            if !matches!(id.as_str(), "SB" | "ST" | "RT" | "RD" | "K" | "LT" | "X")
                || id == "ST" && t.od.is_some()
            {
                return Err("Unknown tandem stock. Set stoker seat OD in Tube landings.".into());
            }
            if let Some(n) = t.od {
                limits(n, if id == "SB" { 25. } else { 8. }, 100., "tube OD")?;
            }
            if let Some(n) = t.wall {
                limits(n, 0.1, 15., "wall")?;
            }
            if let Some(n) = t.length {
                limits(n, 0., 6000., "stock length")?;
            }
            if let Some(s) = &t.material
                && !matches!(s.as_str(), "Steel" | "Titanium" | "Aluminium" | "Stainless")
            {
                return Err("Choose a tandem tube material.".into());
            }
        }
        Ok(())
    }
    fn profile(&self, d: &Design, id: &str, od: f64, wall: f64) -> Result<Profile, String> {
        let def = Stock::default();
        let t = self.stock.get(id).unwrap_or(&def);
        let od = t.od.unwrap_or(od);
        let wall = t.wall.unwrap_or(wall);
        if od < 1. || wall <= 0. || od <= 2. * wall {
            return Err(format!(
                "{id} needs a positive bore. Check its OD and wall."
            ));
        }
        let mut p = crate::extra::default_profile("x1");
        p.h = od;
        p.w = od;
        p.h2 = od;
        p.w2 = od;
        p.la = 0.;
        p.lb = 0.;
        p.wa = wall;
        p.wb = wall;
        p.wall = wall;
        p.stock = t.length.unwrap_or(0.);
        p.loss = 0.;
        p.material = t.material.clone().unwrap_or_else(|| {
            let source = &d.tubes[if id == "SB" { "bb" } else { "st" }].material;
            if matches!(source.as_str(), "Stainless" | "Titanium" | "Aluminium") {
                source.clone()
            } else {
                "Steel".into()
            }
        });
        p.label = id.into();
        Ok(p)
    }
}
pub(crate) fn validate(drawing: &Value) -> Result<(), String> {
    for (id, max) in [("braceFoot", 400.), ("lateralDrop", 880.), ("lateralHead", 500.)] {
        if let Some(value) = drawing["tandem"].get(id) {
            let n = value.as_f64().ok_or("Check the saved tandem landings.")?;
            limits(n, 0., max, id)?;
        }
    }
    if let Some(x) = drawing["tandem"].get("fabrication") {
        serde_json::from_value::<Build>(x.clone())
            .map_err(|_| "Check saved tandem fabrication settings.")?
            .check()?;
    }
    Ok(())
}
impl Layout {
    fn check(&self) -> Result<(), String> {
        for (n, lo, hi, name) in [
            (self.span, 420., 1200., "BB span"),
            (self.rise, -140., 140., "BB rise"),
            (self.rear, 280., 900., "rear center"),
            (self.back_seat, 50., 90., "stoker angle"),
            (self.back_tube, 200., 880., "stoker C–T"),
            (self.join_drop, 0., 280., "rear top landing"),
            (self.seat_drop, 0., 360., "seatstay landing"),
            (self.st_od, 16., 64., "stoker OD"),
        ] {
            limits(n, lo, hi, name)?;
        }
        if self.layout == "lateral"
            && let Some(v) = self.lateral_drop
        {
            limits(v, 0., self.back_tube, "lateral drop")?;
        }
        if self.layout == "lateral"
            && let Some(v) = self.lateral_head
        {
            limits(v, 0., 500., "lateral head station")?;
        }
        limits(self.brace_foot, 0., 400., "brace landing on keel")?;
        if self.seat_drop >= self.back_tube || self.join_drop >= self.back_tube {
            return Err("Raise both stoker landings above the shell.".into());
        }
        if !matches!(self.layout.as_str(), "diamond" | "lateral" | "low") {
            return Err("Choose a tandem layout.".into());
        }
        self.fabrication.check()
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Part {
    code: String,
    name: String,
    bay: String,
    profile: Profile,
    model: Member,
    origin: V,
    a: String,
    b: String,
    patterns: Vec<Pattern>,
    holds: Vec<String>,
    notes: Vec<String>,
    schedule: Option<Value>,
    grams: Option<f64>,
}
impl Part {
    fn hold(&mut self, s: impl Into<String>) {
        let why = s.into();
        if !self.holds.contains(&why) {
            self.holds.push(why)
        }
    }
    fn tip(&self, b: bool) -> V {
        self.origin + if b { self.model.b } else { self.model.a }
    }
    fn finish(&mut self, build: &Build, die: f64) {
        if !self.model.form_ok || self.model.overrun > 1e-5 {
            self.hold("Review the bend tangents and straight ends.");
        }
        if !self.model.pattern_ok && self.holds.is_empty() {
            self.hold("Resolve the end profiles first.");
        }
        if self.model.stock_plan.deep_a + self.model.stock_plan.deep_b >= self.model.length - 1e-6 {
            self.hold("The cuts overlap. Increase the spacing or reduce the receiver size.");
        }
        if self.profile.stock > 0.
            && self.model.blank > self.profile.stock - self.profile.loss + 1e-6
        {
            self.hold("The tips do not fit the usable stock.");
        }
        if !self.holds.is_empty() {
            self.patterns.clear();
            return;
        }
        let m = &self.model;
        let p = |end: &str| self.patterns.iter().find(|p| p.end == end);
        let removed = crate::weights::cut_mass(&self.profile, m, p("A"), p("B"));
        self.grams = (m.mass > removed).then_some(m.mass - removed);
        let extra = build.allowance.unwrap_or(2.);
        let prefs = json!({"lead":extra,"extra":extra,"dieClock":die,"fromTips":true});
        match shop::schedule(m, &self.profile, &prefs) {
            Err(e) => self.hold(e),
            Ok(x) => {
                if x["stockWarning"] == true || x["cropWarning"] == true {
                    self.hold("The allowance does not fit the stock or the selected crop.");
                } else if x["provisional"] == true {
                    self.hold("Check both tips before using a feed length.");
                } else {
                    self.schedule = Some(x);
                }
            }
        }
        if !self.holds.is_empty() {
            self.grams = None;
            self.patterns.clear();
        }
    }
}

fn code(id: &str, rear: bool) -> &str {
    match id {
        "st" => {
            if rear {
                "ST"
            } else {
                "CT"
            }
        }
        "bb" => {
            if rear {
                "SB"
            } else {
                "CB"
            }
        }
        "ht" => "HT",
        "tt" => "TT",
        "dt" => "DT",
        "brace" => "FB",
        "cs" => "CD",
        "csL" => "CN",
        "ss" => "SD",
        "ssL" => "SN",
        "cbr" => "CBR",
        "sbr" => "SBR",
        _ => id,
    }
}

fn derived(d: &Design, s: &Solved, id: &str, name: &str, origin: V, saws: &Value) -> Part {
    let rear = origin.x < 0.;
    let model = s.tubes[id].clone();
    let stock = if id.ends_with('L') && (!d.g.asymmetric || !d.tubes.contains_key(id)) {
        &id[..2]
    } else {
        id
    };
    let mut part = Part {
        code: code(id, rear).into(),
        name: name.into(),
        bay: if rear { "Stoker" } else { "Captain" }.into(),
        profile: d.tubes[stock].clone(),
        model,
        origin,
        a: "Square".into(),
        b: "Square".into(),
        patterns: vec![],
        holds: vec![],
        notes: vec![],
        schedule: None,
        grams: None,
    };
    for q in &s.issues {
        if q.area != id {
            continue;
        }
        if q.level == "error" {
            part.hold(q.text.clone())
        } else {
            part.notes.push(q.text.clone());
        }
    }
    for end_b in [false, true] {
        let mark = if end_b { "B" } else { "A" };
        if let Some(mut p) = miter::pattern_with_saws(d, s, id, end_b, 720, saws) {
            if let Some(reason) = &p.issue {
                part.hold(format!("{mark} · {reason}"));
            }
            if p.face_margin.is_some_and(|n| n < -1e-5) {
                part.hold(format!("{mark} · The cut passes its receiver face."));
            }
            p.into = code(&p.into, rear).into();
            for q in &mut p.setups {
                q.receiver = code(&q.receiver, rear).into();
            }
            let label = if p.hood.is_some() {
                "Hood".into()
            } else {
                p.setups
                    .iter()
                    .map(|q| q.receiver.as_str())
                    .collect::<Vec<_>>()
                    .join(" + ")
            };
            if end_b {
                part.b = label
            } else {
                part.a = label
            }
            part.patterns.push(p);
        }
    }
    if matches!(id, "bb" | "ht") {
        let (a, b) = if id == "bb" {
            ("Non-drive", "Drive")
        } else {
            ("Bottom", "Top")
        };
        part.a = a.into();
        part.b = b.into();
    }
    if !part.model.stock_plan.stock_ok && part.holds.is_empty() {
        part.hold("Review the stock, crop and wall transitions.");
    }
    part
}

pub fn work(d: &Design, args: &Value) -> Result<Value, String> {
    let o: Layout = serde_json::from_value(args["layout"].clone())
        .map_err(|_| "Check the tandem layout and tube settings.")?;
    o.check()?;
    if !d.g.bb_present || d.linkage.is_some() {
        return Err("Use a rigid or hardtail master with a bottom bracket.".into());
    }
    let master = crate::solve::solve(d)?;
    if d.g.asymmetric && ["csL", "ssL"].iter().any(|id| !d.tubes.contains_key(*id)) {
        return Err("Set the independent non-drive stay stock first.".into());
    }
    let sb = xy(-o.span, o.rise);
    let drop = master.p["rear"].y - o.rise;
    if drop.abs() >= o.rear {
        return Err("The rear center cannot reach the axle at this height.".into());
    }
    let (rd, rear) = rear::build(d, &o, drop)?;
    let saws = &args["saws"];
    let mut pieces = vec![];
    let mut notes = vec![];
    let mut push_front = |id: &str, name: &str| pieces.push(derived(d, &master, id, name, O, saws));
    push_front("bb", "Captain BB");
    push_front("ht", "Head tube");
    if d.g.down_present && !d.g.st_first {
        push_front("dt", "Front down");
    }
    push_front("st", "Captain seat");
    if d.g.down_present && d.g.st_first {
        push_front("dt", "Front down");
    }
    if d.g.top_present {
        push_front("tt", "Front top");
    }
    if d.g.brace {
        push_front("brace", "Front brace");
    }
    for tube in &d.extra_tubes {
        push_front(&tube.id, &d.tubes[&tube.id].label);
    }
    pieces.push(derived(&rd, &rear, "bb", "Stoker BB", sb, saws));
    pieces.push(derived(&rd, &rear, "st", "Stoker seat", sb, saws));
    joint::bay(d, &master, &o, sb, &mut pieces, saws)?;
    rear::append(&rd, &rear, &o, sb, saws, &mut pieces, &mut notes, d);
    let die = args["dieClock"].as_f64().unwrap_or(0.);
    for part in &mut pieces {
        part.finish(&o.fabrication, die);
    }
    let rear_axle = rear.p["rear"] + sb;
    let stoker_top = rear.p["stTop"] + sb;
    Ok(
        json!({"parts":pieces,"notes":notes,"stoker":sb,"stokerTop":stoker_top,"rear":rear_axle,"front":master.p["front"]}),
    )
}
