//! A cut blank cannot be aligned to its chord. Reconstruct in the unchanged
//! receiver frame, then solve the final bend tangent through the other datum.
use super::*;
use crate::miter::{self, Pattern};

const EPS: f64 = 1e-6;

pub(super) struct Fixed {
    pub end: String,
    pub original: Pattern,
    pub grip: f64,
}

impl Fixed {
    pub fn read(
        args: &Value,
        d: &Design,
        s: &crate::model::Solved,
        id: &str,
        sc: &Value,
    ) -> Result<Option<Self>, String> {
        if args["protected"].is_null() {
            return Ok(None);
        }
        let end = args["protected"]
            .as_str()
            .filter(|v| matches!(*v, "A" | "B"))
            .ok_or("Choose one protected end, A or B.")?;
        if sc["from"] != end || sc["fromTips"] != true || n(sc, "lead") != 0. {
            return Err(format!(
                "Feed from the finished end {end}. Measure from its longest tip with zero lead."
            ));
        }
        let p=miter::pattern(d,s,id,end=="B",720)
            .filter(|p|p.issue.is_none()&&!p.points.is_empty())
            .ok_or_else(||format!("End {end} needs a resolved miter. A joint datum alone cannot locate a finished cut."))?;
        let grip = args["grip"].as_f64().unwrap_or(0.);
        if !(0.0..=2000.).contains(&grip) {
            return Err("Check the required straight for gripping the blank.".into());
        }
        Ok(Some(Self {
            end: end.into(),
            original: p,
            grip,
        }))
    }
    pub fn check(
        &self,
        d: &Design,
        s: &crate::model::Solved,
        id: &str,
        rig: &Setup,
        steps: &[Move],
        done: usize,
        holds: &mut Vec<String>,
    ) -> Value {
        let old = &self.original;
        let b = self.end == "B";
        let m = &s.tubes[id];
        let (point, axis) = if b {
            (m.b, -m.end_dir())
        } else {
            (m.a, m.start_dir())
        };
        let depth = old.hi - old.lo;
        let clean = steps[0].mark - depth;
        let cut = miter::pattern(d, s, id, b, 720);
        let drift = cut
            .as_ref()
            .filter(|p| {
                p.issue.is_none()
                    && p.into == old.into
                    && p.points.len() == old.points.len()
                    && p.source == old.source
            })
            .map(|p| {
                p.points
                    .iter()
                    .zip(&old.points)
                    .map(|(a, b)| (a[0] - b[0]).hypot(a[1] - b[1]))
                    .fold(0.0, f64::max)
            });
        if point.distance(rig.start) > EPS
            || axis.angle_to(rig.axis) > EPS
            || !drift.is_some_and(|d| d <= EPS)
        {
            holds.push(format!("The new contour or joint frame differs from finished end {}. Keep the original miter.",self.end))
        }
        if clean <= EPS {
            holds.push(
                "The finished miter reaches the first arc. Check the deepest point of the cut."
                    .into(),
            );
        }
        let mut available = Vec::new();
        if done < steps.len() && self.grip <= 0. {
            holds.push(
                "Enter the straight length required on each side of an unbent arc for your grip."
                    .into(),
            );
        }
        for i in done..steps.len() {
            let previous = steps[i - 1];
            let before =
                steps[i].mark - previous.mark - previous.turn.to_radians() * previous.radius;
            let next = steps.get(i + 1).map(|r| r.mark).unwrap_or(rig.blank);
            let after = next - steps[i].mark - steps[i].turn.to_radians() * steps[i].radius;
            if before + EPS < self.grip || after + EPS < self.grip {
                holds.push(format!(
                    "Bend {} has insufficient straight stock for the required grip.",
                    i + 1
                ));
            }
            available.push(json!({"bend":i+1,"before":before,"after":after}));
        }
        let opposite = if b { &m.target_a } else { &m.target_b };
        let angle = if b { m.a_angle } else { m.b_angle };
        let remaining_depth = if b {
            m.stock_plan.deep_a - m.trim_a
        } else {
            m.stock_plan.deep_b - m.trim_b
        };
        json!({"end":self.end,"receiver":old.into,"profileDelta":drift,
          "cropA":(d.tubes[id].raw_butts||!d.tubes[id].sections.is_empty()).then_some(m.stock_plan.crop_a),"depth":depth,"straight":clean,"required":self.grip,"available":available,
          "otherReceiver":opposite,"otherAngle":angle,"otherDepth":remaining_depth})
    }
}

impl Setup {
    /// The target in the final bend plane has components x along the incoming
    /// tangent and y towards the bend center, relative to the start mark.
    /// A circle of radius r can reach it on a forward tangent of length
    /// sqrt(x² + (y-r)² - r²). The half-angle formula avoids cancellation.
    fn close_arc(&self, prefix: &Path, mark: f64, plan: Move) -> Option<Move> {
        if mark + EPS < prefix.finish {
            return None;
        }
        let f = prefix.tangent;
        let to = self.target - prefix.tail - f * (mark - prefix.finish);
        let x = f.dot(to);
        let across = to - f * x;
        let y = across.len();
        let d = x * x + y * (y - 2. * plan.radius);
        if d <= 0. || y <= EPS {
            return None;
        }
        let angle = 2. * y.atan2(x + d.sqrt()).to_degrees();
        let phase = form::phase(f, prefix.stripe, across / y);
        let change = wrap(prefix.clock - phase - plan.stock_turn);
        let row = Move {
            mark,
            turn: angle,
            stock_turn: plan.stock_turn + change,
            radius: plan.radius,
        };
        if (angle - plan.turn).abs() > 4. + 1e-8
            || change.abs() > 10. + 1e-8
            || (mark - plan.mark).abs() > 12. + 1e-8
            || validate(&row).is_err()
        {
            return None;
        }
        Some(row)
    }

    fn select_last(
        &self,
        steps: &mut [Move],
        plan: &[Move],
        done: usize,
        grip: f64,
    ) -> Option<f64> {
        let last = steps.len() - 1;
        let prefix = self.path(&steps[..last]).ok()?;
        let desired = plan[last];
        let min = (desired.mark - 12.).max(prefix.finish + grip).max(0.);
        let max = (desired.mark + 12.).min(self.blank - grip);
        if min > max {
            return None;
        }
        let mut best = f64::INFINITY;
        let mut picked = steps[last];
        // Include exact plan, edges and an adaptive series inside the local
        // 24 mm window. The triangle construction is exact at every start.
        let mut sample = |mark: f64, chosen: &mut Move| {
            let Some(row) = self.close_arc(&prefix, mark, desired) else {
                return;
            };
            if row.mark + row.radius * row.turn.to_radians() + grip > self.blank + EPS {
                return;
            }
            steps[last] = row;
            let cost = self.score(steps, plan, done);
            if cost + 1e-12 < best {
                best = cost;
                *chosen = row
            }
        };
        for at in [desired.mark, picked.mark, min, max] {
            sample(at.clamp(min, max), &mut picked)
        }
        for i in 1..96 {
            sample(min + (max - min) * i as f64 / 96., &mut picked)
        }
        for by in [0.1, 0.04, 0.01, 0.004, 0.001, 0.0002] {
            let m = picked.mark;
            for step in [-2., -1., 1., 2.] {
                sample((m + by * step).clamp(min, max), &mut picked)
            }
        }
        steps[last] = picked;
        best.is_finite().then_some(best)
    }

    pub(super) fn lock_miter(
        &self,
        steps: &mut [Move],
        plan: &[Move],
        done: usize,
        grip: f64,
        adjust: bool,
    ) -> Result<(), String> {
        let closes = |p: &Path| {
            let v = self.target - p.tail;
            v.dot(p.tangent) > 0. && v.cross(p.tangent).len() <= EPS
        };
        if self.path(steps).is_ok_and(|p| closes(&p)) {
            return Ok(());
        }
        if adjust && done < steps.len() {
            let initial = steps.to_vec();
            // A first pass frees the intermediate bends to move toward the
            // landing. A second pass imposes closure without rotating the stock.
            self.refine(steps, plan, done);
            let mut best = None;
            for seed in [steps.to_vec(), initial.clone()] {
                let mut candidate = seed;
                for row in done..candidate.len() - 1 {
                    let preceding = candidate[row - 1];
                    let earliest =
                        preceding.mark + preceding.radius * preceding.turn.to_radians() + grip;
                    candidate[row].mark = candidate[row].mark.max(earliest);
                }
                if candidate
                    .iter()
                    .zip(plan)
                    .skip(done)
                    .any(|(r, p)| (r.mark - p.mark).abs() > 12. + EPS)
                {
                    continue;
                }
                if let Some(score) = self.select_last(&mut candidate, plan, done, grip) {
                    if best.is_none_or(|n| n > score) {
                        steps.copy_from_slice(&candidate);
                        best = Some(score)
                    }
                }
            }
            if best.is_some() && self.path(steps).is_ok_and(|p| closes(&p)) {
                return Ok(());
            }
            steps.copy_from_slice(&initial);
        }
        let p = self.path(steps)?;
        let miss = (self.target - p.tail).cross(p.tangent).len();
        let cause = if (self.target - p.tail).dot(p.tangent) <= 0. {
            "The final arc passes the landing."
        } else if done == steps.len() {
            "All bends are already made."
        } else if adjust {
            "No closing trial met the remaining bend, stock and grip limits."
        } else {
            "Try adjusting the remaining bends."
        };
        Err(format!(
            "Fixed miter · the recorded plan misses the landing by {miss:.4} mm. {cause} The finished end cannot be rotated."
        ))
    }
}
