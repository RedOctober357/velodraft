//! Physical panel bases and the elevation silhouette. The local contour
//! stays unchanged when the fork rotates or when left/right copies are made.
use super::{Bag, EPS, Kind, Side, area, edges, simple, simplify, span};
use crate::{
    math::{O, V, Z, forward, up, xy},
    model::{Design, Solved},
};
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum PoseSide {
    Left,
    Right,
    Center,
}

impl PoseSide {
    pub fn sign(self) -> f64 {
        match self {
            Self::Left => -1.,
            Self::Right => 1.,
            Self::Center => 0.,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize)]
pub struct Pose {
    pub origin: V,
    pub u: V,
    pub v: V,
    /// Outward unit normal. The left fork bag has a mirrored basis.
    pub n: V,
    pub side: PoseSide,
}

impl Default for Pose {
    fn default() -> Self {
        Self {
            origin: O,
            u: xy(1., 0.),
            v: xy(0., 1.),
            n: Z,
            side: PoseSide::Center,
        }
    }
}

impl Pose {
    pub fn world(self, p: V) -> V {
        self.origin + self.u * p.x + self.v * p.y + self.n * p.z
    }
    pub fn local(self, p: V) -> V {
        let q = p - self.origin;
        xy(q.dot(self.u), q.dot(self.v)) + Z * q.dot(self.n)
    }
}

fn ankle(d: &Design, s: &Solved, side: PoseSide) -> V {
    let g = &d.g;
    let half = if let Some(f) = &d.fork_build {
        g.front_hub / 2. + f.outset
    } else {
        (if g.fork_hub > 0. {
            g.fork_hub
        } else {
            g.front_hub
        }) / 2.
            + 8.
    };
    s.p["front"] + Z * (half * side.sign())
}

/// Centerline and outside radius of each modeled leg, in axle-to-crown
/// order. Generic legs follow the rendered lower, including its offset lug.
/// On built forks the actual formed blade and varying section are used.
pub fn fork_leg(d: &Design, s: &Solved, side: PoseSide) -> Vec<(V, f64)> {
    if side == PoseSide::Center {
        return vec![];
    }
    let g = &d.g;
    let base = ankle(d, s, side);
    if d.fork_build.is_some() {
        let key = if side == PoseSide::Left { "fbL" } else { "fb" };
        return s
            .tubes
            .get(key)
            .filter(|b| b.form_ok)
            .map(|b| {
                b.stations
                    .iter()
                    .map(|st| (st.p, st.cross().bound()))
                    .collect()
            })
            .unwrap_or_default();
    }
    let axis = up(g.head_angle);
    let lateral = Z * side.sign();
    let crown = s.p["crown"];
    let front = s.p["front"];
    if g.fork_type != "suspension" {
        let half = (base - front).dot(lateral);
        let upper = crown - axis * (g.crown_depth / 2.);
        return vec![
            (base, 8.),
            (front.lerp(crown, 0.22) + lateral * (half + 4.), 11.),
            (front.lerp(crown, 0.84) + lateral * half, 16.),
            (upper + lateral * (half * 0.45), 16.),
        ];
    }
    let model = g.fork_model.as_str();
    let dual = model == "fox40";
    let inverted = matches!(model, "foxpodium" | "wren");
    let gravel = model == "fox32tc";
    let fox = model.starts_with("fox");
    let u = g.stanchion.clamp(15., 65.) / 2.;
    let lug = match model {
        "fox40" => 34.,
        "foxpodium" | "wren" => 20.,
        "fox32tc" => g.rake * 0.78,
        "fox32sc" => 30.,
        _ => g.rake.signum() * (g.rake.abs() * 0.76).min(if fox { 34. } else { 29. }),
    };
    let radius = u + if inverted {
        5.5
    } else if gravel {
        3.8
    } else {
        4.9
    };
    let crown_height = if dual {
        25.
    } else if gravel {
        35.
    } else if fox {
        (34. + 1.47 * u).round()
    } else {
        47.
    };
    let extension = if g.fork_mode == "axial" {
        g.fork_length
    } else {
        (g.fork_length * g.fork_length - g.rake * g.rake)
            .max(0.)
            .sqrt()
    };
    let axial = (crown - front).dot(axis);
    let compressed = extension - g.travel;
    let seal = if inverted {
        axial - (compressed - 58.).max(52.).min(axial - 47.)
    } else {
        (compressed - crown_height - 10.)
            .min(axial - crown_height - 1.)
            .max(64.)
    };
    let shaft = |height: f64| base - forward(g.head_angle) * lug + axis * height;
    let (lower, upper) = if inverted { (u, radius) } else { (radius, u) };
    let mut leg = vec![(base, 14.), (shaft(4.), lower), (shaft(24.), lower)];
    if seal > 25. && seal + 1. < axial - crown_height {
        leg.extend([(shaft(seal), lower), (shaft(seal + 1.), upper)])
    }
    if axial - crown_height > 24. {
        leg.push((shaft(axial - crown_height), upper))
    }
    leg
}

/// Interpolate on the first matching branch of the blade. The station
/// datum is the axle plane, measured parallel to the steering axis.
pub fn fork_station(d: &Design, s: &Solved, side: PoseSide, at: f64) -> Option<(V, f64)> {
    let axis = up(d.g.head_angle);
    let front = s.p["front"];
    for w in fork_leg(d, s, side).windows(2) {
        let [(a, r), (b, t)] = [w[0], w[1]];
        let low = (a - front).dot(axis);
        let high = (b - front).dot(axis);
        if high > low + EPS && at >= low - EPS && at <= high + EPS {
            let f = ((at - low) / (high - low)).clamp(0., 1.);
            return Some((a.lerp(b, f), r + (t - r) * f));
        }
    }
    None
}

// The inboard plane must clear the entire section of leg occupied by the
// bag, including bent or tapered spans. Evaluate the support on each clipped
// linear station interval: its maximum is always at one of its endpoints.
fn skin(leg: &[(V, f64)], base: V, axis: V, normal: V, low: f64, high: f64) -> Option<f64> {
    let mut max = f64::NEG_INFINITY;
    for w in leg.windows(2) {
        let (a, r) = w[0];
        let (b, t) = w[1];
        let y0 = (a - base).dot(axis);
        let y1 = (b - base).dot(axis);
        if y0.min(y1) > high || y0.max(y1) < low {
            continue;
        }
        let span = |y: f64| ((y - y0) / (y1 - y0)).clamp(0., 1.);
        let ends = if (y1 - y0).abs() < EPS {
            [0., 1.]
        } else {
            [span(low), span(high)]
        };
        for h in ends {
            max = max.max((a.lerp(b, h) - base).dot(normal) + r + h * (t - r));
        }
    }
    max.is_finite().then_some(max)
}

// The dimension facing the bag is not necessarily the larger one on a
// formed blade. Project the section's central flat and its rounded portion
// on the actual bag normal. The round-section case follows immediately.
fn blade_support(s: &Solved, side: PoseSide, n: V, head: f64, leg: &mut [(V, f64)]) {
    let id = if side == PoseSide::Left { "fbL" } else { "fb" };
    let Some(member) = s.tubes.get(id) else {
        return;
    };
    let stations = &member.stations;
    if stations.len() < 2 {
        return;
    }
    for (i, (_, radius)) in leg.iter_mut().enumerate() {
        let station = &stations[i];
        let local =
            (stations[(i + 1).min(stations.len() - 1)].p - stations[i.saturating_sub(1)].p).norm();
        let Some(h) = crate::fork::stripe(id, local, head) else {
            continue;
        };
        let a = h.dot(n).abs();
        let b = local.cross(h).dot(n).abs();
        *radius = station.flat_h * a
            + station.flat_w * b
            + ((station.h / 2. - station.flat_h) * a).hypot((station.w / 2. - station.flat_w) * b)
    }
}

pub(super) fn poses(
    d: &Design,
    s: &Solved,
    b: &Bag,
    p: &[V],
    warnings: &mut Vec<String>,
) -> Vec<Pose> {
    let g = &d.g;
    let center = b.gap + b.width / 2.;
    match b.kind {
        Kind::Handlebar => {
            let (left, right) = span(p, xy(1., 0.));
            let room = if matches!(g.bar_style.as_str(), "flat" | "bmx") {
                g.bar_width / 2. - g.grip_width
            } else {
                g.bar_width * 0.35
            };
            if left < -room || right > room {
                warnings.push(
                    "Panel reaches the grip or drop area. Check controls and hand room.".into(),
                )
            }
            vec![Pose {
                origin: s.p["bar"] + xy(g.bar_clamp / 2. + center, 0.),
                u: -Z,
                v: xy(0., 1.),
                n: xy(1., 0.),
                side: PoseSide::Center,
            }]
        }
        Kind::Fork => {
            let sides: &[PoseSide] = match b.side.unwrap_or_default() {
                Side::Left => &[PoseSide::Left],
                Side::Right => &[PoseSide::Right],
                Side::Both => &[PoseSide::Right, PoseSide::Left],
            };
            let (low, high) = span(p, xy(0., 1.));
            let f = forward(g.head_angle);
            let v = up(g.head_angle);
            let (sin, cos) = b.angle.to_radians().sin_cos();
            let mut missed = false;
            let poses = sides
                .iter()
                .map(|&side| {
                    let z = Z * side.sign();
                    let n = z * cos + f * sin;
                    let u = f * cos - z * sin;
                    let base = ankle(d, s, side);
                    let mut leg = fork_leg(d, s, side);
                    if d.fork_build.is_some() {
                        blade_support(s, side, n, g.head_angle, &mut leg)
                    }
                    let offset = skin(&leg, base, v, n, low, high).unwrap_or_else(|| {
                        missed = true;
                        leg.first().map_or(0., |(_, r)| *r)
                    });
                    Pose {
                        origin: base + n * (offset + center),
                        u,
                        v,
                        n,
                        side,
                    }
                })
                .collect();
            if missed {
                warnings.push("No resolved fork leg crosses the panel. Move it over the blade and check its attachments.".into())
            }
            poses
        }
        _ => vec![Pose::default()],
    }
}

/// One half of the handlebar, center to tip. Riser transitions and the
/// drop profile are the same stations as the three-dimensional drawing.
pub fn bar_path(d: &Design, s: &Solved, side: PoseSide) -> Vec<(V, f64)> {
    if side == PoseSide::Center {
        return vec![];
    }
    let g = &d.g;
    let base = s.p["bar"];
    let z = Z * side.sign();
    let r = g.bar_clamp / 2.;
    let half = g.bar_width / 2.;
    if matches!(g.bar_style.as_str(), "flat" | "bmx") {
        let straight = g.bar_straight.max(20.).min(half * 0.6);
        let e = s.p["barEnd"] + z * half;
        let grip = s.p["hands"] + z * (half - g.grip_width / 2.);
        let start = base + z * (straight * 0.67);
        let corner = (base + z * straight).lerp(grip, 0.28);
        let joint = grip * 2. - e;
        vec![
            (base, r),
            (start, r),
            (start.lerp(corner, 0.2), r * 0.98),
            (start.lerp(corner, 0.62), r * 0.88),
            (corner, 12.6),
            (joint, 11.1),
            (e, 11.1),
        ]
    } else {
        let at =
            |x, y| base + z * half + crate::form::rotate(xy(x, y), Z, g.bar_angle.to_radians());
        vec![
            (base, r),
            (base + z * (half * 0.7), 12.),
            (at(13., 0.), 11.9),
            (at(g.bar_reach * 0.68, 0.), 12.3),
            (at(g.bar_reach, -g.bar_drop * 0.22), 13.),
            (at(g.bar_reach, -g.bar_drop * 0.56), 13.),
            (at(g.bar_reach * 0.66, -g.bar_drop * 0.88), 13.),
            (at(-20., -g.bar_drop), 13.),
        ]
    }
}
pub fn bar_station(d: &Design, s: &Solved, at: f64) -> Option<(V, f64)> {
    let side = if at < 0. {
        PoseSide::Left
    } else {
        PoseSide::Right
    };
    for w in bar_path(d, s, side).windows(2) {
        let (a, r) = w[0];
        let (b, t) = w[1];
        let (low, high) = (a.z.abs(), b.z.abs());
        if at.abs() >= low - EPS && at.abs() <= high + EPS && high > low + EPS {
            let k = ((at.abs() - low) / (high - low)).clamp(0., 1.);
            return Some((a.lerp(b, k), r + k * (t - r)));
        }
    }
    None
}

// For a rotated fork, projection adds a horizontal segment in the leg
// plane to each profile point. Ascending and descending edges lie on
// opposite faces. Concave overhangs can cover each other in elevation;
// in that case use the outer hull for drawing only. Fit checks always
// use the original undilated local profile and the true thickness.
fn hull(mut points: Vec<V>) -> Vec<V> {
    points.sort_by(|a, b| a.x.total_cmp(&b.x).then(a.y.total_cmp(&b.y)));
    let chain = |iter: &mut dyn Iterator<Item = V>| {
        let mut chain = Vec::<V>::new();
        for p in iter {
            while chain.len() >= 2 {
                let a = chain[chain.len() - 2];
                let b = chain[chain.len() - 1];
                if (b - a).cross(p - b).z > EPS {
                    break;
                }
                chain.pop();
            }
            chain.push(p);
        }
        chain.pop();
        chain
    };
    let mut all = chain(&mut points.iter().copied());
    all.extend(chain(&mut points.iter().rev().copied()));
    all
}

pub(super) fn silhouette(b: &Bag, p: &[V], pose: Pose) -> Vec<V> {
    if !matches!(b.kind, Kind::Handlebar | Kind::Fork) {
        return p.to_vec();
    }
    let shift = pose.n.side() * (b.width / 2.);
    if pose.u.side().len() < EPS {
        let (low, high) = span(p, xy(0., 1.));
        if let Some(rows) = &b.side_profile {
            let at = |level: f64, depth: f64| {
                (pose.origin
                    + pose.v * (low + level * (high - low))
                    + pose.n * ((depth - 0.5) * b.width))
                    .side()
            };
            let mut path = rows
                .iter()
                .map(|q| at(q.level, q.front))
                .chain(rows.iter().rev().map(|q| at(q.level, q.back)))
                .collect::<Vec<_>>();
            if area(&path) < 0. {
                path.reverse();
            }
            return path;
        }
        let a = (pose.origin + pose.v * low).side();
        let c = (pose.origin + pose.v * high).side();
        let mut result = vec![a - shift, a + shift, c + shift, c - shift];
        if area(&result) < 0. {
            result.reverse()
        }
        return result;
    }
    if shift.len() < EPS {
        return p.iter().map(|&q| pose.world(q).side()).collect();
    }
    let offset = shift * shift.dot(-pose.v.perp()).signum();
    let mut outline = Vec::new();
    for (a, c) in edges(p) {
        if (a.y - c.y).abs() < EPS {
            continue;
        }
        let d = offset * (c.y - a.y).signum();
        outline.push(pose.world(a).side() + d);
        outline.push(pose.world(c).side() + d);
    }
    let mut result = simplify(&outline);
    if result.len() > 1 && result[0].distance(*result.last().unwrap()) < EPS {
        result.pop();
    }
    if simple(&result) {
        result
    } else {
        hull(outline)
    }
}
