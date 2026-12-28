//! On-disk panel and material inputs. Sparse presets keep their original wire
//! format. An absent attachment list asks for defaults, while [] disables them.
use super::profile;
use crate::{
    math::{V, Z, xy},
    model::Design,
};
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::{Value, json};

fn zero(v: &f64) -> bool {
    *v == 0.
}
fn no(v: &bool) -> bool {
    !v
}

// Optional fields may be omitted. A null in an explicit array of attachment
// definitions could otherwise silently replace the user's choices by defaults.
fn present<'de, T: Deserialize<'de>, D: Deserializer<'de>>(d: D) -> Result<Option<T>, D::Error> {
    T::deserialize(d).map(Some)
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Full,
    #[default]
    Partial,
    Top,
    Bar,
    Saddle,
    Custom,
    Handlebar,
    Fork,
}

impl Kind {
    pub fn drawn(self) -> bool {
        matches!(self, Kind::Custom | Kind::Handlebar | Kind::Fork)
    }
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Side {
    Left,
    #[default]
    Right,
    Both,
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BagPoint {
    pub x: f64,
    pub y: f64,
    #[serde(default, skip_serializing_if = "zero")]
    pub r: f64,
    /// Handles relative to this corner and the next, respectively.
    #[serde(
        default,
        deserialize_with = "present",
        skip_serializing_if = "Option::is_none"
    )]
    pub curve: Option<[f64; 4]>,
}

impl BagPoint {
    pub fn point(self) -> V {
        xy(self.x, self.y)
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Fastener {
    Wrap,
    Lace,
    Webbing,
    Bolts,
    Cage,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Attachment {
    pub kind: Fastener,
    pub tube: String,
    pub at: f64,
    #[serde(default, skip_serializing_if = "no")]
    pub below: bool,
    pub width: f64,
    pub count: usize,
    pub pitch: f64,
    pub color: String,
    #[serde(default, skip_serializing_if = "zero")]
    pub offset: f64,
    /// One group with two equal offsets either side of the stem.
    #[serde(default, skip_serializing_if = "no")]
    pub mirrored: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cloth {
    pub name: String,
    pub gsm: f64,
    pub color: String,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PrintMode {
    Single,
    Repeat,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PrintFace {
    Both,
    Outer,
    Inner,
    All,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Print {
    pub asset: String,
    pub mode: PrintMode,
    pub face: PrintFace,
    pub size: f64,
    pub x: f64,
    pub y: f64,
    pub rotation: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Piping {
    pub diameter: f64,
    pub color: String,
}

/// Heights scale with the solved front panel. Both offsets are fractions
/// of the nominal depth, measured forward from the bar-side datum.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SideStation {
    pub level: f64,
    pub back: f64,
    pub front: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct BagFinish {
    #[serde(
        default,
        deserialize_with = "present",
        skip_serializing_if = "Option::is_none"
    )]
    pub piping: Option<Piping>,
    pub face: Cloth,
    pub edge: Cloth,
    pub reinforcement: Cloth,
    pub patch_area: f64,
    pub trim: String,
    pub zip: String,
    #[serde(
        default,
        deserialize_with = "present",
        skip_serializing_if = "Option::is_none"
    )]
    pub print: Option<Print>,
}

fn name_ok(value: &str) -> bool {
    value.chars().count() <= 100 && !value.chars().any(char::is_control)
}
fn color_ok(s: &str) -> bool {
    s.len() == 7 && s.starts_with('#') && s.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
}
pub fn valid_asset(s: &str) -> bool {
    s.strip_prefix("cloth-").is_some_and(|s| {
        s.len() == 32
            && s.bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ZipFace {
    Outer,
    Inner,
}

/// Both endpoints use absolute coordinates in the local panel, in mm.
/// The pull starts at A. Reversing the points reverses the opening.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Zipper {
    pub face: ZipFace,
    pub a: [f64; 2],
    pub b: [f64; 2],
    pub width: f64,
    pub color: String,
}
impl Zipper {
    pub fn check(&self) -> Result<(), String> {
        if self
            .a
            .iter()
            .chain(&self.b)
            .any(|v| !(-5000. ..=5000.).contains(v))
        {
            return Err("Keep both zipper ends within ±5000 mm.".into());
        }
        if !(1. ..=50.).contains(&self.width) {
            return Err("Choose a zipper width between 1 and 50 mm.".into());
        }
        if !color_ok(&self.color) {
            return Err("Choose a six-digit zipper color such as #ED8F32.".into());
        }
        Ok(())
    }
}

impl Attachment {
    fn check(&self) -> Result<(), String> {
        if !matches!(
            self.tube.as_str(),
            "tt" | "dt" | "st" | "brace" | "bar" | "fork" | "post" | "saddle"
        ) && !crate::extra::valid_id(&self.tube)
        {
            return Err(
                "Choose a frame member, handlebar, fork, post or saddle as the attachment host."
                    .into(),
            );
        }
        let min = if self.tube == "bar" { -10000. } else { 0. };
        if !(min..=10000.).contains(&self.at) {
            return Err(format!("Enter a station between {min} and 10000 mm."));
        }
        if !(1. ..=200.).contains(&self.width) || !(-1000. ..=1000.).contains(&self.offset) {
            return Err("Use a width of 1–200 mm and an offset within ±1000 mm.".into());
        }
        if !(1..=32).contains(&self.count)
            || !(0. ..=1000.).contains(&self.pitch)
            || (self.count > 1 && self.pitch == 0.)
        {
            return Err("Use 1–32 positions and a pitch up to 1000 mm. Repeated positions need positive pitch.".into());
        }
        if self.mirrored && (self.tube != "bar" || !matches!(self.kind, Fastener::Wrap | Fastener::Webbing)
            || self.count != 2 || self.at >= 0. || (self.pitch + 2. * self.at).abs() > 1e-6) {
            return Err("A mirrored pair needs two bar wraps or webbing straps, one on each side of the stem at the same distance.".into());
        }
        if !color_ok(&self.color) {
            return Err("Use a six-digit hex color such as #303842.".into());
        }
        Ok(())
    }
}

impl BagFinish {
    fn check(&self) -> Result<(), String> {
        for cloth in [&self.face, &self.edge, &self.reinforcement] {
            if !name_ok(&cloth.name) || !(0. ..=5000.).contains(&cloth.gsm) {
                return Err("Use fabric names up to 100 characters and 0–5000 g/m².".into());
            }
        }
        if [
            &self.face.color,
            &self.edge.color,
            &self.reinforcement.color,
            &self.trim,
            &self.zip,
        ]
        .iter()
        .any(|c| !color_ok(c))
        {
            return Err("Use six-digit hex colors for bag fabrics, trim and zip.".into());
        }
        if let Some(p) = &self.piping {
            if !(1. ..=12.).contains(&p.diameter) || !color_ok(&p.color) {
                return Err("Set a piping diameter of 1–12 mm and a six-digit hex color.".into());
            }
        }
        if !(0. ..=100000.).contains(&self.patch_area) {
            return Err("Enter 0–100000 cm² of reinforcement per bag.".into());
        }
        if let Some(p) = &self.print {
            if !valid_asset(&p.asset) {
                return Err("Choose a valid bag print from the design's fabric library.".into());
            }
            if !(1. ..=5000.).contains(&p.size)
                || !(-5000. ..=5000.).contains(&p.x)
                || !(-5000. ..=5000.).contains(&p.y)
                || !(-360. ..=360.).contains(&p.rotation)
            {
                return Err("Use a print size of 1–5000 mm, offsets within ±5000 mm and a rotation within ±360°.".into());
            }
        }
        Ok(())
    }

    /// The reinforcement area is the combined per-bag total in cm². Other
    /// dimensions use mm and all are converted to m² before applying GSM.
    pub fn mass(&self, area: f64, perimeter: f64, width: f64) -> f64 {
        self.fabric_mass(2. * area, perimeter * width)
    }
    pub(super) fn fabric_mass(&self, panels: f64, gusset: f64) -> f64 {
        (panels * self.face.gsm
            + gusset * self.edge.gsm
            + self.patch_area * 100. * self.reinforcement.gsm)
            / 1e6
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(try_from = "Input")]
pub struct Bag {
    pub kind: Kind,
    pub enabled: bool,
    /// The extrusion thickness, or the end-to-end span of a handlebar roll.
    pub width: f64,
    pub length: f64,
    /// Depth normal to the top tube, or the diameter of a roll.
    pub depth: f64,
    /// Developed distance back from the head joint, drop below the bar
    /// (positive down), or rearward distance along the saddle tilt datum.
    pub offset: f64,
    pub gap: f64,
    /// Positive entered mass per item overrides fabric, even for a pair.
    pub grams: f64,
    /// Per bag, before multiplying by the number of occupied fork blades.
    #[serde(rename = "contentsGrams", skip_serializing_if = "zero")]
    pub contents_grams: f64,
    /// Edge-to-edge room between groups and individual straps on a support.
    #[serde(rename = "attachmentGap", skip_serializing_if = "zero")]
    pub attachment_gap: f64,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub name: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub notes: String,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub points: Vec<BagPoint>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub side: Option<Side>,
    #[serde(rename = "sideProfile", skip_serializing_if = "Option::is_none")]
    pub side_profile: Option<Vec<SideStation>>,
    #[serde(skip_serializing_if = "zero")]
    pub angle: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub attachments: Option<Vec<Attachment>>,
    /// Omission requests a suggested run. An empty list disables zippers.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zippers: Option<Vec<Zipper>>,
    /// Preset datum [X, Y, angle in degrees] when the endpoints were placed.
    /// Without a datum, explicit rows retain their original BB coordinates.
    #[serde(rename = "zipperBasis", skip_serializing_if = "Option::is_none")]
    pub zipper_basis: Option<[f64; 3]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub finish: Option<BagFinish>,
}

impl Default for Bag {
    fn default() -> Self {
        Self::preset(Kind::Partial)
    }
}

impl Bag {
    pub fn preset(kind: Kind) -> Self {
        let (width, length, depth, offset, gap) = match kind {
            Kind::Full => (55., 400., 110., 0., 8.),
            Kind::Partial => (55., 400., 110., 35., 8.),
            Kind::Top => (55., 215., 92., 45., 5.),
            Kind::Bar => (410., 155., 155., 45., 10.),
            Kind::Saddle => (120., 235., 105., 35., 10.),
            Kind::Custom => (55., 400., 110., 0., 8.),
            Kind::Handlebar => (110., 400., 110., 0., 40.),
            Kind::Fork => (95., 400., 110., 0., 12.),
        };
        Self {
            kind,
            enabled: true,
            width,
            length,
            depth,
            offset,
            gap,
            grams: 0.,
            contents_grams: 0.,
            attachment_gap: 0.,
            name: String::new(),
            notes: String::new(),
            points: Vec::new(),
            side: (kind == Kind::Fork).then_some(Side::Right),
            side_profile: None,
            angle: 0.,
            attachments: None,
            zippers: None,
            zipper_basis: None,
            finish: None,
        }
    }
    pub fn extended(&self) -> bool {
        self.kind.drawn()
            || !self.name.is_empty()
            || !self.notes.is_empty()
            || self.finish.is_some()
            || self.attachments.is_some()
            || self.zippers.is_some()
            || self.zipper_basis.is_some()
    }
    pub fn quantity(&self) -> usize {
        if self.kind == Kind::Fork && self.side == Some(Side::Both) {
            2
        } else {
            1
        }
    }
    pub fn check(&self) -> Result<(), String> {
        if !(0. ..=50000.).contains(&self.contents_grams) {
            return Err("Enter 0–50000 g of contents per bag.".into());
        }
        if !(0. ..=200.).contains(&self.attachment_gap) {
            return Err("Choose a minimum attachment gap of 0–200 mm.".into());
        }
        let bar = self.kind == Kind::Bar;
        let (low, high) = if bar { (-500., 500.) } else { (0., 2000.) };
        for (label, value, min, max) in [
            ("width", self.width, 10., 1000.),
            ("length", self.length, 10., 2000.),
            ("depth", self.depth, 10., 1000.),
            ("offset", self.offset, low, high),
            ("gap", self.gap, 0., 200.),
            ("mass", self.grams, 0., 50000.),
        ] {
            if !(min..=max).contains(&value) {
                let u = if label == "mass" { "g" } else { "mm" };
                return Err(format!("Enter a bag {label} between {min} and {max} {u}."));
            }
        }
        if !name_ok(&self.name)
            || self.notes.chars().count() > 2000
            || self
                .notes
                .chars()
                .any(|c| c.is_control() && !matches!(c, '\r' | '\n' | '\t'))
        {
            return Err("Use a single-line bag name of at most 100 characters and notes of at most 2000 characters.".into());
        }
        if self.kind != Kind::Fork && (self.side.is_some() || self.angle != 0.) {
            return Err("Only fork bags have a leg side and angle.".into());
        }
        if let Some(rows) = &self.side_profile {
            if self.kind != Kind::Handlebar {
                return Err("Only a drawn handlebar bag can have a side profile.".into());
            }
            if !(2..=12).contains(&rows.len())
                || rows[0].level != 0.
                || rows.last().unwrap().level != 1.
                || rows.iter().any(|q| {
                    !(0. ..=1.).contains(&q.level)
                        || !(0. ..=1.).contains(&q.back)
                        || !(0. ..=1.).contains(&q.front)
                        || q.front - q.back < 0.05 - 1e-9
                })
                || rows
                    .windows(2)
                    .any(|w| w[1].level - w[0].level < 0.01 - 1e-9)
            {
                return Err("Use 2–12 side stations from 0 to 1, at least 1% apart. Keep at least 5% depth between the back and front within the envelope.".into());
            }
        }
        if bar && self.finish.as_ref().is_some_and(|f| f.piping.is_some()) {
            return Err("Sewn panel piping is not available on cylindrical rolls.".into());
        }
        if !(-90. ..=90.).contains(&self.angle) {
            return Err("Set the fork bag angle between −90° and +90°.".into());
        }
        if let Some([x, y, angle]) = self.zipper_basis {
            if self.kind.drawn() {
                return Err("Only a fitted bag preset can have a zipper basis.".into());
            }
            if !(-5000. ..=5000.).contains(&x)
                || !(-5000. ..=5000.).contains(&y)
                || !(-360. ..=360.).contains(&angle)
            {
                return Err("Keep the zipper basis within ±5000 mm and ±360°.".into());
            }
        }
        if let Some(rows) = &self.zippers {
            if rows.len() > 16 {
                return Err("Use at most 16 zippers per bag.".into());
            }
            for (i, z) in rows.iter().enumerate() {
                z.check().map_err(|e| format!("Zipper {} · {e}", i + 1))?;
            }
        }
        if let Some(rows) = &self.attachments {
            if rows.len() > 32 {
                return Err("Use at most 32 attachments per bag.".into());
            }
            for (i, row) in rows.iter().enumerate() {
                row.check()
                    .map_err(|e| format!("Attachment {} · {e}", i + 1))?;
                if row.mirrored && !matches!(self.kind, Kind::Bar | Kind::Handlebar) {
                    return Err("Mirrored straps need a handlebar panel or bar roll.".into());
                }
            }
        }
        if let Some(f) = &self.finish {
            f.check()?
        }
        if self.kind.drawn() {
            profile::solve(&self.points)?;
        } else if !self.points.is_empty() {
            return Err("Choose a custom bag before adding panel points.".into());
        }
        Ok(())
    }
}

// Fill omitted dimensions from the chosen style for edits from the AI tools.
#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Input {
    kind: Kind,
    #[serde(deserialize_with = "present")]
    enabled: Option<bool>,
    #[serde(deserialize_with = "present")]
    width: Option<f64>,
    #[serde(deserialize_with = "present")]
    length: Option<f64>,
    #[serde(deserialize_with = "present")]
    depth: Option<f64>,
    #[serde(deserialize_with = "present")]
    offset: Option<f64>,
    #[serde(deserialize_with = "present")]
    gap: Option<f64>,
    #[serde(deserialize_with = "present")]
    grams: Option<f64>,
    #[serde(rename = "contentsGrams")]
    contents_grams: f64,
    #[serde(rename = "attachmentGap")]
    attachment_gap: f64,
    name: String,
    notes: String,
    points: Vec<BagPoint>,
    #[serde(deserialize_with = "present")]
    side: Option<Side>,
    #[serde(rename = "sideProfile", deserialize_with = "present")]
    side_profile: Option<Vec<SideStation>>,
    angle: f64,
    #[serde(deserialize_with = "present")]
    attachments: Option<Vec<Attachment>>,
    #[serde(deserialize_with = "present")]
    zippers: Option<Vec<Zipper>>,
    #[serde(rename = "zipperBasis", deserialize_with = "present")]
    zipper_basis: Option<[f64; 3]>,
    #[serde(deserialize_with = "present")]
    finish: Option<BagFinish>,
}

impl TryFrom<Input> for Bag {
    type Error = String;
    fn try_from(v: Input) -> Result<Self, String> {
        let b = Self::preset(v.kind);
        let bag = Self {
            enabled: v.enabled.unwrap_or(b.enabled),
            width: v.width.unwrap_or(b.width),
            length: v.length.unwrap_or(b.length),
            depth: v.depth.unwrap_or(b.depth),
            offset: v.offset.unwrap_or(b.offset),
            gap: v.gap.unwrap_or(b.gap),
            grams: v.grams.unwrap_or(b.grams),
            contents_grams: v.contents_grams,
            attachment_gap: v.attachment_gap,
            kind: v.kind,
            name: v.name,
            notes: v.notes,
            points: v.points,
            side: v.side.or(b.side),
            side_profile: v.side_profile,
            angle: v.angle,
            attachments: v.attachments,
            zippers: v.zippers,
            zipper_basis: v.zipper_basis,
            finish: v.finish,
        };
        bag.check()?;
        Ok(bag)
    }
}

pub fn validate(d: &Design) -> Result<(), String> {
    if d.bags.len() > 12 {
        return Err("Use at most 12 bags.".into());
    }
    for (i, b) in d.bags.iter().enumerate() {
        b.check().map_err(|e| format!("Bag {} · {e}", i + 1))?
    }
    // When every group is explicit, normalization can catch the exact
    // count before solving. Automatic groups depend on the fitted hosts.
    if d.bags
        .iter()
        .filter(|b| b.enabled)
        .all(|b| b.attachments.is_some())
    {
        check_positions(explicit_positions(d), 0)?;
    }
    Ok(())
}

pub const MAX_ATTACHMENT_POSITIONS: usize = 256;
pub(super) fn explicit_positions(d: &Design) -> usize {
    d.bags
        .iter()
        .filter(|b| b.enabled)
        .map(|b| {
            b.attachments
                .iter()
                .flatten()
                .map(|a| a.count)
                .sum::<usize>()
                * b.quantity()
        })
        .sum()
}
pub(super) fn check_positions(explicit: usize, automatic: usize) -> Result<(), String> {
    let total = explicit + automatic;
    if total > MAX_ATTACHMENT_POSITIONS {
        return Err(format!(
            "Enabled bags request {total} attachment positions ({explicit} explicit, {automatic} automatic), counting both fork legs. The design limit is {MAX_ATTACHMENT_POSITIONS}. Reduce repeated positions, remove a group or disable a bag."
        ));
    }
    Ok(())
}

/// Explicit weights only. Fabric estimates require the solved perimeter.
pub fn grams(d: &Design) -> f64 {
    d.bags
        .iter()
        .filter(|b| b.enabled)
        .map(|b| b.quantity() as f64 * b.grams)
        .sum()
}

// Pitch moves BB coordinates. Local panels and anchored preset zippers
// follow their own solved bases and must not receive a second rotation.
pub(crate) fn rotate_patch(d: &Design, patch: &mut Value, pitch: f64, bar: V) {
    let fixed = |b: &Bag| {
        b.kind == Kind::Custom
            || (!b.kind.drawn()
                && b.zipper_basis.is_none()
                && b.zippers.as_ref().is_some_and(|rows| !rows.is_empty()))
    };
    if pitch.abs() < 1e-10 || !d.bags.iter().any(fixed) {
        return;
    }
    let mut bags = d.bags.clone();
    let rot = |p| crate::form::rotate(p, Z, pitch.to_radians());
    // Roll offsets run forward and down in ground axes, even after a swap.
    let bar_shift = rot(bar) - bar;
    for b in bags.iter_mut().filter(|b| fixed(b)) {
        if let Some(rows) = &mut b.zippers {
            for zip in rows {
                for end in [&mut zip.a, &mut zip.b] {
                    let point = xy(end[0], end[1]);
                    let p = if b.kind == Kind::Bar {
                        point + bar_shift
                    } else {
                        rot(point)
                    };
                    *end = [p.x, p.y];
                }
            }
        }
        for corner in &mut b.points {
            let p = rot(corner.point());
            corner.x = p.x;
            corner.y = p.y;
            if let Some(controls) = &mut corner.curve {
                for h in controls.chunks_exact_mut(2) {
                    let v = rot(xy(h[0], h[1]));
                    h[0] = v.x;
                    h[1] = v.y;
                }
            }
        }
    }
    patch["bags"] = json!(bags)
}
