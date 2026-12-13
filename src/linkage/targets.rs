//! Bounded, reproducible local search. No optimizer writes a project.
use super::{
    forces::{Bike, Forces},
    motion::Mechanism,
    *,
};
use crate::model::Solved;
use serde_json::{Value, json};

#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Goal {
    target: f64,
    tolerance: f64,
}

pub fn search(d: &Design, s: &Solved, args: &Value) -> Result<Value> {
    let a = setup(d)?;
    let point = args["point"].as_str().ok_or("Select a free pivot.")?;
    check(
        point != "R" && a.nodes().iter().any(|k| KEYS[*k] == point),
        "Pick a linkage hard point. Set axle geometry separately.",
    )?;
    if a.locks.contains(point) || a.lengths.keys().any(|id| id.contains(point)) {
        return Err(format!(
            "{point} is locked by a point or distance constraint. Select an unconstrained point."
        ));
    }
    let goals: BTreeMap<String, Goal> = serde_json::from_value(args["goals"].clone())
        .map_err(|_| "Give each target a value and a tolerance.")?;
    check(
        !goals.is_empty()
            && goals.iter().all(|(k, v)| {
                matches!(
                    k.as_str(),
                    "travel" | "progression" | "squat" | "rise" | "kick" | "mean" | "rearward"
                ) && v.tolerance >= 0.001
                    && v.tolerance < 1e5
                    && v.target.abs() <= 1e5
            }),
        "Use positive tolerances for travel, mean, progression, squat, rise, kick or rearward travel.",
    )?;
    let radius = args["radius"].as_f64().unwrap_or(5.);
    validate_number(radius, 0.1, 50., "search radius")?;
    let n = args["steps"].as_u64().unwrap_or(3);
    check((1..=8).contains(&n), "Use 1 to 8 search steps per side.")?;
    let axis = args["axis"].as_str().unwrap_or("xy");
    check(matches!(axis, "x" | "y" | "xy"), "Choose x, y or xy.")?;
    let min = args["minimum"].as_f64();
    if let Some(v) = min {
        validate_number(v, 0., 150., "minimum sampled clearance")?
    }
    let origin = v(a.points[point]);
    let bike = Bike::from(d, s);
    let mut eligible = vec![];
    let mut attempts = 0;
    let mut invalid = 0;
    let n = n as i32;
    let direction = |k| if k { 0..=0 } else { -n..=n };
    for x in direction(axis == "y") {
        for y in direction(axis == "x") {
            attempts += 1;
            let location = origin + xy(x as f64, y as f64) * (radius / n as f64);
            let mut candidate = a.clone();
            candidate.points.insert(point.into(), pair(location));
            let evaluate = || -> Result<Value> {
                let m = Mechanism::new(&candidate, s.p["rear"])?;
                let states = m.positions(401)?;
                let (top, bottom) = (states[0], states[400]);
                let force = Forces::new(&candidate, bike, &m.base)?;
                let sag = m.at(m.stroke * a.sag / 100.)?;
                let data = force.compute(
                    &sag,
                    &bike.ground(sag.p[R], bike.fork_at(a, sag.compression))?,
                    a.cog,
                )?;
                let rearward = states
                    .iter()
                    .map(|q| m.base[R].x - q.p[R].x)
                    .fold(0., f64::max);
                Ok(
                    json!({"travel":bottom.travel,"mean":bottom.travel/a.stroke,"progression":100.*(1.-bottom.vel[R].y/top.vel[R].y),
            "rearward":rearward,"squat":data.drive.as_ref().and_then(|r|r.squat),"rise":data.rise,"kick":data.drive.and_then(|r|r.kick)}),
                )
            };
            let Ok(metrics) = evaluate() else {
                invalid += 1;
                continue;
            };
            let mut loss = 0.;
            let mut pass = true;
            for (k, g) in &goals {
                let Some(y) = metrics[k].as_f64() else {
                    pass = false;
                    invalid += 1;
                    break;
                };
                let err = (y - g.target).abs() / g.tolerance;
                if err > 1. + 1e-10 {
                    pass = false;
                    break;
                }
                loss += err * err;
            }
            if pass {
                eligible.push((loss, location, metrics, candidate))
            }
        }
    }
    eligible.sort_by(|(x, a, ..), (y, b, ..)| {
        x.total_cmp(y)
            .then(a.distance(origin).total_cmp(&b.distance(origin)))
    });
    let mut trials = vec![];
    let mut checked = 0;
    let mut skipped = 0;
    for (score, position, metrics, assembly) in &eligible {
        if trials.len() == 3 {
            break;
        }
        let m = Mechanism::new(assembly, s.p["rear"])?;
        let gaps = clearance::evaluate(d, s, &m)?;
        checked += 1;
        let worst = gaps.first();
        if let Some(limit) = min {
            if worst.is_none_or(|row| row.value < limit) {
                skipped += 1;
                continue;
            }
        }
        let holds = hardware::report(assembly, &m.base, d.g.hub_width)["holds"].clone();
        let eye = m.eye;
        trials.push(json!({"point":point,"to":pair(*position),"distance":position.distance(origin),"metrics":metrics,"score":score,"eye":eye,
       "patch":{"linkage":{"points":{(point):pair(*position)}}},"worst":worst,"holds":holds}));
    }
    Ok(
        json!({"trials":trials,"attempts":attempts,"invalid":invalid,"within":eligible.len(),"gapChecks":checked,"gapRejects":skipped}),
    )
}
