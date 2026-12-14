//! Optional measured shock envelopes. A reference selects a dimensioned
//! projection, not a SKU, tune, travel, rate or recommended combination.
use super::*;
use hardware::Bar;
use serde_json::{Value, json};
use std::sync::OnceLock;

type Numbers = BTreeMap<String, f64>;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Fit {
    pub reference: String,
    #[serde(default)]
    pub flipped: bool,
    // Null resets an individual override under the ordinary project merge.
    #[serde(default)]
    pub measures: BTreeMap<String, Option<f64>>,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Style {
    Air,
    Reverse,
    Coil,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Reference {
    pub id: String,
    pub maker: String,
    pub family: String,
    pub years: String,
    pub variant: String,
    pub trunnion: bool,
    pub style: Style,
    pub source: String,
    pub sheet: String,
    pub note: String,
    pub widths: Vec<f64>,
    pub drawing: Numbers,
    pub trial: Numbers,
}
#[derive(Debug, Serialize, Deserialize)]
pub struct Size {
    pub eye: f64,
    pub trunnion: f64,
    pub strokes: Vec<f64>,
}
#[derive(Debug, Serialize, Deserialize)]
pub struct Catalog {
    pub references: Vec<Reference>,
    pub metric: Vec<Size>,
}
pub fn catalog() -> &'static Catalog {
    static DATA: OnceLock<Catalog> = OnceLock::new();
    DATA.get_or_init(|| {
        serde_json::from_str(include_str!("../../research/shocks/fit.json"))
            .expect("bundled shock dimensions")
    })
}
pub fn approved_url(url: &str) -> bool {
    catalog()
        .references
        .iter()
        .any(|q| q.source == url || q.sheet == url)
}
pub fn limits(key: &str) -> (f64, f64) {
    match key {
        "start" => (-200., 300.),
        "end" => (-100., 400.),
        "first" => (-100., 300.),
        "back" | "face" | "last" => (0., 200.),
        "length" => (1., 550.),
        "reach" => (1., 250.),
        _ => (1., 160.),
    }
}
impl Fit {
    pub fn spec(&self) -> Option<&'static Reference> {
        catalog().references.iter().find(|q| q.id == self.reference)
    }
    fn number(&self, r: &Reference, key: &str) -> f64 {
        self.measures
            .get(key)
            .copied()
            .flatten()
            .or_else(|| r.drawing.get(key).copied())
            .or_else(|| r.trial.get(key).copied())
            .unwrap_or(0.)
    }
    pub fn validate(&self) -> Result<()> {
        let r = self
            .spec()
            .ok_or("Select a published shock drawing or remove shockFit.")?;
        for (key, v) in &self.measures {
            check(
                r.drawing.contains_key(key) || r.trial.contains_key(key),
                &format!("Unknown measurement {key} on this shock."),
            )?;
            if let Some(x) = v {
                let (lo, hi) = limits(key);
                validate_number(*x, lo, hi, &format!("shock {key}"))?
            }
        }
        let n = |k| self.number(r, k);
        check(
            n("end") - n("start") >= 1.,
            "The reservoir must end at least 1 mm beyond its start.",
        )?;
        if r.style == Style::Coil {
            check(
                n("first") >= 0. && n("last") > n("face"),
                "Set the spring seats inside both mounts and leave room for the retainer.",
            )?;
        }
        check(
            n("first") + n("length") > 0.,
            "The body must extend past its mounting axis.",
        )
    }
    fn stock(&self, r: &Reference) -> Numbers {
        r.trial
            .keys()
            .chain(r.drawing.keys())
            .map(|k| (k.clone(), self.number(r, k)))
            .collect()
    }
    pub fn report(&self, eye: f64, stroke: f64) -> Option<Value> {
        let r = self.spec()?;
        let n = self.stock(r);
        let unknown = r
            .trial
            .keys()
            .filter(|k| self.measures.get(*k).copied().flatten().is_none())
            .collect::<Vec<_>>();
        let room = eye - stroke - n["first"] - n["last"] - n["length"];
        let listed = (r.maker == "RockShox").then(|| {
            catalog().metric.iter().any(|q| {
                let nominal = if r.trunnion { q.trunnion } else { q.eye };
                (nominal - eye).abs() <= 0.01
                    && q.strokes.iter().any(|s| (s - stroke).abs() <= 0.01)
            })
        });
        Some(
            json!({"spec":r,"values":n,"unknown":unknown,"room":room,"listed":listed,
            "flipped":self.flipped,"span":n["end"]-n["start"],"width":n["drive"]+n["other"]}),
        )
    }
}

// Positive local X is from the reservoir eye to the other eye. Positive
// normal is +90° in the drawing plane. Rolling 180° reverses both that
// normal and the lateral reaches. Swapping eyes is a rotation in XY.
#[derive(Clone, Copy, Debug, Serialize)]
pub struct Box3 {
    pub corners: [V; 4],
    pub lo: f64,
    pub hi: f64,
    pub transverse: bool,
}
fn ends(a: &Assembly, p: &Pose) -> (V, V) {
    if a.hardware.body_at_f {
        (p[F], p[E])
    } else {
        (p[E], p[F])
    }
}
pub fn reservoir(a: &Assembly, p: &Pose) -> Option<Box3> {
    let fit = a.hardware.shock_fit.as_ref()?;
    let r = fit.spec()?;
    let n = |k: &str| fit.number(r, k);
    let (x, y) = ends(a, p);
    let axis = (y - x).norm();
    let t = axis.perp() * n("reach") * if fit.flipped { -1. } else { 1. };
    let left = x + axis * n("start");
    let right = x + axis * n("end");
    let (lo, hi) = if fit.flipped {
        (-n("drive"), n("other"))
    } else {
        (-n("other"), n("drive"))
    };
    Some(Box3 {
        corners: [left, right, right + t, left + t],
        lo,
        hi,
        transverse: r.variant == "Transverse",
    })
}

pub fn bars(a: &Assembly, p: &Pose) -> Option<Vec<Bar>> {
    let fit = a.hardware.shock_fit.as_ref()?;
    let r = fit.spec()?;
    let n = |k: &str| fit.number(r, k);
    let (x, y) = ends(a, p);
    let axis = (y - x).norm();
    let d = x.distance(y);
    let mut out = vec![];
    let mut push = |code: &str, name: &str, start: f64, end: f64, dia: &str| {
        out.push(Bar::make(
            code,
            name,
            "Center",
            x + axis * start,
            x + axis * end,
            n(dia) / 2.,
            "body",
        ));
    };
    // Keep fixed lengths fixed, even on a bottom-out hold. A conflicting
    // specification must not silently shrink to fit at deep compression.
    let relief = (d / 2.).min(8.);
    push("ROD", "Shock shaft", relief, d - relief, "shaft");
    if r.style != Style::Air {
        push("HEAD", "Shock head", -n("back"), n("neck"), "boss")
    }
    match r.style {
        Style::Air => push(
            "CAN",
            "Air sleeve",
            n("first"),
            n("first") + n("length"),
            "diameter",
        ),
        Style::Reverse => push(
            "CAN",
            "Air sleeve",
            d - n("first") - n("length"),
            d - n("first"),
            "diameter",
        ),
        Style::Coil => {
            push(
                "RET",
                "Spring retainer",
                d - n("last"),
                d - n("face"),
                "collar",
            );
            push(
                "COIL",
                "Spring envelope",
                n("first"),
                (d - n("last")).max(n("first")),
                "diameter",
            )
        }
    }
    Some(out)
}

/// Four reversible trials, all using the same XY, axes, gaps and mounts.
/// The caller chooses whether to request thumbnails. Nothing is applied.
pub fn compare(d: &Design, s: &crate::model::Solved, frames: bool) -> Result<Value> {
    let original = setup(d)?;
    let cfg = original
        .hardware
        .shock_fit
        .as_ref()
        .ok_or("Choose a shock projection first.")?;
    cfg.validate()?;
    let mut rows = Vec::new();
    let eye = original.pose(s.p["rear"]).map(|p| p[E].distance(p[F]))?;
    for head in [false, true] {
        for flipped in [false, true] {
            let mut a = original.clone();
            a.hardware.body_at_f = head;
            let mut f = cfg.clone();
            f.flipped = flipped;
            a.hardware.shock_fit = Some(f.clone());
            let m = motion::Mechanism::new(&a, s.p["rear"])?;
            let all = clearance::evaluate(d, s, &m)?;
            let mut damper = Vec::new();
            let mut reservoir = None;
            let mut body = None;
            let mut others = 0;
            for g in &all {
                let name = g.check.to_lowercase();
                if name.contains("reservoir") {
                    reservoir.get_or_insert(g);
                } else if name.contains("shock") {
                    body.get_or_insert(g);
                } else {
                    if g.value < g.minimum {
                        others += 1
                    }
                    continue;
                }
                damper.push(g);
            }
            let worst = damper
                .first()
                .ok_or("No clearance result for this projection.")?;
            let h = hardware::report(&a, &m.base, d.g.hub_width);
            let mut row = json!({"bodyAtF":head,"flipped":flipped,"head":if head{"F"}else{"E"},
             "reservoir":reservoir,"body":body,"limiting":worst.check,"gap":worst.value,
             "holds":h["holds"],"eyes":h["eyes"],"otherReviews":others,
             "patch":{"linkage":{"hardware":{"bodyAtF":head,"shockFit":f}}}});
            if frames {
                row["frame"] = frame(&a, &m.at(worst.compression)?.p, d.g.hub_width)
            }
            rows.push(row);
        }
    }
    Ok(
        json!({"eye":eye,"stroke":original.stroke,"minimum":original.hardware.minimum,
        "fit":cfg.report(eye,original.stroke),"positions":rows,
        "scope":"Sampled geometry only. Reservoir box, flat-ended bodies, ring and crank bounds. Confirm actual sizes, rolling orientation, adjusters, hardware, flex, debris and access through full travel. All positions retain the same eye spacing, gaps, stroke and force law."}),
    )
}
