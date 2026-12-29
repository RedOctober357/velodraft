//! Map between a stay construction point (body X/Y/Z) and the actual
//! intersection of its centerline with a finite cylindrical hood.
use super::{Report, datum};
use crate::{
    connections,
    math::*,
    miter,
    model::{Design, Geometry, Solved},
    solve,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

#[derive(Serialize, Clone, Copy, Debug)]
pub struct Landing {
    /// Rotation from the forward body axis, near the midpoint of the arc.
    pub angle: f64,
    /// Outward distance from the assembled hub face.
    pub out: f64,
    /// Axial distance from the construction point to this surface.
    pub back: f64,
    pub point: V,
}
fn hand(id: &str) -> f64 {
    if id.ends_with('L') { -1. } else { 1. }
}
fn wrap(theta: f64, mid: f64) -> f64 {
    mid + (theta - mid + 180.).rem_euclid(360.) - 180.
}
pub fn landing(d: &Design, s: &Solved, h: &Report) -> Option<Landing> {
    let id = &h.spec.id;
    let m = s.tubes.get(id)?;
    if !m.form_ok {
        return None;
    }
    let v = m.start_dir();
    let delta = (m.a - h.center).side();
    let a = v.side().dot(v.side());
    let b = delta.dot(v);
    let c = delta.dot(delta) - (h.spec.od / 2.).powi(2);
    let disc = b * b - a * c;
    if a < 1e-10 || disc < -1e-9 {
        return None;
    }
    let back = (disc.max(0.).sqrt() - b) / a;
    let point = m.a + v * back;
    Some(Landing {
        angle: wrap((point - h.center).angle() - h.axis, h.spec.clock),
        out: point.z * hand(id) - d.g.hub_width / 2.,
        back,
        point,
    })
}
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Goal {
    id: String,
    #[serde(default)]
    angle: Option<f64>,
    #[serde(default)]
    out: Option<f64>,
    #[serde(default)]
    back: Option<f64>,
    #[serde(default)]
    center: bool,
    #[serde(default)]
    match_yoke: bool,
}
fn set_point(g: &mut Geometry, id: &str, v: V) {
    let inset = g.hub_width / 2. - hand(id) * v.z;
    match (id.starts_with("cs"), id.ends_with('L') && g.asymmetric) {
        (true, true) => (g.left_cs_x, g.left_cs_y, g.left_cs_inset) = (v.x, v.y, inset),
        (false, true) => (g.left_ss_x, g.left_ss_y, g.left_ss_inset) = (v.x, v.y, inset),
        (true, false) => (g.cs_end_x, g.cs_end_y, g.cs_inset) = (v.x, v.y, inset),
        (false, false) => (g.ss_end_x, g.ss_end_y, g.ss_inset) = (v.x, v.y, inset),
    }
}
// Move the construction point behind the selected surface along the
// solved stay tangent. A bent stay's initial tangent can be quite far
// from the chord. Always verify the forward root after convergence.
fn place(d: &mut Design, s: &mut Solved, h: &Report, theta: f64, out: f64, back: f64) -> bool {
    let id = &h.spec.id;
    let radial = unit(h.axis + theta);
    let face = h.center + radial * (h.spec.od / 2.) + Z * (hand(id) * (d.g.hub_width / 2. + out));
    let rear = s.p["rear"];
    for _ in 0..24 {
        let m = &s.tubes[id];
        let axis = if m.form_ok {
            m.start_dir()
        } else {
            (m.b - face).norm()
        };
        let p = face - axis * back;
        if (m.a - p).len() < 1e-7 {
            return axis.dot(radial) > 1e-6
                && landing(d, s, h).is_some_and(|l| l.point.distance(face) < 1e-5);
        }
        set_point(&mut d.g, id, p - rear);
        s.issues.clear();
        solve::rebuild_stays(d, s);
    }
    false
}
fn center_pad(d: &mut Design, s: &mut Solved, h: &Report, back: f64) -> Result<(), String> {
    // Pick the largest smaller margin between the two side edges and
    // two arc ends. Recenter the Z interval on each pass. Only a fresh
    // full solve can authorize the result.
    let r = h.spec.od / 2.;
    let mid = h.spec.clock;
    let z = h.spec.inner + h.spec.width / 2.;
    let (mut best, mut angle, mut out) = (-f64::INFINITY, mid, z);
    let mut step = h.spec.arc / 24.;
    for level in 0..10 {
        let center = if level == 0 { mid } else { angle };
        // The coarse scan can miss a few points near the edge. Rank
        // finalists against other 720-sample passes only.
        if level == 4 {
            best = -f64::INFINITY;
        }
        let n = if level == 0 { 12 } else { 2 };
        for i in -n..=n {
            let theta = center + i as f64 * step;
            if (theta - mid).abs() > h.spec.arc / 2. + 1e-6 {
                continue;
            }
            let mut edge = z;
            for _ in 0..4 {
                if !place(d, s, h, theta, edge, back) {
                    break;
                }
                let rays = if level < 4 { 180 } else { 720 };
                let Some(p) = miter::pattern(d, s, &h.spec.id, false, rays) else {
                    break;
                };
                let Some(contact) = p.hood else { break };
                if contact.count != rays {
                    break;
                }
                let arc = if h.spec.arc >= 360. {
                    1e6
                } else {
                    contact.arc_margin.to_radians() * r
                };
                // Compare both margins in mm. If the side edge sets the
                // limit, prefer a landing centered around the usable arc.
                let shared = contact
                    .neighbor
                    .as_ref()
                    .map_or(1e6, |p| if p.overlap { -1e5 } else { p.gap });
                let score = arc.min(contact.edge).min(shared) + 1e-5 * arc.min(h.spec.width);
                if score > best {
                    (best, angle, out) = (score, theta, edge);
                }
                let adjust = ((contact.from + contact.to) - (contact.min_z + contact.max_z)) * 0.5;
                if adjust.abs() < 0.000001 {
                    break;
                }
                edge += adjust;
            }
        }
        step *= 0.33;
    }
    if !best.is_finite() || !place(d, s, h, angle, out, back) {
        return Err(
            "No closed contour found. Check the flange direction, stay section and first bend."
                .into(),
        );
    }
    Ok(())
}
// Align the actual last straight of a formed stay to a fixed yoke.
// Three equations in the location of the dropout construction point:
// two transverse residuals at B and one radial residual on the hood at
// A. Hold the shoulder, gap, bend schedule and hood still throughout.
fn match_yoke(d: &mut Design, s: &mut Solved, h: &Report, back: f64) -> Result<(), String> {
    let id = &h.spec.id;
    let left = id.ends_with('L');
    if !id.starts_with("cs") || connections::fixed_pitch(&d.g, left).is_none() {
        return Err("Select a chainstay and lock the yoke to the BB first.".into());
    }
    let joint = d
        .stay_joints
        .iter()
        .find(|j| j.id == *id && j.end == "B" && j.active(&d.g))
        .ok_or("Set up a yoke plug or socket before matching the hood.")?;
    let axis = joint
        .axis
        .map(|a| a.vector(true, hand(id)))
        .or_else(|| {
            crate::rear_parts::sidewinder::stock(d, joint).map(|row| {
                crate::rear_parts::sidewinder::direction(row, connections::reference(s, id, true))
            })
        })
        .ok_or("Set a measured hardware axis at the yoke first.")?;
    let profile = if left && d.g.asymmetric {
        d.tubes.get(id).unwrap_or(&d.tubes["cs"])
    } else {
        &d.tubes["cs"]
    };
    let n = axis.side().perp().norm();
    let q = axis.cross(n);
    let b = s.tubes[id].b;
    let radius = h.spec.od * 0.5;
    let residual = |a: V| -> Option<V> {
        let m = crate::form::build(id, a, b, profile, &d.g, &mut Vec::new());
        if !m.form_ok || m.length < 0.001 {
            return None;
        }
        let toward = -m.end_dir();
        if toward.dot(axis) <= 0. {
            return None;
        }
        let radial = (m.a + m.start_dir() * back - h.center).side();
        let e = xy(toward.dot(n), toward.dot(q)) * m.chord + Z * (radial.len() - radius);
        e.len().is_finite().then_some(e)
    };
    let mut a = s.tubes[id].a;
    let fail = "No aligned landing found near this point. Check the yoke direction and bends, or start from another landing.";
    let rear = s.p["rear"];
    let step = 0.001;
    for _ in 0..24 {
        let r = residual(a).ok_or(fail)?;
        if r.len() < 1e-8 {
            break;
        }
        let column = |dir: V| -> Option<V> {
            Some((residual(a + dir * step)? - residual(a - dir * step)?) * (0.5 / step))
        };
        let x = column(xy(1., 0.)).ok_or(fail)?;
        let y = column(xy(0., 1.)).ok_or(fail)?;
        let z = column(Z).ok_or(fail)?;
        let det = x.dot(y.cross(z));
        if det.abs() < 1e-10 {
            return Err(fail.into());
        }
        let correction =
            (xy(r.dot(y.cross(z)), r.dot(z.cross(x))) + Z * r.dot(x.cross(y))) * (-1. / det);
        let mut factor = (radius.max(10.) / correction.len()).min(1.);
        let mut next = None;
        for _ in 0..10 {
            let p = a + correction * factor;
            if residual(p).is_some_and(|e| e.len() < r.len()) {
                next = Some(p);
                break;
            }
            factor *= 0.5;
        }
        a = next.ok_or(fail)?;
    }
    if residual(a).is_none_or(|e| e.len() > 1e-6) {
        return Err(fail.into());
    }
    set_point(&mut d.g, id, a - rear);
    s.issues.clear();
    solve::rebuild_stays(d, s);
    let m = &s.tubes[id];
    let actual = landing(d, s, h).ok_or(fail)?;
    if !m.form_ok
        || (-m.end_dir()).angle_to(axis) > 1e-6
        || m.b.distance(b) > 1e-6
        || (actual.back - back).abs() > 1e-5
    {
        return Err(fail.into());
    }
    if (actual.angle - h.spec.clock).abs() > h.spec.arc / 2. + 1e-6
        || actual.out < h.spec.inner - 1e-6
        || actual.out > h.spec.inner + h.spec.width + 1e-6
    {
        return Err(format!(
            "The yoke points outside the hood ({:.2}°, {:.2} mm out). Review the pitch, offset or bends.",
            actual.angle, actual.out
        ));
    }
    Ok(())
}
pub fn move_patch(d: &Design, args: &Value) -> Result<Value, String> {
    if d.linkage.is_some() {
        return Err(crate::linkage::REAR_HOLD.into());
    }
    let goal: Goal = serde_json::from_value(args.clone())
        .map_err(|e| format!("Check the landing coordinates. {e}"))?;
    let id = goal.id.as_str();
    let mut s = solve::solve(d)?;
    let h = Report::new(d, &s, id).ok_or("Select a stay with a cylindrical hood.")?;
    let hit = landing(d, &s, &h);
    let back = goal
        .back
        .unwrap_or_else(|| hit.map_or(h.spec.od * 0.35, |l| l.back.clamp(0., h.spec.od)));
    if !(0.0..=300.).contains(&back) {
        return Err("Use a construction point 0 to 300 mm behind the surface.".into());
    }
    let mut frame = d.clone();
    s.stay_joints.clear();
    if goal.match_yoke {
        if goal.center || goal.angle.is_some() || goal.out.is_some() {
            return Err("Use matchYoke on its own or with a construction distance.".into());
        }
        match_yoke(&mut frame, &mut s, &h, back)?;
    } else if goal.center {
        if !s.tubes[id].form_ok {
            return Err("Resolve this stay’s bend layout before centering the landing.".into());
        }
        center_pad(&mut frame, &mut s, &h, back)?;
    } else {
        let angle = goal
            .angle
            .unwrap_or_else(|| hit.map_or(h.spec.clock, |l| l.angle));
        let out = goal
            .out
            .unwrap_or_else(|| hit.map_or(h.spec.inner + h.spec.width / 2., |l| l.out));
        if angle.abs() > 720. || out.abs() > 500. || out + d.g.hub_width / 2. <= 0. {
            return Err("Check the angle and the distance out from the hub face.".into());
        }
        if !place(&mut frame, &mut s, &h, angle, out, back) {
            return Err("That point faces away from the stay or the first bend cannot reach it. Choose a different spot on the hood.".into());
        }
    }
    let actual = landing(&frame, &s, &h).ok_or("The centerline misses the hood.")?;
    let g = &frame.g;
    let fields = match (id.starts_with("cs"), id.ends_with('L') && g.asymmetric) {
        (true, true) => {
            json!({"leftCsX":g.left_cs_x,"leftCsY":g.left_cs_y,"leftCsInset":g.left_cs_inset})
        }
        (false, true) => {
            json!({"leftSsX":g.left_ss_x,"leftSsY":g.left_ss_y,"leftSsInset":g.left_ss_inset})
        }
        (true, false) => json!({"csEndX":g.cs_end_x,"csEndY":g.cs_end_y,"csInset":g.cs_inset}),
        (false, false) => json!({"ssEndX":g.ss_end_x,"ssEndY":g.ss_end_y,"ssInset":g.ss_inset}),
    };
    let mut pads = d.hoods.clone();
    for pad in &mut pads {
        if pad.id == id || !g.asymmetric && pad.id[..2] == id[..2] {
            pad.draft = true
        }
    }
    Ok(json!({"g":fields,"hoods":pads,"landing":actual}))
}
/// Compact side and plan views used by the desktop and the AI preview.
/// Construction points always use the fixed body frame. The Z field
/// deliberately has the opposite sign to the old "inset" field.
pub fn study(d: &Design, s: &Solved, detailed: bool) -> Result<Value, String> {
    if d.linkage.is_some() {
        return Err(crate::linkage::REAR_HOLD.into());
    }
    let (origin, angle) = datum(d, s);
    let u = unit(angle);
    let mut rows = json!({});
    for id in ["cs", "ss", "csL", "ssL"] {
        let Some(m) = s.tubes.get(id) else { continue };
        let a = connections::reference(s, id, false);
        let b = connections::reference(s, id, true);
        let v = a - origin;
        let mut pad = Value::Null;
        if let Some(h) = Report::new(d, s, id) {
            let mut pat = miter::pattern(d, s, id, false, 720)
                .ok_or("The dropout has no receiving surface.")?;
            let hit = landing(d, s, &h);
            let fit = pat.hood.as_mut().unwrap();
            if !detailed {
                fit.contacts.clear();
                if let Some(peer) = &mut fit.neighbor {
                    peer.outline.clear()
                }
            }
            pad = json!({"fit":fit,"landing":hit,"issue":pat.issue,"approximation":pat.approximation,
                "lo":pat.issue.is_none().then_some(pat.lo),"hi":pat.issue.is_none().then_some(pat.hi)});
        }
        let ready = m.form_ok && m.pattern_ok && m.blank > 0.;
        let p = &m.stations[0];
        let q = m.stations.last().unwrap();
        rows[id] = json!({"body":{"x":v.dot(u),"y":v.dot(u.perp()),"z":v.z*hand(id)-d.g.hub_width/2.},
            "referenceA":a,"referenceB":b,"a":m.a,"b":m.b,"tangent":m.start_dir(),"last":m.end_dir(),
            "odA":[p.h,p.w],"odB":[q.h,q.w],"gaugeA":m.stock_plan.at_a,"gaugeB":m.stock_plan.at_b,
            "anglesA":connections::Axis::measured(m.start_dir(),false,hand(id)),
            "anglesB":connections::Axis::measured(-m.end_dir(),true,hand(id)),
            "form":m.form_ok,"developed":m.form_ok.then_some(m.length),"tipSpan":ready.then_some(m.blank),
            "stock":m.stock_plan.stock_ok,"hood":pad,"receiverA":m.target_a,"receiverB":m.target_b});
    }
    let issues = s
        .issues
        .iter()
        .filter(|i| matches!(i.area.as_str(), "cs" | "ss" | "csL" | "ssL" | "sbr" | "cbr"))
        .collect::<Vec<_>>();
    Ok(
        json!({"origin":origin,"rear":s.p["rear"],"angle":angle,"rows":rows,"fits":s.stay_joints,"issues":issues}),
    )
}
pub fn preview(d: &Design, args: &Value, detailed: bool) -> Result<Value, String> {
    let Some(goal) = args.get("landing").filter(|v| !v.is_null()) else {
        return study(d, &solve::solve(d)?, detailed);
    };
    let moved = move_patch(d, goal)?;
    let mut frame = serde_json::to_value(d).map_err(|e| e.to_string())?;
    crate::project::merge(&mut frame["g"], &moved["g"]);
    // Study the measured geometry. Only the returned edited pads are
    // marked draft, so a caller cannot accidentally approve a new cut.
    let trial: Design = serde_json::from_value(frame).map_err(|e| e.to_string())?;
    let mut report = study(&trial, &solve::solve(&trial)?, detailed)?;
    report["patch"] = json!({"g":moved["g"],"hoods":moved["hoods"]});
    Ok(report)
}
