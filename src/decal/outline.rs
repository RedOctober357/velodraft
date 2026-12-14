//! Import conveniences for static outlines. Flatten values before saving so
//! that the drawing never depends on an installed font or an external file.
use super::{Attrs, SIMPLE, Shape};
use std::borrow::Cow;
use svgtypes::{Length, LengthUnit, NumberListParser, PathParser, PathSegment};

// A few editors still emit this public identifier for plain drawings.
// Strip only this inert declaration. The XML parser always has DTDs off.
pub(super) fn source(xml: &str) -> Result<Cow<'_, str>, String> {
    let Some(pos) = xml.find("<!DOCTYPE") else {
        return Ok(Cow::Borrowed(xml));
    };
    let n = xml[pos..].find('>').ok_or(SIMPLE)?;
    let head = xml[pos..=pos + n]
        .split_ascii_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if head
        != r#"<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">"#
    {
        return Err("Export a plain SVG without a DTD.".into());
    }
    Ok(Cow::Owned(format!(
        "{}{}",
        &xml[..pos],
        &xml[pos + n + 1..]
    )))
}

// Text nodes are rejected separately. Exporters often leave these properties
// on the group containing the paths converted from a wordmark.
pub(super) fn typography(key: &str) -> bool {
    key == "font"
        || key.starts_with("font-")
        || key.starts_with("-inkscape-")
        || matches!(
            key,
            "letter-spacing"
                | "line-height"
                | "word-spacing"
                | "text-align"
                | "text-decoration"
                | "text-rendering"
                | "text-anchor"
                | "direction"
                | "white-space"
                | "dominant-baseline"
                | "baseline-shift"
                | "writing-mode"
                | "unicode-bidi"
                | "text-orientation"
                | "text-transform"
                | "inline-size"
                | "shape-inside"
        )
}

// SVG without a viewBox uses CSS px as its initial user unit. Normalize
// lengths before the artboard is scaled to the builder's chosen width.
pub(super) fn pixels(v: &str) -> Option<f64> {
    let size = v.trim().parse::<Length>().ok()?;
    let scale = match size.unit {
        LengthUnit::None | LengthUnit::Px => 1.,
        LengthUnit::In => 96.,
        LengthUnit::Cm => 96. / 2.54,
        LengthUnit::Mm => 96. / 25.4,
        LengthUnit::Pt => 96. / 72.,
        LengthUnit::Pc => 16.,
        _ => return None,
    };
    let n = size.number * scale;
    n.is_finite().then_some(n)
}

// Pixel-only canvas sizes carry no reliable shop scale. Keep the source
// height only when its physical dimensions agree with the artwork ratio.
pub(super) fn file_height(svg: roxmltree::Node, view: [f64; 4]) -> Option<f64> {
    let mm = |attr| {
        let v = svg.attribute(attr)?.trim();
        match v.parse::<Length>().ok()?.unit {
            LengthUnit::In | LengthUnit::Cm | LengthUnit::Mm | LengthUnit::Pt | LengthUnit::Pc => {
                Some(pixels(v)? * 25.4 / 96.)
            }
            _ => None,
        }
    };
    let (w, h) = (mm("width")?, mm("height")?);
    if !(0.1..=200.).contains(&h) || w <= 0. || (w / h / (view[2] / view[3]) - 1.).abs() > 0.001 {
        return None;
    }
    Some(h)
}

pub(super) fn normalize(attrs: &mut Attrs) {
    for (k, v) in attrs {
        if matches!(
            k.as_str(),
            "x" | "y"
                | "x1"
                | "y1"
                | "x2"
                | "y2"
                | "cx"
                | "cy"
                | "r"
                | "rx"
                | "ry"
                | "fx"
                | "fy"
                | "fr"
                | "height"
                | "width"
                | "stroke-width"
                | "stroke-dashoffset"
        ) && v.ends_with(|c: char| c.is_ascii_alphabetic())
            && let Some(n) = pixels(v)
        {
            *v = n.to_string();
        }
        if matches!(k.as_str(), "fill" | "stroke" | "clip-path")
            && let Some(s) = v.strip_prefix("url(").and_then(|q| q.strip_suffix(')'))
        {
            let s = s.trim();
            let unquoted = s
                .strip_prefix('"')
                .and_then(|q| q.strip_suffix('"'))
                .or_else(|| s.strip_prefix('\'').and_then(|q| q.strip_suffix('\'')))
                .unwrap_or(s);
            if let Some(name) = unquoted.strip_prefix('#').filter(|q| super::token(q)) {
                *v = format!("url(#{name})");
            }
        }
    }
}

// An empty spacer can coexist with a useful outline. Reject malformed paths,
// and don't let move-only geometry count as the actual artwork.
pub(super) fn drawn(s: &Shape) -> Result<bool, String> {
    let get = |k: &str| s.attrs.get(k).map_or("", String::as_str);
    let size = |k: &str| pixels(get(k).trim_end_matches('%')).unwrap_or(0.);
    Ok(match s.tag.as_str() {
        "path" => {
            let mut line = false;
            for seg in PathParser::from(get("d")) {
                let item =
                    seg.map_err(|_| "Check the SVG paths. A segment is incomplete or malformed.")?;
                if !matches!(
                    item,
                    PathSegment::MoveTo { .. } | PathSegment::ClosePath { .. }
                ) {
                    line = true;
                }
            }
            line
        }
        "rect" => size("width") > 0. && size("height") > 0.,
        "circle" => size("r") > 0.,
        "ellipse" => size("rx") > 0. && size("ry") > 0.,
        "line" => get("x1") != get("x2") || get("y1") != get("y2"),
        "polygon" | "polyline" => {
            let mut count = 0;
            for n in NumberListParser::from(get("points")) {
                n.map_err(|_| "Check the points on the SVG outline.")?;
                count += 1;
            }
            if count % 2 != 0 {
                return Err("An SVG point needs two coordinates.".into());
            }
            count >= 4
        }
        _ => false,
    })
}
