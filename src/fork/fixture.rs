use super::*;
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Jig {
    pub system: String,
    pub reference: String,
    pub length_zero: f64,
    pub offset_zero: f64,
    pub checked: bool,
}
impl Default for Jig {
    fn default() -> Self {
        Self {
            system: "cobra".into(),
            reference: "axial".into(),
            length_zero: 0.,
            offset_zero: 0.,
            checked: false,
        }
    }
}
impl Jig {
    pub fn read(raw: &Value) -> Result<Self, String> {
        let j: Self =
            serde_json::from_value(raw.clone()).map_err(|_| "Check the fork fixture settings.")?;
        if !matches!(j.system.as_str(), "cobra" | "generic")
            || !matches!(j.reference.as_str(), "axial" | "direct")
            || j.length_zero.abs() > 1000.
            || j.offset_zero.abs() > 1000.
        {
            return Err("Choose a valid fork fixture, reference and scale zeros.".into());
        }
        Ok(j)
    }
}
pub fn report(d: &Design, s: &Solved, settings: &Value) -> Result<Value, String> {
    let j = if settings.is_null() {
        Jig::default()
    } else {
        Jig::read(settings)?
    };
    let g = &d.g;
    let c = s.p["crown"];
    let axial = s.m["forkAxial"];
    let direct = s.m["forkAC"];
    let coord = |p: V| json!({"belowRace":(c-p).dot(up(g.head_angle)),"forward":(p-c).dot(forward(g.head_angle)),"drive":p.z});
    let chosen = if j.reference == "direct" {
        direct
    } else {
        axial
    };
    let readings = j.checked && d.fork_build.is_some();
    let mut result = json!({"custom":d.fork_build.is_some(),"jig":j,"axial":axial,"direct":direct,"offset":g.rake,
   "frontHub":g.front_hub,"frontAxle":g.front_axle,"crownRace":g.crown_race,"steerer":g.steerer,"trail":s.m["trail"],
   "lengthReading":readings.then_some(chosen+j.length_zero),"offsetReading":readings.then_some(g.rake+j.offset_zero),
   "axis":"Crown race origin. Below race positive toward axle along steering axis. Forward is perpendicular offset. Drive is positive Z. Zeros are indicated minus known in mm.",
   "note":"Check scale zeros, tip seats and actual stock independently. Tire gaps assume a round tire section. No strength, welding, brake load or ride approval."});
    let Some(f) = &d.fork_build else {
        result["start"] = json!({"forkBuild":{"kind":"unicrown"}});
        result["example"] = EXAMPLE.clone();
        return Ok(result);
    };
    let mut members = json!({});
    for (id, t) in &s.tubes {
        if !member(id) {
            continue;
        }
        let valid = t.pattern_ok && t.form_ok && t.blank > 0.;
        let bends = t
            .bends
            .iter()
            .map(|b| {
                json!({"start":coord(b.start),"end":coord(b.end),"corner":coord(b.corner),
       "run":b.run,"radius":b.radius,"angle":b.turn,"arc":b.arc})
            })
            .collect::<Vec<_>>();
        let face = |dir: V| {
            let blue = stripe(id, dir, g.head_angle)?;
            Some(json!({"single":blue,"double":dir.cross(blue)}))
        };
        members[id] = json!({"a":coord(t.a),"b":coord(t.b),"aMarksXYZ":face(t.start_dir()),"bMarksXYZ":face(t.end_dir()),
        "aReceiver":t.target_a,"bReceiver":t.target_b,"bends":bends,
        "chord":t.chord,"developed":t.length,"tipToTip":valid.then_some(t.blank),
        "betweenRoots":valid.then_some(t.length-t.stock_plan.deep_a-t.stock_plan.deep_b),
        "formOk":t.form_ok,"stockOk":t.stock_plan.stock_ok,"patternOk":t.pattern_ok});
    }
    result["members"] = members;
    result["build"] = json!(f);
    result["tip"] = coord(s.p["front"]);
    result["shoulder"] = coord(s.p["fbShoulder"]);
    result["measurements"] = json!(s
        .m
        .iter()
        .filter(|(k, _)| k.starts_with("fork")
            || k.starts_with("steerer")
            || k.as_str() == "crownGap")
        .collect::<std::collections::BTreeMap<_, _>>());
    result["issues"] = json!(s
        .issues
        .iter()
        .filter(|v| v.area == "fork" || member(&v.area))
        .collect::<Vec<_>>());
    Ok(result)
}
