//! Compare measured external plate hardware with nearby moving parts.
//! Cylinders are filled and square-ended. Openings, internal contacts,
//! chamfers and thread profiles are intentionally outside this model.
use super::*;
use plates::axle::Envelope;
pub(super) fn cylinder(piece: &Envelope, p: &Pose) -> Solid {
    let part = &piece.part;
    Solid {
        centers: [p[piece.pivot].side(); 3],
        radius: part.od.expect("known radial size") / 2.,
        lo: part.z0,
        hi: part.z1,
    }
}

pub(super) fn bands(a: &Assembly, p: &Pose, hub: f64, drive: bool) -> Vec<serde_json::Value> {
    plates::axle::combined(a, p, hub)
        .iter()
        .filter(|e| e.part.side == if drive { 1 } else { -1 })
        .map(|q| {
            let c = cylinder(q, p);
            let band = c.radial(O);
            let (lo, hi) = if drive { (c.lo, c.hi) } else { (-c.hi, -c.lo) };
            serde_json::json!({"key":q.label(),
                "r0":band.low,"r1":band.high,"z0":lo,"z1":hi})
        })
        .collect()
}

pub(super) fn sweep(
    cfg: &Fixture,
    scan: &mut Scan,
    a: &Assembly,
    spec: Option<&plates::Setup>,
    bars: &[Bar],
    damper: &[Bar],
) {
    let p = &scan.pos.p;
    for (i, piece) in cfg.hardware.iter().enumerate() {
        let body = cylinder(piece, p);
        let sign = piece.part.side as f64;
        let hand = if sign > 0. { "Drive" } else { "Non-drive" };
        let id = KEYS[piece.pivot];
        let desc = || piece.label();
        let target = piece.member.is_some();
        scan.add(
            if target {
                "Tire / arm targets"
            } else {
                "Tire / plate hardware"
            },
            hand,
            desc,
            body.hoop(p[R], cfg.bike.rear_radius, cfg.rear_tire),
        );
        for item in cfg.frame.iter().chain(cfg.post.iter()) {
            scan.add(
                if target {
                    "Arm target / frame"
                } else {
                    "Plate hardware / frame"
                },
                hand,
                || format!("{} · {}", desc(), item.part),
                body.capsule(item),
            );
        }
        for item in damper {
            if target && matches!(piece.pivot, E | F) && item.code != "RES" {
                continue;
            }
            scan.add(
                if target {
                    "Arm target / shock"
                } else {
                    "Plate hardware / shock"
                },
                hand,
                || format!("{} · {}", desc(), item.part),
                body.capsule(item),
            );
        }
        for item in bars
            .iter()
            .filter(|b| b.class != "plate" && (b.code == "BRG" || !b.code.contains(id)))
        {
            scan.add(
                if target {
                    "Arm target / arm"
                } else {
                    "Plate hardware / arm"
                },
                hand,
                || format!("{} · {} {}", desc(), item.code, item.side),
                body.capsule(item),
            );
        }
        if (target || a.layout == Layout::Six)
            && let Some(spec) = spec
        {
            for (key, other) in bodies(a, spec, p, sign).filter(|(name, _)| !name.contains(id)) {
                scan.add(
                    if target {
                        "Arm target / plate"
                    } else {
                        "Hardware / other plate"
                    },
                    hand,
                    || format!("{} · {key}", desc()),
                    body.separation(&other),
                );
            }
        }
        for other in cfg.hardware[..i].iter().filter(|q| q.pivot != piece.pivot) {
            scan.add(
                if target {
                    "Arm target / hardware"
                } else {
                    "Plate hardware / hardware"
                },
                hand,
                || format!("{} · {}", desc(), other.label()),
                body.separation(&cylinder(other, p)),
            );
        }
        let band = body.radial(O);
        if sign > 0. {
            for (index, (r, z)) in cfg.rings.iter().enumerate() {
                let w = cfg.ring_thick.max(0.) / 2.;
                scan.add(
                    if target {
                        "Ring / arm targets"
                    } else {
                        "Ring / plate hardware"
                    },
                    hand,
                    || format!("{} · ring {}", desc(), index + 1),
                    body.ring(&band, (r - 14.).max(0.), *r, z - w, z + w),
                );
            }
        }
        if let Some(arms) = &cfg.arms {
            let outline = if sign > 0. { &arms.right } else { &arms.left };
            for w in outline.windows(2) {
                let lo = w[0][1].min(w[1][1]);
                let hi = w[0][1].max(w[1][1]) + cfg.crank_thick.max(0.);
                scan.add(
                    if target {
                        "Crank / arm targets"
                    } else {
                        "Crank / plate hardware"
                    },
                    hand,
                    || format!("{} · {} arm envelope", desc(), arms.source),
                    body.ring(&band, w[0][0], w[1][0], sign * lo, sign * hi),
                );
            }
        }
    }
}
