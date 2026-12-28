//! Re-express a fork or wheel trial as an editable drawing. The trial
//! solves a common tangent at rider sag, then checks the result against
//! the original weld locations before returning an applicable patch.
use crate::{form::{rotate,at_d},math::*,model::{Design,Solved},mtb,project};
use serde_json::{Value,json};

const KEYS:[(&str,&str);9]=[("ac","forkLength"),("rake","rake"),("travel","travel"),("sag","sag"),("crownDepth","crownDepth"),
    ("frontDia","frontDia"),("rearDia","rearDia"),("frontTire","frontTire"),("rearTire","rearTire")];

pub(crate) fn drift(d:&Design,s:&Solved,next:&Solved,pitch:f64,axle:V,contacts:bool)->Result<Value,String>{
    let rot=|p:V|rotate(p,Z,pitch.to_radians());
    let residual=|a:V,b:V|b.distance(rot(a));
    let mut worst=residual(axle,next.p["front"]);
    for id in ["rear","htTop","htBottom","crown","stTop","ttA","ttB","dtA","dtB","saddle","post","clamp","bar","hands"]{
        if contacts||!matches!(id,"saddle"|"post"|"clamp"|"bar"|"hands"){
            worst=worst.max(residual(s.p[id],next.p[id]));
        }
    }
    let mut bends=0;
    let mut stations=0;
    let mut tubes=0;
    let mut marks=0;
    let mut held:Vec<&str>=vec![];
    for (id,a) in &s.tubes{
        if !project::available(s,&d.g,id){continue}
        let b=next.tubes.get(id).ok_or("A tube is missing from the new drawing.")?;
        if a.bends.len()!=b.bends.len(){return Err(format!("The bend count changed on {id}."))}
        if !a.form_ok||!b.form_ok{held.push(id);}
        worst=worst.max(residual(a.a,b.a)).max(residual(a.b,b.b)).max((a.length-b.length).abs());
        if !d.hoods.is_empty(){worst=worst.max((a.trim_a-b.trim_a).abs());}
        for (u,v) in a.bends.iter().zip(&b.bends){
            worst=worst.max(residual(u.start,v.start)).max(residual(u.end,v.end)).max(residual(u.center,v.center));
            bends+=1;
        }
        if a.form_ok&&b.form_ok{
            for point in &a.stations{
                worst=worst.max(residual(point.p,at_d(b,point.d)));
                stations+=1;
            }
        }
        tubes+=1;
    }
    if s.mounts.len()!=next.mounts.len(){return Err("The number of mounting rows changed.".into())}
    for (row,trial) in s.mounts.iter().zip(&next.mounts){
        if row.marks.len()!=trial.marks.len(){return Err("A mounting point moved outside the tube.".into())}
        for (u,v) in row.marks.iter().zip(&trial.marks){
            worst=worst.max(residual(u.skin,v.skin)).max(residual(u.axis,v.axis));
            marks+=1;
        }
    }
    if s.routes.len()!=next.routes.len(){return Err("The number of fittings changed.".into())}
    for (p,q) in s.routes.iter().zip(&next.routes){
        if let (Some(a),Some(b))=(&p.mark,&q.mark){
            worst=worst.max(residual(a.center,b.center)).max(residual(a.skin,b.skin));
            marks+=1;
        }else if p.mark.is_some()!=q.mark.is_some(){return Err("A fitting moved off the tube.".into())}
    }
    if !worst.is_finite()||worst>0.001{return Err(format!("This swap would move a frame point by {worst:.4} mm. Leave the trial as a preview."))}
    Ok(json!({"maxDrift":worst,"tubes":tubes,"bends":bends,"stations":stations,"mounts":marks,"held":held}))
}

pub fn preview(d:&Design,s:&Solved,args:&Value)->Result<Value,String>{
    let g=&d.g;
    let choices=args.get("choices").cloned().unwrap_or_else(||json!({}));
    for key in choices.as_object().ok_or("Choose a fork or wheel preset.")?.keys(){
        if !["fork","rear","front"].contains(&key.as_str()){return Err("A fixed-frame swap accepts only fork, front and rear wheel choices.".into())}
    }
    let preset=project::standard_patch(&choices)?;
    let mut options=json!({"steps":100});
    for (arg,key) in KEYS{
        if let Some(x)=args.get(arg).or_else(||preset["g"].get(key)){
            let value=x.as_f64().filter(|x|x.is_finite()).ok_or_else(||format!("Invalid {arg}."))?;
            if matches!(arg,"frontTire"|"rearTire")&&!(1.0..=500.0).contains(&value){return Err("Enter positive tire widths between 1 and 500 mm.".into())}
            options[arg]=json!(value);
        }
    }
    // The trial API takes a direct distance. Manufacturer drawings can
    // instead specify the projection parallel to the steering axis.
    let axial=preset["g"]["forkMode"]=="axial";
    if axial&&args.get("ac").is_none(){
        let u=options["ac"].as_f64().ok_or("Missing axial fork length.")?;
        let r=options["rake"].as_f64().ok_or("Missing fork offset.")?;
        options["ac"]=json!(u.hypot(r));
    }
    let path=mtb::travel_curve(d,s,&options)?;
    // Suspended bikes store the front triangle at full extension.
    let state=&path[if d.linkage.is_some(){"extended"}else{"sagged"}];
    let pitch=state["pitch"].as_f64().ok_or("No rolling position.")?;
    let rot=|p:V|rotate(p,Z,pitch.to_radians());
    let axle:V=serde_json::from_value(state["axle"].clone()).map_err(|_|"Cannot locate the new axle.")?;
    let moved=axle.distance(s.p["front"])>1e-7||pitch.abs()>1e-9||
        (path["rearDia"].as_f64().unwrap()-g.rear_dia).abs()>1e-8;
    let mut fields=json!({});
    let mut patch=json!({});
    if !choices.as_object().unwrap().is_empty(){patch["choices"]=choices.clone();}
    // A cockpit-driven constraint or a fixed pedal height must also be
    // isolated when only the stem, bar or crank changes.
    if moved||args["captureFrame"]==true && (g.front_mode!="stack" || g.bb_mode=="pedal" || g.rear_mode=="gap" || g.saddle_mode=="xy"){
        let rear=rot(s.p["rear"]);
        let head=rot(s.p["htTop"]);
        project::merge(&mut fields,&json!({
            "frontMode":"stack","reach":head.x,"stack":head.y,"headAngle":g.head_angle-pitch,
            "rearMode":"horizontal","chainX":-rear.x,"bbMode":"drop","drop":rear.y,"seatOffset":s.m["seatOffset"],
            "saddleMode":"polar","seatAngle":s.m["seatAngle"]-pitch,"saddleHeight":s.m["saddleHeight"],
            "barAngle":g.bar_angle+pitch,"saddleTilt":g.saddle_tilt+pitch
        }));
        if !g.saddle_rails{fields["saddleAxisPitch"]=json!(g.saddle_axis_pitch+pitch);}
        // Drawing offsets are in ground coordinates, including the independent
        // left joints even if those are currently hidden by symmetry.
        for (x,y,offset) in [
            ("csEndX","csEndY",xy(g.cs_end_x,g.cs_end_y)),("ssEndX","ssEndY",xy(g.ss_end_x,g.ss_end_y)),
            ("leftCsX","leftCsY",xy(g.left_cs_x,g.left_cs_y)),("leftSsX","leftSsY",xy(g.left_ss_x,g.left_ss_y))
        ]{
            let rotated=rot(offset);
            fields[x]=json!(rotated.x);fields[y]=json!(rotated.y);
        }
        crate::connections::rotate_patch(d,&mut patch,&mut fields,pitch);
        crate::extra::rotate_patch(d,&mut patch,pitch);
        crate::bags::rotate_patch(d,&mut patch,pitch,s.p["bar"]);
        if g.slider_model!="fixed"{
            fields["sliderAxis"]=json!(g.slider_axis+pitch);
            if !d.hoods.is_empty(){patch["hoods"]=json!(d.hoods);}
        }
        else if !d.hoods.is_empty(){
            let mut pads=d.hoods.clone();
            for h in &mut pads{
                let local=rot(xy(h.x,h.y));h.x=local.x;h.y=local.y;
                h.clock=(h.clock+pitch+180.).rem_euclid(360.)-180.;
            }
            patch["hoods"]=json!(pads);
        }
    }
    for (arg,key) in [("frontDia","frontDia"),("rearDia","rearDia"),("rearTire","rearTire"),("frontTire","frontTire")]{
        if !options[arg].is_null(){fields[key]=options[arg].clone()}
    }
    // A tire trial at the same BSD must not discard a built wheel's
    // drilling, ERD, rim profile or lacing description.
    let mut kept=json!({});
    for (end,old,key) in [("front",g.front_bsd,"keepFront"),("rear",g.rear_bsd,"keepRear")]{
        let selected=choices.get(end).is_some();
        let matching=!selected||preset["g"][format!("{end}Bsd")].as_f64()==Some(old);
        let keep=match args.get(key){
            Some(v)=>v.as_bool().ok_or("Keep-wheel choices must be true or false.")?,
            None=>matching
        };
        if keep&&!matching{return Err(format!("The {end} tire uses a different bead diameter. Replace the wheel or match your rim."))}
        kept[end]=json!(keep||!selected);
        if selected&&keep{
            patch["choices"].as_object_mut().unwrap().remove(end);
        }
    }
    if patch["choices"].as_object().is_some_and(|v|v.is_empty()){patch.as_object_mut().unwrap().remove("choices");}
    let travel=path["travel"].as_f64().unwrap();
    let fork_changed=choices.get("fork").is_some()||[("ac",s.m["forkAC"]),("travel",if g.fork_type=="suspension"{g.travel}else{0.}),
        ("sag",if g.fork_type=="suspension"{g.sag}else{0.}),("rake",g.rake),("crownDepth",g.crown_depth)].iter()
        .any(|(key,old)|(path[*key].as_f64().unwrap()-old).abs()>1e-7);
    if fork_changed{
        let length=if axial{
            let ac=path["ac"].as_f64().unwrap();let r=path["rake"].as_f64().unwrap();
            let a=(ac*ac-r*r).sqrt();let spec=preset["g"]["forkLength"].as_f64().unwrap();
            if (a-spec).abs()<1e-7{spec}else{a}
        }else{path["ac"].as_f64().unwrap()};
        project::merge(&mut fields,&json!({"forkLength":length,"forkMode":if axial{"axial"}else{"direct"},"forkType":if travel>0.{"suspension"}else{"rigid"},
            "sag":path["sag"],"rake":path["rake"],"travel":travel,"crownDepth":path["crownDepth"]}));
    }
    patch["g"]=fields;
    if let Some(a)=&d.linkage{
        if moved{
            let mut next=a.clone();
            for p in next.points.values_mut(){*p=crate::linkage::pair(rot(crate::linkage::v(*p)))}
            for p in [&mut next.hardware.hose_anchor,&mut next.hardware.hose_end]{*p=crate::linkage::pair(rot(crate::linkage::v(*p)))}
            if a.center==crate::linkage::Center::Frame{
                let cg=rot(xy(a.cg_x,a.cg_height-s.m["bbHeight"]));
                next.cg_x=cg.x;next.cg_height=cg.y+state["bbHeight"].as_f64().ok_or("Missing BB location.")?;
            }
            patch["linkage"]=json!(next)
        }
    }
    let doc=project::new_doc("Swap trial",d);
    let next_doc=project::update(&doc,&patch)?;
    let next=project::solve_doc(&next_doc)?;
    let audit=drift(d,s,&next,pitch,axle,true)?;
    let mut changes=json!({});
    for key in ["headAngle","seatAngle","reach","stack","wheelbase","frontCenter","chainstay","headLength","seatCT","bbHeight","drop","trail",
        "pedalGround","frontGap","wheelGap","chainstayGap","seatstayGap","postInsertion","saddleX","saddleY","barX","barY"]{
        changes[key]=json!({"from":s.m[key],"to":next.m[key],"delta":next.m[key]-s.m[key]});
    }
    let clearance=|model:&Solved|model.gaps.iter().filter(|c|c.valid&&c.kind=="tire").map(|c|c.gap).min_by(f64::total_cmp);
    let parts=&next_doc["design"]["g"];
    Ok(json!({"patch":patch,"kept":kept,"pitch":pitch,"checks":audit,"changes":changes,"reframed":moved,"issues":next.issues,
        "frontTire":parts["frontTire"],"rearTire":parts["rearTire"],"frontBsd":parts["frontBsd"],"rearBsd":parts["rearBsd"],
        "currentTireGap":clearance(s),"tireGap":clearance(&next),"atSag":state,"fork":{"ac":path["ac"],"rake":path["rake"],"sag":path["sag"],"travel":travel,"crownDepth":path["crownDepth"]},"frontDia":parts["frontDia"],"rearDia":parts["rearDia"],"extended":path["extended"],"bottom":path["bottom"],"minGap":path["minGap"],
        "note":"At rider sag. The frame rotates with the new rolling tangent. A changed pose uses reach/stack, horizontal rear-center, BB drop and saddle height. Recheck all tire, fork, hub and brake clearances."}))
}
