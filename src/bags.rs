//! Strap-mounted bags. The side outline follows the solved tube skins. Its
//! extrusion gives an external volume estimate, before seams or compression.
//! It is not a sewing pattern. Bags never create holes, bosses or post stops.
use crate::{
    form::at_d,
    linkage,
    math::{O, V, Z, unit, xy},
    model::{Design, Member, Solved},
    mounts::Envelope,
};
use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

const EPS: f64 = 1e-6;

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Full,
    #[default]
    Partial,
    Top,
    Bar,
    Saddle,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(try_from = "Input")]
pub struct Bag {
    pub kind: Kind,
    pub enabled: bool,
    /// Lateral width, or the end-to-end span of a handlebar roll.
    pub width: f64,
    pub length: f64,
    /// Depth normal to the top tube, or the diameter of a roll.
    pub depth: f64,
    /// Developed distance back from the head joint, drop below the bar
    /// (positive down), or rearward distance along the saddle tilt datum.
    pub offset: f64,
    pub gap: f64,
    pub grams: f64,
}

impl Default for Bag {
    fn default() -> Self {
        Self::preset(Kind::Partial)
    }
}

impl Bag {
    pub fn preset(kind: Kind) -> Self {
        let (width, length, depth, offset, gap) = match kind {
            Kind::Full => (55., 400., 110., 0., 8.),
            Kind::Partial => (55., 400., 110., 35., 8.),
            Kind::Top => (55., 215., 92., 45., 5.),
            Kind::Bar => (410., 155., 155., 45., 10.),
            Kind::Saddle => (120., 235., 105., 35., 10.),
        };
        Self {
            kind,
            enabled: true,
            width,
            length,
            depth,
            offset,
            gap,
            grams: 0.,
        }
    }
    fn check(&self) -> Result<(), String> {
        let bar = self.kind == Kind::Bar;
        let (low, high) = if bar { (-500., 500.) } else { (0., 2000.) };
        for (label, value, min, max) in [
            ("width", self.width, 10., 1000.),
            ("length", self.length, 10., 2000.),
            ("depth", self.depth, 10., 1000.),
            ("offset", self.offset, low, high),
            ("gap", self.gap, 0., 200.),
            ("mass", self.grams, 0., 50000.),
        ] {
            if !(min..=max).contains(&value) {
                let u = if label == "mass" { "g" } else { "mm" };
                return Err(format!("Enter a bag {label} between {min} and {max} {u}."));
            }
        }
        Ok(())
    }
}

// Fill omitted dimensions from the chosen style for edits from the AI tools.
#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Input {
    kind: Kind,
    enabled: Option<bool>,
    width: Option<f64>,
    length: Option<f64>,
    depth: Option<f64>,
    offset: Option<f64>,
    gap: Option<f64>,
    grams: Option<f64>,
}

impl TryFrom<Input> for Bag {
    type Error = String;
    fn try_from(v: Input) -> Result<Self, String> {
        let b = Self::preset(v.kind);
        let bag = Self {
            enabled: v.enabled.unwrap_or(b.enabled),
            width: v.width.unwrap_or(b.width),
            length: v.length.unwrap_or(b.length),
            depth: v.depth.unwrap_or(b.depth),
            offset: v.offset.unwrap_or(b.offset),
            gap: v.gap.unwrap_or(b.gap),
            grams: v.grams.unwrap_or(b.grams),
            ..b
        };
        bag.check()?;
        Ok(bag)
    }
}

pub fn validate(d: &Design) -> Result<(), String> {
    if d.bags.len() > 12 {
        return Err("Use at most 12 bags.".into());
    }
    for b in &d.bags {
        b.check()?
    }
    Ok(())
}

pub fn grams(d: &Design) -> f64 {
    d.bags.iter().filter(|b| b.enabled).map(|b| b.grams).sum()
}

#[derive(Debug, Clone, Serialize)]
pub struct Plan {
    pub spec: Bag,
    /// Complete counterclockwise boundary, in frame coordinates. No
    /// duplicated closing vertex. A held layout has no outline.
    pub outline: Vec<V>,
    pub anchors: Vec<V>,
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
    for (i, (a, b)) in edges(p).enumerate() {
        if a.distance(b) < EPS {
            return false;
        }
        for (j, (c, d)) in edges(p).enumerate().skip(i + 2) {
            if i == 0 && j + 1 == p.len() {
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
    Ok(Shape {
        path,
        anchors,
        axis,
    })
}

fn outline(d: &Design, s: &Solved, b: &Bag, warnings: &mut Vec<String>) -> Fit<Shape> {
    let g = &d.g;
    match b.kind {
        Kind::Full | Kind::Partial | Kind::Top => frame(d, s, b, warnings),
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

/// Gap to a load and its straight removal path, both in the side view.
/// The placement search holds the fabric outline fixed while moving a row.
pub fn cargo_gap(plan: &Plan, env: &Envelope, extract: f64) -> Option<f64> {
    if !plan.spec.enabled || plan.outline.is_empty() {
        return None;
    }
    Some(polygons(&plan.outline, &row_box(env, extract)))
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
    width: f64,
    steps: &[Sample],
    rear_dia: f64,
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
    let half = width / 2.;
    let (low_x, high_x) = span(path, xy(1., 0.));
    let (low_y, high_y) = span(path, xy(0., 1.));
    for (i, row) in steps.iter().enumerate() {
        limits[3].reduce(to_segment(path, row.rear, row.rear) - rear_dia / 2., i);
        if drop.len() > EPS {
            limits[4].reduce(
                to_segment(path, row.rear, row.rear - drop) - rear_dia / 2.,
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
                let z = (a.z.min(b.z) - half).max(-half - a.z.max(b.z)).max(0.);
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
            let z = (r.lo - half).max(-half - r.hi).max(0.);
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
            outline: vec![],
            anchors: vec![],
            length: 0.,
            depth: 0.,
            liters: 0.,
            nearest: String::new(),
            gap: None,
            warnings: vec![],
        };
        if !b.enabled {
            return p;
        }
        match outline(d, s, b, &mut p.warnings) {
            Err(message) => p.warnings.push(message.into()),
            Ok(mut shape) => {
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
                let profile = if b.kind == Kind::Bar {
                    PI * b.depth * b.depth / 4.
                } else {
                    area(&shape.path)
                };
                p.liters = profile * b.width / 1e6;
                p.anchors = shape.anchors;
                p.outline = shape.path;
            }
        }
        p
    }
    fn compare(&mut self, name: &str, distance: f64, margin: f64) {
        if !distance.is_finite() {
            return;
        }
        let gap = distance.max(0.);
        if self.gap.is_none_or(|best| gap < best) {
            self.nearest = name.to_owned();
            self.gap = Some(gap)
        }
        if gap < 0.01 {
            self.warnings
                .push(format!("{name} touches the projected bag."))
        } else if gap + EPS < margin {
            self.warnings
                .push(format!("{name} is only {gap:.1} mm from the bag."))
        }
    }
    fn check(&mut self, d: &Design, s: &Solved, steps: Option<&[Sample]>) {
        if self.outline.is_empty() {
            return;
        }
        let g = &d.g;
        let margin = g.min_gap;
        let kind = self.spec.kind;
        let triangle = matches!(kind, Kind::Full | Kind::Partial);
        for (id, t) in &s.tubes {
            let name = match id.as_str() {
                "dt" if !triangle && g.down_present => "Down tube",
                "st" if !triangle => "Seat tube",
                "ht" if !triangle => "Head tube",
                "tt" if !triangle && g.top_present && kind != Kind::Top => "Top tube",
                "brace" => "Cross brace",
                name if crate::extra::valid_id(name) => name,
                _ => continue,
            };
            if !t.form_ok || t.outlines.len() < 3 {
                self.warnings.push(format!(
                    "{name} is unresolved. Check its shape before fitting."
                ));
                continue;
            }
            self.compare(
                name,
                polygons(&self.outline, &simplify(&t.outlines)),
                margin,
            )
        }
        if g.bb_present {
            self.compare(
                "BB shell",
                to_segment(&self.outline, O, O) - d.tubes["bb"].h / 2.,
                margin,
            )
        }
        let front = s.p["front"];
        // Axles are already in the solved frame. Full suspension projects
        // draw at top-out even when the saved fork has a non-zero sag.
        let a = s.p.get("unloadedAxle").copied().unwrap_or(front);
        let b = s.p.get("bottomOutAxle").copied().unwrap_or(front);
        if g.fork_type == "suspension" && (g.travel <= 0. || a.distance(b) + EPS < g.travel) {
            self.warnings.push(
                "Front travel is incomplete. Check the fork stroke and tire at full compression."
                    .into(),
            )
        }
        self.compare(
            if g.fork_type == "suspension" {
                "Front tire travel"
            } else {
                "Front tire"
            },
            to_segment(&self.outline, a, b) - g.front_dia / 2.,
            margin,
        );
        if kind == Kind::Top || kind == Kind::Bar {
            self.compare(
                "Steerer",
                to_segment(&self.outline, s.p["htTop"], s.p["steerTop"]) - g.steerer / 2.,
                margin,
            )
        }
        if kind == Kind::Top || kind == Kind::Saddle {
            self.compare(
                "Seatpost",
                to_segment(&self.outline, s.p["stTop"], s.p["post"]) - g.post_dia / 2.,
                margin,
            )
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
            for (name, gap) in
                motion_gaps(&self.outline, self.spec.width, samples, g.rear_dia, drop)
            {
                self.compare(&name, gap, margin)
            }
        } else {
            let rear = s.p["rear"];
            self.compare(
                "Rear tire",
                to_segment(&self.outline, rear, rear) - g.rear_dia / 2.,
                margin,
            );
            if drop.len() > EPS {
                self.compare(
                    "Rear tire with post lowered",
                    to_segment(&self.outline, rear, rear - drop) - g.rear_dia / 2.,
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
                let static_gap = cargo_gap(self, env, 0.).unwrap();
                self.compare(&key, static_gap, margin);
                if row.spec.extract > 0. && static_gap > EPS {
                    let gap = cargo_gap(self, env, row.spec.extract).unwrap();
                    if gap + EPS < static_gap {
                        self.compare(&format!("{key} removal"), gap, margin)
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
                    let radius = m.axis.side() * (row.spec.diameter / 2.);
                    let top = m.skin.side() + m.normal.side() * row.spec.height;
                    let foot = m.skin.side();
                    polygons(
                        &self.outline,
                        &[foot - radius, foot + radius, top + radius, top - radius],
                    )
                })
                .fold(f64::INFINITY, f64::min);
            self.compare(&format!("Row {} boss", i + 1), boss_gap, margin)
        }
    }
}

/// A single sampled motion study covers bags and enabled bottle or cargo
/// envelopes. The interactive millimetre placement scan reuses static bag
/// contours. It never runs a separate travel sweep at each candidate mark.
pub fn evaluate(d: &Design, out: &mut Solved) {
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
    let mut plans = d
        .bags
        .iter()
        .map(|b| Plan::fit(d, out, b))
        .collect::<Vec<_>>();
    for p in &mut plans {
        p.check(d, out, samples.as_deref())
    }
    let margin = d.g.min_gap;
    for i in 0..plans.len() {
        for j in 0..i {
            if plans[i].outline.is_empty() || plans[j].outline.is_empty() {
                continue;
            }
            let gap = polygons(&plans[i].outline, &plans[j].outline);
            plans[i].compare(&format!("Bag {}", j + 1), gap, margin);
            plans[j].compare(&format!("Bag {}", i + 1), gap, margin);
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
            let mut closest = None;
            let mut check = |name: String, gap: f64| {
                if closest.as_ref().is_none_or(|&(_, prior)| gap < prior) {
                    closest = Some((name, gap))
                }
            };
            for (j, p) in plans.iter().enumerate() {
                if let Some(gap) = cargo_gap(p, env, row.spec.extract) {
                    check(format!("Bag {}", j + 1), gap)
                }
            }
            if let Some(samples) = samples.as_deref() {
                let polygon = row_box(env, row.spec.extract);
                for (name, gap) in motion_gaps(&polygon, env.width, samples, d.g.rear_dia, O) {
                    check(name, gap)
                }
            } else if d.linkage.is_some() {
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
}
