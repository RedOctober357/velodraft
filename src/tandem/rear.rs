//! Rebuild in local stoker coordinates, retaining independent stay offsets,
//! formed stock, bridge positions, hood contacts and plug/socket checks.
use super::*;

fn assemble(d: &Design, o: &Layout, drop: f64) -> Solved {
    let mut s = Solved::default();
    let top = up(o.back_seat) * o.back_tube;
    let high = top - up(o.back_seat) * o.join_drop;
    s.pt("rear", xy(-leg(o.rear, drop), drop));
    s.pt("stTop", top);
    s.pt("seatOrigin", O);
    s.pt("stBase", O);
    s.pt("ttA", high);
    s.pt("bb", O);
    s.set("chainstay", o.rear);
    s.set("seatCT", o.back_tube);
    s.set("seatAngle", o.back_seat);
    for (id, a, b) in [
        ("bb", -Z * (d.g.bb_width / 2.), Z * (d.g.bb_width / 2.)),
        ("st", O, top),
    ] {
        s.tubes.insert(
            id.into(),
            form::build(id, a, b, &d.tubes[id], &d.g, &mut s.issues),
        );
    }
    crate::solve::rebuild_stays(d, &mut s);
    crate::bridges::build(d, &mut s);
    miter::lengths(d, &mut s);
    crate::stock::evaluate(d, &mut s);
    crate::connections::evaluate(d, &mut s);
    for (key, value) in crate::clearance::axle_gaps(d, &s, s.p["rear"]) {
        if value < 0. {
            s.error(key,format!("Rear tire overlaps by {:.2} mm at the stoker station. Recheck rear center and bends.",-value));
        } else if value < d.g.min_gap {
            s.warn(
                key,
                format!(
                    "Rear tire gap {:.2} mm is below the master clearance target.",
                    value
                ),
            );
        }
    }
    s
}

pub(super) fn build(base: &Design, o: &Layout, drop: f64) -> Result<(Design, Solved), String> {
    let mut d = base.clone();
    d.extra_tubes.clear();
    d.fork_build = None;
    d.g.down_present = false;
    d.g.top_present = false;
    d.g.brace = false;
    d.g.st_first = true;
    d.g.ss_mount = if base.g.ss_mount == "axis" {
        "axis"
    } else {
        "top"
    }
    .into();
    d.g.ss_drop = o.seat_drop;
    d.g.bb_width = o.fabrication.width.unwrap_or(base.g.bb_width);
    d.g.chainstay = o.rear;
    d.g.drop = drop;
    let shell = &base.tubes["bb"];
    d.tubes.insert(
        "bb".into(),
        o.fabrication.profile(base, "SB", shell.h, shell.wall)?,
    );
    d.tubes.insert(
        "st".into(),
        o.fabrication.profile(base, "ST", o.st_od, 0.9)?,
    );
    for t in d.tubes.values_mut() {
        t.origins = [t.crop; 2];
        t.sync_sections();
    }
    // Crops are anchored at A tips. A different endpoint changes the
    // profile at B, and on tapered stays can also move the first tip.
    for _ in 0..18 {
        let s = assemble(&d, o, drop);
        let mut error: f64 = 0.;
        for (id, m) in &s.tubes {
            let mirror = id.ends_with('L') && !d.g.asymmetric;
            let key = if mirror { &id[..2] } else { id.as_str() };
            let Some(t) = d.tubes.get_mut(key).filter(|t| !t.sections.is_empty()) else {
                continue;
            };
            let i = usize::from(id.ends_with('L'));
            let origin = t.crop - m.trim_a;
            error = error.max((t.origins[i] - origin).abs());
            t.origins[i] = origin;
            if !mirror {
                let a = t.stock_section(origin);
                let b = t.stock_section(origin + m.length);
                for (value, next) in [
                    (&mut t.h, a.h),
                    (&mut t.w, a.w),
                    (&mut t.h2, b.h),
                    (&mut t.w2, b.w),
                ] {
                    error = error.max((*value - next).abs());
                    *value = next;
                }
            }
        }
        if error < 1e-6 {
            return Ok((d, s));
        }
    }
    Err("The stoker stay crops did not settle. Review the raw profile and end joints.".into())
}
pub(super) fn append(
    d: &Design,
    s: &Solved,
    o: &Layout,
    origin: V,
    saws: &Value,
    pieces: &mut Vec<Part>,
    notes: &mut Vec<String>,
    master: &Design,
) {
    for (id, name) in [
        ("cs", "Drive chainstay"),
        ("csL", "Non-drive chainstay"),
        ("ss", "Drive seatstay"),
        ("ssL", "Non-drive seatstay"),
        ("cbr", "Chainstay bridge"),
        ("sbr", "Seatstay bridge"),
    ] {
        if !s.tubes.contains_key(id) {
            continue;
        }
        let mut p = derived(d, s, id, name, origin, saws);
        if id.starts_with("cs") || id.starts_with("ss") {
            for fit in s.stay_joints.iter().filter(|r| r.spec.id == id) {
                let label = format!(
                    "{} {:?}",
                    if fit.spec.end == "A" { "Drop" } else { "Yoke" },
                    fit.spec.kind
                );
                if fit.spec.end == "A" {
                    p.a = label
                } else {
                    p.b = label
                }
                if fit.spec.draft {
                    p.hold("Confirm the plug or socket dimensions in Hardware fit.");
                }
                p.notes.extend(fit.notes.clone());
                for reason in &fit.holds {
                    p.hold(reason.clone());
                }
            }
            if p.a == "Square" {
                p.a = "Drop square".into();
                if !o.fabrication.square_drops {
                    p.hold("Confirm a flat, square end at the dropout offset or define a hood, plug or socket.");
                }
            }
            if p.b == "Square" {
                p.b = "Yoke".into();
                p.hold("Define the measured yoke end in Hardware fit.");
            }
            if p.b.starts_with("Yoke")
                && ((master.tubes["bb"].h - d.tubes["bb"].h).abs() > 1e-6
                    || (master.g.bb_width - d.g.bb_width).abs() > 1e-6)
            {
                p.hold("The stoker shell differs from the master. Refit the yoke on the intended shell before cutting.");
            }
        }
        pieces.push(p);
    }
    if master.g.ss_mount == "topTube" || master.g.ss_mount == "joint" {
        notes.push(
            "Seatstays use the stoker seat landing below C–T. Review this change from the master."
                .into(),
        );
    }
    if d.g.yoke {
        notes.push("Check the yoke at the stoker shell. The packet covers the stay ends, excluding yoke machining.".into());
    }
}
