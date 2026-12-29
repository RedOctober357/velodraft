//! Complete build comparisons are read-only. The returned patch goes through
//! the same update transaction as a manual edit, including preset provenance.
use crate::{model::{Design,Solved},project,mtb,swap};
use serde_json::{Value,json};
use std::collections::BTreeSet;

const COMPONENTS:[&str;9]=["fork","front","rear","crank","gearing","post","stem","bar","brake"];
const TUNING:[&str;8]=["crank","ring","chainLine","frontTire","rearTire","frontDia","rearDia","postShim"];

fn machine(doc:&Value)->Result<Design,String>{
    serde_json::from_value(doc["design"].clone()).map_err(|e|e.to_string())
}
fn statistics(d:&Design,s:&Solved)->Result<Value,String>{
    let curve=mtb::travel_curve(d,s,&json!({"steps":100}))?;
    let mut gaps=json!({});
    for kind in ["tire","arm","ring"]{
        if let Some(c)=s.gaps.iter().filter(|c|c.kind==kind&&c.valid).min_by(|a,b|a.gap.total_cmp(&b.gap)){
            gaps[kind]=json!({"id":c.id,"station":c.station,"gap":c.gap,"index":c.index,"measured":c.measured});
        }
    }
    for (key,id,active) in [("seatTireGap","st",true),("bbTireGap","bb",d.g.bb_present),
        ("bridgeCSClear","cbr",d.g.enable_c_s_bridge),("bridgeSSClear","sbr",d.g.enable_s_s_bridge)]{
        if active{if let Some(v)=s.m.get(key).filter(|&&g|g!=999.){
            if gaps["tire"]["gap"].as_f64().is_none_or(|old|old>*v){gaps["tire"]=json!({"id":id,"gap":v})}
        }}
    }
    for row in curve["rows"].as_array().unwrap(){
        for (key,id) in [("frontGap","dt"),("crownGap","crown")]{
            if let Some(g)=row[key].as_f64(){
                if gaps["front"]["gap"].as_f64().is_none_or(|old|g<old){
                    gaps["front"]=json!({"id":id,"gap":g,"compression":row["compression"]})
                }
            }
        }
    }
    if let Some(a)=&d.linkage{
        let m=crate::linkage::motion::Mechanism::new(a,s.p["rear"])?;
        for c in crate::linkage::clearance::evaluate(d,s,&m)?{
            let kind=if c.check.starts_with("Tire /"){"tire"}else if c.check.starts_with("Ring /"){"ring"}
               else if c.check.starts_with("Crank /"){"arm"}else if c.check.starts_with("Front tire /"){"front"}else{"linkage"};
            if gaps[kind]["gap"].as_f64().is_none_or(|n|n>c.value){
                gaps[kind]=json!({"id":format!("{} · {}",c.detail,c.side),"compression":if kind=="front"{c.fork}else{c.compression},"gap":c.value})
            }
        }
    }
    let mut metrics=json!({});
    for key in ["headAngle","reach","stack","bbHeight","trail","chainstay","wheelbase","frontCenter","pedalGround",
         "postInsertion","postMargin","postMinimumMargin","postAvailable","dropperExtension","saddleX","saddleY","barX","barY"]{
        metrics[key]=json!(s.m.get(key));
    }
    if d.linkage.is_some(){
        for (item,k) in [("headAngle","HeadAngle"),("reach","Reach"),("stack","Stack"),("trail","Trail"),("bbHeight","BbHeight"),("wheelbase","Wheelbase"),("pedalGround","PedalGround")]{
            metrics[item]=json!(s.m[&format!("sagged{k}")]);
        }
        let pitch=s.m["saggedPitch"].to_radians();
        for point in ["bar","saddle"]{
            let q=crate::form::rotate(s.p[point],crate::math::Z,pitch);
            metrics[format!("{point}X")]=json!(q.x);
            metrics[format!("{point}Y")]=json!(q.y);
        }
        metrics["frontCenter"]=json!(s.p["saggedAxle"].len());
        metrics["linkage"]=gaps["linkage"]["gap"].clone();
        metrics["rearTravel"]=json!(s.m["rearTravel"]);
        metrics["rearSag"]=json!(s.m["rearSag"]);
    }
    for key in ["tire","arm","ring","front"]{metrics[key]=gaps[key]["gap"].clone()}
    let w=&s.weights;
    metrics["frame"]=json!(w.frame);
    metrics["complete"]=json!(w.complete);
    metrics["parts"]=json!(w.parts);
    metrics["forkTravel"]=curve["travel"].clone();
    metrics["sag"]=curve["sag"].clone();
    metrics["sagPercent"]=curve["sagged"]["percent"].clone();
    Ok(json!({"gaps":gaps,"metrics":metrics,"weights":w,"issues":s.issues}))
}

fn measured(old:&Value,new:&Value,redesign:bool)->BTreeSet<String>{
    let g=&old["design"]["g"];
    let h=&new["design"]["g"];
    let slots=[
      ("fork","forkLength forkType travel forkMode rake forkModel forkTrim forkArch stanchion","fork"),
      ("front","frontBsd frontRim frontSpokes frontErd frontRimWidth","frontWheel"),
      ("rear","rearBsd rearRim rearSpokes rearErd rearRimWidth","rearWheel"),
      ("front","frontTire frontDia","frontTire air"),
      ("rear","rearTire rearDia","rearTire air"),
      ("crank","crank crankMount crankBolts qFactor spindle","cranks bbUnit"),
      ("crank","ring ring2 ring3 chainLine ringDia","rings chain"),
      ("gearing","cassette drive shiftControl mechModel freehub","cassette rearMech frontMech chain shift rearWheel"),
      ("post","postType postLength postTravel postDia postShim","post remote"),
      ("bar","barStock barWidth barClamp barRise","bar grips"),
      ("stem","stem stemClamp stemAngle stemReach stemStack","stem"),
      ("brake","frontRotor rearRotor brakes","brakes frontRotor rearRotor")
    ];
    let mut set=BTreeSet::new();
    for (cat,fields,keys) in slots{
        if old["hardware"]["choices"][cat]!=new["hardware"]["choices"][cat]||
            fields.split_whitespace().any(|k|g[k]!=h[k]){
            set.extend(keys.split_whitespace().map(String::from))
        }
    }
    let mut result=BTreeSet::new();
    if let Some(weights)=old["design"]["weights"].as_object(){
        for k in weights.keys(){
            if set.contains(k)||redesign&&(k=="frame"||k.starts_with("tube.")){result.insert(k.clone());}
        }
    }
    result
}

pub fn preview(doc:&Value,args:&Value)->Result<Value,String>{
    // A JS client serializes 31.0 as 31. Compare canonical numeric values,
    // including entered masses, so a reset is a true no-op.
    let canonical=project::normalize(doc.clone())?;
    let doc=&canonical;
    let fixed=match args["mode"].as_str().unwrap_or("fixed"){"fixed"=>true,"redesign"=>false,_=>return Err("Choose fixed or redesign.".into())};
    let equal=match args["sag"].as_str().unwrap_or("same"){"same"=>true,"stated"=>false,_=>return Err("Choose same or stated sag.".into())};
    let choices=args.get("choices").cloned().unwrap_or_else(||json!({}));
    let fine=args.get("tuning").cloned().unwrap_or_else(||json!({}));
    for key in choices.as_object().ok_or("Choose a part preset.")?.keys(){
        if !COMPONENTS.contains(&key.as_str()){return Err(format!("{key} is outside the build trial."))}
    }
    for (k,v) in fine.as_object().ok_or("Use a map of part dimensions.")?{
        let n=v.as_f64().ok_or_else(||format!("Enter a number for {k}."))?;
        if !TUNING.contains(&k.as_str())||!match k.as_str(){
            "ring"=>n.fract()==0.&&(8.0..=100.).contains(&n),
            "crank"=>(50.0..=260.).contains(&n),
            "chainLine"=>(15.0..=150.).contains(&n),
            "postShim"=>(0.0..=100.).contains(&n),
            "frontDia"|"rearDia"=>(200.0..=1400.).contains(&n),
            _=>(1.0..=500.).contains(&n),
        }{return Err(format!("Check the build dimension {k}."))}
    }
    let d=machine(doc)?;
    let s=project::solve_doc(doc)?;
    let catalog=project::standard_patch(&choices)?;
    let mut wheels=json!({});
    for (key,id) in choices.as_object().unwrap(){
        if matches!(key.as_str(),"fork"|"front"|"rear"){wheels[key]=id.clone()}
    }
    let mut setup=json!({"choices":wheels,"keepFront":false,"keepRear":false});
    for k in ["frontDia","rearDia","frontTire","rearTire"]{
        if let Some(v)=fine.get(k){setup[k]=v.clone()}
    }
    // A shared sag setting is the source fork's compression as a percentage
    // of stroke. Rigid forks are always at zero compression.
    let mut extra=fine.clone();
    if equal&&choices.get("fork").is_some(){
        let percent=if d.g.fork_type=="suspension"&&d.g.travel>0.{d.g.sag/d.g.travel}else{0.};
        let n=catalog["g"]["travel"].as_f64().unwrap_or(0.)*percent;
        setup["sag"]=json!(n);
        extra["sag"]=json!(n);
    }
    let mut patch=json!({"choices":choices,"g":extra});
    let mut audit=Value::Null;
    let mut pitch=0.;
    let mut axle=s.p["front"];
    if fixed{
        let a=swap::preview(&d,&s,&setup)?;
        pitch=a["pitch"].as_f64().unwrap();
        axle=serde_json::from_value(a["atSag"]["axle"].clone()).map_err(|_|"Missing front axle.")?;
        patch=a["patch"].clone();
        patch["choices"]=choices.clone();
        if choices.get("bar").is_some(){patch["g"].as_object_mut().unwrap().remove("barAngle");}
        project::merge(&mut patch["g"],&extra);
    }
    if patch["choices"].as_object().is_some_and(|v|v.is_empty()){patch.as_object_mut().unwrap().remove("choices");}
    let trial=project::update(doc,&patch)?;
    let changed=measured(doc,&trial,!fixed&&trial["design"]!=doc["design"]);
    let policy=args.get("mass").cloned().unwrap_or_else(||json!({}));
    let mut pending=vec![];
    for k in &changed{
        match policy[k].as_str(){
            Some("clear")=>patch["weights"][k]=Value::Null,
            Some("keep")=>{},
            _=>pending.push(k)
        }
    }
    let trial=project::update(doc,&patch)?;
    let next=machine(&trial)?;
    let solution=project::solve_doc(&trial)?;
    if fixed{
        // Check once more after installing all components. The saddle and
        // grips can move when replacing a post, stem or handlebar.
        audit=swap::drift(&d,&s,&solution,pitch,axle,false)?;
    }
    let base=statistics(&d,&s)?;
    let proposed=statistics(&next,&solution)?;
    let g=&next.g;
    let mut holds:Vec<String>=solution.issues.iter().filter(|i|i.level=="error").map(|i|i.text.clone()).collect();
    let mut missing:Vec<String>=vec![];
    if !solution.weights.held.is_empty(){missing.push("Weight includes provisional tube lengths.".into())}
    if solution.gaps.iter().any(|c|!c.valid){missing.push("Some stay clearances are unavailable.".into())}
    if !g.bb_present||!g.down_present||!g.top_present{missing.push("The frame has absent members. Check all mounting points.".into())}
    if g.fork_hub==0.{missing.push("Confirm the fork axle and hub spacing on the actual fork.".into())}
    if g.fork_max_diameter==0.||g.fork_max_width==0.{missing.push("Check unlisted fork tire limits.".into())}
    if g.fork_bsd>0.&&g.front_bsd>0.&&g.fork_bsd!=g.front_bsd{holds.push("The requested tire bead diameter differs from the fork rating.".into())}
    if g.front_dia<=g.front_bsd||g.rear_dia<=g.rear_bsd{holds.push("Tire outside diameter must exceed bead seat diameter.".into())}
    if g.seat_bore==0.{missing.push("Seat bore estimated. Confirm the finished bore or shim.".into())}
    let bore=if g.seat_bore>0.{g.seat_bore}else{solution.m["nominalSeatBore"]};
    if g.post_dia>bore+0.05{holds.push(format!("Post OD exceeds the modeled bore by {:.2} mm.",g.post_dia-bore))}
    if solution.m["postMinimumMargin"]< -0.01||solution.m["postMargin"]< -0.01{holds.push("Check minimum insertion and depth for routing.".into())}
    if solution.m["postInsertion"]<=0.{holds.push("Seatpost does not enter the frame.".into())}
    if g.drive!="belt"&&g.drive!="none"&&proposed["gaps"]["ring"].is_null(){missing.push("No valid ring clearance was found.".into())}
    if next.linkage.is_some(){
        if proposed["metrics"]["linkage"].as_f64().is_some_and(|v|v< -1e-5){holds.push("Moving linkage interference.".into())}
        missing.push("Suspension uses sampled envelopes. Confirm the mount stacks, travel and clearances in a mock-up.".into());
    }
    if d.g.freehub!=g.freehub{missing.push("Freehub standard changes. Verify the driver body or replace the rear wheel.".into())}
    if d.g.spindle!=g.spindle{missing.push("Spindle size changes. Check the bottom bracket and spacers.".into())}
    for (k,label) in [("ring","Chainring"),("arm","Crank"),("tire","Rear tire"),("front","Front tire")]{
        if proposed["metrics"][k].as_f64().is_some_and(|n|n< -1e-5){holds.push(format!("{label} interference."))}
    }
    let different=trial["design"]!=doc["design"]||trial["hardware"]!=doc["hardware"];
    let ready=holds.is_empty()&&pending.is_empty()&&different;
    Ok(json!({"patch":patch,"fixed":fixed,"equal":equal,"pitch":pitch,"audit":audit,
        "before":base,"after":proposed,"missing":missing,"holds":holds,"overrides":changed,
        "pending":pending,"applicable":ready,"different":different,"parts":trial["hardware"]["choices"]}))
}
