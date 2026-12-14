//! Compare the two tube walls at a plug or socket dropout. The covered
//! length is the engaged part plus 25 mm of straight tube after it. A
//! separating plane certifies a lower bound. An actual point in both walls
//! holds the cuts. When neither test succeeds we explicitly request review.
use super::{Design, Fit, Solved, V, Z, xy};
use serde::Serialize;
use std::f64::consts::TAU;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pair {
    pub id: String,
    pub span: f64,
    pub other_span: f64,
    pub gap_bound: Option<f64>,
    pub point: Option<V>,
    pub along: Option<f64>,
    pub other_along: Option<f64>,
}

#[derive(Clone, Copy)]
struct Ring {
    d: f64,
    radius: f64,
}

struct Zone {
    a: V,
    axis: V,
    rings: Vec<Ring>,
    // A positive value identifies an annulus guaranteed to be inside
    // every wall section. For non-round stock only use outer bounds.
    wall: f64,
}

impl Zone {
    fn from(d: &Design, s: &Solved, f: &Fit) -> Option<Self> {
        let m = &s.tubes[&f.spec.id];
        let span = f.available.min(f.engagement + 25.);
        if span < 1e-4 || !m.form_ok || f.tangent.len() < 0.999999 {
            return None;
        }
        let t = super::profile(d, &f.spec.id);
        let mut stations = vec![0.];
        stations.extend(
            m.stations
                .iter()
                .filter(|p| p.d > 0. && p.d < span)
                .map(|p| p.d),
        );
        stations.push(span);
        let sections = stations
            .iter()
            .map(|&v| m.section_at(v))
            .collect::<Vec<_>>();
        let formed = sections.iter().any(|c| c.formed());
        let round = !formed && sections.iter().all(|c| (c.h - c.w).abs() < 1e-8);
        let rings = stations
            .into_iter()
            .zip(sections)
            .map(|(d, c)| {
                // Linear interpolation of the norm or maximum gives an outer
                // bound even if the major and minor axes exchange places.
                let radius = 0.5 * if formed { c.h.hypot(c.w) } else { c.h.max(c.w) };
                Ring { d, radius }
            })
            .collect();
        let wall = if round {
            t.wa.min(t.wb).min(t.wall)
        } else {
            0.
        };
        Some(Self {
            a: f.cut,
            axis: f.tangent.norm(),
            rings,
            wall,
        })
    }

    fn span(&self) -> f64 {
        self.rings.last().unwrap().d
    }

    fn support(&self, n: V) -> V {
        let projection = self.axis.dot(n);
        let lateral = self.axis.cross(n.cross(self.axis));
        let length = lateral.len();
        let score = |r: &Ring| r.d * projection + r.radius * length;
        let r = self
            .rings
            .iter()
            .max_by(|a, b| score(a).total_cmp(&score(b)))
            .unwrap();
        self.a + self.axis * r.d + lateral * (r.radius / length.max(1e-12))
    }

    // Intersect a straight generator of another tube with each conical
    // span. Its axial position is linear. Within the clipped interval,
    // squared radius minus squared wall radius is quadratic.
    fn witness(&self, p: V, v: V) -> Option<V> {
        let h = (p - self.a).dot(self.axis);
        let k = v.dot(self.axis);
        let r = p - self.a - self.axis * h;
        let u = v - self.axis * k;
        for ends in self.rings.windows(2) {
            let (a, b) = (ends[0], ends[1]);
            if b.d - a.d < 1e-6 {
                continue;
            }
            let begin = a.d.max(1e-5);
            let end = b.d.min(self.span() - 1e-5);
            if begin >= end {
                continue;
            }
            let (lo, hi) = if k.abs() < 1e-12 {
                if h < begin || h > end {
                    continue;
                }
                (0., 1.)
            } else {
                let (x, y) = ((begin - h) / k, (end - h) / k);
                (x.min(y).max(0.), x.max(y).min(1.))
            };
            if lo > hi {
                continue;
            }
            let slope = (b.radius - a.radius) / (b.d - a.d);
            let radius = a.radius + (h - a.d) * slope;
            let rate = k * slope;
            let qa = u.dot(u) - rate * rate;
            let qb = r.dot(u) - radius * rate;
            let mid = if qa > 1e-14 {
                (-qb / qa).clamp(lo, hi)
            } else {
                lo
            };
            let depth = |t: f64| radius + rate * t - (r + u * t).len();
            let hits = |d: f64| d > 1e-5 && d < self.wall - 1e-5;
            let mut inside = mid;
            for t in [lo, hi, mid] {
                let d = depth(t);
                if hits(d) {
                    return Some(p + v * t);
                }
                if d > depth(inside) {
                    inside = t
                }
            }
            if depth(inside) <= 1e-5 {
                continue;
            }
            // A passage from the inner void to the exterior must cross
            // material. Locate one strictly interior point on that path.
            let mut outside = if depth(lo) < depth(hi) { lo } else { hi };
            if depth(outside) > 1e-5 {
                continue;
            }
            for _ in 0..36 {
                let t = (inside + outside) * 0.5;
                let d = depth(t);
                if hits(d) {
                    return Some(p + v * t);
                }
                if d > 1e-5 { inside = t } else { outside = t }
            }
        }
        None
    }

    fn inside_wall_of(&self, other: &Self) -> Option<V> {
        if self.wall <= 1e-4 || other.wall <= 1e-4 {
            return None;
        }
        let u = self
            .axis
            .cross(if self.axis.z.abs() < 0.9 {
                Z
            } else {
                xy(1., 0.)
            })
            .norm();
        let v = self.axis.cross(u);
        for i in 0..360 {
            let (s, c) = (TAU * i as f64 / 360.).sin_cos();
            let normal = u * c + v * s;
            for cut in [self.wall.min(0.002) * 0.5, self.wall * 0.5] {
                let at = |r: Ring| self.a + self.axis * r.d + normal * (r.radius - cut);
                for ends in self.rings.windows(2) {
                    let p = at(ends[0]);
                    let d = at(ends[1]) - p;
                    if ends[1].d - ends[0].d < 1e-6 {
                        continue;
                    }
                    let eps = 1e-5 / self.span();
                    if let Some(point) = other.witness(p + d * eps, d * (1. - 2. * eps)) {
                        return Some(point);
                    }
                }
            }
        }
        None
    }
}

// Every projection is a valid separating-plane test in its own right.
// Iterate the minimum-norm point of B - A for better directions only.
// No convergence assumption is needed to report positive clearance.
fn separation(a: &Zone, b: &Zone) -> Option<f64> {
    let mut w = b.a - a.a;
    let mut lower = 0_f64;
    for _ in 0..96 {
        let distance = w.len();
        if distance < 1e-8 {
            break;
        }
        let n = w / distance;
        let z = b.support(-n) - a.support(n);
        lower = lower.max(z.dot(n));
        if lower > 0. && distance - lower < 1e-5 {
            break;
        }
        let edge = z - w;
        if edge.len() < 1e-9 {
            break;
        }
        w = w + edge * ((-w.dot(edge) / edge.dot(edge)).clamp(0., 1.));
    }
    // Include cap normals and the common normal as cheap candidates
    // even when the iteration reached two almost-parallel end faces.
    for axis in [a.axis, b.axis, a.axis.cross(b.axis)] {
        if axis.len() < 1e-8 {
            continue;
        }
        for n in [axis.norm(), -axis.norm()] {
            lower = lower.max((b.support(-n) - a.support(n)).dot(n));
        }
    }
    (lower > 1e-6).then_some(lower - 1e-7)
}

fn compare(s: &Solved, d: &Design, x: &mut Fit, y: &mut Fit) {
    let (Some(a), Some(b)) = (Zone::from(d, s, x), Zone::from(d, s, y)) else {
        return;
    };
    let gap = separation(&a, &b);
    let point = if gap.is_some() {
        None
    } else {
        a.inside_wall_of(&b).or_else(|| b.inside_wall_of(&a))
    };
    let record = |f: &mut Fit, u: &Zone, v: &Zone, id: String| {
        let along = point.map(|p| (p - u.a).dot(u.axis));
        let other_along = point.map(|p| (p - v.a).dot(v.axis));
        let name = if id.starts_with("cs") {
            "chainstay"
        } else {
            "seatstay"
        };
        if let (Some(here), Some(there)) = (along, other_along) {
            f.holds.insert(0,format!("Tube walls overlap at {here:.2} mm from this cut and {there:.2} mm from the {name} cut. Move a landing."));
        } else if gap.is_none() {
            f.notes.push(format!("Check against the {name}. The two straight sections could not be separated in the model."));
        }
        f.pair = Some(Pair {
            id,
            span: u.span(),
            other_span: v.span(),
            gap_bound: gap,
            point,
            along,
            other_along,
        });
    };
    record(x, &a, &b, y.spec.id.clone());
    record(y, &b, &a, x.spec.id.clone());
}

pub(super) fn evaluate(d: &Design, s: &Solved, fits: &mut [Fit]) {
    for left in [true, false] {
        let mut pair = fits
            .iter_mut()
            .filter(|f| !f.spec.b() && f.spec.id.ends_with('L') == left);
        if let (Some(a), Some(b)) = (pair.next(), pair.next()) {
            compare(s, d, a, b)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::math::O;
    fn segment(a: V, axis: V, r0: f64, r1: f64) -> Zone {
        Zone {
            a,
            axis,
            rings: vec![Ring { d: 0., radius: r0 }, Ring { d: 30., radius: r1 }],
            wall: 0.8,
        }
    }
    fn check(z: &Zone, point: V) {
        let p = point - z.a;
        let d = p.dot(z.axis);
        assert!(d > 0. && d < 30.);
        let r = (p - z.axis * d).len();
        let outside = z.rings[0].radius + (z.rings[1].radius - z.rings[0].radius) * d / 30.;
        assert!(r < outside && r > outside - z.wall);
    }
    #[test]
    fn parallel_skew_and_tapered_walls() {
        for i in 0..180 {
            let p = i as f64 * TAU / 180.;
            let u = xy(p.cos(), p.sin());
            let a = segment(O, u, 9.5, 9.5);
            let nearly = segment(Z * 18.0001, u, 8.5, 8.5);
            let along = segment(u * 30.3, u, 8.5, 8.5);
            assert!((separation(&a, &nearly).unwrap() - 0.0001).abs() < 1e-6);
            assert!((separation(&a, &along).unwrap() - 0.3).abs() < 1e-6);
            let v = (u.perp() + Z * (p * 5.).cos()).norm();
            let cross = segment((u - v) * 15., v, 7.5, 9.);
            assert!(separation(&a, &cross).is_none());
            let hit = a
                .inside_wall_of(&cross)
                .or_else(|| cross.inside_wall_of(&a))
                .unwrap();
            check(&a, hit);
            check(&cross, hit);
        }
    }

    #[test]
    fn touching_edges_and_nested_tubes_have_no_proven_overlap() {
        let u = xy(1., 0.);
        let a = segment(O, u, 9.5, 9.5);
        for b in [
            segment(Z * 18., u, 8.5, 8.5),
            segment(O, u, 6., 6.),
            segment(u * 30., -u, 6., 6.),
            segment(u * 30., u, 9.5, 9.5),
        ] {
            assert!(a.inside_wall_of(&b).is_none());
            assert!(b.inside_wall_of(&a).is_none());
        }
    }
}
