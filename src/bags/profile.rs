//! A panel is one simple closed contour. Segment measurements use the true
//! line/arc/cubic path. Sampling is only for visualization and clearance.
use super::{BagPoint, EPS, area, edges, simple};
use crate::{
    form::rotate,
    math::{V, Z, xy},
};
use serde::Serialize;
use std::f64::consts::{FRAC_PI_2, PI};

const CHORD_ERROR: f64 = 0.025; // mm, maximum control-hull or arc sagitta
const MAX_SAMPLES: usize = 4096;
const DENSE: &str =
    "Use fewer bends or shorter handles in this panel. Its curved outline is too complex.";

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum SegmentKind {
    Line,
    Arc,
    Curve,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Segment {
    pub kind: SegmentKind,
    /// Original corner (arc) or original starting point (line/curve).
    pub i: usize,
    pub a: V,
    pub b: V,
    pub length: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mid: Option<V>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub c1: Option<V>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub c2: Option<V>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub radius: Option<f64>,
    /// Signed radians. Concave corners turn against the winding direction.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sweep: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub center: Option<V>,
}

pub(super) struct Panel {
    pub path: Vec<Segment>,
    pub profile: Vec<V>,
    pub area: f64,
    pub perimeter: f64,
}

// Controls in the power basis for Green's theorem and stationary points.
fn powers([a, b, c, d]: [V; 4]) -> [V; 4] {
    [
        a,
        (b - a) * 3.,
        (c - b * 2. + a) * 3.,
        d - c * 3. + b * 3. - a,
    ]
}

fn roots(a: f64, b: f64, c: f64) -> [f64; 2] {
    if a.abs() < 1e-12 {
        return [if b.abs() > 1e-12 { -c / b } else { 0. }, 0.];
    }
    let d = b * b - 4. * a * c;
    if d < 0. {
        return [0., 0.];
    }
    let q = -0.5 * (b + d.sqrt().copysign(b));
    if q == 0. { [0., 0.] } else { [q / a, c / q] }
}

fn split([p, q, r, s]: [V; 4], t: f64) -> ([V; 4], [V; 4]) {
    let a = p.lerp(q, t);
    let b = q.lerp(r, t);
    let c = r.lerp(s, t);
    let d = a.lerp(b, t);
    let e = b.lerp(c, t);
    let m = d.lerp(e, t);
    ([p, a, d, m], [m, e, c, s])
}

// Adaptive five-point Gauss-Legendre integration of |B'(t)|. Splitting
// at extrema prevents narrow reversals being missed by the quadrature.
fn quadrature([a, b, c, d]: [V; 4]) -> f64 {
    let speed = |t: f64| {
        let u = 1. - t;
        ((b - a) * (u * u) + (c - b) * (2. * u * t) + (d - c) * (t * t)).len() * 3.
    };
    let pair = |x: f64| speed(0.5 - x) + speed(0.5 + x);
    0.28444444444444444 * speed(0.5)
        + 0.23931433524968324 * pair(0.26923465505284155)
        + 0.11846344252809454 * pair(0.453089922969332)
}
fn length(c: [V; 4], whole: f64, levels: usize) -> f64 {
    let (a, b) = split(c, 0.5);
    let (l, r) = (quadrature(a), quadrature(b));
    if levels == 0 || (whole - l - r).abs() <= 1e-10 * (1. + l + r) {
        l + r
    } else {
        length(a, l, levels - 1) + length(b, r, levels - 1)
    }
}

fn push(out: &mut Vec<V>, p: V) -> Result<(), String> {
    if out.len() >= MAX_SAMPLES {
        return Err(DENSE.into());
    }
    if out.last().is_none_or(|prev| prev.distance(p) > EPS) {
        out.push(p)
    }
    Ok(())
}
fn flatten(c: [V; 4], out: &mut Vec<V>, levels: usize) -> Result<(), String> {
    let [a, b, q, d] = c;
    let error = |p: V| p.distance(p.closest(a, d));
    if error(b).max(error(q)) <= CHORD_ERROR {
        push(out, a)
    } else if levels == 0 {
        Err(DENSE.into())
    } else {
        let (u, v) = split(c, 0.5);
        flatten(u, out, levels - 1)?;
        flatten(v, out, levels - 1)
    }
}

impl Segment {
    /// Exact point and derivative in the edge parameter, for integration on
    /// the original path, independent of the clearance tessellation.
    pub(super) fn evaluate(&self, t: f64) -> (V, V) {
        if let (Some(center), Some(turn)) = (self.center, self.sweep) {
            let radius = rotate(self.a - center, Z, turn * t);
            (center + radius, radius.perp() * turn)
        } else if let (Some(c1), Some(c2)) = (self.c1, self.c2) {
            let middle = c1.lerp(c2, t);
            let a = self.a.lerp(c1, t).lerp(middle, t);
            let b = middle.lerp(c2.lerp(self.b, t), t);
            (a.lerp(b, t), (b - a) * 3.)
        } else {
            (self.a.lerp(self.b, t), self.b - self.a)
        }
    }

    /// Parameters of internal axis extrema. Include them in the display
    /// contour and split integrals there so Y is monotone on every piece.
    pub(super) fn extrema(&self) -> Vec<f64> {
        let mut cuts = if let (Some(center), Some(turn)) = (self.center, self.sweep) {
            let start = (self.a.y - center.y).atan2(self.a.x - center.x);
            (-4..=4)
                .map(|k| (FRAC_PI_2 * k as f64 - start) / turn)
                .filter(|t| *t > EPS && *t < 1. - EPS)
                .collect::<Vec<_>>()
        } else if let (Some(c1), Some(c2)) = (self.c1, self.c2) {
            let [_, b, d, e] = powers([self.a, c1, c2, self.b]);
            roots(3. * e.x, 2. * d.x, b.x)
                .into_iter()
                .chain(roots(3. * e.y, 2. * d.y, b.y))
                .filter(|t| *t > 1e-10 && *t < 1. - 1e-10)
                .collect::<Vec<_>>()
        } else {
            return Vec::new();
        };
        cuts.sort_by(f64::total_cmp);
        cuts.dedup_by(|a, b| (*a - *b).abs() < 1e-10);
        cuts
    }

    fn line(i: usize, a: V, b: V) -> Self {
        Self {
            kind: SegmentKind::Line,
            i,
            a,
            b,
            length: a.distance(b),
            mid: None,
            c1: None,
            c2: None,
            radius: None,
            sweep: None,
            center: None,
        }
    }
    fn arc(i: usize, a: V, b: V, center: V, r: f64, angle: f64) -> Self {
        Self {
            kind: SegmentKind::Arc,
            length: r * angle.abs(),
            mid: Some(center + rotate(a - center, Z, angle / 2.)),
            center: Some(center),
            radius: Some(r),
            sweep: Some(angle),
            ..Self::line(i, a, b)
        }
    }
    fn curve(i: usize, a: V, b: V, c1: V, c2: V) -> Self {
        Self {
            kind: SegmentKind::Curve,
            length: 0.,
            mid: Some(split([a, c1, c2, b], 0.5).0[3]),
            c1: Some(c1),
            c2: Some(c2),
            ..Self::line(i, a, b)
        }
    }
    fn signed_area(&self, origin: V) -> f64 {
        let (a, b) = (self.a - origin, self.b - origin);
        if let (Some(c1), Some(c2)) = (self.c1, self.c2) {
            // Integrate 1/2 (x dy − y dx) in the polynomial basis.
            let p = powers([a, c1 - origin, c2 - origin, b]);
            let mut total = 0.;
            for (i, &u) in p.iter().enumerate() {
                for (j, &v) in p.iter().enumerate().skip(i + 1) {
                    total += u.cross(v).z * (j - i) as f64 / (i + j) as f64
                }
            }
            return total / 2.;
        }
        let segment = if let (Some(r), Some(t)) = (self.radius, self.sweep) {
            r * r * (t - t.sin())
        } else {
            0.
        };
        (a.cross(b).z + segment) / 2.
    }
    fn sample(&mut self, out: &mut Vec<V>) -> Result<(), String> {
        if let (Some(center), Some(r), Some(turn)) = (self.center, self.radius, self.sweep) {
            // Include every internal axis extremum, so reported dimensions
            // don't inherit tessellation error.
            let step = (2. * (1. - CHORD_ERROR / r).clamp(-1., 1.).acos()).min(PI / 30.);
            let n = (turn.abs() / step).ceil().max(1.) as usize;
            let mut offsets = (0..n).map(|j| j as f64 / n as f64).collect::<Vec<_>>();
            offsets.extend(self.extrema());
            offsets.sort_by(f64::total_cmp);
            for t in offsets {
                push(out, center + rotate(self.a - center, Z, turn * t))?
            }
            return Ok(());
        }
        if let (Some(c1), Some(c2)) = (self.c1, self.c2) {
            let mut c = [self.a, c1, c2, self.b];
            let [_, b, d, e] = powers(c);
            let mut last = 0.;
            for t in self.extrema().into_iter().chain([1.]) {
                if t < 1.
                    && (b + (d * 2. + e * (3. * t)) * t).len() < EPS
                    && (d + e * (3. * t)).len() > EPS
                {
                    return Err(format!(
                        "Curve {} folds back on itself. Shorten or turn its handles.",
                        self.i + 1
                    ));
                }
                let (part, rest) = split(c, (t - last) / (1. - last));
                self.length += length(part, quadrature(part), 12);
                flatten(part, out, 18)?;
                last = t;
                c = rest
            }
            return Ok(());
        }
        push(out, self.a)
    }
}

pub(super) fn preset_path(points: &[V], roll: bool) -> Vec<Segment> {
    if roll {
        // The stock cylinder is sampled at 48 equal angular intervals.
        let center = points[0].lerp(points[points.len() / 2], 0.5);
        let r = center.distance(points[0]);
        (0..4)
            .map(|i| {
                let k = points.len() / 4;
                Segment::arc(
                    i,
                    points[i * k],
                    points[((i + 1) % 4) * k],
                    center,
                    r,
                    FRAC_PI_2,
                )
            })
            .collect()
    } else {
        edges(points)
            .enumerate()
            .map(|(i, (a, b))| Segment::line(i, a, b))
            .collect()
    }
}

fn controls(p: BagPoint, next: BagPoint) -> Option<(V, V)> {
    p.curve
        .map(|[x, y, u, v]| (p.point() + xy(x, y), next.point() + xy(u, v)))
}

fn tangent(p: BagPoint, next: BagPoint, start: bool) -> V {
    let a = p.point();
    let b = next.point();
    if let Some((c1, c2)) = controls(p, next) {
        let vectors = if start {
            [c1 - a, c2 - a]
        } else {
            [b - c2, b - c1]
        };
        if let Some(t) = vectors.into_iter().find(|v| v.len() > EPS) {
            return t.norm();
        }
    }
    (b - a).norm()
}

pub(super) fn solve(points: &[BagPoint]) -> Result<Panel, String> {
    let n = points.len();
    if !(3..=64).contains(&n) {
        return Err("Mark 3–64 corners. The last edge closes automatically.".into());
    }
    let mut arc = vec![None; n];
    let mut trim = vec![0.; n];
    for (i, &corner) in points.iter().enumerate() {
        let j = i + 1;
        if [corner.x, corner.y]
            .into_iter()
            .chain(corner.curve.into_iter().flatten())
            .any(|v| !(-5000. ..=5000.).contains(&v))
        {
            return Err(format!(
                "Keep point {j} and its relative handles within ±5000 mm."
            ));
        }
        if !(0. ..=2000.).contains(&corner.r) {
            return Err(format!("Use a radius of 0–2000 mm at corner {j}."));
        }
        if corner.point().distance(points[j % n].point()) < EPS {
            return Err(if j == n {
                "Remove the repeated first corner. The panel closes automatically.".into()
            } else {
                format!(
                    "Points {j} and {} coincide. Move one point or remove it.",
                    j + 1
                )
            });
        }
    }
    for (i, &corner) in points.iter().enumerate() {
        let j = i + 1;
        let prev = points[(i + n - 1) % n];
        let next = points[j % n];
        let r = corner.r;
        if r > 0. && (prev.curve.is_some() || corner.curve.is_some()) {
            return Err(format!(
                "Clear the radius at corner {j} before curving either edge. A radius needs two straight edges."
            ));
        }
        let incoming = tangent(prev, corner, false);
        let outgoing = tangent(corner, next, true);
        let sweep = incoming.cross(outgoing).z.atan2(incoming.dot(outgoing));
        if PI - sweep.abs() < 1e-8 {
            return Err(format!(
                "The panel doubles back at corner {j}. Move the point or turn its handle."
            ));
        }
        if r == 0. {
            continue;
        }
        if sweep.abs() < 1e-8 {
            return Err(format!(
                "Corner {j} is straight. Clear its radius or move the point."
            ));
        }
        // Equal tangent setbacks on both incoming and outgoing straight legs.
        let t = r * (sweep.abs() / 2.).tan();
        let start = corner.point() - incoming * t;
        let end = corner.point() + outgoing * t;
        let center = start + incoming.perp() * (r * sweep.signum());
        trim[i] = t;
        arc[i] = Some(Segment::arc(i, start, end, center, r, sweep));
    }
    let mut path = Vec::with_capacity(n * 2);
    for (i, &corner) in points.iter().enumerate() {
        let j = (i + 1) % n;
        if let Some(s) = arc[i] {
            path.push(s)
        }
        let length = corner.point().distance(points[j].point());
        if trim[i] + trim[j] > length + EPS {
            return Err(format!(
                "The radii at corners {} and {} need {:.1} mm on a {:.1} mm edge. Reduce either radius.",
                i + 1,
                j + 1,
                trim[i] + trim[j],
                length
            ));
        }
        let a = arc[i].map_or(corner.point(), |s| s.b);
        let b = arc[j].map_or(points[j].point(), |s| s.a);
        if let Some((c1, c2)) = controls(corner, points[j]) {
            path.push(Segment::curve(i, a, b, c1, c2));
        } else if a.distance(b) > EPS {
            path.push(Segment::line(i, a, b))
        }
    }
    let mut profile = Vec::new();
    let mut signed = 0.;
    let mut perimeter = 0.;
    for seg in &mut path {
        seg.sample(&mut profile)?;
        signed += seg.signed_area(points[0].point());
        perimeter += seg.length;
    }
    if profile.len() > 1 && profile[0].distance(*profile.last().unwrap()) < EPS {
        profile.pop();
    }
    if area(&profile) < 0. {
        profile.reverse()
    }
    if !simple(&profile) || signed.abs() < 1. {
        return Err("Draw one closed panel of at least 1 mm². Check for crossing edges, overlapping curves or touching corners.".into());
    }
    Ok(Panel {
        path,
        profile,
        area: signed.abs(),
        perimeter,
    })
}
