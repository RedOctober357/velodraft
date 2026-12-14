//! Planar revolute-joint suspension studies. All dimensions use the BB
//! frame at full extension. R is owned by the bike, never duplicated.
use crate::{
    math::{O, V, xy},
    model::Design,
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
pub mod board;
pub mod clearance;
pub mod editing;
pub mod forces;
pub mod graph;
pub mod hardware;
pub mod members;
pub mod motion;
pub mod plates;
pub mod shocks;
pub mod sweep;
pub mod targets;
pub mod window;

pub type Result<T> = std::result::Result<T, String>;
pub const A: usize = 0;
pub const B: usize = 1;
pub const C: usize = 2;
pub const D: usize = 3;
pub const E: usize = 4;
pub const F: usize = 5;
pub const R: usize = 6;
pub const G: usize = 7;
pub const H: usize = 8;
pub const J: usize = 9;
pub const I: usize = 10;
pub const M: usize = 11;
pub const N: usize = 12;
pub const KEYS: [&str; 13] = [
    "A", "B", "C", "D", "E", "F", "R", "G", "H", "J", "I", "M", "N",
];
pub type Pose = [V; 13];
pub type Pair = [f64; 2];
pub type Points = BTreeMap<String, Pair>;
pub fn pair(q: V) -> Pair {
    [q.x, q.y]
}
pub fn v(p: Pair) -> V {
    xy(p[0], p[1])
}
fn check(value: bool, why: &str) -> Result<()> {
    if value { Ok(()) } else { Err(why.into()) }
}
fn turn(p: V, a: f64) -> V {
    p * a.cos() + p.perp() * a.sin()
}
fn cross(u: V, v: V) -> f64 {
    u.x * v.y - v.x * u.y
}
fn angle(u: V, v: V) -> f64 {
    cross(u, v).atan2(u.dot(v))
}
fn validate_number(x: f64, low: f64, high: f64, label: &str) -> Result<()> {
    check(
        (low..=high).contains(&x),
        &format!("Check {label}. Enter a value from {low} to {high}."),
    )
}

macro_rules! modes {
    ($name:ident,$($value:ident),*)=>{
        #[derive(Debug,Clone,Copy,Serialize,Deserialize,PartialEq,Eq)]
        #[serde(rename_all="camelCase")]
        pub enum $name{$($value),*}
    }
}
modes!(Layout, Horst, Direct, Driven, Twin, High, Floating, Six);
modes!(Reference, Level, Fixed);
modes!(Center, Constant, Frame);
modes!(Chain, Direct, Fixed, Arm, Rocker, None);
modes!(Brake, Carrier, Arm, None);
modes!(Hub, Fixed, Rolling, Coasting);
modes!(Spring, Coil, Table);
modes!(Fork, Extended, Static, Paired);
impl Layout {
    pub fn name(self) -> &'static str {
        match self {
            Self::Horst => "Horst four-bar",
            Self::Direct => "Single pivot",
            Self::Driven => "Linkage-driven pivot",
            Self::Twin => "Short dual link",
            Self::High => "High pivot",
            Self::Floating => "Floating shock",
            Self::Six => "Six-bar",
        }
    }
    pub fn axle_arm(self) -> bool {
        matches!(self, Self::Direct | Self::Driven | Self::High)
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Assembly {
    pub layout: Layout,
    pub points: Points,
    pub stroke: f64,
    pub sag: f64,
    pub fork: Fork,
    pub cog: u32,
    pub reference: Reference,
    pub cg_height: f64,
    pub cg_x: f64,
    pub center: Center,
    pub chain: Chain,
    pub idler_teeth: u32,
    pub under: bool,
    pub hub: Hub,
    pub brake: Brake,
    pub spring: Spring,
    pub rate: f64,
    pub preload: f64,
    pub curve: Vec<Pair>,
    pub locks: BTreeSet<String>,
    pub lengths: BTreeMap<String, f64>,
    pub hardware: hardware::Kit,
}
impl Assembly {
    pub fn driver(&self) -> usize {
        match self.layout {
            Layout::Direct => A,
            Layout::Six => G,
            _ => D,
        }
    }
    pub fn idler(&self) -> bool {
        matches!(self.chain, Chain::Fixed | Chain::Arm | Chain::Rocker)
    }
    pub fn nodes(&self) -> Vec<usize> {
        let mut out = if self.layout == Layout::Direct {
            vec![A, E, F, R]
        } else {
            vec![A, B, C, D, E, F, R]
        };
        if self.layout == Layout::Six {
            out.extend([G, H, J])
        }
        if self.idler() {
            out.push(I)
        }
        if self.brake == Brake::Arm {
            out.extend([M, N])
        }
        out
    }
    pub fn edges(&self) -> Vec<(usize, usize)> {
        let mut out = match self.layout {
            Layout::Direct => vec![(A, R), (A, F), (R, F)],
            _ => vec![
                (A, B),
                (B, C),
                (C, D),
                (D, if self.layout == Layout::Six { J } else { F }),
                (C, if self.layout == Layout::Six { J } else { F }),
            ],
        };
        if self.layout != Layout::Direct {
            out.push((B, R));
            out.push((if self.layout.axle_arm() { A } else { C }, R));
        }
        if self.layout == Layout::Six {
            out.extend([(J, H), (G, H), (G, F), (H, F)])
        }
        if self.layout == Layout::Floating {
            out.extend([(A, E), (B, E)])
        }
        if self.brake == Brake::Arm {
            out.extend([(R, M), (M, N)])
        }
        out
    }
    pub fn links(&self) -> Vec<String> {
        let mut keys = self
            .edges()
            .into_iter()
            .map(|(a, b)| format!("{}{}", KEYS[a], KEYS[b]))
            .collect::<Vec<_>>();
        keys.push("EF".into());
        keys
    }
    pub fn body(&self, k: usize) -> &'static str {
        match k {
            A | D | G | N => "Frame",
            B => "Arm / carrier",
            C => "Carrier / rocker",
            E if self.layout == Layout::Floating => "Arm",
            E => "Frame",
            F if self.layout == Layout::Direct => "Arm",
            F if self.layout == Layout::Six => "Shock rocker",
            F => "Rocker",
            R if self.layout.axle_arm() => "Arm",
            R => "Carrier",
            H => "Shock rocker / rod",
            J => "Rocker / rod",
            I => match self.chain {
                Chain::Arm => "Arm",
                Chain::Rocker => "Rocker",
                _ => "Frame",
            },
            M => "Brake arm / rod",
            _ => "Frame",
        }
    }
    pub fn pose(&self, axle: V) -> Result<Pose> {
        let mut p = [O; 13];
        for i in self.nodes() {
            p[i] = if i == R {
                axle
            } else {
                v(*self
                    .points
                    .get(KEYS[i])
                    .ok_or_else(|| format!("Missing hard point {}.", KEYS[i]))?)
            };
        }
        Ok(p)
    }
    pub fn points_at(&self, p: &Pose) -> Points {
        self.nodes()
            .into_iter()
            .map(|i| (KEYS[i].to_string(), pair(p[i])))
            .collect()
    }
    pub fn validate(&self) -> Result<()> {
        for (k, p) in &self.points {
            check(
                KEYS.contains(&k.as_str()) && k != "R",
                "Unknown point. Set R through rear center and BB drop.",
            )?;
            check(
                p.iter().all(|x| x.is_finite() && x.abs() <= 3000.),
                "Each hard point needs X and Y within ±3,000 mm.",
            )?;
        }
        self.pose(O)?;
        for (x, min, max, name) in [
            (self.stroke, 0.1, 300., "shock stroke"),
            (self.sag, 0., 100., "rear sag percent"),
            (self.cog as f64, 8., 65., "rear tooth count"),
            (self.cg_height, 100., 3000., "CG height"),
            (self.cg_x, -1200., 1800., "CG station"),
            (self.idler_teeth as f64, 8., 60., "idler size"),
            (self.rate, 0.1, 1500., "coil rate"),
            (self.preload, 0., 100., "spring preload"),
        ] {
            validate_number(x, min, max, name)?;
        }
        check(
            self.chain != Chain::Rocker || self.layout != Layout::Direct,
            "A direct single pivot has no rocker. Pick a frame or arm idler.",
        )?;
        check(
            self.curve.len() <= 128
                && self
                    .curve
                    .iter()
                    .all(|[s, n]| (0.0..=300.).contains(s) && (0.0..=100000.).contains(n))
                && self.curve.windows(2).all(|a| a[0][0] < a[1][0]),
            "Shock data needs increasing travel from 0 to 300 mm and forces from 0 to 100,000 N.",
        )?;
        if self.spring == Spring::Table {
            check(
                self.curve.len() >= 2
                    && self.curve[0][0] == 0.
                    && self.curve.last().unwrap()[0] >= self.stroke,
                "Provide shock force at zero and through full stroke. No extrapolation beyond the table.",
            )?;
        }
        let keys = self.nodes();
        check(
            self.locks
                .iter()
                .all(|k| keys.iter().any(|i| k == KEYS[*i])),
            "Remove locks on points outside this layout.",
        )?;
        let names = self.links();
        for (k, t) in &self.lengths {
            check(
                names.contains(k) && *t > 0. && *t < 6000.,
                "Invalid locked length for this layout.",
            )?;
        }
        self.hardware.validate()?;
        plates::validate(self)?;
        members::validate(self)?;
        Ok(())
    }
}

pub fn preset(layout: Layout, axle: V) -> Assembly {
    // Independent editable examples. They illustrate connectivity, not
    // production dimensions or approved shock/frame combinations.
    let mut pts = Points::from([
        ("A".into(), [-32., 67.]),
        ("B".into(), [axle.x + 32., axle.y - 21.]),
        ("C".into(), [-225., 305.]),
        ("D".into(), [-107., 287.]),
        ("E".into(), [61., 222.]),
        ("F".into(), [-104., 348.]),
        ("I".into(), [-45., 128.]),
        ("M".into(), [axle.x + 22., axle.y + 87.]),
        ("N".into(), [-12., 144.]),
        ("G".into(), [13., 272.]),
        ("H".into(), [-27., 317.]),
        ("J".into(), [-99., 351.]),
    ]);
    let mut stroke = 55.;
    let mut hardware = hardware::Kit::default();
    match layout {
        Layout::Horst => {
            pts.insert("A".into(), [-42., 56.]);
            pts.insert("C".into(), [-208., 303.]);
            pts.insert("D".into(), [-47., 271.]);
            pts.insert("E".into(), [116.6912, 206.8012]);
            pts.insert("F".into(), [-28., 359.]);
            hardware.offsets.insert("A".into(), [30., 30.]);
            hardware.spread = [13., 13.];
        }
        Layout::Direct => {
            pts.insert("A".into(), [-30., 80.]);
            pts.insert("E".into(), [105.7434, 181.4858]);
            pts.insert("F".into(), [-32., 340.]);
            hardware.offsets.insert("A".into(), [32., 32.]);
            hardware.spread = [11., 11.];
            hardware.upper_spread = [16., 16.];
        }
        Layout::Driven => {
            pts.insert("A".into(), [-26., 71.]);
            pts.insert("C".into(), [-235., 316.]);
            pts.insert("D".into(), [-48., 237.]);
            pts.insert("E".into(), [126.9212, 199.9528]);
            pts.insert("F".into(), [-20., 350.]);
            hardware.offsets.insert("A".into(), [28., 28.]);
            hardware.spread = [9., 9.];
        }
        Layout::Twin => {
            pts.insert("A".into(), [-23., 100.]);
            pts.insert("B".into(), [-117., 106.]);
            pts.insert("C".into(), [-154., 314.]);
            pts.insert("D".into(), [-55., 243.]);
            pts.insert("E".into(), [87.0393, 161.5490]);
            pts.insert("F".into(), [-41., 328.]);
            hardware.offsets.insert("A".into(), [28., 28.]);
            hardware.spread = [2., 2.];
            hardware.offsets.insert("B".into(), [45., 45.]);
        }
        Layout::High => {
            pts.insert("A".into(), [-63., 156.]);
            pts.insert("C".into(), [-194., 311.]);
            pts.insert("D".into(), [-62., 241.]);
            pts.insert("E".into(), [100.4558, 208.4985]);
            pts.insert("F".into(), [-46., 359.]);
            pts.insert("I".into(), [-45., 134.]);
            hardware.offsets.insert("A".into(), [34., 34.]);
            hardware.spread = [7., 7.];
        }
        Layout::Floating => {
            pts.insert("A".into(), [-25., 79.]);
            pts.insert("C".into(), [-213., 305.]);
            pts.insert("D".into(), [-72., 287.]);
            pts.insert("E".into(), [23.9721, 137.1382]);
            pts.insert("F".into(), [16., 367.]);
            hardware.offsets.insert("A".into(), [30., 30.]);
            hardware.spread = [8., 8.];
            stroke = 60.;
        }
        Layout::Six => {
            pts.insert("A".into(), [-43., 69.]);
            pts.insert("C".into(), [-220., 330.]);
            pts.insert("D".into(), [-64., 239.]);
            pts.insert("E".into(), [92.8258, 165.9486]);
            pts.insert("F".into(), [23., 364.]);
            pts.insert("G".into(), [-17., 223.]);
            pts.insert("H".into(), [0., 378.]);
            pts.insert("J".into(), [-108., 357.]);
            hardware.offsets.insert("A".into(), [32., 32.]);
            hardware.spread = [13., 13.];
            stroke = 50.;
        }
    }
    let mut a = Assembly {
        layout,
        points: pts,
        stroke,
        sag: 30.,
        fork: Fork::Extended,
        cog: 21,
        reference: Reference::Level,
        cg_height: 1100.,
        cg_x: 30.,
        center: Center::Constant,
        chain: if layout == Layout::High {
            Chain::Fixed
        } else {
            Chain::Direct
        },
        idler_teeth: 18,
        under: false,
        hub: Hub::Fixed,
        brake: Brake::Carrier,
        spring: Spring::Coil,
        rate: 80.,
        preload: 1.5,
        curve: vec![],
        locks: BTreeSet::new(),
        lengths: BTreeMap::new(),
        hardware,
    };
    let f = v(a.points["F"]);
    let e = v(a.points["E"]);
    a.points.insert(
        "E".into(),
        pair(
            f + (e - f).norm()
                * if layout == Layout::Floating {
                    230.
                } else {
                    210.
                },
        ),
    );
    a
}
pub fn setup(d: &Design) -> Result<&Assembly> {
    d.linkage
        .as_ref()
        .ok_or_else(|| "Choose a suspension layout first.".into())
}
pub fn frame(a: &Assembly, p: &Pose, hub: f64) -> serde_json::Value {
    let pivots = hardware::pivots(a)
        .iter()
        .map(|k| KEYS[*k])
        .collect::<Vec<_>>();
    let mut data=serde_json::json!({"points":a.points_at(p),"pivots":pivots,
        "bars":hardware::bars(a,p,hub), "shock":hardware::shock(a,p),"reservoir":shocks::reservoir(a,p),
        "joints":plates::joints(a),
        "idler":if a.idler(){Some(if a.under{-(a.idler_teeth as f64)}else{a.idler_teeth as f64})}else{None},
        "chain":a.chain!=Chain::None});
    if !a.hardware.members.is_empty() {data["targets"]=serde_json::json!(members::targets(a,p,hub));}
    data
}
pub fn apply(d: &Design, a: &Assembly, s: &mut crate::model::Solved) -> Result<()> {
    let m = motion::Mechanism::new(a, s.p["rear"])?;
    let rows = m.positions(401)?;
    let first = rows[0];
    let end = rows[400];
    let sag = m.at(a.stroke * a.sag / 100.)?;
    let bike = forces::Bike::from(d, s);
    s.motion = Some(serde_json::json!({
        "rockers":plates::reports(a,&first.p),
        "unloaded":frame(a,&first.p,d.g.hub_width),
        "sagged":frame(a,&sag.p,d.g.hub_width),
        "bottomOut":frame(a,&end.p,d.g.hub_width)
    }));
    // One reference skin per hand. The viewer carries it rigidly to each
    // pose, including the witness at the minimum swept gap.
    if !a.hardware.members.is_empty() {
        if let Some(solution) = &mut s.motion {
            solution["armTubes"] = serde_json::json!(members::study(a, &first.p, d.g.hub_width, false));
        }
    }
    for i in a.nodes() {
        s.pt(&format!("link{}", KEYS[i]), first.p[i])
    }
    for (k, x) in [
        ("shockEye", m.eye),
        ("shockStroke", m.stroke),
        ("rearTravel", end.travel),
        ("rearSag", sag.travel),
        ("averageLeverage", end.travel / a.stroke),
        ("progression", 100. * (1. - end.vel[R].y / first.vel[R].y)),
    ] {
        s.set(k, x);
    }
    for (prefix, state, fork) in [
        ("unloaded", first, 0.),
        ("sagged", sag, bike.fork_sag),
        ("bottomOut", end, bike.fork_travel),
    ] {
        let g = bike.ground(state.p[R], fork)?;
        for (key, x) in [
            ("Pitch", g.pitch),
            ("Wheelbase", g.wheelbase),
            ("HeadAngle", g.head),
            ("SeatAngle", g.seat),
            ("BbHeight", g.bb),
            ("PedalGround", g.pedal),
            ("Trail", g.trail),
            ("Reach", g.reach),
            ("Stack", g.stack),
        ] {
            s.set(&format!("{prefix}{key}"), x)
        }
        s.pt(&format!("{prefix}Axle"), v(g.front));
        s.pt(&format!("{prefix}Rear"), state.p[R]);
    }
    s.flag("warning","linkage","suspension","Suspension study only. Check the motion, mount stack and swept clearances in a physical mock-up. Moving links have no hardtail cuts.");
    Ok(())
}
pub const REAR_HOLD: &str =
    "This tool uses rigid stays. Use Suspension for the moving rear assembly.";
pub fn rigid_only(d: &Design) -> Result<()> {
    check(d.linkage.is_none(), REAR_HOLD)
}
pub fn stay(id: &str) -> bool {
    matches!(id, "cs" | "ss" | "csL" | "ssL" | "cbr" | "sbr")
}
