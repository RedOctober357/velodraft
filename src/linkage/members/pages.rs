use super::*;
use crate::form::phase;
use cuts::Cut;
use std::f64::consts::PI;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Bend {
    pub geometry: FormedBend,
    pub straight: f64,
    pub plane: f64,
    pub mark: f64,
    pub end_mark: f64,
    pub feed: f64,
    pub stock_turn: f64,
    pub stripe_clock: f64,
    pub die: String,
    pub ordinal: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Member {
    pub code: String,
    pub side: &'static str,
    pub shared: bool,
    pub od: f64,
    pub wall: f64,
    pub density: f64,
    pub material: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub spec: String,
    pub lead: f64,
    pub tail: f64,
    pub die_clock: f64,
    pub blank: Option<f64>,
    /// Saw length, rounded outwards once. Only the trailing end gets
    /// the excess. All layout coordinates stay at exact model positions.
    pub rough_cut: Option<f64>,
    pub remaining: Option<f64>,
    pub projected: f64,
    pub chord: f64,
    pub developed: Option<f64>,
    pub center_trim: Option<f64>,
    pub tip_span: Option<f64>,
    pub root_span: Option<f64>,
    pub grams: Option<f64>,
    pub path: Vec<Station>,
    pub controls: Vec<V>,
    pub bends: Vec<Bend>,
    pub cuts: [Cut; 2],
    pub holds: Vec<String>,
    pub missing: Vec<&'static str>,
    pub issues: Vec<String>,
    pub wrap_ready: bool,
}

impl Member {
    fn new(
        a: &Assembly,
        p: &Pose,
        hub: f64,
        code: &str,
        spec: &PairSpec,
        side: usize,
        detail: bool,
    ) -> Self {
        let source = spec.at(side);
        let (i, j) = editing::indices(code).expect("validated arm");
        let line = trace(a, p, hub, (i, j), side, source);
        let delta = line.finish - line.start;
        let normal = delta.perp().norm();
        let controls = source
            .bends
            .iter()
            .map(|c| {
                line.start.lerp(line.finish, c.at * 0.01)
                    + normal * c.rise
                    + Z * (sign(side) * c.outward)
            })
            .collect();
        let mut holds = line.errors.clone();
        let mut issues = vec![];
        if line.path.iter().any(|s| s.point.z * sign(side) < -EPS) {
            holds.push("Tube centerline crosses the bike center plane. Check the end shifts and bend offsets.".into());
        }
        let wall = source.wall.unwrap_or(a.hardware.wall);
        let density = source.density.unwrap_or(a.hardware.density);
        let developed = line.errors.is_empty().then_some(line.length);
        let mut single = line
            .bends
            .first()
            .map_or(delta, |b| b.corner - line.start)
            .perp()
            .norm();
        let first = Cut::new(i, side, source, &line, false, single, detail);
        let mut bends = vec![];
        let mut prev = 0.;
        let mut last_stripe = 0.;
        for (index, b) in line.bends.iter().enumerate() {
            let tangent = (b.corner - b.start).norm();
            let radial = (b.center - b.start).norm();
            let axis = tangent.cross(radial).norm();
            // A right-handed turn of the bend plane requires the opposite
            // stock turn to bring that plane to a stationary die. Index the
            // first bend with the single stripe on top, looking into start.
            let plane = phase(tangent, single, radial);
            let stripe_clock = (source.die_clock - plane).rem_euclid(360.);
            let tick = (stripe_clock - last_stripe).rem_euclid(360.);
            let stock_turn = if (tick - 180.).abs() < EPS {
                180.
            } else if tick > 180. {
                tick - 360.
            } else {
                tick
            };
            let mark = source.lead + b.run;
            last_stripe = stripe_clock;
            bends.push(Bend {
                geometry: b.clone(),
                straight: (b.run - prev).max(0.),
                plane,
                mark,
                end_mark: mark + b.arc,
                feed: if index == 0 {
                    mark
                } else {
                    (b.run - prev).max(0.)
                },
                stock_turn,
                stripe_clock,
                die: source.bends[index].die.clone(),
                ordinal: index + 1,
            });
            single = rotate(single, axis, b.turn.to_radians()).norm();
            prev = b.run + b.arc;
        }
        let second = Cut::new(j, side, source, &line, true, single, detail);
        let mut missing = vec![];
        for (cut, end, k) in [(&first, &source.start, i), (&second, &source.finish, j)] {
            if end.target.is_none() {
                missing.push(cut.joint)
            }
            for reason in &cut.holds {
                holds.push(format!("{} · {reason}", cut.joint));
            }
            if let Some(target) = &cut.contact {
                if target.center - target.width / 2. < -EPS && target.center > EPS {
                    holds.push(format!("{} support crosses the center. Use a common centered target or check its width.", cut.joint));
                }
                if matches!(k, C | H | J)
                    && let Some((setup, _)) = plates::assembly(a, k)
                {
                    let width = setup
                        .seats
                        .get(cut.joint)
                        .and_then(|s| s.support_width)
                        .unwrap_or(a.hardware.od);
                    let offset = a.hardware.offsets[cut.joint][side];
                    if (width - target.width).abs() > EPS || (offset - target.center).abs() > EPS {
                        holds.push(format!("{} rocker lug calls for {:.2} mm wide at {:.2} mm from center. Match the target to its support.",cut.joint,width,offset));
                    }
                }
            }
        }
        if !source.bends.is_empty() && source.bends.iter().any(|b| b.die.is_empty()) {
            issues.push("Custom radius. Confirm the actual die and bend allowances.".into());
        }
        if a.hardware.bridge && code == upper(a.layout) {
            issues.push(
                "Bridge position follows the projected arm station. Check its joint separately."
                    .into(),
            );
        }
        let mut tip_span = None;
        let mut root_span = None;
        let mut center_trim = None;
        if let (Some(a), Some(b)) = (&first.contact, &second.contact) {
            let roots = line.length - a.root - b.root;
            if roots <= EPS {
                holds
                    .push("The two cut zones meet or overlap. Check joint size and length.".into());
            }
            tip_span = Some(line.length - a.tip - b.tip);
            root_span = Some(roots);
            center_trim = Some(line.length - a.axis_trim - b.axis_trim);
        }
        let grams = developed.map(|l| l * PI * wall * (line.od - wall) * density / 1000.);
        Self {
            code: code.into(),
            side: hand(side),
            shared: spec.left.is_none(),
            od: line.od,
            wall,
            density,
            material: source.material.clone(),
            spec: source.spec.clone(),
            lead: source.lead,
            tail: source.tail,
            die_clock: source.die_clock,
            blank: developed.map(|l| l + source.lead + source.tail),
            rough_cut: None,
            remaining: developed
                .map(|l| l + source.tail - prev + if bends.is_empty() { source.lead } else { 0. }),
            projected: delta.side().len(),
            chord: delta.len(),
            developed,
            tip_span,
            root_span,
            center_trim,
            grams,
            path: line.path,
            controls,
            bends,
            cuts: [first, second],
            missing,
            holds,
            issues,
            wrap_ready: false,
        }
    }
}

fn upper(layout: Layout) -> &'static str {
    match layout {
        Layout::Direct => "RF",
        Layout::Twin => "CR",
        _ => "BC",
    }
}

/// B belongs to two distinct rotating bodies. Two finite annular targets
/// at this axis cannot occupy the same axial interval. A common sleeve or
/// stepped clevis requires a different attachment model.
fn pivot_conflicts(list: &mut [Member]) {
    for i in 0..list.len() {
        for j in 0..i {
            let (left, right) = list.split_at_mut(i);
            let (a, b) = (&mut right[0], &mut left[j]);
            if a.code == b.code {
                // A centered barrel is a single measured part. Two sides
                // must describe the same part before either wrap is valid.
                for k in 0..2 {
                    let ca = a.cuts[k].contact.as_ref();
                    let cb = b.cuts[k].contact.as_ref();
                    let centered = ca.is_some_and(|c| c.center.abs() < EPS)
                        || cb.is_some_and(|c| c.center.abs() < EPS);
                    if centered
                        && !ca.zip(cb).is_some_and(|(x, y)| {
                            (x.center - y.center).abs() < EPS
                                && (x.diameter - y.diameter).abs() < EPS
                                && (x.width - y.width).abs() < EPS
                        })
                    {
                        let why = format!(
                            "{} · Match the common centered support diameter and width on both hands.",
                            a.cuts[k].joint
                        );
                        a.holds.push(why.clone());
                        b.holds.push(why);
                    }
                }
                continue;
            }
            if a.side != b.side {
                continue;
            }
            let separate_bodies = (a.code == "AB" && b.code.contains('B'))
                || (b.code == "AB" && a.code.contains('B'));
            if !separate_bodies {
                // On a single rigid triangle two arms can meet one common
                // lug, or separate lugs with distinct usable faces.
                for ca in &a.cuts {
                    for cb in &b.cuts {
                        if ca.joint != cb.joint {
                            continue;
                        }
                        if let (Some(x), Some(y)) = (&ca.contact, &cb.contact) {
                            let overlap = (x.width + y.width) / 2. - (x.center - y.center).abs();
                            let same = (x.center - y.center).abs() < EPS
                                && (x.width - y.width).abs() < EPS
                                && (x.diameter - y.diameter).abs() < EPS;
                            if overlap > EPS && !same {
                                let why = format!(
                                    "{} · {} and {} specify overlapping supports with different dimensions. Match a common barrel or separate the faces.",
                                    ca.joint, a.code, b.code
                                );
                                a.holds.push(why.clone());
                                b.holds.push(why);
                            }
                        }
                    }
                }
                continue;
            }
            let at_b = |m: &Member| {
                m.cuts
                    .iter()
                    .find(|q| q.joint == "B")
                    .and_then(|q| q.contact.as_ref())
                    .map(|c| (c.center - c.width / 2., c.center + c.width / 2.))
            };
            if let (Some((x, y)), Some((u, v))) = (at_b(a), at_b(b)) {
                let common = y.min(v) - x.max(u);
                if common >= -EPS {
                    let why = format!(
                        "B · {} and {} supports meet or overlap by {:.2} mm. Check the two moving bodies.",
                        b.code,
                        a.code,
                        common.max(0.)
                    );
                    a.holds.push(why.clone());
                    b.holds.push(why);
                }
            }
        }
    }
}
pub fn study(a: &Assembly, p: &Pose, hub: f64, detail: bool) -> Vec<Member> {
    let mut rows = vec![];
    for &code in codes(a.layout) {
        if let Some(spec) = a.hardware.members.get(code) {
            for side in [0, 1] {
                rows.push(Member::new(a, p, hub, code, spec, side, detail));
            }
        }
    }
    pivot_conflicts(&mut rows);
    for m in &mut rows {
        m.wrap_ready = m.holds.is_empty() && m.missing.is_empty() && m.tip_span.is_some();
        if m.wrap_ready {
            m.rough_cut = m.blank.map(|x| (x * 100. - 1e-6).ceil() / 100.);
        } else {
            for h in &mut m.cuts {
                if let Some(c) = h.contact.as_mut() {
                    c.wrap.clear()
                }
            }
        }
    }
    rows
}
