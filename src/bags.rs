//! Bag layout, fit and fabric estimates. Drawn panels keep an analytic
//! boundary alongside a sampled contour. Volume is an external estimate,
//! before seams and compression. No layout creates holes or bosses.
mod fit;
pub mod fixings;
mod place;
mod profile;
mod schema;
mod side;
mod zippers;
use crate::{
    form::at_d,
    linkage,
    math::{O, V, Z, unit, xy},
    model::{Design, Member, Solved},
    mounts::Envelope,
};
pub use fixings::{Tie, preview};
pub use place::{Pose, PoseSide, bar_path, bar_station, fork_leg, fork_station};
pub use profile::{Segment, SegmentKind};
pub use schema::*;
use serde::Serialize;
use std::f64::consts::PI;

const EPS: f64 = 1e-6;

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Plan {
    pub spec: Bag,
    /// Complete counterclockwise boundary, in frame coordinates. No
    /// duplicated closing vertex. A held layout has no outline.
    pub outline: Vec<V>,
    pub anchors: Vec<V>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub ties: Vec<Tie>,
    /// CCW local panel contour without a duplicated closing vertex.
    pub profile: Vec<V>,
    /// Click-order, including rounded corners before their outgoing edges.
    pub path: Vec<Segment>,
    pub poses: Vec<Pose>,
    /// Current fitted datum [BB X, BB Y, degrees] for editing preset openings.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zipper_basis: Option<[f64; 3]>,
    pub zippers: Vec<Zipper>,
    /// Per item, in mm², mm, g respectively.
    pub area: f64,
    pub perimeter: f64,
    pub fabric_grams: f64,
    /// Combined areas of the two finished faces and of the gusset, per item.
    pub panel_area: f64,
    pub gusset_area: f64,
    #[serde(skip)]
    shell: Option<side::Shell>,
    /// All items, honoring an explicit entered weight before fabric.
    pub total_grams: f64,
    pub length: f64,
    pub depth: f64,
    pub liters: f64,
    pub nearest: String,
    /// Minimum projected gap to an obstacle other than the fitted host.
    /// Contact or overlap returns zero. No signed penetration is inferred.
    pub gap: Option<f64>,
    pub warnings: Vec<String>,
}

fn edges(p: &[V]) -> impl Iterator<Item = (V, V)> + '_ {
    p.iter().copied().zip(p.iter().copied().cycle().skip(1))
}
fn area(p: &[V]) -> f64 {
    edges(p).map(|(a, b)| a.cross(b).z).sum::<f64>() * 0.5
}
fn span(p: &[V], axis: V) -> (f64, f64) {
    p.iter()
        .map(|v| v.dot(axis))
        .fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), x| {
            (a.min(x), b.max(x))
        })
}
fn simplify(p: &[V]) -> Vec<V> {
    let mut out = Vec::<V>::new();
    for &v in p {
        if out.last().is_some_and(|&a| a.distance(v) < EPS) {
            continue;
        }
        while out.len() >= 2 {
            let (b, a) = (out[out.len() - 1], out[out.len() - 2]);
            if b.closest(a, v).distance(b) > EPS {
                break;
            }
            out.pop();
        }
        out.push(v);
    }
    out
}
fn contains(p: &[V], q: V) -> bool {
    let mut inside = false;
    for (a, b) in edges(p) {
        if (q.y < a.y) != (q.y < b.y) && q.x < a.x + (q.y - a.y) * (b.x - a.x) / (b.y - a.y) {
            inside = !inside
        }
    }
    inside
}
fn crossing(a: V, b: V, c: V, d: V) -> Option<(f64, f64)> {
    let (u, v) = (b - a, d - c);
    let den = u.cross(v).z;
    if den.abs() < 1e-10 {
        return None;
    }
    let t = (c - a).cross(v).z / den;
    let r = (c - a).cross(u).z / den;
    let range = -1e-9..=1. + 1e-9;
    (range.contains(&t) && range.contains(&r)).then(|| (t.clamp(0., 1.), r.clamp(0., 1.)))
}
// Tests of a long curved edge against every candidate in the placement
// scan can dominate a solve. Reject segments outside the current bound
// before projecting the four endpoints.
fn closer(a: V, b: V, c: V, d: V, best: f64) -> f64 {
    if a.x.min(b.x) >= c.x.max(d.x) + best
        || a.x.max(b.x) <= c.x.min(d.x) - best
        || a.y.min(b.y) >= c.y.max(d.y) + best
        || a.y.max(b.y) <= c.y.min(d.y) - best
    {
        return best;
    }
    if crossing(a, b, c, d).is_some() {
        return 0.;
    }
    best.min(a.distance(a.closest(c, d)))
        .min(b.distance(b.closest(c, d)))
        .min(c.distance(c.closest(a, b)))
        .min(d.distance(d.closest(a, b)))
}
fn to_segment(p: &[V], a: V, b: V) -> f64 {
    if contains(p, a) {
        return 0.;
    }
    let mut best = f64::INFINITY;
    for (c, d) in edges(p) {
        best = closer(a, b, c, d, best);
        if best < EPS {
            return 0.;
        }
    }
    best
}
fn polygons(p: &[V], q: &[V]) -> f64 {
    if p.is_empty() || q.is_empty() {
        return f64::INFINITY;
    }
    if contains(p, q[0]) || contains(q, p[0]) {
        return 0.;
    }
    let mut best = f64::INFINITY;
    for (a, b) in edges(p) {
        for (c, d) in edges(q) {
            best = closer(a, b, c, d, best);
            if best < EPS {
                return 0.;
            }
        }
    }
    best
}
fn simple(p: &[V]) -> bool {
    if p.len() < 3 || area(p) < 1. || p.iter().any(|v| !v.finite()) {
        return false;
    }
    // A rounded panel can have hundreds of display samples. Sweep by
    // minimum abscissa so only segments with overlapping X ranges need
    // a geometric test, including the first/last pair wrapped at closure.
    let mut order = edges(p).enumerate().collect::<Vec<_>>();
    order.sort_unstable_by(|(_, (a, b)), (_, (c, d))| a.x.min(b.x).total_cmp(&c.x.min(d.x)));
    for (k, &(i, (a, b))) in order.iter().enumerate() {
        if a.distance(b) < EPS {
            return false;
        }
        for &(j, (c, d)) in &order[k + 1..] {
            if c.x.min(d.x) > a.x.max(b.x) + EPS {
                break;
            }
            if i.abs_diff(j) == 1 || i.abs_diff(j) == p.len() - 1 {
                continue;
            }
            if closer(a, b, c, d, EPS) < EPS {
                return false;
            }
        }
    }
    true
}
fn clip(p: &[V], axis: V, limit: f64) -> Vec<V> {
    let mut out = vec![];
    for (a, b) in edges(p) {
        let (x, y) = (a.dot(axis) - limit, b.dot(axis) - limit);
        if x >= 0. {
            out.push(a)
        }
        if (x >= 0.) != (y >= 0.) {
            out.push(a.lerp(b, x / (x - y)))
        }
    }
    let mut result = simplify(&out);
    if result.len() > 1 && result[0].distance(*result.last().unwrap()) < EPS {
        result.pop();
    }
    result
}

// Directed skins follow the inside of the frame counterclockwise. At each
// corner offset the adjacent line segments and intersect them. This keeps
// the specified gap perpendicular to a taper, including on a bend.
type Fit<T> = Result<T, &'static str>;
const NO_ROOM: &str =
    "The triangle has no usable opening here. Reduce the gap or check the tube joints.";
const NO_TUBE: &str =
    "Resolve the mounting tube bends, sections and joints before fitting this bag.";
const NO_POSITION: &str =
    "Move the bag toward the head or shorten it to keep its straps on the top tube.";

fn tube<'a>(s: &'a Solved, key: &str) -> Fit<&'a Member> {
    let t = s.tubes.get(key).ok_or(NO_TUBE)?;
    if !t.form_ok
        || t.length < EPS
        || t.stations.len() < 2
        || t.stations.len() * 2 != t.outlines.len()
        || t.outlines.iter().any(|p| !p.finite())
        || t.stations.iter().any(|q| q.p.z.abs() > 0.1)
    {
        return Err(NO_TUBE);
    }
    Ok(t)
}
fn skin(t: &Member, upper: bool) -> Fit<Vec<V>> {
    let n = t.stations.len();
    let path = simplify(if upper {
        &t.outlines[..n]
    } else {
        &t.outlines[n..]
    });
    if path.len() < 2 || path.len() > 512 {
        return Err(NO_TUBE);
    }
    Ok(path)
}
fn offset(p: &[V], gap: f64) -> Fit<Vec<V>> {
    let mut result = Vec::with_capacity(p.len());
    for (i, &a) in p.iter().enumerate() {
        let tangent = |k: usize| (p[k + 1] - p[k]).norm();
        let u = tangent(i.saturating_sub(1));
        let v = tangent(i.min(p.len() - 2));
        let f = 1. + u.dot(v);
        if f < 0.01 {
            return Err(NO_TUBE);
        }
        result.push(a + (u + v).perp() * (gap / f))
    }
    Ok(result)
}
fn join(a: &[V], b: &[V]) -> Fit<(f64, f64, V)> {
    let mut best = None;
    let mut score = f64::INFINITY;
    for (i, x) in a.windows(2).enumerate() {
        for (j, y) in b.windows(2).enumerate() {
            if let Some((u, v)) = crossing(x[0], x[1], y[0], y[1]) {
                let point = x[0].lerp(x[1], u);
                let rank = point.distance(*a.last().unwrap()) + point.distance(b[0]);
                if rank < score {
                    best = Some((i as f64 + u, j as f64 + v, point));
                    score = rank
                }
            }
        }
    }
    best.ok_or(NO_ROOM)
}
fn triangle(paths: &[&[V]]) -> Fit<Vec<V>> {
    let n = paths.len();
    let mut corners = vec![];
    for k in 0..n {
        corners.push(join(paths[k], paths[(k + 1) % n])?)
    }
    let mut ring = vec![];
    for k in 0..n {
        let (_, start, point) = corners[(k + n - 1) % n];
        let end = corners[k].0;
        if start + EPS >= end {
            return Err(NO_ROOM);
        }
        ring.push(point);
        for (j, &p) in paths[k].iter().enumerate() {
            let d = j as f64;
            if d > start + EPS && d < end - EPS {
                ring.push(p)
            }
        }
    }
    let ring = simplify(&ring);
    if simple(&ring) {
        Ok(ring)
    } else {
        Err(NO_ROOM)
    }
}
// The skin point at an axial station in the top-tube coordinate system.
// Use the actual skin instead of the chord for strap ends.
fn across(p: &[V], axis: V, d: f64) -> Fit<V> {
    p.windows(2)
        .find_map(|pair| {
            let (x, y) = (pair[0].dot(axis), pair[1].dot(axis));
            if d < x.min(y) - EPS || d > x.max(y) + EPS || (y - x).abs() < EPS {
                return None;
            }
            Some(pair[0].lerp(pair[1], ((d - x) / (y - x)).clamp(0., 1.)))
        })
        .ok_or(NO_POSITION)
}
fn above(path: &[V], axis: V, lo: f64, hi: f64, depth: f64) -> Fit<Vec<V>> {
    let bottom = across(path, axis, lo)?;
    let front = across(path, axis, hi)?;
    let mut p = vec![bottom];
    for &v in path {
        if v.dot(axis) > lo + EPS && v.dot(axis) < hi - EPS {
            p.push(v)
        }
    }
    p.push(front);
    let n = axis.perp();
    let (low, high) = span(&p, n);
    if high - low >= depth * 0.65 {
        return Err("Increase the bag depth or move away from the top tube bend.");
    }
    let tall = low + depth;
    let r = (hi - lo).min(depth) * 0.09;
    for (x, y) in [
        (hi, tall - r),
        (hi - r, tall),
        (lo + 2. * r, tall - r),
        (lo, tall - 3. * r),
    ] {
        p.push(axis * x + n * y)
    }
    Ok(p)
}

struct Shape {
    path: Vec<V>,
    anchors: Vec<V>,
    axis: V,
    zipper_origin: V,
}
fn frame(d: &Design, s: &Solved, b: &Bag, warnings: &mut Vec<String>) -> Fit<Shape> {
    let top = b.kind == Kind::Top;
    if !d.g.top_present {
        return Err("Enable the top tube before fitting this bag.");
    }
    if !top && !d.g.down_present {
        return Err("Enable the down tube to fit an inside-triangle bag.");
    }
    let tt = tube(s, "tt")?;
    let axis = (tt.b - tt.a).side().norm();
    let n = axis.perp();
    let wall = skin(tt, top)?;
    let gap = offset(&wall, b.gap)?;
    let (back, front) = if b.kind == Kind::Full {
        (0., 0.)
    } else {
        let a = tt.length - b.offset - b.length;
        let end = tt.length - b.offset;
        if end <= 0. || a < -EPS {
            return Err(NO_POSITION);
        }
        let x = at_d(tt, a.max(0.)).dot(axis);
        let y = at_d(tt, end).dot(axis);
        if x >= y - EPS {
            return Err(NO_POSITION);
        }
        (x, y)
    };
    let mut anchors = vec![];
    let path = if top {
        above(&gap, axis, back, front, b.depth)?
    } else {
        let st = skin(tube(s, "st")?, false)?;
        let dt = skin(tube(s, "dt")?, true)?;
        let ht = skin(tube(s, "ht")?, true)?;
        let (se, down, head) = (
            offset(&st, b.gap)?,
            offset(&dt, b.gap)?,
            offset(&ht, b.gap)?,
        );
        // Short head tubes can disappear behind the upper and lower skins.
        // For that case the two tubes meet directly. Never clip through HT.
        let mut p =
            triangle(&[&down, &head, &gap, &se]).or_else(|_| triangle(&[&down, &gap, &se]))?;
        if b.kind == Kind::Partial {
            p = clip(&clip(&p, axis, back), -axis, -front);
            if p.is_empty() {
                return Err(NO_POSITION);
            }
            let (_, ceiling) = span(&p, n);
            p = clip(&p, n, ceiling - b.depth);
        }
        if p.is_empty() {
            return Err(NO_ROOM);
        }
        for key in ["tt", "ht", "dt", "st"] {
            let host = simplify(&s.tubes[key].outlines);
            if polygons(&p, &host) + 0.005 < b.gap {
                return Err(NO_ROOM);
            }
        }
        if b.kind == Kind::Full {
            // Anchor the two lower straps near the middle of each usable
            // edge. Project to the real skin rather than the joint datum.
            let (bottom, ceiling) = span(&p, n);
            for side in [st, dt] {
                let level = (bottom + ceiling) * 0.5;
                let (low, high) = span(&side, n);
                anchors.push(across(&side, n, level.clamp(low, high))?)
            }
        }
        p
    };
    let (lo, hi) = span(&path, axis);
    let (bottom, ceiling) = span(&path, n);
    if hi - lo < 10. || ceiling - bottom < 5. {
        return Err(NO_ROOM);
    }
    if b.kind == Kind::Partial && ((hi - lo) < b.length - 0.5 || ceiling - bottom < b.depth - 0.5) {
        warnings.push(
            "Trimmed to the available triangle. Check the fitted dimensions against the bag."
                .into(),
        )
    }
    for f in [0.75, 0.25] {
        anchors.insert(0, across(&wall, axis, lo + (hi - lo) * f)?)
    }
    // Follow the head end of the fitted top edge. Changes to the rear
    // length or clipping at the down tube must not shift the zipper.
    let (start, end) = span(&gap, axis);
    let head = if b.kind == Kind::Full {
        end
    } else {
        front.clamp(start, end)
    };
    let zipper_origin = across(&gap, axis, head).unwrap_or(tt.b);
    Ok(Shape {
        path,
        anchors,
        axis,
        zipper_origin,
    })
}

fn outline(d: &Design, s: &Solved, b: &Bag, warnings: &mut Vec<String>) -> Fit<Shape> {
    let g = &d.g;
    match b.kind {
        Kind::Full | Kind::Partial | Kind::Top => frame(d, s, b, warnings),
        Kind::Custom | Kind::Handlebar | Kind::Fork => Err("Draw a closed panel first."),
        Kind::Bar => {
            let bar = s.p["bar"];
            let flat = matches!(g.bar_style.as_str(), "flat" | "bmx");
            let space = if flat {
                g.bar_width - g.grip_width * 2.
            } else {
                g.bar_width - g.bar_clamp
            };
            if b.width > space {
                warnings.push(
                    "Roll reaches the grip or drop area. Check controls and hand room.".into(),
                )
            }
            let r = b.depth / 2.;
            let center = bar + xy(g.bar_clamp / 2. + b.gap + r, -b.offset);
            let path = (0..48).map(|k| center + unit(7.5 * k as f64) * r).collect();
            // Match the straight portion of the solved handlebar. Straps
            // stop before the sweep and cannot pass through a stem face.
            let half_strap = (b.width * 0.04).min(9.);
            let extent = if flat {
                g.bar_straight.max(20.).min(g.bar_width * 0.3) * 0.67
            } else {
                g.bar_width * 0.35
            };
            let strap = (b.width * 0.29).min(extent - half_strap).max(0.);
            if strap < g.stem_face * 0.5 + half_strap {
                warnings.push("Not enough straight bar beside the stem for both straps. Check the mount width.".into());
            }
            Ok(Shape {
                path,
                anchors: vec![bar - Z * strap, bar + Z * strap],
                axis: xy(1., 0.),
                zipper_origin: center,
            })
        }
        Kind::Saddle => {
            let clamp = s.p["clamp"];
            let axis = unit(g.saddle_tilt);
            let up = axis.perp();
            let nose = clamp - axis * b.offset - up * b.gap;
            let path = [
                (0., 0.),
                (0., 0.40),
                (0.32, 1.),
                (0.91, 0.82),
                (1., 0.67),
                (1., 0.08),
                (0.89, 0.),
            ]
            .into_iter()
            .map(|(x, y)| nose - axis * (b.length * x) - up * (b.depth * y))
            .collect();
            let post = s.p["post"];
            let bottom = s.p["stTop"];
            let strap = post + (bottom - post).norm() * (b.depth * 0.55).min(post.distance(bottom));
            Ok(Shape {
                path,
                anchors: vec![clamp, strap],
                axis,
                zipper_origin: nose,
            })
        }
    }
}

fn row_box(e: &Envelope, extract: f64) -> [V; 4] {
    let start = e.start.side();
    let end = (e.end + e.axis * extract.max(0.)).side();
    let n = e.normal.side() * (e.width / 2.);
    [start + n, start - n, end - n, end + n]
}

/// Static gap to a load and its straight removal path, with lateral depth.
/// The placement search holds the fabric outline fixed while moving a row.
pub fn cargo_gap(plan: &Plan, env: &Envelope, extract: f64) -> Option<f64> {
    if !plan.spec.enabled || plan.outline.is_empty() {
        return None;
    }
    let path = row_box(env, extract);
    if !matches!(plan.spec.kind, Kind::Fork | Kind::Handlebar) && env.start.z.abs() < EPS {
        return Some(polygons(&plan.outline, &path));
    }
    Some(fit::box_gap(plan, &path, env.width, env.start.z))
}

struct Sample {
    rear: V,
    shock: Vec<linkage::hardware::Bar>,
    links: Vec<linkage::hardware::Bar>,
    reservoir: Option<linkage::shocks::Box3>,
}
const STEPS: usize = 20;
const MOTION_CHECK: &str =
    "No rear travel check is available. Verify shock, links and tire travel before fitting.";
fn sweep(d: &Design, s: &Solved) -> Option<Vec<Sample>> {
    let a = d.linkage.as_ref()?;
    let mech = linkage::motion::Mechanism::new(a, s.p["rear"]).ok()?;
    Some(
        mech.positions(STEPS + 1)
            .ok()?
            .into_iter()
            .map(|state| {
                let p = &state.p;
                Sample {
                    rear: p[linkage::R],
                    shock: linkage::hardware::shock(a, p),
                    links: linkage::hardware::bars(a, p, d.g.hub_width),
                    reservoir: linkage::shocks::reservoir(a, p),
                }
            })
            .collect(),
    )
}

#[derive(Clone, Copy)]
struct Limit {
    gap: f64,
    step: usize,
}
impl Limit {
    fn reduce(&mut self, gap: f64, step: usize) {
        if gap < self.gap {
            self.gap = gap.max(0.);
            self.step = step
        }
    }
}
// Side clearance plus a conservative lower bound on lateral separation.
// A link can run on either side of a short bag. Rectangular reservoirs
// retain their measured lateral reach and mounting orientation.
fn motion_gaps(
    path: &[V],
    (z_lo, z_hi): (f64, f64),
    steps: &[Sample],
    (rear_dia, rear_width): (f64, f64),
    drop: V,
) -> Vec<(String, f64)> {
    let names = [
        "Shock",
        "Moving links",
        "Reservoir",
        "Rear tire",
        "Rear tire with post lowered",
    ];
    let mut limits = [Limit {
        gap: f64::INFINITY,
        step: 0,
    }; 5];
    let tire_offset = (z_lo.max(-z_hi) - rear_width / 2.).max(0.);
    let (low_x, high_x) = span(path, xy(1., 0.));
    let (low_y, high_y) = span(path, xy(0., 1.));
    for (i, row) in steps.iter().enumerate() {
        limits[3].reduce(
            (to_segment(path, row.rear, row.rear) - rear_dia / 2.)
                .max(0.)
                .hypot(tire_offset),
            i,
        );
        if drop.len() > EPS {
            limits[4].reduce(
                (to_segment(path, row.rear, row.rear - drop) - rear_dia / 2.)
                    .max(0.)
                    .hypot(tire_offset),
                i,
            )
        }
        for (k, bars) in [(0, &row.shock), (1, &row.links)] {
            let limit = &mut limits[k];
            for bar in bars {
                if limit.gap <= 0. {
                    break;
                }
                let (a, b) = (bar.start, bar.end);
                let z = (a.z.min(b.z) - z_hi).max(z_lo - a.z.max(b.z)).max(0.);
                let max = limit.gap + bar.radius;
                if z >= max
                    || a.x.min(b.x) >= high_x + max
                    || a.x.max(b.x) <= low_x - max
                    || a.y.min(b.y) >= high_y + max
                    || a.y.max(b.y) <= low_y - max
                {
                    continue;
                }
                limit.reduce(
                    to_segment(path, a.side(), b.side()).hypot(z) - bar.radius,
                    i,
                )
            }
        }
        if let Some(r) = row.reservoir {
            let z = (r.lo - z_hi).max(z_lo - r.hi).max(0.);
            limits[2].reduce(polygons(path, &r.corners).hypot(z), i)
        }
    }
    names
        .into_iter()
        .zip(limits)
        .filter_map(|(name, limit)| {
            limit.gap.is_finite().then(|| {
                (
                    format!("{name} at {}% shock stroke", 100 * limit.step / STEPS),
                    limit.gap,
                )
            })
        })
        .collect()
}

impl Plan {
    fn fit(d: &Design, s: &Solved, b: &Bag) -> Self {
        let mut p = Self {
            spec: b.clone(),
            ..Self::default()
        };
        if !b.enabled {
            return p;
        }
        let quantity = b.quantity() as f64;
        p.total_grams = b.grams * quantity;
        if b.kind.drawn() {
            let panel = match profile::solve(&b.points) {
                Ok(v) => v,
                Err(e) => {
                    p.warnings.push(e);
                    return p;
                }
            };
            p.path = panel.path;
            p.area = panel.area;
            p.perimeter = panel.perimeter;
            p.profile = panel.profile;
            let (x0, x1) = span(&p.profile, xy(1., 0.));
            let (y0, y1) = span(&p.profile, xy(0., 1.));
            p.length = x1 - x0;
            p.depth = y1 - y0;
            p.poses = place::poses(d, s, b, &p.profile, &mut p.warnings);
            p.outline = place::silhouette(b, &p.profile, p.poses[0]);
        } else {
            let mut shape = match outline(d, s, b, &mut p.warnings) {
                Ok(v) => v,
                Err(message) => {
                    p.warnings.push(message.into());
                    return p;
                }
            };
            if area(&shape.path) < 0. {
                shape.path.reverse()
            }
            if !simple(&shape.path) {
                p.warnings.push(NO_ROOM.into());
                return p;
            }
            let (x0, x1) = span(&shape.path, shape.axis);
            let (y0, y1) = span(&shape.path, shape.axis.perp());
            p.length = x1 - x0;
            p.depth = y1 - y0;
            let roll = b.kind == Kind::Bar;
            p.area = if roll {
                PI * b.depth * b.depth / 4.
            } else {
                area(&shape.path)
            };
            p.path = profile::preset_path(&shape.path, roll);
            p.perimeter = p.path.iter().map(|e| e.length).sum();
            let origin = shape.zipper_origin;
            p.zipper_basis = Some([origin.x, origin.y, shape.axis.angle()]);
            if b.attachments.is_none() {
                p.anchors = shape.anchors
            }
            p.profile = shape.path.clone();
            p.outline = shape.path;
            p.poses.push(Pose::default());
        }
        p.panel_area = p.area * 2.;
        p.gusset_area = p.perimeter * b.width;
        let mut minimum = b.width;
        p.liters = p.area * b.width * quantity / 1e6;
        if let Some(rows) = &b.side_profile {
            let shell = side::Shell::new(&p.profile, &p.path, b.width, rows);
            p.panel_area = shell.panels;
            p.gusset_area = shell.gusset;
            p.liters = shell.volume * quantity / 1e6;
            minimum = rows
                .iter()
                .map(|q| (q.front - q.back) * b.width)
                .fold(b.width, f64::min);
            p.shell = Some(shell);
        }
        if b.finish
            .as_ref()
            .and_then(|f| f.piping.as_ref())
            .is_some_and(|pipe| pipe.diameter * 2. >= minimum - 1e-9)
        {
            p.warnings.push("Piping is too large for the narrowest depth. The preview reduces the seam diameter.".into())
        }
        zippers::evaluate(&mut p);
        if let Some(f) = &b.finish {
            p.fabric_grams = f.fabric_mass(p.panel_area, p.gusset_area);
            if b.grams == 0. {
                p.total_grams = p.fabric_grams * quantity
            }
        }
        p
    }
    fn compare(&mut self, name: &str, distance: f64, margin: f64) {
        if !distance.is_finite() {
            return;
        }
        let gap = distance.max(0.);
        if self.gap.is_none_or(|best| gap + EPS < best) {
            self.nearest = name.to_owned();
            self.gap = Some(gap)
        }
        let warning = if gap < 0.01 {
            format!("{name} touches the bag envelope.")
        } else if gap + EPS < margin {
            format!("{name} is only {gap:.1} mm from the bag.")
        } else {
            return;
        };
        if !self.warnings.contains(&warning) {
            self.warnings.push(warning)
        }
    }
    fn check(&mut self, d: &Design, s: &Solved, steps: Option<&[Sample]>, track: &fit::Track) {
        if self.outline.is_empty() {
            return;
        }
        let g = &d.g;
        let margin = g.min_gap;
        let kind = self.spec.kind;
        if matches!(self.spec.kind, Kind::Bar | Kind::Handlebar | Kind::Fork) {
            fit::front(self, d, s);
            fit::frame(self, d, s, track);
        } else {
            fit::frame(self, d, s, track);
            fit::front(self, d, s);
        }
        let drop = if kind == Kind::Saddle && g.post_type == "dropper" {
            let delta = s.p["dropSaddle"] - s.p["saddle"];
            if delta.len() < EPS {
                self.warnings
                    .push("Set the dropper travel to check the bag in its lowered position.".into())
            }
            delta
        } else {
            O
        };
        if let Some(samples) = steps {
            for i in 0..self.poses.len() {
                let z = fit::lateral(self, self.poses[i]);
                for (name, gap) in
                    motion_gaps(&self.outline, z, samples, (g.rear_dia, g.rear_tire), drop)
                {
                    self.compare(&name, gap, margin)
                }
            }
        } else {
            self.compare("Rear tire", fit::rear(self, s, d, O), margin);
            if drop.len() > EPS {
                self.compare(
                    "Rear tire with post lowered",
                    fit::rear(self, s, d, drop),
                    margin,
                );
            }
            if d.linkage.is_some() {
                self.warnings.push(MOTION_CHECK.into())
            }
        }
        for (i, row) in s.mounts.iter().enumerate().filter(|(_, r)| r.spec.enabled) {
            let key = format!("Cargo row {}", i + 1);
            if let Some(env) = &row.envelope {
                let (static_gap, when) = track.gap(self, &row_box(env, 0.), env.width, env.start.z);
                self.compare(&format!("{key}{when}"), static_gap, margin);
                if row.spec.extract > 0. && static_gap > EPS {
                    let (gap, when) = track.gap(
                        self,
                        &row_box(env, row.spec.extract),
                        env.width,
                        env.start.z,
                    );
                    if gap + EPS < static_gap {
                        self.compare(&format!("{key} removal{when}"), gap, margin)
                    }
                }
            } else if row.spec.cargo {
                self.warnings.push(format!(
                    "{key} is unresolved. Check its placement before fitting."
                ))
            }
            if !row.spec.installed() {
                continue;
            }
            let boss_gap = row
                .marks
                .iter()
                .map(|m| {
                    if row.spec.is_fork() {
                        return fit::fork_boss(self, d, s, row, m);
                    }
                    let radius = m.axis.side() * (row.spec.diameter / 2.);
                    let top = m.skin.side() + m.normal.side() * row.spec.height;
                    let foot = m.skin.side();
                    track
                        .gap(
                            self,
                            &[foot - radius, foot + radius, top + radius, top - radius],
                            row.spec.diameter,
                            m.skin.z,
                        )
                        .0
                })
                .fold(f64::INFINITY, f64::min);
            self.compare(&format!("Row {} boss", i + 1), boss_gap, margin)
        }
    }
}

/// The same steering, post and suspension samples apply to the saved
/// clearance study and to each trial length in the removal preview.
fn load_motion_gap(
    d: &Design,
    plans: &[Plan],
    tracks: &[fit::Track],
    samples: Option<&[Sample]>,
    env: &Envelope,
    travel: f64,
) -> Option<(String, f64)> {
    let mut closest = None;
    let mut check = |name: String, gap: f64| {
        if closest.as_ref().is_none_or(|&(_, prior)| gap < prior) {
            closest = Some((name, gap))
        }
    };
    let polygon = row_box(env, travel);
    for (j, p) in plans.iter().enumerate().filter(|(_,p)| !p.outline.is_empty()) {
        let (gap, when) = tracks[j].gap(p, &polygon, env.width, env.start.z);
        check(format!("Bag {}{when}", j + 1), gap)
    }
    if let Some(samples) = samples {
        let z = (env.start.z - env.width / 2., env.start.z + env.width / 2.);
        for (name, gap) in motion_gaps(&polygon, z, samples, (d.g.rear_dia, d.g.rear_tire), O) {
            check(name, gap)
        }
    }
    closest
}

pub(crate) fn removal_limits<'a>(
    d: &'a Design, s: &'a Solved, env: &'a Envelope,
) -> (bool, impl Fn(f64) -> Option<(String, f64)> + 'a) {
    let samples = sweep(d, s);
    let tracks = s.bags.iter().map(|p| fit::Track::new(p, d, s)).collect::<Vec<_>>();
    let incomplete = d.linkage.is_some() && samples.is_none();
    (incomplete, move |travel| load_motion_gap(d, &s.bags, &tracks, samples.as_deref(), env, travel))
}

/// A single sampled motion study covers bags and enabled bottle or cargo
/// envelopes. The interactive millimetre placement scan reuses static bag
/// contours. It never runs a separate travel sweep at each candidate mark.
pub fn evaluate(d: &Design, out: &mut Solved) {
    if let Err(reason) = evaluate_checked(d, out) {
        out.bags.clear();
        out.flag("error", "parts", "bags", reason)
    }
}

pub(crate) fn evaluate_checked(d: &Design, out: &mut Solved) -> Result<(), String> {
    let mut plans = d
        .bags
        .iter()
        .map(|b| Plan::fit(d, out, b))
        .collect::<Vec<_>>();
    // Count requested positions before generating any ties. A custom panel
    // may suggest just one strap, so only use a worst-case reservation to
    // skip a second defaults query for ordinary, comfortably small designs.
    let explicit = schema::explicit_positions(d);
    let automatic = plans
        .iter()
        .filter(|p| p.spec.attachments.is_none() && !p.profile.is_empty());
    let upper = automatic.clone().map(|p| 4 * p.poses.len()).sum::<usize>();
    if explicit + upper > MAX_ATTACHMENT_POSITIONS {
        let count = automatic
            .map(|p| {
                fixings::defaults(d, out, p)
                    .iter()
                    .map(|a| a.count)
                    .sum::<usize>()
                    * p.poses.len()
            })
            .sum();
        schema::check_positions(explicit, count)?;
    }
    let loads = out
        .mounts
        .iter()
        .any(|p| p.spec.enabled && p.envelope.is_some());
    let active = d.bags.iter().any(|b| b.enabled);
    let samples = if d.linkage.is_some() && (loads || active) {
        sweep(d, out)
    } else {
        None
    };
    let tracks = plans
        .iter()
        .map(|p| fit::Track::new(p, d, out))
        .collect::<Vec<_>>();
    let mut order = plans.iter_mut().enumerate().collect::<Vec<_>>();
    order.sort_by_key(|(_, p)| p.spec.attachments.is_none());
    let mut reserved = Vec::new();
    for (i, p) in order {
        p.check(d, out, samples.as_deref(), &tracks[i]);
        fixings::check(d, out, i, p, &reserved);
        reserved.extend(&p.ties);
    }
    fixings::check_spacing(&mut plans);
    let margin = d.g.min_gap;
    for i in 0..plans.len() {
        for j in 0..i {
            if plans[i].outline.is_empty() || plans[j].outline.is_empty() {
                continue;
            }
            let (gap, when) = fit::pair(&plans[i], &tracks[i], &plans[j], &tracks[j], margin);
            plans[i].compare(&format!("Bag {}{when}", j + 1), gap, margin);
            plans[j].compare(&format!("Bag {}{when}", i + 1), gap, margin);
        }
    }
    for (i, p) in plans.iter().enumerate() {
        if let Some(w) = p.warnings.first() {
            out.flag("warning", "parts", "bags", format!("Bag {} · {w}", i + 1))
        }
    }
    let mut alerts = vec![];
    if loads && (active || d.linkage.is_some()) {
        for (i, row) in out
            .mounts
            .iter_mut()
            .enumerate()
            .filter(|(_, p)| p.spec.enabled)
        {
            let Some(env) = &row.envelope else { continue };
            let closest = load_motion_gap(d, &plans, &tracks, samples.as_deref(), env, row.spec.extract);
            if samples.is_none() && d.linkage.is_some() {
                alerts.push(format!("Row {} · {MOTION_CHECK}", i + 1))
            }
            if let Some((name, gap)) = closest {
                if row.gap.is_none_or(|prev| gap < prev) {
                    row.nearest = name.clone();
                    row.gap = Some(gap)
                }
                if gap < margin.max(0.01) {
                    let msg = if gap < 0.01 {
                        "Cargo or removal space reaches".into()
                    } else {
                        format!("Only {gap:.1} mm to")
                    };
                    alerts.push(format!("Row {} · {msg} {name} in the fit estimate.", i + 1))
                }
            }
        }
    }
    for warning in alerts {
        out.flag("warning", "parts", "mounts", warning)
    }
    out.bags = plans;
    Ok(())
}
