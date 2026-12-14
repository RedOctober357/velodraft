//! Distances to flat rockers and shock envelopes. Extrude a convex polygon
//! padded by a disk across a fixed axial interval.
//! We treat the plate as unbroken even over the nominal holes.
use super::*;
#[path = "shock_sweep.rs"]
pub(super) mod shock_sweep;
#[path = "axle_sweep.rs"]
mod axle_sweep;

#[derive(Clone, Copy)]
struct Solid<const N: usize = 3> {
    centers: [V; N],
    radius: f64,
    lo: f64,
    hi: f64,
}

fn extend(c: V, to: V, r: f64) -> V {
    let d = to - c;
    if d.dot(d) <= r * r {
        to
    } else {
        c + d.norm() * r
    }
}

impl<const N: usize> Solid<N> {
    // Closest point on the core polygon (or segment if collinear).
    fn core(&self, q: V) -> V {
        let a = self.centers[0];
        let b = self.centers[1];
        let c = self.centers[2];
        let orient = cross(b - a, c - a);
        let edges = self.edges();
        if orient.abs() > 1e-9
            && edges
                .iter()
                .all(|&(u, v)| cross(v - u, q - u) * orient >= 0.)
        {
            return q;
        }
        let mut hit = q.closest(a, b);
        for &(u, v) in &edges[1..] {
            let other = q.closest(u, v);
            if (other - q).dot(other - q) < (hit - q).dot(hit - q) {
                hit = other
            }
        }
        hit
    }
    fn closest(&self, q: V) -> V {
        let p = q.side();
        extend(self.core(p), p, self.radius) + Z * q.z.clamp(self.lo, self.hi)
    }
    fn edges(&self) -> [(V, V); N] {
        std::array::from_fn(|i| (self.centers[i], self.centers[(i + 1) % N]))
    }
    fn flat(&self, a: V, b: V) -> Distance {
        // Axially mounted hardware has a point core in the side plane.
        let origin = self.centers[0];
        if self.centers[1..].iter().all(|p| *p == origin) {
            return skin(origin, origin.closest(a, b), 0., 0.);
        }
        let mut best = skin(self.core(a), a, 0., 0.);
        pick(&mut best, skin(self.core(b), b, 0., 0.));
        if best.0 > 1e-9 {
            for (from, to) in self.edges() {
                pick(&mut best, segment(from, to, a, b, 0., 0.))
            }
        }
        best
    }
    fn capsule(&self, bar: &Bar) -> Distance {
        let a = bar.start;
        let b = bar.end;
        let d = b - a;
        let q = if d.z.abs() < 1e-10 {
            self.flat(a.side(), b.side()).2 + Z * a.z
        } else {
            // Distance squared to a closed convex body has derivative
            // 2 * (q - projection(q)) . direction. Find its minimum.
            let gradient = |q: V| (q - self.closest(q)).dot(d);
            if gradient(a) >= 0. {
                a
            } else if gradient(b) <= 0. {
                b
            } else {
                let (mut low, mut high) = (0., 1.);
                for _ in 0..32 {
                    let mid = (low + high) * 0.5;
                    if gradient(a + d * mid) < 0. {
                        low = mid
                    } else {
                        high = mid
                    }
                }
                a + d * ((low + high) * 0.5)
            }
        };
        // A centerline entering the solid is reported as at least one
        // capsule radius of overlap. It is not a penetration depth solver.
        let near = self.closest(q);
        if near.distance(q) < 1e-10 {
            (-bar.radius, q, q + Z * bar.radius.copysign(q.z))
        } else {
            skin(near, q, 0., bar.radius)
        }
    }
    /// Obtain the exact interval of radii in the projected outline. Every
    /// intermediate radius has a point on the chord joining these extremes.
    fn radial(&self, origin: V) -> Radial {
        let base = origin.side();
        let near = extend(self.core(base), base, self.radius) - base;
        let far = self
            .centers
            .into_iter()
            .map(|p| p - base)
            .max_by(|a, b| a.dot(*a).total_cmp(&b.dot(*b)))
            .unwrap();
        let high = far.len() + self.radius;
        let axis = if far.len() < 1e-9 {
            xy(1., 0.)
        } else {
            far.norm()
        };
        Radial {
            base,
            near,
            far: axis * high,
            low: near.len(),
            high,
        }
    }
    fn hoop(&self, center: V, r: f64, width: f64) -> Distance {
        let casing = width / 2.;
        let target = (r - casing).max(0.);
        let range = self.radial(center);
        let q = range.at(target);
        let ball = center + direction(q - range.base) * target;
        skin(q + Z * center.z.clamp(self.lo, self.hi), ball, 0., casing)
    }
    fn ring(&self, range: &Radial, r1: f64, r2: f64, z1: f64, z2: f64) -> Distance {
        let (lo, hi) = (r1.min(r2), r1.max(r2));
        let (left, right) = (z1.min(z2), z1.max(z2));
        let (mut r, mut s) = interval(range.low, range.high, lo, hi);
        let (mut z, mut w) = interval(self.lo, self.hi, left, right);
        let intersect = r == s && z == w;
        if intersect {
            if interval_depth(range.low, range.high, lo, hi)
                < interval_depth(self.lo, self.hi, left, right)
            {
                (r, s) = penetration(range.low, range.high, lo, hi)
            } else {
                (z, w) = penetration(self.lo, self.hi, left, right)
            }
        }
        let a = range.at(r);
        let b = range.base + direction(a - range.base) * s;
        let x = a + Z * z;
        let y = b + Z * w;
        (
            if intersect {
                -x.distance(y)
            } else {
                x.distance(y)
            },
            x,
            y,
        )
    }
    fn separation<const M: usize>(&self, other: &Solid<M>) -> Distance {
        let (mut z, mut w) = interval(self.lo, self.hi, other.lo, other.hi);
        let mut best = (f64::INFINITY, O, O);
        for (a, b) in other.edges() {
            pick(&mut best, self.flat(a, b))
        }
        if best.0 > 1e-8 {
            for p in self.centers {
                pick(&mut best, skin(p, other.core(p), 0., 0.))
            }
        }
        let (d, p, q) = best;
        let u = (q - p).norm();
        let (mut x, mut y) = (p + u * self.radius, q - u * other.radius);
        // If the cores cross, axial separation is the useful review
        // dimension. For disjoint cores use the shortest separating move.
        if d <= self.radius + other.radius {
            if d < 1e-9
                || z != w
                || self.radius + other.radius - d
                    >= interval_depth(self.lo, self.hi, other.lo, other.hi)
            {
                x = extend(p, q, self.radius);
                y = x;
            }
        }
        if d > 1e-9 && (d - self.radius - other.radius).abs() < 1e-10 && z == w {
            return (0., x + Z * z, y + Z * w);
        }
        if z == w && x == y {
            (z, w) = penetration(self.lo, self.hi, other.lo, other.hi);
            return (-(z - w).abs(), x + Z * z, y + Z * w);
        }
        if d < self.radius + other.radius && z == w {
            return (d - self.radius - other.radius, x + Z * z, y + Z * w);
        }
        skin(x + Z * z, y + Z * w, 0., 0.)
    }
}

fn interval(a: f64, b: f64, c: f64, d: f64) -> (f64, f64) {
    let x = c.clamp(a, b);
    (x, x.clamp(c, d))
}
fn penetration(a: f64, b: f64, c: f64, d: f64) -> (f64, f64) {
    if b - c < d - a { (b, c) } else { (a, d) }
}
fn interval_depth(a: f64, b: f64, c: f64, d: f64) -> f64 {
    (b - c).min(d - a)
}
fn direction(v: V) -> V {
    if v.len() < 1e-10 {
        xy(1., 0.)
    } else {
        v.norm()
    }
}
struct Radial {
    base: V,
    near: V,
    far: V,
    low: f64,
    high: f64,
}
impl Radial {
    fn at(&self, r: f64) -> V {
        if r <= self.low {
            return self.near + self.base;
        }
        if r >= self.high {
            return self.far + self.base;
        }
        let v = self.far - self.near;
        let den = v.dot(v);
        let m = self.near.dot(v);
        let span = r * r - self.low * self.low;
        let k = span / ((m * m + den * span).sqrt() + m).max(1e-12);
        self.base + self.near + v * k.clamp(0., 1.)
    }
}

fn bodies<'a>(
    a: &'a Assembly,
    spec: &'a plates::Setup,
    p: &'a Pose,
    sign: f64,
) -> impl Iterator<Item = (&'static str, Solid)> + 'a {
    plates::sets(a.layout).iter().map(move |&ids| {
        let (tag, gap) = if ids[0] == G {
            ("GHF", spec.second_gap)
        } else if ids[2] == J {
            ("DCJ", spec.gap)
        } else {
            ("DCF", spec.gap)
        };
        let z = sign * (gap + a.hardware.rocker) / 2.;
        let body = Solid {
            centers: ids.map(|i| p[i].side()),
            radius: plates::radius(a, &ids, spec),
            lo: z - a.hardware.rocker / 2.,
            hi: z + a.hardware.rocker / 2.,
        };
        (tag, body)
    })
}

/// Radial projection of the filled plate at the actual crank witness.
/// Coordinates are distances from the BB and positive offsets on this side.
pub(super) fn bands(a: &Assembly, p: &Pose, hub:f64, drive:bool) -> Vec<serde_json::Value> {
    let Some(spec) = plates::active(a) else {
        return axle_sweep::bands(a,p,hub,drive);
    };
    bodies(a, spec, p, 1.)
        .map(|(tag, body)| {
            let r = body.radial(O);
            serde_json::json!({"key":tag, "r0":r.low, "r1":r.high, "z0":body.lo,"z1":body.hi})
        })
        .chain(axle_sweep::bands(a,p,hub,drive))
        .collect()
}

pub(super) fn sweep(cfg: &Fixture, scan: &mut Scan, a: &Assembly, bars: &[Bar], damper: &[Bar]) {
    let spec = plates::active(a);
    axle_sweep::sweep(cfg,scan,a,spec,bars,damper);
    let Some(spec) = spec else {return;};
    let p = scan.pos.p;
    for (hand, sign) in [("Drive", 1.), ("Non-drive", -1.)] {
        let mut prior = None;
        for (tag, body) in bodies(a, spec, &p, sign) {
            if let Some(first) = prior.as_ref() {
                scan.add(
                    "Plate / plate",
                    hand,
                    || "DCJ and GHF · solid outlines".into(),
                    body.separation(first),
                )
            }
            scan.add(
                "Tire / plates",
                hand,
                || format!("{tag} · full face"),
                body.hoop(p[R], cfg.bike.rear_radius, cfg.rear_tire),
            );
            for item in cfg.frame.iter().chain(cfg.post.iter()) {
                scan.add(
                    "Plate / frame",
                    hand,
                    || format!("{tag} · {}", item.part),
                    body.capsule(item),
                )
            }
            for item in damper {
                scan.add(
                    "Plate / shock",
                    hand,
                    || format!("{tag} · {}", item.part),
                    body.capsule(item),
                )
            }
            for item in bars
                .iter()
                .filter(|b| b.class != "plate" && (b.side == hand || b.side == "Both"))
            {
                scan.add(
                    "Plate / arm",
                    hand,
                    || format!("{tag} · {} {}", item.code, item.part),
                    body.capsule(item),
                )
            }
            let band = body.radial(O);
            if sign > 0. {
                for (i, (r, z)) in cfg.rings.iter().enumerate() {
                    let w = cfg.ring_thick.max(0.) / 2.;
                    scan.add(
                        "Ring / plates",
                        hand,
                        || format!("{tag} · ring {}", i + 1),
                        body.ring(&band, (r - 14.).max(0.), *r, z - w, z + w),
                    )
                }
            }
            if let Some(arms) = &cfg.arms {
                let outline = if sign > 0. { &arms.right } else { &arms.left };
                for w in outline.windows(2) {
                    let lo = w[0][1].min(w[1][1]);
                    let hi = w[0][1].max(w[1][1]) + cfg.crank_thick.max(0.);
                    scan.add(
                        "Crank / plates",
                        hand,
                        || format!("{tag} · {} arm envelope", arms.source),
                        body.ring(&band, w[0][0], w[1][0], sign * lo, sign * hi),
                    )
                }
            }
            prior = Some(body);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn plate() -> Solid {
        Solid {
            centers: [O, xy(120., 0.), xy(0., 100.)],
            radius: 10.,
            lo: 30.,
            hi: 38.,
        }
    }
    fn close(a: f64, b: f64) {
        assert!((a - b).abs() < 1e-6, "{a} != {b}")
    }
    fn distance(r: Distance, expected: f64) {
        close(r.0, expected);
        close(r.1.distance(r.2), expected.abs())
    }
    fn tube(a: V, b: V, r: f64) -> Bar {
        Bar::make("AB", "arm", "Drive", a, b, r, "tube")
    }
    #[test]
    fn center_skims_face_and_inside_crossings_are_detected() {
        let s = plate();
        // Neither endpoint nor any triangle edge is near the short tube.
        let (a, b) = (xy(30., 30.), xy(45., 32.));
        distance(s.capsule(&tube(a, b, 26.)), 4.);
        distance(s.capsule(&tube(a + Z * 6., b + Z * 6., 26.)), -2.);
        distance(s.capsule(&tube(a + Z * 50., b + Z * 52., 6.)), 6.);
        distance(s.capsule(&tube(a, b + Z * 60., 7.)), -7.);
        distance(
            s.capsule(&tube(
                xy(-13., -10.) + Z * 26.,
                xy(-13., 110.) + Z * 26.,
                2.,
            )),
            3.,
        );
        distance(
            s.capsule(&tube(
                xy(-19., -20.) + Z * 33.,
                xy(-19., 140.) + Z * 33.,
                5.,
            )),
            4.,
        );
        distance(s.hoop(O, 79., 58.), 1.);
        distance(s.hoop(O, 81., 62.), -1.);
        distance(s.hoop(O, 180., 20.), 40.);
        let span = s.radial(O);
        distance(s.ring(&span, 120., 132., 42., 56.), 4.);
        distance(s.ring(&span, 111., 115., 36., 41.), -2.);
        distance(s.ring(&span, 133., 150., 42., 56.), 5.);
    }
    #[test]
    fn crossing_plates_rounded_corners_and_axial_clearances() {
        let s = plate();
        let mut b = Solid {
            centers: s.centers.map(|p| p + xy(15., 12.)),
            lo: 45.,
            hi: 52.,
            ..s
        };
        distance(s.separation(&b), 7.);
        distance(b.separation(&s), 7.);
        b.lo = 37.;
        distance(s.separation(&b), -1.);
        b.centers = s.centers.map(|p| p + xy(143., 0.));
        distance(s.separation(&b), 3.);
        b.lo = 42.;
        distance(s.separation(&b), 5.);
        distance(b.separation(&s), 5.);
    }
    #[test]
    fn oblique_and_degenerate_outlines_match_dense_independent_samples() {
        let s = plate();
        for n in 0..=35 {
            let t = n as f64;
            let mut body = s;
            if n % 2 == 0 {
                body.centers.reverse()
            }
            if n % 7 == 0 {
                body.centers = [xy(20., 50.), xy(72., 50.), xy(119., 50.)]
            }
            let a = crate::math::unit(41. * t) * 105. + Z * (-21. + t);
            let b = crate::math::unit(77. * t + 26.) * 153. + Z * (15. + t * 1.35);
            let exact = body.capsule(&tube(a, b, 6.));
            let sampled = (0..=4096)
                .map(|i| {
                    let p = a.lerp(b, i as f64 / 4096.);
                    p.distance(body.closest(p)) - 6.
                })
                .fold(f64::INFINITY, f64::min);
            assert!(exact.0 <= sampled + 1e-6 && sampled - exact.0 <= a.distance(b) / 8192. + 1e-5);
            let center = a.side();
            let (value, p, q) = body.hoop(center, 103., 28.);
            let brute = (0..3600)
                .map(|i| {
                    let m = center + crate::math::unit(i as f64 / 10.) * 89.;
                    m.distance(body.closest(m)) - 14.
                })
                .fold(f64::INFINITY, f64::min);
            close(body.closest(p).distance(p), 0.);
            assert!(
                value <= brute + 1e-6 && (value - brute).abs() < 0.001,
                "{n} {value} {brute}"
            );
            close(q.distance(p), value.abs());
            let band = body.radial(center);
            for i in 0..=50 {
                let r = band.low + (band.high - band.low) * i as f64 / 50.;
                let v = band.at(r);
                close(v.distance(center), r);
                close(body.closest(v + Z * 32.).side().distance(v), 0.);
            }
        }
    }
}
