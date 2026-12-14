use super::*;
pub fn indices(key: &str) -> Result<(usize, usize)> {
    let mut chars = key.chars();
    let mut take = || {
        chars
            .next()
            .and_then(|c| KEYS.iter().position(|s| s.starts_with(c)))
            .ok_or_else(|| "Unknown link.".to_owned())
    };
    let ids = (take()?, take()?);
    check(
        chars.next().is_none() && ids.0 != ids.1,
        "Choose a two-point length.",
    )?;
    Ok(ids)
}
use crate::{model::Solved, project};
use serde_json::{Value, json};

pub fn merge_spec(doc: &mut Value, patch: &Value) -> Result<()> {
    if patch.is_null() {
        doc["design"]
            .as_object_mut()
            .ok_or("Missing design.")?
            .remove("linkage");
        doc["version"] = json!(1);
        return Ok(());
    }
    check(
        patch.is_object(),
        "Use linkage settings or null to remove the assembly.",
    )?;
    let old = &doc["design"]["linkage"];
    let layout: Layout = serde_json::from_value(
        patch
            .get("layout")
            .or_else(|| old.get("layout"))
            .cloned()
            .unwrap_or(json!("horst")),
    )
    .map_err(|_| "Choose horst, direct, driven, twin, high, floating or six.")?;
    let mut out = if old["layout"] != json!(layout) {
        let mut frame = doc["design"].clone();
        frame.as_object_mut().unwrap().remove("linkage");
        let d: Design = serde_json::from_value(frame).map_err(|e| e.to_string())?;
        let rear = crate::solve::solve(&d)?.p["rear"];
        json!(preset(layout, rear))
    } else {
        old.clone()
    };
    // Measurements are unique to a particular projection. Keep the roll
    // when changing references, only carry explicitly supplied overrides.
    let next = &patch["hardware"]["shockFit"];
    if next.get("reference").is_some()
        && next["reference"] != out["hardware"]["shockFit"]["reference"]
        && let Some(fit) = out["hardware"]["shockFit"].as_object_mut()
    {
        fit.remove("measures");
    }
    // Never copy a part-specific projection or neck diameter to a
    // replacement. An extended preset must supply its orientation when
    // first chosen. A patch to the same part may flip just the two faces.
    if let Some(edits) = patch["hardware"]["banks"].as_object() {
        for (id, edit) in edits {
            if let Some(choice) = edit.get("bearing")
                && let Some(bank) = out["hardware"]["banks"][id].as_object_mut()
            {
                let prior = bank.get("bearing").cloned().unwrap_or(Value::Null);
                let mut next = prior.clone();
                project::merge(&mut next, choice);
                if prior != next {
                    bank.remove("extension");
                }
            }
        }
    }
    project::merge(&mut out, patch);
    // A moving member owns both sides of its trial. Removing one pair
    // restores just those links to the simple layout.
    if let Some(released) = patch["hardware"]["members"].as_object()
        && let Some(items) = out["hardware"]["members"].as_object_mut()
    {
        for (id, v) in released {
            if v.is_null() {
                check(members::codes(layout).contains(&id.as_str()),
                    &format!("No moving tube {id} on this layout."))?;
                items.remove(id);
            }
        }
    }
    // Null releases one trial without disturbing the other pivots.
    if let Some(released) = patch["hardware"]["plates"]["axles"].as_object()
        && let Some(items) = out["hardware"]["plates"]["axles"].as_object_mut()
    {
        for (id, v) in released {
            if v.is_null() {
                check(
                    plates::sets(layout)
                        .iter()
                        .flatten()
                        .any(|k| KEYS[*k] == id),
                    &format!("No {id} axle on these plates."),
                )?;
                items.remove(id);
            } else if v.get("grams").is_none()
                && let Some(target) = items.get_mut(id)
                && let Some(prior) = old["hardware"]["plates"]["axles"].get(id)
                && let (Ok(a), Ok(b)) = (
                    serde_json::from_value::<plates::axle::Trial>(prior.clone()),
                    serde_json::from_value::<plates::axle::Trial>(target.clone()),
                )
                && a.grams.is_some()
                && !a.same_parts(&b)
                && let Some(map) = target.as_object_mut()
            {
                map.remove("grams");
            }
        }
    }
    // An entered weight belongs to the selected part. Keep it for count
    // and position edits. Drop it when the effective size or family changes,
    // including a switch between shared values and a paired seat default.
    if old["layout"] == out["layout"]
        && old["hardware"]["banks"].is_object()
        && let (Ok(before), Ok(after)) = (
            serde_json::from_value::<Assembly>(old.clone()),
            serde_json::from_value::<Assembly>(out.clone()),
        )
    {
        for k in hardware::pivots(&before) {
            let id = KEYS[k];
            if before
                .hardware
                .banks
                .get(id)
                .and_then(|b| b.grams_each)
                .is_none()
                || patch["hardware"]["banks"][id].get("gramsEach").is_some()
            {
                continue;
            }
            let (code, size, _) = plates::selection(&before, k);
            let (new_code, new_size, _) = plates::selection(&after, k);
            // Neither a flip nor measuring a named part's projecting
            // ring changes that part. Custom parts are identified by size.
            let ring = |a: &Assembly| {
                a.hardware
                    .banks
                    .get(id)
                    .and_then(|b| b.extension)
                    .map(|e| (e.span(), e.diameter))
            };
            if (code, size) != (new_code, new_size)
                || (code.is_none() && ring(&before) != ring(&after))
            {
                if let Some(bank) = out["hardware"]["banks"][id].as_object_mut() {
                    bank.remove("gramsEach");
                }
            }
        }
    }
    // A dimension can be released, so the list of lengths is replaced as a unit.
    if let Some(map) = patch.get("lengths") {
        out["lengths"] = map.clone()
    }
    doc["design"]["linkage"] = out;
    doc["version"] = json!(2);
    Ok(())
}
pub fn locked(previous: &Value, doc: &Value, result: &Solved) -> Result<()> {
    let prev = &previous["design"]["linkage"];
    let cur = &doc["design"]["linkage"];
    if !prev.is_object() || prev["layout"] != cur["layout"] {
        return Ok(());
    }
    if let Some(keys) = prev["locks"].as_array() {
        for k in keys
            .iter()
            .filter(|k| cur["locks"].as_array().is_some_and(|v| v.contains(k)))
        {
            let id = k.as_str().ok_or("Unknown point lock.")?;
            let same = if id == "R" {
                project::solve_doc(previous)?.p["rear"].distance(result.p["rear"]) < 1e-7
            } else {
                prev["points"][id] == cur["points"][id]
            };
            if !same {
                return Err(format!(
                    "Point {id} is locked. Release it before changing its position."
                ));
            }
        }
    }
    if let Some(lengths) = prev["lengths"].as_object() {
        for (name, x) in lengths {
            if let Some(y) = cur["lengths"].get(name) {
                if x != y {
                    return Err(format!("Unlock {name} before changing its length."));
                }
            }
        }
    }
    Ok(())
}

// Return the nearest point on the locus for zero, one or two distance
// constraints. Extra dimensions are checked at the solution.
fn snap(base: &Pose, mut to: V, key: usize, a: &Assembly) -> Result<V> {
    let mut circles = vec![];
    for (name, radius) in &a.lengths {
        let (i, j) = indices(name)?;
        if i == key || j == key {
            circles.push((base[if key == i { j } else { i }], *radius))
        }
    }
    if let Some(&(q, r)) = circles.first() {
        if let Some(&(t, s)) = circles.iter().find(|(t, _)| q.distance(*t) > 1e-9) {
            let len = t.distance(q);
            let u = (t - q) / len;
            check(
                len < r + s + 1e-7 && len > (r - s).abs() - 1e-7,
                "These two locked lengths cannot meet.",
            )?;
            let along = (r * r - s * s + len * len) / (2. * len);
            let h = (r * r - along * along).max(0.).sqrt();
            let side = if cross(u, to - q) >= 0. { 1. } else { -1. };
            to = q + u * along + u.perp() * (h * side);
        } else {
            let delta = if to.distance(q) < 1e-8 {
                base[key] - q
            } else {
                to - q
            };
            to = q + delta.norm() * r;
        }
    }
    check(
        circles
            .iter()
            .all(|(c, r)| (c.distance(to) - r).abs() < 1e-5),
        "This point is overconstrained. Release a dimension.",
    )?;
    Ok(to)
}
pub fn move_point(d: &Design, s: &Solved, args: &Value) -> Result<Value> {
    let a = setup(d)?;
    let name = args["point"].as_str().ok_or("Select a point.")?;
    let i = a
        .nodes()
        .into_iter()
        .find(|k| KEYS[*k] == name)
        .ok_or("That point is not in this layout.")?;
    if a.locks.contains(name) {
        return Err(format!("Point {name} is locked."));
    }
    let points = a.pose(s.p["rear"])?;
    let desired: Pair =
        serde_json::from_value(args["to"].clone()).map_err(|_| "Enter X and Y in millimeters.")?;
    let target = snap(&points, v(desired), i, a)?;
    if i == R {
        check(target.x < 0., "Place R behind the BB.")?;
        Ok(
            json!({"g":{"bbMode":"drop","drop":target.y,"rearMode":"horizontal","chainX":-target.x}}),
        )
    } else {
        Ok(json!({"linkage":{"points":{(name):pair(target)}}}))
    }
}

// A frame-eye chip is a real geometry change. Preserve the physical
// links, restore the same extended shock length and level the tire
// contacts before comparing the two frames.
pub fn chip(doc: &Value, args: &Value) -> Result<Value> {
    let d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    let mut s = project::solve_doc(doc)?;
    let a = setup(&d)?;
    let offset: Pair = serde_json::from_value(args["offset"].clone())
        .map_err(|_| "Enter X and Y for the E-eye offset.")?;
    let m = motion::Mechanism::new(a, s.p["rear"])?;
    let pose = m.flip(v(offset))?;
    let frame = forces::Bike::from(&d, &s).ground(pose[R], 0.)?;
    let pitch = frame.pitch;
    let rot = |p: V| turn(p, pitch.to_radians());
    let mut trial = a.clone();
    for i in a.nodes().into_iter().filter(|&i| i != R) {
        trial.points.insert(KEYS[i].into(), pair(rot(pose[i])));
    }
    let h = &mut trial.hardware;
    h.hose_anchor = pair(rot(v(h.hose_anchor)));
    let carrier = if a.brake == Brake::Arm {
        M
    } else if a.layout.axle_arm() {
        A
    } else {
        C
    };
    h.hose_end = pair(rot(turn(
        v(h.hose_end),
        angle(m.base[carrier] - m.base[R], pose[carrier] - pose[R]),
    )));
    if trial.center == Center::Frame {
        let cg = rot(xy(a.cg_x, a.cg_height - (d.g.rear_dia / 2. - m.base[R].y)));
        trial.cg_x = cg.x;
        trial.cg_height = frame.bb + cg.y;
    }
    let mut fields = json!({
        "frontMode":"stack","reach":frame.reach,"stack":frame.stack,"headAngle":frame.head,
        "rearMode":"horizontal","chainX":-rot(pose[R]).x,"bbMode":"drop","drop":rot(pose[R]).y,
        "seatOffset":s.m["seatOffset"],"saddleMode":"polar","seatAngle":frame.seat,"saddleHeight":s.m["saddleHeight"],
        "barAngle":d.g.bar_angle+pitch,"saddleTilt":d.g.saddle_tilt+pitch
    });
    if !d.g.saddle_rails {
        fields["saddleAxisPitch"] = json!(d.g.saddle_axis_pitch + pitch)
    }
    let patch = json!({"g":fields,"linkage":trial});
    let candidate = project::update(doc, &patch)?;
    let next = project::solve_doc(&candidate)?;
    let axle = s.p["front"];
    s.pt("rear", pose[R]);
    let check = crate::swap::drift(&d, &s, &next, pitch, axle, true)?;
    let new_p = trial.pose(next.p["rear"])?;
    for (i, j) in a.edges() {
        if (new_p[i].distance(new_p[j]) - m.base[i].distance(m.base[j])).abs() > 1e-5 {
            return Err("A rigid member changed length during the chip trial.".into());
        }
    }
    Ok(
        json!({"patch":patch,"pitch":pitch,"checks":check,"reverse":pair(-rot(v(offset))),"after":project::brief(&candidate)?}),
    )
}
