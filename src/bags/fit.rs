//! Fit envelopes for a rigid bag at sampled steering, suspension and post
//! positions. A panel is a real extrusion, never a solid copy of its side
//! elevation. Projected station skins, wheels and controls remain estimates.
use super::{
    EPS, Kind, Plan, Pose, PoseSide, bar_path, contains, edges, fork_leg, polygons, simplify, span,
    to_segment,
};
use crate::{
    form::rotate,
    linkage::clearance::segment,
    math::{O, V, Z, up, xy},
    model::{Design, Solved},
};

const INF: f64 = f64::INFINITY;
const X: V = V {
    x: 1.,
    y: 0.,
    z: 0.,
};
const Y: V = V {
    x: 0.,
    y: 1.,
    z: 0.,
};

#[derive(Clone, Copy)]
struct Box3 {
    min: V,
    max: V,
}

impl Box3 {
    fn segment(a: V, b: V) -> Self {
        Self {
            min: xy(a.x.min(b.x), a.y.min(b.y)) + Z * a.z.min(b.z),
            max: xy(a.x.max(b.x), a.y.max(b.y)) + Z * a.z.max(b.z),
        }
    }
    fn distance(self, other: Self) -> f64 {
        let a = self.min - other.max;
        let b = other.min - self.max;
        let gap = xy(a.x.max(b.x).max(0.), a.y.max(b.y).max(0.)) + Z * a.z.max(b.z).max(0.);
        gap.len()
    }
    fn transformed(self, pose: Pose) -> Self {
        let center = pose.world((self.min + self.max) * 0.5);
        let r = (self.max - self.min) * 0.5;
        let abs = |v: V| xy(v.x.abs(), v.y.abs()) + Z * v.z.abs();
        let delta = abs(pose.u) * r.x + abs(pose.v) * r.y + abs(pose.n) * r.z;
        Self {
            min: center - delta,
            max: center + delta,
        }
    }
}

#[derive(Clone, Copy)]
struct Solid<'a> {
    p: &'a [V],
    pose: Pose,
    half: f64,
    shell: Option<&'a super::side::Shell>,
    local: Box3,
    bounds: Box3,
}

impl<'a> Solid<'a> {
    fn new(p: &'a [V], half: f64) -> Self {
        let (x0, x1) = span(p, X);
        let (y0, y1) = span(p, Y);
        let local = Box3 {
            min: xy(x0, y0) - Z * half,
            max: xy(x1, y1) + Z * half,
        };
        Self {
            p,
            pose: Pose::default(),
            half,
            shell: None,
            local,
            bounds: local,
        }
    }
    fn bag(plan: &'a Plan) -> Self {
        let mut s = Self::new(&plan.profile, plan.spec.width / 2.);
        s.shell = plan.shell.as_ref();
        s
    }
    fn placed(self, pose: Pose) -> Self {
        Self {
            pose,
            bounds: self.local.transformed(pose),
            ..self
        }
    }
    fn moved(self, delta: V) -> Self {
        self.placed(Pose {
            origin: self.pose.origin + delta,
            ..self.pose
        })
    }
    fn offset(self) -> V {
        self.pose.n * self.half
    }

    /// Distance of a line segment to a closed extrusion. Split it at the
    /// two face planes. In the slab, distance reduces to a 2-D polygon
    /// query. Outside, a minimum lies on the nearer face at an endpoint
    /// projection inside that face or along one of its boundary edges.
    fn segment(self, a: V, b: V, mut limit: f64) -> f64 {
        if self.bounds.distance(Box3::segment(a, b)) >= limit {
            return limit;
        }
        let a = self.pose.local(a);
        let b = self.pose.local(b);
        if let Some(shell) = self.shell {
            return shell.distance(self.p, a, b, limit);
        }
        let h = self.half;
        if (a.z - b.z).abs() < EPS {
            let z = (a.z.abs() - h).max(0.);
            return limit.min(to_segment(self.p, a.side(), b.side()).hypot(z));
        }
        let (a, b) = if a.z < b.z { (a, b) } else { (b, a) };
        let at = |z: f64| a.lerp(b, ((z - a.z) / (b.z - a.z)).clamp(0., 1.));
        let lo = at(-h);
        let hi = at(h);
        if a.z <= h && b.z >= -h {
            limit = limit.min(to_segment(self.p, lo.side(), hi.side()));
            if limit <= EPS {
                return 0.;
            }
        }
        for (near, far, face) in [(lo, a, -h), (hi, b, h)] {
            if (far.z - face) * face.signum() <= 0. && h > 0. {
                continue;
            }
            let height = (near.z - face).abs();
            if height >= limit {
                continue;
            }
            if contains(self.p, near.side()) {
                limit = height;
                continue;
            }
            let q = near - Z * face;
            let r = far - Z * face;
            let bound = Box3::segment(q, r);
            for (c, d) in edges(self.p) {
                if bound.distance(Box3::segment(c, d)) >= limit {
                    continue;
                }
                limit = limit.min(segment(q, r, c, d, 0., 0.).0);
                if limit <= EPS {
                    return 0.;
                }
            }
        }
        limit
    }

    fn capsule(self, a: V, b: V, r: f64, limit: f64) -> f64 {
        if limit <= 0. || self.bounds.distance(Box3::segment(a, b)) >= limit + r {
            return limit;
        }
        (self.segment(a, b, limit + r) - r).max(0.).min(limit)
    }
    fn path(self, path: &[(V, f64)], mut limit: f64) -> f64 {
        for w in path.windows(2) {
            if limit <= EPS {
                return 0.;
            }
            let (a, ra) = w[0];
            let (b, rb) = w[1];
            limit = self.capsule(a, b, ra.max(rb), limit);
        }
        limit
    }

    // For nonparallel poses, test all edges against the opposite volume
    // in both directions. This also handles a concave outline or one
    // prism entirely inside another without convexifying either panel.
    fn edge_gap(self, other: Self, mut best: f64) -> f64 {
        if let Some(shell) = self.shell {
            for &(a, b) in &shell.edges {
                best = other.segment(self.pose.world(a), self.pose.world(b), best);
                if best <= EPS {
                    return 0.;
                }
            }
            return best;
        }
        let t = self.offset();
        for (a, b) in edges(self.p) {
            let a = self.pose.world(a);
            let b = self.pose.world(b);
            for (u, v) in [(a - t, a + t), (a - t, b - t), (a + t, b + t)] {
                best = other.segment(u, v, best);
                if best <= EPS {
                    return 0.;
                }
            }
        }
        best
    }
    fn gap(self, other: Self, limit: f64) -> f64 {
        if limit <= EPS || self.bounds.distance(other.bounds) >= limit {
            return limit;
        }
        if limit.is_finite() && self.p.len() * other.p.len() > 256 {
            let mut axis =
                (self.bounds.min + self.bounds.max - other.bounds.min - other.bounds.max) * 0.5;
            for _ in 0..8 {
                let delta = self.support(-axis) - other.support(axis);
                if delta.dot(axis) > (limit + EPS) * axis.len() {
                    return limit;
                }
                let next = O.closest(axis, delta);
                if next.len() <= limit || next.distance(axis) < EPS {
                    break;
                }
                axis = next;
            }
        }
        if self.shell.is_none()
            && other.shell.is_none()
            && self.pose.n.cross(other.pose.n).len() < 1e-9
        {
            let z = ((self.pose.origin - other.pose.origin)
                .dot(self.pose.n)
                .abs()
                - self.half
                - other.half)
                .max(0.);
            if z >= limit {
                return limit;
            }
            if self.pose.u == other.pose.u
                && self.pose.v == other.pose.v
                && (self.pose.origin - other.pose.origin)
                    .cross(self.pose.n)
                    .len()
                    < EPS
            {
                return limit.min(polygons(self.p, other.p).hypot(z));
            }
            let path = other
                .p
                .iter()
                .map(|&p| self.pose.local(other.pose.world(p)).side())
                .collect::<Vec<_>>();
            return limit.min(polygons(self.p, &path).hypot(z));
        }
        let best = self.edge_gap(other, limit);
        if best <= EPS {
            0.
        } else {
            other.edge_gap(self, best)
        }
    }
}

fn solids(p: &Plan) -> impl Iterator<Item = Solid<'_>> {
    let source = Solid::bag(p);
    p.poses.iter().map(move |&pose| source.placed(pose))
}

pub(super) fn box_gap(p: &Plan, outline: &[V], width: f64, z: f64) -> f64 {
    let other = Solid::new(outline, width / 2.).moved(Z * z);
    solids(p).fold(INF, |best, s| s.gap(other, best))
}

/// A fork boss moves with the entire rigid fork. It projects along the
/// actual normal, which may be almost parallel to the line of sight.
/// Comparing a side rectangle to a separately steered bag would instead
/// sweep that bag through its own fixed mounting holes.
pub(super) fn fork_boss(
    p: &Plan,
    d: &Design,
    s: &Solved,
    row: &crate::mounts::Plan,
    mark: &crate::mounts::Boss,
) -> f64 {
    let h = (row.spec.height + mark.shim).max(EPS) * 0.5;
    let n = mark.normal.norm();
    let u = mark.axis.norm();
    let boss = Pose {
        origin: mark.skin + n * h,
        u,
        v: n.cross(u).norm(),
        n,
        side: PoseSide::Center,
    };
    let circle = (0..24)
        .map(|i| crate::math::unit(15. * i as f64) * (row.spec.diameter / 2.))
        .collect::<Vec<_>>();
    let solid = Solid::new(&circle, h);
    let mut gap = INF;
    for angle in turns(!steers(p.spec.kind)) {
        let fixed = solid.placed(swing(boss, s.p["crown"], up(d.g.head_angle), angle));
        for body in solids(p) {
            gap = body.gap(fixed, gap);
            if gap <= EPS {
                return 0.;
            }
        }
    }
    gap
}

pub(super) fn lateral(plan: &Plan, pose: Pose) -> (f64, f64) {
    if plan.shell.is_some() {
        let solid = Solid::bag(plan).placed(pose);
        return (solid.support(-Z).z, solid.support(Z).z);
    }
    let z = pose.n.z.abs() * plan.spec.width / 2.;
    let mut low = INF;
    let mut high = -INF;
    for &q in &plan.profile {
        let center = pose.world(q).z;
        low = low.min(center - z);
        high = high.max(center + z)
    }
    (low, high)
}

#[derive(Clone, Copy, Default)]
struct Move {
    pose: Pose,
    angle: i32,
    compression: Option<usize>,
    lowered: Option<usize>,
}
impl Move {
    fn label(self) -> String {
        let mut text = String::new();
        if self.angle != 0 {
            text.push_str(&format!(
                " at {}° {} steering",
                self.angle.abs(),
                if self.angle < 0 { "left" } else { "right" }
            ));
        }
        if let Some(k) = self.compression {
            text.push_str(if self.angle == 0 { " at " } else { " and " });
            text.push_str(&format!("{k}% fork travel"));
        }
        if let Some(k) = self.lowered {
            text.push_str(if text.is_empty() { " at " } else { " and " });
            text.push_str(&format!("{k}% dropper travel"));
        }
        text
    }
}

// Swing the complete fork and bars together about the steerer. The
// compression translation is parallel to that axis and only moves the
// lower legs, their bags and the front wheel.
fn swing(p: Pose, crown: V, axis: V, angle: i32) -> Pose {
    if angle == 0 {
        return p;
    }
    let turn = |v: V| rotate(v, axis, -(angle as f64).to_radians());
    Pose {
        origin: crown + turn(p.origin - crown),
        u: turn(p.u),
        v: turn(p.v),
        n: turn(p.n),
        ..p
    }
}
fn turns(enabled: bool) -> impl Iterator<Item = i32> {
    [0].into_iter()
        .chain((1..=if enabled { 18 } else { 0 }).flat_map(|k| [k * 5, -k * 5]))
}
fn axles(s: &Solved) -> (V, V) {
    let actual = s.p["front"];
    (
        s.p.get("unloadedAxle").copied().unwrap_or(actual),
        s.p.get("bottomOutAxle").copied().unwrap_or(actual),
    )
}
fn strokes(s: &Solved, enabled: bool) -> Vec<(V, Option<usize>)> {
    let mut offsets = vec![(O, None)];
    let (a, b) = axles(s);
    if enabled && a.distance(b) > EPS {
        for k in [0, 25, 50, 75, 100] {
            let delta = a.lerp(b, k as f64 / 100.) - s.p["front"];
            if delta.len() > EPS {
                offsets.push((delta, Some(k)))
            }
        }
    }
    offsets
}
fn steers(kind: Kind) -> bool {
    matches!(kind, Kind::Bar | Kind::Handlebar | Kind::Fork)
}
pub(super) struct Track(Vec<Move>);

impl Track {
    pub(super) fn new(p: &Plan, d: &Design, s: &Solved) -> Self {
        if p.poses.is_empty() {
            return Self(vec![]);
        }
        let axis = up(d.g.head_angle);
        let mut samples = Vec::new();
        let shifts = strokes(s, p.spec.kind == Kind::Fork);
        for angle in turns(steers(p.spec.kind)) {
            for &pose in &p.poses {
                let turned = swing(pose, s.p["crown"], axis, angle);
                for &(delta, compression) in &shifts {
                    samples.push(Move {
                        pose: Pose {
                            origin: turned.origin + delta,
                            ..turned
                        },
                        angle,
                        compression,
                        lowered: None,
                    });
                }
            }
        }
        if p.spec.kind == Kind::Saddle && d.g.post_type == "dropper" {
            let delta = s.p["dropSaddle"] - s.p["saddle"];
            if delta.len() > EPS {
                for k in [25, 50, 75, 100] {
                    samples.push(Move {
                        pose: Pose {
                            origin: delta * (k as f64 / 100.),
                            ..p.poses[0]
                        },
                        lowered: Some(k),
                        ..Move::default()
                    })
                }
            }
        }
        Self(samples)
    }
    fn test(
        &self,
        p: &Plan,
        limit: f64,
        mut test: impl FnMut(Solid<'_>, f64) -> f64,
    ) -> (f64, Move) {
        let shape = Solid::bag(p);
        let mut best = limit;
        let mut at = Move::default();
        for &step in &self.0 {
            let gap = test(shape.placed(step.pose), best);
            if gap + EPS < best {
                best = gap;
                at = step;
                if gap < EPS {
                    break;
                }
            }
        }
        (if best < limit { best } else { INF }, at)
    }
    /// For load and boss checks. Return the minimum across all sample
    /// poses so both reciprocal alerts report the same obstruction.
    pub(super) fn gap(&self, p: &Plan, outline: &[V], width: f64, z: f64) -> (f64, String) {
        let fixed = Solid::new(outline, width / 2.).moved(Z * z);
        let (distance, when) = self.test(p, INF, |moving, limit| moving.gap(fixed, limit));
        (distance, when.label())
    }
}

// Anything beyond both the current best and the warning threshold can
// neither change the nearest obstacle nor create another fit warning.
fn bound(p: &Plan, margin: f64) -> f64 {
    p.gap.unwrap_or(INF).max(margin + 0.1)
}

pub(super) fn pair(a: &Plan, ta: &Track, b: &Plan, tb: &Track, margin: f64) -> (f64, String) {
    // A rotating body is always first. If both steer, remove the common
    // rotation. Only the relative travel of a fork and bar remains.
    let (a, ta, b, tb) =
        if steers(b.spec.kind) && (!steers(a.spec.kind) || b.spec.kind == Kind::Fork) {
            (b, tb, a, ta)
        } else {
            (a, ta, b, tb)
        };
    let both = steers(b.spec.kind);
    let equal = a.spec.kind == b.spec.kind;
    let fixed = if b.spec.kind == Kind::Saddle && !equal {
        let part = Solid::bag(b);
        tb.0.iter()
            .map(|m| (part.placed(m.pose), m.lowered))
            .collect::<Vec<_>>()
    } else {
        solids(b).map(|s| (s, None)).collect()
    };
    let source = Solid::bag(a);
    let mut best = bound(a, margin).max(bound(b, margin));
    let mut at = Move::default();
    for &step in &ta.0 {
        if both && step.angle != 0 {
            break;
        }
        if equal && (step.compression.is_some() || step.lowered.is_some()) {
            continue;
        }
        let current = source.placed(step.pose);
        for &(other, lowered) in &fixed {
            let gap = current.gap(other, best);
            if gap + EPS < best {
                best = gap;
                at = Move {
                    lowered: lowered.or(step.lowered),
                    ..step
                };
                if gap < EPS {
                    return (0., at.label());
                }
            }
        }
    }
    (best, at.label())
}

// A conservative filled wheel envelope includes the spokes. Steering
// tilts the bag relative to the wheel. An overlap in elevation and a
// lateral overlap may occur at *different* points on that tilted bag.
impl Solid<'_> {
    fn support(self, axis: V) -> V {
        let direction = xy(axis.dot(self.pose.u), axis.dot(self.pose.v));
        if let Some(shell) = self.shell {
            return self
                .pose
                .world(shell.support(direction + Z * axis.dot(self.pose.n)));
        }
        let mut best = -INF;
        let mut pick = O;
        for &q in self.p {
            let d = q.dot(direction);
            if d > best {
                best = d;
                pick = q
            }
        }
        self.pose.world(pick) + self.offset() * self.pose.n.dot(axis).signum()
    }

    // Search for an axis separating the convex hull from the wheel by
    // at least the current best gap. Only a witnessed separation can
    // skip the detailed (possibly concave) contour check.
    fn clears_wheel(self, a: V, b: V, r: f64, h: f64, limit: f64) -> bool {
        if !limit.is_finite() {
            return false;
        }
        let mut axis = (self.bounds.min + self.bounds.max - a - b) * 0.5;
        for _ in 0..16 {
            let center = if axis.dot(b - a) > 0. { b } else { a };
            let wheel = center + axis.side().norm() * r + Z * (axis.z.signum() * h);
            let delta = self.support(-axis) - wheel;
            if delta.dot(axis) > (limit + EPS) * axis.len() {
                return true;
            }
            let next = O.closest(axis, delta);
            if next.len() <= limit || next.distance(axis) < EPS {
                break;
            }
            axis = next;
        }
        false
    }

    fn wheel(self, a: V, b: V, dia: f64, width: f64, limit: f64) -> f64 {
        let center = Box3::segment(a, b);
        let reach = xy(dia / 2., dia / 2.) + Z * (width / 2.);
        let whole = Box3 {
            min: center.min - reach,
            max: center.max + reach,
        };
        if self.bounds.distance(whole) >= limit {
            return limit;
        }
        let z = (self.bounds.min.z - width / 2.)
            .max(-self.bounds.max.z - width / 2.)
            .max(0.);
        if self.shell.is_none() && self.offset().side().len() < EPS {
            let radial = to_segment(self.p, self.pose.local(a).side(), self.pose.local(b).side());
            return limit.min((radial - dia / 2.).max(0.).hypot(z));
        }
        if z > 0. {
            let point = self.support(if self.bounds.min.z > 0. { -Z } else { Z });
            let center = point.side().closest(a, b);
            if point.side().distance(center) <= dia / 2. {
                return limit.min(point.z.abs() - width / 2.);
            }
        }
        if self.clears_wheel(a, b, dia / 2., width / 2., limit) {
            return limit;
        }
        // Extrude a circumscribed stadium over the complete axle path.
        // The angular step bounds excess radius to 0.025 mm on a 1 m OD.
        let direction = (b - a).angle();
        let r = dia / (2. * crate::math::cos(0.5625));
        let mut path = Vec::with_capacity(322);
        for (center, angle) in [(b, direction - 90.), (a, direction + 90.)] {
            for i in 0..=160 {
                if i == 160 && a.distance(b) < EPS {
                    continue;
                }
                path.push(center + crate::math::unit(angle + i as f64 * 1.125) * r)
            }
        }
        self.gap(Solid::new(&path, width / 2.), limit)
    }
}

fn side_profile(p: &mut Plan, track: &Track, name: &str, outline: &[V], width: f64, margin: f64) {
    let fixed = Solid::new(outline, width / 2.);
    let (gap, when) = track.test(p, bound(p, margin), |moving, limit| {
        moving.gap(fixed, limit)
    });
    p.compare(&format!("{name}{}", when.label()), gap, margin)
}

pub(super) fn frame(p: &mut Plan, d: &Design, s: &Solved, track: &Track) {
    let g = &d.g;
    let margin = if p.spec.kind == Kind::Custom {
        g.min_gap.max(p.spec.gap)
    } else {
        g.min_gap
    };
    let kind = p.spec.kind;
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
            p.warnings.push(format!(
                "{name} is unresolved. Check its shape before fitting."
            ));
            continue;
        }
        let path = simplify(&t.outlines);
        let w = t.stations.iter().map(|q| q.w).fold(0., f64::max);
        let round = id == "ht"
            && steers(kind)
            && t.stations.len() >= 2
            && t.stations
                .iter()
                .all(|q| (q.h - q.w).abs() < EPS && !q.formed());
        if round {
            // A round head tube is symmetric about the steering axis. A
            // rectangular extrusion swept through all angles invents extra
            // contact at its corners. Include axial travel only and require
            // overlap with the varying round envelope as well as its end cuts.
            let stations = t
                .stations
                .iter()
                .map(|q| (q.p, q.h / 2.))
                .collect::<Vec<_>>();
            let fixed = Solid::new(&path, w / 2.);
            let form = Solid::bag(p);
            let mut best = (bound(p, margin), Move::default());
            for step in track.0.iter().take_while(|m| m.angle == 0) {
                let body = form.placed(step.pose);
                let envelope = body.gap(fixed, best.0);
                if envelope < best.0 {
                    let gap = envelope.max(body.path(&stations, best.0));
                    retain(gap, &mut best, *step);
                }
            }
            p.compare(&format!("{name}{}", best.1.label()), best.0, margin)
        } else {
            side_profile(p, track, name, &path, w, margin)
        }
    }
    if g.bb_present {
        let (gap, when) = track.test(p, bound(p, margin), |q, lim| {
            q.capsule(
                -Z * (g.bb_width / 2.),
                Z * (g.bb_width / 2.),
                d.tubes["bb"].h / 2.,
                lim,
            )
        });
        p.compare(&format!("BB shell{}", when.label()), gap, margin)
    }
    if matches!(
        kind,
        Kind::Top | Kind::Custom | Kind::Handlebar | Kind::Bar | Kind::Fork
    ) {
        let (gap, when) = track.test(p, bound(p, margin), |q, lim| {
            q.capsule(s.p["htTop"], s.p["steerTop"], g.steerer / 2., lim)
        });
        p.compare(&format!("Steerer{}", when.label()), gap, margin)
    }
    if matches!(kind, Kind::Top | Kind::Saddle | Kind::Custom) || steers(kind) {
        let (gap, when) = track.test(p, bound(p, margin), |q, lim| {
            q.capsule(s.p["stTop"], s.p["post"], g.post_dia / 2., lim)
        });
        p.compare(&format!("Seatpost{}", when.label()), gap, margin)
    }
}

fn retain(candidate: f64, best: &mut (f64, Move), when: Move) {
    if candidate + EPS < best.0 {
        *best = (candidate, when)
    }
}

/// Compare in fork coordinates. Rotating the fixed object backwards avoids
/// rotating every point on the bar and two legs at every steering stop.
pub(super) fn front(p: &mut Plan, d: &Design, s: &Solved) {
    let g = &d.g;
    let kind = p.spec.kind;
    let axis = up(g.head_angle);
    let crown = s.p["crown"];
    let installed = s.p["front"];
    let (a, b) = axles(s);
    let suspended = g.fork_type == "suspension";
    if suspended && (g.travel <= 0. || a.distance(b) + EPS < g.travel) {
        p.warnings.push(
            "Front travel is incomplete. Check the fork stroke and tire at full compression."
                .into(),
        );
    }
    let hands = [PoseSide::Left, PoseSide::Right];
    let bars = hands.map(|side| bar_path(d, s, side));
    let legs = hands.map(|side| fork_leg(d, s, side));
    let shifts = strokes(s, kind == Kind::Fork);
    let mut wheel = (INF, Move::default());
    let mut blade = wheel;
    let mut cockpit = wheel;
    let mut crown_gap = wheel;
    wheel.0 = bound(p, g.min_gap);
    let mut ground = INF;
    for body in solids(p) {
        if kind == Kind::Fork {
            ground = ground.min(body.bounds.min.y - installed.y + g.front_dia / 2.);
        }
        for angle in turns(!steers(kind)) {
            let q = body.placed(swing(body.pose, crown, axis, -angle));
            let step = Move {
                angle,
                ..Move::default()
            };
            let (start, end) = if kind == Kind::Fork {
                (installed, installed)
            } else {
                (a, b)
            };
            retain(
                q.wheel(start, end, g.front_dia, g.front_tire, wheel.0),
                &mut wheel,
                step,
            );
            for leg in &legs {
                retain(q.path(leg, blade.0), &mut blade, step);
                // At full compression the axle and lower end of a telescoping
                // leg move along the same steering axis, never with the bar.
                if suspended && kind != Kind::Fork && !leg.is_empty() {
                    let (pt, r) = leg[0];
                    retain(
                        q.capsule(pt + a - installed, pt + b - installed, r, blade.0),
                        &mut blade,
                        step,
                    )
                }
            }
            for &(delta, compression) in &shifts {
                let moved = q.moved(delta);
                let sample = Move {
                    compression,
                    ..step
                };
                let cap = g.front_hub / 2. + 8.;
                let center = crown - axis * (g.crown_depth / 2.);
                retain(
                    moved.capsule(
                        center - Z * cap,
                        center + Z * cap,
                        (g.crown_depth / 2.).max(9.),
                        crown_gap.0,
                    ),
                    &mut crown_gap,
                    sample,
                );
                for bar in &bars {
                    retain(moved.path(bar, cockpit.0), &mut cockpit, sample)
                }
                retain(
                    moved.capsule(
                        s.p["stemBase"],
                        s.p["bar"],
                        (g.bar_clamp / 2.).min(17.),
                        cockpit.0,
                    ),
                    &mut cockpit,
                    sample,
                );
            }
        }
    }
    let name = if suspended && kind != Kind::Fork {
        "Front tire travel"
    } else {
        "Front tire"
    };
    for (key, (gap, at)) in [
        (name, wheel),
        ("Fork crown", crown_gap),
        ("Fork blade", blade),
        ("Handlebar or stem", cockpit),
    ] {
        // Deliberate attachment surfaces are not obstacles at their specified
        // clearance. Still catch an unintended touch on an offset blade,
        // bar sweep, brake hood or clamp elsewhere on the same assembly.
        let host = (key == "Fork blade" && kind == Kind::Fork)
            || (key == "Handlebar or stem" && matches!(kind, Kind::Bar | Kind::Handlebar));
        if !host || gap < 0.01 && p.spec.gap > 0. {
            p.compare(&format!("{key}{}", at.label()), gap, g.min_gap)
        }
    }
    if ground.is_finite() {
        p.compare("Ground by the front wheel", ground, g.min_gap)
    }
    if p.poses.len() > 1 {
        let all = solids(p).collect::<Vec<_>>();
        let gap = all[0].gap(all[1], INF);
        p.compare("Opposite fork bag", gap, g.min_gap)
    }
}

pub(super) fn rear(p: &Plan, s: &Solved, d: &Design, drop: V) -> f64 {
    let start = s.p["rear"];
    solids(p).fold(INF, |best, q| {
        q.wheel(start, start - drop, d.g.rear_dia, d.g.rear_tire, best)
    })
}
