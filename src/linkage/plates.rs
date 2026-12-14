//! Two flat side plates per rocker. The top-out XY triangle comes from
//! the mechanism. Z is signed toward drive, independent of the view used
//! to dimension the face. All bore sizes are nominal, with no fit added.
use super::*;
use serde_json::Value;
use std::sync::LazyLock;

pub mod axle;
pub mod races;

pub static SOURCES: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../research/pivots/survey.json")).expect("pivot catalog")
});

pub fn available_presets() -> Vec<&'static str> {
    CATALOG
        .keys()
        .map(|s| s.as_str())
        .chain(races::PRODUCTS.iter().map(|b| b.code.as_str()))
        .collect()
}
pub fn can_apply(code: &str) -> bool {
    CATALOG.contains_key(code)
}

/// The desktop may open only exact HTTPS links from the bundled reference.
pub fn approved_url(url: &str) -> bool {
    fn matches(value: &Value, url: &str) -> bool {
        match value {
            Value::Object(map) => map.values().any(|v| matches(v, url)),
            Value::Array(list) => list.iter().any(|v| matches(v, url)),
            Value::String(s) => s == url,
            _ => false,
        }
    }
    url.starts_with("https://")
        && (matches(&SOURCES, url) || races::PRODUCTS.iter().any(|b| b.source == url))
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Size {
    pub id: f64,
    pub od: f64,
    pub width: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Choice {
    Catalog(String),
    Custom(Size),
}
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Bank {
    pub bearing: Option<Choice>,
    pub count: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extension: Option<races::Extension>,
    #[serde(rename = "gramsEach", skip_serializing_if = "Option::is_none")]
    pub grams_each: Option<f64>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
struct Product {
    code: String,
    id: f64,
    od: f64,
    width: f64,
    span: f64,
    kind: String,
    #[serde(rename = "gramsEach")]
    grams_each: Option<f64>,
}
static CATALOG: LazyLock<BTreeMap<String, (Size, f64)>> = LazyLock::new(|| {
    let rows: Vec<Product> =
        serde_json::from_value(SOURCES["bearings"].clone()).expect("bearing size data");
    rows.into_iter()
        .filter(|b| b.span == b.width && b.kind != "reference" && b.code != "608")
        .map(|b| {
            (
                b.code,
                (
                    Size {
                        id: b.id,
                        od: b.od,
                        width: b.width,
                    },
                    b.grams_each
                        .expect("reference weight for selectable bearing"),
                ),
            )
        })
        .collect()
});

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Face {
    #[default]
    Inside,
    Outside,
    Through,
}
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Join {
    Inboard,
    Outboard,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct Seat {
    pub face: Face,
    pub land: f64,
    pub recess: f64,
    // For D/G the supported member is a centered frame boss. For C/H/J
    // it is a pair of stay eyes or coupler lugs on their own offset planes.
    pub support_width: Option<f64>,
    pub shift: f64,
    pub join: Option<Join>,
}
impl Default for Seat {
    fn default() -> Self {
        Self {
            face: Face::Inside,
            land: 1.5,
            recess: 0.,
            support_width: None,
            shift: 0.,
            join: None,
        }
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct Setup {
    pub enabled: bool,
    pub gap: f64,
    pub second_gap: f64,
    pub edge: f64,
    pub minimum_web: f64,
    pub density: f64,
    pub seats: BTreeMap<String, Seat>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub axles: BTreeMap<String, axle::Trial>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub window: Option<window::WindowSpec>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub second_window: Option<window::WindowSpec>,
}
impl Default for Setup {
    fn default() -> Self {
        Self {
            enabled: true,
            gap: 76.,
            second_gap: 44.,
            edge: 4.,
            minimum_web: 3.,
            density: 2.70,
            seats: BTreeMap::new(),
            axles: BTreeMap::new(),
            window: None,
            second_window: None,
        }
    }
}

pub fn sets(layout: Layout) -> &'static [[usize; 3]] {
    match layout {
        Layout::Direct => &[],
        Layout::Six => &[[D, C, J], [G, H, F]],
        _ => &[[D, C, F]],
    }
}
pub fn active(a: &Assembly) -> Option<&Setup> {
    a.hardware
        .plates
        .as_ref()
        .filter(|s| s.enabled && a.layout != Layout::Direct)
}
pub fn assembly(a: &Assembly, k: usize) -> Option<(&Setup, f64)> {
    let s = active(a)?;
    sets(a.layout)
        .iter()
        .find(|ids| ids.contains(&k))
        .map(|ids| (s, if ids[0] == G { s.second_gap } else { s.gap }))
}
pub fn validate(a: &Assembly) -> Result<()> {
    let h = &a.hardware;
    for (tag, bank) in &h.banks {
        let i = hardware::pivots(a)
            .into_iter()
            .find(|i| KEYS[*i] == tag)
            .ok_or_else(|| format!("There is no {tag} bearing pivot on this layout."))?;
        if let Some(choice) = &bank.bearing {
            match choice {
                Choice::Catalog(code) => check(
                    races::product(code).is_some(),
                    "Use an available bearing preset or enter measured bore, OD and width.",
                )?,
                Choice::Custom(b) => {
                    validate_number(b.id, 2., 80., "bearing bore")?;
                    validate_number(b.od, 5., 130., "bearing OD")?;
                    validate_number(b.width, 1., 75., "bearing width")?;
                    check(b.od > b.id, "The bearing OD must exceed the bore.")?
                }
            }
        }
        races::validate(a, i, bank)?;
        if let Some(g) = bank.grams_each {
            validate_number(g, 0.01, 5000., "grams per bearing")?;
        }
        if let Some(n) = bank.count {
            validate_number(n as f64, 1., 8., "bearing count")?;
            check(
                assembly(a, i).is_none() || n == 2,
                &format!("{tag} has one bearing per matched plate. Reset its count to two."),
            )?
        }
    }
    let Some(s) = h.plates.as_ref() else {
        return Ok(());
    };
    check(
        a.layout != Layout::Direct,
        "A direct swingarm has no separate rocker plates.",
    )?;
    validate_number(s.gap, 1., 360., "inside plate gap")?;
    validate_number(s.second_gap, 1., 360., "second plate gap")?;
    validate_number(s.edge, 0.1, 75., "material beyond the widest seat")?;
    validate_number(s.minimum_web, 0., 100., "minimum web")?;
    validate_number(s.density, 0.1, 25., "plate density")?;
    if let Some(w) = s.window {
        w.validate()?;
    }
    if let Some(w) = s.second_window {
        check(
            a.layout == Layout::Six,
            "A second rocker opening needs a six-bar layout.",
        )?;
        w.validate()?;
    }
    axle::validate(a.layout, s)?;
    for (tag, seat) in &s.seats {
        let k = sets(a.layout)
            .iter()
            .flatten()
            .copied()
            .find(|i| *i != F && KEYS[*i] == tag)
            .ok_or_else(|| format!("No {tag} bearing seat on these plates."))?;
        validate_number(seat.land, 0., 40., "radial shoulder land")?;
        validate_number(seat.recess, 0., 50., "seat recess")?;
        if let Some(width) = seat.support_width {
            validate_number(width, 0.1, 360., "supported width")?;
        }
        validate_number(seat.shift, -180., 180., "boss offset")?;
        if k == D || k == G {
            check(
                seat.join.is_none() || seat.join == Some(Join::Inboard),
                "A frame boss belongs between the plates.",
            )?;
        } else {
            check(
                seat.shift == 0.,
                "Use the stay or coupler offsets for these support faces.",
            )?;
        }
    }
    Ok(())
}

/// Resolve the selected family in one place. Unset banks on plain links
/// inherit the old global values. An explicit override survives a mode change.
pub fn selection(a: &Assembly, k: usize) -> (Option<&str>, Size, u32) {
    let h = &a.hardware;
    let paired = assembly(a, k).is_some();
    let bank = h.banks.get(KEYS[k]);
    let n = if paired {
        2
    } else {
        bank.and_then(|v| v.count).unwrap_or(h.bearing_count)
    };
    let code = match bank.and_then(|b| b.bearing.as_ref()) {
        Some(Choice::Custom(size)) => return (None, *size, n),
        Some(Choice::Catalog(code)) => Some(code.as_str()),
        None if paired => Some(match k {
            D | G => "6902",
            J => "6901",
            _ => "3802",
        }),
        _ => None,
    };
    let size = code.and_then(races::product).map(|v| v.0).unwrap_or(Size {
        id: h.bearing_id,
        od: h.bearing_od,
        width: h.bearing_width,
    });
    (code, size, n)
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Joint {
    pub id: &'static str,
    pub code: Option<String>,
    pub bearing: Size,
    pub count: u32,
    pub drive: f64,
    pub left: f64,
    /// Combined outer-ring width on one side. The next two dimensions
    /// refer to the inner-ring contact faces, including any projections.
    pub bank: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extension: Option<races::Extension>,
    pub inner: f64,
    pub outer: f64,
    pub paired: bool,
    pub grams_each: f64,
    pub mass_source: &'static str,
}
pub fn joint(a: &Assembly, k: usize) -> Joint {
    let (code, bearing, count) = selection(a, k);
    let bank = bearing.width * count as f64 / 2.;
    let id = KEYS[k];
    let h = &a.hardware;
    let extension = h.banks.get(id).and_then(|b| b.extension);
    let e = extension.unwrap_or_default();
    let (grams_each, mass_source) = if let Some(g) = h.banks.get(id).and_then(|b| b.grams_each) {
        (g, "entered")
    } else if let Some((_, g)) = code.and_then(races::product) {
        (g, "Enduro")
    } else {
        // Unidentified bearings use the original allowance split into 11 g
        // per 12 x 24 x 6 bearing and 16 g of other parts per pivot. This is
        // only a volume-scaled placeholder, never a claim about the brand.
        let volume = (bearing.od.powi(2) - bearing.id.powi(2)) * bearing.width
            + e.diameter
                .map_or(0., |d| (d.powi(2) - bearing.id.powi(2)) * e.span());
        (11. * volume / ((24. * 24. - 12. * 12.) * 6.), "scaled")
    };
    let plate = assembly(a, k);
    let [drive, left] = if let Some((s, gap)) = plate {
        let seat = s.seats.get(id).cloned().unwrap_or_default();
        let c = gap / 2. + seat.start(h.rocker, bearing.width) + bearing.width / 2.;
        [c, c]
    } else {
        h.offsets[id]
    };
    Joint {
        id,
        code: code.map(str::to_string),
        bearing,
        count,
        drive,
        left,
        bank,
        extension,
        inner: drive + left - bank - 2. * e.inside,
        outer: drive + left + bank + 2. * e.outside,
        paired: plate.is_some(),
        grams_each,
        mass_source,
    }
}
pub fn joints(a: &Assembly) -> Vec<Joint> {
    hardware::pivots(a)
        .into_iter()
        .map(|k| joint(a, k))
        .collect()
}
/// Separate loose bearings from the axle/spacer and shock-end allowances.
/// Preserve previous totals on legacy designs with non-default shared
/// hardware until an individual bank or matched pair is specified.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareMass {
    pub bearings: f64,
    pub pivots: f64,
    pub eyes: f64,
    pub total: f64,
    pub legacy: bool,
    pub scaled_count: u32,
}
pub fn hardware_mass(a: &Assembly, piv: &[Joint]) -> HardwareMass {
    let bearings = piv
        .iter()
        .map(|j| j.grams_each * j.count as f64)
        .sum::<f64>();
    let n = piv.len() as f64;
    let mut pivots = n * 16.;
    let mut eyes = 42.;
    if let Some(s) = active(a) {
        for (id, t) in &s.axles {
            if let Some(g) = t.grams {
                if id == "F" {
                    eyes += g - 21.;
                } else {
                    pivots += g - 16.;
                }
            }
        }
    }
    let legacy =
        active(a).is_none() && a.hardware.banks.is_empty() && (bearings - n * 22.).abs() > 1e-8;
    let total = if legacy {
        n * 38. + eyes
    } else {
        bearings + pivots + eyes
    };
    let scaled_count = piv
        .iter()
        .filter(|j| j.mass_source == "scaled")
        .map(|j| j.count)
        .sum();
    HardwareMass {
        bearings,
        pivots,
        eyes,
        total,
        legacy,
        scaled_count,
    }
}
impl Seat {
    fn start(&self, t: f64, w: f64) -> f64 {
        match self.face {
            Face::Inside => self.recess,
            Face::Outside => t - self.recess - w,
            Face::Through => (t - w) / 2.,
        }
    }
}
pub fn radius(a: &Assembly, ids: &[usize; 3], s: &Setup) -> f64 {
    s.edge
        + ids
            .iter()
            .map(|k| {
                if *k == F {
                    a.hardware.bolt_f
                } else {
                    selection(a, *k).1.od
                }
            })
            .fold(0., f64::max)
            / 2.
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stack {
    /// For C, J and H this is one lug. At D and G this is the full
    /// width between supported faces, offset by 'shift' toward drive.
    pub boss: bool,
    pub support_width: f64,
    pub shift: f64,
    pub join: Join,
    pub contact: [f64; 2],
    pub spacer: [f64; 2],
    pub free: [f64; 2],
    pub race_in: f64,
    pub race_out: f64,
    pub reach_in: f64,
    pub reach_out: f64,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hole {
    pub id: &'static str,
    pub local: Pair,
    pub world: Pair,
    pub through: f64,
    pub diameter: f64,
    pub edge: f64,
    pub face: Face,
    pub land: f64,
    pub depth: f64,
    pub floor: f64,
    pub recess: f64,
    pub bearing: Option<Joint>,
    pub stack: Option<Stack>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub axle: Option<axle::Plan>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tie {
    pub ends: String,
    pub length: f64,
    pub web: f64,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Plate {
    pub key: String,
    pub gap: f64,
    pub outer: f64,
    pub thickness: f64,
    pub radius: f64,
    pub axis: f64,
    pub included: f64,
    pub holes: Vec<Hole>,
    pub ties: Vec<Tie>,
    pub low: Pair,
    pub high: Pair,
    pub area: f64,
    pub perimeter: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub window: Option<window::Window>,
    pub volume: Option<f64>,
    pub mass: Option<f64>,
    pub cut_holds: Vec<String>,
    pub fit_holds: Vec<String>,
    pub warnings: Vec<String>,
    pub eye: Option<Eye>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Eye {
    pub boss: f64,
    pub spacer: f64,
    pub occupied: f64,
    pub residual: f64,
    pub trunnion: bool,
}
const EPS: f64 = 1e-7;
impl Plate {
    fn seat(&mut self, a: &Assembly, s: &Setup, k: usize, world: V, local: V) -> Hole {
        let h = &a.hardware;
        let id = KEYS[k];
        let t = self.thickness;
        if k == F {
            let trunnion = h.trunnion() && h.body_at_f;
            let boss = (self.gap - h.gap_f) / 2.;
            let occupied = h.width_f + 2. * h.spacer_f;
            let residual = h.gap_f - occupied;
            self.eye = Some(Eye {
                boss,
                spacer: h.spacer_f,
                occupied,
                residual,
                trunnion,
            });
            if boss < -EPS {
                self.fit_holds.push(format!(
                    "F mount exceeds the plate gap by {:.2} mm.",
                    -2. * boss
                ))
            }
            if residual.abs() > 0.01 {
                self.fit_holds.push(format!(
                    "F mount has {residual:.2} mm unaccounted for after its hardware."
                ))
            }
            if trunnion {
                self.cut_holds.push(
                    "F is a trunnion. A plain bolt hole cannot specify its bearing interface."
                        .into(),
                )
            }
            return Hole {
                id,
                local: pair(local),
                world: pair(world),
                through: h.bolt_f,
                diameter: h.bolt_f,
                edge: self.radius - h.bolt_f / 2.,
                face: Face::Through,
                depth: 0.,
                floor: 0.,
                land: 0.,
                recess: 0.,
                bearing: None,
                stack: None,
                axle: None,
            };
        }
        let spec = s.seats.get(id).cloned().unwrap_or_default();
        let Seat {
            face,
            support_width,
            shift,
            ..
        } = spec;
        let bearing = joint(a, k);
        let Size {
            id: bore,
            od,
            width: w,
        } = bearing.bearing;
        let pocket = face != Face::Through;
        let recess = if pocket { spec.recess } else { 0. };
        let depth = if pocket { w + recess } else { 0. };
        let land = if pocket { spec.land } else { 0. };
        let floor = if pocket { t - depth } else { 0. };
        let through = od - 2. * land;
        if pocket && (land <= EPS || through <= bore + EPS) {
            self.cut_holds.push(format!(
                "{id} shoulder needs a positive land and a relief larger than the bearing bore."
            ));
        }
        if pocket && floor <= EPS {
            self.cut_holds.push(format!(
                "{id} pocket is {depth:.2} mm deep in {t:.2} mm stock. Leave a positive floor."
            ));
        }
        if !pocket {
            self.warnings.push(format!(
                "{id} through seat assumes a centered bearing. Supply separate axial retention."
            ));
            if t + EPS < w {
                self.cut_holds.push(format!(
                    "{id} bearing width exceeds through-seat stock by {:.2} mm.",
                    w - t
                ))
            }
        }
        if bearing.code.as_deref() == Some("7903") {
            self.warnings.push(format!("{id} uses angular contact. Confirm the opposed contact directions and preload with the supplier."))
        }
        let u = self.gap / 2.;
        let (holds, notes) = races::checks(&bearing, face, through);
        self.fit_holds.extend(holds);
        self.warnings.extend(notes);
        let projection = bearing.extension.unwrap_or_default();
        let start = spec.start(t, w);
        // Positive reach is recessed, negative reach is proud. Only the
        // outer ring sets the pocket and the thickness of the shoulder.
        let reach_in = start - projection.inside;
        let reach_out = t - start - w - projection.outside;
        let race_in = u + reach_in;
        let race_out = u + start + w + projection.outside;
        if race_in <= EPS {
            self.fit_holds.push(format!(
                "{id} inner rings meet or overlap at the bike centerline."
            ));
        }
        let boss = k == D || k == G;
        let join = spec.join.unwrap_or(if boss || k == J {
            Join::Inboard
        } else {
            Join::Outboard
        });
        let support_width = support_width.unwrap_or(match k {
            D => 58.,
            G => 32.,
            _ => h.od,
        });
        let contact = if boss {
            [support_width / 2. + shift, support_width / 2. - shift]
        } else {
            h.offsets[id].map(|z| {
                z + if join == Join::Inboard {
                    support_width / 2.
                } else {
                    -support_width / 2.
                }
            })
        };
        let (spacer, free) = match join {
            Join::Inboard => (contact.map(|z| race_in - z), contact.map(|z| u - z)),
            Join::Outboard => (contact.map(|z| z - race_out), contact.map(|z| z - u - t)),
        };
        if boss && shift.abs() > support_width / 2. + EPS {
            self.fit_holds.push(format!(
                "{id} boss does not cross the bike centerline. Check the shift."
            ));
        }
        if !boss && h.offsets[id].iter().sum::<f64>() < support_width - EPS {
            self.fit_holds.push(format!(
                "{id} support lugs overlap each other at the center."
            ));
        }
        for (j, side) in ["drive", "non-drive"].into_iter().enumerate() {
            if free[j] < -EPS {
                self.fit_holds.push(format!(
                    "{id} {side} support overlaps the plate by {:.2} mm.",
                    -free[j]
                ))
            } else if spacer[j] < -EPS {
                self.fit_holds.push(format!(
                    "{id} {side} has a negative spacer of {:.2} mm.",
                    spacer[j]
                ))
            } else if free[j].abs() < EPS {
                self.warnings.push(format!(
                    "{id} {side} support is flush with the plate. Check running clearance."
                ))
            }
        }
        let stack = Stack {
            boss,
            support_width,
            shift,
            join,
            contact,
            spacer,
            free,
            race_in,
            race_out,
            reach_in,
            reach_out,
        };
        Hole {
            id,
            local: pair(local),
            world: pair(world),
            through,
            diameter: od,
            edge: self.radius - od / 2.,
            face,
            depth,
            floor,
            land,
            recess,
            bearing: Some(bearing),
            stack: Some(stack),
            axle: None,
        }
    }
}

/// Local coordinates look at the drive outer face. The first center is
/// the origin, positive X toward the second. Reverse Y on the other face.
pub fn reports(a: &Assembly, p: &Pose) -> Vec<Plate> {
    let Some(s) = active(a) else {
        return Vec::new();
    };
    sets(a.layout).iter().map(|ids|{
        let [origin,to,_]=*ids;
        let key=ids.map(|i|KEYS[i]).join("");
        let gap=if origin==G{s.second_gap}else{s.gap};
        let t=a.hardware.rocker;
        let rad=radius(a,ids,s);
        let axis=(p[to]-p[origin]).norm();
        let local=ids.map(|i|{let d=p[i]-p[origin];xy(d.dot(axis),d.dot(axis.perp()))});
        let raw=0.5*cross(local[1],local[2]).abs();
        let mut plate=Plate{
          key,gap,thickness:t,outer:gap+2.*t,radius:rad,axis:axis.angle(),included:local[1].angle_to(local[2]),
          low:[-rad;2],high:[rad;2],holes:vec![],ties:vec![],area:raw,perimeter:0.,window:None,volume:None,mass:None,
          cut_holds:vec![],fit_holds:vec![],warnings:vec![],eye:None,
        };
        for (j,k) in ids.iter().copied().enumerate(){
            let q=local[j];
            plate.low[0]=plate.low[0].min(q.x-rad);
            plate.low[1]=plate.low[1].min(q.y-rad);
            plate.high[0]=plate.high[0].max(q.x+rad);
            plate.high[1]=plate.high[1].max(q.y+rad);
            let mut hole=plate.seat(a,s,k,p[k],q);
            if let Some(trial)=s.axles.get(KEYS[k]){
                let plan=axle::plan(trial,&plate,&hole);
                plate.fit_holds.extend(plan.holds.iter().cloned());
                plate.warnings.extend(plan.notes.iter().cloned());
                hole.axle=Some(plan);
            }
            plate.holes.push(hole);
        }
        if local[1].len()<1e-6 || local[2].len()<1e-6{
            plate.cut_holds.push("Provide distinct rocker centers and a nonzero datum axis.".into())
        }
        for i in 0..3{
          let j=(i+1)%3;
          let length=local[i].distance(local[j]);
          let web=length-(plate.holes[i].diameter+plate.holes[j].diameter)*0.5;
          let ends=format!("{}{}",KEYS[ids[i]],KEYS[ids[j]]);
          if web<=EPS || web+EPS<s.minimum_web{
             plate.cut_holds.push(format!("{ends} leaves {web:.2} mm between seat envelopes. Require positive material and at least {:.2} mm.",s.minimum_web))
          }
          plate.perimeter+=length;
          plate.ties.push(Tie{ends,length,web})
        }
        // A triangle offset by a common radius. The round corners add one
        // full disk. A collinear three-center outline reduces to a capsule.
        use std::f64::consts::PI;
        plate.area+=rad*plate.perimeter+PI*rad*rad;
        plate.perimeter+=2.*PI*rad;
        if let Some(w)=if origin==G{s.second_window}else{s.window}{
            match window::shape(w,&plate,s.density,s.minimum_web){
                Ok(shape)=>plate.window=Some(shape),
                Err(message)=>plate.cut_holds.push(message)
            }
        }
        if plate.cut_holds.is_empty(){
            let removed=plate.holes.iter().map(|h|PI*0.25*
                (h.through.powi(2)*(t-h.depth)+h.diameter.powi(2)*h.depth)).sum::<f64>();
            let volume=t*(plate.area-plate.window.as_ref().map_or(0.,|w|w.area))-removed;
            if volume>0. && volume.is_finite() {
                plate.volume=Some(volume);
                plate.mass=Some(volume*s.density*2./1000.);
            }else{plate.cut_holds.push("Seat volumes exceed the plate blank.".into())}
        }
        plate
    }).collect()
}
