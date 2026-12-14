//! Distances between independently routed moving tubes. Keep a conservative
//! capsule through each endpoint's longest remaining generator. The pose
//! rotates each assembly as a rigid body, so the terminal trims are constant.
use super::*;

pub(super) struct Limits {
    code: String,
    side: &'static str,
    tips: [Option<f64>; 2],
}

pub(super) fn limits(m: &Mechanism, hub: f64) -> Vec<Limits> {
    members::study(m.spec, &m.base, hub, false)
        .into_iter()
        .map(|q| Limits {
            code: q.code,
            side: q.side,
            tips: q.cuts.map(|c| {
                if !q.wrap_ready {
                    return None;
                }
                c.contact.map(|d| d.tip)
            }),
        })
        .collect()
}

struct Run<'a> {
    code: &'a str,
    side: &'static str,
    spans: &'a [Bar],
    limits: Option<&'a Limits>,
}

impl Run<'_> {
    fn endpoint(&self, i: usize) -> V {
        if i == 0 {
            self.spans[0].start
        } else {
            self.spans.last().unwrap().end
        }
    }
    fn tip(&self, i: usize) -> Option<f64> {
        self.limits.and_then(|q| q.tips[i])
    }
    fn segment(&self, i: usize) -> (V, V, f64) {
        let bar = &self.spans[i];
        let mut start = bar.start;
        let mut end = bar.end;
        if i == 0 || i + 1 == self.spans.len() {
            let tangent = (end - start).norm();
            if i == 0 {
                start = start + tangent * self.tip(0).unwrap_or_default();
            }
            if i + 1 == self.spans.len() {
                end = end - tangent * self.tip(1).unwrap_or_default();
            }
        }
        (start, end, bar.radius)
    }
}

// Axis-aligned bounds reject distant chords before a segment solve. The
// limit includes the larger chord radius on the sampled bend segments.
fn distant(a: V, b: V, c: V, d: V, limit: f64) -> bool {
    let clear =
        |a: f64, b: f64, c: f64, d: f64| a.max(b) + limit < c.min(d) || c.max(d) + limit < a.min(b);
    limit <= 0.
        || clear(a.x, b.x, c.x, d.x)
        || clear(a.y, b.y, c.y, d.y)
        || clear(a.z, b.z, c.z, d.z)
}

fn compare(x: &Run, y: &Run, scan: &mut Scan, bridge: &str) {
    if x.limits.is_none() && y.limits.is_none() {
        return;
    }
    let cross = x.side != y.side;
    let (check, side) = if x.code == "BRG" || y.code == "BRG" {
        let arm = if x.code == "BRG" { y } else { x };
        if arm.code == bridge {
            return;
        }
        ("Bridge / arm", arm.side)
    } else if cross {
        ("Between arm sides", "Both")
    } else {
        ("Arm / arm", x.side)
    };
    // Common, same-hand terminal joints without two separate supports
    // are intentional attachments. Skip their facing terminal tangents
    // only. Still compare the bends and all other spans for crossings.
    let mut joint = None;
    if !cross {
        for (i, a) in x.code.as_bytes().iter().enumerate() {
            if let Some(j) = y.code.as_bytes().iter().position(|b| b == a) {
                let radius = x.spans[0].radius + y.spans[0].radius;
                let separate = (x.endpoint(i) - y.endpoint(j)).z.abs() > radius;
                if !separate {
                    joint = Some((i * (x.spans.len() - 1), j * (y.spans.len() - 1)));
                }
            }
        }
    }
    let mut best = scan
        .rows
        .get(&(check, side))
        .map_or(f64::INFINITY, |g| g.value);
    let mut pair = None;
    for i in 0..x.spans.len() {
        let (a, b, r) = x.segment(i);
        for j in 0..y.spans.len() {
            if joint == Some((i, j)) {
                continue;
            }
            let (c, d, s) = y.segment(j);
            if distant(a, b, c, d, best + r + s) {
                continue;
            }
            let hit = segment(a, b, c, d, r, s);
            if hit.0 + 1e-9 < best {
                best = hit.0;
                pair = Some(hit)
            }
        }
    }
    if let Some(hit) = pair {
        scan.add(
            check,
            side,
            || {
                if cross && side == "Both" {
                    format!("{} {} · {} {}", x.code, x.side, y.code, y.side)
                } else {
                    format!("{} · {}", x.code, y.code)
                }
            },
            hit,
        )
    }
}

pub(super) fn sweep(cfg: &Fixture, scan: &mut Scan, a: &Assembly, bars: &[Bar]) {
    if cfg.trims.is_empty() {
        return;
    }
    let mut runs = Vec::new();
    let bridge = match a.layout {
        Layout::Direct => "RF",
        Layout::Twin => "CR",
        _ => "BC",
    };
    for spans in bars.chunk_by(|x, y| x.code == y.code && x.side == y.side) {
        let b = &spans[0];
        if b.class != "tube" {
            continue;
        }
        let now = Run {
            code: &b.code,
            side: b.side,
            spans,
            limits: cfg
                .trims
                .iter()
                .find(|e| e.code == b.code && e.side == b.side),
        };
        for prior in &runs {
            compare(prior, &now, scan, bridge);
        }
        runs.push(now)
    }
}
