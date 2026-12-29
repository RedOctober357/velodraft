//! Read-only fixture trial from two measured centers. The transverse
//! coordinate is local to the selected hand. It is never inferred from a
//! side projection. Keep base coordinates separate from physical cut ends.
use super::{Axis, Datum, Joint, Kind, reference};
use crate::{math::*, model::Design, project, solve};
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Pair {
    id: String,
    end: String,
    kind: Kind,
    face: [f64; 3],
    limit: [f64; 3],
    diameter: f64,
    #[serde(default)]
    wall: f64,
    #[serde(default)]
    gap: f64,
}

pub fn preview(doc: &Value, args: &Value) -> Result<Value, String> {
    let q: Pair = serde_json::from_value(args.clone())
        .map_err(|e| format!("Supply two centers, the hand and the measured joint. {e}"))?;
    let d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    if d.linkage.is_some() {
        return Err(crate::linkage::REAR_HOLD.into());
    }
    let b = q.end == "B";
    if !matches!(q.id.as_str(), "cs" | "ss" | "csL" | "ssL")
        || (!b && q.end != "A")
        || b && !q.id.starts_with("cs")
    {
        return Err("End A is at a dropout. End B is available only at a chainstay yoke.".into());
    }
    let left = q.id.ends_with('L');
    let g = &d.g;
    if b && left && g.yoke_ds {
        return Err(
            "The yoke is drive-side only. Change the yoke scope before measuring this hand.".into(),
        );
    }
    let paired = if b {
        !g.yoke_ds && !g.yoke_split
    } else {
        !g.asymmetric
    };
    let (p, t) = (
        V {
            x: q.face[0],
            y: q.face[1],
            z: q.face[2],
        },
        V {
            x: q.limit[0],
            y: q.limit[1],
            z: q.limit[2],
        },
    );
    if !p.finite() || !t.finite() || q.face.into_iter().chain(q.limit).any(|v| v.abs() > 2000.) {
        return Err("Check the coordinate units. Use millimeters near the axle or BB.".into());
    }
    if b && (p.z < 0. || t.z < 0. || p.x >= 0.) || !b && p.z.min(t.z) <= -g.hub_width / 2. {
        return Err("Use a point on the selected hand. Measure the yoke behind the BB, with Z outward from the bike center. At a dropout, Z is outward from the hub face.".into());
    }
    let v = t - p;
    let depth = v.len();
    if v.side().len() < 0.01
        || !(0.1..=300.).contains(&depth)
        || !(0.1..=300.).contains(&q.diameter)
        || q.gap < 0.
        || q.gap >= depth - 1e-8
    {
        return Err("Check centers, diameter and clearance. Leave positive engagement.".into());
    }
    let plug = q.kind == Kind::Plug;
    if plug && q.wall != 0. || !plug && !(0.01..=100.).contains(&q.wall) {
        return Err("Measure wall thickness for a socket. Omit wall for a plug.".into());
    }
    let axis = Axis::measured(if plug { v } else { -v }, b, 1.);
    let geometry = match (
        b,
        left && g.yoke_split,
        left && g.asymmetric,
        q.id.starts_with("cs"),
    ) {
        (true, true, _, _) => {
            json!({"yoke":true,"leftYokeFixed":true,"leftYokePitch":0.,"leftYokeLength":-p.x,"leftYokeRise":p.y,"leftYokeWidth":p.z,"leftYokeOffset":0.})
        }
        (true, false, _, _) => {
            json!({"yoke":true,"yokeFixed":true,"yokePitch":0.,"yokeLength":-p.x,"yokeRise":p.y,"yokeWidth":p.z,"yokeOffset":0.})
        }
        (false, _, true, true) => json!({"leftCsX":p.x,"leftCsY":p.y,"leftCsInset":-p.z}),
        (false, _, true, false) => json!({"leftSsX":p.x,"leftSsY":p.y,"leftSsInset":-p.z}),
        (false, _, _, true) => json!({"csEndX":p.x,"csEndY":p.y,"csInset":-p.z}),
        _ => json!({"ssEndX":p.x,"ssEndY":p.y,"ssInset":-p.z}),
    };
    let affected: Vec<_> = ["cs", "csL", "ss", "ssL"]
        .into_iter()
        .filter(|id| *id == q.id || paired && id[..2] == q.id[..2])
        .collect();
    let mut joints = d.stay_joints.clone();
    let mut pads = d.hoods.clone();
    let removed: Vec<_> = pads
        .iter()
        .filter(|h| !b && affected.contains(&h.id.as_str()))
        .map(|h| h.id.clone())
        .collect();
    pads.retain(|h| !removed.contains(&h.id));
    joints.retain(|j| j.end != q.end || !affected.contains(&j.id.as_str()));
    for &id in &affected {
        let limit = d
            .stay_joints
            .iter()
            .find(|j| j.id == id && j.end == q.end && j.kind == q.kind)
            .map_or(0., |j| j.tube_limit);
        joints.push(Joint {
            id: id.into(),
            end: q.end.clone(),
            datum: Datum::Part,
            kind: q.kind,
            diameter: q.diameter,
            depth,
            gap: q.gap,
            tube_limit: limit,
            wall: q.wall,
            axis: Some(axis),
            bb_miter_od: None,
            draft: true,
            name: String::new(),
        });
    }
    let mut patch = json!({"g":geometry,"stayJoints":joints});
    if !removed.is_empty() {
        patch["hoods"] = json!(pads)
    }
    let next = project::update(doc, &patch)?;
    let design: Design =
        serde_json::from_value(next["design"].clone()).map_err(|e| e.to_string())?;
    let s = solve::solve(&design)?;
    for &id in &affected {
        let actual = reference(&s, id, b);
        let origin = if b { O } else { s.p["rear"] };
        let z = (if b { p.z } else { g.hub_width / 2. + p.z })
            * (if id.ends_with('L') { -1. } else { 1. });
        if actual.distance(origin + V { x: p.x, y: p.y, z }) > 0.002 {
            return Err(
                "The solved shoulder or mouth moved. Check the side, axle reference and yoke."
                    .into(),
            );
        }
    }
    let fits: Vec<_> = s
        .stay_joints
        .iter()
        .filter(|f| f.spec.end == q.end && affected.contains(&f.spec.id.as_str()))
        .collect();
    Ok(
        json!({"patch":patch,"affected":affected,"replacedHoods":removed,"projected":v.side().len(),"sideChange":v.z,
        "depth":depth,"engagement":depth-q.gap,"axis":axis,"fits":fits,
        "note":"Draft only. Compare the part, mounting direction, fit and measured overlap in Hardware fit."}),
    )
}
