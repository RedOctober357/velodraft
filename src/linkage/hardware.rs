use super::*;
// All hardware is a user-editable planning envelope in millimeters.
// Drawing-specific dimensions are opt-in, with separate measured overrides.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Kit {
    pub shock: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shock_fit: Option<shocks::Fit>,
    pub trunnion: bool,
    pub body_at_f: bool,
    pub body_dia: f64,
    pub body_len: f64,
    pub shaft_dia: f64,
    pub piggy: bool,
    pub can_dia: f64,
    pub can_len: f64,
    pub can_offset: f64,
    pub can_side: f64,
    pub width_e: f64,
    pub width_f: f64,
    pub gap_e: f64,
    pub gap_f: f64,
    pub bolt_e: f64,
    pub bolt_f: f64,
    pub tab: f64,
    pub spacer_e: f64,
    pub spacer_f: f64,
    pub od: f64,
    pub wall: f64,
    pub density: f64,
    pub rocker: f64,
    pub spread: Pair,
    pub flare_at: f64,
    pub upper_spread: Pair,
    pub offsets: BTreeMap<String, Pair>,
    pub bearing_od: f64,
    pub bearing_id: f64,
    pub bearing_width: f64,
    pub bearing_count: u32,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub banks: BTreeMap<String, plates::Bank>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plates: Option<plates::Setup>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub members: BTreeMap<String, members::PairSpec>,
    pub bridge: bool,
    pub bridge_at: f64,
    pub bridge_od: f64,
    pub hose: bool,
    pub hose_anchor: Pair,
    pub hose_end: Pair,
    pub hose_free: f64,
    pub hose_side: f64,
    pub minimum: f64,
}
impl Default for Kit {
    fn default() -> Self {
        Self {
            shock: "Generic shock".into(),
            shock_fit: None,
            trunnion: false,
            body_at_f: false,
            body_dia: 52.,
            body_len: 104.,
            shaft_dia: 22.,
            piggy: false,
            can_dia: 36.,
            can_len: 68.,
            can_offset: 53.,
            can_side: 0.,
            width_e: 30.,
            width_f: 30.,
            gap_e: 30.,
            gap_f: 30.,
            bolt_e: 8.,
            bolt_f: 8.,
            tab: 5.,
            spacer_e: 0.,
            spacer_f: 0.,
            od: 17.,
            wall: 0.9,
            density: 7.85,
            rocker: 8.,
            spread: [0., 0.],
            flare_at: 0.18,
            upper_spread: [0., 0.],
            offsets: BTreeMap::from([
                ("A".into(), [30., 30.]),
                ("B".into(), [68., 68.]),
                ("C".into(), [62., 62.]),
                ("D".into(), [42., 42.]),
                ("F".into(), [22., 22.]),
                ("G".into(), [32., 32.]),
                ("H".into(), [26., 26.]),
                ("J".into(), [35., 35.]),
            ]),
            bearing_od: 24.,
            bearing_id: 12.,
            bearing_width: 6.,
            bearing_count: 2,
            banks: BTreeMap::new(),
            plates: None,
            members: BTreeMap::new(),
            bridge: false,
            bridge_at: 0.68,
            bridge_od: 16.,
            hose: false,
            hose_anchor: [-45., 140.],
            hose_end: [32., 42.],
            hose_free: 480.,
            hose_side: -65.,
            minimum: 6.,
        }
    }
}
impl Kit {
    pub fn trunnion(&self) -> bool {
        self.shock_fit.as_ref().and_then(|f| f.spec()).map_or(self.trunnion, |r| r.trunnion)
    }
    pub fn validate(&self) -> Result<()> {
        if let Some(fit) = &self.shock_fit {
            fit.validate()?;
        }
        check(
            !self.shock.trim().is_empty()
                && self.shock.len() <= 150
                && !self.shock.chars().any(char::is_control),
            "Check the shock description.",
        )?;
        for (x, lo, hi, key) in [
            (self.body_dia, 1., 160., "shock body OD"),
            (self.body_len, 5., 550., "shock body length"),
            (self.shaft_dia, 1., 120., "shock shaft OD"),
            (self.can_dia, 1., 150., "reservoir OD"),
            (self.can_len, 1., 300., "reservoir length"),
            (self.can_offset, -300., 300., "reservoir offset"),
            (self.can_side, -200., 200., "reservoir side"),
            (self.od, 4., 120., "link tubing OD"),
            (self.wall, 0.1, 20., "link wall"),
            (self.rocker, 1., 45., "rocker thickness"),
            (self.density, 0.1, 30., "material density"),
            (self.bearing_od, 5., 130., "bearing OD"),
            (self.bearing_width, 1., 75., "bearing width"),
            (self.bearing_id, 2., 80., "bearing bore"),
            (self.bearing_count as f64, 1., 8., "bearings per pivot"),
            (self.tab, 1., 45., "tab thickness"),
            (self.width_e, 1., 150., "E width"),
            (self.width_f, 1., 150., "F width"),
            (self.gap_e, 1., 200., "E tab gap"),
            (self.gap_f, 1., 200., "F tab gap"),
            (self.bolt_e, 2., 50., "E bolt"),
            (self.bolt_f, 2., 50., "F bolt"),
            (self.spacer_e, 0., 100., "E spacer"),
            (self.spacer_f, 0., 100., "F spacer"),
            (self.bridge_at, 0., 1., "bridge fraction"),
            (self.bridge_od, 5., 75., "bridge OD"),
            (self.minimum, 0., 100., "minimum gap"),
            (self.hose_free, 0., 5000., "free hose length"),
            (self.hose_side, -250., 250., "hose lateral location"),
        ] {
            validate_number(x, lo, hi, key)?
        }
        check(
            self.bearing_od > self.bearing_id && self.od > 2. * self.wall,
            "Check bearing bore against OD and tube wall against section.",
        )?;
        check(
            self.spread
                .iter()
                .chain(self.upper_spread.iter())
                .all(|n| n.abs() <= 100.)
                && (0.05..=0.95).contains(&self.flare_at),
            "Limit link flare to ±100 mm at 5 to 95% from the inboard pivot.",
        )?;
        let nodes = ["A", "B", "C", "D", "F", "G", "H", "J"];
        check(
            self.offsets.len() == nodes.len()
                && nodes.iter().all(|id| {
                    self.offsets
                        .get(*id)
                        .is_some_and(|v| v.iter().all(|x| (0.0..=250.).contains(x)))
                }),
            "Enter drive and non-drive offsets at every link joint.",
        )?;
        check(
            self.hose_anchor
                .iter()
                .chain(self.hose_end.iter())
                .all(|x| x.abs() <= 3000.),
            "Check the hose endpoints.",
        )?;
        Ok(())
    }
}
use crate::math::Z;
use serde_json::{Value, json};
use std::f64::consts::PI;
#[derive(Debug, Clone, Serialize)]
pub struct Bar {
    pub code: String,
    pub part: String,
    pub side: &'static str,
    pub start: V,
    pub end: V,
    pub radius: f64,
    pub class: &'static str,
    pub length: f64,
}
impl Bar {
    pub fn make(
        code: &str,
        part: &str,
        side: &'static str,
        start: V,
        end: V,
        radius: f64,
        class: &'static str,
    ) -> Self {
        Self {
            part: part.into(),
            code: code.into(),
            side,
            start,
            end,
            radius,
            class,
            length: start.distance(end),
        }
    }
}
pub fn across(a: &Assembly, p: &Pose, k: usize, hub: f64, side: usize) -> V {
    let kit = &a.hardware;
    let z = if k == R {
        hub / 2. + kit.tab / 2.
    } else if k == E {
        (kit.gap_e + kit.tab) / 2.
    } else if k == N || k == M {
        kit.hose_side.abs()
    } else {
        kit.offsets[KEYS[k]][side]
    };
    p[k] + Z * (if side == 0 { z } else { -z })
}
pub fn bars(a: &Assembly, p: &Pose, hub: f64) -> Vec<Bar> {
    let h = &a.hardware;
    let mut list = Vec::new();
    for side in [0, 1] {
        let name = if side == 0 { "Drive" } else { "Non-drive" };
        let pt = |i| across(a, p, i, hub, side);
        let mut link = |i: usize, j: usize, part: &str, class: &'static str| {
            let radius = if class == "plate" {
                if let Some(s) = plates::active(a) {
                    let ids = plates::sets(a.layout)
                        .iter()
                        .find(|v| v.contains(&i))
                        .expect("plate edge");
                    plates::radius(a, ids, s)
                } else {
                    let r = |k| {
                        if k == F {
                            h.bolt_f
                        } else {
                            plates::selection(a, k).1.od
                        }
                    };
                    let d = if h.banks.is_empty() {
                        h.bearing_od
                    } else {
                        plates::sets(a.layout)
                            .iter()
                            .find(|ids| ids.contains(&i))
                            .unwrap()
                            .iter()
                            .map(|k| r(*k))
                            .fold(0., f64::max)
                    };
                    (d * 0.5 + 3.).max(9.)
                }
            } else if class == "ear" {
                h.tab * 0.65
            } else {
                h.od * 0.5
            };
            let pt = |k| {
                if class == "plate"
                    && let Some((_, gap)) = plates::assembly(a, k)
                {
                    p[k] + Z * ((gap + h.rocker) / 2. * if side == 0 { 1. } else { -1. })
                } else {
                    pt(k)
                }
            };
            let code = format!("{}{}", KEYS[i], KEYS[j]);
            if class == "tube" && let Some(spec) = h.members.get(&code) {
                let route = members::trace(a,p,hub,(i,j),side,spec.at(side));
                route.add_bars(&code,part,side,&mut list);
                return;
            }
            let lower = matches!(code.as_str(), "AB" | "AR") && a.layout != Layout::Twin
                || a.layout == Layout::Twin && code == "BR";
            let upper = match a.layout {
                Layout::Direct => code == "RF",
                Layout::Twin => code == "CR",
                _ => code == "BC",
            };
            let flare = if lower {
                h.spread[side]
            } else if upper {
                h.upper_spread[side]
            } else {
                0.
            };
            if flare.abs() > 1e-9 {
                let t = if upper && j != R {
                    1. - h.flare_at
                } else {
                    h.flare_at
                };
                let mid = pt(i).lerp(pt(j), t) + Z * (if side == 0 { flare } else { -flare });
                list.push(Bar::make(&code, part, name, pt(i), mid, radius, class));
                list.push(Bar::make(&code, part, name, mid, pt(j), radius, class));
            } else {
                list.push(Bar::make(&code, part, name, pt(i), pt(j), radius, class));
            }
        };
        if a.layout == Layout::Direct {
            link(A, R, "Swingarm", "tube");
            link(A, F, "Shock support", "tube");
            link(R, F, "Upper arm", "tube");
        } else {
            link(
                A,
                B,
                if a.layout == Layout::Twin {
                    "Lower link"
                } else {
                    "Lower arm"
                },
                "tube",
            );
            link(
                B,
                C,
                if a.layout.axle_arm() {
                    "Pushrod"
                } else {
                    "Axle carrier"
                },
                "tube",
            );
            if a.layout == Layout::Twin {
                link(B, R, "Lower carrier", "tube");
                link(C, R, "Upper carrier", "tube");
            } else {
                link(B, R, "Axle ear", "ear")
            }
            if a.layout == Layout::Floating {
                link(A, E, "Floating mount", "tube")
            }
            let end = if a.layout == Layout::Six { J } else { F };
            for (i, j) in [(C, D), (D, end), (C, end)] {
                link(i, j, "Rocker", "plate")
            }
            if a.layout == Layout::Six {
                link(J, H, "Coupler", "tube");
                for (i, j) in [(G, H), (G, F), (H, F)] {
                    link(i, j, "Shock rocker", "plate")
                }
            }
        }
        if side == 1 && a.brake == Brake::Arm {
            link(R, M, "Brake arm", "tube");
            link(M, N, "Brake rod", "tube");
        }
    }
    if h.bridge {
        let (i, j) = if a.layout == Layout::Direct {
            (R, F)
        } else if a.layout == Layout::Twin {
            (R, C)
        } else {
            (B, C)
        };
        let pos = |side: usize| {
            let u = h.bridge_at;
            let (key,at) = match a.layout {
                Layout::Direct => ("RF",u),
                Layout::Twin => ("CR",1.-u),
                _ => ("BC",u),
            };
            if let Some(spec) = h.members.get(key) {
                let ids = if a.layout == Layout::Twin {(j,i)} else {(i,j)};
                return members::trace(a,p,hub,ids,side,spec.at(side)).at(at);
            }
            let fraction = if i == R || i == B { 1. - u } else { u };
            let amplitude = if fraction < h.flare_at {
                fraction / h.flare_at
            } else {
                (1. - fraction) / (1. - h.flare_at)
            };
            across(a, p, i, hub, side).lerp(across(a, p, j, hub, side), u)
                + Z * (amplitude * h.upper_spread[side] * if side == 0 { 1. } else { -1. })
        };
        list.push(Bar::make(
            "BRG",
            "Bridge",
            "Both",
            pos(0),
            pos(1),
            h.bridge_od / 2.,
            "tube",
        ))
    }
    list
}
pub fn shock(a: &Assembly, p: &Pose) -> Vec<Bar> {
    if let Some(bars) = shocks::bars(a, p) {
        return bars;
    }
    let h = &a.hardware;
    let (x, y) = if h.body_at_f {
        (p[F], p[E])
    } else {
        (p[E], p[F])
    };
    let along = (y - x).norm();
    // Trim the simplified body to the actual eye length. A separate stack
    // check holds a body with insufficient collapsed room.
    let tail = (h.body_len + 12.).min(x.distance(y) - 8.).max(0.);
    let cap = x + along * 12.;
    let mut v = vec![
        Bar::make(
            "CAN",
            "Shock body",
            "Center",
            cap,
            x + along * tail,
            h.body_dia / 2.,
            "body",
        ),
        Bar::make(
            "ROD",
            "Shock shaft",
            "Center",
            x + along * tail,
            y - along * 10.,
            h.shaft_dia / 2.,
            "body",
        ),
    ];
    if h.piggy {
        let center = cap + along.perp() * h.can_offset + Z * h.can_side;
        v.push(Bar::make(
            "RES",
            "Reservoir",
            "Offset",
            center,
            center + along * h.can_len,
            h.can_dia / 2.,
            "body",
        ));
    }
    v
}
pub fn pivots(a: &Assembly) -> Vec<usize> {
    let mut out = if a.layout == Layout::Direct {
        vec![A]
    } else {
        vec![A, B, C, D]
    };
    if a.layout == Layout::Six {
        out.extend([G, H, J])
    }
    out
}
pub fn tube_mass(a: &Assembly, p: &Pose, hub: f64) -> f64 {
    let h = &a.hardware;
    bars(a, p, hub)
        .iter()
        .filter(|s| s.class == "tube")
        .map(|s| {
            let stock = h.members.get(&s.code).map(|pair| pair.at(usize::from(s.side=="Non-drive")));
            let thickness = stock.and_then(|m|m.wall).unwrap_or(h.wall).min(s.radius);
            let density = stock.and_then(|m|m.density).unwrap_or(h.density);
            PI * thickness * (2. * s.radius - thickness) * s.length * density / 1000.
        })
        .sum()
}
pub fn plate_mass(a: &Assembly, p: &Pose) -> f64 {
    if a.layout == Layout::Direct {
        return 0.;
    }
    let h = &a.hardware;
    if let Some(setup)=plates::active(a) {
        // Keep the unbored blank in the weight estimate on any geometry
        // hold. A partially specified pair must not vanish from the frame.
        return plates::reports(a,p).iter().map(|p|p.mass.unwrap_or(
            p.area*p.thickness*2.*setup.density/1000.)).sum();
    }
    plates::sets(a.layout).iter().map(|ids|{
        let [x,y,z]=ids.map(|i|p[i]);
        let radii=ids.map(|i|if h.banks.is_empty(){h.bearing_od/2.}
            else if i==F{h.bolt_f/2.}else{plates::selection(a,i).1.od/2.});
        let radius=radii.into_iter().fold(0.,f64::max)+3.;
        let area = 0.5 * cross(y - x, z - x).abs()
            + (x.distance(y) + y.distance(z) + z.distance(x)) * radius
            + PI * (radius * radius - radii.iter().map(|r|r*r).sum::<f64>());
        area.max(0.) * h.rocker * 2. * 2.70 / 1000.
    }).sum()
}
pub fn report(a: &Assembly, p: &Pose, hub: f64) -> Value {
    let h = &a.hardware;
    let mut holds = vec![];
    let mut eyes = vec![];
    let plates = plates::reports(a, p);
    for plate in &plates {
        holds.extend(
            plate
                .cut_holds
                .iter()
                .chain(plate.fit_holds.iter())
                .map(|q| format!("{} · {q}", plate.key)),
        )
    }
    let bottom = p[E].distance(p[F]) - a.stroke;
    let shock_fit = h.shock_fit.as_ref().and_then(|q| q.report(p[E].distance(p[F]), a.stroke));
    let room = shock_fit.as_ref().and_then(|q|q["room"].as_f64()).unwrap_or(bottom - h.body_len - 20.);
    if room < 0. {
        holds.push(format!(
            "Shock stack exceeds collapsed room by {:.2} mm including end allowances.",
            -room
        ))
    }
    for (k, gap, width, t, bolt) in [
        ("E", h.gap_e, h.width_e, h.spacer_e, h.bolt_e),
        ("F", h.gap_f, h.width_f, h.spacer_f, h.bolt_f),
    ] {
        let trunnion = h.trunnion() && (h.body_at_f == (k == "F"));
        let residual = gap - width - 2. * t;
        if residual.abs() > 0.01 {
            holds.push(format!(
                "{k} mount leaves {residual:.2} mm after both spacers. Check tab gap and hardware."
            ))
        }
        if trunnion && t > 0. {
            holds.push(format!(
                "{k} is a trunnion. Confirm the threaded interface and permitted hardware."
            ))
        }
        let grip = if trunnion {
            None
        } else if k == "F" && !plates.is_empty() {
            plates.last().map(|p| {
                p.holes.iter()
                    .find(|q| q.id == "F")
                    .and_then(|q| q.axle.as_ref())
                    .and_then(|z| z.paths.first())
                    .map_or(p.outer, |z| z.grip)
            })
        } else {
            Some(gap + 2. * h.tab)
        };
        eyes.push(
            json!({"eye":k,"gap":gap,"width":width,"spacer":t,"bolt":bolt,"trunnion":trunnion,
        "grip":grip,"residual":residual}),
        );
    }
    let piv = plates::joints(a);
    let count = piv.iter().map(|j| j.count).sum::<u32>();
    for bank in &piv {
        if !bank.paired && bank.extension.is_some() {
            holds.extend(plates::races::checks(bank, plates::Face::Through,bank.bearing.od).0);
            let inside=bank.bank/2.+bank.extension.unwrap().inside;
            if bank.drive.min(bank.left)<inside && bank.inner>0. {
                holds.push(format!("{} inner race crosses the bike centerline. Verify the offset.", bank.id));
            }
        }
        if bank.inner <= 0. {
            holds.push(format!("{} has no room between bearing banks.", bank.id))
        }
        if bank.count % 2 != 0 {
            holds.push(format!(
                "{} needs an even count for two equal bearing banks.",
                bank.id
            ))
        }
    }
    if h.bridge && a.layout.axle_arm() && a.layout != Layout::Direct {
        holds.push("Bridge spans pushrods. Confirm the intended body and motion.".into())
    }
    let bars = bars(a, p, hub);
    let mut seen = BTreeSet::new();
    let mut held = BTreeSet::new();
    for row in members::study(a,p,hub,false) {
        for why in row.holds {
            holds.push(format!("{} {} · {}",row.code,row.side,why));
        }
    }
    for k in bars.iter().filter(|k| k.class == "tube" && k.code != "BRG") {
        if !seen.insert((&k.code, k.side)) { continue; }
        let radius=|key:char|piv.iter().find(|j|j.id.starts_with(key)).map_or(h.bearing_od/2.,|b|b.bearing.od/2.);
        let required=k.code.chars().map(radius).sum::<f64>();
        let span=bars.iter().filter(|b|b.code==k.code&&b.side==k.side).map(|b|b.length).sum::<f64>();
        if span <= required && held.insert(&k.code) {
            holds.push(format!(
                "{} pivot envelopes overlap. Check the bosses.",
                k.code
            ))
        }
    }
    json!({"eyes":eyes,"pivots":piv,"holds":holds,"bars":bars,"bottom":bottom,"room":room,"shockFit":shock_fit,
    "bearings":count,"hardwareMass":plates::hardware_mass(a,&piv),"rockers":plates,"tubeMass":tube_mass(a,p,hub),"plateMass":plate_mass(a,p)})
}
