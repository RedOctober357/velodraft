//! Compare two closed footprints on the *same* cylindrical landing.
//! Coordinates are outboard distance and unrolled arc length, in mm.
//! The two stays may have different pad start angles and wrap seams.
use super::Report;
use crate::{math::*, model::*};
use serde::Serialize;
use std::f64::consts::PI;
#[derive(Debug, Clone, Serialize)]
pub struct Neighbor {
    pub id: String,
    pub gap: f64,
    pub overlap: bool,
    /// The other outline in this pad's angular reference (display only).
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub outline: Vec<[f64; 2]>,
}
pub fn other<'a>(d: &'a Design, r: &Report) -> Option<&'a str> {
    let id = match r.spec.id.as_str() {
        "cs" => "ss",
        "ss" => "cs",
        "csL" => "ssL",
        "ssL" => "csL",
        _ => return None,
    };
    d.hoods
        .iter()
        .find(|h| {
            h.id == id
                && (h.od - r.spec.od).abs() < 1e-5
                && (h.x - r.spec.x).abs() < 1e-5
                && (h.y - r.spec.y).abs() < 1e-5
        })
        .map(|h| h.id.as_str())
}
fn unroll(report: &Report, k: f64) -> Option<Vec<V>> {
    let mut line = Vec::with_capacity(report.count + 1);
    let mut last = report.spec.clock;
    for (n, &[i, z, t]) in report.contacts.iter().enumerate() {
        if n != i as usize {
            return None;
        }
        let theta = last + (t - last + 180.).rem_euclid(360.) - 180.;
        line.push(xy(z, theta * k));
        last = theta;
    }
    if line.len() < 3 || (line[0].y - line.last()?.y).abs() > 180. * k {
        return None;
    }
    line.push(line[0]);
    Some(line)
}
fn contains(pts: &[V], p: V) -> bool {
    let mut inside = false;
    for pair in pts.windows(2) {
        let (a, b) = (pair[0], pair[1]);
        if (a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x {
            inside = !inside
        }
    }
    inside
}
fn gap(a: V, b: V, c: V, d: V) -> f64 {
    let v = b - a;
    let w = d - c;
    let den = v.cross(w).z;
    if den.abs() > 1e-14 {
        let x = (c - a).cross(w).z / den;
        let y = (c - a).cross(v).z / den;
        if (0.0..=1.).contains(&x) && (0.0..=1.).contains(&y) {
            return 0.;
        }
    }
    a.distance(a.closest(c, d))
        .min(b.distance(b.closest(c, d)))
        .min(c.distance(c.closest(a, b)))
        .min(d.distance(d.closest(a, b)))
}
struct Block<'a> {
    line: &'a [V],
    lo: V,
    hi: V,
}
impl Block<'_> {
    fn lower_bound(&self, other: &Self) -> f64 {
        let x = (self.lo.x - other.hi.x).max(other.lo.x - self.hi.x).max(0.);
        let y = (self.lo.y - other.hi.y).max(other.lo.y - self.hi.y).max(0.);
        x * x + y * y
    }
}
fn blocks(line: &[V]) -> Vec<Block<'_>> {
    (0..line.len() - 1)
        .step_by(10)
        .map(|i| {
            let pts = &line[i..line.len().min(i + 11)];
            let (mut lo, mut hi) = (pts[0], pts[0]);
            for p in pts {
                lo.x = lo.x.min(p.x);
                lo.y = lo.y.min(p.y);
                hi.x = hi.x.max(p.x);
                hi.y = hi.y.max(p.y)
            }
            Block { line: pts, lo, hi }
        })
        .collect()
}
fn separate(a: &[V], b: &[V], mut best: f64) -> f64 {
    if contains(a, b[0]) || contains(b, a[0]) {
        return 0.;
    }
    let one = blocks(a);
    let two = blocks(b);
    for x in &one {
        for y in &two {
            if x.lower_bound(y) >= best * best {
                continue;
            }
            for p in x.line.windows(2) {
                for q in y.line.windows(2) {
                    best = best.min(gap(p[0], p[1], q[0], q[1]));
                    if best <= 1e-7 {
                        return 0.;
                    }
                }
            }
        }
    }
    best
}
pub fn compare(a: &Report, b: &Report, samples: usize) -> Option<Neighbor> {
    if a.count != samples || b.count != samples {
        return None;
    }
    let k = PI * a.spec.od / 360.;
    let first = unroll(a, k)?;
    let mut second = unroll(b, k)?;
    let period = 360. * k;
    let avg = |line: &[V]| line[..samples].iter().map(|q| q.y).sum::<f64>() / samples as f64;
    let delta = ((avg(&first) - avg(&second)) / period).round() * period;
    let mut best = f64::INFINITY;
    // Also test the copies adjacent to the unwrapping seam.
    for offset in [delta, -period, 2. * period] {
        for v in &mut second {
            v.y += offset
        }
        best = separate(&first, &second, best);
        if best < 1e-7 {
            break;
        }
    }
    let outline = b
        .contacts
        .iter()
        .map(|&[_, z, t]| {
            [
                z,
                a.spec.clock + (t - a.spec.clock + 180.).rem_euclid(360.) - 180.,
            ]
        })
        .collect();
    Some(Neighbor {
        id: b.spec.id.clone(),
        gap: best,
        overlap: best < 1e-7,
        outline,
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn check_edges_and_containment() {
        let square = |x: f64, y: f64, w: f64, h: f64| {
            [
                xy(x, y),
                xy(x + w, y),
                xy(x + w, y + h),
                xy(x, y + h),
                xy(x, y),
            ]
        };
        let a = square(0., 0., 5., 5.);
        for b in [
            square(5., 2., 3., 1.),
            square(3., -5., 1., 13.),
            square(1., 1., 1., 1.),
        ] {
            assert_eq!(separate(&a, &b, 1e6), 0.)
        }
        assert_eq!(separate(&a, &square(8., 9., 1., 1.), 1e6), 5.)
    }
}
