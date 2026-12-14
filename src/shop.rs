//! Developed neutral-axis feeds. Positive clock angles are clockwise when
//! looking from the first end into the tube. A stationary die requires the
//! inverse motion of the change of bend plane.
use crate::{form::phase, math::*, model::{Member,Profile}};
use serde_json::{Value,json};

pub fn schedule(m:&Member,t:&Profile,opts:&Value)->Result<Value,String>{
    let reverse=opts["reverse"].as_bool().unwrap_or(false);
    let die=opts["dieClock"].as_f64().unwrap_or(0.).rem_euclid(360.);
    let tips=opts["fromTips"].as_bool().unwrap_or(false);
    // The two fixed shells have no feed stock. Use their finished widths.
    let shell=matches!(m.id.as_str(),"bb"|"ht");
    let lead=if shell{0.}else{opts["lead"].as_f64().unwrap_or(0.)};
    let extra=if shell{0.}else{opts["extra"].as_f64().unwrap_or(0.)};
    if !(0.0..=2000.).contains(&lead)||!(0.0..=2000.).contains(&extra){return Err("Allowances must be between 0 and 2000 mm.".into())}
    if !m.form_ok{return Err("Resolve overlapping or missing bends before using this schedule.".into())}
    if tips&&!m.pattern_ok{return Err("An end has no verified wrap. Measure from the joint datum instead.".into())}
    let (from_tip,to_tip)=if reverse{(m.trim_b,m.trim_a)}else{(m.trim_a,m.trim_b)};
    let (trim,end_trim)=if tips{(from_tip,to_tip)}else{(0.,0.)};
    // The joint center is a layout datum. A real blank must cover the
    // finished tips at BOTH ends. A longer allowance already includes that
    // material. Never double count it or change the saved shop preference.
    let (requested_lead,requested_extra)=(lead,extra);
    let extend=|allowance:f64,tip:f64|{
        if tips||allowance+tip>=-1e-7{allowance}
        else{(-tip*100.-1e-8).ceil()/100.}
    };
    let lead=extend(lead,from_tip);
    let extra=extend(extra,to_tip);
    let offset=lead-trim;
    let tail=extra-end_trim;
    let total=m.length+offset+tail;
    let (tip_a,tip_b)=if reverse{(tail+to_tip,offset+from_tip)}else{(offset+from_tip,tail+to_tip)};
    let provisional=!m.pattern_ok||m.blank<=0.;
    let margin=opts["reserve"].as_f64().unwrap_or(0.);
    if !(0.0..=500.).contains(&margin){return Err("Choose a full-wall reserve from 0 to 500 mm.".into())}
    let placement=(!provisional&&!shell).then(||crate::stock::placement(m,t,tip_a,tip_b,margin));
    let crop_warning=t.raw_butts&&!provisional&&
        (tip_a>m.stock_plan.crop_a+1e-6||tip_b>m.stock_plan.crop_b+1e-6);
    let mut rows=vec![];let mut last=0.;
    let mut last_normal:Option<V>=None;
    // Follow a line on the unbent tube through each bend without twisting.
    // The upper mark at the far miter is referenced to the bike and may
    // differ from this transported stripe on a compound bend.
    let sign=if reverse{-1.}else{1.};
    let mut stripe=None;
    let mut far=0.;
    for i in 0..m.bends.len(){
        let index=if reverse{m.bends.len()-1-i}else{i};
        let b=&m.bends[index];
        let start=if reverse{b.end}else{b.start};
        let end=if reverse{b.start}else{b.end};
        let dir=(b.corner-start).norm();
        let normal=(b.center-start).norm();
        let mark=crate::fork::stripe(&m.id,dir*sign,m.fork_angle);
        if mark.is_none()&&dir.perp().len()<1e-7{return Err("A transverse tangent has no top stripe reference.".into())}
        let datum=mark.unwrap_or_else(||dir.perp().norm()*sign);
        let line=stripe.unwrap_or(datum);
        let blank_clock=phase(dir,line,normal).rem_euclid(360.);
        let stripe_clock=(die-blank_clock).rem_euclid(360.);
        let out=(end-b.corner).norm();
        let carried=crate::form::rotate(line,dir.cross(normal).norm(),b.turn.to_radians());
        stripe=Some(carried);
        if i+1==m.bends.len(){
            let last=crate::fork::stripe(&m.id,out*sign,m.fork_angle);
            if last.is_none()&&out.perp().len()<1e-7{return Err("The far end is transverse. Check stripe orientation in the fixture.".into())}
            far=phase(-out,carried,last.unwrap_or_else(||out.perp().norm()*sign));
        }
        let clock=phase(dir,datum,normal).rem_euclid(360.);
        let rotation=last_normal.map_or(0.,|prev|phase(dir,prev,normal));
        let roll=if rotation.abs()<1e-5{0.}else if rotation.abs()>179.9999{180.}else{-rotation};
        let stock_turn=if i>0{roll}else if stripe_clock>180.{stripe_clock-360.}else{stripe_clock};
        let run=if reverse{m.length-b.run-b.arc}else{b.run};
        let mark=run+offset;
        let feed=mark-last;
        if feed< -1e-4{return Err("There is no straight lead before the first bend. Adjust the datum or allowance.".into())}
        let finish=mark+b.arc;
        rows.push(json!({"i":i+1,"index":index,"feed":feed.max(0.),"mark":mark,"finish":finish,"arc":b.arc,
            "radius":b.radius,"turn":b.turn,"plane":rotation,"roll":roll,"clock":clock,
            "blankClock":blank_clock,"stockTurn":stock_turn,"stripeClock":stripe_clock,
            "start":start,"end":end,"center":b.center,"corner":b.corner,
            "display":if i==0{"Index"}else if roll.abs()<1e-5{"Hold"}else if roll.abs()==180.{"Flip"}else if roll>0.{"CW"}else{"CCW"}}));
        last=finish;
        last_normal=Some((b.center-end).norm());
    }
    if total-last< -1e-4{return Err("The last bend runs past the cut.".into())}
    Ok(json!({"id":m.id,"from":if reverse{"B"}else{"A"},"to":if reverse{"A"}else{"B"},
        "developed":m.length,"chord":m.chord,"cutLength":(!provisional).then(||if shell{total}else{(total*100.-1e-6).ceil()/100.}),"total":total,"reverse":reverse,"dieClock":die,"farEndRoll":far,"trim":trim,"endTrim":end_trim,
        "requestedLead":requested_lead,"requestedExtra":requested_extra,"provisional":provisional,"placement":placement,
        "tipAFromEdge":(!provisional).then_some(tip_a),"tipBFromEdge":(!provisional).then_some(tip_b),"cropWarning":crop_warning,
        "lead":lead,"extra":extra,"fromTips":tips,"remaining":(total-last).max(0.),"rows":rows,
        "stockWarning":t.stock>0.&&t.stock-t.loss<total-1e-6}))
}
pub fn schedules(d:&crate::model::Design,s:&crate::model::Solved,opts:&Value)->Value{
    let mut list=json!({});
    for (id,m) in &s.tubes{
        if !crate::project::available(s,&d.g,id){continue}
        let t=if id.ends_with('L')&&!d.g.asymmetric{&d.tubes[&id[..2]]}else{d.tubes.get(id).unwrap_or_else(||&d.tubes[&id[..2]])};
        list[id]=schedule(m,t,opts).unwrap_or_else(|e|json!({"id":id,"error":e}))
    }
    list
}

