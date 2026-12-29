//! Reconstruct an already bent blank from actual bender marks. Only the
//! unbent suffix may change. A completed feed-end miter locks the part.
mod fixed;
use crate::{
    form,
    math::{V, leg},
    model::{Bend, Design, Member},
    project, shop,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

#[derive(Copy, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Move {
    mark: f64,
    turn: f64,
    stock_turn: f64,
    radius: f64,
}
struct Path {
    corners: Vec<V>,
    tail: V,
    tangent: V,
    stripe: V,
    clock: f64,
    finish: f64,
}
struct Setup {
    axis: V,
    stripe: V,
    start: V,
    target: V,
    datum: f64,
    clock: f64,
    final_dir: V,
    target_trim: f64,
    blank: f64,
}
fn n(v: &Value, k: &str) -> f64 {
    v[k].as_f64().unwrap_or(0.)
}
fn validate(m: &Move) -> Result<(), String> {
    if !(0.0..=5000.).contains(&m.mark)
        || !(0.1..=165.).contains(&m.turn)
        || m.stock_turn.abs() > 360.
        || !(1.0..=20000.).contains(&m.radius)
    {
        return Err(
            "Check the bend start, finished angle, signed stock turn and centerline radius.".into(),
        );
    }
    Ok(())
}
impl Setup {
    fn path(&self, steps: &[Move]) -> Result<Path, String> {
        let mut p = self.start - self.axis * self.datum;
        let mut f = self.axis;
        let mut line = self.stripe;
        let mut clock = self.clock;
        let mut finish = 0.;
        let mut corners = vec![];
        for (i, row) in steps.iter().enumerate() {
            validate(row)?;
            if row.mark < finish - 1e-6 {
                return Err(format!(
                    "Bend {} starts inside a completed arc. Check the start or increase the remaining feed.",
                    i + 1
                ));
            }
            p = p + f * (row.mark - finish);
            clock -= row.stock_turn;
            let normal = form::rotate(line, f, clock.to_radians());
            let axis = f.cross(normal).norm();
            let a = row.turn.to_radians();
            let next = form::rotate(f, axis, a).norm();
            let off = row.radius * (a / 2.).tan();
            corners.push(p + f * off);
            p = p + (f + next) * off;
            line = form::rotate(line, axis, a).norm();
            f = next;
            finish = row.mark + row.radius * a;
        }
        Ok(Path {
            corners,
            tail: p,
            tangent: f,
            stripe: line,
            clock,
            finish,
        })
    }
    fn score(&self, steps: &[Move], plan: &[Move], completed: usize) -> f64 {
        let Ok(path) = self.path(steps) else {
            return f64::INFINITY;
        };
        let to = self.target - path.tail;
        let run = to.dot(path.tangent);
        let miss = to - path.tangent * run;
        // Run reaches the joint datum, not the end of the blank. A
        // perfectly bent tube may finish well short of that datum at
        // a miter. Estimate with the original far trim here. The final
        // material check below uses the regenerated contour at both ends.
        let shortage = (path.finish + run - self.target_trim - self.blank).max(0.);
        // Keep tangent close to design and avoid excessive changes to a
        // remaining start or rotation. This is a local trial, not a guarantee.
        miss.dot(miss)
            + (path.tangent.angle_to(self.final_dir) * 1.5).powi(2)
            + run.min(0.).powi(2)
            + shortage.powi(2) * 0.2
            + steps
                .iter()
                .zip(plan)
                .skip(completed)
                .map(|(r, p)| {
                    ((r.mark - p.mark) * 0.06).powi(2)
                        + ((r.turn - p.turn) * 0.5).powi(2)
                        + ((r.stock_turn - p.stock_turn) * 0.12).powi(2)
                })
                .sum::<f64>()
    }
    fn refine(&self, steps: &mut [Move], plan: &[Move], done: usize) {
        if steps.len() == done {
            return;
        }
        // If a late completed bend overlaps a planned start, a normal
        // two-millimeter search step may never reach a valid candidate.
        // Seed only the unbent suffix, preserving the original straight
        // where possible within the same 12 mm adjustment window.
        for i in done..steps.len() {
            let end = |row: Move| row.mark + row.turn.to_radians() * row.radius;
            let finish = end(steps[i - 1]);
            if steps[i].mark < finish {
                let gap = (plan[i].mark - end(plan[i - 1])).max(0.);
                steps[i].mark = (finish + gap).min(plan[i].mark + 12.);
            }
        }
        let mut best = self.score(steps, plan, done);
        for scale in [1., 0.5, 0.25, 0.125, 0.0625, 0.03125, 0.015625] {
            for _ in 0..12 {
                let mut changed = false;
                for i in done..steps.len() {
                    for axis in 0..3 {
                        let old = steps[i];
                        let mut keep = old;
                        for sign in [1., -1.] {
                            let mut next = old;
                            let by = scale * sign;
                            let p = plan[i];
                            match axis {
                                0 => {
                                    next.mark =
                                        (old.mark + by * 2.).clamp(p.mark - 12., p.mark + 12.)
                                }
                                1 => {
                                    next.turn =
                                        (old.turn + by * 0.5).clamp(p.turn - 4., p.turn + 4.)
                                }
                                _ => {
                                    next.stock_turn = (old.stock_turn + by)
                                        .clamp(p.stock_turn - 10., p.stock_turn + 10.)
                                }
                            }
                            steps[i] = next;
                            let cost = self.score(steps, plan, done);
                            if cost + 1e-10 < best {
                                best = cost;
                                keep = next;
                                changed = true
                            }
                        }
                        steps[i] = keep;
                    }
                }
                if !changed {
                    break;
                }
            }
        }
    }
    fn deviation(&self, path: &Path) -> Value {
        let to = self.target - path.tail;
        let along = to.dot(path.tangent);
        let gap = path.tangent * along - to;
        json!({"miss":gap.len(),"offset":gap,"tangent":path.tangent.angle_to(self.final_dir),"remaining":self.blank-path.finish,"projectedTail":along})
    }
    fn land(&self, path: &Path) -> Result<(Vec<V>, f64), String> {
        // The prepared stock has no cut ends. Solve its remaining straight
        // so that |start..end| equals the intended joint distance, then
        // rigidly align the chord. This never moves an individual bend.
        let e = self.target - self.start;
        let to = path.tail - self.start;
        let side = to.cross(path.tangent).len();
        if side > e.len() {
            return Err("The measured bends exceed the joint spacing.".into());
        }
        let length = leg(e.len(), side) - to.dot(path.tangent);
        if length < 0. {
            return Err("The last arc projects past the landing. Check the measured feeds.".into());
        }
        let chord = to + path.tangent * length;
        let tilt = chord.angle_to(e);
        if tilt > 25. {
            return Err(
                "The blank would require more than 25 degrees of reorientation. Review the layout."
                    .into(),
            );
        }
        let axis = chord.cross(e).norm();
        let align = |p: &V| self.start + form::rotate(*p - self.start, axis, tilt.to_radians());
        Ok((path.corners.iter().map(align).collect(), tilt))
    }
}
fn settings(m: &Member, sc: &Value, blank: f64) -> Setup {
    let reverse = sc["reverse"] == true;
    let (start, target, axis, last, sign) = if reverse {
        (m.b, m.a, -m.end_dir(), -m.start_dir(), -1.)
    } else {
        (m.a, m.b, m.start_dir(), m.end_dir(), 1.)
    };
    Setup {
        start,
        target,
        axis,
        final_dir: last,
        target_trim: if reverse { m.trim_a } else { m.trim_b },
        stripe: axis.perp().norm() * sign,
        blank,
        clock: n(sc, "dieClock"),
        datum: n(sc, "lead") - n(sc, "trim"),
    }
}
fn wrap(n: f64) -> f64 {
    (n + 180.).rem_euclid(360.) - 180.
}

pub fn preview(args: &Value) -> Result<Value, String> {
    let original = project::normalize(args["doc"].clone())?;
    let id = args["id"]
        .as_str()
        .filter(|k| matches!(*k, "cs" | "csL" | "ss" | "ssL" | "tt" | "dt"))
        .ok_or("Choose a stay, top tube or down tube.")?;
    let d: Design =
        serde_json::from_value(original["design"].clone()).map_err(|e| e.to_string())?;
    if d.linkage.is_some() {
        return Err("Use a rigid rear triangle for this trial.".into());
    }
    let solved = project::solve_doc(&original)?;
    if !project::available(&solved, &d.g, id) {
        return Err("Choose an installed tube.".into());
    }
    let m = &solved.tubes[id];
    let key = if !d.g.asymmetric && id.ends_with('L') {
        &id[..2]
    } else {
        id
    };
    let profile = &d.tubes[key];
    let opts = &args["options"];
    let sc = shop::schedule(m, profile, opts)?;
    if sc["provisional"] == true {
        return Err("Resolve the original end contours before comparing the blank.".into());
    }
    let plan: Vec<Move> = serde_json::from_value(sc["rows"].clone()).map_err(|e| e.to_string())?;
    let actual: Vec<Move> = serde_json::from_value(args["actual"].clone())
        .map_err(|_| "Enter the completed bends, in feed order.")?;
    let done = actual.len();
    if done == 0 || done > plan.len() || plan.len() != profile.bends.len() {
        return Err(
            "Record each bend already made, starting at the feed end. Check for unused bends."
                .into(),
        );
    }
    let blank = args["blank"]
        .as_f64()
        .filter(|n| (1.0..=5000.).contains(n))
        .ok_or("Enter the actual blank length.")?;
    let rig = settings(m, &sc, blank);
    let fixed = fixed::Fixed::read(args, &d, &solved, id, &sc)?;
    if let Some(cut) = &fixed {
        if actual[0].mark <= cut.original.hi - cut.original.lo + 1e-6 {
            return Err(format!(
                "The deepest part of miter {} reaches the first arc. Check the start from the longest tip.",
                cut.end
            ));
        }
    }
    let mut steps = plan.clone();
    steps[..done].copy_from_slice(&actual);
    let prefix = rig.path(&actual)?;
    if prefix.finish > blank + 1e-6 {
        return Err("The measured bend runs beyond the blank. Check the start and radius.".into());
    }
    let before = rig.path(&steps).ok().map(|p| rig.deviation(&p));
    if let Some(cut) = &fixed {
        rig.lock_miter(&mut steps, &plan, done, cut.grip, args["refine"] == true)?
    } else if args["refine"] == true {
        rig.refine(&mut steps, &plan, done)
    }
    let path = rig.path(&steps)?;
    let after = rig.deviation(&path);
    let (mut corners, tilt) = if fixed.is_some() {
        (path.corners.clone(), 0.)
    } else {
        rig.land(&path)?
    };
    let reverse = sc["reverse"] == true;
    if reverse {
        corners.reverse()
    }
    let (e, v, w) = form::bases(id, m.a, m.b);
    let mut list = profile.bends.clone();
    if profile.mode != "feed" {
        list.sort_by(|a, b| a.at.total_cmp(&b.at))
    }
    let mut bends = vec![];
    for (i, corner) in corners.iter().enumerate() {
        let local = *corner - m.a;
        let radius = steps[if reverse { steps.len() - 1 - i } else { i }].radius;
        let die = if (list[i].radius - radius).abs() < 1e-5 {
            list[i].die.clone()
        } else {
            String::new()
        };
        let at = 100. * local.dot(e) / m.chord;
        if !(0.0..100.).contains(&at) || bends.last().is_some_and(|b: &Bend| b.at >= at) {
            return Err(
                "A tangent corner falls outside the span or reverses order. Review the feed."
                    .into(),
            );
        }
        bends.push(Bend {
            at,
            rise: local.dot(v),
            side: local.dot(w),
            radius,
            die,
            straight: 0.,
            angle: 0.,
            roll: 0.,
        })
    }
    let mut patch = json!({"tubes":{(id):{"mode":"points","bends":bends}}});
    if matches!(id, "cs" | "csL" | "ss" | "ssL") && !d.g.asymmetric {
        patch["g"] = json!({"asymmetric":true})
    }
    let mut base = original.clone();
    base.as_object_mut().unwrap().remove("setups");
    base["version"] = json!(d.version());
    let mut doc = project::update(&base, &patch)?;
    let mut s = project::solve_doc(&doc)?;
    // Crop is measured on raw stock from A, including when B is the
    // finished end. Re-anchor the crop in the trial copy so the same
    // physical B section and wall reserve stay under the existing cut.
    if reverse && fixed.is_some() && (profile.raw_butts || !profile.sections.is_empty()) {
        let mut crop = profile.crop;
        for _ in 0..10 {
            let delta = s.tubes[id].stock_plan.crop_b - m.stock_plan.crop_b;
            if delta.abs() < 1e-7
                || crop + delta < 0.
                || crop + delta > profile.stock - profile.loss
            {
                break;
            }
            crop += delta;
            patch["tubes"][id]["crop"] = json!(crop);
            doc = project::update(&base, &patch)?;
            s = project::solve_doc(&doc)?;
        }
    }
    let data: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    let member = &s.tubes[id];
    let t = &data.tubes[id];
    if !member.form_ok
        || member.overrun > 1e-6
        || member.bends.len() != corners.len()
        || member
            .bends
            .iter()
            .zip(&corners)
            .any(|(b, c)| b.corner.distance(*c) > 1e-4)
    {
        return Err(
            "The trial cannot preserve the measured bends between the actual stay landings.".into(),
        );
    }
    let mut holds = vec![];
    let mut review = vec![];
    let protected = fixed
        .as_ref()
        .map(|cut| cut.check(&data, &s, id, &rig, &steps, done, &mut holds));
    if !member.pattern_ok || member.blank <= 0. {
        holds.push("Check the new end contours before fitting this blank.".to_string())
    }
    if !member.stock_plan.stock_ok {
        holds.push("Stock and butt placement need review.".into())
    }
    if member.target_a.is_empty() || member.target_b.is_empty() {
        review.push("An end uses a joint datum. Confirm that landing on the hardware.".to_string())
    }
    for contact in s.stay_joints.iter().filter(|j| j.spec.id == id) {
        holds.extend(contact.holds.iter().cloned())
    }
    for issue in &s.issues {
        if issue.level == "error" {
            holds.push(issue.text.clone())
        } else if issue.area == id || issue.target.as_deref() == Some(id) {
            review.push(issue.text.clone())
        }
    }
    for gap in s
        .gaps
        .iter()
        .filter(|q| q.id == id && matches!(q.kind.as_str(), "arm" | "tire" | "ring"))
    {
        if gap.valid && gap.gap + 1e-6 < d.g.min_gap {
            holds.push(format!(
                "{} clearance {:.2} mm is below target.",
                gap.kind, gap.gap
            ))
        }
    }
    let (from, to) = if reverse {
        (member.trim_b, member.trim_a)
    } else {
        (member.trim_a, member.trim_b)
    };
    let mut lead = rig.datum + from;
    if fixed.is_some() {
        if lead.abs() > 1e-6 {
            holds.push("The trial would require changing the finished tip.".into())
        } else {
            lead = 0.
        }
        if (reverse
            && (t.raw_butts || !t.sections.is_empty())
            && (m.stock_plan.crop_b - member.stock_plan.crop_b).abs() > 1e-5)
            || (m.stock_origin.is_some()
                && (m.stock_origin.unwrap() + if reverse { m.length } else { 0. }
                    - (member.stock_origin.unwrap_or_default()
                        + if reverse { member.length } else { 0. }))
                .abs()
                    > 1e-5)
        {
            holds.push("The trial moves the formed stock or butt reference at the finished end. Check stock placement.".into())
        }
    }
    let end = blank - member.length - rig.datum + to;
    if lead < -1e-5 || end < -1e-5 {
        holds.push("The blank does not cover both new miter tips.".into())
    }
    if path.finish > blank + 1e-5 {
        holds.push("A remaining bend extends beyond the stock.".into())
    }
    let mut machine = vec![Value::Null; steps.len()];
    let mut schedule = Value::Null;
    let mut index = Value::Null;
    if lead >= -1e-5 && end >= -1e-5 && member.pattern_ok {
        let options = json!({"reverse":reverse,"fromTips":true,"lead":lead.max(0.),"extra":end.max(0.),"reserve":n(opts,"reserve"),"dieClock":rig.clock});
        let sc = shop::schedule(member, t, &options)?;
        if sc["stockWarning"] == true
            || sc["cropWarning"] == true
            || matches!(
                sc["placement"]["status"].as_str(),
                Some("reserve" | "overlap" | "move")
            )
        {
            holds.push("Check stock length, butt reserve and crop before continuing.".into())
        }
        // The first stripe may need relabeling after the whole blank is
        // rotated. Later operations must preserve the true relative turns.
        let rows = sc["rows"].as_array().unwrap();
        for (i, (row, step)) in rows.iter().zip(&steps).enumerate() {
            if (n(row, "mark") - step.mark).abs() > 1e-4
                || (n(row, "turn") - step.turn).abs() > 1e-4
                || (i > 0 || fixed.is_some())
                    && wrap(n(row, "stockTurn") - step.stock_turn).abs() > 1e-4
            {
                return Err(
                    "The regenerated schedule disagrees with the measured feed or rotation.".into(),
                );
            }
        }
        index = json!(wrap(n(&rows[0], "stockTurn") - steps[0].stock_turn));
        if index.as_f64().unwrap_or(0.).abs() > 0.01
            && member
                .stations
                .iter()
                .any(|x| (x.h - x.w).abs() > 1e-5 || x.flat_h > 0. || x.flat_w > 0.)
        {
            holds.push("Reindexing this shaped section changes its orientation. Verify the cross section separately.".into());
        }
        if sc["placement"]["status"] == "measure" {
            review.push("Verify stock length, wall transitions and clamping allowance.".into());
        }
        for (i, row) in rows.iter().enumerate().skip(done) {
            let link = &t.bends[row["index"].as_u64().unwrap() as usize].die;
            if link.is_empty() {
                review.push(format!("Bend {} has no linked die. Check tool clearance, springback and straight lengths.",i+1));
            } else if let Some(die) = args["dies"]
                .as_array()
                .and_then(|list| list.iter().find(|d| d["id"] == *link))
            {
                let check = crate::shop_tools::adjusted(die, t, member, &sc, row);
                if let Some(warnings) = check["warnings"].as_array() {
                    for text in warnings {
                        holds.push(format!(
                            "Bend {} · {}",
                            i + 1,
                            text.as_str().unwrap_or("Check die")
                        ))
                    }
                }
                if check["outsideTestAngles"] == true {
                    review.push(format!("Bend {} is outside the test angles.", i + 1))
                }
                machine[i] = check;
            } else {
                holds.push(format!(
                    "Bend {} uses an unavailable die. Check the tooling library.",
                    i + 1
                ))
            }
        }
        schedule = sc;
    }
    let mut result = json!({"protected":protected,"steps":steps,"before":before,"after":after,"tilt":tilt,"newIndexDelta":index,"lead":lead,"end":end,
        "blank":blank,"machine":machine,"completed":done,"schedule":schedule,"holds":holds,"review":review,"ok":holds.is_empty()});
    if args["copy"] == true && holds.is_empty() {
        doc["name"] = json!(format!(
            "{} - {} bend trial",
            original["name"]
                .as_str()
                .unwrap_or("Bike")
                .chars()
                .take(70)
                .collect::<String>(),
            id
        ));
        let instruction = if let Some(cut) = fixed.as_ref() {
            format!(
                "End {} already mitered. Longest tip is zero. Preserve this cut and stripe. Only end {} is uncut. Required grip {:.3} mm.",
                cut.end,
                sc["to"].as_str().unwrap(),
                cut.grip
            )
        } else {
            "Check both ends and re-index before notching.".to_owned()
        };
        doc["notes"] = json!(format!(
            "{}\nBend trial {} from {}, blank {:.3} mm. {} Use tip allowances {:.3} and {:.3} mm. Measured bends in feed order with mm and degrees\n{}",
            original["notes"].as_str().unwrap_or(""),
            id,
            sc["from"].as_str().unwrap(),
            blank,
            instruction,
            lead,
            end,
            serde_json::to_string(&actual).unwrap()
        ));
        result["doc"] = project::normalize(doc)?;
    }
    Ok(result)
}
