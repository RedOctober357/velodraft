//! Shape, fabric and attachment inputs share the desktop solver. No
//! command exposes the personal bag library or the drawing's image bytes.
use serde_json::{json, Value};

pub fn schema()->Value{
   let num=|lo:f64,hi:f64|json!({"type":"number","minimum":lo,"maximum":hi});
   let color=json!({"type":"string","pattern":"^#[0-9A-Fa-f]{6}$"});
   let name=json!({"type":"string","maxLength":100});
   let cloth=json!({"type":"object","additionalProperties":false,"required":["name","gsm","color"],
       "properties":{"name":name,"gsm":num(0.,5000.),"color":color}});
   let print=json!({"type":"object","additionalProperties":false,"description":"Retain a local graphic by its existing asset ID. Never supply a file, URL or image bytes.",
       "required":["asset","face","mode","size","x","y","rotation"],
       "properties":{"asset":{"type":"string","pattern":"^cloth-[0-9a-f]{32}$"},"face":{"enum":["both","inner","outer","all"]},
       "mode":{"enum":["single","repeat"]},"size":num(1.,5000.),"x":num(-5000.,5000.),"y":num(-5000.,5000.),"rotation":num(-360.,360.)}});
   let piping=json!({"type":"object","additionalProperties":false,"required":["diameter","color"],
       "properties":{"diameter":num(1.,12.),"color":color}});
   let station=json!({"type":"object","additionalProperties":false,"required":["level","back","front"],
       "properties":{"level":num(0.,1.),"back":num(0.,1.),"front":num(0.,1.)}});
   let finish=json!({"type":"object","additionalProperties":false,"required":["face","edge","reinforcement","patchArea","trim","zip"],
       "properties":{"face":cloth,"edge":cloth,"reinforcement":cloth,"patchArea":num(0.,100000.),"trim":color,"zip":color,"print":print,"piping":piping}});
   let xy=json!({"type":"array","minItems":2,"maxItems":2,"items":num(-5000.,5000.)});
   let zipper=json!({"type":"object","additionalProperties":false,"required":["face","a","b","width","color"],
      "properties":{"face":{"enum":["outer","inner"]},"a":xy,"b":xy,"width":num(1.,50.),"color":color}});
   let attachment=json!({"type":"object","required":["kind","tube","width","at","count","pitch","color"],"additionalProperties":false,
       "properties":{"kind":{"enum":["wrap","webbing","lace","bolts","cage"]},"tube":{"enum":["dt","tt","st","brace","x1","x2","x3","x4","x5","x6","x7","x8","bar","fork","post","saddle"]},
       "mirrored":{"type":"boolean","description":"Wrap or webbing at bar only. Use count 2, negative at and pitch = -2 times at."},"at":num(-10000.,10000.),"count":{"type":"integer","minimum":1,"maximum":32},"pitch":num(0.,1000.),"below":{"type":"boolean"},
       "width":num(1.,200.),"color":color,"offset":num(-1000.,1000.)}});
   let corner=json!({"type":"object","additionalProperties":false,"required":["x","y"],"properties":{
        "x":num(-5000.,5000.),"y":num(-5000.,5000.),"r":num(0.,2000.),
        "curve":{"type":"array","minItems":4,"maxItems":4,"items":num(-5000.,5000.),
                 "description":"Outgoing cubic. First XY handle relative to this corner, second XY relative to the next."}}});
   json!({"type":"array","maxItems":12,"description":"Complete bag list. Read get_design group bags first. Drawn panels have 3–64 ordered corners, no duplicated closing point. A bag never inserts physical bosses.",
      "items":{"type":"object","required":["kind"],"additionalProperties":false,"properties":{
         "kind":{"enum":["partial","full","top","bar","saddle","custom","handlebar","fork"]},
         "name":name,"notes":{"type":"string","maxLength":2000},"enabled":{"type":"boolean"},
         "width":num(10.,1000.),"length":num(10.,2000.),"depth":num(10.,1000.),"offset":num(-500.,2000.),
         "gap":num(0.,200.),"grams":num(0.,50000.),"attachmentGap":num(0.,200.),"contentsGrams":num(0.,50000.),"side":{"enum":["left","right","both"]},"angle":num(-90.,90.),
         "sideProfile":{"type":"array","minItems":2,"maxItems":12,"items":station,"description":"Drawn handlebar bags only. Level 0 at bottom, 1 at top. Strictly increasing by at least 0.01. Back and front fractions of width from the bar side, 0–1, with front minus back at least 0.05. Omit for constant depth."},
         "points":{"type":"array","minItems":3,"maxItems":64,"items":corner},
         "zipperBasis":{"type":"array","items":{"type":"number"},"minItems":3,"maxItems":3,"description":"Preset only. Copy the current fitted zipperBasis [X mm,Y mm,angle degrees] alongside explicit zipper endpoints to follow the bag when placement changes."},
         "zippers":{"type":"array","maxItems":16,"items":zipper},
         "attachments":{"type":"array","maxItems":32,"items":attachment},"finish":finish
      }}})
}

pub const HELP:&str="Replace bags as a full list. Inspect get_design group bags first. Presets partial, full, top, saddle, bar (roll). Draw custom, handlebar or fork with 3–64 distinct points in mm and width as through-depth. Frame points use BB XY. Handlebar points use bar center, X right on the front view (rider left), Y up. Fork points use the axle, X forward, Y up along steering. Fork side left/right/both, positive angle toward front. For straight corners add r, for a cubic use curve [dx1,dy1,dx2,dy2] relative to this and the next corner. Do not round a curve junction. Use zippers for up to 16 outer or inner panel openings. Enter local [x,y] endpoints a and b with the pull at a, tape width in mm and a hex color. Omit for a suggestion or [] for none. For fitted presets use fit.zippers and fit.zipperBasis together when updating a placement, so the openings move with the panel. Omit attachments for suggested wraps, [] for none. Fasteners use station at from A, bar positive to rider right, fork from blade A for custom rigid or from axle for reference. Use preview_bag_bosses before any explicit insertion. Finish uses cloth gsm and patchArea in cm². Optional finish.piping has diameter in mm and a hex color on non-roll bags. For handlebar bags sideProfile scales the forward depth by height. Omit it for a uniform bag. Grams is a finished empty mass override per bag. contentsGrams is extra payload per bag. attachmentGap is minimum edge clearance in mm. Read fit for path, poses, ties, area, liters, fabricGrams, totalGrams, warnings. Check real attachment fit. Graphic IDs reference local prints only.";
