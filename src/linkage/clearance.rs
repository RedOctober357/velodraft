//! Swept envelopes for planning. No claim of contact-free manufacture.
//! Round links, a toroidal tire and stroke-dependent shock bodies. The
//! physical rods spin in XY with individual Z offsets for each side.
use super::{
    forces::Bike,
    hardware::Bar,
    motion::{Mechanism, State},
    *,
};
use crate::{
    math::{Z, up},
    model::Solved,
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Gap {
    pub check: String,
    pub detail: String,
    pub side: &'static str,
    pub value: f64,
    pub travel: f64,
    pub compression: f64,
    pub fork: f64,
    pub start: V,
    pub end: V,
    pub minimum: f64,
    pub status: &'static str,
}
#[path="plate_sweep.rs"]
mod plate_sweep;
#[path="tube_sweep.rs"]
mod tube_sweep;
use plate_sweep::shock_sweep;
type Distance = (f64, V, V);
fn pick(best: &mut Distance, d: Distance) {
    if best.0 > d.0 {
        *best = d
    }
}
fn skin(p: V, q: V, ra: f64, rb: f64) -> Distance {
    let delta = q - p;
    let u = delta.norm();
    (delta.len() - ra - rb, p + u * ra, q - u * rb)
}
pub(crate) fn segment(a: V, b: V, c: V, d: V, ra: f64, rb: f64) -> Distance {
    let u = b - a;
    let v = d - c;
    let w = a - c;
    let area = u.cross(v);
    let det = area.dot(area);
    let mut out = skin(a, a.closest(c, d), ra, rb);
    pick(&mut out, skin(b, b.closest(c, d), ra, rb));
    pick(&mut out, skin(c.closest(a, b), c, ra, rb));
    pick(&mut out, skin(d.closest(a, b), d, ra, rb));
    if det > 1e-12 {
        let x = v.cross(w).dot(area) / det;
        let y = u.cross(w).dot(area) / det;
        if (0.0..1.).contains(&x) && (0.0..1.).contains(&y) {
            pick(&mut out, skin(a + u * x, c + v * y, ra, rb))
        }
    }
    out
}
// Minimize distance to a hoop exactly up to the root tolerance.
// The squared-distance derivative changes monotonicity only at
// ρ³ = hoop_radius · |q_xy × u_xy|² / |u|². Split there and at
// the closest radial point to retain both possible tire crossings.
pub(crate) fn tire(a: V, b: V, r: f64, axle: V, radius: f64, width: f64) -> Distance {
    let q = a - axle;
    let u = b - a;
    let flat = u.side();
    let h = flat.dot(flat);
    let full = u.dot(u);
    let casing = width / 2.;
    let rim = (radius - casing).max(0.);
    let eval = |t: f64| {
        let p = a + u * t;
        let d = (p - axle).side();
        let axis = if d.len() > 1e-10 {
            d.norm()
        } else {
            xy(1., 0.)
        };
        skin(p, axle + axis * rim, r, casing)
    };
    let mut best = eval(0.);
    pick(&mut best, eval(1.));
    if h < 1e-12 {
        if full > 1e-12 {
            pick(&mut best, eval((-q.dot(u) / full).clamp(0., 1.)))
        }
        return best;
    }
    let middle = -q.dot(flat) / h;
    let cross_sq = cross(q, flat).powi(2);
    let rho = (rim * cross_sq / full).cbrt();
    let half = ((rho * rho - cross_sq / h) / h).max(0.).sqrt();
    let gradient = |t: f64| {
        let v = q + u * t;
        v.dot(u) - rim * v.dot(flat) / v.side().len().max(1e-12)
    };
    let nodes = [
        0.,
        (middle - half).clamp(0., 1.),
        middle.clamp(0., 1.),
        (middle + half).clamp(0., 1.),
        1.,
    ];
    for w in nodes.windows(2) {
        let (mut lo, mut hi) = (w[0], w[1]);
        if hi - lo < 1e-12 {
            continue;
        }
        pick(&mut best, eval(hi));
        if gradient(lo) > 0. || gradient(hi) < 0. {
            continue;
        }
        for _ in 0..45 {
            let mid = (lo + hi) * 0.5;
            if gradient(mid) > 0. {
                hi = mid
            } else {
                lo = mid
            }
        }
        pick(&mut best, eval((lo + hi) * 0.5));
    }
    best
}
// A rotating crank is bounded by its measured radial section. Annular
// ring sizes include the actual outer diameter if one was supplied.
fn annulus(bar: &Bar, low: f64, high: f64, inner: f64, outer: f64, side: f64) -> Distance {
    let eval = |t: f64| {
        let p = bar.start.lerp(bar.end, t);
        let radial = p.side().len();
        let u = if radial > 1e-10 {
            p.side() / radial
        } else {
            xy(1., 0.)
        };
        let q = u * radial.clamp(low, high) + Z * ((side * p.z).clamp(inner, outer) * side);
        skin(p, q, bar.radius, 0.)
    };
    let mut best = eval(0.);
    pick(&mut best, eval(1.));
    // Split the radial coordinate into monotone intervals and include
    // every corner of the bounding section before local minimization.
    let u = bar.end - bar.start;
    let start = bar.start;
    let h = u.side().dot(u.side());
    let mut cuts = vec![0., 1.];
    if h > 1e-10 {
        let mid = -start.side().dot(u.side()) / h;
        cuts.push(mid.clamp(0., 1.));
        let at = (start + u * mid).side().len();
        for edge in [low, high] {
            if edge > at {
                let offset = ((edge * edge - at * at) / h).sqrt();
                cuts.push((mid + offset).clamp(0., 1.));
                cuts.push((mid - offset).clamp(0., 1.))
            }
        }
    }
    if u.z.abs() > 1e-10 {
        for z in [inner, outer] {
            cuts.push(((side * z - start.z) / u.z).clamp(0., 1.))
        }
    }
    cuts.sort_by(|a, b| a.total_cmp(b));
    for w in cuts.windows(2) {
        let (mut lo, mut hi) = (w[0], w[1]);
        if hi - lo < 1e-11 {
            continue;
        }
        pick(&mut best, eval(lo));
        pick(&mut best, eval(hi));
        if best.0 <= -bar.radius + 1e-10 {
            break;
        }
        for _ in 0..18 {
            let a = (lo + lo + hi) / 3.;
            let b = (lo + hi + hi) / 3.;
            if eval(a).0 < eval(b).0 {
                hi = b
            } else {
                lo = a
            }
        }
        pick(&mut best, eval((lo + hi) * 0.5));
    }
    best
}
struct Fixture {
    hardware:Vec<plates::axle::Envelope>,
    trims:Vec<tube_sweep::Limits>,
    frame: Vec<Bar>,
    has_extras: bool,
    post: Vec<Bar>,
    arms: Option<crate::arms::Pair>,
    rings: Vec<(f64, f64)>,
    bike: Bike,
    rear_tire: f64,
    front_tire: f64,
    hub: f64,
    crank_thick: f64,
    ring_thick: f64,
}
// Share the same formed and tapered centerline bounds with extra member
// checks on a rigid frame and with all moving-link clearance studies.
pub(crate) fn fixed_frame(d: &Design, s: &Solved) -> Vec<Bar> {
    let g = &d.g;
    let mut frame = Vec::new();
    for (id, name) in [
        ("tt", "Top tube"),
        ("dt", "Down tube"),
        ("st", "Seat tube"),
        ("brace", "Brace"),
        ("ht", "Head tube"),
        ("bb", "BB shell"),
    ]
    .into_iter()
    .chain(d.extra_tubes.iter().map(|t| {
        (t.id.as_str(), d.tubes[&t.id].label.as_str())
    })) {
        if !crate::project::available(s, g, id) {
            continue;
        }
        let member = &s.tubes[id];
        let size = |a: &crate::model::Section| a.cross().bound();
        let st = &member.stations;
        let mut i = 0;
        while i + 1 < st.len() {
            let mut j = i + 1;
            // Long straight runs with constant section can share one exact axis.
            while j + 1 < st.len()
                && (size(&st[i]) - size(&st[j + 1])).abs() < 1e-7
                && (size(&st[i]) - size(&st[j])).abs() < 1e-7
                && st[j].p.closest(st[i].p, st[j + 1].p).distance(st[j].p) < 1e-8
            {
                j += 1
            }
            let radius = size(&st[i]).max(size(&st[j]));
            frame.push(Bar::make(
                id, name, "Center", st[i].p, st[j].p, radius, "front",
            ));
            i = j;
        }
    }
    frame
}
impl Fixture {
    fn new(d: &Design, s: &Solved, m:&Mechanism) -> Self {
        let g = &d.g;
        let frame = fixed_frame(d,s);
        let mut post = vec![];
        let post_top = s.p["post"];
        let drop = if g.post_type == "dropper" {
            (g.post_travel - g.post_shim).max(0.)
        } else {
            0.
        };
        let shift = up(s.m["seatAngle"]) * drop;
        post.push(Bar::make(
            "post",
            "Seatpost",
            "Center",
            s.p["stTop"],
            post_top - shift,
            g.post_dia / 2.,
            "post",
        ));
        let saddle = s.p["saddle"] - shift - xy(0., g.saddle_depth / 2.);
        let length = if g.saddle_length >= 80. {
            g.saddle_length
        } else {
            250.
        };
        post.push(Bar::make(
            "saddle",
            "Lowered saddle",
            "Center",
            saddle - xy(length * 0.44, 0.),
            saddle + xy(length * 0.56, 0.),
            g.saddle_depth.max(10.) / 2.,
            "post",
        ));
        let arms = if g.bb_present {
            crate::arms::pair(g, &mut Solved::default())
        } else {
            None
        };
        let mut rings = vec![];
        if g.bb_present {
            let tr = [
                (g.ring, g.ring_dia),
                (g.ring2, g.inner_ring_dia),
                (g.ring3, g.third_ring_dia),
            ];
            let count = tr.iter().filter(|(t, _)| *t >= 5.).count() as f64;
            let start = if g.chainline_mid {
                (count - 1.) / 2.
            } else {
                0.
            };
            for (teeth, diameter) in tr {
                if teeth < 5. {
                    continue;
                }
                let r = if diameter > 0. {
                    diameter / 2.
                } else {
                    crate::clearance::outside_radius(g, teeth)
                };
                rings.push((
                    r,
                    g.chain_line + (start - rings.len() as f64) * g.ring_spacing,
                ))
            }
        }
        Self {
            hardware:plates::axle::combined(m.spec,&m.base,g.hub_width),
            trims:tube_sweep::limits(m,g.hub_width),
            frame,
            has_extras: !d.extra_tubes.is_empty(),
            post,
            arms,
            rings,
            bike: Bike::from(d, s),
            rear_tire: g.rear_tire,
            front_tire: g.front_tire,
            hub: g.hub_width,
            crank_thick: g.crank_thick,
            ring_thick: g.ring_thick,
        }
    }
}
type Key = (&'static str, &'static str);
type Rows = BTreeMap<Key, Gap>;
struct Scan<'a> {
    rows: &'a mut Rows,
    pos: &'a State,
    fork: f64,
    minimum: f64,
}
impl Scan<'_> {
    fn add(
        &mut self,
        name: &'static str,
        side: &'static str,
        detail: impl FnOnce() -> String,
        test: Distance,
    ) {
        let key = (name, side);
        let (value, start, end) = test;
        if !value.is_finite() || self.rows.get(&key).is_some_and(|r| r.value <= value) {
            return;
        }
        let minimum = self.minimum;
        let status = if value < 0. {
            "Overlap"
        } else if value < minimum {
            "Review"
        } else {
            "Sampled"
        };
        self.rows.insert(
            key,
            Gap {
                check: name.into(),
                detail: detail(),
                side,
                value,
                start,
                end,
                minimum,
                status,
                travel: self.pos.travel,
                compression: self.pos.compression,
                fork: self.fork,
            },
        );
    }
}
fn rear(cfg: &Fixture, m: &Mechanism, p: &State, rows: &mut Rows) {
    let a = m.spec;
    let kit = &a.hardware;
    let r = p.p[R];
    let rr = cfg.bike.rear_radius;
    let mut scan = Scan {
        rows,
        pos: p,
        fork: 0.,
        minimum: kit.minimum,
    };
    let tire_gap = |bar: &Bar| tire(bar.start, bar.end, bar.radius, r, rr, cfg.rear_tire);
    let mut bars = hardware::bars(a, &p.p, cfg.hub);
    if !kit.members.is_empty() {
        // Enclose each true circular arc between rendered chord stations.
        for bar in &mut bars {
            if bar.length > bar.start.distance(bar.end)+1e-10 {
                bar.radius += members::MAX_SAG;
            }
        }
    }
    let mut damper = hardware::shock(a, &p.p);
    if kit.shock_fit.is_some() {
        shock_sweep::rear(cfg,&mut scan,a,&bars,&shock_sweep::parts(a,&p.p,&damper));
        damper.clear();
    }
    for tube in cfg.frame.iter().chain(cfg.post.iter()) {
        let what = match tube.code.as_str() {
            "st" => "Tire / seat tube",
            "post" => "Tire / seatpost",
            "saddle" => "Tire / lowered saddle",
            _ => "Tire / front triangle",
        };
        scan.add(what, "Center", || tube.part.clone(), tire_gap(tube));
        for part in &damper {
            let dist = segment(
                tube.start,
                tube.end,
                part.start,
                part.end,
                tube.radius,
                part.radius,
            );
            scan.add(
                if part.code == "RES" {
                    "Reservoir / frame"
                } else {
                    "Shock / frame"
                },
                part.side,
                || format!("{} · {}", part.part, tube.part),
                dist,
            );
        }
    }
    for part in &damper {
        scan.add(
            "Tire / shock",
            part.side,
            || part.part.clone(),
            tire_gap(part),
        );
    }
    tube_sweep::sweep(cfg,&mut scan,a,&bars);
    plate_sweep::sweep(cfg,&mut scan,a,&bars,&damper);
    for bar in &bars {
        // Matched rockers have a true solid-face sweep, including the
        // center of the triangle. Do not also check the old edge capsules.
        if bar.class=="plate"&&plates::active(a).is_some(){continue}
        let side = bar.side;
        let desc = || format!("{} · {}", bar.code, bar.part);
        let custom=kit.members.contains_key(&bar.code);
        if custom||cfg.has_extras {
            for tube in cfg.frame.iter().chain(cfg.post.iter()).filter(|tube|custom||crate::extra::valid_id(&tube.code)) {
                scan.add("Moving tube / frame", side, ||format!("{} · {}",bar.code,tube.part),
                    segment(bar.start,bar.end,tube.start,tube.end,bar.radius,tube.radius));
            }
        }
        scan.add(
            if bar.code == "BRG" {
                "Tire / bridge"
            } else {
                "Tire / links"
            },
            side,
            desc,
            tire_gap(bar),
        );
        // Adjacent connections at a shared eye are intentional. Their
        // internal mounting fit is handled by the hardware stack.
        for part in &damper {
            if part.code != "RES" && (bar.code.contains('F') || bar.code.contains('E')) {
                continue;
            }
            let dist = segment(
                bar.start,
                bar.end,
                part.start,
                part.end,
                bar.radius,
                part.radius,
            );
            scan.add(
                if part.code == "RES" {
                    "Reservoir / links"
                } else {
                    "Shock / links"
                },
                side,
                || format!("{} · {}", part.part, bar.code),
                dist,
            );
        }
        // The bounding capsule encloses the plate on all sides. At a
        // drive-side interface use the actual plate half-thickness.
        let thin = if bar.class == "plate" {
            Some(Bar {
                radius: kit.rocker / 2.,
                ..bar.clone()
            })
        } else {
            None
        };
        let check = thin.as_ref().unwrap_or(bar);
        if side != "Non-drive" {
            for (n, (r, z)) in cfg.rings.iter().enumerate() {
                let half = cfg.ring_thick.max(0.) / 2.;
                scan.add(
                    "Ring / links",
                    side,
                    || format!("{} · ring {}", bar.code, n + 1),
                    annulus(check, (r - 14.).max(0.), *r, z - half, z + half, 1.),
                )
            }
        }
        if let Some(arms) = &cfg.arms {
            for (sgn, values, hand) in [(1., &arms.right, "Drive"), (-1., &arms.left, "Non-drive")]
            {
                if side != "Both" && side != hand {
                    continue;
                }
                for w in values.windows(2) {
                    let inner = w[0][1].min(w[1][1]);
                    let outer = w[0][1].max(w[1][1]) + cfg.crank_thick.max(0.);
                    scan.add(
                        "Crank / links",
                        hand,
                        || format!("{} · {} arm envelope", bar.code, arms.source),
                        annulus(check, w[0][0], w[1][0], inner, outer, sgn),
                    )
                }
            }
        }
    }
    if kit.hose {
        let x = v(kit.hose_anchor) + Z * kit.hose_side;
        let base = if a.brake == Brake::Arm {
            M
        } else if a.layout.axle_arm() {
            A
        } else {
            C
        };
        let turn_by = angle(m.base[base] - m.base[R], p.p[base] - r);
        let y = r + turn(v(kit.hose_end), turn_by) + Z * kit.hose_side;
        scan.add(
            "Hose allowance",
            if kit.hose_side >= 0. {
                "Drive"
            } else {
                "Non-drive"
            },
            || {
                "Free length minus straight endpoint distance · excludes routing and bend radius"
                    .into()
            },
            (kit.hose_free - x.distance(y), x, y),
        );
    }
}
fn front(cfg: &Fixture, m: &Mechanism, p: &State, fork: f64, rows: &mut Rows) {
    let axle = cfg.bike.front + up(cfg.bike.head) * fork;
    let mut scan = Scan {
        rows,
        pos: p,
        fork,
        minimum: m.spec.hardware.minimum,
    };
    for tube in cfg
        .frame
        .iter()
        .filter(|t| t.code == "dt" || t.code == "ht" || crate::extra::valid_id(&t.code))
    {
        scan.add(
            "Front tire / frame",
            "Center",
            || tube.part.clone(),
            tire(
                tube.start,
                tube.end,
                tube.radius,
                axle,
                cfg.bike.front_radius,
                cfg.front_tire,
            ),
        );
    }
}
fn both(cfg: &Fixture, m: &Mechanism, p: &State, rows: &mut Rows) {
    let x = cfg.bike.front;
    let end = x + up(cfg.bike.head) * cfg.bike.fork_travel;
    let closest = p.p[R].closest(x, end);
    let mut scan = Scan {
        rows,
        pos: p,
        fork: closest.distance(x),
        minimum: m.spec.hardware.minimum,
    };
    scan.add(
        "Wheel separation",
        "Center",
        || "Outer tire diameters".into(),
        skin(p.p[R], closest, cfg.bike.rear_radius, cfg.bike.front_radius),
    );
    // Sweep each front position independently of rear sag.
    let objects = hardware::shock(m.spec, &p.p);
    let parts = shock_sweep::parts(m.spec,&p.p,&objects);
    for i in 0..=12 {
        let frac = i as f64 / 12.;
        scan.fork = cfg.bike.fork_travel * frac;
        if !parts.is_empty() {
            shock_sweep::front(cfg,&mut scan,&parts,x.lerp(end,frac));
            continue;
        }
        for obj in &objects {
            scan.add(
                "Front tire / shock",
                obj.side,
                || obj.part.clone(),
                tire(
                    obj.start,
                    obj.end,
                    obj.radius,
                    x.lerp(end, frac),
                    cfg.bike.front_radius,
                    cfg.front_tire,
                ),
            )
        }
    }
}
pub fn evaluate(d: &Design, s: &Solved, m: &Mechanism) -> Result<Vec<Gap>> {
    let cfg = Fixture::new(d, s, m);
    let mut rows = Rows::new();
    let low = m.at(0.)?;
    for i in 0..=60 {
        let fraction = i as f64 / 60.;
        let p = m.at(m.stroke * fraction)?;
        rear(&cfg, m, &p, &mut rows);
        both(&cfg, m, &p, &mut rows);
        front(&cfg, m, &low, cfg.bike.fork_travel * fraction, &mut rows);
    }
    // Refine the winning stroke neighborhood of each channel. Use unique
    // samples when several limiting channels share the same position.
    let mut radius = 1. / 60.;
    for _ in 0..5 {
        radius *= 0.5;
        let mut samples = vec![];
        for g in rows.values() {
            for side in [-radius, radius] {
                samples.push((g.compression + side * m.stroke).clamp(0., m.stroke))
            }
        }
        samples.sort_by(f64::total_cmp);
        samples.dedup_by(|a, b| (*a - *b).abs() < 1e-9);
        for x in samples {
            let p = m.at(x)?;
            rear(&cfg, m, &p, &mut rows);
            both(&cfg, m, &p, &mut rows)
        }
        if let Some(g) = rows.get(&("Front tire / frame", "Center")) {
            let x = g.fork;
            let travel = cfg.bike.fork_travel;
            for side in [-radius, radius] {
                front(
                    &cfg,
                    m,
                    &low,
                    (x + side * travel).clamp(0., travel),
                    &mut rows,
                )
            }
        }
    }
    let mut out: Vec<_> = rows.into_values().collect();
    out.sort_by(|a, b| a.value.total_cmp(&b.value));
    Ok(out)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn hoop_finds_both_intersections_and_the_crown() {
        for k in 0..90 {
            let t = k as f64;
            let a = V {
                x: -610. + t,
                y: 3.2 * t,
                z: 12. + t,
            };
            let b = V {
                x: 600.,
                y: -140. + t * 4.5,
                z: 45. - t,
            };
            let got = tire(a, b, 10., O, 370., 60.).0;
            let reference = (0..=30000)
                .map(|i| {
                    let q = a.lerp(b, i as f64 / 30000.);
                    (q.side().len() - 340.).hypot(q.z) - 40.
                })
                .fold(f64::INFINITY, f64::min);
            assert!(
                got - reference < 1e-6 && (reference - got) < 0.025,
                "{k} {got} {reference}"
            )
        }
        assert!((tire(xy(-450., 0.), xy(450., 0.), 10., O, 370., 60.).0 + 40.).abs() < 1e-8);
        assert!(
            (tire(
                xy(340., 0.) - Z * 70.,
                xy(340., 0.) + Z * 70.,
                8.,
                O,
                370.,
                60.
            )
            .0 + 38.)
                .abs()
                < 1e-8
        )
    }
    #[test]
    fn crossing_and_parallel_capsules() {
        let x = xy(23., 0.);
        let y = xy(0., 42.);
        assert!((segment(-x, x, -y + Z * 4., y + Z * 4., 2., 3.).0 + 1.).abs() < 1e-8);
        assert!((segment(-x, x, x + y, -x + y, 2., 3.).0 - 37.).abs() < 1e-8)
    }
}

// The interactive solution shares the component clearance values with the
// full sweep. Keep this out of the inner loop of the target search.
pub fn component_checks(d: &Design, s: &mut Solved) -> Result<()> {
    let Some(a) = &d.linkage else { return Ok(()) };
    let m = Mechanism::new(a, s.p["rear"])?;
    let gaps = evaluate(d, s, &m)?;
    let profile = if d.g.bb_present {
        crate::arms::pair(&d.g, s)
    } else {
        None
    };
    let mut arms = serde_json::Map::new();
    for g in &gaps {
        if g.value < g.minimum {
            s.flag(
                "warning",
                "linkage",
                if g.value < 0. { "suspension-overlap" } else { "suspension-sweep" },
                format!(
                    "{} · {} · {}. {:.2} mm, target {:.2} mm at {:.2} mm shock and {:.2} mm fork.",
                    g.check, g.side, g.detail, g.value, g.minimum, g.compression, g.fork
                ),
            );
        }
        let (key, drive) = match g.check.as_str() {
            "Crank / links" | "Crank / arm targets" | "Crank / plate hardware" | "Crank / plates" | "Crank / reservoir" | "Crank / shock" => {
                if g.side == "Drive" {
                    ("csArmGap", true)
                } else {
                    ("csLArmGap", false)
                }
            }
            "Ring / links" | "Ring / arm targets" | "Ring / plate hardware" | "Ring / plates" | "Ring / reservoir" | "Ring / shock" => ("ringGap", true),
            _ => continue,
        };
        if g.value >= s.m[key] {
            continue;
        }
        s.set(key, g.value);
        if key == "ringGap" {
            continue;
        }
        s.set("crankGap", s.m["crankGap"].min(g.value));
        if let Some(p) = &profile {
            let instant = m.at(g.compression)?;
            let bars = hardware::bars(a, &instant.p, d.g.hub_width);
            arms.insert(
                if drive { "cs" } else { "csL" }.into(),
                serde_json::json!({
                    "gap":g,"origin":p.source,"outline":if drive{&p.right}else{&p.left},"bars":bars,
                    "plates":plate_sweep::bands(a,&instant.p,d.g.hub_width,drive),"shock":shock_sweep::bands(a,&instant.p)
                }),
            );
        }
    }
    let kit = hardware::report(a, &m.base, d.g.hub_width);
    if kit["shockFit"]["listed"] == false {
        s.flag("warning", "linkage", "shock-size", "This eye-to-eye length, stroke and mount combination is absent from the RockShox fitment table. Verify the exact model.");
    }
    if let Some(keys) = kit["shockFit"]["unknown"].as_array().filter(|v|!v.is_empty()) {
        s.flag("warning","linkage","shock-measure",format!("Shock fit uses {} trial dimensions. Measure them and confirm the mounting hardware before relying on gaps.",keys.len()));
    }
    for hold in kit["holds"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|q| q.as_str())
    {
        s.flag("warning", "linkage", "suspension-hardware", hold);
    }
    if let Some(cache) = &mut s.motion {
        cache["arms"] = serde_json::Value::Object(arms);
    }
    Ok(())
}
