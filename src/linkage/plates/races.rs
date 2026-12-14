//! A projecting inner ring changes contact planes, never the outer-ring
//! seat. Each bearing is mirrored about the bike, including on offset lugs.
use super::*;

pub static PRODUCTS: LazyLock<Vec<Variant>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../../research/pivots/races.json"))
        .expect("extended-race catalog")
});
#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Variant {
    pub code: String,
    pub part: String,
    pub id: f64,
    pub od: f64,
    pub width: f64,
    pub span: f64,
    pub grams_each: f64,
    pub inner_confirmed: bool,
    pub source: String,
}
pub fn variant(code: &str) -> Option<&'static Variant> {
    PRODUCTS.iter().find(|b| b.code == code)
}
pub(super) fn product(code: &str) -> Option<(Size, f64)> {
    CATALOG.get(code).copied().or_else(|| {
        variant(code).map(|v| {
            (
                Size {
                    id: v.id,
                    od: v.od,
                    width: v.width,
                },
                v.grams_each,
            )
        })
    })
}

#[derive(Debug, Default, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Extension {
    /// Projection beyond each outer ring face, as installed on each side.
    pub inside: f64,
    pub outside: f64,
    /// Maximum measured OD of the projecting inner ring.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub diameter: Option<f64>,
}
impl Extension {
    pub fn span(self) -> f64 {
        self.inside + self.outside
    }
}

pub(super) fn validate(a: &Assembly, k: usize, b: &Bank) -> Result<()> {
    let id = KEYS[k];
    let (code, size, count) = selection(a, k);
    let v = code.and_then(variant);
    let Some(e) = b.extension else {
        return check(
            v.is_none(),
            &format!(
                "{id} needs an explicit inner race projection toward center and toward the outside. Check the actual part."
            ),
        );
    };
    check(
        v.is_some() || matches!(b.bearing, Some(Choice::Custom(_))),
        &format!("{id} needs a measured bearing or an extended-race preset for this projection."),
    )?;
    validate_number(e.inside, 0., 50., "inner race projection toward center")?;
    validate_number(e.outside, 0., 50., "inner race projection outward")?;
    check(
        e.span() > EPS && e.span() + size.width <= 100.,
        &format!(
            "{id} needs positive total projection and a span at most 100 mm. Clear the extension for flush rings."
        ),
    )?;
    if let Some(v) = v {
        check(
            (e.span() + size.width - v.span).abs() <= EPS,
            &format!(
                "{id} {} needs {:.2} mm total projection. Confirm the split on the part.",
                v.part,
                v.span - v.width
            ),
        )?;
    }
    if let Some(d) = e.diameter {
        validate_number(d, size.id, size.od, "projecting ring OD")?;
        check(
            d > size.id && d < size.od,
            "Projecting ring OD must be between the bearing bore and the outer ring OD.",
        )?;
    }
    check(
        count == 2,
        &format!("{id} with extended races requires one bearing on each side, two total."),
    )?;
    Ok(())
}

/// The drawing can report an unmeasured ring. Do not clear a shoulder
/// that must accommodate a projecting ring until its diameter is known.
pub(in crate::linkage) fn checks(j: &Joint, face: Face, through: f64) -> (Vec<String>, Vec<String>) {
    let mut holds = vec![];
    let mut notes = vec![];
    let Some(e) = j.extension else {
        return (holds, notes);
    };
    let id = j.id;
    if j.code
        .as_deref()
        .and_then(variant)
        .is_some_and(|v| !v.inner_confirmed)
    {
        holds.push(format!("{id} supplier lists two widths. Verify that the inner race projects. Enter the confirmed geometry as a measured part."));
    }
    let across = match face {
        Face::Inside => e.outside > EPS,
        Face::Outside => e.inside > EPS,
        Face::Through => false,
    };
    match e.diameter {
        None if across => holds.push(format!("{id} projecting ring enters the shoulder. Measure its OD against the {through:.2} mm relief.")),
        Some(d) if across && d+EPS>=through => holds.push(format!("{id} projecting ring OD {d:.2} mm does not clear the {through:.2} mm relief.")),
        None => notes.push(format!("{id} projecting ring OD unmeasured. Its radial outline is illustrative.")),
        _ => {}
    }
    notes.push(format!(
        "{id} mirror the inner rings. Verify projection, seal clearance and contact on both parts."
    ));
    (holds, notes)
}
