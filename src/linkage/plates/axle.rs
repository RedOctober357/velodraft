//! Nominal axial mock-up. A boss or eye uses a single through bolt.
//! Each moving lug uses its own shorter bolt with its head on the
//! bearing side. Model an external receiver only. No inferred thread
//! geometry, torque, preload, allowable overlap or material strength.
use super::*;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct Pack {
    /// None leaves the support spacer at its calculated length.
    pub spacer: Option<f64>,
    pub shims: Vec<f64>,
    pub spacer_od: Option<f64>,
    /// Between the opposite inner-ring face and the bolt head or nut.
    /// At the shock eye this is a washer outside the plate.
    pub cap: f64,
    pub cap_od: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Bolt {
    pub diameter: f64,
    pub head_od: f64,
    pub head_height: f64,
    /// Under-head face to the tip. Usable thread is a measured subinterval.
    pub length: f64,
    pub start: f64,
    pub end: f64,
    pub nut_od: f64,
    pub nut_height: f64,
    /// Receiver thread measured from the near contact face.
    pub inset: f64,
    pub depth: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bottom: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct Trial {
    pub drive: Pack,
    /// None means a matching pair. An independent pack is never merged
    /// with the drive values. Its zero dimensions are deliberate.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left: Option<Pack>,
    pub head_on_drive: bool,
    pub tolerance: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bolt: Option<Bolt>,
    /// One reading for this whole pivot, excluding bearings.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub grams: Option<f64>,
}
impl Trial {
    pub(in crate::linkage) fn same_parts(&self, other: &Trial) -> bool {
        let physical = |b: &Option<Bolt>| {
            b.clone().map(|mut q| {
                q.target = None;
                q
            })
        };
        self.drive == other.drive
            && side_pack(self, 1) == side_pack(other, 1)
            && physical(&self.bolt) == physical(&other.bolt)
    }
}
impl Default for Trial {
    fn default() -> Self {
        Self {
            drive: Pack::default(),
            left: None,
            head_on_drive: true,
            tolerance: 0.,
            bolt: None,
            grams: None,
        }
    }
}

impl Pack {
    fn validate(&self) -> Result<()> {
        if let Some(x) = self.spacer {
            validate_number(x, 0., 360., "measured spacer length")?;
        }
        check(self.shims.len() <= 16, "Enter up to 16 shims per side.")?;
        check(
            self.shims.is_empty() || self.spacer.is_some(),
            "Enter a spacer length before adding shims. Enter zero for shims alone.",
        )?;
        for &mm in &self.shims {
            validate_number(mm, 0.001, 25., "shim thickness")?;
        }
        for od in [self.spacer_od, self.cap_od].into_iter().flatten() {
            validate_number(od, 1., 180., "spacer or cap contact OD")?;
        }
        validate_number(self.cap, 0., 100., "end cap thickness")
    }
}
impl Bolt {
    fn validate(&self) -> Result<()> {
        for (n, min, max, label) in [
            (self.diameter, 1., 80., "bolt shank diameter"),
            (self.head_od, 1., 180., "head OD"),
            (self.head_height, 0.1, 120., "head height"),
            (self.length, 0.1, 800., "under-head length"),
            (self.start, 0., 800., "first bolt thread"),
            (self.end, 0.1, 800., "last bolt thread"),
            (self.nut_od, 1., 180., "receiver OD"),
            (self.nut_height, 0.1, 180., "receiver height"),
            (self.inset, 0., 180., "receiver thread inset"),
            (self.depth, 0.01, 180., "usable receiver thread"),
        ] {
            validate_number(n, min, max, label)?;
        }
        check(
            self.head_od > self.diameter && self.nut_od > self.diameter,
            "The head and receiver must be wider than the shank.",
        )?;
        check(
            self.start < self.end && self.end <= self.length,
            "Measure the bolt threads from under the head. First thread must precede last thread. Both must be on the bolt.",
        )?;
        if let Some(x) = self.target {
            validate_number(x, 0.001, 180., "target overlap")?;
        }
        if let Some(x) = self.bottom {
            validate_number(x, 0.01, self.nut_height, "blind receiver depth")?;
            check(
                self.nut_height - x > EPS,
                "The blind floor needs a positive wall thickness. Omit its depth for an open nut.",
            )?;
        }
        check(
            self.depth + self.inset <= self.bottom.unwrap_or(self.nut_height) + EPS,
            "The receiver thread cannot extend beyond the measured depth.",
        )
    }
}

pub(super) fn validate(layout: Layout, s: &Setup) -> Result<()> {
    for (id, v) in &s.axles {
        let k = sets(layout)
            .iter()
            .flatten()
            .copied()
            .find(|k| KEYS[*k] == id)
            .ok_or_else(|| format!("No {id} axle on these plates."))?;
        if !matches!(k, D | F | G) {
            check(
                v.head_on_drive,
                "A pair of lug bolts has one head at each bearing. Leave headOnDrive at its default.",
            )?;
        }
        validate_number(v.tolerance, 0., 5., "spacer comparison tolerance")?;
        if let Some(x) = v.grams {
            validate_number(x, 0.01, 5000., "hardware set weight")?;
        }
        v.drive.validate()?;
        if let Some(left) = &v.left {
            left.validate()?;
        }
        if let Some(b) = &v.bolt {
            b.validate()?;
        }
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct End {
    pub side: &'static str,
    pub required: f64,
    /// Positive Z magnitude toward this side of the frame.
    pub face: f64,
    pub cap_face: f64,
    pub cap_clearance: f64,
    pub spacer: f64,
    pub shims: f64,
    pub measured: bool,
    pub residual: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ThreadFit {
    pub overlap: f64,
    /// Positive means the plain shank stops before the receiver thread.
    pub shoulder_room: f64,
    /// Positive beyond the far receiver face. Negative is inset.
    pub tail: f64,
    /// Measured from the end of the shaft to the floor of a blind receiver.
    pub bottom_room: Option<f64>,
    pub target_margin: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Path {
    pub side: &'static str,
    /// Signed from bicycle center. Positive is drive.
    pub head: f64,
    pub receiver: f64,
    pub grip: f64,
    pub measured_grip: Option<f64>,
    pub fit: Option<ThreadFit>,
    pub measured_fit: Option<ThreadFit>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Plan {
    pub spec: Trial,
    pub split: bool,
    pub ends: [End; 2],
    pub paths: Vec<Path>,
    pub parts: Vec<Part>,
    pub holds: Vec<String>,
    pub notes: Vec<String>,
}

impl Bolt {
    fn fit(&self, grip: f64) -> ThreadFit {
        let near = grip + self.inset;
        let far = near + self.depth;
        let overlap = (self.end.min(far) - self.start.max(near)).max(0.);
        ThreadFit {
            overlap,
            shoulder_room: near - self.start,
            tail: self.length - grip - self.nut_height,
            bottom_room: self.bottom.map(|x| x + grip - self.length),
            target_margin: self.target.map(|x| overlap - x),
        }
    }
}
impl ThreadFit {
    fn check(&self, label: &str, holds: &mut Vec<String>) {
        if self.shoulder_room < -EPS {
            holds.push(format!(
                "{label} plain shoulder reaches {:.3} mm into the receiver thread.",
                -self.shoulder_room
            ));
        }
        if self.overlap <= EPS {
            holds.push(format!("{label} has no usable thread overlap."));
        } else if let Some(delta) = self.target_margin.filter(|v| *v < -EPS) {
            holds.push(format!(
                "{label} thread overlap falls {:.3} mm short of the entered target.",
                -delta
            ));
        }
        if let Some(room) = self.bottom_room.filter(|v| *v <= EPS) {
            holds.push(format!(
                "{label} shaft reaches the blind floor ({:.3} mm excess).",
                (-room).max(0.)
            ));
        }
    }
}

const SIDES: [&str; 2] = ["Drive", "Non-drive"];
fn side_pack(t: &Trial, i: usize) -> &Pack {
    if i == 1 {
        t.left.as_ref().unwrap_or(&t.drive)
    } else {
        &t.drive
    }
}
fn bore(h: &Hole) -> f64 {
    h.bearing.as_ref().map_or(h.through, |j| j.bearing.id)
}

fn check_contact(
    label: &str,
    h: &Hole,
    inside: bool,
    od: Option<f64>,
    holds: &mut Vec<String>,
    notes: &mut Vec<String>,
) {
    let crosses = h.bearing.is_some()
        && matches!(
            (inside, h.face),
            (true, Face::Outside) | (false, Face::Inside)
        );
    if let Some(outer) = od {
        if outer <= bore(h) + EPS {
            holds.push(format!(
                "{label} OD {outer:.2} mm leaves no land beyond the nominal bore."
            ));
        }
        if crosses && outer + EPS >= h.through {
            holds.push(format!(
                "{label} OD {outer:.2} mm cannot clear the {:.2} mm relief.",
                h.through
            ));
        } else if h.bearing.is_some() && outer + EPS >= h.diameter {
            holds.push(format!(
                "{label} OD reaches the outer ring. Check inner ring contact."
            ));
        }
    } else if crosses {
        holds.push(format!(
            "{label} crosses the shoulder. Measure its OD against the {:.2} mm relief.",
            h.through
        ));
    } else {
        notes.push(format!("{label} contact OD is unmeasured."));
    }
}

/// Compute required lengths first. A real stack can be measured against
/// them without moving the fixed plates or correcting the design silently.
pub(super) fn plan(t: &Trial, p: &Plate, h: &Hole) -> Plan {
    let id = h.id;
    let split = h.stack.as_ref().is_some_and(|x| !x.boss);
    let inward = h.stack.as_ref().is_none_or(|x| x.join == Join::Inboard);
    let mut holds = Vec::new();
    let mut notes = Vec::new();
    if let Some(b) = &t.bolt {
        if b.diameter > bore(h) + EPS {
            holds.push(format!(
                "{id} shank exceeds the nominal bore by {:.3} mm.",
                b.diameter - bore(h)
            ));
        } else if bore(h) - b.diameter > EPS {
            notes.push(format!(
                "{id} nominal bore minus shank is {:.3} mm. Check sleeves and fits.",
                bore(h) - b.diameter
            ));
        }
        for (component, diameter) in [("head", b.head_od), ("receiver", b.nut_od)] {
            if diameter <= bore(h) + EPS {
                holds.push(format!(
                    "{id} {component} OD {diameter:.2} mm leaves no land beyond the nominal bore. Check the sleeve and contact faces."
                ));
            }
        }
        if b.target.is_none() {
            notes.push(format!(
                "{id} thread overlap has no target. Verify it independently."
            ));
        }
    }
    if h.stack.is_none() && p.eye.as_ref().is_some_and(|e| e.trunnion) {
        holds.push(format!(
            "{id} a trunnion cannot use this through-bolt model."
        ));
    }
    let ends = [0, 1].map(|i| {
        let side = SIDES[i];
        let pack = side_pack(t, i);
        let (required, face, reach) = if let Some(x) = &h.stack {
            if inward {
                (x.spacer[i], x.race_out, x.reach_out)
            } else {
                (x.spacer[i], x.race_in, x.reach_in)
            }
        } else {
            (p.eye.as_ref().expect("shock end").boss, p.outer / 2., 0.)
        };
        let cap_face = face + if inward { pack.cap } else { -pack.cap };
        let cap_clearance = pack.cap - reach;
        let shims = pack.shims.iter().sum::<f64>();
        let spacer = pack.spacer.unwrap_or(required.max(0.));
        let measured = pack.spacer.is_some();
        let residual = required - spacer - shims;
        if measured && residual.abs() > t.tolerance + EPS {
            holds.push(format!(
                "{id} {side} {} is {:.3} mm {}.",
                if id == "F" { "stand-off" } else { "stack" },
                residual.abs(),
                if residual > 0. { "short" } else { "over" }
            ));
        }
        if t.bolt.is_some() || pack.cap > EPS {
            if cap_clearance < -EPS {
                holds.push(format!(
                    "{id} {side} cap ends {:.3} mm below the plate face.",
                    -cap_clearance
                ));
            } else if cap_clearance.abs() <= EPS && h.bearing.is_some() {
                notes.push(format!(
                    "{id} {side} cap contact is flush. Check clearance to the plate."
                ));
            }
        }
        if pack.cap > EPS {
            check_contact(
                &format!("{id} {side} cap"),
                h,
                !inward,
                pack.cap_od,
                &mut holds,
                &mut notes,
            );
        }
        if required > EPS || measured && spacer + shims > EPS {
            check_contact(
                &format!("{id} {side} spacer"),
                h,
                inward,
                pack.spacer_od,
                &mut holds,
                &mut notes,
            );
        }
        End {
            side,
            required,
            face,
            cap_face,
            cap_clearance,
            measured,
            spacer,
            shims,
            residual,
        }
    });
    let mut paths = vec![];
    let mut middle = [0.; 2];
    for i in 0..if split { 2 } else { 1 } {
        let sign = if i == 0 { 1. } else { -1. };
        let end = &ends[i];
        let (side, head, receiver, measured, residual) = if split {
            let x = h.stack.as_ref().unwrap();
            let z = x.contact[i]
                + if inward {
                    -x.support_width
                } else {
                    x.support_width
                };
            (
                end.side,
                sign * end.cap_face,
                sign * z,
                end.measured,
                end.residual,
            )
        } else {
            let mut ds = ends[0].cap_face;
            let mut nds = -ends[1].cap_face;
            if !t.head_on_drive {
                std::mem::swap(&mut ds, &mut nds);
            }
            (
                "Through",
                ds,
                nds,
                ends.iter().all(|z| z.measured),
                ends[0].residual
                    + ends[1].residual
                    + if id == "F" {
                        p.eye.as_ref().unwrap().residual
                    } else {
                        0.
                    },
            )
        };
        let label = format!("{id} {side}");
        let direction = if split {
            if inward { sign } else { -sign }
        } else if t.head_on_drive {
            1.
        } else {
            -1.
        };
        if (head - receiver) * direction <= EPS {
            holds.push(format!(
                "{label} contact planes cross. Resolve the support position first."
            ));
        }
        let grip = (head - receiver).abs();
        let measured_grip = measured.then_some(grip - residual);
        let fit = t.bolt.as_ref().map(|b| b.fit(grip));
        let measured_fit = t.bolt.as_ref().zip(measured_grip).map(|(b, g)| b.fit(g));
        if let Some(f) = &fit {
            f.check(&label, &mut holds);
        }
        if let Some(f) = &measured_fit
            && residual.abs() > EPS
        {
            f.check(&format!("{label} with measured parts"), &mut holds);
        }
        if split {
            middle[i] = if inward {
                receiver * sign
                    - t.bolt
                        .as_ref()
                        .map_or(0., |b| b.nut_height.max(b.length - grip))
            } else {
                head * sign - t.bolt.as_ref().map_or(0., |b| b.head_height)
            };
        }
        paths.push(Path {
            side,
            head,
            receiver,
            grip,
            measured_grip,
            fit,
            measured_fit,
        });
    }
    if split && middle[0] + middle[1] <= EPS {
        holds.push(format!(
            "{id} left and drive hardware meet or overlap by {:.3} mm.",
            (-middle[0] - middle[1]).max(0.)
        ));
    }
    if t.bolt.is_some() {
        notes.push(format!("{id} check actual threads, contact diameters, sleeves, retention, clearances and loads separately."));
    }
    Plan {
        spec: t.clone(),
        parts: solids(t, h, &ends, &paths),
        split,
        ends,
        paths,
        holds,
        notes,
    }
}

/// Signed endpoints from bike center. The shaft and receiver share the
/// modeled thread interval. The separate tip is an external check volume.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Part {
    pub kind: &'static str,
    pub side: i8,
    pub z0: f64,
    pub z1: f64,
    pub od: Option<f64>,
    pub bore: f64,
}
impl Part {
    fn new(kind: &'static str, side: i8, a: f64, b: f64, od: Option<f64>, bore: f64) -> Self {
        Self {
            kind,
            side,
            z0: a.min(b),
            z1: a.max(b),
            od,
            bore,
        }
    }
}
fn solids(t: &Trial, h: &Hole, ends: &[End; 2], paths: &[Path]) -> Vec<Part> {
    let mut items = vec![];
    for (i, end) in ends.iter().enumerate() {
        let pack = side_pack(t, i);
        if pack.cap <= EPS {
            continue;
        }
        let side = if i == 0 { 1 } else { -1 };
        items.push(Part::new(
            "cap",
            side,
            end.face * side as f64,
            end.cap_face * side as f64,
            pack.cap_od,
            bore(h),
        ));
    }
    if let Some(b) = &t.bolt {
        for (i, path) in paths.iter().enumerate() {
            let dir = (path.receiver - path.head).signum();
            let support_side = if i == 0 { 1 } else { -1 };
            let shared = paths.len() == 1;
            let head_side = if shared { -dir as i8 } else { support_side };
            let nut_side = if shared { -head_side } else { support_side };
            let tip = path.head + dir * b.length;
            let far = path.receiver + dir * b.nut_height;
            items.push(Part::new(
                "head",
                head_side,
                path.head,
                path.head - dir * b.head_height,
                Some(b.head_od),
                0.,
            ));
            items.push(Part::new(
                "shaft",
                if shared { 0 } else { support_side },
                path.head,
                tip,
                Some(b.diameter),
                0.,
            ));
            items.push(Part::new(
                "receiver",
                nut_side,
                path.receiver,
                far,
                Some(b.nut_od),
                b.diameter,
            ));
            if (tip - far) * dir > EPS {
                items.push(Part::new("tip", nut_side, far, tip, Some(b.diameter), 0.));
            }
        }
    }
    items
}

pub(in crate::linkage) struct Envelope {
    pub member: Option<&'static str>,
    pub pivot: usize,
    pub part: Part,
}

impl Envelope {
    pub fn label(&self) -> String {
        let id = KEYS[self.pivot];
        self.member.map_or_else(
            || format!("{id}-{}", self.part.kind),
            |code| format!("{code}-{id}"),
        )
    }
}

pub(in crate::linkage) fn combined(a: &Assembly, p: &Pose, hub: f64) -> Vec<Envelope> {
    let mut items = envelopes(a, p);
    items.extend(members::targets(a, p, hub).into_iter().map(|b| Envelope {
        member: Some(b.code),
        pivot: b.pivot,
        part: Part::new("target", b.side, b.low, b.high, Some(b.diameter), 0.),
    }));
    items
}

/// Construct once per sweep. Only external hardware is included. The
/// buried shaft would otherwise be tested against its own supports.
pub(in crate::linkage) fn envelopes(a: &Assembly, p: &Pose) -> Vec<Envelope> {
    let mut items = vec![];
    let Some(s) = active(a) else {
        return items;
    };
    if s.axles.is_empty() && !a.hardware.banks.values().any(|b| b.extension.is_some()) {
        return items;
    }
    for plate in reports(a, p) {
        for h in plate.holes {
            let pivot = KEYS
                .iter()
                .position(|id| *id == h.id)
                .expect("plate station");
            if let Some(ref plan) = h.axle {
                // Only the exposed portion of the spacer is swept. The
                // part inside a relief is already covered by the plate.
                // The stand-off at F ends at the mount, before the eye.
                for (i, side) in [1, -1].into_iter().enumerate() {
                    let pack = side_pack(&plan.spec, i);
                    let Some(od) = pack.spacer_od else { continue };
                    let inner = plate.gap / 2.;
                    let outer = plate.outer / 2.;
                    let (name, z0, z1) = if let Some(x) = &h.stack {
                        if x.join == Join::Inboard {
                            ("spacer", x.contact[i], x.race_in.min(inner))
                        } else {
                            ("spacer", x.race_out.max(outer), x.contact[i])
                        }
                    } else {
                        ("stand-off", inner - plan.ends[i].required, inner)
                    };
                    if z1 - z0 > EPS {
                        let sign = side as f64;
                        let part = Part::new(name, side, z0 * sign, z1 * sign, Some(od), bore(&h));
                        items.push(Envelope {
                            pivot,
                            part,
                            member: None,
                        });
                    }
                }
                for &part in &plan.parts {
                    if part.kind != "shaft" && part.od.is_some() {
                        items.push(Envelope {
                            pivot,
                            part,
                            member: None,
                        });
                    }
                }
            }
            if let Some(j) = h.bearing
                && let Some(e) = j.extension
                && e.diameter.is_some()
                && let Some(x) = h.stack
            {
                let lo = plate.gap / 2.;
                let hi = plate.outer / 2.;
                for side in [-1, 1] {
                    let sign = side as f64;
                    for (z0, z1) in [
                        (x.race_in, lo.min(x.race_in + e.inside)),
                        (hi.max(x.race_out - e.outside), x.race_out),
                    ] {
                        if z1 - z0 > EPS {
                            let part = Part::new(
                                "projection",
                                side,
                                z0 * sign,
                                z1 * sign,
                                e.diameter,
                                j.bearing.id,
                            );
                            items.push(Envelope {
                                pivot,
                                part,
                                member: None,
                            });
                        }
                    }
                }
            }
        }
    }
    items
}
