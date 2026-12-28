//! Read-only workshop tools for an MCP client's private drawing.
//! The only custom shop available is the one shared with that drawing.
use crate::{model::{Design,Profile,Member},project::{available,solve_doc,update},shop,workshop};
use serde_json::{json,Value};

pub fn shared(shop:&Value)->Result<Value,String>{
    let mut v=workshop::BASE.clone();
    v["shop"]=shop.clone();
    workshop::check(&v)?;
    let s=&mut v["shop"];
    // Only the selected fixture, die settings and schedule are needed.
    s.as_object_mut().unwrap().remove("jigs");
    s.as_object_mut().unwrap().remove("jigMemory");
    for d in s["dies"].as_array_mut().unwrap(){
        d.as_object_mut().unwrap().remove("note");
    }
    let jig=s.get("forkJig").cloned().unwrap_or_else(||json!(crate::fork::Jig::default()));
    Ok(json!({"forkJig":jig,"dieClock":s["dieClock"],"dies":s["dies"],"chosen":s["chosen"],"jig":s["jig"],"schedule":s["schedule"],"angle":s["angle"]}))
}

pub fn source(live:Option<&(String,String)>)->Result<Value,String>{
    if let Some((id,token))=live{
        let current=crate::storage::session(id)?;
        if current["token"]!=*token{return Err("The design or workshop changed. Use read_open_bike again.".into())}
        if let Some(shop)=current.get("shop").filter(|v|v.is_object()){
            let mut full=shop.clone();
            full["guide"]=workshop::BASE["shop"]["guide"].clone();
            let mut v=shared(&full)?;
            v["source"]=json!("Shared workshop");
            return Ok(v)
        }
    }
    let mut v=shared(&workshop::BASE["shop"])?;
    v["source"]=json!("Built-in defaults. To use saved settings, share this design with workshop settings and use read_open_bike.");
    Ok(v)
}

fn n(v:&Value,key:&str)->f64{v[key].as_f64().unwrap_or_default()}
fn find<'a>(s:&'a Value,id:&str)->Option<&'a Value>{
    s["dies"].as_array()?.iter().find(|d|d["id"]==id)
}
fn linked<'a>(s:&'a Value,key:&str,i:usize)->Option<&'a Value>{
    let base=key.trim_end_matches('L');
    let field=if i==0{base.to_string()}else{format!("{}{}",base,i+1)};
    for k in [field.as_str(),base,"all"]{
        if let Some(id)=s["chosen"][k].as_str().filter(|v|!v.is_empty()){return find(s,id)}
    }
    None
}

pub(crate) fn adjusted(d:&Value,t:&Profile,m:&Member,run:&Value,row:&Value)->Value{
    let mut warnings=Vec::new();
    let i=row["index"].as_u64().unwrap_or(0) as usize;
    let b=&m.bends[i];
    let start=b.run;
    let end=b.run+b.arc;
    let diameter=n(d,"diameter");
    let wall=n(d,"wall");
    let target=n(row,"turn");
    let scale=target*(1.+n(d,"percent")/100.)+n(d,"comp");
    let pointer=n(row,"mark")+n(d,"adjust");
    if (n(d,"radius")-b.radius).abs()>0.001{warnings.push("Die radius changed")}
    if d["material"]!="Any"&&d["material"]!=t.material{warnings.push("Different material")}
    let window=&d["window"];
    if window.is_object(){
        let fold=|n:f64|(n+180.).rem_euclid(360.)-180.;
        if window["retired"]==true{warnings.push("Retired test profile")}
        if (n(run,"dieClock")-n(window,"clock")).abs()>1e-5||run["from"]!=window["from"]||
            fold(n(row,"blankClock")-n(window,"plane")).abs()>0.01{warnings.push("Different bend orientation")}
        if target<n(window,"low")-1e-5||target>n(window,"high")+1e-5{warnings.push("Outside tested angles")}
        let a=m.stock_plan.zone_a;
        let z=m.length-m.stock_plan.zone_b;
        let gauges=[start,end,a,a+t.ta,z,z-t.tb];
        if gauges.iter().filter(|&&x|x>=start&&x<=end).any(|x|
            (t.gauge_at(*x,m.length,a,m.stock_plan.zone_b)-wall).abs()>0.01){
            warnings.push("Check measured wall")
        }
    }
    let width=if window.is_object(){n(window,"width")}else{diameter};
    let sections=||[m.section_at(start),m.section_at(end)].into_iter().chain(m.stations.iter().filter(|s|s.d>start&&s.d<end).map(|s|s.cross()));
    if sections().any(|s|s.formed()){warnings.push("Check rectangular stock against the die")}
    if diameter>0.&&sections().any(|s|(s.h-diameter).abs()>0.02||(s.w-width).abs()>0.02){warnings.push("Check OD at bend")}
    let a=m.stock_plan.zone_a;
    let z=m.length-m.stock_plan.zone_b;
    if wall>0.&&(start<a&&(wall-t.wa).abs()>0.01||end>z&&(wall-t.wb).abs()>0.01||
        end>a&&start<z&&(wall-t.wall).abs()>0.01){warnings.push("Check wall at bend")}
    let after=run["rows"].get(row["i"].as_u64().unwrap_or(0) as usize).map(|next|n(next,"feed")).unwrap_or(n(run,"remaining"));
    if n(d,"before")>n(row,"feed")+0.001{warnings.push("Insufficient straight before the bend")}
    if n(d,"after")>after+0.001{warnings.push("Insufficient straight after the bend")}
    if scale<=0.||scale>=180.||pointer<0.||pointer>n(run,"total"){warnings.push("Check compensation")}
    if n(d,"limit")>0.&&scale>n(d,"limit"){warnings.push("Past scale limit")}
    let lo=n(&d["test"]["first"],"measured");
    let hi=n(&d["test"]["second"],"measured");
    let extrapolated=warnings.contains(&"Outside tested angles")||hi>0.&&(target<lo.min(hi)-1e-5||target>lo.max(hi)+1e-5);
    let ok=warnings.is_empty();
    json!({"die":d["id"],"name":d["name"],"warnings":warnings,"outsideTestAngles":extrapolated,
        "scale":ok.then_some(scale),"pointer":ok.then_some(pointer)})
}

pub fn preview(doc:&Value,s:&Value,a:&Value)->Result<Value,String>{
    let id=a["tube"].as_str().ok_or("Choose a tube.")?;
    if !crate::extra::valid_id(id)&&!matches!(id,"tt"|"st"|"dt"|"cs"|"ss"|"csL"|"ssL"|"brace"|"fb"|"fbL"){return Err("Select a bendable frame or fork tube.".into())}
    let mut design:Design=serde_json::from_value(doc["design"].clone()).map_err(|e|e.to_string())?;
    let key=if design.g.asymmetric&&!crate::fork::member(id){id}else{id.trim_end_matches('L')};
    let fork=design.fork_build.as_ref().filter(|_|key=="fb");
    let mut picked=fork.map(|f|f.dies()).unwrap_or_default();
    let mut fork_patch=json!({});
    let profile=design.tubes.get_mut(key).ok_or("Missing tube profile.")?;
    let mut order=(0..profile.bends.len().max(picked.len())).collect::<Vec<_>>();
    if order.is_empty(){return Err("This tube has no bends.".into())}
    if fork.is_none()&&profile.mode!="feed"{order.sort_by(|i,j|profile.bends[*i].at.total_cmp(&profile.bends[*j].at))}
    let choices=a["dies"].as_array();
    if choices.is_some_and(|list|list.len()!=order.len()){return Err(format!("Provide {} die IDs ordered from A. Use an empty string to leave a bend unchanged.",order.len()))}
    for (i,index) in order.iter().enumerate(){
        let assigned=if let Some(list)=choices{
            let name=list[i].as_str().ok_or("Use a die ID or an empty string.")?;
            if name.is_empty(){None}else{Some(find(s,name).ok_or("Unknown die. Use list_tooling for IDs.")?)}
        }else if a["useDefaults"]==true{linked(s,key,i)}else{None};
        if let Some(d)=assigned{
            if let Some(f)=fork{
                let lower=f.lower&&i==0;
                fork_patch[if lower{"bendDie"}else{"shoulderDie"}]=d["id"].clone();
                fork_patch[if lower{"bendRadius"}else{"radius"}]=d["radius"].clone();
                picked[i]=d["id"].as_str().unwrap().to_owned();
                continue
            }
            let b=&mut profile.bends[*index];
            b.die=d["id"].as_str().unwrap().into();
            b.radius=n(d,"radius");
        }
    }
    let patch=if fork.is_some(){json!({"forkBuild":fork_patch})}else{json!({"tubes":{(key):{"bends":profile.bends}}})};
    let next=update(doc,&patch)?;
    let solution=solve_doc(&next)?;
    let design:Design=serde_json::from_value(next["design"].clone()).map_err(|e|e.to_string())?;
    if !available(&solution,&design.g,id){return Err("The selected member is not present.".into())}
    let t=&design.tubes[key];
    let m=&solution.tubes[id];
    if m.bends.len()!=order.len(){return Err("A bend was skipped. Fix the layout before using the schedule.".into())}
    let mut options=s["schedule"].clone();
    options["dieClock"]=s["dieClock"].clone();
    for k in ["reverse","lead","extra","fromTips","dieClock","reserve"]{
        if let Some(v)=a.get(k){options[k]=v.clone()}
    }
    let mut run=shop::schedule(m,t,&options)?;
    let mut rows=run["rows"].as_array().unwrap().clone();
    for row in &mut rows {
        let index=row["index"].as_u64().unwrap() as usize;
        let die_id=if fork.is_some(){&picked[index]}else{&t.bends[order[index]].die};
        row["machine"]=if die_id.is_empty(){json!({"status":"Unlinked. Use the design values without calibration."})}
            else if let Some(d)=find(s,die_id){adjusted(d,t,m,&run,row)}
            else{json!({"warnings":["Linked die unavailable. Check workshop sharing."],"die":die_id})};
    }
    run["rows"]=json!(rows);
    Ok(json!({"source":s["source"],"patch":patch,"schedule":run,"issues":solution.issues,"gaps":solution.gaps,
        "note":"Preview only. Machine readings require offcut verification. Stock turns are clockwise positive as seen into the feed end."}))
}

/// Read either the active, calibrated fixture or a temporary, uncalibrated
/// reference. A different coordinate system never inherits shop corrections.
pub fn fixture_preview(doc:&Value,shop:&Value,options:&Value)->Result<Value,String>{
    let mut next=shop.clone();
    if let Some(key)=options.get("system"){
        let system=key.as_str().ok_or("Specify a fixture system.")?;
        let style=workshop::FIXTURES.get(system).ok_or("Unknown fixture system.")?;
        next["jig"]=workshop::BASE["shop"]["jig"].clone();
        next["jig"]["system"]=key.clone();
        if let Some(limits)=style.get("limits"){next["jig"]["range"]=limits.clone();}
        next["source"]=json!("Temporary reference. Scale corrections and tooling are zero. Omit system for the active fixture.");
    }
    for key in ["face","extension","normal"]{
        if let Some(v)=options.get(key){next["jig"][key]=v.clone();}
    }
    workshop::check_jig(&next["jig"])?;
    let mut layout=fixture(doc,&next)?;
    if let Some(measured)=options.get("measurements"){
        let mut query=json!({"doc":doc,"jig":next["jig"],"readings":measured});
        for k in ["stage","levelDatum","freeRear","tolerance","angleTolerance"]{
            if let Some(v)=options.get(k){query[k]=v.clone();}
        }
        layout["study"]=crate::as_built::study(&query)?;
    }
    Ok(layout)
}

pub fn fixture(doc:&Value,s:&Value)->Result<Value,String>{
    let data:Design=serde_json::from_value(doc["design"].clone()).map_err(|e|e.to_string())?;
    let solution=solve_doc(doc)?;
    let (m,p)=(&solution.m,&solution.p);
    let g=&data.g;
    let j=&s["jig"];
    let system=j["system"].as_str().unwrap_or("creator");
    let style=workshop::FIXTURES.get(system).ok_or("Unknown fixture system.")?;
    let vertical=style["mode"]=="head";
    let arm=style["mode"]=="arm";
    let face=match j["face"].as_str(){Some("top")=>m["headLength"],Some("middle")=>m["headLength"]/2.,_=>0.};
    let height=face-n(j,"extension");
    let normal=n(j,"normal");
    let (hx,hy,rx,ry)=if vertical{
        (m["htx"]+normal,m["hty"]+height,m["dax"],m["day"])
    }else{
        let q=p["htBottom"]+crate::math::up(g.head_angle)*height+crate::math::forward(g.head_angle)*normal;
        (q.x,q.y,p["rear"].x,p["rear"].y)
    };
    let mut refs=vec![("htx","H1",hx,"Forward","Back"),("hty","H2",hy,"Up","Down")];
    if !vertical{refs.push(("headAngle","H3",m["headAngle"],"From level","Reverse"));}
    if arm{
        refs.push(("arm","R1",rx.hypot(ry),"Back","Forward"));
        refs.push(("armAngle","R2",ry.atan2(-rx).to_degrees(),"Up","Down"));
    }else{
        refs.push(("dax","R1",-rx,"Back","Forward"));
        refs.push(("day","R2",ry,"Up","Down"));
    }
    refs.push(if vertical{("diff","S1",m["staDiff"],"To head","To rear")}else{("seatAngle","S1",m["seatAngle"],"From level","Reverse")});
    refs.push(("seat","S2",m["jigSeatOffset"],"Forward","Back"));
    let mut rows=vec![];
    let mut warnings=vec![];
    for (key,code,raw,pos,neg) in refs{
        let value=raw+n(j,key);
        let r=&j["range"][key];
        if r["lo"].as_f64().is_some_and(|lo|value<lo-1e-6)||r["hi"].as_f64().is_some_and(|hi|value>hi+1e-6){
            warnings.push(format!("{code} outside scale range"))
        }
        rows.push(json!({"key":key,"code":code,"reference":raw,"correction":n(j,key),"reading":value.abs(),
          "direction":if value.abs()<0.005{"Zero"}else if value>0.{pos}else{neg},"unit":if key=="diff"||key.ends_with("Angle"){"deg"}else{"mm"}}));
    }
    if let Some(max)=style["maxHead"].as_f64(){
        if m["headLength"]>max+1e-6{warnings.push(format!("Head tube exceeds {max} mm cone spacing"));}
    }
    let blank=if n(j,"raw")>0.{n(j,"raw")}else{g.bb_width};
    let allowance=(blank-g.bb_width)/2.;
    if allowance< -0.0001{warnings.push("Shell is below finished width".into())}
    let bare=j["bare"]==true;
    let opening=if !bare{g.hub_width}else if n(j,"measured")>0.{n(j,"measured")}else{m["bareFrameMin"]};
    let left=g.hub_width/2.-n(j,"left");
    let right=opening-g.hub_width/2.-n(j,"right");
    if left.min(right)<=0.{warnings.push("Inserts reach or pass the centerline".into())}
    if bare&&matches!(g.hanger.as_str(),"udh"|"full")&&(opening<m["bareFrameMin"]-0.001||opening>m["bareFrameMax"]+0.001){
        warnings.push("Bare opening outside UDH drawing range".into())
    }
    let spacer=if n(j,"adapter")>0.{Some((n(j,"adapter")-blank)/2.)}else{None};
    let shim=j["shim"].as_f64().unwrap_or(0.25);
    let count=spacer.map(|d|((d+1e-6)/shim).floor().max(0.) as u32);
    if let Some(d)=spacer{
        if d< -0.0001{warnings.push("Adapter is narrower than the blank".into())}
        if d-shim*count.unwrap() as f64>0.0001{warnings.push("Exact spacer stack needs another thickness".into())}
    }
    Ok(json!({"source":s["source"],"jig":j["name"],"orientation":if j["mirror"]==true{"Drive side in"}else{"Drive side out"},
      "system":system,"fixture":style["name"],"reference":style["hint"],"axes":if vertical{"Head axis vertical"}else{"Level X/Y"},
      "points":{"unit":"mm","origin":"BB center, +X forward, +Y up. R1 reads back or along the arm.","head":[hx,hy],"rear":[rx,ry],"diagonal":(hx-rx).hypot(hy-ry)},
      "extension":n(j,"extension"),"normal":n(j,"normal"),"face":j["face"],"readings":rows,"shell":{"blank":blank,"allowancePerSide":allowance,"spacerPerSide":spacer,"shim":shim,"shimsPerSide":count},
      "axle":{"bare":bare,"opening":opening,"nonDrive":left,"drive":right,"span":left+right,"midpointZ":(right-left)/2.},
      "warnings":warnings}))
}
