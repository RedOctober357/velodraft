//! Turn local SVG artwork into a small, static drawing. Never put the input
//! XML, event handlers, resources, CSS or arbitrary element names into a page.
//! The project reader applies the same rules to a saved drawing.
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
        if graphic(tag) && !hidden {
            if tag == "path" && !s.attrs.contains_key("d") {
                return Err("An SVG path is empty.".into());
            }
            self.visible = true;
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
        } else if !k.starts_with("-inkscape-") {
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

fn shape(
    n: Node,
    level: usize,
    rules: &ClassRules,
    left: &mut usize,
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
    for attr in n.attributes() {
        let k = attr.name();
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
        for (k, style) in rules {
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
    for (k, v) in &attrs {
        *left = left
            .checked_sub(k.len() + v.len())
            .ok_or("Reduce the SVG to 512 KB or less.")?;
    }
    let mut children = vec![];
    for child in n.children().filter(|n| n.is_element()) {
        if let Some(item) = shape(child, level + 1, rules, left)? {
            children.push(item);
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
    let doc = roxmltree::Document::parse_with_options(
        xml,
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
                .and_then(|v| v.trim().trim_end_matches("px").parse::<f64>().ok())
                .ok_or("Include a viewBox or explicit pixel dimensions in the SVG.")
        };
        [0., 0., size("width")?, size("height")?]
    };
    let mut left = BYTES;
    let root = shape(svg, 0, &classes(&doc)?, &mut left)?.ok_or(SIMPLE)?;
    let art = Art {
        name: args["name"].as_str().unwrap_or("Decal.svg").to_string(),
        view,
        root,
    };
    check(&art)?;
    Ok(json!(art))
}
pub fn verify(style: &Value) -> Result<(), String> {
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
