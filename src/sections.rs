//! Measured outside sections of one piece of usable stock, along the developed
//! centerline. Distances never scale with the drawing or the finished length.
//! H is in the side plane. W runs across the bicycle.
use crate::{
    math::lerp,
    model::{Design, Member, Profile, Section, Solved},
};
use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Shape {
    Round,
    Oval,
    Box,
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Station {
    pub at: f64,
    pub shape: Shape,
    pub h: f64,
    pub w: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub radius: Option<f64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Reference {
    pub name: String,
    pub source: String,
    pub basis: String,
    pub from: String,
    #[serde(default)]
    pub page: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub edited: bool,
}
impl Reference {
    fn validate(&self) -> Result<(), String> {
        let valid =
            |s: &str, max: usize| s.chars().count() <= max && !s.chars().any(char::is_control);
        if !matches!(self.from.as_str(), "A" | "B")
            || !matches!(
                self.basis.as_str(),
                "manufacturer" | "measured" | "estimate"
            )
            || self.name.trim().is_empty()
            || !valid(&self.name, 100)
            || self.source.trim().is_empty()
            || !valid(&self.source, 500)
            || !valid(&self.page, 48)
            || !valid(&self.notes, 600)
        {
            return Err(
                "Check the tube drawing name, source, basis, page and reference end.".into(),
            );
        }
        Ok(())
    }
}

// A quadrant has two flats meeting a quarter ellipse. Flats store the
// half-length in each direction. Both zero gives a true ellipse. A box
// has equal corner radii, including an explicit zero for sharp corners.
// Interpolation of all four dimensions provides continuous transitions
// between unlike sections without treating a square as a round tube.
#[derive(Debug, Clone, Copy, Default)]
pub struct Cross {
    pub h: f64,
    pub w: f64,
    pub flat_h: f64,
    pub flat_w: f64,
}
impl Station {
    pub fn cross(self) -> Cross {
        let (flat_h, flat_w) = match self.radius {
            Some(r) => (self.h / 2. - r, self.w / 2. - r),
            None => (0., 0.),
        };
        Cross {
            h: self.h,
            w: self.w,
            flat_h,
            flat_w,
        }
    }
}
impl Section {
    pub fn cross(&self) -> Cross {
        Cross {
            h: self.h,
            w: self.w,
            flat_h: self.flat_h,
            flat_w: self.flat_w,
        }
    }
    pub fn formed(&self) -> bool {
        self.flat_h > 1e-8 || self.flat_w > 1e-8
    }
}
impl Cross {
    pub fn ellipse(h: f64, w: f64) -> Self {
        Self {
            h,
            w,
            ..Default::default()
        }
    }
    pub fn mix(self, b: Self, f: f64) -> Self {
        Self {
            h: lerp(self.h, b.h, f),
            w: lerp(self.w, b.w, f),
            flat_h: lerp(self.flat_h, b.flat_h, f),
            flat_w: lerp(self.flat_w, b.flat_w, f),
        }
    }
    pub fn formed(self) -> bool {
        self.flat_h > 1e-8 || self.flat_w > 1e-8
    }
    pub fn bound(self) -> f64 {
        if self.formed() {
            self.h.hypot(self.w) / 2.
        } else {
            self.h.max(self.w) / 2.
        }
    }
    pub fn wall_area(self, t: f64) -> f64 {
        if !self.formed() {
            return PI * t * ((self.h + self.w) / 2. - t);
        }
        let area = |inset: f64| {
            let a = (self.h / 2. - inset).max(0.);
            let b = (self.w / 2. - inset).max(0.);
            4. * a * b - (4. - PI) * (a - self.flat_h).max(0.) * (b - self.flat_w).max(0.)
        };
        area(0.) - area(t)
    }
    // Unit ray in the H,W plane. Return the distance and outward normal.
    pub fn edge(self, c: f64, s: f64) -> (f64, f64, f64) {
        let (a, b) = (self.h / 2., self.w / 2.);
        let (x, y) = (c.abs(), s.abs());
        if y * a <= x * self.flat_w {
            return (a / x, c.signum(), 0.);
        }
        if x * b <= y * self.flat_h {
            return (b / y, 0., s.signum());
        }
        let (u, v) = (a - self.flat_h, b - self.flat_w);
        let (dx, dy) = (x / u, y / v);
        let (ox, oy) = (self.flat_h / u, self.flat_w / v);
        let aa = dx * dx + dy * dy;
        let dot = dx * ox + dy * oy;
        let root = (aa - (dx * oy - dy * ox).powi(2)).max(0.).sqrt();
        let r = (dot + root) / aa;
        let (nx, ny) = (
            (r * x - self.flat_h) / u.powi(2),
            (r * y - self.flat_w) / v.powi(2),
        );
        let len = nx.hypot(ny).max(1e-15);
        (r, c.signum() * nx / len, s.signum() * ny / len)
    }
    /// Distance from the top mark along a constant rounded rectangle.
    /// Parameter 0 points up. Positive angles go toward the drive mark.
    pub fn perimeter_at(self, angle: f64) -> f64 {
        let r = self.h / 2. - self.flat_h;
        let quarter = self.flat_h + self.flat_w + PI * r / 2.;
        let (s, c) = angle.sin_cos();
        let (x, y) = self.point(c, s);
        let step = if y.abs() <= self.flat_w + 1e-10 {
            y.abs()
        } else if x.abs() <= self.flat_h + 1e-10 {
            quarter - x.abs()
        } else {
            self.flat_w + r * (y.abs() - self.flat_w).atan2(x.abs() - self.flat_h)
        };
        match (x >= 0., y >= 0.) {
            (true, true) => step,
            (false, true) => 2. * quarter - step,
            (false, false) => 2. * quarter + step,
            (true, false) => 4. * quarter - step,
        }
    }
    pub fn point(self, c: f64, s: f64) -> (f64, f64) {
        let (x, y) = (self.h / 2. * c, self.w / 2. * s);
        if !self.formed() {
            return (x, y);
        }
        let len = x.hypot(y);
        let r = self.edge(x / len, y / len).0;
        (x * r / len, y * r / len)
    }
}

impl Profile {
    pub fn validate_sections(&self, id: &str) -> Result<(), String> {
        if self.sections.is_empty() {
            return if self.section_ref.is_some() {
                Err("A drawing reference requires measured sections.".into())
            } else {
                Ok(())
            };
        }
        if !matches!(
            id,
            "tt" | "dt" | "st" | "brace" | "cs" | "ss" | "csL" | "ssL" | "fb"
        ) && !crate::extra::valid_id(id) {
            return Err("Use measured sections on a main tube, brace, stay or fork blade.".into());
        }
        if let Some(r) = &self.section_ref {
            r.validate()?
        }
        let usable = self.stock - self.loss;
        if !(2..=32).contains(&self.sections.len())
            || usable <= 0.
            || self.sections[0].at != 0.
            || (self.sections.last().unwrap().at - usable).abs() > 1e-6
        {
            return Err("Provide 2–32 sections from zero to the usable stock length in mm.".into());
        }
        if self.taper_start != 0. || self.taper != 0. {
            return Err("Use either measured stations or the simple taper controls.".into());
        }
        for (i, row) in self.sections.iter().enumerate() {
            if i > 0 && row.at - self.sections[i - 1].at < 0.001 - 1e-9 {
                return Err(format!(
                    "Section {} must follow the previous station by at least 0.001 mm.",
                    i + 1
                ));
            }
            if !(2.0..=300.).contains(&row.h)
                || !(2.0..=300.).contains(&row.w)
                || row.h.min(row.w) <= 2. * self.wa.max(self.wall).max(self.wb)
            {
                return Err(format!(
                    "Check height, width and wall at section {}.",
                    i + 1
                ));
            }
            match row.shape{
                Shape::Round if (row.h-row.w).abs()>1e-8=>return Err("Round sections need equal height and width.".into()),
                Shape::Box if row.radius.is_none_or(|r|r<0.||r>row.h.min(row.w)/2.)=>return Err("Specify the outside corner radius, from zero to half the smaller dimension.".into()),
                Shape::Round|Shape::Oval if row.radius.is_some()=>return Err("A corner radius applies only to rectangular sections.".into()),
                _=>{}
            }
        }
        Ok(())
    }
    pub fn stock_section(&self, x: f64) -> Cross {
        let list = &self.sections;
        let i = list.partition_point(|v| v.at < x).clamp(1, list.len() - 1);
        let (a, b) = (list[i - 1], list[i]);
        let f = (x - a.at) / (b.at - a.at);
        // The theoretical joint datum can lie outside the stock because
        // the longest tip is inside the joint. Extend only the construction
        // line of a valid ellipse. Stock length is checked on the real tips.
        let s = a.cross().mix(b.cross(), f);
        if (0.0..=1.).contains(&f)
            || (!a.cross().formed()
                && !b.cross().formed()
                && s.h.min(s.w) > 0.1
                && s.h.max(s.w) <= 600.)
        {
            s
        } else if f < 0. {
            a.cross()
        } else {
            b.cross()
        }
    }
    pub fn extent(&self) -> f64 {
        self.sections
            .iter()
            .map(|s| s.cross().bound() * 2.)
            .fold(self.h.max(self.h2).max(self.w).max(self.w2), f64::max)
    }
    pub fn sync_sections(&mut self) {
        if let (Some(a), Some(b)) = (self.sections.first(), self.sections.last()) {
            (self.h, self.w, self.h2, self.w2) = (a.h, a.w, b.h, b.w);
        }
    }
}
impl Member {
    pub fn section_at(&self, d: f64) -> Cross {
        let list = &self.stations;
        let i = list.partition_point(|v| v.d < d).clamp(1, list.len() - 1);
        let (a, b) = (&list[i - 1], &list[i]);
        a.cross().mix(
            b.cross(),
            ((d - a.d) / (b.d - a.d).max(1e-10)).clamp(0., 1.),
        )
    }
}

impl Design {
    pub fn version(&self) -> u8 {
        if self.cables.values().any(|c|c.service_loop>0.||c.available>0.||c.pins.iter().any(|p|p.z.is_some()||p.lower)){return 15}
        if !self.loadout.packed() || self.mounts.iter().any(|r|r.contents_grams!=0.)
            || self.bags.iter().any(|b|b.contents_grams!=0.||b.attachment_gap!=0.||
                b.attachments.iter().flatten().any(|a|a.mirrored)){return 15}
        if self.bags.iter().any(|b|b.side_profile.is_some()||b.finish.as_ref().is_some_and(|f|f.piping.is_some())){return 14}
        if self.bags.iter().any(|b|b.extended())||self.mounts.iter().any(|r|r.is_fork()){return 13}
        if !self.extra_tubes.is_empty()||!self.bags.is_empty()||self.mounts.iter().any(|r|r.has_accessory_fields()) {return 12}
        if self.g.stem_reach>0. {return 10}
        if !self.stay_joints.is_empty() || self.hoods.iter().any(|h|h.reserve>0.) || self.g.yoke_split || self.g.yoke_fixed || self.g.left_yoke_fixed || self.g.yoke_offset!=0. || self.g.left_yoke_offset!=0. {
            9
        } else if self.linkage.as_ref().is_some_and(|a|a.hardware.members.values().any(|m|
            !m.drive.spec.is_empty() || m.left.as_ref().is_some_and(|l|!l.spec.is_empty()))) {
            8
        } else if self.linkage.as_ref().is_some_and(|a|!a.hardware.members.is_empty())
            || self.cables.values().any(|r|r.pins.iter().any(|p|crate::routes::other_arm(&p.target))){
            7
        } else if self.linkage.as_ref().is_some_and(|a|a.hardware.banks.values().any(|b|b.extension.is_some()) ||
            a.hardware.plates.as_ref().is_some_and(|p|!p.axles.is_empty())){
            6
        } else if self.linkage.as_ref().and_then(|a|a.hardware.plates.as_ref()).is_some_and(|s|s.window.is_some() || s.second_window.is_some()){
            5
        } else if self.linkage.as_ref().is_some_and(|a|a.hardware.shock_fit.is_some() || a.hardware.plates.is_some() || !a.hardware.banks.is_empty()){
            4
        } else if self.fork_build.is_some() || self.tubes.values().any(|t| !t.sections.is_empty()) {
            3
        } else if self.linkage.is_some() {
            2
        } else {
            1
        }
    }
}

// Crop is measured to the longest A tip, not the centerline intersection.
// A change to the stock can in turn change the miter, so iterate the origin
// and the end dimensions used by edge constraints on a private design.
pub(crate) fn solve(data: &Design, choices: &serde_json::Value) -> Result<Solved, String> {
    let mut frame = data.clone();
    for t in frame.tubes.values_mut() {
        t.origins = [t.crop; 2];
        t.sync_sections();
    }
    for _ in 0..18 {
        let solved = crate::solve::pass(&frame, choices)?;
        let mut error = 0.0_f64;
        for (id, m) in &solved.tubes {
            let mirror = id.ends_with('L') && (!data.g.asymmetric||crate::fork::member(id));
            let key = if mirror { &id[..2] } else { id.as_str() };
            let Some(t) = frame.tubes.get_mut(key).filter(|t| !t.sections.is_empty()) else {
                continue;
            };
            let idx = usize::from(id.ends_with('L'));
            let origin = t.crop - m.trim_a;
            error = error.max((t.origins[idx] - origin).abs());
            t.origins[idx] = origin;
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
            return Ok(solved);
        }
    }
    Err(
        "The cut and stock position did not settle. Check crop, transitions and joint clearance."
            .into(),
    )
}
