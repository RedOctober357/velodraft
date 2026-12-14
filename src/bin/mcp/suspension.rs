use serde_json::{Value, json};
use velodraft::{linkage, model::Design, project};

pub fn schemas(mut add: impl FnMut(&str, &str, Value, &[&str], bool)) {
    let point =
        json!({"type":"string","enum":["A","B","C","D","E","F","R","G","H","J","I","M","N"]});
    let pair = json!({"type":"array","minItems":2,"maxItems":2,"items":{"type":"number"}});
    let normcalc = json!({"type":"boolean","description":"Extra anti-squat and anti-rise using the NormCalc fixed-frame convention. Tire radii must match, fork extended, direct chain, carrier brake. Uses height above rear contact and a 2.024 mm/tooth radius. Saved forces stay unchanged."});
    let probe = json!({"type":"object","additionalProperties":false,"required":["at"],"properties":{
    "axis":{"enum":["shock","travel","shockPercent","travelPercent"]},"at":{"type":"number","minimum":0},"fork":{"type":"number","minimum":0}}});
    add(
        "suspension_report",
        "Read an existing rear suspension study. Sample positions by shock compression. Match exact readings by shock or vertical travel, in mm or percent. Rear-center change, chain take-up and kickback differ. Air gaps use schematic hardware envelopes. A null value is unavailable. Never authorize a cut from this study.",
        json!({"samples":{"type":"integer","minimum":2,"maximum":101},"readings":{"type":"array","maxItems":64,"items":probe},
      "gears":{"type":"boolean"},"clearance":{"type":"boolean"},"normcalc":normcalc}),
        &[],
        true,
    );
    let ticks = json!({"type":"array","minItems":2,"maxItems":2,"items":pair,"description":"Two [pixel, tick value] pairs on a linear axis, at least 24 px apart. Use the printed numbers."});
    add(
        "check_graph",
        "Compare one curve with the current suspension. Read a permitted chart and pass numbers only. Use image X right and Y down from the same upper left. Match settings first. Shock and vertical wheel travel use mm or percent. For Y, lr is vertical leverage, pathLr is along the path, growth is chain take-up, center is BB-to-axle change, squat and rise are percentages, kick is degrees. Sampled sensitivity is approximate. Never infer numerical agreement from a screenshot alone.",
        json!({"axis":{"enum":["shock","travel","shockPercent","travelPercent"]},
        "channel":{"enum":["shock","travel","dx","lr","squat","rise","growth","kick","x","y","cx","cy","path","center","pathLr"]},
        "xTicks":ticks,"yTicks":ticks,"normcalc":normcalc,"pixels":{"type":"number","minimum":0.5,"maximum":5,"default":1},
        "points":{"type":"array","minItems":1,"maxItems":128,"description":"One [x,y] pixel pair per reading","items":pair}}),
        &["axis", "channel", "xTicks", "yTicks", "points"],
        true,
    );
    add(
        "pivot_board",
        "Read the fixed frame anchors, separate moving paper links and eye gauges for extension, shock sag and bottom out. Optionally compare measured pivot centers with exact poses. All XY readings use the stationary BB frame, X forward and Y up in mm. Eye is the distance between mounts. Paper model only.",
        json!({"readings":{"type":"array","maxItems":64,"items":{"type":"object","additionalProperties":false,"required":["axis","at","point"],
        "properties":{"axis":{"enum":["eye","shock","travel","shockPercent","travelPercent"]},"at":{"type":"number","minimum":0},"point":point,"measured":pair}}}}),
        &[],
        true,
    );
    add(
        "preview_pivot",
        "Preview moving one top-out point to [X,Y] in mm from the BB. Honors point locks and snaps to locked lengths. R sets horizontal rear center and BB drop. Review the returned patch and issues before proposing a change.",
        json!({"point":point,"to":pair}),
        &["point", "to"],
        true,
    );
    add(
        "preview_flip_chip",
        "Try an [X,Y] offset at frame shock eye E. Preserves eye length, physical links and front triangle. Returns a candidate patch and reverse offset. Cannot move a locked point.",
        json!({"offset":pair}),
        &["offset"],
        true,
    );
    let goal = json!({"type":"object","additionalProperties":false,"required":["target","tolerance"],
     "properties":{"target":{"type":"number"},"tolerance":{"type":"number","minimum":0.001}}});
    let mut prop = json!({});
    for k in [
        "travel",
        "progression",
        "mean",
        "squat",
        "rise",
        "kick",
        "rearward",
    ] {
        prop[k] = goal.clone()
    }
    add(
        "tune_linkage",
        "Search one unlocked pivot over a local grid. Targets use mm, percentages, leverage ratio or crank degrees. Squat, rise and kick are evaluated at shock sag. Returns up to three reversible trial patches. Empty means no feasible sampled point. No edits.",
        json!({"point":point,"goals":{"type":"object","additionalProperties":false,"minProperties":1,"properties":prop},
         "radius":{"type":"number","minimum":0.1,"maximum":50},"axis":{"enum":["x","y","xy"]},
         "minimum":{"type":"number","minimum":0,"maximum":150},"steps":{"type":"integer","minimum":1,"maximum":8}}),
        &["point", "goals"],
        true,
    );
}

pub fn run(name: &str, doc: &Value, args: &Value) -> Result<Value, String> {
    let d: Design = serde_json::from_value(doc["design"].clone()).map_err(|e| e.to_string())?;
    let s = project::solve_doc(doc)?;
    let a = linkage::setup(&d)?;
    match name {
        "check_graph" => linkage::graph::compare(&d, &s, args),
        "pivot_board" => {
            let m = linkage::motion::Mechanism::new(a, s.p["rear"])?;
            linkage::board::study(&m, args)
        }
        "suspension_report" => {
            let n = if let Some(v) = args.get("samples") {
                v.as_u64()
                    .filter(|i| (2..=101).contains(i))
                    .ok_or("Use 2 to 101 reported positions.")?
            } else {
                11
            };
            if args["readings"].as_array().is_some_and(|v| v.len() > 64) {
                return Err("Use at most 64 exact probes.".into());
            }
            let mut opts = json!({"samples":n,"gears":args["gears"]==true,"clearance":args["clearance"]!=false,"wraps":false,"normcalc":args["normcalc"]==true});
            if let Some(v) = args.get("readings") {
                opts["readings"] = v.clone();
            }
            let mut out = linkage::sweep::report(&d, &s, &opts)?;
            if let Some(rows) = out.get_mut("armTubes").and_then(Value::as_array_mut) {
                for row in rows {
                    super::arms::compact(row, false, None);
                }
            }
            let convert = |v: &Value| {
                let mut row = json!({"shock":v["s"],"travel":v["travel"],"length":v["eye"],"axle":v["points"]["R"],"path":v["path"],
              "leverage":v["lr"],"pathLeverage":v["pathLr"],"rearCenterChange":v["lengthChange"],"ic":v["ic"],
              "squat":v["force"]["drive"]["squat"],"rise":v["force"]["rise"],"growth":v["force"]["drive"]["growth"],"kick":v["force"]["drive"]["kick"],
              "wheelForce":v["force"]["wheelForce"],"springRateAtWheel":v["rate"],"fork":v["ground"]["fork"],"pitch":v["ground"]["pitch"],"bb":v["ground"]["bb"]});
                if let Some(n) = v.get("normcalc") {
                    row["normcalc"] = n.clone()
                }
                row
            };
            for id in ["rows", "readings"] {
                out[id] = Value::Array(out[id].as_array().unwrap().iter().map(convert).collect());
            }
            for id in ["sag", "travelSag"] {
                out[id] = convert(&out[id]);
            }
            out["assumptions"] = json!({"cog":a.cog,"sagPercent":a.sag,"reference":a.reference,"fork":a.fork,"chain":a.chain,"hub":a.hub,
          "brake":a.brake,"cgHeight":a.cg_height,"cgX":a.cg_x,"center":a.center,"spring":a.spring,"hardware":a.hardware.shock_fit.as_ref().map_or(a.hardware.shock.as_str(),|f|&f.reference)});
            out["units"] = json!(
                "mm from BB, +X forward, +Y up, degrees, percent, N and N/mm. Leverage uses vertical motion per mm compression. Gear values are [squat %, kick degrees]. Gaps are sampled screening estimates. No fabrication approval."
            );
            Ok(out)
        }
        "tune_linkage" => linkage::targets::search(&d, &s, args),
        "preview_flip_chip" => linkage::editing::chip(doc, args),
        "preview_pivot" => {
            let patch = linkage::editing::move_point(&d, &s, args)?;
            let after = project::update(doc, &patch)?;
            let next: Design =
                serde_json::from_value(after["design"].clone()).map_err(|e| e.to_string())?;
            let detail = linkage::sweep::report(
                &next,
                &project::solve_doc(&after)?,
                &json!({"gears":false,"rows":false}),
            )?;
            Ok(
                json!({"patch":patch,"before":project::brief(doc)?,"after":project::brief(&after)?,
        "tightest":detail["gaps"][0],"mountHolds":detail["hardware"]["holds"],"warnings":detail["warnings"]}),
            )
        }
        _ => Err("Unknown suspension request.".into()),
    }
}
