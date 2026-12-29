//! Component envelope and compatibility checks. Values are for layout and
//! deliberately separate hub OLD from the bare hangerless interface.
use crate::{model::{Design,Solved},math::*,form::rotate};
fn drive_checks(d:&Design,out:&mut Solved){
    let g=&d.g;
    let geared=g.bb_present&&g.drive=="derailleur";
    let full=matches!(g.derailleur.as_str(),"Eagle Transmission"|"DH Transmission"|"XPLR Full Mount");
    if geared{
        if full&&g.hanger!="full"{
            out.warn("parts","This derailleur needs a UDH frame in Full Mount configuration. Check the rear interface.")
        }else if !full&&g.derailleur!="None"&&matches!(g.hanger.as_str(),"full"|"fixed"){
            out.warn("parts","This derailleur needs a hanger. Fit the UDH on a UDH frame or select the actual hanger.")
        }
        if g.shift_control=="none"{out.warn("parts","Select the shift connection for the rear derailleur.")}
        if g.derailleur=="XPLR Full Mount"{
            let len=out.m["chainstay"];
            if !((g.chain_line==47.5&&len>=415.)||(g.chain_line==45.&&len>=405.)){
                out.warn("parts","Review RED XPLR rear center. SRAM specifies at least 415 mm at 47.5 mm chainline, with a 45 mm option down to 405 mm.")
            }
        }
        if !g.mech_model.is_empty(){
            let expected=crate::project::CATALOG["gearing"].as_array().unwrap().iter().map(|p|&p["g"]).find(|s|s["mechModel"]==g.mech_model);
            if let Some(p)=expected{
                if p["shiftControl"]!=g.shift_control||p["derailleur"]!=g.derailleur{
                    out.warn("parts",format!("Check {} against the chosen shifting method and mount.",g.mech_model))
                }
                if p["gearCount"].as_f64()!=Some(g.gear_count)||p["smallCog"].as_f64()!=Some(g.small_cog)||p["bigCog"].as_f64()!=Some(g.big_cog)||p["freehub"]!=g.freehub{
                    out.warn("parts",format!("{} differs from its {}-speed {}–{}T {} pairing. Confirm the cassette, driver and cage.",g.mech_model,p["gearCount"],p["smallCog"],p["bigCog"],p["freehub"].as_str().unwrap_or("")))
                }
                let multi=g.ring2>0.||g.ring3>0.;
                if (g.mech_model=="Ultegra R8150")!=multi{
                    out.warn("parts",format!("Check front ring count. This {} pairing uses {}.",g.mech_model,if multi{"a single ring"}else{"two rings"}))
                }
            }
        }
    }
    let mut active=0;
    let mut first=None;
    for (i,p) in d.routes.iter().enumerate(){
        if p.service=="shift"&&p.enabled{active+=1;first.get_or_insert(i+1);}
    }
    out.set("shiftFittings",active as f64);
    if let Some(i)=first{
        if !geared||g.shift_control=="wireless"{
            out.flag("warning","parts",&format!("fitting/{i}"),format!("{} uses no rear shift line. Review {} active shift fitting{} before marking. Locations are still saved.",if geared{"Wireless shifting"}else{"Single-cog drive"},active,if active==1{""}else{"s"}))
        }
    }
}
fn reported(v:f64)->String{format!("{v:.1} mm")}
pub fn evaluate(d:&Design,out:&mut Solved){
    let g=&d.g;
    let swept=g.bar_method=="sweep"&&g.bar_style!="drop";
    if swept{
        if g.bar_width>g.bar_stock+0.001{out.error("cockpit","Cut width exceeds the selected bar blank.")}
        if g.bar_width<g.bar_min_width{out.error("cockpit",format!("Use at least {} mm for this handlebar. Check the trim marks.",g.bar_min_width))}
        if g.bar_clamp_max>0.&&g.stem_face>g.bar_clamp_max{out.error("cockpit","The stem exceeds the maximum clamp width for this bar.")}
    }
    if (g.bar_clamp-g.stem_clamp).abs()>0.05{out.error("cockpit","Bar and stem clamp diameters differ. Check both components.")}
    let cut=if swept{(g.bar_stock-g.bar_width)/2.}else{0.};
    out.set("barCutEach",cut);
    let end=if swept{out.p["bar"]+rotate(crate::solve::bar_end(g,0.),Z,g.bar_angle.to_radians())}else{out.p["hands"]};
    out.pt("barEnd",end);
    out.set("gripX",out.p["hands"].x);out.set("gripY",out.p["hands"].y);
    out.set("gripSpan",if g.bar_style=="drop"{g.bar_width}else{g.bar_width-g.grip_width});
    let hangerless=matches!(g.hanger.as_str(),"udh"|"full");
    let old=g.hub_width;
    let bare=old+if hangerless{7.}else{0.};
    out.set("hubOLD",old);
    out.set("bareFrameMin",bare);out.set("bareFrameMax",bare+if hangerless{3.}else{0.});
    if hangerless{
        out.set("udhAxleL1",g.non_drive_face+old+17.);
        out.set("udhAxleL2Min",g.non_drive_face+old+2.);
        if ![142.,148.,157.].contains(&old)||g.rear_axle!=12.||g.axle_thread!=1.{
            out.error("parts","The modeled UDH interface calls for 142, 148 or 157 mm hub spacing and M12 × 1.0. Check the dropout and axle.")
        }
    }
    let eagle=g.derailleur=="Eagle Transmission";
    let dh=g.derailleur=="DH Transmission";
    drive_checks(d,out);
    if g.bb_present&&eagle&&g.drive=="derailleur"{
        if out.m["chainstay"]<425.{out.warn("cs","Rear center is below the 425 mm Eagle Transmission MTB design reference. Verify the exact drivetrain.")}
        if !(52.0..=55.0).contains(&g.chain_line)||(old==142.&&g.chain_line!=52.)||(old==157.&&g.chain_line!=55.){
            out.warn("parts","Review the T-Type MTB chainline for this rear hub width. Check the actual chainring and spindle combination.")
        }
    }
    if g.bb_present&&dh&&g.drive=="derailleur"&&(g.chain_line!=56.5||![148.,157.].contains(&old)){
        out.warn("parts","Check DH Transmission chainline and hub width against the current frame drawing.")
    }
    if g.fork_bsd>0.&&g.front_bsd>0.&&g.fork_bsd!=g.front_bsd{
        out.warn("fork",format!("Wheel size differs from the selected fork drawing ({} mm bead seat). Confirm wheel compatibility.",g.fork_bsd))
    }
    if g.fork_model=="fox40"{
        let stack=out.m["headLength"]+g.upper_stack+g.lower_stack;
        out.set("forkHeadStack",stack);
        if !(106.8..=146.5).contains(&stack){out.error("fork",format!("Head tube and headset stack is {stack:.1} mm. FOX 40 drawing range is 106.8–146.5 mm with the drop crown."))}
        else if stack>130.{out.warn("fork","The FOX 40 stack exceeds the 130 mm flat crown limit. Verify the drop crown and actual position.")}
        if (g.crown_race-30.).abs()>0.25{out.warn("fork","Check the FOX 40 straight steerer and crown seat. A tapered headset needs an appropriate reducing race.")}
    }
    if g.fork_model.starts_with("fox")&&g.fork_type=="suspension"&&out.m.get("crownGap").is_some_and(|&gap|gap<6.&&gap>=g.min_gap){
        out.warn("fork","Estimated tire-to-crown clearance is under 6 mm. Verify full compression with the actual tire and fork.")
    }
    if g.fork_hub>0.&&(g.front_hub!=g.fork_hub||g.front_axle!=g.fork_axle){
        out.error("fork",format!("The selected fork expects a {} × {} mm front hub (axle × spacing).",g.fork_axle,g.fork_hub))
    }
    if g.fork_max_diameter>0. && g.front_dia>g.fork_max_diameter{
        out.error("fork",format!("Front tire OD exceeds the fork limit of {} mm.",g.fork_max_diameter))
    }
    if g.fork_max_width>0. && g.front_tire>g.fork_max_width{
        out.error("fork",format!("Front tire width exceeds the fork limit of {} mm.",g.fork_max_width))
    }
    if g.brakes=="disc"{
        if g.front_rotor<g.fork_min_brake || g.fork_max_brake>0.&&g.front_rotor>g.fork_max_brake{
            out.error("fork",format!("Front rotor outside the selected fork range of {}–{} mm.",g.fork_min_brake,g.fork_max_brake))
        }
        for (end,dia,base,mount) in [("front",g.front_rotor,g.front_native_rotor,&g.front_brake_mount),("rear",g.rear_rotor,g.rear_native_rotor,&g.rear_brake_mount)]{
            if dia<=0.{ continue }
            let rise=(dia-base)/2.;
            out.set(&format!("{end}RotorRise"),rise);
            if mount=="Post mount"&&rise<0.{out.warn("parts",format!("The {end} rotor is smaller than its native post mount."))}
        }
    }
    let ht=&d.tubes["ht"];
    if g.headset!="Custom"&&(ht.h<g.lower_bore+1.||ht.h2<g.upper_bore+1.){
        out.warn("ht","Head tube OD does not leave room for the selected bearing bores. Check the end profiles.")
    }
    if g.saddle_rails&&g.saddle_limits{
        let room=(g.saddle_shift-g.saddle_min_slide).min(g.saddle_max_slide-g.saddle_shift);
        out.set("railRemaining",room);
        if room< -1e-7{out.flag("error","fit","saddle",format!("Saddle rail position is {} outside the marked range.",reported(-room)));}
    }
    let shown=out.m["postShown"];
    let shim=if g.post_type=="dropper"{g.post_shim}else{0.};
    let depth=out.m["postInsertion"]-shim;
    out.set("postInsertion",depth);
    let st=&out.tubes["st"];
    let seat_limit=if st.form_ok{
        st.bends.last().map_or((st.length-st.stock_plan.deep_a.max(0.)).max(0.),|b|st.length-b.run-b.arc)
    }else{0.};
    let st_profile=&d.tubes["st"];
    let bore=st_profile.h2.min(st_profile.w2)-st.stock_plan.at_b*2.;
    out.set("nominalSeatBore",bore);
    if g.seat_bore>0.&&(g.seat_bore-g.post_dia).abs()>0.05{out.warn("st","The specified finished bore and seatpost diameter differ. Verify the fit or selected shim.")} 
    let avail=if g.post_clear_depth>0.{seat_limit.min(g.post_clear_depth)}else{seat_limit};
    let avail=avail.min(out.m.get("bossStop").copied().unwrap_or(f64::INFINITY));
    let avail=avail.min(out.m.get("fittingStop").copied().unwrap_or(f64::INFINITY));
    if g.post_type!="dropper"&&depth+g.post_allowance>avail+0.01&&out.m.get("fittingStop")==Some(&avail){
        out.flag("error","fit","post",format!("Seatpost reaches a cable port or fitting by {}. Check the internal projection.",reported(depth+g.post_allowance-avail)));
    }
    if g.post_type!="dropper"&&depth+g.post_allowance>avail+0.01&&out.m.get("bossStop")==Some(&avail){
        out.flag("error","fit","post",format!("Seatpost reaches a boss by {}. Check the actual internal projection.",reported(depth+g.post_allowance-avail)));
    }
    let extra=shown-g.seat_collar_lip-(g.post_travel-shim)-g.post_stack;
    out.set("straightSeatDepth",seat_limit);out.set("postAvailable",avail);
    out.set("postMargin",avail-depth-g.post_allowance);out.set("postMinimumMargin",depth-g.post_minimum.max(g.frame_minimum));
    out.set("postBelowClamp",depth+g.seat_collar_lip);
    out.set("clampClearance",avail+g.seat_collar_lip);
    out.set("dropperExtension",extra);
    out.set("rideRailHeight",shown-g.seat_collar_lip);
    out.set("maxDrop",shown-g.seat_collar_lip-g.post_stack);
    if g.post_type=="dropper"{
        if g.post_travel<=0.||shim<0.||shim>=g.post_travel{out.flag("error","fit","post","Check dropper travel and travel reduction.")}
        if extra< -0.01{out.flag("error","fit","post",format!("Dropper collar would sit below the seat clamp by {}.",reported(-extra)))}
        if depth+g.post_allowance>avail+0.01{out.flag("error","fit","post",format!("Post and routing need {} more insertion depth.",reported(depth+g.post_allowance-avail)))}
        if depth<g.post_minimum.max(g.frame_minimum)-0.01{out.flag("warning","fit","post",format!("Insertion is {} below the chosen minimum.",reported(g.post_minimum.max(g.frame_minimum)-depth)))}
    }
    let us=up(out.m["seatAngle"]);
    let post=out.p["post"];let saddle=out.p["saddle"];
    out.pt("postEnd",post-us*(g.post_length-shim));
    out.pt("dropSaddle",saddle-us*(g.post_travel-shim).max(0.));
    out.pt("dropCollar",post-us*(g.post_travel-shim+g.post_stack));
    out.pt("postLimit",out.p["stTop"]-us*avail);
    let reach_eps=(out.p["rear"].y-out.p["front"].y).abs();
    let sag=if g.fork_type=="suspension"{g.sag}else{0.};
    let travel=if g.fork_type=="suspension"{g.travel}else{0.};
    let rear=out.p["rear"];let rr=g.rear_dia/2.;let fr=g.front_dia/2.;
    for (prefix,compression) in [("unloaded",0.),("sagged",sag),("bottomOut",travel)]{
        let front=out.p["front"]+up(g.head_angle)*(compression-sag);
        let v=front-rear;
        if reach_eps>=v.len(){out.warn("fork","Wheel contact geometry is inconsistent. Check travel and rim sizes.");continue}
        let rotation=((fr-rr)/v.len()).clamp(-1.,1.).asin()-v.y.atan2(v.x);
        let pt=|p:V|rotate(p,Z,rotation);
        let wheelbase=pt(v).x;
        let angle=g.head_angle-rotation.to_degrees();
        let trail=(fr*cos(angle)-g.rake)/sin(angle).max(0.01);
        let bb=rr-pt(rear).y;
        let ht=pt(out.p["htTop"]);
        for (key,n) in [
            ("Pitch",rotation.to_degrees()),("Wheelbase",wheelbase),("HeadAngle",angle),("SeatAngle",out.m["seatAngle"]-rotation.to_degrees()),
            ("BbHeight",bb),("PedalGround",bb-g.crank-g.pedal_stack),("Trail",trail),("Reach",ht.x),("Stack",ht.y)
        ]{out.set(&format!("{prefix}{key}"),n)}
        out.pt(&format!("{prefix}Axle"),front);
    }
    if g.fork_type=="suspension"&&g.travel>=out.m["forkAxial"]{out.error("fork","Travel is greater than the fork's axial height.")}
}



/// Return every chart row and shim, including the reason a length is out.
/// "Insertion" is measured below the top of the tube. Clamp height is
/// reported independently for a tape measurement at the assembled collar.
pub fn compare_posts(d:&Design,s:&Solved,diameter:f64)->Result<serde_json::Value,String>{
    use serde_json::json;
    // Every V3 option in the catalog uses a zero-offset clamp. Solve that
    // configuration once so the trial uses the same datum as applying it.
    let previous=s;
    let mut trial=d.clone();
    trial.g.post_setback=0.;
    let measured=if d.g.saddle_rails&&d.g.post_setback!=0.{Some(crate::solve::solve(&trial)?)}else{None};
    let s=measured.as_ref().unwrap_or(previous);
    let g=&d.g;
    let shown=s.m["postShown"];
    let available=s.m["postAvailable"];
    let bore=if g.seat_bore>0.{g.seat_bore}else{s.m["nominalSeatBore"]};
    let mut rows=vec![];
    let mut best=(0.,0.,String::new());
    for item in crate::project::CATALOG["post"].as_array().unwrap(){
        let id=item["id"].as_str().unwrap_or("");
        if !id.starts_with("v3-"){continue}
        let number=|k:&str|item["g"][k].as_f64().unwrap_or(0.);
        let od=number("postDia");
        if (od-diameter).abs()>0.01{continue}
        let travel=number("postTravel");
        let post_min=number("postMinimum");
        let minimum=post_min.max(g.frame_minimum);
        let stack=number("postStack");
        let length=number("postLength");
        for shim in [0.,10.,20.]{
            let drop=travel-shim;
            let insertion=length-shim-shown;
            let collar=shown-drop-stack-g.seat_collar_lip;
            let reserve=available-insertion-g.post_allowance;
            let min_room=insertion-minimum;
            let mut reasons=vec![];
            if !s.tubes["st"].form_ok{reasons.push("Seat tube bends need review".to_owned());}
            if od>bore+0.05||g.seat_bore>0.&&(bore-od).abs()>0.05{reasons.push("Check bore".into())}
            if collar< -0.01{reasons.push(format!("Height short {:.1}",-collar))}
            if min_room< -0.01{reasons.push(format!("Insert {:.1} more",-min_room))}
            if reserve< -0.01{reasons.push(format!("Depth short {:.1}",-reserve))}
            if reasons.is_empty()&&(drop>best.0||drop==best.0&&shim<best.1){best=(drop,shim,id.to_owned())}
            rows.push(json!({"id":id,"od":od,"travel":travel,"shim":shim,"drop":drop,"length":length,
                "stack":stack,"insertion":insertion,"belowClamp":insertion+g.seat_collar_lip,"minimum":minimum,
                "collar":collar,"reserve":reserve,"minRoom":min_room,"reasons":reasons}));
        }
    }
    if rows.is_empty(){return Err("Pick a listed V3 post diameter.".into())}
    Ok(json!({"rows":rows,"best":best.2,"bestShim":best.1,"travel":best.0,"clampToRails":shown-g.seat_collar_lip,
        "saddleDeltaX":s.m["saddleX"]-previous.m["saddleX"],"saddleDeltaY":s.m["saddleY"]-previous.m["saddleY"],
        "seatDelta":s.m["seatAngle"]-previous.m["seatAngle"],"reachDelta":s.m["reach"]-previous.m["reach"],"tubeDepth":available,"bore":bore,"measuredBore":g.seat_bore>0.,"routing":g.post_allowance,
        "note":"All dimensions in mm. Compare against the actual bore, post, routing, minimums and insertion limit before ordering. A blank best ID means none matched."}))
}



/// Hold every welded member fixed. Replace only the wheels and the rigid or
/// telescoping fork, then pitch around the rear axle to regain two contacts.
/// Mixed diameters use the exact common tangent of the two tire circles.
pub fn travel_curve(d:&Design,s:&Solved,options:&serde_json::Value)->Result<serde_json::Value,String>{
    use serde_json::json;
    let g=&d.g;
    let get=|name:&str,default:f64|->Result<f64,String>{
        if let Some(n)=options.get(name){
            n.as_f64().filter(|v|v.is_finite()&&v.abs()<5000.).ok_or_else(||format!("Invalid value for {name}."))
        }else{Ok(default)}
    };
    let ac=get("ac",s.m["forkAC"])?;
    let rake=get("rake",g.rake)?;
    let crown_depth=get("crownDepth",g.crown_depth)?;
    let suspended=g.fork_type=="suspension";
    let travel=get("travel",if suspended{g.travel}else{0.})?;
    let sag=get("sag",if suspended{g.sag}else{0.})?;
    let fr=get("frontDia",g.front_dia)?/2.;
    let rr=get("rearDia",g.rear_dia)?/2.;
    let steps=get("steps",10.)?.round().clamp(1.,200.) as usize;
    let axial=leg(ac,rake);
    if !(ac>rake.abs()&&travel>=0.&&sag>=0.&&sag<=travel&&travel<axial&&fr>0.&&rr>0.&&crown_depth>=0.){
        return Err("Check axle-to-crown length, offset, tire diameters, crown, travel and sag.".into())
    }
    let rear=s.p["rear"];
    let crown=s.p["crown"];
    let slider=up(g.head_angle);
    let front=crown-slider*axial+forward(g.head_angle)*rake;
    let at=|compression:f64|->Result<serde_json::Value,String>{
        let axle=front+slider*compression;
        let v=axle-rear;
        if v.x<1.||v.len()<=(fr-rr).abs(){return Err("Wheel sizes or fork length prevent a level rolling position.".into())}
        let rotation=((fr-rr)/v.len()).clamp(-1.,1.).asin()-v.y.atan2(v.x);
        let r=|p:V|rotate(p,Z,rotation);
        let head=g.head_angle-rotation.to_degrees();
        if sin(head).abs()<0.001{return Err("Steerer is too close to horizontal.".into())}
        let trail=(fr*cos(head)-rake)/sin(head);
        let bb=rr-r(rear).y;
        let ht=r(s.p["htTop"]);
        let grip=r(s.p["hands"]);
        let saddle=r(s.p["saddle"]);
        let (gap,closest)=crate::solve::closest_section(&s.tubes["dt"],axle);
        let (seat_gap,_)=crate::solve::closest_section(&s.tubes["st"],rear);
        Ok(json!({
            "compression":compression, "percent":if travel>0.{compression*100./travel}else{0.},
            "axle":axle, "closest":closest, "pitch":rotation.to_degrees(),
            "headAngle":head,"seatAngle":s.m["seatAngle"]-rotation.to_degrees(),
            "bbHeight":bb, "pedalGround":bb-g.crank-g.pedal_stack,
            "drop":r(rear).y,"wheelbase":r(v).x,"trail":trail,
            "reach":ht.x,"stack":ht.y,"gripX":grip.x,"gripY":grip.y,"saddleY":saddle.y,
            "frontCenter":axle.len(),"axleToCrown":axle.distance(crown),
            "frontGap":if g.down_present{Some(gap-fr)}else{None},
            "crownGap":axle.distance(crown)-fr-crown_depth,"seatGap":seat_gap-rr,"shellGap":if g.bb_present{Some(rear.len()-s.tubes["bb"].stations[0].h/2.-rr)}else{None}
        }))
    };
    let rows:Vec<_>=(0..=if travel>0.{steps}else{0}).map(|i|at(travel*i as f64/steps as f64)).collect::<Result<_,_>>()?;
    let min_gap=rows.iter().min_by(|a,b|a["frontGap"].as_f64().unwrap_or(0.).total_cmp(&b["frontGap"].as_f64().unwrap_or(0.)));
    Ok(json!({"ac":ac,"rake":rake,"travel":travel,"sag":sag,"crownDepth":crown_depth,"frontDia":2.*fr,"rearDia":2.*rr,
        "extended":rows.first(),"sagged":at(sag)?,"bottom":rows.last(),"minGap":min_gap,
        "rows":rows,"note":"Fixed frame, rigid rear end, round tires and axial fork. Planar estimates. Check full envelopes, fit and component limits separately."}))
}

