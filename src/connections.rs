//! Square-cut, round interfaces. End A is at the dropout. End B can
//! land on a yoke. A picked tube end and a picked hardware face are
//! different datums, especially when a socket hides some of the tube.
pub mod paired;
pub mod trace;
use crate::{form, math::*, model::*, rear_parts::sidewinder};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashSet;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Plug,
    Socket,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Datum {
    Cut,
    Part,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Axis {
    /// Sagittal angle up from forward at A, up from rearward at B.
    pub elevation: f64,
    /// Positive toward the outside of the selected side.
    pub splay: f64,
}
impl Axis {
    pub(crate) fn vector(self, b: bool, side: f64) -> V {
        unit(if b {
            180. - self.elevation
        } else {
            self.elevation
        }) * cos(self.splay)
            + Z * (side * sin(self.splay))
    }
    pub(crate) fn measured(v: V, b: bool, side: f64) -> Self {
        Self {
            elevation: v.y.atan2(if b { -v.x } else { v.x }).to_degrees(),
            splay: (v.z * side).atan2(v.side().len()).to_degrees(),
        }
    }
}
fn draft() -> bool {
    true
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Joint {
    pub id: String,
    pub end: String,
    pub kind: Kind,
    pub datum: Datum,
    /// Actual spigot OD or socket ID. Zero means unknown.
    #[serde(default)]
    pub diameter: f64,
    #[serde(default)]
    pub depth: f64,
    #[serde(default)]
    pub gap: f64,
    /// Optional socket wall for drawing the sleeve.
    #[serde(default)]
    pub wall: f64,
    /// Smallest measured ID or largest measured OD over the full engagement.
    /// Can tighten but never silently loosen the modeled bound.
    #[serde(default)]
    pub tube_limit: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub axis: Option<Axis>,
    /// Optional diameter of a verified BB recut. Never follows changes
    /// to the shell automatically.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub bb_miter_od: Option<f64>,
    #[serde(default = "draft")]
    pub draft: bool,
    #[serde(default)]
    pub name: String,
}
impl Joint {
    pub fn active(&self, g: &Geometry) -> bool {
        self.end == "A" || g.yoke && (!g.yoke_ds || self.id == "cs")
    }
    fn b(&self) -> bool {
        self.end == "B"
    }
    fn side(&self) -> f64 {
        if self.id.ends_with('L') { -1. } else { 1. }
    }
    fn engagement(&self) -> f64 {
        (self.depth - self.gap).max(0.)
    }
    fn offset(&self) -> f64 {
        match self.kind {
            Kind::Plug => self.gap,
            Kind::Socket => -self.engagement(),
        }
    }
    fn axis(&self, d: &Design, p: V, m: &Member) -> V {
        self.axis.map_or_else(
            || {
                sidewinder::stock(d, self).map_or_else(
                    || direction(m, self.b()),
                    |row| sidewinder::direction(row, p),
                )
            },
            |v| v.vector(self.b(), self.side()),
        )
    }
    fn cut(&self, d: &Design, p: V, m: &Member) -> V {
        if self.datum == Datum::Cut {
            p
        } else {
            p + self.axis(d, p, m) * self.offset()
        }
    }
}
fn direction(m: &Member, b: bool) -> V {
    if b { -m.end_dir() } else { m.start_dir() }
}
fn ref_name(id: &str, b: bool) -> String {
    format!("{id}Reference{}", if b { "B" } else { "A" })
}
pub fn reference(s: &Solved, id: &str, b: bool) -> V {
    s.p.get(&ref_name(id, b))
        .copied()
        .unwrap_or_else(|| if b { s.tubes[id].b } else { s.tubes[id].a })
}
pub fn fixed_pitch(g: &Geometry, left: bool) -> Option<f64> {
    if left && g.yoke_split {
        g.left_yoke_fixed.then_some(g.left_yoke_pitch)
    } else {
        g.yoke_fixed.then_some(g.yoke_pitch)
    }
}
pub fn rotate_patch(d: &Design, patch: &mut Value, fields: &mut Value, pitch: f64) {
    for (key, on, angle) in [
        ("yokePitch", d.g.yoke_fixed, d.g.yoke_pitch),
        ("leftYokePitch", d.g.left_yoke_fixed, d.g.left_yoke_pitch),
    ] {
        if on {
            fields[key] = json!((angle - pitch + 180.).rem_euclid(360.) - 180.);
        }
    }
    if d.stay_joints.is_empty() {
        return;
    }
    let mut rows = d.stay_joints.clone();
    for j in &mut rows {
        let delta = if j.b() { -pitch } else { pitch };
        if let Some(axis) = &mut j.axis {
            axis.elevation = (axis.elevation + delta + 180.).rem_euclid(360.) - 180.;
        }
    }
    patch["stayJoints"] = json!(rows);
}
pub fn validate(d: &Design) -> Result<(), String> {
    let g = &d.g;
    let mut seen = HashSet::new();
    for j in &d.stay_joints {
        if !matches!(j.id.as_str(), "cs" | "csL" | "ss" | "ssL")
            || !matches!(j.end.as_str(), "A" | "B")
            || j.b() && !j.id.starts_with("cs")
            || !seen.insert((&j.id, &j.end))
        {
            return Err("Use one joint per dropout end or chainstay yoke end.".into());
        }
        if !j.b() && d.hoods.iter().any(|h| h.id == j.id) {
            return Err("Choose either a hood miter or a plug or socket at the same end.".into());
        }
        if j.bb_miter_od
            .is_some_and(|od| !j.b() || j.kind != Kind::Plug || !(1.0..=300.).contains(&od))
        {
            return Err("Use a measured shell diameter on the yoke plug only.".into());
        }
        if !(0.0..=300.).contains(&j.depth)
            || !(0.0..=300.).contains(&j.gap)
            || !(0.0..=300.).contains(&j.diameter)
            || !(0.0..=300.).contains(&j.tube_limit)
            || !(0.0..=100.).contains(&j.wall)
            || j.name.chars().count() > 100
            || j.name.chars().any(char::is_control)
            || j.axis
                .is_some_and(|a| a.elevation.abs() > 180. || a.splay.abs() >= 90.)
        {
            return Err("Check stay joint dimensions, part name, elevation and splay.".into());
        }
    }
    if !(0.0..=500.0).contains(&g.yoke_reference_od) {
        return Err("Use a yoke reference OD between 0 and 500 mm.".into());
    }
    if g.yoke_offset.abs() > 1000.
        || g.left_yoke_offset.abs() > 1000.
        || g.yoke_pitch.abs() > 180.
        || g.left_yoke_pitch.abs() > 180.
        || (g.yoke && g.yoke_length <= 0.)
        || g.yoke_split
            && g.yoke
            && (!g.yoke_ds && (g.left_yoke_length <= 0. || g.left_yoke_width < 0.))
    {
        return Err("Check yoke pitch, front offset, length and side offset.".into());
    }
    Ok(())
}

/// Solve the two cut locations together. With an unpinned axis the
/// shoulder follows the actual terminal straight, not the whole chord.
pub(crate) fn build_stay(d: &Design, id: &str, t: &Profile, a: V, b: V, s: &mut Solved) -> Member {
    let get = |end| {
        d.stay_joints
            .iter()
            .find(|j| j.id == id && j.b() == end && j.active(&d.g))
    };
    let (ja, jb) = (get(false), get(true));
    let (mut p, mut q) = (a, b);
    if ja.is_some() || jb.is_some() {
        s.pt(&ref_name(id, false), a);
        s.pt(&ref_name(id, true), b);
        if [ja, jb]
            .into_iter()
            .flatten()
            .any(|j| j.datum == Datum::Part && j.offset() != 0.)
        {
            for _ in 0..32 {
                let m = form::build(id, p, q, t, &d.g, &mut vec![]);
                let x = ja.map_or(a, |j| j.cut(d, a, &m));
                let y = jb.map_or(b, |j| j.cut(d, b, &m));
                let delta = x.distance(p).max(y.distance(q));
                p = x;
                q = y;
                if delta < 1e-8 {
                    break;
                }
            }
        }
    }
    form::build(id, p, q, t, &d.g, &mut s.issues)
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Fit {
    pub spec: Joint,
    pub reference: V,
    pub face: V,
    pub stop: V,
    pub cut: V,
    pub tip: V,
    pub axis: V,
    pub tangent: V,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub yoke_axis: Option<V>,
    pub angles: Axis,
    pub engagement: f64,
    pub straight: f64,
    pub available: f64,
    pub shift: f64,
    pub tube_od: f64,
    pub tube_id: f64,
    pub gauge: f64,
    pub limiting_diameter: f64,
    pub limiting_at: f64,
    pub clearance: Option<f64>,
    pub deviation: f64,
    pub drift: f64,
    pub radial_margin: Option<f64>,
    pub stop_margin: f64,
    pub samples: usize,
    pub holds: Vec<String>,
    pub notes: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pair: Option<paired::Pair>,
}
/// Upper bound on OD across corners. For a rounded rectangle use
/// the radius of the corner plus the corner center's radial distance.
/// The same expression bounds a quarter ellipse using its major radius.
fn outer(c: crate::sections::Cross) -> f64 {
    (c.flat_h.hypot(c.flat_w) + (c.h / 2. - c.flat_h).max(c.w / 2. - c.flat_w)) * 2.
}
fn profile<'a>(d: &'a Design, id: &str) -> &'a Profile {
    let k = if id.ends_with('L') && !d.g.asymmetric {
        &id[..2]
    } else {
        id
    };
    d.tubes.get(k).unwrap_or(&d.tubes[&id[..2]])
}
fn assess(d: &Design, s: &Solved, j: &Joint) -> Fit {
    let m = &s.tubes[&j.id];
    let t = profile(d, &j.id);
    let b = j.b();
    let plug = j.kind == Kind::Plug;
    let cut = if b { m.b } else { m.a };
    let reference = reference(s, &j.id, b);
    let tangent = direction(m, b);
    let axis = j.axis(d, reference, m);
    let face = if j.datum == Datum::Part {
        reference
    } else {
        cut - axis * j.offset()
    };
    let (stop, tip) = if plug {
        (face, face + axis * j.depth)
    } else {
        (face - axis * j.depth, face)
    };
    let engagement = j.engagement();
    let deviation = axis.angle_to(tangent);
    let straight = if b {
        m.bends
            .last()
            .map_or(m.length, |bend| m.length - bend.run - bend.arc)
    } else {
        m.bends.first().map_or(m.length, |bend| bend.run)
    };
    let plan = &m.stock_plan;
    let other = d
        .stay_joints
        .iter()
        .find(|o| o.id == j.id && o.b() != b && o.active(&d.g));
    let reserved = other.map_or(if b { plan.deep_a } else { plan.deep_b }, Joint::engagement);
    let available = straight.min(m.length - reserved.max(0.)).max(0.);
    let mut holds = Vec::new();
    let mut notes = Vec::new();
    if j.draft {
        holds.push("Draft hardware. Confirm the part dimensions and reference point.".into());
    }
    if j.depth <= 0. || j.diameter <= 0. {
        holds.push(
            if plug {
                "Measure the plug OD and shoulder-to-tip length."
            } else {
                "Measure the socket ID and mouth-to-stop depth."
            }
            .into(),
        );
    }
    if j.depth > 0. && engagement <= 1e-7 {
        holds.push("The stop gap leaves no engagement.".into());
    }
    if !m.form_ok || tangent.len() < 0.99 {
        holds.push("Resolve the bends before checking engagement.".into());
    }
    if !m.stock_plan.stock_ok && m.pattern_ok {
        holds.push("Resolve the tube stock or wall transitions before checking the joint.".into());
    }
    if m.length < 1e-6
        || j.cut(d, reference, m).distance(cut) > 1e-5
        || (m.b - m.a).dot(self::reference(s, &j.id, true) - self::reference(s, &j.id, false)) <= 0.
    {
        holds.push("The joint locations do not settle. Check the two faces and depths.".into());
    }
    if engagement > available + 1e-6 {
        holds.push(format!(
            "Engagement needs {:.2} mm more straight tube before a bend or the other end.",
            engagement - available
        ));
    }
    // On each interval the section, flats and wall vary linearly.
    // Include both sides of gauge steps, even for very short butts.
    let span = engagement.min(m.length);
    let run = |v: f64| if b { m.length - v } else { v };
    let mut samples = vec![0., span];
    for st in &m.stations {
        let d = run(st.d);
        if d > 0. && d < span {
            samples.push(d);
        }
    }
    let (a, z) = (plan.zone_a, plan.zone_b);
    for change in [a, a + t.ta, m.length - z, m.length - z - t.tb] {
        for v in [change - 1e-7, change, change + 1e-7] {
            let d = run(v);
            if d >= 0. && d <= span {
                samples.push(d);
            }
        }
    }
    samples.sort_by(f64::total_cmp);
    samples.dedup_by(|a, b| (*a - *b).abs() < 1e-10);
    let mut limit = if plug { f64::INFINITY } else { 0. };
    let mut at = 0.;
    let mut largest = 0.0_f64;
    let mut shaped = false;
    for &v in &samples {
        let d = run(v);
        let section = m.section_at(d);
        let wall = t.gauge_at(d, m.length, a, z);
        let od = outer(section);
        let bore = section.h.min(section.w) - wall * 2.;
        largest = largest.max(od);
        shaped |= section.formed() || (section.h - section.w).abs() > 1e-6;
        if plug && bore < limit || !plug && od > limit {
            limit = if plug { bore } else { od };
            at = v;
        }
    }
    if shaped {
        notes.push("Oval or formed stock. A round envelope checks fit only. Verify support and corner clearance on the part.".into());
    }
    let effective = if j.tube_limit <= 0. {
        limit
    } else if plug {
        limit.min(j.tube_limit)
    } else {
        limit.max(j.tube_limit)
    };
    if j.tube_limit > 0. && (effective - j.tube_limit).abs() > 1e-6 {
        notes.push("The modeled profile is tighter than the entered tube measurement. Check the wall and crop.".into());
    }
    let clearance = (j.diameter > 0.).then(|| {
        if plug {
            effective - j.diameter
        } else {
            j.diameter - effective
        }
    });
    let at_end = run(0.);
    let section = m.section_at(at_end);
    let tube_od = outer(section);
    let gauge = t.gauge_at(at_end, m.length, a, z);
    let tube_id = section.h.min(section.w) - 2. * gauge;
    // A pinned axis intersects the tube axis at the center of its
    // square end. Bound radial sweep of the inserted cylinder and
    // test the stop-facing edge as well as its center.
    let drift = engagement * sin(deviation);
    let stop_margin = j.gap - tube_od / 2. * sin(deviation);
    let radial_margin = clearance.map(|x| x / 2. - drift);
    if tube_id <= 0. || limit <= 0. {
        holds.push("The tube wall leaves no usable bore.".into());
    }
    if clearance.is_some_and(|v| v < -1e-6) {
        holds.push(format!(
            "Interference of {:.3} mm on diameter across the engagement.",
            -clearance.unwrap()
        ));
    }
    if deviation > 1e-5 {
        holds.push(format!("The fixed axis differs from the terminal straight by {deviation:.3}°. Align the part and stay."));
        if stop_margin < -1e-6 {
            holds.push(format!(
                "A square-cut edge crosses the stop by {:.3} mm.",
                -stop_margin
            ));
        }
    }
    let yoke_axis = sidewinder::stock(d, j).map(|row| {
        sidewinder::verify(d, row, j, stop, &mut holds, &mut notes);
        sidewinder::direction(row, stop)
    });
    if j.axis.is_none() && yoke_axis.is_none() {
        notes.push("Axis follows the stay. Verify this direction against the hardware.".into());
    }
    if !plug && j.wall == 0. {
        notes.push("Measure the socket wall for the outside envelope.".into());
    }
    if j.kind == Kind::Socket && j.wall > 0. && j.diameter + 2. * j.wall < largest - 1e-6 {
        notes.push("The tube extends outside the socket body.".into());
    }
    Fit {
        spec: j.clone(),
        reference,
        face,
        stop,
        cut,
        tip,
        axis,
        tangent,
        yoke_axis,
        angles: Axis::measured(tangent, b, j.side()),
        engagement,
        straight,
        available,
        shift: if j.datum == Datum::Cut {
            0.
        } else {
            j.offset()
        },
        tube_od,
        tube_id,
        gauge,
        limiting_diameter: limit,
        limiting_at: at,
        clearance,
        deviation,
        drift,
        radial_margin,
        stop_margin,
        samples: samples.len(),
        holds,
        notes,
        pair: None,
    }
}

pub fn evaluate(d: &Design, s: &mut Solved) {
    if d.linkage.is_some() || d.stay_joints.is_empty() {
        return;
    }
    let mut fits = d
        .stay_joints
        .iter()
        .filter(|j| j.active(&d.g))
        .map(|j| assess(d, s, j))
        .collect::<Vec<_>>();
    paired::evaluate(d, s, &mut fits);
    for fit in &fits {
        let j = &fit.spec;
        if !fit.holds.is_empty() {
            let m = s.tubes.get_mut(&j.id).unwrap();
            m.pattern_ok = false;
            m.stock_plan.stock_ok = false;
            s.flag(
                "error",
                &j.id,
                &format!("joint/{}", j.end),
                format!("{} {} · {}", j.id, j.end, fit.holds.join(" ")),
            );
        }
    }
    s.stay_joints = fits;
}

// A change in the part's reference point outside the hardware editor
// invalidates only the affected approval. A rigid frame rotation or an
// axle trial sends the transformed specs together with the new datums.
pub(crate) fn recheck(before: &Value, after: &mut Value, patch: &Value) {
    if patch.get("g").is_none() && patch.get("choices").is_none() {
        return;
    }
    let previous = &before["design"]["g"];
    let g = &after["design"]["g"];
    let value = |g: &Value, k: &str| g[k].as_f64().unwrap_or_default();
    let reference = |g: &Value, id: &str, b: bool| {
        if b {
            let left = id.ends_with('L') && g["yokeSplit"] == true;
            let keys = if left {
                [
                    "leftYokeLength",
                    "leftYokeRise",
                    "leftYokeWidth",
                    "leftYokeOffset",
                ]
            } else {
                ["yokeLength", "yokeRise", "yokeWidth", "yokeOffset"]
            };
            let [x, y, z, f] = keys.map(|k| value(g, k));
            let fixed = if left {
                g["leftYokeFixed"] == true
            } else {
                g["yokeFixed"] == true
            };
            if fixed {
                return [
                    x,
                    y,
                    z,
                    f,
                    0.,
                    360. + value(g, if left { "leftYokePitch" } else { "yokePitch" }),
                ];
            }
            return [x, y, z, f, value(g, "csShift"), 0.];
        }
        let left = id.ends_with('L') && g["asymmetric"] == true;
        let keys = match (id.starts_with("cs"), left) {
            (true, false) => ["csEndX", "csEndY", "csInset"],
            (true, true) => ["leftCsX", "leftCsY", "leftCsInset"],
            (false, false) => ["ssEndX", "ssEndY", "ssInset"],
            (false, true) => ["leftSsX", "leftSsY", "leftSsInset"],
        };
        let [x, y, z] = keys.map(|k| value(g, k));
        let [at, up, a] = if g["sliderModel"] == "fixed" {
            [0.; 3]
        } else {
            ["sliderPosition", "sliderLift", "sliderAxis"].map(|k| value(g, k))
        };
        let u = unit(a);
        [
            xy(x, y).dot(u) - at - if g["sliderModel"]=="fixed"{0.}else{value(g,"sliderOffset")},
            xy(x, y).dot(u.perp()) - up,
            z,
            0.,
            0.,
            0.,
        ]
    };
    let mut changes = vec![];
    for group in ["hoods", "stayJoints"] {
        if patch.get(group).is_some() {
            continue;
        }
        if let Some(rows) = after["design"][group].as_array() {
            for (i, row) in rows.iter().enumerate() {
                let id = row["id"].as_str().unwrap_or_default();
                let b = row["end"] == "B";
                if reference(previous, id, b)
                    .into_iter()
                    .zip(reference(g, id, b))
                    .any(|(x, y)| (x - y).abs() > 1e-6)
                {
                    changes.push((group, i))
                }
            }
        }
    }
    for (group, i) in changes {
        after["design"][group][i]["draft"] = json!(true)
    }
}
