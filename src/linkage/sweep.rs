use super::{
    forces::{Bike, Force, Forces, Ground},
    motion::{Mechanism, State},
    *,
};
use crate::model::Solved;
use serde_json::{Value, json};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Row {
    pub s: f64,
    pub travel: f64,
    pub path: f64,
    pub dx: f64,
    pub length_change: f64,
    pub lr: f64,
    pub path_lr: f64,
    pub slope: f64,
    pub eye: f64,
    pub ic: Option<Pair>,
    pub points: Points,
    pub ground: Ground,
    pub force: Force,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub normcalc: Option<forces::ReferenceForces>,
    pub rate: Option<f64>,
}
impl Row {
    pub fn at(p: &State, path: f64, f: &Forces, fork: Option<f64>) -> Result<Self> {
        let a = f.a;
        let vel = p.vel[R];
        let x = p.compression;
        let ground = f
            .bike
            .ground(p.p[R], fork.unwrap_or_else(|| f.bike.fork_at(a, x)))?;
        let origin = f.origin_rear();
        Ok(Self {
            s: x,
            travel: p.travel,
            path,
            dx: p.p[R].x - origin.x,
            length_change: p.p[R].len() - origin.len(),
            lr: vel.y,
            path_lr: vel.len(),
            slope: vel.x,
            eye: p.eye,
            ic: p.ic.map(pair),
            points: a.points_at(&p.p),
            ground,
            force: f.compute(p, &ground, a.cog)?,
            normcalc: f.comparison(p, &ground)?,
            rate: None,
        })
    }
}
// Calculate the same local wheel force slope whether the caller asks for
// two overview rows, a full plot, or an exact instrument reading. The
// symmetric interval is 0.25% of stroke each way, clipped at the stops.
fn wheel_rate(m: &Mechanism, f: &Forces, s: f64, fork: Option<f64>) -> Result<Option<f64>> {
    let delta = m.stroke / 400.;
    let at = |x: f64| -> Result<(f64, f64, Option<f64>)> {
        let state = m.at(x)?;
        let ground = f
            .bike
            .ground(state.p[R], fork.unwrap_or_else(|| f.bike.fork_at(f.a, x)))?;
        let force = f.compute(&state, &ground, f.a.cog)?;
        Ok((state.travel, force.ground_lr, force.wheel_force))
    };
    let start = (s - delta).max(0.);
    let end = (s + delta).min(m.stroke);
    let (t1, l1, a) = at(start)?;
    let (t2, l2, b) = at(end)?;
    let step = if f.a.reference == Reference::Fixed {
        t2 - t1
    } else {
        if l1 <= 0. || l2 <= 0. {
            return Ok(None);
        }
        (end - start) * (l1 + l2) * 0.5
    };
    Ok(a.zip(b)
        .filter(|_| step > 1e-9)
        .map(|(a, b)| (b - a) / step))
}
fn at_reading(m: &Mechanism, forces: &Forces, probe: &Value) -> Result<Row> {
    let pos = probe["at"]
        .as_f64()
        .ok_or("Include the numerical reading position.")?;
    let q = match probe["axis"].as_str().unwrap_or("shock") {
        "shock" => m.at(pos)?,
        "travel" => m.by_travel(pos)?,
        "shockPercent" => m.at(m.stroke * pos / 100.)?,
        "travelPercent" => m.by_travel(m.at(m.stroke)?.travel * pos / 100.)?,
        _ => return Err("Match by shock or vertical travel, in millimeters or percent.".into()),
    };
    let fork = probe["fork"].as_f64();
    let mut row = Row::at(&q, m.arc(q.compression)?, forces, fork)?;
    row.rate = wheel_rate(m, forces, q.compression, fork)?;
    Ok(row)
}

pub fn report(d: &Design, s: &Solved, args: &Value) -> Result<Value> {
    let a = setup(d)?;
    let m = Mechanism::new(a, s.p["rear"])?;
    let b = Bike::from(d, s);
    let force = Forces::new(a, b, &m.base)?.with_normcalc(args["normcalc"] == true)?;
    let n = if let Some(value) = args.get("samples") {
        value
            .as_u64()
            .filter(|i| (2..=1001).contains(i))
            .ok_or("Choose 2 to 1,001 stroke positions.")? as usize
    } else {
        401
    };
    let states = m.positions(n)?;
    let mut rows: Vec<Row> = Vec::with_capacity(n);
    let mut path = 0.;
    let mut cog_list = vec![];
    if args["gears"] != false {
        if d.g.drive == "derailleur" {
            for entry in d.g.cassette.split([',', ' ', '-', '/', ';']) {
                if let Ok(k) = entry.parse::<u32>() {
                    if (8..=65).contains(&k) && !cog_list.contains(&k) && cog_list.len() < 24 {
                        cog_list.push(k)
                    }
                }
            }
        }
        if !cog_list.contains(&a.cog) {
            cog_list.push(a.cog)
        }
        cog_list.sort_unstable();
    }
    let mut gears: Vec<_> = cog_list.iter().map(|_| Vec::new()).collect();
    let mut warnings = BTreeSet::new();
    if d.g.drive == "derailleur"
        && !d
            .g
            .cassette
            .split([',', ' ', '-', '/', ';'])
            .any(|s| s.parse::<u32>() == Ok(a.cog))
    {
        warnings
            .insert("The selected cog is a trial gear outside the installed cassette.".to_owned());
    }
    if d.g.drive == "single" && d.g.sprocket != a.cog as f64 {
        warnings.insert("Trial gear differs from the installed rear sprocket.".into());
    }
    if a.fork == Fork::Paired && (a.sag <= 0. || a.sag >= 100.) {
        warnings.insert(
            "Rear sag is at an endpoint. Fork and rear stroke advance proportionally.".into(),
        );
    }
    for (index, p) in states.iter().enumerate() {
        if index > 0 {
            let left = states[index - 1];
            let mid = m.at((left.compression + p.compression) * 0.5)?;
            path += (p.compression - left.compression)
                * (left.vel[R].len() + 4. * mid.vel[R].len() + p.vel[R].len())
                / 6.;
        }
        let row = Row::at(p, path, &force, None)?;
        if let Some(issue) = &row.force.issue {
            warnings.insert(issue.clone());
        }
        if row.force.ground_lr <= 0. {
            warnings.insert(
                "Ground-normal motion stalls or reverses. Review wheel-force readings.".into(),
            );
        }
        for (j, &cog) in cog_list.iter().enumerate() {
            let extra = force.compute(p, &row.ground, cog)?;
            if let Some(note) = extra.issue {
                if a.idler() {
                    warnings.insert(format!("{cog} T · {note}"));
                }
            }
            gears[j].push([
                extra.drive.as_ref().and_then(|g| g.squat),
                extra.drive.and_then(|g| g.kick),
            ]);
        }
        rows.push(row);
    }
    for row in &mut rows {
        row.rate = wheel_rate(&m, &force, row.s, None)?;
    }
    let mut readings = vec![];
    if let Some(entries) = args.get("readings") {
        for q in entries
            .as_array()
            .filter(|a| a.len() <= 512)
            .ok_or("Use a list of up to 512 comparison readings.")?
        {
            readings.push(at_reading(&m, &force, q)?)
        }
    }
    let top = &rows[0];
    let last = &rows[n - 1];
    let sag = at_reading(&m, &force, &json!({"axis":"shockPercent","at":a.sag}))?;
    let sag_travel = at_reading(&m, &force, &json!({"axis":"travelPercent","at":a.sag}))?;
    let sag_bike = b.ground(v(sag.points["R"]), b.fork_sag)?;
    let bottom_bike = b.ground(v(last.points["R"]), b.fork_travel)?;
    let gears: Vec<_> = cog_list
        .into_iter()
        .zip(gears)
        .map(|(cog, values)| json!({"cog":cog,"values":values}))
        .collect();
    let rearward = rows.iter().min_by(|a, b| a.dx.total_cmp(&b.dx)).unwrap();
    let gaps = if args["clearance"] == false {
        vec![]
    } else {
        clearance::evaluate(d, s, &m)?
    };
    let kit = hardware::report(a, &m.base, d.g.hub_width);
    let mut summary = json!({"layout":a.layout,"name":a.layout.name(),"eye":m.eye,"stroke":m.stroke,"travel":last.travel,
    "path":if n<101{m.arc(m.stroke)?}else{last.path},"mean":last.travel/m.stroke,"start":top.lr,"end":last.lr,
    "progression":100.*(1.-last.lr/top.lr),"rearward":-rearward.dx,"rearwardAt":rearward.s,
    "sag":sag,"travelSag":sag_travel,"bike":[b.ground(m.base[R],0.)?,sag_bike,bottom_bike],
    "setup":{"front":pair(b.front),"rear":pair(m.base[R]),"rearRadius":b.rear_radius,"frontRadius":b.front_radius,
      "forkTravel":b.fork_travel,"forkSag":b.fork_sag,"ring":b.ring,"pitch":b.pitch,"hub":d.g.hub_width,"points":a.points_at(&m.base)},
    "members":a.edges().iter().map(|(i,j)|json!({"id":format!("{}{}",KEYS[*i],KEYS[*j]),"length":m.base[*i].distance(m.base[*j])})).collect::<Vec<_>>(),
    "board":board::Board::from(a,&m.base),
    "nodes":a.nodes().iter().map(|i|json!({"id":KEYS[*i],"body":a.body(*i)})).collect::<Vec<_>>(),
    "warnings":warnings,"hardware":kit,"gaps":gaps,"gears":gears,"readings":readings});
    if !a.hardware.members.is_empty() {
        summary["armTubes"]=json!(members::study(a,&m.base,d.g.hub_width,args["wraps"]!=false));
    }
    if args["frames"] == true {
        // Keep the witnesses at the actual minima, independent of the chart sampling grid.
        let mut frames = Vec::new();
        for gap in &gaps {
            let p = m.at(gap.compression)?;
            let mut witness = frame(a, &p.p, d.g.hub_width);
            witness["front"] = json!(b.ground(p.p[R], gap.fork)?.front);
            frames.push(witness);
        }
        summary["gapFrames"] = json!(frames);
        for (j, row) in readings.iter().enumerate() {
            summary["readings"][j]["frame"] = frame(a, &m.at(row.s)?.p, d.g.hub_width);
        }
    }
    if args["rows"] != false {
        summary["rows"] = json!(rows);
    }
    Ok(summary)
}
