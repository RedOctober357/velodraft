//! Round moving tubes. All controls are in the rigid link's own frame.
//! A bend point is the intersection of its two extended tangents. The
//! projected station follows the two pivots, even as the bike moves.
use super::*;
use crate::{
    form::{form_bends, rotate},
    math::Z,
    model::FormedBend,
};
use hardware::{Bar, across};
pub mod collars;
mod cuts;
mod pages;
pub use pages::{Member, study};

const EPS: f64 = 1e-7;
pub const MAX_SAG: f64 = 0.04;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Barrel {
    pub diameter: f64,
    pub width: f64,
    /// Distance from the bike center plane, always positive. When absent
    /// the target is centered at the end of the tube, including shift.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub center: Option<f64>,
}

#[derive(Clone, Default, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct End {
    /// Lateral adjustment of only this tube relative to its joint plane.
    pub shift: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target: Option<Barrel>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Corner {
    pub at: f64,
    #[serde(default)]
    pub rise: f64,
    #[serde(default)]
    pub outward: f64,
    pub radius: f64,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub die: String,
}

#[derive(Clone, Default, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct Stock {
    /// Blank extends past both virtual pivot axes. Keep these distances
    /// independent of the changing rim lengths and tangent marks.
    pub lead: f64,
    pub tail: f64,
    pub die_clock: f64,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub material: String,
    /// Stock number used to match shop inventory, separate from material.
    #[serde(skip_serializing_if = "String::is_empty")]
    pub spec: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub od: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub wall: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub density: Option<f64>,
    pub start: End,
    pub finish: End,
    pub bends: Vec<Corner>,
}

#[derive(Clone, Default, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct PairSpec {
    pub drive: Stock,
    /// A missing left profile shares the input values, never a solved
    /// shape. The non-drive pivot offsets still come from its own side.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left: Option<Stock>,
}
impl PairSpec {
    pub fn at(&self, side: usize) -> &Stock {
        if side == 0 {
            &self.drive
        } else {
            self.left.as_ref().unwrap_or(&self.drive)
        }
    }
}

pub fn codes(layout: Layout) -> &'static [&'static str] {
    match layout {
        Layout::Direct => &["AR", "RF", "AF"],
        Layout::Twin => &["AB", "BC", "BR", "CR"],
        Layout::Floating => &["AB", "BC", "AE"],
        Layout::Six => &["AB", "BC", "JH"],
        _ => &["AB", "BC"],
    }
}
pub fn validate(a: &Assembly) -> Result<()> {
    let h = &a.hardware;
    for (key, pair) in &h.members {
        check(
            codes(a.layout).contains(&key.as_str()),
            &format!("No moving tube {key} on this layout."),
        )?;
        for section in std::iter::once(&pair.drive).chain(pair.left.iter()) {
            let od = section.od.unwrap_or(h.od);
            let wall = section.wall.unwrap_or(h.wall);
            validate_number(od, 4., 120., "moving tube diameter")?;
            validate_number(wall, 0.1, 20., "moving tube wall")?;
            check(
                2. * wall < od,
                &format!("{key} wall reaches the tube center."),
            )?;
            validate_number(
                section.density.unwrap_or(h.density),
                0.1,
                30.,
                "moving tube density",
            )?;
            validate_number(section.lead, 0., 2000., "stock ahead of first pivot")?;
            validate_number(section.tail, 0., 2000., "stock beyond last pivot")?;
            validate_number(section.die_clock, 0., 360., "die orientation (degrees)")?;
            check(
                section.material.len() <= 90 && !section.material.chars().any(char::is_control),
                "Check the moving tube material.",
            )?;
            check(
                section.spec.len() <= 240 && !section.spec.chars().any(char::is_control),
                "Check the moving tube stock number.",
            )?;
            for end in [&section.start, &section.finish] {
                validate_number(end.shift, -250., 250., "tube end shift")?;
                if let Some(b) = &end.target {
                    validate_number(b.diameter, 3., 250., "target OD")?;
                    validate_number(b.width, 1., 500., "target width")?;
                    if let Some(z) = b.center {
                        validate_number(z, 0., 500., "target center")?;
                    }
                }
            }
            check(
                section.bends.len() <= 6,
                "Use up to six bends per moving tube.",
            )?;
            let mut prev = 0.;
            for b in &section.bends {
                validate_number(b.at, 0.01, 99.99, "station along the pivot line (%)")?;
                check(
                    b.at > prev,
                    "Place bend stations in increasing order from the first pivot.",
                )?;
                prev = b.at;
                validate_number(b.rise, -300., 300., "bend height")?;
                validate_number(b.outward, -300., 300., "bend outward")?;
                validate_number(b.radius, 1., 5000., "bend radius")?;
                check(
                    b.die.len() <= 150 && !b.die.chars().any(char::is_control),
                    "Check the die reference.",
                )?;
            }
        }
    }
    Ok(())
}

#[derive(Debug, Clone, Copy, Serialize)]
pub struct Station {
    pub point: V,
    pub run: f64,
}
#[derive(Debug)]
pub struct Trace {
    pub start: V,
    pub finish: V,
    pub bends: Vec<FormedBend>,
    pub path: Vec<Station>,
    pub length: f64,
    pub od: f64,
    pub errors: Vec<String>,
}

pub fn sign(side: usize) -> f64 {
    if side == 0 { 1. } else { -1. }
}
pub fn hand(side: usize) -> &'static str {
    if side == 0 { "Drive" } else { "Non-drive" }
}

pub fn trace(
    a: &Assembly,
    p: &Pose,
    hub: f64,
    ends: (usize, usize),
    side: usize,
    stock: &Stock,
) -> Trace {
    let lateral = Z * sign(side);
    let start = across(a, p, ends.0, hub, side) + lateral * stock.start.shift;
    let finish = across(a, p, ends.1, hub, side) + lateral * stock.finish.shift;
    let dir = (finish - start).perp().norm();
    let od = stock.od.unwrap_or(a.hardware.od);
    let corners: Vec<_> = stock
        .bends
        .iter()
        .map(|b| {
            (
                start.lerp(finish, b.at * 0.01) + dir * b.rise + lateral * b.outward,
                b.radius,
            )
        })
        .collect();
    let mut errors = vec![];
    let (mut bends, done, last) = form_bends(start, finish, &corners, od, &mut |msg| {
        errors.push(msg.to_string())
    });
    if (finish - start).side().len() < 0.01 {
        errors.push("The projected pivot centers coincide.".into());
    }
    if bends.len() != stock.bends.len() && errors.is_empty() {
        errors.push("A bend is straight. Adjust the offset or remove that station.".into());
    }
    let mut path = vec![Station {
        point: start,
        run: 0.,
    }];
    let length;
    if errors.is_empty() {
        for b in &bends {
            if b.run > path.last().unwrap().run + EPS {
                path.push(Station {
                    point: b.start,
                    run: b.run,
                });
            }
            // True arc stations bound the chord sag. The sweep expands
            // each chord to enclose the material between sample stations.
            let n = (b.turn.to_radians() / (2. * (1. - MAX_SAG / b.radius).acos()))
                .ceil()
                .max(2.) as usize;
            let r = b.start - b.center;
            let axis = r.cross(b.end - b.center).norm();
            for k in 1..=n {
                let t = k as f64 / n as f64;
                let point = if k == n {
                    b.end
                } else {
                    b.center + rotate(r, axis, t * b.turn.to_radians())
                };
                path.push(Station {
                    point,
                    run: b.run + b.arc * t,
                });
            }
        }
        length = done + last.distance(finish);
        if length > path.last().unwrap().run + EPS {
            path.push(Station {
                point: finish,
                run: length,
            });
        }
    } else {
        // Keep the control polygon visible for correction. None of its
        // sharp corners can supply a bend table or a developed template.
        bends.clear();
        for point in corners.into_iter().map(|(q, _)| q).chain([finish]) {
            let prior = *path.last().unwrap();
            path.push(Station {
                point,
                run: prior.run + prior.point.distance(point),
            });
        }
        length = path.last().unwrap().run;
    }
    Trace {
        start,
        finish,
        bends,
        path,
        length,
        od,
        errors,
    }
}

impl Trace {
    pub fn add_bars(&self, code: &str, part: &str, side: usize, list: &mut Vec<Bar>) {
        for pair in self.path.windows(2) {
            let mut bar = Bar::make(
                code,
                part,
                hand(side),
                pair[0].point,
                pair[1].point,
                self.od / 2.,
                "tube",
            );
            // The centerline run is exact even on the rendered arc chords.
            bar.length = pair[1].run - pair[0].run;
            list.push(bar);
        }
    }

    /// The bridge stays on its original projected station. Solve inside
    /// the true arc for bends or by linear interpolation on a tangent.
    pub fn at(&self, fraction: f64) -> V {
        let forward = (self.finish - self.start).side().norm();
        let x = (self.finish - self.start).dot(forward) * fraction.clamp(0., 1.);
        let project = |q: V| (q - self.start).dot(forward);
        if x <= 0. {
            return self.start;
        }
        for b in &self.bends {
            if project(b.start) <= x && x <= project(b.end) {
                let r = b.start - b.center;
                let axis = r.cross(b.end - b.center).norm();
                let at = |t| b.center + rotate(r, axis, t);
                let (mut low, mut high) = (0., b.turn.to_radians());
                for _ in 0..44 {
                    let mid = (low + high) * 0.5;
                    if project(at(mid)) < x {
                        low = mid
                    } else {
                        high = mid
                    }
                }
                return at((low + high) * 0.5);
            }
        }
        for q in self.path.windows(2) {
            let (left, right) = (q[0].point, q[1].point);
            let span = project(right) - project(left);
            if span > EPS && project(right) + EPS >= x {
                return left.lerp(right, ((x - project(left)) / span).clamp(0., 1.));
            }
        }
        self.finish
    }
}

/// The circular miter target is an outside envelope only. It is distinct
/// from a bearing pocket or lug bore. Centered through targets contribute
/// a half-cylinder on each hand.
#[derive(Debug, Clone, Copy, Serialize)]
pub struct Target {
    pub code: &'static str,
    pub joint: &'static str,
    pub side: i8,
    pub diameter: f64,
    pub low: f64,
    pub high: f64,
    #[serde(skip)]
    pub pivot: usize,
}
pub fn targets(a: &Assembly, p: &Pose, hub: f64) -> Vec<Target> {
    let mut out = vec![];
    for &code in codes(a.layout) {
        let Some(pair) = a.hardware.members.get(code) else {
            continue;
        };
        let (i, j) = editing::indices(code).expect("validated member");
        for side in [0, 1] {
            let spec = pair.at(side);
            let s = sign(side);
            for (pivot, end) in [(i, &spec.start), (j, &spec.finish)] {
                let Some(b) = &end.target else { continue };
                let center = b
                    .center
                    .unwrap_or_else(|| across(a, p, pivot, hub, side).z * s + end.shift);
                let z0 = s * (center - b.width / 2.).max(0.);
                let z1 = s * (center + b.width / 2.);
                if center < 0. || (z0 - z1).abs() < EPS {
                    continue;
                }
                out.push(Target {
                    code,
                    joint: KEYS[pivot],
                    pivot,
                    side: s as i8,
                    diameter: b.diameter,
                    low: z0.min(z1),
                    high: z0.max(z1),
                });
            }
        }
    }
    out
}
