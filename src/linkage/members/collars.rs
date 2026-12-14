//! A tracing collar uses the same transverse-cylinder equation as the flat
//! wrap. Its single and double ribs follow material marks through the bends.
use super::*;
use crate::{
    guide,
    miter::{EndStock, Pattern},
    model::Solved,
};
use serde_json::{Value, json};
use std::f64::consts::TAU;

pub fn collar(m: &Member, finish: bool, options: &guide::Options) -> Result<Pattern> {
    let i = usize::from(finish);
    let c = &m.cuts[i];
    let tag = format!(
        "{}{} {}",
        m.code,
        if m.side == "Drive" { "D" } else { "N" },
        c.joint
    );
    let (lo, hi, run) = if options.ring {
        (0., 0., 9.)
    } else {
        check(
            m.wrap_ready,
            "Resolve both arm ends before generating a tracing guide.",
        )?;
        let contact = c.contact.as_ref().ok_or("Enter a measured target first.")?;
        let limit = c
            .straight
            .min(contact.root + m.root_span.ok_or("Missing root span.")?);
        check(
            contact.root + options.body <= limit + EPS,
            &format!(
                "Only {:.2} mm of straight grip remains on {}. Shorten the guide or revise the arm.",
                limit - contact.root,
                c.joint
            ),
        )?;
        (contact.tip, contact.root, limit)
    };
    // True uniform meridians avoid interpolation across extrema and cusps.
    let n = 720;
    let r = m.od / 2.;
    let mut points = Vec::with_capacity(n + 1);
    let mut longest = (0., f64::INFINITY);
    let mut shortest = (0., f64::NEG_INFINITY);
    for j in 0..=n {
        let theta = j as f64 * TAU / n as f64;
        let x = if options.ring {
            0.
        } else {
            let contact = c.contact.as_ref().unwrap();
            let s = c.direction.side().len();
            let up = (Z - c.direction * c.direction.z).norm();
            let w = r * (c.single * theta.cos() + c.double * theta.sin()).dot(up);
            let big = contact.diameter / 2.;
            ((big * big - r * r + w * w).max(0.).sqrt() + c.direction.z * w) / s
        };
        if x < longest.1 {
            longest = (theta.to_degrees(), x)
        }
        if x > shortest.1 {
            shortest = (theta.to_degrees(), x)
        }
        points.push([r * theta, x]);
    }
    points[n][1] = points[0][1];
    Ok(Pattern {
        coverage: None,
        face_margin: None,
        stock: EndStock {
            height_rate: 0.,
            width_rate: 0.,
            run,
            flat_h: 0.,
            flat_w: 0.,
        },
        guide_id: tag,
        trial: None,
        hood: None,
        id: format!("{}-{}", m.code, m.side),
        end: if finish { "B" } else { "A" }.into(),
        into: c.joint.into(),
        width: r * TAU,
        lo,
        hi,
        angle: c.included,
        points,
        issue: None,
        approximation: false,
        height: m.od,
        breadth: m.od,
        setups: vec![],
        longest: longest.0,
        shortest: shortest.0,
        straight: run,
        taper: 0.,
        parallel: 0.,
        source: vec![],
        cone: 0.,
    })
}

pub fn make_guide(d: &Design, s: &Solved, args: &Value) -> Result<Value> {
    let a = setup(d)?;
    let code = args["arm"].as_str().ok_or("Choose a moving tube.")?;
    let side = match args["side"].as_str() {
        Some("drive") => "Drive",
        Some("non-drive") => "Non-drive",
        _ => return Err("Specify drive or non-drive.".into()),
    };
    let joint = args["joint"]
        .as_str()
        .ok_or("Specify the actual joint letter.")?;
    let spec = a.pose(s.p["rear"])?;
    let m = study(a, &spec, d.g.hub_width, false)
        .into_iter()
        .find(|m| m.code == code && m.side == side)
        .ok_or("Choose an active custom arm.")?;
    let i = m
        .cuts
        .iter()
        .position(|q| q.joint == joint)
        .ok_or("The selected arm has no such joint.")?;
    let opt: guide::Options =
        serde_json::from_value(args["options"].clone()).map_err(|e| e.to_string())?;
    let p = collar(&m, i == 1, &opt)?;
    let position = if i == 0 { "Start" } else { "Finish" };
    let prefix = format!("Arm-{}-{}-{}-{}", code, side, position, joint);
    let files = guide::for_end(&p, &opt, &prefix)?;
    let back = p.hi + opt.body;
    let raw = if opt.ring {
        None
    } else {
        m.developed
            .map(|l| m.lead + if i == 0 { back } else { l - back })
    };
    let c = &m.cuts[i];
    Ok(json!({
        "arm":code,"side":side,"joint":joint,"position":position,"files":files,"units":"mm",
        "bore":m.od+opt.clearance*2.,
        "bands":if opt.ring{0}else{i+1},
        "raisedId":(!opt.ring&&opt.body>=20.).then_some(&p.guide_id),
        "maxGrip":(!opt.ring).then_some((p.straight-p.hi).min(180.)),
        "backFromJoint":(!opt.ring).then_some(back),"backFromRawStart":raw,
        "height":if opt.ring{9.}else{back-p.lo},
        "singleClock":c.single_clock,"doubleClock":c.double_clock,
        "note":if opt.ring{"Bore fit check only. Do not use for marking."}else{
            "Single and double ribs align with the original material stripes. Back from raw start follows the developed length. Trace the inside lip on scrap. Remove before cutting."
        }
    }))
}
