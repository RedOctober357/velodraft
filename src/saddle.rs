//! Saddle fitting against a measured clamp, rail and rider reference.
//! A fit point is expressed relative to the BB. A signed rail slide moves
//! the body forward along its pitched rails while the clamp stays on the post.
use crate::{math::*,form::rotate,model::Design,solve::solve};
use serde_json::{Value,json};

pub fn trial(d:&Design,args:&Value)->Result<Value,String>{
    let original=solve(d)?;
    let mut copy=d.clone();
    let g=&mut copy.g;
    let mut fields=json!({"saddleRails":true});
    g.saddle_rails=true;
    let read=|name:&str,fallback:f64|->Result<f64,String>{
        match args.get(name){
            Some(v)=>v.as_f64().filter(|x|x.is_finite()).ok_or_else(||format!("Check {name}.")),
            None=>Ok(fallback)
        }
    };
    macro_rules! adjust {($field:ident,$key:literal)=>{{
        g.$field=read($key,g.$field)?;
        fields[$key]=json!(g.$field);
    }};}
    adjust!(saddle_tilt,"saddleTilt");
    adjust!(saddle_depth,"saddleDepth");
    adjust!(saddle_rail_x,"saddleRailX");
    adjust!(saddle_rail_angle,"saddleRailAngle");
    adjust!(saddle_ref_x,"saddleRefX");
    adjust!(saddle_ref_y,"saddleRefY");
    adjust!(saddle_shift,"saddleShift");
    adjust!(post_setback,"postSetback");
    let keep=args["holdContact"]==true;
    let old=original.p["saddle"];
    let point=xy(read("targetX",old.x)?,read("targetY",old.y)?);
    if keep{
        // Orthogonal projection onto the forward normal of the post gives
        // the rail slide without needing an iteration on post extension.
        let angle=original.m["seatAngle"];
        let normal=forward(angle);
        let base=original.p["seatOrigin"]-normal*g.post_setback;
        let offset=rotate(xy(g.saddle_rail_x+g.saddle_ref_x,g.saddle_depth+g.saddle_ref_y),Z,g.saddle_tilt.to_radians());
        let axis=unit(g.saddle_tilt+g.saddle_rail_angle);
        let span=axis.dot(normal);
        if span.abs()<1e-5{return Err("Rails run parallel to the seatpost. Choose a different rail angle.".into())}
        if point.y<=0.{return Err("Place the target above the bottom bracket.".into())}
        let slide=(point-base-offset).dot(normal)/span;
        if slide.abs()>500.{return Err("Target requires more than 500 mm of rail adjustment. Check the dimensions.".into())}
        g.saddle_shift=slide;
        g.saddle_height=point.len();
        g.saddle_mode="polar".into();
        g.seat_angle=angle;
        fields["saddleShift"]=json!(slide);
        fields["saddleMode"]=json!("polar");
        fields["saddleHeight"]=json!(point.len());
        fields["seatAngle"]=json!(angle);
    }else if args.get("targetX").is_some()||args.get("targetY").is_some(){
        return Err("Enable holdContact to supply a target.".into())
    }
    let has_limits=args.get("minimum").is_some()||args.get("maximum").is_some();
    if has_limits{
        let low=args["minimum"].as_f64().ok_or("Enter the minimum marked slide.")?;
        let high=args["maximum"].as_f64().ok_or("Enter the maximum marked slide.")?;
        if low>high{return Err("Check the order of the marked rail limits.".into())}
        g.saddle_min_slide=low;g.saddle_max_slide=high;
        fields["saddleMinSlide"]=json!(low);
        fields["saddleMaxSlide"]=json!(high);
    }
    g.saddle_limits=args["useLimits"].as_bool().unwrap_or(has_limits||g.saddle_limits);
    fields["saddleLimits"]=json!(g.saddle_limits);
    let result=solve(&copy)?;
    let g=&copy.g;
    if keep&&result.p["saddle"].distance(point)>0.00001{return Err("The target cannot be reached above the seat tube.".into())}
    let mut limits=json!(null);
    let mut within=true;
    if g.saddle_limits{
        let (low,high)=(g.saddle_min_slide,g.saddle_max_slide);
        within=(low-1e-7..=high+1e-7).contains(&g.saddle_shift);
        limits=json!({"minimum":low,"maximum":high,"remaining":(g.saddle_shift-low).min(high-g.saddle_shift)});
    }
    let mut delta=json!({});
    let mut measurements=json!({});
    for key in ["saddleX","saddleY","saddleHeight","rideRailHeight","postInsertion","postMargin","dropperExtension",
        "effectiveSeatAngle","seatAngle","reach","stack","wheelbase","compartment","saddleDrop","railClampX","railClampY"]{
        delta[key]=json!(result.m[key]-original.m[key]);
        measurements[key]=json!(result.m[key]);
    }
    let mut points=json!({});
    for key in ["saddle","saddleBase","post","clamp","seatOrigin","stTop"]{points[key]=json!(result.p[key]);}
    Ok(json!({"patch":{"g":fields},"points":points,"measurements":measurements,"change":delta,"issues":result.issues,
      "marked":!limits.is_null(),"limits":limits,"withinLimits":within,"slide":g.saddle_shift,
      "note":"Distances in mm. Slide follows the rail, positive forward. Setback is perpendicular to the post. Check measured clamp marks, frame and insertion before applying."}))
}