//! Developed neutral-axis feeds. Positive clock angles are clockwise when
//! looking from the first end into the tube. A stationary die requires the
//! inverse motion of the change of bend plane.
use crate::{form::phase, math::*, model::{Member,Profile}};
use serde_json::{Value,json};

pub fn schedule(m:&Member,t:&Profile,opts:&Value)->Result<Value,String>{
    let reverse=opts["reverse"].as_bool().unwrap_or(false);
    let die=opts["dieClock"].as_f64().unwrap_or(0.).rem_euclid(360.);
    let tips=opts["fromTips"].as_bool().unwrap_or(false);
    let lead=opts["lead"].as_f64().unwrap_or(0.);
    let extra=opts["extra"].as_f64().unwrap_or(0.);
    if !(0.0..=2000.).contains(&lead)||!(0.0..=2000.).contains(&extra){return Err("Allowances must be between 0 and 2000 mm.".into())}
    if !m.form_ok{return Err("Resolve overlapping or missing bends before using this schedule.".into())}
    if tips&&!m.pattern_ok{return Err("An end has no verified wrap. Measure from the joint datum instead.".into())}
    let trim=if !tips{0.}else if reverse{m.trim_b}else{m.trim_a};
    let end_trim=if !tips{0.}else if reverse{m.trim_a}else{m.trim_b};
    let offset=lead-trim;
    let total=m.length+offset+extra-end_trim;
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
        if dir.perp().len()<1e-7{return Err("A transverse tangent has no top stripe reference.".into())}
        let datum=dir.perp().norm()*sign;
        let line=stripe.unwrap_or(datum);
        let blank_clock=phase(dir,line,normal).rem_euclid(360.);
        let stripe_clock=(die-blank_clock).rem_euclid(360.);
        let out=(end-b.corner).norm();
        let carried=crate::form::rotate(line,dir.cross(normal).norm(),b.turn.to_radians());
        stripe=Some(carried);
        if i+1==m.bends.len(){
            if out.perp().len()<1e-7{return Err("The far end is transverse. Check stripe orientation in the fixture.".into())}
            far=phase(-out,carried,out.perp().norm()*sign);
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
        "developed":m.length,"chord":m.chord,"total":total,"reverse":reverse,"dieClock":die,"farEndRoll":far,"trim":trim,"endTrim":end_trim,
        "lead":lead,"extra":extra,"fromTips":tips,"remaining":(total-last).max(0.),"rows":rows,
        "stockWarning":t.stock>0.&&t.stock-t.loss<total}))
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

