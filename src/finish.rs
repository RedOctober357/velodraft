//! Optional finish layout. Stations are developed millimeters from the
//! selected datum, even if the tube later changes length or disappears.
use serde::Deserialize;
use serde_json::Value;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Mask {
    tube: String,
    kind: String,
    from: String,
    toward: Option<String>,
    at: f64,
    width: f64,
    color: String,
}

pub(crate) fn verify(style: &Value) -> Result<(), String> {
    let masks = style["paintMasks"]
        .as_array()
        .ok_or("Supply paintMasks as an array.")?;
    if masks.len() > 32 {
        return Err("Use at most 32 paint masks on one bike.".into());
    }
    for (i, v) in masks.iter().enumerate() {
        let label = format!("Paint mask {}", i + 1);
        let m: Mask = serde_json::from_value(v.clone())
            .map_err(|_| format!("{label} needs tube, kind, from, at, width and color."))?;
        if !matches!(
            m.tube.as_str(),
            "tt" | "dt" | "ht" | "st" | "ss" | "ssL" | "cs" | "csL" | "brace"
        ) && !crate::extra::IDS.contains(&m.tube.as_str())
        {
            return Err(format!("{label} needs a frame tube or a stay."));
        }
        if !matches!(m.kind.as_str(), "band" | "split" | "fade")
            || !matches!(m.from.as_str(), "A" | "B")
            || !matches!(m.toward.as_deref(), None | Some("A" | "B"))
            || !(0.0..=20000.0).contains(&m.at)
            || !(0.1..=600.).contains(&m.width)
        {
            return Err(format!(
                "{label} needs a band, split or fade, an A or B distance in mm and a width from 0.1 to 600 mm."
            ));
        }
        if m.color.len() != 7
            || !m.color.starts_with('#')
            || !m.color[1..].bytes().all(|b| b.is_ascii_hexdigit())
        {
            return Err(format!("{label} needs a color such as #445566."));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use crate::project::{new_bike, normalize, update};
    use serde_json::json;

    #[test]
    fn masks_follow_the_datum_without_touching_geometry() {
        let bike = new_bike(&json!({})).unwrap();
        let mut legacy = bike.clone();
        legacy["style"]
            .as_object_mut()
            .unwrap()
            .remove("paintMasks");
        assert_eq!(normalize(legacy).unwrap()["style"]["paintMasks"], json!([]));
        let masks = json!([
            {"tube":"dt","kind":"fade","from":"B","at":220,"width":75,"color":"#2aaaff"},
            {"tube":"csL","kind":"split","from":"A","at":150,"width":12,"color":"#442a9a"}
        ]);
        let changed = update(&bike, &json!({"style":{"paintMasks":masks}})).unwrap();
        assert_eq!(bike["design"], changed["design"]);
        let revised = update(&changed, &json!({"g":{"reach":410}})).unwrap();
        assert_eq!(revised["style"]["paintMasks"], masks);
        assert_eq!(normalize(revised).unwrap()["style"]["paintMasks"], masks);
        let clear = update(&changed, &json!({"style":{"paintMasks":[]}})).unwrap();
        assert_eq!(clear["style"]["paintMasks"], json!([]));
    }

    #[test]
    fn reject_invalid_paint_maps() {
        let bike = new_bike(&json!({})).unwrap();
        let good =
            json!({"tube":"st","kind":"band","from":"A","at":101,"width":20,"color":"#5511dd"});
        let mut bad = vec![json!(null), json!({}), json!(vec![good.clone(); 33])];
        for (key, value) in [
            ("tube", json!("wheel")),
            ("kind", json!("erase")),
            ("from", json!("end")),
            ("toward", json!("other")),
            ("at", json!(-1)),
            ("extra", json!(1)),
            ("color", json!("red")),
            ("width", json!(0)),
            ("width", json!(700)),
        ] {
            let mut row = good.clone();
            row[key] = value;
            bad.push(json!([row]));
        }
        for masks in bad {
            assert!(update(&bike, &json!({"style":{"paintMasks":masks}})).is_err());
        }
    }
}
