//! Read-only mill orientation for the desktop engine and MCP clients.
//! A change of viewpoint mirrors the clock. Only the difference *after*
//! that change is a roll about the tube. Require both stripes to agree.
use super::{pattern_with_saws, HoleSaw, Pattern, Setup};
use crate::model::{Design, Solved};
use serde_json::{json, Value};

fn delta(a: f64) -> f64 {
    (a + 180.).rem_euclid(360.) - 180.
}
fn clock(a: f64) -> String {
    let m = ((a * 2.).round() as i32).rem_euclid(720);
    format!("{}:{:02}", if m < 60 { 12 } else { m / 60 }, m % 60)
}
fn tilt(s: &Setup) -> &'static str {
    if s.tilt.abs() < 0.005 {
        "level"
    } else if s.rise {
        "up"
    } else {
        "down"
    }
}
fn tool(p: &Pattern, s: &Setup) -> Option<f64> {
    match s.hole_saw? {
        HoleSaw::Exact { diameter } => Some(diameter),
        HoleSaw::Taper { .. } => p.trial.as_ref()?.diameter,
        HoleSaw::Profile => None,
    }
}
fn movement(a: &Setup, b: &Setup, swap: bool) -> Option<Value> {
    let sign = if swap { -1. } else { 1. };
    let angle = delta(b.stripe - sign * a.stripe);
    let second = delta(b.drive - sign * a.drive);
    if delta(angle - second).abs() >= 0.0001 {
        return None;
    }
    let (degrees, direction) = if angle.abs() < 0.005 {
        (0., "none")
    } else if angle.abs() >= 179.995 {
        (180., "either")
    } else {
        (angle.abs(), if angle > 0. { "CW" } else { "CCW" })
    };
    Some(json!({"degrees":degrees,"direction":direction,
        "beforeSingle":clock(sign*a.stripe),"beforeDouble":clock(sign*a.drive)}))
}
fn order(pats: &[Pattern], first: &str, bent: bool, formed: bool) -> Value {
    let mut ordered: Vec<_> = pats.iter().collect();
    ordered.sort_by_key(|p| p.end != first);
    let mut holds = vec![];
    if !formed {
        holds.push("Resolve the tube bends first.".to_owned());
    }
    if pats.is_empty() {
        holds.push("No modeled cutter pass for this tube.".to_owned());
    }
    for p in &ordered {
        if let Some(why) = &p.issue {
            holds.push(format!("{} · {why}", p.end));
        } else if p.setups.is_empty() {
            holds.push(format!("{} · No setup.", p.end));
        } else if p.setups.iter().any(|s| {
            ![s.tilt, s.angle, s.stripe, s.drive]
                .iter()
                .all(|a| a.is_finite())
        }) {
            holds.push(format!("{} · Missing orientation.", p.end));
        }
    }
    let mut result =
        json!({"firstEnd":ordered.first().map(|p| &p.end),"bent":bent,"holds":holds,"steps":[]});
    if !holds.is_empty() {
        return result;
    }
    let mut steps = vec![];
    let mut previous: Option<(&Pattern, &Setup)> = None;
    for p in ordered {
        for (i, s) in p.setups.iter().enumerate() {
            let code = if p.setups.len() == 1 {
                p.end.clone()
            } else {
                format!("{}{}", p.end, i + 1)
            };
            let swap = previous.is_some_and(|(q, _)| q.end != p.end);
            let action = if previous.is_none() {
                "start"
            } else if swap {
                "swap"
            } else {
                "same"
            };
            let mut step = json!({"code":code,"end":p.end,"pass":i+1,"receiver":s.receiver,
                "move":action,"roll":null,"manual":false,"tiltReverses":false,"approximation":p.approximation});
            if let Some(diameter) = tool(p, s) {
                step["single"] = json!(clock(s.stripe));
                step["double"] = json!(clock(s.drive));
                step["tilt"] = json!(tilt(s));
                step["included"] = json!(s.angle.abs());
                step["offSquare"] = json!(s.tilt.abs());
                step["holeSaw"] = json!(diameter);
                if matches!(s.hole_saw, Some(HoleSaw::Taper { .. })) {
                    step["cleanup"] =
                        json!("Effective taper setup. Some handfile cleanup required.");
                }
                if let Some((q, a)) = previous {
                    if tool(q, a).is_none() {
                        step["check"] =
                            json!("Align from the installed marks after the profile cut.");
                    } else {
                        step["tiltReverses"] =
                            json!(tilt(a) != "level" && tilt(s) != "level" && tilt(a) != tilt(s));
                        if swap && bent {
                            step["check"] = json!("Use the installed marks on the local straight. No roll inferred across bends.");
                        } else if let Some(turn) = movement(a, s, swap) {
                            step["roll"] = turn;
                        } else {
                            step["check"] =
                                json!("Stripe positions disagree. Verify the end and view.");
                        }
                    }
                }
            } else {
                step["manual"] = json!(true);
                step["check"] = json!("Profile cut. Check the finished contour against the part.");
            }
            steps.push(step);
            previous = Some((p, s));
        }
    }
    result["steps"] = json!(steps);
    result
}

pub fn read(data: &Design, sol: &Solved, id: &str, args: &Value) -> Result<Value, String> {
    if !crate::project::available(sol, &data.g, id) {
        return Err("This tube is absent.".into());
    }
    let first = match args.get("firstEnd") {
        None => "A",
        Some(v) => v
            .as_str()
            .filter(|s| matches!(*s, "A" | "B"))
            .ok_or("Choose A or B for firstEnd.")?,
    };
    let tube = &sol.tubes[id];
    let bent = !tube.bends.is_empty();
    let pats: Vec<_> = [false, true]
        .into_iter()
        .filter_map(|end| pattern_with_saws(data, sol, id, end, 720, &args["saws"]))
        .collect();
    let rows = pats.iter().map(|p| {
        let ok = p.issue.is_none();
        // A nominal receiver axis is not a cutter setup. Preserve each
        // slot and the contact range without presenting fictitious angles.
        let setups: Vec<_> = p.setups.iter().filter(|_| ok).map(|s| {
            if tool(p,s).is_some() { json!(s) }
            else { json!({"profileOnly":true,"receiver":s.receiver,"holeSaw":s.hole_saw,"shaped":true}) }
        }).collect();
        let instructions: Vec<_> = p.setups.iter().filter(|s| ok && tool(p,s).is_some()).map(|s| {
            let side = match id {
                "fb"|"fbL" => "the blade's paired stripe (with single at 12, pair at 3 viewed from A and at 9 from B)",
                "fc" => "rear",
                "fcL" => "front",
                _ if crate::bridges::is_bridge(id) => "front",
                _ => "drive",
            };
            let part = if bent { "local straight" } else { "free end" };
            format!("Stock right, {part} {}. {:.2} degrees off square, {:.2} included. Single stripe {:.1} degrees CW from 12, double {:.1} degrees CW from 12. Identify the double by {side}.",
                    tilt(s),s.tilt.abs(),s.angle.abs(),s.stripe,s.drive)
        }).collect();
        json!({"end":p.end,"issue":p.issue,"coverage":p.coverage,"approximation":p.approximation,
               "stock":p.stock,"guideId":p.guide_id,"longestTip":ok.then_some(p.lo),"deepestCut":ok.then_some(p.hi),
               "maxGrip":ok.then_some((p.stock.run-p.hi).max(0.)),"splitRequired":p.stock.split(),
               "setups":setups,"trial":p.trial,"instructions":instructions})
    }).collect::<Vec<_>>();
    Ok(
        json!({"tube":id,"ends":rows,"passOrder":order(&pats,first,bent,tube.form_ok),
        "view":"Read into the named end toward free stock. Swap means swing level stock about a vertical axis first. beforeSingle and beforeDouble are the clocks in that view before any extra roll. Roll is null for start or unknown, none is a known zero. Check tilt separately from roll. On bent stock judge the local straight. Verify the current mill sheet, actual markings, offsets and stock independently.",
        "clock":"Hold any end with an issue. Coverage sectors are diagnostic rim intervals in degrees CW looking into that end with the single stripe at 12. fraction is the estimated unflagged share at the datum. Spindle vertical. Positive offset toward operator. Use holeSaw for round size and trial.diameter for a tapered head tube. Trial angle and axis already include taper adjustment and backoff. A profileOnly setup has no spindle angles. Use the finished outline. Some handfile cleanup required on a taper."}),
    )
}
