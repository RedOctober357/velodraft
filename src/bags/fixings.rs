//! Attachment checks belong to the bag study. A solve never creates a hole.
//! Drawing, maker pages and model receive the same resolved contact points.
use super::{
    Attachment, EPS, Fastener, Kind, Plan, Pose, PoseSide, Side, bar_station, contains, edges,
    fork_station, span,
};
use crate::{
    math::*,
    model::{Design, Member, Solved},
    mounts::{self, Mount},
};
use serde_json::{Value, json};

#[derive(Clone, Debug, serde::Serialize)]
pub struct Tie {
    pub spec: Attachment,
    pub side: PoseSide,
    pub hub: V,
    pub skin: V,
    pub at: V,
    pub axis: V,
    pub normal: V,
    pub radius: f64,
    pub span: f64,
    pub station: f64,
    pub row: usize,
    pub number: usize,
    pub status: String,
    #[serde(skip)]
    attachment_gap: f64,
}
fn blade(side: PoseSide) -> &'static str {
    if side == PoseSide::Left { "fbL" } else { "fb" }
}
fn hard(q: &Attachment) -> bool {
    matches!(q.kind, Fastener::Bolts | Fastener::Cage)
}
fn row_key(q: &Attachment, side: PoseSide) -> &str {
    if q.tube == "fork" {
        blade(side)
    } else {
        &q.tube
    }
}
fn primary(b: &super::Bag) -> PoseSide {
    if b.kind != Kind::Fork {
        PoseSide::Center
    } else if b.side == Some(Side::Left) {
        PoseSide::Left
    } else {
        PoseSide::Right
    }
}
fn measure(m: &Member, p: V) -> f64 {
    let mut best = (f64::INFINITY, 0.);
    for pair in m.stations.windows(2) {
        let (a, b) = (&pair[0], &pair[1]);
        let v = p.closest(a.p, b.p);
        let error = p.distance(v);
        if error < best.0 {
            best = (
                error,
                a.d + (b.d - a.d) * a.p.distance(v) / a.p.distance(b.p).max(1e-8),
            )
        }
    }
    best.1
}
fn base(tube: &str, at: f64, below: bool) -> Attachment {
    Attachment {
        tube: tube.into(),
        at,
        below,
        offset: 0.,
        width: 16.,
        count: 1,
        pitch: 64.,
        kind: Fastener::Wrap,
        color: "#273545".into(),
        mirrored: false,
    }
}
// A flat-bar control collar extends 34 mm toward the stem from the grip.
// The drawing also reserves the drop bends beyond 70% of the half-span.
pub(super) fn bar_limit(d: &Design) -> f64 {
    let g = &d.g;
    let grip = g.bar_width / 2. - g.grip_width;
    if matches!(g.bar_style.as_str(), "flat" | "bmx") {
        grip - 34.
    } else {
        grip.min(g.bar_width * 0.35)
    }
}

// The same support intervals used for Add and drag in attachmentSpace.ts.
// Evaluate the solved ties, including suggestions, once all bags have been
// placed. Saved or imported stations stay intact for the builder to review.
fn interval(q: &Attachment, station: f64) -> (f64, f64) {
    let last = q.at + (q.count - 1) as f64 * q.pitch;
    if hard(q) {
        // Plate overhang is measured along the tube, width across it.
        (
            q.at + (q.offset - 12.).min(-4.5),
            last + (q.offset + 12.).max(4.5),
        )
    } else if q.kind == Fastener::Lace {
        (q.at - q.width / 2., last + q.width / 2.)
    } else {
        (station - q.width / 2., station + q.width / 2.)
    }
}

fn overlap(a: &Tie, b: &Tie) -> bool {
    if a.spec.tube != b.spec.tube || a.side != b.side {
        return false;
    }
    if hard(&a.spec) && hard(&b.spec) && a.spec.tube != "fork" && a.spec.below != b.spec.below {
        return false;
    }
    let (l, h) = interval(&a.spec, a.station);
    let (x, y) = interval(&b.spec, b.station);
    let gap = a.attachment_gap.max(b.attachment_gap);
    l < y + gap - EPS && h > x - gap + EPS
}

pub(super) fn check_spacing(plans: &mut [Plan]) {
    // One warning per group and blade, even for a long run of lacing.
    let mut notices = Vec::new();
    for (i, p) in plans.iter().enumerate() {
        let mut reported = Vec::new();
        for a in &p.ties {
            if reported.contains(&(a.row, a.side)) {
                continue;
            }
            let conflict = plans.iter().enumerate().find_map(|(j, other)| {
                other
                    .ties
                    .iter()
                    .find(|b| (i != j || a.row != b.row) && overlap(a, b))
                    .map(|b| (j, b.row, a.attachment_gap.max(b.attachment_gap)))
            });
            if let Some((j, row, gap)) = conflict {
                reported.push((a.row, a.side));
                let side = match a.side {
                    PoseSide::Center => "",
                    PoseSide::Left => " · left",
                    PoseSide::Right => " · right",
                };
                let other = if i == j {
                    format!("group {row}")
                } else {
                    format!("bag {} group {row}", j + 1)
                };
                let message = if gap > 0. {
                    format!("Less than {gap} mm from {other}. Check the minimum gap.")
                } else {
                    format!("Overlaps {other}. Check the support and spacing.")
                };
                notices.push((i, format!("Attachment {}{side} · {message}", a.row)));
            }
        }
    }
    for (i, text) in notices {
        plans[i].warnings.push(text);
    }
}

fn panel_bounds(p: &Plan) -> (f64, f64) {
    if p.spec.kind == Kind::Bar {
        return (-p.spec.width / 2., p.spec.width / 2.);
    }
    let (lo, hi) = span(&p.profile, xy(1., 0.));
    (-hi, -lo)
}

fn suggested_bar(d: &Design, p: &Plan) -> Vec<Attachment> {
    let (lo, hi) = panel_bounds(p);
    let reach = bar_limit(d);
    let clamp = d.g.stem_face / 2.;
    let margin = base("bar", 0., false).width / 2.;
    let bands = [(-reach, -clamp), (clamp, reach)]
        .into_iter()
        .map(|(a, b)| (a.max(lo) + margin, b.min(hi) - margin))
        .filter(|(a, b)| a <= b)
        .collect::<Vec<_>>();
    let wrap = |at| base("bar", at, false);
    let mut rows = vec![];
    for (i, &(a, b)) in bands.iter().enumerate() {
        let hint = p
            .anchors
            .get(i)
            .map_or(lerp(lo, hi, if i == 0 { 0.24 } else { 0.76 }), |v| v.z);
        if bands.len() == 1 && b - a >= 2. * margin {
            let pad = ((b - a) * 0.18).min((b - a - 2. * margin) / 2.);
            rows.extend([wrap(a + pad), wrap(b - pad)]);
        } else {
            rows.push(wrap(hint.clamp(a, b)))
        }
    }
    rows
}

// Legacy presets retain their anchor locations. User-defined profiles get
// editable suggestions based on the actual support, not the vertex count.
pub(super) fn defaults(d: &Design, s: &Solved, p: &Plan) -> Vec<Attachment> {
    let q = &p.spec;
    let y = xy(0., 1.);
    match q.kind {
        Kind::Handlebar | Kind::Bar => suggested_bar(d, p),
        Kind::Fork => {
            let (lo, hi) = span(&p.profile, y);
            let m = s.tubes.get(blade(primary(q)));
            [0.23, 0.77]
                .into_iter()
                .map(|f| {
                    let y = lerp(lo, hi, f).max(0.);
                    let station = if let Some(m) = m {
                        measure(m, s.p["front"] + up(d.g.head_angle) * y + Z * m.a.z)
                    } else {
                        y
                    };
                    base("fork", station, false)
                })
                .collect()
        }
        Kind::Custom => {
            let mut choice = None;
            let mut min = f64::INFINITY;
            for host in ["tt", "dt", "st", "brace"]
                .into_iter()
                .chain(d.extra_tubes.iter().map(|e| e.id.as_str()))
            {
                if !crate::project::available(s, &d.g, host) {
                    continue;
                }
                let m = &s.tubes[host];
                let dir = (m.b - m.a).norm();
                let (lo, hi) = span(&p.profile, dir);
                let a = lo - m.a.dot(dir);
                let b = hi - m.a.dot(dir);
                let clear = 8_f64.min(m.length * 0.3);
                let start = lerp(a, b, 0.24).clamp(clear, m.length - clear);
                let end = lerp(a, b, 0.76).clamp(clear, m.length - clear);
                let mid = crate::form::at_d(m, (start + end) * 0.5);
                let hit = nearest(&p.profile, mid);
                let score = mid.distance(hit) - m.section_at((start + end) * 0.5).h / 2.
                    + (32. - (end - start)).max(0.);
                if score < min {
                    min = score;
                    choice = Some((host, start, end, dir.perp().dot(hit - mid) < 0.))
                }
            }
            let Some((host, a, b, below)) = choice else {
                return vec![];
            };
            let mut row = base(host, a, below);
            if b - a > row.width {
                row.pitch = b - a;
                row.count = 2
            }
            vec![row]
        }
        _ => p
            .anchors
            .iter()
            .enumerate()
            .filter_map(|(j, a)| {
                if q.kind == Kind::Saddle {
                    return Some(if j == 0 {
                        base("saddle", 0., false)
                    } else {
                        base("post", a.distance(s.p["post"]), false)
                    });
                }
                let tube = match j {
                    2 => "st",
                    3 => "dt",
                    _ => "tt",
                };
                let m = s.tubes.get(tube)?;
                Some(base(
                    tube,
                    measure(m, *a),
                    j == 2 || (tube == "tt" && q.kind != Kind::Top),
                ))
            })
            .collect(),
    }
}
fn nearest(profile: &[V], p: V) -> V {
    edges(profile)
        .map(|(a, b)| p.closest(a, b))
        .min_by(|a, b| p.distance(*a).total_cmp(&p.distance(*b)))
        .unwrap_or(p)
}
// Hit the nearest point of the extruded panel. Inside the projected panel
// this is the face, elsewhere the nearest point on the gusset.
fn target(p: &Plan, pose: Pose, world: V) -> V {
    let local = pose.local(world);
    let half = p.spec.width / 2.;
    let a = if contains(&p.profile, local) {
        local.side()
    } else {
        nearest(&p.profile, local.side())
    };
    let (lo, hi) = p.shell.as_ref().map_or((-half, half), |s| s.range(a.y));
    pose.world(a + Z * local.z.clamp(lo, hi))
}
fn supported(k: Kind, tube: &str) -> bool {
    match k {
        Kind::Bar | Kind::Handlebar => tube == "bar",
        Kind::Fork => tube == "fork",
        Kind::Saddle => matches!(tube, "saddle" | "post"),
        _ => !matches!(tube, "saddle" | "post" | "bar" | "fork"),
    }
}
fn mark_spec(b: &super::Bag, q: &Attachment, side: PoseSide) -> Mount {
    Mount {
        tube: row_key(q, side).into(),
        offset: q.at,
        below: q.tube != "fork" && q.below,
        azimuth: if q.tube == "fork" { b.angle } else { 0. },
        pitch: if q.count == 1 { 64. } else { q.pitch },
        count: q.count,
        cargo: false,
        ..Mount::default()
    }
}
fn fits(p: &mounts::Plan, w: &Mount) -> bool {
    p.spec.installed()
        && p.spec.tube == w.tube
        && p.spec.below == w.below
        && (p.spec.azimuth - w.azimuth).abs() < 0.01
        && p.marks.len() == w.count
        && p.spec.count == w.count
        && (0..w.count).all(|i| {
            p.marks
                .iter()
                .any(|m| (m.a - w.offset - i as f64 * w.pitch).abs() < 0.02)
        })
}
fn occupies(d: &Design, i: usize, r: usize, w: &Mount) -> bool {
    for (j, b) in d.bags.iter().enumerate().filter(|(_, q)| q.enabled) {
        let Some(ref groups) = b.attachments else {
            continue;
        };
        for (k, q) in groups.iter().enumerate() {
            if (j == i && k == r) || !hard(q) || !supported(b.kind, &q.tube) {
                continue;
            }
            let side = if b.side == Some(Side::Both) && w.tube == "fbL" {
                PoseSide::Left
            } else {
                primary(b)
            };
            let other = mark_spec(b, q, side);
            if other.tube == w.tube
                && other.below == w.below
                && (0..w.count).any(|n| {
                    (0..other.count).any(|m| {
                        (w.offset + n as f64 * w.pitch - other.offset - m as f64 * other.pitch)
                            .abs()
                            < 0.02
                    })
                })
            {
                return true;
            }
        }
    }
    false
}
fn locate(
    d: &Design,
    s: &Solved,
    p: &Plan,
    pose: Pose,
    q: &Attachment,
    at: f64,
) -> Option<(V, V, V, V, f64)> {
    let g = &d.g;
    let round = |hub: V, axis: V, r: f64| {
        let along = axis.norm();
        let delta = target(p, pose, hub) - hub;
        let mut normal = (delta - along * delta.dot(along)).norm();
        if normal.len() < 0.01 {
            normal = if along.z.abs() > 0.8 {
                xy(1., 0.)
            } else {
                along.perp().norm()
            }
        }
        Some((hub, hub + normal * r, along, normal, r * 2.))
    };
    match q.tube.as_str() {
        "bar" => {
            let (hub, r) = bar_station(d, s, at)?;
            let a = bar_station(d, s, at - 0.5).map_or(hub, |v| v.0);
            let b = bar_station(d, s, at + 0.5).map_or(hub, |v| v.0);
            round(hub, if a.distance(b) > 0.1 { b - a } else { Z }, r)
        }
        "post" => {
            let top = s.p["post"];
            let axis = s.p["stTop"] - top;
            if at > axis.len() {
                return None;
            }
            round(top + axis.norm() * at, axis, g.post_dia * 0.5)
        }
        "saddle" => {
            if at > g.saddle_length * 0.5 {
                return None;
            }
            let axis = -unit(g.saddle_tilt + g.saddle_rail_angle);
            let (hub, skin, u, n, _) = round(s.p["clamp"] + axis * at, axis, 6.)?;
            Some((hub, skin, u, n, 44.))
        }
        "fork" if d.fork_build.is_none() => {
            let (hub, r) = fork_station(d, s, pose.side, at)?;
            Some((hub, hub + pose.n * r, up(g.head_angle), pose.n, 2. * r))
        }
        _ => {
            let spec = mark_spec(&p.spec, q, pose.side);
            if !crate::project::available(s, g, &spec.tube) {
                return None;
            }
            let m = &s.tubes[&spec.tube];
            if !m.form_ok || at > m.length || at < 0. || m.stations.len() < 2 {
                return None;
            }
            let (b, _) = mounts::mark(d, m, &spec, at, 1);
            let hub = crate::form::at_d(m, at);
            let section = m.section_at(at);
            let span = if spec.is_fork() {
                2. * section.edge(cos(spec.azimuth), sin(spec.azimuth)).0
            } else {
                section.w
            };
            Some((hub, b.skin, b.axis, b.normal, span))
        }
    }
}

fn row_status(
    d: &Design,
    s: &Solved,
    p: &Plan,
    q: &Attachment,
    pose: Pose,
    i: usize,
    r: usize,
) -> Result<String, String> {
    if !supported(p.spec.kind, &q.tube) {
        return Err("Choose a support that moves with this bag.".into());
    }
    if !hard(q) {
        return Ok(if q.tube == "fork" && d.fork_build.is_none() {
            "Check fork"
        } else {
            "Wrap"
        }
        .into());
    }
    if matches!(q.tube.as_str(), "bar" | "post" | "saddle") {
        return Err("Use a soft strap on this support.".into());
    }
    if q.tube == "fork" && d.fork_build.is_none() {
        return Ok("Measured only".into());
    }
    if q.count > 8 || q.count > 1 && q.pitch < 1. {
        return Err("Use 1–8 bosses with at least 1 mm pitch.".into());
    }
    let w = mark_spec(&p.spec, q, pose.side);
    if occupies(d, i, r, &w) {
        return Err("Another bag or attachment uses these centers.".into());
    }
    for (j, row) in s.mounts.iter().enumerate() {
        if !row.spec.installed() || row.spec.tube != w.tube || row.spec.below != w.below {
            continue;
        }
        if fits(row, &w) {
            if row.spec.cargo {
                return Err(format!("Boss row {} already carries a load.", j + 1));
            }
            if !row.holds.is_empty() {
                return Err(format!("Boss row {} is on hold. Check Cargo.", j + 1));
            }
            return Ok(format!("Boss row {}", j + 1));
        }
        if row.marks.iter().any(|m| {
            (0..w.count).any(|j| {
                (m.a - w.offset - j as f64 * w.pitch).abs() < (row.spec.diameter + w.diameter) / 2.
            })
        }) {
            return Err(format!(
                "Partial overlap with boss row {}. Match the entire row or move this group.",
                j + 1
            ));
        }
    }
    Ok("Proposed".into())
}

// Reserve all explicit contacts first. Move only an inferred wrap when
// another bag already uses its suggested station. Test both fork legs
// together and move a grouped suggestion as one, keeping its pitch.
fn clear_suggestion(
    d: &Design,
    s: &Solved,
    p: &Plan,
    q: &Attachment,
    prior: &[&Tie],
) -> Option<f64> {
    let radius = q.width / 2.;
    let mut blocked = Vec::new();
    for t in prior.iter().copied().chain(&p.ties) {
        if q.tube != t.spec.tube || !p.poses.iter().any(|pose| pose.side == t.side) {
            continue;
        }
        let (a, b) = interval(&t.spec, t.station);
        let gap = t.attachment_gap.max(p.spec.attachment_gap);
        for j in 0..q.count {
            let shift = j as f64 * q.pitch;
            blocked.push((a - radius - shift - gap, b + radius - shift + gap));
        }
    }
    let clear = |v: f64| !blocked.iter().any(|&(a, b)| v > a + EPS && v < b - EPS);
    if clear(q.at) {
        return Some(q.at);
    }
    // Project the requested station onto either side of each occupied
    // interval. Try the nearest clear edge first. A tight gap can fit
    // exactly. Do not substitute a wrap on a different support.
    let mut candidates = blocked
        .iter()
        .flat_map(|&(a, b)| [a, b])
        .collect::<Vec<_>>();
    candidates.sort_by(|a, b| (a - q.at).abs().total_cmp(&(b - q.at).abs()));
    candidates.dedup();
    candidates.into_iter().find(|&v| {
        clear(v)
            && (0..q.count).all(|j| {
                let at = v + j as f64 * q.pitch;
                if q.tube == "bar" {
                    let (low, high) = panel_bounds(p);
                    return at.abs() >= d.g.stem_face / 2. + radius - EPS
                        && at.abs() + radius <= bar_limit(d) + EPS
                        && at - radius >= low - EPS
                        && at + radius <= high + EPS;
                }
                if at < radius {
                    return false;
                }
                p.poses.iter().all(|&pose| {
                    if let Some(m) = s.tubes.get(row_key(q, pose.side)) {
                        if at - radius < m.stock_plan.deep_a - EPS
                            || at + radius > m.length - m.stock_plan.deep_b + EPS
                        {
                            return false;
                        }
                    } else if locate(d, s, p, pose, q, at + radius).is_none() {
                        return false;
                    }
                    locate(d, s, p, pose, q, at).is_some_and(|(_, skin, _, _, _)| {
                        skin.distance(target(p, pose, skin)) <= 80.
                    })
                })
            })
    })
}

pub(super) fn check(d: &Design, out: &Solved, i: usize, p: &mut Plan, prior: &[&Tie]) {
    if p.profile.len() < 3 || p.poses.is_empty() || !p.spec.enabled {
        return;
    }
    let manual = p.spec.attachments.is_some();
    let groups = p
        .spec
        .attachments
        .clone()
        .unwrap_or_else(|| defaults(d, out, p));
    if !manual && matches!(p.spec.kind, Kind::Bar | Kind::Handlebar) && groups.len() < 2 {
        p.warnings.push("No room for two suggested wraps between the stem and controls. Check the bag edges and add attachments manually.".into());
    }
    if d.fork_build.is_none() && groups.iter().any(|q| q.tube == "fork" && hard(q)) {
        p.warnings.push(
            "Measured mounts only. Confirm position and load rating with the fork maker.".into(),
        );
    }
    if d.g.fork_type == "suspension" && groups.iter().any(|q| q.tube == "fork") {
        p.warnings
            .push("Confirm lower-leg attachment approval and clearance through travel.".into());
    }
    for (r, mut row) in groups.into_iter().enumerate() {
        if !manual {
            let Some(at) = clear_suggestion(d, out, p, &row, prior) else {
                let msg = "No clear space for a suggested attachment. Check the other bags or choose another support.";
                if !p.warnings.iter().any(|s| s == msg) {
                    p.warnings.push(msg.into())
                }
                continue;
            };
            row.at = at;
        }
        let q = &row;
        for pose in p.poses.clone() {
            let host = row_key(q, pose.side);
            let tag = format!(
                "Attachment {}{}",
                r + 1,
                match pose.side {
                    PoseSide::Left => " · left",
                    PoseSide::Right => " · right",
                    _ => "",
                }
            );
            let mut warning = |msg: &str| {
                let text = format!("{tag} · {msg}");
                if !p.warnings.contains(&text) {
                    p.warnings.push(text)
                }
            };
            if q.count > 1 && q.pitch < if hard(q) { 9. } else { q.width } {
                warning("The fasteners overlap. Check the pitch.")
            } else if q.count > 1 && matches!(q.kind, Fastener::Wrap | Fastener::Webbing)
                && q.pitch < q.width + p.spec.attachment_gap - EPS {
                warning("Spacing between straps is below the minimum gap.")
            }
            let status = match row_status(d, out, p, q, pose, i, r) {
                Ok(t) => t,
                Err(msg) => {
                    p.warnings.push(format!("{tag} · {msg}"));
                    "Review".into()
                }
            };
            if !supported(p.spec.kind, &q.tube) {
                continue;
            }
            let mut issues = Vec::new();
            let mut first = None::<(V, V)>;
            for j in 0..q.count {
                let station = q.at + q.pitch * j as f64;
                let Some((hub, skin, axis, normal, span)) = locate(d, out, p, pose, q, station)
                else {
                    issues.push("One or more positions fall outside the available support.");
                    continue;
                };
                if hard(q) {
                    let (origin, n) = *first.get_or_insert((skin, normal));
                    if n.dot(normal) < 0.99999 || (skin - origin).dot(n).abs() > 0.5 {
                        issues.push(if q.tube=="fork"&&d.fork_build.is_some()&&n.dot(normal)>=0.99999 {
                            "Tapered blade. Review individual spacers on the boss sheet after insertion."
                        }else{"Check the plate on the curved or tapered tube. Its seats are not coplanar."})
                    }
                }
                // Positive offset is outward on both mirrored tabs.
                let offset = if q.mirrored && station < 0. { -q.offset } else { q.offset };
                let point = skin + axis * offset;
                let at = target(p, pose, point);
                if q.tube == "bar" {
                    let (lo, hi) = panel_bounds(p);
                    let (start, end) = interval(q, station);
                    let (center, half) = ((start + end) / 2., (end - start) / 2.);
                    if center.abs() < d.g.stem_face / 2. + half - EPS {
                        issues.push("Check strap width against the stem clamp.")
                    }
                    if center.abs() + half > bar_limit(d) + EPS {
                        issues.push("This position enters the grip or controls area. Check hand and lever room.")
                    }
                    if center - half < lo - EPS || center + half > hi + EPS {
                        issues.push("The attachment extends beyond the edge of the bag.")
                    }
                }
                if manual || p.spec.kind.drawn() {
                    if (at - point).dot(normal) < -1. {
                        issues.push("The selected face points away from the panel. Check the mounting side.")
                    }
                    if at.distance(point) > 80. {
                        issues.push("Long attachment reach. Check the location and allow for the return strap.")
                    }
                    if let Some(m) = out.tubes.get(host) {
                        let radius = if hard(q) { 4.5 } else { q.width / 2. };
                        if station - radius < m.stock_plan.deep_a
                            || station + radius > m.length - m.stock_plan.deep_b
                        {
                            issues.push("Attachment extends into a joint or beyond the tube.")
                        }
                        if !hard(q) {
                            if out.mounts.iter().any(|row| {
                                row.spec.installed()
                                    && row.spec.tube == host
                                    && row.marks.iter().any(|mark| {
                                        (mark.a - station).abs() < row.spec.diameter / 2. + radius
                                    })
                            }) {
                                issues.push("A wrap crosses an installed boss. Check its position.")
                            }
                            if out.routes.iter().any(|row| {
                                row.spec.enabled
                                    && row.spec.tube == host
                                    && row.mark.as_ref().is_some_and(|mark| {
                                        (mark.a - station).abs() < row.spec.length / 2. + radius
                                    })
                            }) {
                                issues.push("Check this wrap against a cable fitting.")
                            }
                        }
                    }
                }
                p.ties.push(Tie {
                    spec: q.clone(),
                    side: pose.side,
                    hub,
                    skin,
                    axis,
                    normal,
                    span,
                    station,
                    at,
                    radius: hub.distance(skin),
                    row: r + 1,
                    number: j + 1,
                    status: status.clone(),
                    attachment_gap: p.spec.attachment_gap,
                })
            }
            issues.sort_unstable();
            issues.dedup();
            for msg in issues {
                p.warnings.push(format!("{tag} · {msg}"))
            }
        }
    }
}

/// One-based bag and attachment. Reuse exact rows, even with reversed
/// measuring datums. Check both sides against a new solve before returning
/// a single patch to the normal transaction layer. No implicit drill marks.
pub fn preview(d: &Design, s: &Solved, bag: usize, attachment: usize) -> Result<Value, String> {
    let i = bag.checked_sub(1).ok_or("Choose a bag first.")?;
    let p = s
        .bags
        .get(i)
        .filter(|p| p.spec.enabled && !p.poses.is_empty() && p.profile.len() >= 3)
        .ok_or("Resolve the enabled bag outline before placing bosses.")?;
    let r = attachment
        .checked_sub(1)
        .ok_or("Select a bolt or cage group.")?;
    let q = p
        .spec
        .attachments
        .as_ref()
        .and_then(|a| a.get(r))
        .filter(|a| hard(a))
        .ok_or("Select a bolt or cage group.")?;
    if q.tube == "fork" && d.fork_build.is_none() {
        return Err("Purchased and suspension forks are reference only. Use a custom rigid fork to add fabrication marks.".into());
    }
    let mut rows = mounts::inputs(d);
    let start = rows.len();
    let (mut added, mut reused) = (0, 0);
    let mut matches = vec![];
    for &pose in &p.poses {
        let w = mark_spec(&p.spec, q, pose.side);
        let status = row_status(d, s, p, q, pose, i, r)?;
        if p.ties
            .iter()
            .filter(|t| t.row == attachment && t.side == pose.side)
            .any(|t| {
                s.bags.iter().enumerate().any(|(j, b)| {
                    b.ties
                        .iter()
                        .any(|other| (j != i || other.row != attachment) && overlap(t, other))
                })
            })
        {
            return Err("Another bag attachment overlaps this mounting plate or falls within the minimum gap. Check its position before adding bosses.".into());
        }
        if !crate::project::available(s, &d.g, &w.tube) {
            return Err("The selected tube is unavailable.".into());
        }
        if p.ties
            .iter()
            .filter(|a| a.side == pose.side && a.row == attachment)
            .count()
            != q.count
        {
            return Err("One or more boss centers fall outside the tube. Check the starting position and pitch.".into());
        }
        if p.ties.iter().any(|a| {
            a.side == pose.side && a.row == attachment && (a.at - a.skin).dot(a.normal) < -1.
        }) {
            return Err(
                "The mounting face points away from the bag. Check the mounting side.".into(),
            );
        }
        if let Some(j) = s.mounts.iter().position(|row| fits(row, &w)) {
            reused += 1;
            matches.push(j + 1)
        } else if status == "Proposed" {
            added += w.count;
            rows.push(w);
            matches.push(rows.len())
        } else {
            return Err("Check the mounting row before adding bosses.".into());
        }
    }
    if rows.len() > 24 {
        return Err("These bosses would exceed the 24 row limit.".into());
    }
    let mut trial = d.clone();
    trial.g.bottle_st = false;
    trial.g.bottle_dt = false;
    trial.mounts = rows;
    let after = crate::solve::solve(&trial)?;
    for (j, row) in after
        .mounts
        .iter()
        .enumerate()
        .filter(|(_, r)| r.spec.installed())
    {
        if j >= start && row.marks.len() != row.spec.count {
            return Err("A boss extends beyond the tube.".into());
        }
        for hold in &row.holds {
            if s.mounts.get(j).is_none_or(|p| !p.holds.contains(hold)) {
                return Err(format!(
                    "Row {} · {hold} Adjust the layout before inserting bosses.",
                    j + 1
                ));
            }
        }
    }
    if after
        .m
        .get("postMargin")
        .is_some_and(|n| *n < -0.01 && *n < s.m.get("postMargin").copied().unwrap_or(0.) - 0.01)
    {
        return Err("The proposed bosses leave too little seatpost room.".into());
    }
    Ok(json!({"patch":{"mounts":trial.mounts},"added":added,"reused":reused,"rows":matches}))
}
