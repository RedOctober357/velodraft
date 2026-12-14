//! Rounded rocker openings for nominal mock-ups. Work in the datum plane.
//! Erode the center triangle for the required rim, clip each end away from
//! its seat, then add one common radius. This keeps the opening convex and
//! gives tangent line/arc profiles without tessellating the design.
use super::*;
use std::f64::consts::PI;
const EPS: f64 = 1e-7;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct WindowSpec {
    pub rim: f64,
    pub seat_web: f64,
    pub radius: f64,
}
impl Default for WindowSpec {
    fn default() -> Self {
        Self {
            rim: 14.,
            seat_web: 7.,
            radius: 7.,
        }
    }
}
impl WindowSpec {
    pub fn validate(self) -> Result<()> {
        validate_number(self.rim, 0.1, 250., "window rim")?;
        validate_number(self.seat_web, 0.1, 250., "window to seat")?;
        validate_number(self.radius, 0.5, 200., "window corner radius")
    }
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Window {
    pub centers: Vec<Pair>,
    pub radius: f64,
    pub edge: f64,
    pub webs: [f64; 3],
    pub area: f64,
    pub perimeter: f64,
    pub saved: f64,
}
#[derive(Clone, Copy)]
struct Limit {
    p: V,
    n: V,
    d: f64,
}
impl Limit {
    fn distance(self, q: V) -> f64 {
        (q - self.p).dot(self.n) - self.d
    }
    fn clip(self, vertices: &[V]) -> Vec<V> {
        let mut out: Vec<V> = Vec::with_capacity(vertices.len() + 1);
        let mut add = |q: V| {
            if out.last().is_none_or(|v| v.distance(q) > EPS) {
                out.push(q)
            }
        };
        for (i, &p) in vertices.iter().enumerate() {
            let q = vertices[(i + 1) % vertices.len()];
            let a = self.distance(p);
            let b = self.distance(q);
            if a >= 0. {
                add(p)
            }
            if (a < 0.) != (b < 0.) {
                add(p + (q - p) * (a / (a - b)))
            }
        }
        if out.len() > 1 && out[0].distance(out[out.len() - 1]) < EPS {
            out.pop();
        }
        out
    }
}
fn clean(poly: &mut Vec<V>) {
    while poly.len() >= 3 {
        let n = poly.len();
        let Some(k) = (0..n).find(|&i| {
            let u = poly[i] - poly[(i + n - 1) % n];
            let v = poly[(i + 1) % n] - poly[i];
            u.len() < EPS || v.len() < EPS || cross(u, v).abs() < 1e-9 * u.len() * v.len()
        }) else {
            break;
        };
        poly.remove(k);
    }
}
fn nearest(q: V, path: &[V]) -> f64 {
    path.iter()
        .enumerate()
        .map(|(i, p)| {
            let d = path[(i + 1) % path.len()] - *p;
            let along = ((q - *p).dot(d) / d.dot(d)).clamp(0., 1.);
            q.distance(*p + d * along)
        })
        .fold(f64::INFINITY, f64::min)
}
pub fn shape(
    spec: WindowSpec,
    plate: &plates::Plate,
    density: f64,
    minimum: f64,
) -> Result<Window> {
    spec.validate()?;
    check(
        spec.seat_web + EPS >= minimum && spec.rim + EPS >= minimum,
        "Window rim and seat web must both meet the minimum web. Widen the material or turn the opening off.",
    )?;
    let holes = &plate.holes;
    let p: [V; 3] = std::array::from_fn(|i| v(holes[i].local));
    let twice = cross(p[1] - p[0], p[2] - p[0]);
    check(
        twice.abs() > EPS,
        "A straight rocker has no triangular opening. Turn the window off.",
    )?;
    let mut outline = p.to_vec();
    if twice < 0. {
        outline.swap(1, 2)
    }
    let mut core = outline.clone();
    let radius = spec.radius;
    // When the outside corner radius exceeds rim + fillet, preserving
    // the pin triangle as the center limit leaves a wider actual rim.
    let inset = (spec.rim + radius - plate.radius).max(0.);
    let inward = |i: usize| (outline[(i + 1) % 3] - outline[i]).norm().perp();
    for i in 0..3 {
        let u = (p[(i + 1) % 3] - p[i]).norm();
        let w = (p[(i + 2) % 3] - p[i]).norm();
        check(
            (u + w).len() > EPS,
            "These centers are nearly straight. Turn off the window.",
        )?;
        core = Limit {
            p: outline[i],
            n: inward(i),
            d: inset,
        }
        .clip(&core);
        core = Limit {
            p: p[i],
            n: (u + w).norm(),
            d: holes[i].diameter / 2. + spec.seat_web + radius,
        }
        .clip(&core);
    }
    clean(&mut core);
    let n = core.len();
    check(
        n >= 3,
        "No opening fits between the seats and rim. Review the web and corner radius or turn it off.",
    )?;
    let mut surface = 0.;
    let mut length = 0.;
    for (i, c) in core.iter().enumerate() {
        let next = core[(i + 1) % n];
        surface += cross(*c - core[0], next - core[0]) * 0.5;
        length += c.distance(next);
    }
    check(
        surface > 1e-5 && length.is_finite(),
        "The opening has collapsed. Review the inner profile.",
    )?;
    let area = surface + radius * length + PI * radius * radius;
    let perimeter = length + 2. * PI * radius;
    let edge = (0..3)
        .map(|i| {
            core.iter()
                .map(|q| (*q - outline[i]).dot(inward(i)))
                .fold(f64::INFINITY, f64::min)
        })
        .fold(f64::INFINITY, f64::min)
        + plate.radius
        - radius;
    let webs: [f64; 3] =
        std::array::from_fn(|i| nearest(p[i], &core) - radius - holes[i].diameter * 0.5);
    check(
        edge + EPS >= spec.rim
            && webs.iter().all(|w| *w + EPS >= spec.seat_web)
            && area < plate.area,
        "The window does not preserve the requested stock. Check the joint centers and opening.",
    )?;
    Ok(Window {
        centers: core.into_iter().map(pair).collect(),
        radius,
        edge,
        webs,
        area,
        perimeter,
        saved: area * plate.thickness * density * 2. / 1000.,
    })
}
