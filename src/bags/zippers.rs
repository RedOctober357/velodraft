//! Straight zipper tape is measured in the local panel plane. Every
//! segment is checked against the whole boundary, including rounded
//! corners and recesses. A fit warning never deletes a user's sketch.
use super::{EPS, Kind, Plan, ZipFace, Zipper, closer, contains, crossing, edges, span};
use crate::{
    form::rotate,
    math::{V, Z, xy},
};

fn ends(z: &Zipper) -> (V, V) {
    (xy(z.a[0], z.a[1]), xy(z.b[0], z.b[1]))
}

fn fits(path: &[V], z: &Zipper) -> bool {
    let (a, b) = ends(z);
    let margin = z.width / 2.;
    if !contains(path, a) || !contains(path, b) || a.distance(b) < EPS {
        return false;
    }
    edges(path).all(|(c, d)| closer(a, b, c, d, margin + EPS) + EPS >= margin)
}

fn automatic(p: &Plan) -> Option<Zipper> {
    if p.spec.kind == Kind::Bar || p.profile.len() < 3 {
        return None;
    }
    let (low, high) = span(&p.profile, xy(0., 1.));
    if high - low < 21. {
        return None;
    }
    let y = high - ((high - low) * 0.36).min(20.);
    let mut cuts = Vec::new();
    for (a, b) in edges(&p.profile) {
        if (a.y > y) != (b.y > y) {
            cuts.push(a.lerp(b, (y - a.y) / (b.y - a.y)).x)
        }
    }
    cuts.sort_by(f64::total_cmp);
    let mut interval = (0., 0.);
    for range in cuts.chunks_exact(2) {
        if range[1] - range[0] > interval.1 - interval.0 {
            interval = (range[0], range[1]);
        }
    }
    let (start, end) = interval;
    let span = end - start;
    if span < 38. {
        return None;
    }
    // A is always the pull end. Preserve the original high-X pull.
    let z = Zipper {
        face: ZipFace::Outer,
        a: [end - (span * 0.19).min(17.), y],
        b: [start + (span * 0.17).min(14.), y],
        width: 5.,
        color: p
            .spec
            .finish
            .as_ref()
            .map_or("#ed8f32", |f| f.zip.as_str())
            .to_owned(),
    };
    (z.check().is_ok() && fits(&p.profile, &z)).then_some(z)
}

pub(super) fn evaluate(p: &mut Plan) {
    let Some(rows) = &p.spec.zippers else {
        if let Some(z) = automatic(p) {
            p.zippers.push(z)
        }
        return;
    };
    // Always resolve from the saved endpoints. Repeated solves and reuse on
    // another bike must not accumulate successive rotations or rescale tape.
    p.zippers.clone_from(rows);
    if let Some((saved, current)) = p
        .spec
        .zipper_basis
        .zip(p.zipper_basis)
        .filter(|(a, b)| a != b)
    {
        let from = xy(saved[0], saved[1]);
        let to = xy(current[0], current[1]);
        let turn = (current[2] - saved[2]).to_radians();
        for z in &mut p.zippers {
            for end in [&mut z.a, &mut z.b] {
                let point = to + rotate(xy(end[0], end[1]) - from, Z, turn);
                *end = [point.x, point.y];
            }
        }
    }
    let rows = &p.zippers;
    for (i, z) in rows.iter().enumerate() {
        let n = i + 1;
        let (a, b) = ends(z);
        if a.distance(b) < EPS {
            p.warnings
                .push(format!("Zipper {n} has no length. Move A or B."));
            continue;
        }
        if !fits(&p.profile, z) {
            p.warnings.push(format!("Zipper {n} leaves the panel or overlaps its edge. Move the ends inward or use narrower tape."));
        }
        // Group by zipper. Sixteen crossing tapes should not produce
        // 120 separate alerts, especially in a narrow workshop panel.
        let mut crossed = Vec::new();
        let mut overlapped = Vec::new();
        for (j, other) in rows[..i]
            .iter()
            .enumerate()
            .filter(|(_, q)| q.face == z.face)
        {
            let (c, d) = ends(other);
            if c.distance(d) < EPS {
                continue;
            }
            let separation = (z.width + other.width) / 2.;
            if closer(a, b, c, d, separation + EPS) < separation - EPS {
                if crossing(a, b, c, d).is_some() {
                    crossed.push((j + 1).to_string());
                } else {
                    overlapped.push((j + 1).to_string());
                }
            }
        }
        for (verb, others) in [("crosses", crossed), ("overlaps", overlapped)] {
            if !others.is_empty() {
                let what = if others.len() == 1 {
                    "zipper"
                } else {
                    "zippers"
                };
                p.warnings.push(format!(
                    "Zipper {n} {verb} {what} {} on the same face.",
                    others.join(", ")
                ));
            }
        }
    }
}
