//! Analytic round tube against a transverse cylindrical target. The target
//! radius is the measured outside of the support, never the bearing bore.
//! Arc length increases with the material stripe, even on the finish wrap.
use super::*;
use crate::form::phase;
use std::f64::consts::TAU;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Contact {
    pub diameter: f64,
    pub width: f64,
    pub center: f64,
    /// Distances from the pivot axis along the local tangent into stock.
    pub tip: f64,
    pub root: f64,
    pub axis_trim: f64,
    /// Both lateral readings are measured outward from the frame center.
    pub inner: f64,
    pub outer: f64,
    pub inner_room: f64,
    pub outer_room: f64,
    pub before_bend: f64,
    /// [arc length from single stripe, axial distance from this pivot].
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub wrap: Vec<Pair>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cut {
    pub joint: &'static str,
    pub pivot: V,
    pub straight: f64,
    pub direction: V,
    pub single: V,
    pub double: V,
    pub included: f64,
    pub tilt: f64,
    pub rise: bool,
    pub single_clock: f64,
    pub double_clock: f64,
    pub contact: Option<Contact>,
    pub holds: Vec<String>,
}

fn clock(axis: V, up: V, mark: V) -> f64 {
    let n = phase(axis, up, mark).rem_euclid(360.);
    if n >= 360. - EPS { 0. } else { n }
}

impl Cut {
    pub(super) fn new(
        joint: usize,
        side: usize,
        stock: &Stock,
        route: &Trace,
        finish: bool,
        single: V,
        detail: bool,
    ) -> Self {
        let tangent = if finish {
            route
                .bends
                .last()
                .map_or(route.finish - route.start, |b| b.end - b.corner)
        } else {
            route
                .bends
                .first()
                .map_or(route.finish - route.start, |b| b.corner - b.start)
        }
        .norm();
        let (pivot, end, direction, straight) = if finish {
            (
                route.finish,
                &stock.finish,
                -tangent,
                route
                    .bends
                    .last()
                    .map_or(route.length, |b| route.length - b.run - b.arc),
            )
        } else {
            (
                route.start,
                &stock.start,
                tangent,
                route.bends.first().map_or(route.length, |b| b.run),
            )
        };
        // For the operator the cutter is vertical, drive is up, the free
        // stock extends right. The material double stripe never swaps.
        let double = tangent.cross(single).norm();
        let up = (Z - direction * direction.z).norm();
        let included = direction.angle_to(Z).min(direction.angle_to(-Z));
        let mut cut = Self {
            joint: KEYS[joint],
            pivot,
            straight,
            direction,
            single,
            double,
            included,
            tilt: 90. - included,
            rise: direction.z > EPS,
            single_clock: clock(direction, up, single),
            double_clock: clock(direction, up, double),
            contact: None,
            holds: vec![],
        };
        let Some(target) = &end.target else {
            return cut;
        };
        let s = direction.side().len();
        let c = direction.z;
        let r = route.od / 2.;
        let big = target.diameter / 2.;
        if big < r {
            cut.holds.push(
                "The target is smaller than the tube. It cannot receive the full rim.".into(),
            );
        }
        if s < 1e-5 {
            cut.holds
                .push("The tangent runs along the target axis.".into());
        }
        if !cut.holds.is_empty() || !route.errors.is_empty() {
            return cut;
        }

        // w is a generator's coordinate along the projected upward axis.
        // At contact, t=(sqrt(R²-r²+w²)+cz*w)/s. Its derivative is zero
        // at -cz*sqrt(R²-r²)/s or the nearer wall. The deepest root is
        // at an edge. Z is monotone across w in [-r,r].
        let square = (big * big - r * r).max(0.);
        let trim = |w: f64| ((square + w * w).sqrt() + c * w) / s;
        let minimum = (-c * square.sqrt() / s).clamp(-r, r);
        let tip = trim(minimum);
        let root = (big + c.abs() * r) / s;
        let lateral = sign(side);
        let z = pivot.z * lateral;
        let center = target.center.unwrap_or(z);
        let middle = z + lateral * c * big / s;
        let inner = middle - r / s;
        let outer = middle + r / s;
        let inner_room = inner - (center - target.width / 2.);
        let outer_room = center + target.width / 2. - outer;
        let before_bend = straight - root;
        for (face, delta) in [("inner", inner_room), ("outer", outer_room)] {
            if delta < -EPS {
                cut.holds.push(format!(
                    "Rim runs {:.2} mm past the {face} target face.",
                    -delta
                ));
            }
        }
        if before_bend < -EPS {
            cut.holds.push(format!(
                "Cut extends {:.2} mm beyond the straight section.",
                -before_bend
            ));
        }
        let mut wrap = vec![];
        if detail {
            let azimuth = double.dot(up).atan2(single.dot(up));
            let mut angles: Vec<_> = (0..=360).map(|j| j as f64 * TAU / 360.).collect();
            // Include the analytic extrema and the two possible cusps.
            for value in [-r, minimum, 0., r] {
                let half = (value / r).clamp(-1., 1.).acos();
                for t in [azimuth + half, azimuth - half] {
                    let angle = t.rem_euclid(TAU);
                    if angle > 1e-9 && TAU - angle > 1e-9 {
                        angles.push(angle)
                    }
                }
            }
            angles.sort_by(f64::total_cmp);
            angles.dedup_by(|a, b| (*a - *b).abs() < 1e-10);
            wrap = angles
                .into_iter()
                .map(|angle| {
                    let w = r * (angle - azimuth).cos();
                    [angle * r, trim(w)]
                })
                .collect();
            let first = wrap[0][1];
            wrap.last_mut().unwrap()[1] = first;
        }
        cut.contact = Some(Contact {
            diameter: target.diameter,
            width: target.width,
            center,
            tip,
            root,
            axis_trim: big / s,
            inner,
            outer,
            inner_room,
            outer_room,
            before_bend,
            wrap,
        });
        cut
    }
}
