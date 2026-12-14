//! Turn local SVG artwork into a small, static drawing. Never put the input
//! XML, event handlers, resources, CSS or arbitrary element names into a page.
//! The project reader applies the same rules to a saved drawing.
mod outline;
use roxmltree::Node;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

const BYTES: usize = 512 * 1024;
const NODES: usize = 2048;
const MAX_DEPTH: usize = 20;
const SVG: &str = "http://www.w3.org/2000/svg";
const SIMPLE: &str =
    "Export a plain SVG with text converted to paths. Expand linked shapes and effects first.";
type Attrs = BTreeMap<String, String>;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Art {
    name: String,
    view: [f64; 4],
    #[serde(
        rename = "fileHeight",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    file_height: Option<f64>,
    root: Shape,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Shape {
    tag: String,
    attrs: Attrs,
    children: Vec<Shape>,
}

fn token(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 100
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))
}
fn group(tag: &str) -> bool {
    matches!(
        tag,
        "g" | "defs" | "linearGradient" | "radialGradient" | "clipPath"
    )
}
fn graphic(tag: &str) -> bool {
    matches!(
        tag,
        "path" | "line" | "polygon" | "polyline" | "circle" | "ellipse" | "rect"
    )
}
fn local(v: &str) -> Option<&str> {
    v.strip_prefix("url(#")?
        .strip_suffix(')')
        .filter(|s| token(s))
}
fn color(v: &str) -> bool {
    if let Some(hex) = v.strip_prefix('#') {
        return matches!(hex.len(), 3 | 4 | 6 | 8) && hex.bytes().all(|c| c.is_ascii_hexdigit());
    }
    if v.len() < 40 && v.bytes().all(|c| c.is_ascii_alphabetic()) {
        return !v.is_empty();
    }
    ["rgb(", "rgba(", "hsl(", "hsla("].iter().any(|p| {
        v.strip_prefix(p)
            .and_then(|s| s.strip_suffix(')'))
            .is_some_and(|args| {
                args.len() < 100
                    && args
                        .bytes()
                        .all(|ch| ch.is_ascii_digit() || b"+-.%, /".contains(&ch))
            })
    })
}
fn allowed(k: &str, v: &str) -> bool {
    let number_list = |s: &str| {
        s.bytes()
            .all(|c| c.is_ascii_digit() || b"+-.,eE% \t\n\r".contains(&c))
    };
    match k {
        "d" => {
            v.trim_start().starts_with(['M', 'm'])
                && v.bytes().all(|c| {
                    c.is_ascii_digit() || b"MmLlHhVvCcSsQqTtAaZzEe+-., \t\n\r".contains(&c)
                })
        }
        "points" => number_list(v),
        "id" => token(v),
        "clip-path" => local(v).is_some() || v == "none",
        "fill" | "stroke" => color(v) || local(v).is_some(),
        "stop-color" | "color" => color(v),
        "stroke-width" | "stroke-dashoffset" | "stroke-miterlimit" | "fill-opacity"
        | "stroke-opacity" | "stop-opacity" | "opacity" | "x" | "x1" | "x2" | "y" | "y1" | "y2"
        | "cx" | "cy" | "fx" | "fy" | "r" | "rx" | "ry" | "fr" | "width" | "height" | "offset" => v
            .trim_end_matches("px")
            .trim_end_matches('%')
            .parse::<f64>()
            .is_ok_and(|x| x.abs() <= 1e8),
        "stroke-dasharray" => v == "none" || number_list(v),
        "stroke-linecap" => matches!(v, "butt" | "round" | "square"),
        "stroke-linejoin" => matches!(v, "miter" | "round" | "bevel"),
        "fill-rule" | "clip-rule" => matches!(v, "evenodd" | "nonzero"),
        "gradientUnits" | "clipPathUnits" => matches!(v, "userSpaceOnUse" | "objectBoundingBox"),
        "spreadMethod" => matches!(v, "pad" | "reflect" | "repeat"),
        "transform" | "gradientTransform" => {
            if v.len() > 2048 {
                return false;
            }
            let mut s = v;
            while !s.is_empty() {
                let Some((f, body)) = s.split_once('(') else {
                    return false;
                };
                let Some((args, end)) = body.split_once(')') else {
                    return false;
                };
                if !matches!(
                    f.trim(),
                    "translate" | "rotate" | "scale" | "matrix" | "skewX" | "skewY"
                ) || !number_list(args)
                {
                    return false;
                }
                s = end.trim_start_matches(|c: char| c.is_whitespace() || c == ',')
            }
            true
        }
        _ => false,
    }
}

#[derive(Default)]
struct Limits {
    count: usize,
    bytes: usize,
    visible: bool,
    defs: BTreeMap<String, bool>,
    refs: BTreeSet<(String, bool)>,
}
impl Limits {
    fn visit(
        &mut self,
        s: &Shape,
        depth: usize,
        hidden: bool,
        clipping: bool,
    ) -> Result<(), String> {
        self.count += 1;
        if depth > MAX_DEPTH || self.count > NODES || s.attrs.len() > 48 {
            return Err("Simplify the SVG groups and paths first.".into());
        }
        let tag = s.tag.as_str();
        if !group(tag) && !graphic(tag) && tag != "stop" || !group(tag) && !s.children.is_empty() {
            return Err(SIMPLE.into());
        }
        let hidden = hidden
            || matches!(
                tag,
                "defs" | "clipPath" | "linearGradient" | "radialGradient"
            );
        let clipping = clipping || tag == "clipPath";
        if graphic(tag) {
            self.visible |= outline::drawn(s)? && !hidden;
        }
        for (k, v) in &s.attrs {
            self.bytes += k.len() + v.len();
            if self.bytes > BYTES {
                return Err("Simplify the SVG to 512 KB or less.".into());
            }
            if !allowed(k, v) {
                return Err(format!("Check SVG property {k}. {SIMPLE}"));
            }
            if k == "id" {
                if !matches!(tag, "linearGradient" | "radialGradient" | "clipPath")
                    || self.defs.insert(v.to_owned(), tag == "clipPath").is_some()
                {
                    return Err("Check for duplicate SVG references.".into());
                }
            }
            if let Some(id) = local(v) {
                if clipping || matches!(tag, "linearGradient" | "radialGradient" | "stop") {
                    return Err("Expand nested SVG references first.".into());
                }
                self.refs.insert((id.to_owned(), k == "clip-path"));
            }
        }
        for c in &s.children {
            self.visit(c, depth + 1, hidden, clipping)?
        }
        Ok(())
    }
}
fn check(art: &Art) -> Result<(), String> {
    if art.name.len() > 240
        || art.name.contains(['/', '\\'])
        || art.name.chars().any(char::is_control)
    {
        return Err("Use a short SVG file name.".into());
    }
    if art.file_height.is_some_and(|h| !(0.1..=200.).contains(&h)) {
        return Err("Check the SVG file height.".into());
    }
    if art.root.tag != "g"
        || !art.view.iter().all(|v| v.is_finite() && v.abs() <= 1e8)
        || art.view[2] < 1e-5
        || art.view[3] < 1e-5
        || !(0.001..=1000.).contains(&(art.view[2] / art.view[3]))
    {
        return Err("Give the SVG a valid viewBox with a positive width and height.".into());
    }
    let mut limit = Limits::default();
    limit.visit(&art.root, 0, false, false)?;
    if !limit.visible {
        return Err("No visible path or shape was found in this SVG.".into());
    }
    if limit.refs.iter().any(|(k, v)| limit.defs.get(k) != Some(v)) {
        return Err("A gradient or clip is missing from this SVG.".into());
    }
    Ok(())
}

fn declarations(css: &str) -> Result<Attrs, String> {
    let mut attrs = Attrs::new();
    for pair in css.split(';').map(str::trim).filter(|s| !s.is_empty()) {
        let (k, v) = pair.split_once(':').ok_or(SIMPLE)?;
        let k = k.trim();
        if matches!(
            k,
            "stroke-dashoffset"
                | "vector-effect"
                | "enable-background"
                | "paint-order"
                | "isolation"
                | "shape-rendering"
                | "fill-rule"
                | "clip-rule"
                | "stop-color"
                | "stop-opacity"
                | "color"
                | "display"
                | "opacity"
                | "fill"
                | "stroke"
                | "stroke-opacity"
                | "fill-opacity"
                | "stroke-linecap"
                | "stroke-linejoin"
                | "stroke-miterlimit"
                | "stroke-width"
                | "stroke-dasharray"
                | "clip-path"
        ) {
            if !matches!(
                k,
                "enable-background"
                    | "vector-effect"
                    | "paint-order"
                    | "isolation"
                    | "shape-rendering"
            ) {
                attrs.insert(k.to_string(), v.trim().to_string());
            }
        } else if !outline::typography(k) {
            return Err(format!("Expand the SVG style {k} first."));
        }
    }
    Ok(attrs)
}
type ClassRules = Vec<(String, Attrs)>;
fn classes(doc: &roxmltree::Document) -> Result<ClassRules, String> {
    let mut rules = vec![];
    for node in doc.descendants().filter(|n| n.has_tag_name("style")) {
        let mut s = node.text().unwrap_or("").trim();
        while !s.is_empty() {
            if s.starts_with("/*") {
                s = s.split_once("*/").ok_or(SIMPLE)?.1.trim();
                continue;
            }
            let (selectors, body) = s.split_once('{').ok_or(SIMPLE)?;
            let (style, after) = body.split_once('}').ok_or(SIMPLE)?;
            let attrs = declarations(style)?;
            for part in selectors.split(',') {
                let id =
                    part.trim().strip_prefix('.').filter(|k| token(k)).ok_or(
                        "Use simple class styles or inline the fill and stroke in your SVG.",
                    )?;
                if rules.len() >= 256 || style.len() > 2048 {
                    return Err("Simplify the SVG styles first.".into());
                }
                rules.push((id.to_owned(), attrs.clone()))
            }
            s = after.trim();
        }
    }
    Ok(rules)
}

struct Input<'a, 'xml> {
    rules: ClassRules,
    gradients: BTreeMap<&'a str, Node<'a, 'xml>>,
}
struct Budget {
    bytes: usize,
    nodes: usize,
}

fn shape<'a, 'xml>(
    n: Node<'a, 'xml>,
    level: usize,
    resources: &Input<'a, 'xml>,
    left: &mut Budget,
) -> Result<Option<Shape>, String> {
    if level > MAX_DEPTH {
        return Err("Reduce nested SVG groups.".into());
    }
    let q = n.tag_name();
    if q.namespace().is_some_and(|uri| uri != SVG) {
        if q.name() == "namedview" {
            return Ok(None);
        }
        return Err(SIMPLE.into());
    }
    let tag = match q.name() {
        "metadata" | "desc" | "title" | "style" => return Ok(None),
        "svg" if level == 0 => "g",
        "text" | "tspan" => {
            return Err("Convert lettering to paths or outlines before importing the SVG.".into());
        }
        v if group(v) || graphic(v) || v == "stop" => v,
        _ => return Err(SIMPLE.into()),
    };
    let mut attrs = Attrs::new();
    let mut template = None;
    for attr in n.attributes() {
        let k = attr.name();
        // A local gradient can refer to a set of stops elsewhere in the
        // same SVG. Copy only static stops and geometry, never the link.
        if k == "href"
            && matches!(tag, "linearGradient" | "radialGradient")
            && matches!(
                attr.namespace(),
                None | Some("http://www.w3.org/1999/xlink")
            )
            && template.is_none()
            && let Some(id) = attr.value().strip_prefix('#').filter(|v| token(v))
            && let Some(&base) = resources.gradients.get(id)
            && !base.attributes().any(|a| a.name() == "href")
        {
            template = Some(base);
            continue;
        }
        if k == "href" || k.to_ascii_lowercase().starts_with("on") {
            return Err("Use a static SVG without links or event handlers.".into());
        }
        if attr.namespace().is_some() {
            continue;
        }
        if level == 0
            && matches!(
                k,
                "viewBox"
                    | "x"
                    | "y"
                    | "width"
                    | "height"
                    | "version"
                    | "preserveAspectRatio"
                    | "baseProfile"
            )
        {
            continue;
        }
        if matches!(
            k,
            "class"
                | "style"
                | "role"
                | "tabindex"
                | "focusable"
                | "enable-background"
                | "shape-rendering"
                | "vector-effect"
                | "paint-order"
                | "isolation"
        ) || k.starts_with("aria-")
            || k.starts_with("data-")
            || outline::typography(k)
        {
            continue;
        }
        if k == "id" && !matches!(tag, "clipPath" | "linearGradient" | "radialGradient") {
            continue;
        }
        attrs.insert(k.to_string(), attr.value().trim().to_string());
    }
    if let Some(value) = n.attribute("class") {
        let groups: BTreeSet<_> = value.split_ascii_whitespace().collect();
        for (k, style) in &resources.rules {
            if groups.contains(k.as_str()) {
                attrs.extend(style.clone())
            }
        }
    }
    if let Some(style) = n.attribute("style") {
        attrs.extend(declarations(style)?)
    }
    if attrs.remove("display").as_deref() == Some("none") {
        return Ok(None);
    }
    if let Some(base) = template {
        for k in [
            "gradientUnits",
            "gradientTransform",
            "spreadMethod",
            "x1",
            "y1",
            "x2",
            "y2",
            "cx",
            "cy",
            "r",
            "fx",
            "fy",
            "fr",
        ] {
            if let Some(value) = base.attribute(k) {
                attrs
                    .entry(k.to_owned())
                    .or_insert_with(|| value.trim().to_owned());
            }
        }
    }
    outline::normalize(&mut attrs);
    left.nodes = left
        .nodes
        .checked_sub(1)
        .ok_or("Simplify the SVG groups and paths first.")?;
    for (k, v) in &attrs {
        left.bytes = left
            .bytes
            .checked_sub(k.len() + v.len())
            .ok_or("Reduce the SVG to 512 KB or less.")?;
    }
    let mut children = vec![];
    for child in n.children().filter(|n| n.is_element()) {
        if let Some(item) = shape(child, level + 1, resources, left)? {
            children.push(item);
        }
    }
    if let Some(base) = template
        && !children.iter().any(|q| q.tag == "stop")
    {
        for stop in base.children().filter(|s| s.has_tag_name("stop")) {
            if stop.children().any(|c| c.is_element()) {
                return Err(SIMPLE.into());
            }
            if let Some(child) = shape(stop, level + 1, resources, left)? {
                children.push(child)
            }
        }
        if children.is_empty() {
            return Err("Include color stops in the referenced gradient.".into());
        }
    }
    Ok(Some(Shape {
        tag: tag.to_string(),
        attrs,
        children,
    }))
}

pub fn import(args: &Value) -> Result<Value, String> {
    let xml = args["text"].as_str().ok_or("Choose a plain SVG.")?;
    if xml.len() > BYTES {
        return Err("Choose an SVG no larger than 512 KB.".into());
    }
    if xml.contains("<!ENTITY") || xml.contains("<?xml-stylesheet") {
        return Err(SIMPLE.into());
    }
    let xml = outline::source(xml)?;
    let doc = roxmltree::Document::parse_with_options(
        &xml,
        roxmltree::ParsingOptions {
            allow_dtd: false,
            nodes_limit: 8192,
            ..Default::default()
        },
    )
    .map_err(|_| "Check the SVG file. Export plain UTF-8 SVG without a DTD.")?;
    let svg = doc.root_element();
    if !svg.has_tag_name("svg") {
        return Err("Choose a file with an SVG drawing.".into());
    }
    let view = if let Some(raw) = svg.attribute("viewBox") {
        let nums = raw
            .split(|c: char| c.is_ascii_whitespace() || c == ',')
            .filter(|v| !v.is_empty())
            .map(|v| v.parse::<f64>().map_err(|_| "Check the SVG viewBox."))
            .collect::<Result<Vec<_>, _>>()?;
        nums.try_into()
            .map_err(|_| "Use four viewBox coordinates.")?
    } else {
        let size = |k| {
            svg.attribute(k)
                .and_then(outline::pixels)
                .ok_or("Include a viewBox or explicit SVG dimensions in px, mm, cm, in, pt or pc.")
        };
        [0., 0., size("width")?, size("height")?]
    };
    let resources = Input {
        rules: classes(&doc)?,
        gradients: doc
            .descendants()
            .filter(|q| q.has_tag_name("linearGradient") || q.has_tag_name("radialGradient"))
            .filter_map(|q| q.attribute("id").map(|id| (id, q)))
            .collect(),
    };
    let mut left = Budget {
        bytes: BYTES,
        nodes: NODES,
    };
    let root = shape(svg, 0, &resources, &mut left)?.ok_or(SIMPLE)?;
    let art = Art {
        name: args["name"].as_str().unwrap_or("Decal.svg").to_string(),
        view,
        file_height: outline::file_height(svg, view),
        root,
    };
    check(&art)?;
    Ok(json!(art))
}
// Photos are decoded, scaled and re-encoded as PNG in the editor before
// they enter a project. The renderer never follows an arbitrary image URI.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Picture<'a> {
    name: &'a str,
    view: [u32; 4],
    png: &'a str,
}
fn verify_picture(art: &Value) -> Result<(), String> {
    use base64::{Engine as _, engine::general_purpose::STANDARD};
    const MSG: &str = "Check the embedded badge image. Import a PNG, JPEG or WebP again.";
    let pic = Picture::deserialize(art).map_err(|_| MSG)?;
    let [x, y, w, h] = pic.view;
    if x != 0
        || y != 0
        || !(1..=1200).contains(&w)
        || !(1..=1200).contains(&h)
        || pic.name.len() > 240
        || pic.name.contains(['/', '\\'])
        || pic.name.chars().any(char::is_control)
        || pic.png.len() > 1024 * 1024
    {
        return Err(MSG.into());
    }
    let bytes = STANDARD.decode(pic.png).map_err(|_| MSG)?;
    if bytes.len() < 45
        || !bytes.starts_with(b"\x89PNG\r\n\x1A\n\0\0\0\rIHDR")
        || bytes[16..20] != w.to_be_bytes()
        || bytes[20..24] != h.to_be_bytes()
        || !bytes.ends_with(b"IEND\xaeB\x60\x82")
    {
        return Err(MSG.into());
    }
    Ok(())
}

fn verify_badge(style: &Value) -> Result<(), String> {
    if !matches!(
        style["badgeFace"].as_str(),
        Some("front" | "drive" | "left")
    ) || !matches!(
        style["badgeMode"].as_str(),
        Some("off" | "original" | "ink")
    ) || !style["badgeHeight"]
        .as_f64()
        .is_some_and(|n| (0.1..=200.).contains(&n))
        || !style["badgeAt"]
            .as_f64()
            .is_some_and(|n| (0.0..=100.).contains(&n))
        || !style["badgeAngle"]
            .as_f64()
            .is_some_and(|n| (-180.0..=180.).contains(&n))
    {
        return Err("Check head badge size, face, angle and position.".into());
    }
    let art = &style["badgeArt"];
    if art.is_null() {
        if style["badgeMode"] != "off" {
            return Err("The head badge is missing.".into());
        }
        return Ok(());
    }
    if art.get("png").is_some() {
        if style["badgeMode"] == "ink" {
            return Err("Use an outlined SVG to recolor the badge.".into());
        }
        return verify_picture(art);
    }
    let item: Art =
        serde_json::from_value(art.clone()).map_err(|_| "Check the stored head badge.")?;
    check(&item)
}
pub fn verify(style: &Value) -> Result<(), String> {
    verify_badge(style)?;
    if !matches!(
        style["decalMode"].as_str(),
        Some("text" | "original" | "ink")
    ) {
        return Err("Choose text, original SVG colors or the lettering color.".into());
    }
    if !style["decalHeight"]
        .as_f64()
        .is_some_and(|v| (0.1..=200.).contains(&v))
    {
        return Err("Check the decal height.".into());
    }
    if style["decalArt"].is_null() {
        if style["decalMode"] != "text" {
            return Err("The down tube decal is missing.".into());
        }
        return Ok(());
    }
    let art: Art = serde_json::from_value(style["decalArt"].clone())
        .map_err(|_| "Check the stored down tube decal.")?;
    check(&art)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::{self, new_bike};
    fn read(xml: &str) -> Result<Value, String> {
        import(&json!({"name":"shop.svg","text":xml}))
    }
    #[test]
    fn static_shapes_survive_save_and_geometry_changes() {
        let art=read(r##"<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="-3, 12 132 20"><title>shop</title>
        <style>.a,.b {fill:#d96226; stroke: none}</style>
        <defs><linearGradient id="cool"><stop offset="0%" stop-color="red"/><stop offset="1" style="stop-color:#fff;"/></linearGradient></defs>
        <g transform="translate(1) rotate(-5)"><path d="M0 0H10v10l-10-5Z" class="b"/><circle cx="45" cy="5" r="3" fill="url(#cool)"/></g></svg>"##).unwrap();
        assert_eq!(
            art["root"]["children"][1]["children"][0]["attrs"]["fill"],
            "#d96226"
        );
        let doc =
            new_bike(&json!({"patch":{"style":{"decalArt":art,"decalMode":"original"}}})).unwrap();
        let saved = project::parse_doc(&doc.to_string(), "bike").unwrap();
        let changed = project::update(
            &saved,
            &json!({"style":{"decalMode":"ink"},"g":{"reach":448}}),
        )
        .unwrap();
        assert_eq!(changed["style"]["decalArt"], art);
        assert_eq!(changed["version"], doc["version"]);
        let mut invalid = changed;
        invalid["style"]["decalArt"]["root"]["children"][0]["attrs"]["onload"] = json!("bad");
        assert!(project::normalize(invalid).is_err());
    }
    #[test]
    fn outlined_text_and_absolute_units_from_vector_editors() {
        let art = read(r##"<?xml version="1.0"?>
          <!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN"
          "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
          <svg xmlns="http://www.w3.org/2000/svg" width="254mm" height="1in">
            <style>.word { font: normal 16px Example; letter-spacing: 2px; fill:#ffe74e; }</style>
            <g font-size="18" style="font-family:Example; -inkscape-font-specification:Example; line-height:1.1">
             <path class="word" d="M10-20A5.5.3-4 110-.1L22.5 12z"/>
             <rect width="2.54cm" height="6pc" rx="2pt"/>
            </g>
          </svg>"##).unwrap();
        let view = &art["view"];
        assert!((view[2].as_f64().unwrap() - 960.).abs() < 1e-8);
        assert_eq!(view[3], 96.);
        let pieces = &art["root"]["children"][0]["children"];
        assert_eq!(pieces[0]["attrs"]["fill"], "#ffe74e");
        assert_eq!(pieces[1]["attrs"]["height"], "96");
        assert!(
            (pieces[1]["attrs"]["width"]
                .as_str()
                .unwrap()
                .parse::<f64>()
                .unwrap()
                - 96.)
                .abs()
                < 1e-8
        );
        assert!(!art.to_string().contains("font"));
        assert!(!art.to_string().contains("Example"));
    }

    #[test]
    fn drawing_scale_is_preserved_only_when_physical_and_consistent() {
        let xml = r#"<svg width="240mm" height="2cm" viewBox="0 0 120 10"><rect width="120" height="10"/></svg>"#;
        let doc = new_bike(&json!({"patch":{"style":{"decalSvg":xml}}})).unwrap();
        assert!((doc["style"]["decalHeight"].as_f64().unwrap() - 20.).abs() < 1e-8);
        let resized =
            project::update(&doc, &json!({"style":{"decalSvg":xml,"decalHeight":17}})).unwrap();
        assert_eq!(resized["style"]["decalHeight"], 17);
        assert!((resized["style"]["decalArt"]["fileHeight"].as_f64().unwrap() - 20.).abs() < 1e-8);
        for temp in [
            xml.replace("240mm", "24mm"),
            xml.replace("2cm", "20px"),
            xml.replace("240mm", "4800mm").replace("2cm", "40cm"),
        ] {
            assert!(read(&temp).unwrap().get("fileHeight").is_none());
        }
    }

    #[test]
    fn gradient_stops_are_copied_once_without_retaining_a_link() {
        let art = read(
            r##"<svg viewBox="0 0 120 16" xmlns:xlink="http://www.w3.org/1999/xlink">
            <defs>
              <linearGradient id="shade" xlink:href="#warm" x2="90%"/>
              <linearGradient id="warm" x2="95%" y1="10%">
                <stop offset="0%" stop-color="#ff0000"/>
                <stop offset="100%" stop-color="#eeeeee"/>
              </linearGradient>
            </defs>
            <rect width="120" height="16" style="fill:url('#shade')"/>
          </svg>"##,
        )
        .unwrap();
        let g = &art["root"]["children"][0]["children"][0];
        assert_eq!(g["children"][1]["attrs"]["stop-color"], "#eeeeee");
        assert_eq!(g["attrs"]["y1"], "10%");
        assert_eq!(g["attrs"]["x2"], "90%");
        assert_eq!(art["root"]["children"][1]["attrs"]["fill"], "url(#shade)");
        assert!(!art.to_string().contains("href"));
    }

    #[test]
    fn reject_incomplete_path_data_and_blank_artboards() {
        for raw in [
            r#"<path d="M00"/>"#,
            r#"<path d="M0 0z"/>"#,
            r#"<path d="M2 5 L1 2 C6 7"/>"#,
            r#"<polygon points="1,2 3,4 5"/>"#,
            r#"<circle r="0"/>"#,
            r#"<rect width="0" height="4"/>"#,
            r#"<linearGradient id="a" href="remote"/><circle r="1"/>"#,
            r##"<linearGradient id="a" href="#a"/><circle r="1"/>"##,
            r##"<linearGradient id="a" href="#b"/><linearGradient id="b" href="#a"/><circle r="1"/>"##,
        ] {
            assert!(
                read(&format!(r#"<svg viewBox="0 0 120 10">{raw}</svg>"#)).is_err(),
                "{raw}"
            );
        }
        assert!(read("<svg width='100%' height='4cm'><circle r='3'/></svg>").is_err());
        assert!(read("<svg width='200' height='10'><path d='M0 0Z'/><polygon points='0,0 30,1 28,8'/></svg>").is_ok());
    }

    #[test]
    fn badge_and_decal_are_independent_and_use_the_same_validation() {
        let svg =
            r#"<svg width="28mm" height="4cm" viewBox="0 0 7 10"><path d="M0 0H7V5L3 10Z"/></svg>"#;
        let doc=new_bike(&json!({"patch":{"style":{"decalSvg":svg,"badgeSvg":svg,"badgeFace":"left","badgeAt":32,"badgeAngle":9}}})).unwrap();
        let restored = project::parse_doc(&doc.to_string(), "test").unwrap();
        assert_eq!(restored["style"], doc["style"]);
        assert!((restored["style"]["badgeHeight"].as_f64().unwrap() - 40.).abs() < 1e-7);
        let off = project::update(&restored, &json!({"style":{"badgeSvg":null}})).unwrap();
        assert_eq!(off["style"]["badgeMode"], "off");
        assert!(off["style"]["badgeArt"].is_null());
        assert_eq!(off["style"]["decalArt"], doc["style"]["decalArt"]);
        for bad in [
            json!({"badgeSvg": "<svg width='20' height='20'><script/></svg>"}),
            json!({"badgeArt":{"view":[0,0,20,20],"name":"photo","png":"bad"}}),
            json!({"badgeAt":101}),
            json!({"badgeMode":"text"}),
            json!({"badgeFace":"outside"}),
            json!({"badgeAngle":-222}),
        ] {
            assert!(project::update(&doc, &json!({"style":bad})).is_err());
        }
        let mut tampered = restored;
        tampered["style"]["badgeArt"]["root"]["attrs"]["onclick"] = json!("bad");
        assert!(project::normalize(tampered).is_err());
    }
    #[test]
    fn reject_dynamic_files_and_unbounded_artwork() {
        for raw in [
            r#"<script/>"#,
            r#"<path d="M0 1Z" onload="go()"/>"#,
            r##"<use href="#mark"/>"##,
            r#"<image href="file:///example"/>"#,
            r#"<foreignObject/>"#,
            r#"<animate/>"#,
            r#"<rect fill="url(external)"/>"#,
            r#"<text>type</text>"#,
            r#"<rect style="fill:url(#absent)"/>"#,
            r#"<path d="invalid"/>"#,
            r#"<style>@import 'other';</style><circle r="1"/>"#,
            r#"<style>.a{background:red}</style><rect/>"#,
            r#"<rect fill="url(&#x68;ttp://example.com)"/>"#,
        ] {
            assert!(
                read(&format!("<svg viewBox='0 0 100 10'>{raw}</svg>")).is_err(),
                "{raw}"
            )
        }
        assert!(
            read("<!DOCTYPE svg [<!ENTITY x 'text'>]><svg viewBox='0 0 10 10'><rect/></svg>")
                .is_err()
        );
        assert!(read(&" ".repeat(BYTES + 1)).is_err());
        assert!(
            read(&format!(
                "<svg width='32' height='4'>{}<circle r='2'/>{}</svg>",
                "<g>".repeat(26),
                "</g>".repeat(26)
            ))
            .is_err()
        );
        assert!(read("<svg width='32px' height='4'><rect width='4' height='3'/></svg>").is_ok())
    }
}
