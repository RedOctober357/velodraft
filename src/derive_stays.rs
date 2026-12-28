//! Layout-only inverse design for hardtail stays. A chord-relative corner
//! search is deliberately separated from the exact frame and tooling checks.
//! The only edit we can propose is a bend list on one existing profile.
use crate::{
    clearance::Contact,
    form,
    model::{Bend, Design, Member, Profile, Solved},
    project, setups, shop, shop_tools,
};
use serde_json::{json, Value};

type Result<T> = std::result::Result<T, String>;
const EPS: f64 = 1e-6;
const LIMIT: usize = 5;
fn num(a: &Value, key: &str, default: f64, min: f64, max: f64) -> Result<f64> {
    let n = match a.get(key) {
        Some(v) => v.as_f64(),
        None => Some(default),
    };
    n.filter(|x| (min..=max).contains(x))
        .ok_or_else(|| format!("Choose {key} from {min} to {max}."))
}
fn n(a: &Value, key: &str) -> f64 {
    a[key].as_f64().unwrap_or_default()
}
fn label(id: &str) -> &'static str {
    if id.ends_with('L') {
        "Non-drive"
    } else {
        "Drive"
    }
}
fn ends(m: &Member) -> [f64; 2] {
    [
        m.bends.first().map_or(m.length, |b| b.run),
        m.bends
            .last()
            .map_or(m.length, |b| m.length - b.run - b.arc),
    ]
}
struct Targets {
    tire: f64,
    ring: f64,
    arm: f64,
    end: f64,
    between: f64,
    max_turn: f64,
    lift: f64,
    count: usize,
}
impl Targets {
    fn gap(&self, k: &str) -> f64 {
        match k {
            "tire" => self.tire,
            "arm" => self.arm,
            _ => self.ring,
        }
    }
}
struct Hand<'a> {
    id: &'static str,
    base: &'a Member,
    gaps: Vec<&'a Contact>,
}
struct Search<'a> {
    d: &'a Design,
    doc: &'a Value,
    key: &'static str,
    hands: Vec<Hand<'a>>,
    opts: Value,
    goals: Targets,
}
#[derive(Clone)]
struct Tool<'a> {
    die: Option<&'a Value>,
    id: String,
    radius: f64,
}
#[derive(Clone)]
struct Trial {
    bends: Vec<Bend>,
    tool: usize,
    score: f64,
}
fn tools<'a>(s: &'a Value, args: &Value, t: &Profile) -> Result<Vec<Tool<'a>>> {
    let mut tools = vec![];
    if let Some(list) = args.get("dieIds") {
        let list = list
            .as_array()
            .filter(|l| !l.is_empty() && l.len() <= LIMIT)
            .ok_or("Choose one to five dies.")?;
        if args.get("radius").is_some() {
            return Err("Choose a die or a manual radius.".into());
        }
        for key in list {
            let die = s["dies"]
                .as_array()
                .and_then(|ds| ds.iter().find(|d| d["id"] == *key && key.is_string()))
                .ok_or("A selected die is missing from this workshop.")?;
            if die["window"]["retired"] == true {
                return Err("Choose an active die. A selected calibration was retired.".into());
            }
            let radius = num(die, "radius", 0., 1., 20000.)?;
            let id = key.as_str().unwrap().to_string();
            if !tools.iter().any(|t: &Tool| t.id == id) {
                tools.push(Tool {
                    die: Some(die),
                    id,
                    radius,
                })
            }
        }
    } else {
        let radius = num(
            args,
            "radius",
            t.bends.first().map_or(115., |b| b.radius.max(1.)),
            1.,
            20000.,
        )?;
        tools.push(Tool {
            die: None,
            id: String::new(),
            radius,
        })
    }
    Ok(tools)
}

impl Search<'_> {
    fn stock(&self) -> &Profile {
        self.d
            .tubes
            .get(self.key)
            .unwrap_or(&self.d.tubes[&self.key[..2]])
    }

    // Screening only. Use the last resolved tube-end centers as seeds.
    // Plugs with a stop offset and positioned sections are iterated again
    // from the real reference in project::update for every finalist.
    fn score(&self, t: &Profile, tool: &Tool, space: bool) -> f64 {
        let g = &self.goals;
        let mut reserve = 20.0_f64;
        let mut cost = 0.;
        let mut foul = 0.;
        let penalty = |short: f64| short.max(0.).powi(2);
        let before = tool.die.map_or(0., |d| n(d, "before"));
        let after = tool.die.map_or(0., |d| n(d, "after"));
        let reverse = self.opts["reverse"] == true;
        for h in &self.hands {
            let m = form::build(h.id, h.base.a, h.base.b, t, &self.d.g, &mut Vec::new());
            if !m.form_ok || m.bends.len() != t.bends.len() || m.length <= 0. {
                return f64::INFINITY;
            }
            for (i, b) in m.bends.iter().enumerate() {
                foul += penalty(b.turn - g.max_turn) + penalty(1.0 - b.turn) * 4.;
                if let Some(d) = tool.die {
                    let scale = b.turn * (1. + n(d, "percent") / 100.) + n(d, "comp");
                    if n(d, "limit") > 0. {
                        foul += penalty(scale - n(d, "limit"))
                    }
                    if d["window"].is_object() {
                        foul += penalty(n(&d["window"], "low") - b.turn)
                            + penalty(b.turn - n(&d["window"], "high"));
                    }
                    let dia = n(d, "diameter");
                    if dia > 0. {
                        let w = d["window"]["width"].as_f64().unwrap_or(dia);
                        for x in [b.run, b.run + b.arc] {
                            let section = m.section_at(x);
                            foul += ((section.h - dia).abs().max((section.w - w).abs()) - 0.019)
                                .max(0.)
                                * 10.;
                        }
                    }
                }
                cost += b.turn + 1.5 * t.bends[i].rise.abs();
                if i > 0 {
                    let p = &m.bends[i - 1];
                    foul +=
                        penalty(g.between.max(before).max(after) + 0.3 - (b.run - p.run - p.arc));
                    cost += 0.025 * (180. - b.rotation.abs()).min(b.rotation.abs());
                }
            }
            let ext = ends(&m);
            for j in 0..2 {
                let first = (j == 0) != reverse;
                let inset = if j == 0 {
                    h.base.stock_plan.deep_a
                } else {
                    h.base.stock_plan.deep_b
                };
                let allowance = if first {
                    n(&self.opts, "lead")
                } else {
                    n(&self.opts, "extra")
                };
                let grip = if first { before } else { after };
                let required = (g.end + inset.max(0.) + 1.).max(grip - allowance + 0.5);
                foul += penalty(required - ext[j]);
            }
            for c in &h.gaps {
                let margin = c.screen(&m) - g.gap(&c.kind);
                reserve = reserve.min(margin);
                foul += penalty(0.35 - margin) * 10.;
            }
        }
        // Prefer fewer degrees and simple rotations after the target is
        // met. The alternate seed trades this preference for extra room.
        100. * foul + cost / self.hands.len() as f64
            - if space {
                12. * reserve.min(9.)
            } else {
                0.32 * reserve.min(3.)
            }
    }
    fn optimize(
        &self,
        tool: &Tool,
        index: usize,
        count: usize,
        space: bool,
        tried: &mut usize,
    ) -> Option<Trial> {
        let mut t = self.stock().clone();
        t.mode = "points".into();
        t.reverse = false;
        let original = &self.hands[0];
        let m = original.base;
        let chord = m.chord.max(1.);
        let mut seeds = Vec::new();
        if m.bends.len() == count && m.form_ok {
            let (axis, up, out) = form::bases(original.id, m.a, m.b);
            seeds.push(
                m.bends
                    .iter()
                    .map(|b| {
                        let v = b.corner - m.a;
                        [
                            v.dot(axis) * 100. / chord,
                            v.dot(out),
                            v.dot(up).clamp(-self.goals.lift, self.goals.lift),
                        ]
                    })
                    .collect::<Vec<_>>(),
            );
        }
        let tire = original
            .gaps
            .iter()
            .find(|c| c.kind == "tire")
            .map_or(74., |c| 100. * c.station / m.length.max(1.))
            .clamp(38., 86.);
        let last = (tire - 3.)
            .min(100. - 100. * (self.goals.end + 12.) / chord)
            .clamp(43., 86.);
        let drive = self.key.starts_with("cs");
        let lift = self.goals.lift.min(15.);
        for p in [last, (last - 12.).max(42.), (last + 7.).min(88.)] {
            for y in [5., 13., 21., 30., -6.] {
                let dz = if space && drive && y >= 21. {
                    -lift
                } else {
                    0.
                };
                let end = [p, y, dz];
                match count {
                    1 => seeds.push(vec![end]),
                    2 => {
                        seeds.push(vec![[p * 0.28, -5., 0.], end]);
                        seeds.push(vec![[p * 0.62, y * 0.58, 0.], end]);
                        seeds.push(vec![
                            [p * 0.84, y + 3., dz],
                            [p.min(81.) + 7., y * 0.45, dz * 0.7],
                        ]);
                    }
                    _ => {
                        seeds.push(vec![[p * 0.26, -4., 0.], [p * 0.67, y * 0.54, 0.], end]);
                        seeds.push(vec![
                            [p * 0.4, 3., 0.],
                            [p * 0.87, y + 1., dz],
                            [p.min(81.) + 7., y * 0.46, dz * 0.6],
                        ]);
                    }
                }
            }
        }
        let mut best = f64::INFINITY;
        let mut selected = vec![];
        for seed in seeds {
            if seed
                .iter()
                .any(|p| p[0] < 2. || p[0] > 98. || p[1].abs() > 70.)
                || seed.windows(2).any(|p| p[0][0] + 3. > p[1][0])
            {
                continue;
            }
            t.bends = seed
                .into_iter()
                .map(|[at, side, rise]| Bend {
                    at,
                    side,
                    rise,
                    die: tool.id.clone(),
                    radius: tool.radius,
                    straight: 0.,
                    angle: 0.,
                    roll: 0.,
                })
                .collect();
            let score = self.score(&t, tool, space);
            *tried += 1;
            if score < best {
                best = score;
                selected = t.bends.clone()
            }
        }
        if !best.is_finite() {
            return None;
        }
        t.bends = selected;
        let dims = if self.goals.lift > 0. { 3 } else { 2 };
        for step in [8., 4., 2., 1., 0.5, 0.2] {
            for _ in 0..3 {
                let start = best;
                for j in (0..count).rev() {
                    for axis in 0..dims {
                        let base = t.bends[j].clone();
                        let mut winner = base.clone();
                        for sign in [-1., 1.] {
                            let mut b = base.clone();
                            match axis {
                                0 => b.at += step * sign,
                                1 => b.side += step * sign,
                                _ => {
                                    b.rise = (b.rise + step * sign)
                                        .clamp(-self.goals.lift, self.goals.lift)
                                }
                            }
                            if b.at < 2.
                                || b.at > 98.
                                || b.side.abs() > 70.
                                || j > 0 && t.bends[j - 1].at + 3. > b.at
                                || j + 1 < count && t.bends[j + 1].at - 3. < b.at
                            {
                                continue;
                            }
                            t.bends[j] = b;
                            let score = self.score(&t, tool, space);
                            *tried += 1;
                            if score < best - 1e-8 {
                                best = score;
                                winner = t.bends[j].clone()
                            }
                        }
                        t.bends[j] = winner;
                    }
                }
                if best >= start - 1e-8 {
                    break;
                }
            }
        }
        Some(Trial {
            bends: t.bends,
            tool: index,
            score: best,
        })
    }

    fn current(&self, s: &Solved) -> Value {
        let contacts=s.gaps.iter().filter(|g|self.hands.iter().any(|h|h.id==g.id)&&g.valid).map(|c|{
            json!({"id":c.id,"kind":c.kind,"index":c.index,"gap":c.gap,"station":c.station,
                "goal":self.goals.gap(&c.kind),"surface":c.surface,"target":c.target,"measured":c.measured})
        }).collect::<Vec<_>>();
        json!(contacts)
    }
    // Resolve the real part references, both tube ends, stock placement,
    // bridges, mounts, tapers and the shop's actual feed direction.
    fn finish(&self, t: &Trial, tool: &Tool) -> Result<Value> {
        let patch = json!({"tubes":{(self.key):{"mode":"points","reverse":false,"bends":t.bends}}});
        let doc = project::update(self.doc, &patch)?;
        let s = project::solve_doc(&doc)?;
        let data: Design =
            serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
        let stock = &data.tubes[self.key];
        let mut reasons = Vec::new();
        let mut review = Vec::new();
        let mut rows = vec![];
        let mut min = f64::INFINITY;
        let gaps = self.current(&s);
        let mut worst = 0.;
        for c in gaps.as_array().unwrap() {
            let delta = n(c, "gap") - n(c, "goal");
            min = min.min(delta);
            let k = c["kind"].as_str().unwrap_or("");
            if delta < -EPS {
                let display = match k {
                    "arm" => "crank",
                    "ring" => "chainring",
                    _ => "tire",
                };
                let side = label(c["id"].as_str().unwrap());
                reasons.push(format!("{side} {display} gap is {:.2} mm short.", -delta));
                worst += delta * delta;
            }
        }
        if !min.is_finite()
            || self.hands.iter().any(|h| {
                h.gaps.iter().any(|wanted| {
                    !s.gaps.iter().any(|g| {
                        g.valid
                            && g.id == h.id
                            && g.kind == wanted.kind
                            && g.index == wanted.index
                            && g.gap.is_finite()
                    })
                })
            })
        {
            return Err("A required clearance could not be measured.".into());
        }
        let mut total = 0.;
        let mut review_cost = 0;
        for h in &self.hands {
            let id = h.id;
            let side = label(id);
            let m = &s.tubes[id];
            if !m.form_ok || m.bends.len() != t.bends.len() || m.overrun > EPS {
                return Err("Check the bend tangents at both ends.".into());
            }
            for (i, b) in m.bends.iter().enumerate() {
                total += b.turn;
                if b.turn > self.goals.max_turn + EPS || b.turn + EPS < 1. {
                    reasons.push(format!(
                        "{side} bend {} is outside 1° to {}°.",
                        i + 1,
                        self.goals.max_turn
                    ))
                }
                if i > 0 {
                    let p = &m.bends[i - 1];
                    if b.run - p.run - p.arc + EPS < self.goals.between {
                        reasons.push(format!(
                            "{side} needs more straight between bends {i} and {}.",
                            i + 1
                        ));
                    }
                }
            }
            let mut flat = ends(m);
            flat[0] -= m.stock_plan.deep_a.max(0.);
            flat[1] -= m.stock_plan.deep_b.max(0.);
            for (i, end) in ["A", "B"].into_iter().enumerate() {
                if flat[i] + EPS < self.goals.end {
                    reasons.push(format!(
                        "{side} {end} has {:.2} mm of straight. Target {} mm.",
                        flat[i], self.goals.end
                    ))
                }
            }
            let mut holds = vec![];
            if !m.pattern_ok {
                holds.push("End contour on hold. Straight lengths are estimates.".to_string());
            }
            if !m.stock_plan.stock_ok {
                holds.push("Check the stock and butt placement.".into())
            }
            for j in s.stay_joints.iter().filter(|j| j.spec.id == id) {
                holds.extend(j.holds.iter().map(|s| format!("{} · {s}", j.spec.end)));
            }
            let mut run =
                shop::schedule(m, stock, &self.opts).unwrap_or_else(|e| json!({"error":e}));
            if let Some(err) = run["error"].as_str() {
                holds.push(err.to_string());
            } else {
                if run["provisional"] == true && m.pattern_ok {
                    holds.push("Blank length is provisional.".into())
                }
                if run["stockWarning"] == true || run["cropWarning"] == true {
                    holds.push("The feed blank may exceed the available stock or crop.".into())
                }
                if matches!(
                    run["placement"]["status"].as_str(),
                    Some("reserve" | "overlap" | "move")
                ) {
                    holds.push(
                        run["placement"]["note"]
                            .as_str()
                            .unwrap_or("Check the butt placement.")
                            .to_string(),
                    );
                }
                if let Some(die) = tool.die {
                    let mut steps = run["rows"].as_array().unwrap().clone();
                    for row in &mut steps {
                        let correction = shop_tools::adjusted(die, stock, m, &run, row);
                        if let Some(list) = correction["warnings"].as_array() {
                            for warn in list {
                                reasons.push(format!(
                                    "{side} bend {} · {}",
                                    row["i"],
                                    warn.as_str().unwrap_or("Check die.")
                                ));
                            }
                        }
                        if correction["outsideTestAngles"] == true {
                            review.push(format!(
                                "{side} bend {} is outside your test angles.",
                                row["i"]
                            ))
                        }
                        row["machine"] = correction;
                    }
                    run["rows"] = Value::Array(steps);
                }
            }
            review_cost += holds.len();
            for hold in &holds {
                review.push(format!("{side} · {hold}"))
            }
            rows.push(json!({"id":id,"fromA":flat[0],"fromB":flat[1],"length":m.length,
                "provisional":!holds.is_empty(),"schedule":run,"a":m.a,"b":m.b,
                "points":m.stations.iter().map(|q|[q.p.x,q.p.y,q.p.z,q.h,q.w]).collect::<Vec<_>>() }));
        }
        let bridge = if self.key.starts_with("cs") {
            "cbr"
        } else {
            "sbr"
        };
        for issue in &s.issues {
            if self.hands.iter().any(|h| h.id == issue.area)
                || self.key.starts_with("cs") && issue.area == "crank"
                || [
                    bridge, "stay", "dropout", "stock", "relief", "mounts", "routes",
                ]
                .contains(&issue.area.as_str())
            {
                if !review.contains(&issue.text) {
                    review.push(issue.text.clone())
                }
            }
        }
        let count = t.bends.len();
        let effort = total / self.hands.len() as f64;
        let score = if reasons.is_empty() {
            6. * count as f64 + effort * 0.22 - 1.8 * min.min(5.) + review_cost as f64 * 4.
        } else {
            10000. + worst + reasons.len() as f64 * 3. + count as f64 + effort * 0.01
        };
        Ok(
            json!({"radius":tool.radius,"die":tool.id,"bends":count,"patch":patch,"hands":rows,
            "gaps":gaps,"reserve":min,"matches":reasons.is_empty(),"reasons":reasons,"review":review,
            "score":score,"totalTurn":effort}),
        )
    }
}

fn duplicate(a: &Trial, b: &Trial) -> bool {
    a.tool == b.tool
        && a.bends.len() == b.bends.len()
        && a.bends.iter().zip(&b.bends).all(|(x, y)| {
            (x.at - y.at).abs() < 2. && (x.side - y.side).abs() < 1. && (x.rise - y.rise).abs() < 1.
        })
}
pub fn preview(doc: &Value, args: &Value, shop: &Value) -> Result<Value> {
    if setups::locked(doc) {
        return Err("Unlock the frame on a working copy to design new bends.".into());
    }
    if doc["design"]["linkage"].is_object() {
        return Err(crate::linkage::REAR_HOLD.into());
    }
    let id = ["cs", "csL", "ss", "ssL"]
        .into_iter()
        .find(|id| args["tube"] == *id)
        .ok_or("Choose a chainstay or seatstay.")?;
    let s = project::solve_doc(doc)?;
    let mut d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    let key = if d.g.asymmetric { id } else { &id[..2] };
    let pair = if id.starts_with("cs") {
        ["cs", "csL"]
    } else {
        ["ss", "ssL"]
    };
    let mut hands = vec![];
    for hand in pair {
        if hand != id && d.g.asymmetric {
            continue;
        }
        let base = s.tubes.get(hand).ok_or("Check the stay endpoints.")?;
        if base.chord < 10. || base.length <= 0. {
            return Err("Check the stay length before searching.".into());
        }
        let gaps = s
            .gaps
            .iter()
            .filter(|g| g.id == hand && matches!(g.kind.as_str(), "tire" | "arm" | "ring"))
            .collect::<Vec<_>>();
        if gaps.iter().all(|c| c.kind != "tire") {
            return Err("Check the rear wheel and stay endpoints.".into());
        }
        if hand.starts_with("cs") && d.g.bb_present {
            if !gaps.iter().any(|c| c.kind == "arm") {
                return Err("Set a valid inner and outer crank sweep in Clearance before deriving chainstays.".into());
            }
            if hand == "cs"
                && [d.g.ring, d.g.ring2, d.g.ring3]
                    .iter()
                    .enumerate()
                    .any(|(i, n)| {
                        *n >= 5. && !gaps.iter().any(|c| c.kind == "ring" && c.index == i)
                    })
            {
                return Err(
                    "Check all active chainrings before deriving the drive chainstay.".into(),
                );
            }
        }
        if let Some(origin) = base.stock_origin {
            if let Some(p) = d.tubes.get_mut(key) {
                p.origins[usize::from(hand.ends_with('L'))] = origin;
            }
        }
        hands.push(Hand {
            id: hand,
            base,
            gaps,
        })
    }
    let default = d.g.min_gap.clamp(0., 100.);
    let count = match args.get("count") {
        Some(v) => v
            .as_u64()
            .filter(|n| *n <= 3)
            .ok_or("Choose Auto, 1, 2 or 3 bends.")? as usize,
        None => 0,
    };
    let goals = Targets {
        tire: num(args, "tire", default, 0., 100.)?,
        ring: num(args, "ring", default, 0., 100.)?,
        arm: num(args, "arm", default, 0., 100.)?,
        end: num(args, "endStraight", 25., 0., 200.)?,
        between: num(args, "between", 25., 0., 200.)?,
        max_turn: num(args, "maxTurn", 40., 1., 85.)?,
        lift: num(args, "rise", 0., 0., 60.)?,
        count,
    };
    let mut opts = shop["schedule"].clone();
    opts["dieClock"] = shop["dieClock"].clone();
    let job = Search {
        d: &d,
        doc,
        key,
        hands,
        opts,
        goals,
    };
    let tools = tools(shop, args, job.stock())?;
    let mut pool = vec![];
    let mut tried = 0;
    for (i, tool) in tools.iter().enumerate() {
        for count in 1..=3 {
            if job.goals.count != 0 && job.goals.count != count {
                continue;
            }
            for space in [false, true] {
                if let Some(t) = job.optimize(tool, i, count, space, &mut tried) {
                    if !pool.iter().any(|p| duplicate(p, &t)) {
                        pool.push(t)
                    }
                }
            }
        }
    }
    pool.sort_by(|a, b| a.score.total_cmp(&b.score));
    let mut checked = 0;
    let mut options = vec![];
    let mut last = None;
    for t in &pool {
        checked += 1;
        match job.finish(t, &tools[t.tool]) {
            Ok(candidate) => options.push(candidate),
            Err(reason) => last = Some(reason),
        }
    }
    options.sort_by(|a, b| n(a, "score").total_cmp(&n(b, "score")));
    if options.is_empty() {
        return Err(last.unwrap_or_else(||"No bend layout fits these radii and tangents. Try another die, fewer bends or check the endpoints.".into()));
    }
    let hits = options.iter().filter(|p| p["matches"] == true).count();
    // Offer three useful choices. Include the best margin as well as
    // the simple layout, then favour a different bend count or tool.
    if hits > 0 {
        options.truncate(hits)
    }
    let mut best = vec![options.remove(0)];
    if hits >= 2 {
        let k = options
            .iter()
            .enumerate()
            .max_by(|(_, a), (_, b)| n(a, "reserve").total_cmp(&n(b, "reserve")))
            .unwrap()
            .0;
        if n(&options[k], "reserve") > n(&best[0], "reserve") + 0.2 {
            best.push(options.remove(k))
        }
    }
    while !options.is_empty() && best.len() < 3 {
        let i = if hits == 0 {
            0
        } else {
            options
                .iter()
                .position(|p| {
                    best.iter()
                        .all(|b| b["bends"] != p["bends"] || b["die"] != p["die"])
                })
                .unwrap_or(0)
        };
        best.push(options.remove(i));
    }
    for b in &mut best {
        b.as_object_mut().unwrap().remove("score");
        if hits == 0 {
            b.as_object_mut().unwrap().remove("patch");
        }
    }
    Ok(
        json!({"key":key,"original":job.current(&s),"tested":tried,"checked":checked,"matches":hits,"options":best,
        "source":shop["source"],"note":"Static layout search, one die per plan. Results are estimates on the current axle position. Review both ends, stock, actual tooling and clearances before cutting."}),
    )
}
