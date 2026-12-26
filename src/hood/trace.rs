//! Determine the measured cylindrical pad in an upright, calibrated side view.
//! The two ends of the visible arc and the point between them are independent
//! of where the stay is aimed. Additional points only check the result.
use crate::{math::*, model::Geometry};
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Trace {
    points: Vec<[f64; 2]>,
    diameter: Option<f64>,
}

fn wrap(deg: f64) -> f64 {
    (deg + 180.).rem_euclid(360.) - 180.
}

pub fn measure(g: &Geometry, input: &Value) -> Result<Value, String> {
    let trace: Trace = serde_json::from_value(input.clone())
        .map_err(|_| "Use pairs of X and Y in mm from the axle and an optional known diameter.")?;
    if !(3..=32).contains(&trace.points.len()) {
        return Err("Pick the start of the arc, a point on the curve and the other end. Use at most 29 extra checks.".into());
    }
    let p: Vec<V> = trace.points.iter().map(|&[x, y]| xy(x, y)).collect();
    if p.iter()
        .any(|v| !v.finite() || v.x.abs().max(v.y.abs()) > 2000.)
    {
        return Err("Use a flat side view in millimeters with the origin at the rear axle.".into());
    }
    let (a, witness, b) = (p[0], p[1], p[2]);
    let half = a.distance(b) * 0.5;
    if half < 0.0005 || witness.distance(a).min(witness.distance(b)) < 0.001 {
        return Err(
            "Separate the three picks. Use the two ends and a point well along the same curve."
                .into(),
        );
    }
    let mid = a.lerp(b, 0.5);
    let tangent = (b - a).norm();
    let normal = tangent.perp();
    let q = witness - mid;
    let h = q.dot(normal);
    if h.abs() < 0.00001_f64.max(half * 1e-7) {
        return Err(
            "The points are nearly in a straight line. Pick farther around the curved edge.".into(),
        );
    }
    // In chord coordinates the center is (0,k). Equate the squared
    // radius at the two ends with that at the middle pick. Orient the
    // normal toward the arc, even for clockwise or >180 degree sweeps.
    let toward = normal * h.signum();
    let k = (q.dot(q) - half * half) / (2. * h.abs());
    let measured = mid + toward * k;
    let measured_od = 2. * half.hypot(k);
    let measured_arc = 2. * half.atan2(-k).to_degrees();
    let mut offset = k;
    let od = trace.diameter.unwrap_or(measured_od);
    if !(2. - 1e-9..=300. + 1e-9).contains(&od) {
        return Err(format!(
            "The diameter is {od:.3} mm. Check scale and select a hood from 2 to 300 mm across."
        ));
    }
    let od = od.clamp(2., 300.);
    let radius = od / 2.;
    if trace.diameter.is_some() {
        if half > radius + 1e-8 {
            return Err(format!(
                "The two ends are {:.3} mm apart, wider than the {od:.3} mm diameter. Check the scale or pick the ends again.",
                2. * half
            ));
        }
        // Preserve both picked ends. Of the two possible centers, keep the
        // one closest to the three-point center. Report the witness error.
        // Roundoff in a diameter-length chord otherwise moves the center
        // by the square root of the coordinate error at a semicircle.
        let span = if radius - half <= 64. * f64::EPSILON * (radius + mid.len()) {
            0.
        } else {
            ((radius - half) * (radius + half)).sqrt()
        };
        offset = if k > 1e-9 { span } else { -span };
    }
    let center = mid + toward * offset;
    let clock = wrap(toward.angle());
    let arc = 2. * half.atan2(-offset).to_degrees();
    if arc < 1. - 1e-8 || arc >= 360. {
        return Err("Trace a usable arc of at least one degree. Use the hood dimensions for a complete cylinder.".into());
    }
    let arc = arc.max(1.);
    let (axis, at, up) = if g.slider_model == "fixed" {
        (0., 0., 0.)
    } else {
        (g.slider_axis, g.slider_position + g.slider_offset, g.slider_lift)
    };
    let x = center.dot(unit(axis)) - at;
    let y = center.dot(unit(axis).perp()) - up;
    if x.abs().max(y.abs()) > 500. {
        return Err(
            "The fitted hood is over 500 mm from the dropout datum. Check the axle and the scale."
                .into(),
        );
    }
    let mut checks = Vec::new();
    let mut peak: f64 = 0.;
    for (i, &mark) in p.iter().enumerate().skip(1) {
        if i == 2 {
            continue;
        }
        let v = mark - center;
        let inside = v.len() > 1e-10 && wrap(v.angle() - clock).abs() <= arc / 2. + 1e-8;
        let nearest = if inside {
            center + v.norm() * radius
        } else if a.distance(mark) < b.distance(mark) {
            a
        } else {
            b
        };
        let error = mark.distance(nearest);
        peak = peak.max(error);
        checks.push(json!({"index":i,"error":error,"radial":v.len()-radius,"inside":inside,"nearest":nearest}));
    }
    Ok(json!({
        "center":center,"clock":clock,"arc":arc,"od":od,
        "chord":half*2.,"rise":h.abs(),"centerShift":center.distance(measured),
        "measuredOd":measured_od,"measuredArc":measured_arc,"measuredCenter":measured,
        "body":{"x":x,"y":y,"clock":wrap(clock-axis),"arc":arc,"od":od},
        "checks":checks,"peakError":peak
    }))
}
