//! A reservoir is a conservative box in the shock coordinate system.
//! The air sleeve, compressed spring, head, shaft and collar use flat ends.
//! Only the ring and crank sweep uses a box around a round component.
use super::*;

pub(in crate::linkage::clearance) struct Part<'a> {
    bounds: Solid<4>,
    body: Option<&'a Bar>,
}
impl<'a> Part<'a> {
    fn drum(b: &'a Bar) -> Self {
        let (a, c) = (b.start, b.end);
        let v = direction(c - a).perp() * b.radius;
        let bounds = Solid {
            centers: [a - v, c - v, c + v, a + v],
            radius: 0.,
            lo: -b.radius,
            hi: b.radius,
        };
        Self {
            bounds,
            body: Some(b),
        }
    }
    fn box3(r: shocks::Box3) -> Self {
        Self {
            bounds: Solid {
                centers: r.corners,
                radius: 0.,
                lo: r.lo,
                hi: r.hi,
            },
            body: None,
        }
    }
    fn name(&self) -> &str {
        self.body.map_or("Reservoir box", |b| &b.part)
    }
    fn capsule(&self, object: &Bar) -> Distance {
        let Some(b) = self.body else {
            return self.bounds.capsule(object);
        };
        let u = direction(b.end - b.start);
        let projection = |q: V| {
            let t = q - b.start;
            let s = t.dot(u);
            let center = b.start + u * s.clamp(0., b.length);
            extend(center, center + t - u * s, b.radius)
        };
        let (a, c) = (object.start, object.end);
        let v = c - a;
        let grad = |p: V| (p - projection(p)).dot(v);
        let q = if grad(a) >= 0. {
            a
        } else if grad(c) <= 0. {
            c
        } else {
            let (mut low, mut high) = (0., 1.);
            for _ in 0..32 {
                let mid = (low + high) * 0.5;
                if grad(a + v * mid) < 0. {
                    low = mid
                } else {
                    high = mid
                }
            }
            a + v * ((low + high) * 0.5)
        };
        let near = projection(q);
        if near.distance(q) < 1e-10 {
            (-object.radius, q, q + Z * object.radius.copysign(q.z))
        } else {
            skin(near, q, 0., object.radius)
        }
    }
    fn plate(&self, s: &Solid) -> Distance {
        let Some(b) = self.body else {
            return s.separation(&self.bounds);
        };
        // Slice the cylinder parallel to its axis, at normal offset t.
        // The squared distance is the sum of two convex terms, in-plane
        // distance to the padded triangular core and gap in Z. A crossing
        // reports an axial overlap, not material removal or cutter depth.
        let sign = if s.lo >= 0. { 1. } else { -1. };
        let z = 0f64.clamp(s.lo, s.hi).abs();
        let normal = direction(b.end - b.start).perp();
        let (mut lo, mut hi) = (-b.radius, b.radius);
        let mut best = (f64::INFINITY, O, O);
        for _ in 0..34 {
            let t = (lo + hi) * 0.5;
            let delta = normal * t;
            let (d, p, q) = s.flat(b.start + delta, b.end + delta);
            let rise = (b.radius * b.radius - t * t).max(0.).sqrt();
            let from = extend(p, q, s.radius);
            let x = from + Z * (z * sign);
            let y = q + Z * (rise.min(z) * sign);
            if d <= s.radius + 1e-10 && rise >= z {
                pick(&mut best, (z - rise, x, q + Z * (rise * sign)));
                // Seek the widest slice still crossing the filled plate.
                if t == 0. {
                    break;
                }
                if t < 0. {
                    lo = t
                } else {
                    hi = t
                }
                continue;
            }
            pick(&mut best, (x.distance(y), x, y));
            let grad = (q - from).dot(normal) + (z - rise).max(0.) * t / rise.max(1e-10);
            if grad.abs() <= 1e-10 {
                break;
            }
            if grad < 0. { lo = t } else { hi = t }
        }
        best
    }
    fn wheel(&self, center: V, outer: f64, width: f64) -> Distance {
        // Wheel centerlines and shock axes lie in the XY plane. For each
        // projected point of a cylinder the actual solid contains Z = 0.
        self.bounds.hoop(center, outer, width)
    }
}

pub(in crate::linkage::clearance) fn parts<'a>(
    a: &Assembly,
    p: &Pose,
    bars: &'a [Bar],
) -> Vec<Part<'a>> {
    let Some(res) = shocks::reservoir(a, p) else {
        return vec![];
    };
    bars.iter()
        .filter(|b| b.length > 1e-8)
        .map(Part::drum)
        .chain([Part::box3(res)])
        .collect()
}
pub(in crate::linkage::clearance) fn front(
    cfg: &Fixture,
    scan: &mut Scan,
    parts: &[Part],
    center: V,
) {
    for item in parts {
        scan.add(
            if item.body.is_none() {
                "Front tire / reservoir"
            } else {
                "Front tire / shock"
            },
            "Center",
            || item.name().into(),
            item.wheel(center, cfg.bike.front_radius, cfg.front_tire),
        )
    }
}
pub(in crate::linkage::clearance) fn rear(
    cfg: &Fixture,
    scan: &mut Scan,
    a: &Assembly,
    bars: &[Bar],
    parts: &[Part],
) {
    let p = scan.pos.p;
    let plates = plates::active(a);
    for item in parts {
        let res = item.body.is_none();
        let name = item.name();
        for tube in cfg.frame.iter().chain(cfg.post.iter()) {
            scan.add(
                if res {
                    "Reservoir / frame"
                } else {
                    "Shock / frame"
                },
                "Center",
                || format!("{name} · {}", tube.part),
                item.capsule(tube),
            )
        }
        scan.add(
            if res {
                "Tire / reservoir"
            } else {
                "Tire / shock"
            },
            "Center",
            || name.into(),
            item.wheel(p[R], cfg.bike.rear_radius, cfg.rear_tire),
        );
        for bar in bars {
            if bar.class == "plate" && plates.is_some() {
                continue;
            }
            // Keep intentional adjacent shaft and eye contact out of the
            // stack check. The reservoir cannot use this exemption.
            if !res && (bar.code.contains('E') || bar.code.contains('F')) {
                continue;
            }
            scan.add(
                if res {
                    "Reservoir / links"
                } else {
                    "Shock / links"
                },
                bar.side,
                || format!("{name} · {}", bar.code),
                item.capsule(bar),
            );
        }
        // The simple capsule model is replaced, not supplemented, by
        // these measured shock sections. Include all known external parts.
        for piece in &cfg.hardware {
            let target = piece.member.is_some();
            if !res && target && matches!(piece.pivot,E|F) { continue }
            let solid = axle_sweep::cylinder(piece, &p);
            scan.add(
                match (target,res) {
                    (true,true) => "Arm target / reservoir",
                    (true,false) => "Arm target / shock",
                    (false,true) => "Plate hardware / reservoir",
                    (false,false) => "Plate hardware / shock",
                },
                if piece.part.side > 0 { "Drive" } else { "Non-drive" },
                || format!("{} · {name}", piece.label()),
                item.plate(&solid),
            );
        }
        let band = item.bounds.radial(O);
        for (i, (r, z)) in cfg.rings.iter().enumerate() {
            let w = cfg.ring_thick.max(0.) / 2.;
            scan.add(
                if res {
                    "Ring / reservoir"
                } else {
                    "Ring / shock"
                },
                "Drive",
                || format!("{name} · bounds · ring {}", i + 1),
                item.bounds.ring(&band, (r - 14.).max(0.), *r, z - w, z + w),
            )
        }
        for (hand, sign) in [("Drive", 1.), ("Non-drive", -1.)] {
            if let Some(s) = plates {
                for (tag, plate) in bodies(a, s, &p, sign) {
                    scan.add(
                        if res {
                            "Plate / reservoir"
                        } else {
                            "Plate / shock"
                        },
                        hand,
                        || format!("{tag} · {name}"),
                        item.plate(&plate),
                    )
                }
            }
            if let Some(arms) = &cfg.arms {
                let outline = if sign > 0. { &arms.right } else { &arms.left };
                for w in outline.windows(2) {
                    let lo = w[0][1].min(w[1][1]);
                    let hi = w[0][1].max(w[1][1]) + cfg.crank_thick.max(0.);
                    scan.add(
                        if res {
                            "Crank / reservoir"
                        } else {
                            "Crank / shock"
                        },
                        hand,
                        || format!("{name} · bounds · {}", arms.source),
                        item.bounds
                            .ring(&band, w[0][0], w[1][0], sign * lo, sign * hi),
                    )
                }
            }
        }
    }
}
pub(in crate::linkage::clearance) fn bands(a: &Assembly, p: &Pose) -> Vec<serde_json::Value> {
    let bars = hardware::shock(a, p);
    parts(a,p,&bars).iter().map(|item|{
        let v=item.bounds.radial(O);
        serde_json::json!({"key":item.name(),"r0":v.low,"r1":v.high,"z0":item.bounds.lo,"z1":item.bounds.hi})
    }).collect()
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
    fn tube(a: V, b: V, r: f64) -> Bar {
        Bar::make("CAN", "Can", "Center", a, b, r, "body")
    }
    fn distance(d: Distance, v: f64) {
        assert!((d.0 - v).abs() < 1e-6, "{} != {v}", d.0);
        assert!((d.1.distance(d.2) - v.abs()).abs() < 1e-6);
    }
    #[test]
    fn flat_caps_and_a_filled_plate() {
        let b = tube(xy(30., 20.), xy(90., 20.), 12.);
        let d = Part::drum(&b);
        distance(d.capsule(&tube(xy(102., 20.), xy(102., 28.), 5.)), 7.);
        distance(
            d.capsule(&tube(xy(50., 0.) + Z * 22., xy(50., 43.) + Z * 22., 4.)),
            6.,
        );
        distance(d.wheel(O, 110., 16.), 102. - 90f64.hypot(32.) - 8.);
        let s = plate();
        distance(d.plate(&s), 18.);
        let diagonal = tube(xy(10., -50.), xy(60., -50.), 12.);
        distance(Part::drum(&diagonal).plate(&s), 38.);
        let mut reverse = s;
        reverse.lo = -38.;
        reverse.hi = -30.;
        distance(Part::drum(&diagonal).plate(&reverse), 38.);
        let wide = tube(b.start, b.end, 34.);
        distance(Part::drum(&wide).plate(&s), -4.);
        distance(Part::drum(&wide).plate(&reverse), -4.);
    }
    #[test]
    fn boxes_signed_gaps_and_containment() {
        let s = plate();
        let mut b = Solid {
            centers: [xy(10., 10.), xy(40., 10.), xy(40., 40.), xy(10., 40.)],
            lo: -25.,
            hi: 28.,
            radius: 0.,
        };
        distance(s.separation(&b), 2.);
        b.hi = 35.;
        distance(b.separation(&s), -5.);
        b.centers.reverse();
        distance(b.separation(&s), -5.);
        let outside = Solid {
            centers: [xy(10., -30.), xy(35., -30.), xy(35., -10.), xy(10., -10.)],
            ..b
        };
        distance(s.separation(&outside), 0.);
        let parts = Solid {
            centers: outside.centers.map(|v| v + xy(0., -4.)),
            ..b
        };
        distance(s.separation(&parts), 4.);
        let out = Solid { hi: 27., ..parts };
        distance(out.separation(&s), 5.);
        let surround = Solid {
            centers: [
                xy(-300., -300.),
                xy(300., -300.),
                xy(300., 300.),
                xy(-300., 300.),
            ],
            ..b
        };
        distance(s.separation(&surround), -5.);
        distance(surround.separation(&s), -5.);
    }
    #[test]
    fn oblique_cylinder_against_both_plate_faces() {
        for i in 0..26 {
            let mut s = plate();
            let t = i as f64;
            if i % 2 == 1 {
                s.lo = -38.;
                s.hi = -30.
            }
            let u = crate::math::unit(t * 15.);
            let a = crate::math::unit(t * 36.) * 98.;
            let can = tube(a, a + u * 58., 14. + t * 0.5);
            let d = Part::drum(&can).plate(&s);
            // Independent surface sampling along and around the cylinder.
            let mut sample = f64::INFINITY;
            for k in 0..=96 {
                let p = a + u * (58. * k as f64 / 96.);
                for j in 0..=180 {
                    let angle = (j as f64).to_radians();
                    let q =
                        p + (u.perp() * angle.cos() + Z * angle.sin().copysign(s.lo)) * can.radius;
                    sample = sample.min(q.distance(s.closest(q)));
                }
            }
            assert!(
                d.0 <= sample + 1e-6 && sample - d.0 < 0.07,
                "{i} exact {} sampled {sample}",
                d.0
            );
            assert!(s.closest(d.1).distance(d.1) < 1e-6);
            assert!((d.2.distance(d.2.closest(can.start, can.end)) - can.radius).abs() < 1e-6);
        }
    }
}
