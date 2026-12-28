//! A drawn bar bag is the intersection of two perpendicular panels.
//! Keep the full front contour (including concavities), bounded in depth
//! by two piecewise linear graphs. No independent convex hull or second
//! copy of the drawing is needed by the steering and tire checks.
use super::{EPS, SideStation, contains, edges, span};
use crate::{
    linkage::clearance::segment,
    math::{V, Z, xy},
};

#[derive(Debug, Clone, Copy)]
struct Level {
    y: f64,
    rear: f64,
    front: f64,
}
#[derive(Debug, Clone, Copy)]
struct Wall {
    a: V,
    dir: V,
    len: f64,
}
#[derive(Debug, Clone, Default)]
pub(super) struct Shell {
    levels: Vec<Level>,
    walls: Vec<Wall>,
    pub edges: Vec<(V, V)>,
    pub volume: f64,
    pub panels: f64,
    pub gusset: f64,
}
impl Shell {
    pub(super) fn new(profile: &[V], width: f64, stations: &[SideStation]) -> Self {
        let (y0, y1) = span(profile, xy(0., 1.));
        let mut s = Self {
            levels: stations
                .iter()
                .map(|q| Level {
                    y: y0 + (y1 - y0) * q.level,
                    rear: width * (q.back - 0.5),
                    front: width * (q.front - 0.5),
                })
                .collect(),
            ..Self::default()
        };
        // Intersections at interior bends split the two major faces into
        // planar strips. Pair crossings using the half-open scanline rule.
        let mut folds = vec![Vec::<f64>::new(); stations.len()];
        for (a, b) in edges(profile) {
            let len = a.distance(b);
            if len <= 1e-12 {
                continue;
            }
            s.walls.push(Wall {
                a,
                dir: (b - a) * (1. / len),
                len,
            });
            let (rear, front) = s.range(a.y);
            s.edges.push((a + Z * rear, a + Z * front));
            let mut nodes = vec![a];
            let delta = b.y - a.y;
            for (i, row) in s.levels.iter().enumerate().skip(1).take(stations.len() - 2) {
                if (a.y > row.y) != (b.y > row.y) {
                    let v = a.lerp(b, (row.y - a.y) / delta);
                    folds[i].push(v.x);
                    if row.y != a.y && row.y != b.y {
                        nodes.push(v);
                    }
                }
            }
            if delta < 0. {
                nodes[1..].reverse();
            }
            nodes.push(b);
            for pair in nodes.windows(2) {
                let (c, d) = (pair[0], pair[1]);
                let (r0, f0) = s.range(c.y);
                let (r1, f1) = s.range(d.y);
                s.edges.push((c + Z * r0, d + Z * r1));
                s.edges.push((c + Z * f0, d + Z * f1));
                let (w0, w1) = (f0 - r0, f1 - r1);
                s.gusset += c.distance(d) * (w0 + w1) * 0.5;
                // Green's theorem, integrating x * depth(y) dy over
                // each boundary segment. Both functions are linear here.
                let dy = d.y - c.y;
                s.volume += dy * (c.x * (2. * w0 + w1) + d.x * (w0 + 2. * w1)) / 6.;
                s.panels +=
                    dy.signum() * (c.x + d.x) * 0.5 * (dy.hypot(f1 - f0) + dy.hypot(r1 - r0));
            }
        }
        for (row, x) in s.levels.iter().zip(&mut folds) {
            x.sort_by(f64::total_cmp);
            for pair in x.chunks_exact(2) {
                if pair[1] - pair[0] < 1e-12 {
                    continue;
                }
                for z in [row.rear, row.front] {
                    s.edges
                        .push((xy(pair[0], row.y) + Z * z, xy(pair[1], row.y) + Z * z));
                }
            }
        }
        s
    }
    pub(super) fn range(&self, y: f64) -> (f64, f64) {
        let i = self
            .levels
            .partition_point(|row| row.y < y)
            .clamp(1, self.levels.len() - 1);
        let (a, b) = (self.levels[i - 1], self.levels[i]);
        let t = ((y - a.y) / (b.y - a.y)).clamp(0., 1.);
        (
            a.rear + (b.rear - a.rear) * t,
            a.front + (b.front - a.front) * t,
        )
    }
    fn between(&self, q: V) -> bool {
        let (min, max) = self.range(q.y);
        q.z >= min - EPS && q.z <= max + EPS
    }
    pub(super) fn support(&self, axis: V) -> V {
        self.edges
            .iter()
            .flat_map(|&(a, b)| [a, b])
            .max_by(|a, b| a.dot(axis).total_cmp(&b.dot(axis)))
            .unwrap()
    }
    // The closest point on any planar patch is either an orthogonal
    // projection inside it (including an intersection) or on its boundary.
    pub(super) fn distance(&self, profile: &[V], a: V, b: V, mut best: f64) -> f64 {
        if [a, b]
            .into_iter()
            .any(|q| self.between(q) && contains(profile, q.side()))
        {
            return 0.;
        }
        let project = |origin: V, n: V| {
            let u = (a - origin).dot(n);
            let v = (b - origin).dot(n);
            let t = if u == v {
                0.
            } else {
                (u / (u - v)).clamp(0., 1.)
            };
            let p = a.lerp(b, t);
            let d = (p - origin).dot(n);
            (p - n * d, d.abs())
        };
        for rows in self.levels.windows(2) {
            let (lo, hi) = (rows[0], rows[1]);
            for (l, h) in [(lo.rear, hi.rear), (lo.front, hi.front)] {
                let n = (xy(0., l - h) + Z * (hi.y - lo.y)).norm();
                let (q, d) = project(xy(0., lo.y) + Z * l, n);
                if d < best && q.y >= lo.y - EPS && q.y <= hi.y + EPS && contains(profile, q.side())
                {
                    best = d;
                    if best <= EPS {
                        return 0.;
                    }
                }
            }
        }
        for wall in &self.walls {
            let (q, d) = project(wall.a, wall.dir.perp());
            let t = (q - wall.a).dot(wall.dir);
            if d < best && t >= -EPS && t <= wall.len + EPS && self.between(q) {
                best = d;
                if best <= EPS {
                    return 0.;
                }
            }
        }
        let within = |a: f64, b: f64, c: f64, d: f64, r: f64| {
            a.min(b) - r < c.max(d) && c.min(d) - r < a.max(b)
        };
        for &(c, d) in &self.edges {
            if within(a.x, b.x, c.x, d.x, best)
                && within(a.y, b.y, c.y, d.y, best)
                && within(a.z, b.z, c.z, d.z, best)
            {
                best = best.min(segment(a, b, c, d, 0., 0.).0);
                if best <= EPS {
                    return 0.;
                }
            }
        }
        best
    }
}
