//! Fit measurements in the fixture's coordinates, keeping the source project immutable.
//! Only the active setup is copied. All reported values are checked with the normal solver.
use crate::{
    math::{cos, forward, leg, sin, up, xy},
    model::{Design, Solved},
    project, shop_tools, solve, workshop,
};
use serde_json::{Value, json};
use std::collections::BTreeMap;

type Readings = BTreeMap<String, f64>;
// Each angular variable uses 10 mm/degree, approximately the displacement
// of the axle for a degree of rotation about the shell.
type Pose = [f64; 5];
const AXES: [&str; 5] = ["headAngle", "reach", "drop", "seatAngle", "chainstay"];
const METRICS: [&str; 18] = [
    "headAngle",
    "seatAngle",
    "reach",
    "stack",
    "drop",
    "chainstay",
    "wheelbase",
    "bbHeight",
    "trail",
    "seatCT",
    "headLength",
    "frontCenter",
    "chainX",
    "saddleX",
    "saddleY",
    "barX",
    "barY",
    "jigSeatOffset",
];
const MEMBERS: [&str; 6] = ["tt", "dt", "cs", "ss", "csL", "ssL"];
fn number(j: &Value, key: &str) -> f64 {
    j[key].as_f64().unwrap_or(0.)
}
fn pose(s: &Solved) -> Pose {
    let m = &s.m;
    [
        m["headAngle"] * 10.,
        m["reach"],
        m["drop"],
        m["seatAngle"] * 10.,
        m["chainstay"],
    ]
}
fn spans(d: &Design, s: &Solved, rows: &mut Readings) {
    for id in MEMBERS {
        if !project::available(s, &d.g, id) {
            continue;
        }
        let t = &s.tubes[id];
        rows.insert(format!("{id}.centers"), t.chord);
        // End extrema on a formed tube are developed spans, not caliper distances.
        if !t.bends.is_empty()
            || !t.form_ok
            || !t.pattern_ok
            || t.blank <= 0.
            || t.target_a.is_empty()
            || t.target_b.is_empty()
        {
            continue;
        }
        let root = t.length - t.stock_plan.deep_a - t.stock_plan.deep_b;
        if root >= 0. {
            rows.insert(format!("{id}.tips"), t.blank);
            rows.insert(format!("{id}.roots"), root);
        }
    }
}
fn report(d: &Design, s: &Solved, fixture: &Value) -> Readings {
    let mut rows: Readings = METRICS.iter().map(|&k| (k.to_string(), s.m[k])).collect();
    for r in fixture["readings"].as_array().unwrap() {
        rows.insert(
            r["code"].as_str().unwrap().to_owned(),
            number(r, "reference") + number(r, "correction"),
        );
    }
    spans(d, s, &mut rows);
    rows
}

struct Fit<'a> {
    design: Design,
    source: &'a Value,
    jig: &'a Value,
    observed: Readings,
    nominal: Readings,
    base: Pose,
    axial: f64,
    vertical: bool,
    clamped_angle: Option<f64>,
    arm: bool,
    tubes: bool,
    free_rear: bool,
    audit: bool,
    mm: f64,
    degrees: f64,
}
impl Fit<'_> {
    fn angular(&self, key: &str) -> bool {
        matches!(key, "headAngle" | "seatAngle" | "H3" | "S1") || key == "R2" && self.arm
    }
    // A level or arm fixture can hold a welded triangle at an arbitrary
    // angle. Re-project its scale positions into the original clamping
    // orientation to test the measurements, leaving riding angles alone.
    fn clamped(&self, mut v: Readings) -> Readings {
        let Some(from) = self.clamped_angle else {
            return v;
        };
        let angle = v["headAngle"] - from;
        let j = self.jig;
        let rot = |x: f64, y: f64| {
            (
                x * cos(angle) - y * sin(angle),
                x * sin(angle) + y * cos(angle),
            )
        };
        let (x, y) = rot(v["H1"] - number(j, "htx"), v["H2"] - number(j, "hty"));
        v.insert("H1".into(), x + number(j, "htx"));
        v.insert("H2".into(), y + number(j, "hty"));
        v.insert("H3".into(), from + number(j, "headAngle"));
        v.insert("S1".into(), v["S1"] - angle);
        if self.arm {
            v.insert("R2".into(), v["R2"] - angle);
        } else {
            let (x, y) = rot(number(j, "dax") - v["R1"], v["R2"] - number(j, "day"));
            v.insert("R1".into(), -x + number(j, "dax"));
            v.insert("R2".into(), y + number(j, "day"));
        }
        v
    }
    fn set_pose(&self, x: Pose) -> Design {
        let mut d = self.design.clone();
        let g = &mut d.g;
        let [h, reach, drop, seat, c] = x;
        g.head_angle = h / 10.;
        g.drop = drop;
        g.chainstay = c;
        g.seat_angle = seat / 10.;
        g.front_x =
            reach + (g.head_length + self.axial) * cos(g.head_angle) + g.rake * sin(g.head_angle);
        d
    }
    // Algebraic projection for the iterative fit. Final readings always
    // come from shop_tools::fixture, including warnings and scale limits.
    fn predict(&self, x: Pose) -> Result<Readings, String> {
        let g = &self.design.g;
        let j = self.jig;
        let [a, reach, drop, b, c] = x;
        let h = a / 10.;
        let seat = b / 10.;
        if !(30.0..=115.).contains(&h)
            || !(30.0..=115.).contains(&seat)
            || c <= drop.abs()
            || reach <= 0.
            || x.iter().any(|q| !q.is_finite())
        {
            return Err("The measurements would put this frame outside its geometry range.".into());
        }
        let f = forward(h);
        let u = up(h);
        let rear = xy(-leg(c, drop), drop);
        let stack = drop + (g.front_dia - g.rear_dia) / 2. + (self.axial + g.head_length) * u.y
            - g.rake * f.y;
        let face = match j["face"].as_str() {
            Some("top") => g.head_length,
            Some("middle") => g.head_length / 2.,
            _ => 0.,
        };
        let head = xy(reach, stack) - u * (g.head_length - face + number(j, "extension"))
            + f * number(j, "normal");
        let (hx, hy, rx, ry, st) = if self.vertical {
            (
                head.dot(f),
                head.dot(u),
                -rear.dot(f),
                rear.dot(u),
                seat - h + number(j, "diff"),
            )
        } else {
            (
                head.x,
                head.y,
                -rear.x,
                rear.y,
                seat + number(j, "seatAngle"),
            )
        };
        let (r1, r2) = if self.arm {
            (
                c + number(j, "arm"),
                ry.atan2(rx).to_degrees() + number(j, "armAngle"),
            )
        } else {
            (rx + number(j, "dax"), ry + number(j, "day"))
        };
        let mut v: Readings = [
            ("H1", hx + number(j, "htx")),
            ("H2", hy + number(j, "hty")),
            ("H3", h + number(j, "headAngle")),
            ("R1", r1),
            ("R2", r2),
            ("S1", st),
            (
                "S2",
                self.observed
                    .get("S2")
                    .copied()
                    .unwrap_or(self.nominal["S2"]),
            ),
            ("reach", reach),
            ("stack", stack),
            ("drop", drop),
            ("seatAngle", seat),
            ("headAngle", h),
            ("chainstay", c),
            ("headLength", g.head_length),
            ("seatCT", g.seat_length),
            ("bbHeight", g.rear_dia / 2. - drop),
            ("chainX", -rear.x),
        ]
        .into_iter()
        .map(|(k, n)| (k.to_owned(), n))
        .collect();
        if self.tubes {
            let d = self.set_pose(x);
            let s = solve::with_parts(&d, &self.source["hardware"]["choices"])?;
            spans(&d, &s, &mut v);
        }
        Ok(self.clamped(v))
    }
    // Preserve the tolerance ratio when combining measurements, while
    // keeping both scales well conditioned, including 0.0001 mm vs 1°.
    fn weight(&self, key: &str) -> f64 {
        let unit = (self.mm * self.degrees * 10.).sqrt();
        unit / if self.angular(key) {
            self.degrees
        } else {
            self.mm
        }
    }
    fn error(&self, x: Pose) -> Result<Vec<f64>, String> {
        let v = self.predict(x)?;
        let mut e = Vec::new();
        for (k, target) in &self.observed {
            let actual = v.get(k).ok_or_else(|| {
                format!("{k} is unavailable for this fit. Check the member and both end contours.")
            })?;
            e.push((actual - target) * self.weight(k));
        }
        // Inspection must not bias measured angles back towards the
        // design, even with very different linear and angular tolerances.
        if !self.audit {
            let prior = 0.001 * self.weight("reach").min(self.weight("headAngle") / 10.);
            for (val, refval) in x.iter().zip(self.base) {
                e.push((val - refval) * prior);
            }
            e.push((v["stack"] - self.nominal["stack"]) * prior);
        }
        Ok(e)
    }
    fn jacobian(&self, x: Pose, e: &[f64], fixed: [bool; 5]) -> Result<Vec<Pose>, String> {
        let mut j = vec![[0.; 5]; e.len()];
        for i in 0..5 {
            if fixed[i] {
                continue;
            }
            let mut next = x;
            let mut step = 0.001;
            next[i] += step;
            let col = self.error(next).or_else(|_| {
                step = -step;
                next[i] = x[i] + step;
                self.error(next)
            })?;
            for (row, (a, b)) in j.iter_mut().zip(col.iter().zip(e)) {
                row[i] = (a - b) / step
            }
        }
        Ok(j)
    }
    fn trial(&self, policy: &str) -> Result<(Pose, usize), String> {
        let mut x = self.base;
        let mut fixed = [false; 5];
        for (i, k) in AXES.iter().enumerate() {
            // Holds on the design are exact. A conflicting reading must
            // remain visible as a residual on that option.
            fixed[i] = policy == *k || i == 4 && !self.free_rear;
            if !fixed[i]
                && let Some(v) = self.observed.get(*k)
            {
                x[i] = v * if self.angular(k) { 10. } else { 1. }
            }
        }
        let mut e = self.error(x)?;
        let mut lambda = 1e-8;
        for _ in 0..22 {
            let j = self.jacobian(x, &e, fixed)?;
            let mut accepted = false;
            for _ in 0..8 {
                let delta = step(&j, &e, lambda);
                let next = std::array::from_fn(|i| x[i] + delta[i]);
                if let Ok(test) = self.error(next)
                    && norm(&test) < norm(&e)
                {
                    x = next;
                    e = test;
                    lambda = (lambda * 0.15).max(1e-11);
                    accepted = true;
                    if norm(&delta) < 1e-12 {
                        accepted = false;
                    }
                    break;
                }
                if norm(&delta) < 1e-12 {
                    break;
                }
                lambda *= 20.;
            }
            if !accepted {
                break;
            }
        }
        let rank = if self.audit {
            let mut j = self.jacobian(x, &e, [false; 5])?;
            // Independence depends on geometry, not how the user weights
            // errors. Remove those weights before checking rank.
            for (row, key) in j.iter_mut().zip(self.observed.keys()) {
                let scale = self.weight(key);
                for v in row {
                    *v /= scale;
                }
            }
            rank(&j)
        } else {
            0
        };
        Ok((x, rank))
    }
    fn result(&self, policy: &str, copy: bool) -> Result<Value, String> {
        let (x, rank) = self.trial(policy)?;
        let d = self.set_pose(x);
        let mut doc = self.source.clone();
        // The source, including a locked frame and its ride configurations,
        // is never written back. The trial contains only the active build.
        doc.as_object_mut().unwrap().remove("setups");
        doc["design"] = json!(d);
        doc["version"] = json!(d.version());
        let suffix = if self.audit { "as built" } else { "fit trial" };
        doc["name"] = json!(format!(
            "{} - {suffix}",
            self.source["name"]
                .as_str()
                .unwrap_or("Frame")
                .chars()
                .take(72)
                .collect::<String>()
        ));
        let mut doc = project::normalize(doc)?;
        let solved = project::solve_doc(&doc)?;
        let sheet = shop_tools::fixture(&doc, &json!({"jig":self.jig}))?;
        let values = report(&d, &solved, &sheet);
        let measured_pose = self.clamped(values.clone());
        let mut residuals = json!({});
        let mut holds = vec![];
        // Full local rank alone cannot distinguish BB rise from BB drop
        // when only the diagonal and horizontal rear dimensions are known.
        let ambiguous_drop = self.audit && rank == 5 && x[2].abs() > 1e-6 && {
            let mut other = x;
            other[2] = -x[2];
            self.predict(other).is_ok_and(|alternate| {
                self.observed.keys().all(|k| {
                    alternate
                        .get(k)
                        .zip(measured_pose.get(k))
                        .is_some_and(|(a, b)| (a - b).abs() < 1e-6)
                })
            })
        };
        if ambiguous_drop {
            holds.push("BB rise and drop both fit. Record signed BB drop or BB height.".into());
        }
        if self.audit && rank < 5 {
            holds.push(format!("{} more independent measurement(s) needed. Record the head, seat and both rear scales.",5-rank));
        }
        // A clamped measurement can be out of range even when the
        // recommended setting in the riding position is in range.
        for row in sheet["readings"].as_array().unwrap() {
            let code = row["code"].as_str().unwrap();
            let key = row["key"].as_str().unwrap();
            let range = &self.jig["range"][key];
            if let Some(&raw) = self.observed.get(code)
                && (range["lo"].as_f64().is_some_and(|lo| raw < lo - 1e-6)
                    || range["hi"].as_f64().is_some_and(|hi| raw > hi + 1e-6))
            {
                holds.push(format!(
                    "Recheck {code} · entered reading outside scale range"
                ))
            }
        }
        for (k, target) in &self.observed {
            let actual = measured_pose.get(k).ok_or_else(|| {
                format!("Check {k}. That measurement cannot be resolved on this frame.")
            })?;
            let residual = actual - target;
            let limit = if self.angular(k) {
                self.degrees
            } else {
                self.mm
            };
            if residual.abs() > limit + 1e-7 {
                holds.push(format!("Recheck {k} · outside tolerance"))
            }
            residuals[k] = json!(residual);
        }
        let errors = solved
            .issues
            .iter()
            .filter(|i| i.level == "error")
            .map(|i| &i.text)
            .collect::<Vec<_>>();
        if !errors.is_empty() {
            holds.push("Resolve the frame errors before saving this trial.".into())
        }
        if !self.audit && sheet["warnings"].as_array().is_some_and(|w| !w.is_empty()) {
            holds.push("Check fixture limits and spacers before setting up.".into())
        }
        let mut warnings = sheet["warnings"].as_array().unwrap().clone();
        warnings.extend(
            solved
                .issues
                .iter()
                .filter(|i| i.level != "error")
                .map(|i| json!(i.text)),
        );
        let mut r = json!({"policy":policy,"values":values,"residuals":residuals,"holds":holds,"errors":errors,
            "rank":rank,"warnings":warnings,"checks":solved.issues.len(),"ok":holds.is_empty()});
        if self.audit && (rank < 5 || ambiguous_drop) {
            // Do not pass assumed design coordinates to an inspection consumer.
            r.as_object_mut().unwrap().remove("values");
        }
        if copy && holds.is_empty() {
            let notes = doc["notes"].as_str().unwrap_or("");
            let entry = format!(
                "{}\n{} · {} · {} · entered values in mm and degrees\n{}\n{} · {} · {}",
                notes,
                suffix,
                sheet["fixture"].as_str().unwrap_or("Fixture"),
                policy,
                serde_json::to_string(&self.observed).unwrap(),
                if self.vertical {
                    "Head vertical"
                } else if self.clamped_angle.is_some() {
                    "As clamped at H3"
                } else {
                    "From level"
                },
                self.jig["face"].as_str().unwrap_or("bottom"),
                if self.free_rear {
                    "Rear center variable"
                } else {
                    "Rear center held"
                }
            );
            doc["notes"] = json!(entry.trim());
            r["doc"] = project::normalize(doc)?;
        }
        Ok(r)
    }
}

fn norm(e: &[f64]) -> f64 {
    e.iter().map(|x| x * x).sum()
}

// Small damped least squares system with partial pivoting. Damping keeps
// redundant readings and unobserved axes well behaved during iteration.
fn step(j: &[Pose], e: &[f64], damping: f64) -> Pose {
    let mut a = [[0.; 6]; 5];
    for i in 0..5 {
        for (r, d) in j.iter().zip(e) {
            for k in 0..5 {
                a[i][k] += r[i] * r[k]
            }
            a[i][5] -= r[i] * d;
        }
        a[i][i] += damping;
    }
    for i in 0..5 {
        let pivot = (i..5)
            .max_by(|&p, &q| a[p][i].abs().total_cmp(&a[q][i].abs()))
            .unwrap();
        a.swap(i, pivot);
        let divisor = a[i][i];
        for k in i..6 {
            a[i][k] /= divisor
        }
        for p in 0..5 {
            if p == i {
                continue;
            }
            let w = a[p][i];
            for k in i..6 {
                a[p][k] -= w * a[i][k]
            }
        }
    }
    a.map(|row| row[5])
}
fn rank(rows: &[Pose]) -> usize {
    let mut basis = Vec::<Pose>::new();
    for r in rows {
        let mut v = *r;
        for u in &basis {
            let k: f64 = v.iter().zip(u).map(|(x, y)| x * y).sum();
            for i in 0..5 {
                v[i] -= k * u[i]
            }
        }
        let size = norm(&v).sqrt();
        if size > 1e-5 {
            basis.push(v.map(|n| n / size))
        }
        if basis.len() == 5 {
            break;
        }
    }
    basis.len()
}

pub fn study(args: &Value) -> Result<Value, String> {
    let doc = project::normalize(args["doc"].clone())?;
    let mut d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    if d.linkage.is_some() {
        return Err(
            "Use a rigid rear triangle. Moving rear axles need a separate pivot inspection.".into(),
        );
    }
    let j = &args["jig"];
    workshop::check_jig(j)?;
    let sheet = shop_tools::fixture(&doc, &json!({"jig":j}))?;
    let style = &workshop::FIXTURES[sheet["system"].as_str().unwrap()];
    let vertical = style["mode"] == "head";
    let arm = style["mode"] == "arm";
    let s = project::solve_doc(&doc)?;
    let nominal = report(&d, &s, &sheet);
    let obs: Readings = serde_json::from_value(args["readings"].clone())
        .map_err(|_| "Enter signed readings as numbers in mm and degrees.")?;
    let stage = args["stage"].as_str().unwrap_or("loose");
    if !matches!(stage, "loose" | "front" | "complete") {
        return Err("Choose the build stage.".into());
    }
    if obs.is_empty() {
        return Err("Enter at least one actual measurement.".into());
    }
    for (k, v) in &obs {
        if !nominal.contains_key(k)
            || !k.contains('.')
                && !matches!(
                    k.as_str(),
                    "H1" | "H2"
                        | "H3"
                        | "S1"
                        | "S2"
                        | "R1"
                        | "R2"
                        | "reach"
                        | "stack"
                        | "headAngle"
                        | "seatAngle"
                        | "drop"
                        | "chainstay"
                        | "headLength"
                        | "seatCT"
                        | "chainX"
                        | "bbHeight"
                )
        {
            return Err(format!(
                "Unknown or unavailable measurement {k}. Check the selected fixture, tube and miter ends."
            ));
        }
        if !v.is_finite()
            || v.abs() > 5000.
            || ((k.contains('.')
                || matches!(
                    k.as_str(),
                    "headLength" | "seatCT" | "reach" | "chainstay" | "chainX" | "stack"
                ))
                && *v <= 0.)
            || (matches!(k.as_str(), "headAngle" | "seatAngle") && !(30.0..=115.).contains(v))
        {
            return Err(format!("Check the value for {k}."));
        }
    }
    let audit = stage == "complete";
    if stage == "front" {
        for k in ["H1", "H2", "S1", "H3"] {
            if !(k == "H3" && vertical || obs.contains_key(k)) {
                return Err(format!(
                    "Record {k} to fix the welded front triangle. Use the design reading if you have verified it."
                ));
            }
        }
    }
    // Absolute scales on an unlevel jig do not identify the angle of
    // clamping. Without H3 we can solve the wrong frame with zero residual.
    // S2 and an arm's R1 are distances unchanged by a rotation about the BB.
    if audit
        && !vertical
        && args["levelDatum"] != true
        && !obs.contains_key("H3")
        && obs
            .keys()
            .any(|k| matches!(k.as_str(), "H1" | "H2" | "S1" | "R2") || !arm && k == "R1")
    {
        return Err(
            "Enter the clamped H3 setting or confirm the fixture was measured from level.".into(),
        );
    }
    let tol = |k: &str, default: f64, max: f64| -> Result<f64, String> {
        let Some(n) = args.get(k) else {
            return Ok(default);
        };
        n.as_f64()
            .filter(|v| (0.0001..=max).contains(v))
            .ok_or_else(|| format!("Check the tolerance for {k}."))
    };
    let m = &s.m;
    let g = &mut d.g;
    // Retain actual tube endpoints across edge, saddle, BB and front
    // constraint modes. The trial uses the same fork, tires and sag.
    g.front_mode = "horizontal".into();
    g.bb_mode = "drop".into();
    g.rear_mode = "length".into();
    g.saddle_mode = "polar".into();
    g.saddle_height = m["saddleHeight"];
    g.seat_mode = "ct".into();
    g.seat_length = obs.get("seatCT").copied().unwrap_or(m["seatCT"]);
    g.head_length = obs.get("headLength").copied().unwrap_or(m["headLength"]);
    g.seat_offset =
        m["seatOffset"] + obs.get("S2").copied().unwrap_or(nominal["S2"]) - nominal["S2"];
    g.ext_mode = "center".into();
    g.seat_ext = m["seatExt"];
    g.upper_ext = m["upperExt"];
    g.lower_ext = m["lowerExt"];
    let axial = m["forkSagged"] + g.lower_stack;
    let tubes = obs.keys().any(|k| k.contains('.'));
    let free_rear = audit
        || args["freeRear"] == true
        || obs.contains_key("chainstay")
        || obs.contains_key("chainX")
        || obs.contains_key("R1") && (!vertical || obs.contains_key("R2"));
    let clamped_angle = if !vertical && stage != "loose" && args["levelDatum"] != true {
        obs.get("H3").map(|a| a - number(j, "headAngle"))
    } else {
        None
    };
    if clamped_angle.is_some_and(|a| !(30.0..=115.).contains(&a)) {
        return Err("Check the H3 reading and angle correction.".into());
    }
    let fit = Fit {
        clamped_angle,
        design: d,
        source: &doc,
        jig: j,
        observed: obs,
        nominal,
        base: pose(&s),
        axial,
        vertical,
        arm,
        tubes,
        free_rear,
        audit,
        mm: tol("tolerance", 0.15, 5.)?,
        degrees: tol("angleTolerance", 0.03, 1.)?,
    };
    let choices = if audit {
        vec!["actual"]
    } else {
        vec!["headAngle", "drop", "reach", "closest"]
    };
    let want = args["copy"].as_str();
    if let Some(k) = want
        && !choices.contains(&k)
    {
        return Err("Select a valid trial to copy.".into());
    }
    let mut trials = vec![];
    for policy in choices {
        if want.is_some_and(|k| k != policy) {
            continue;
        }
        trials.push(fit.result(policy, want.is_some()).unwrap_or_else(
            |e| json!({"policy":policy,"ok":false,"holds":[e],"warnings":[],"errors":[]}),
        ));
    }
    Ok(
        json!({"nominal":fit.nominal,"trials":trials,"freeRear":free_rear,"stage":stage,"fixture":sheet["fixture"],"clampedAngle":clamped_angle}),
    )
}
