//! Component envelope and compatibility checks. Values are for layout and
//! deliberately separate hub OLD from the bare hangerless interface.
use crate::{model::{Design,Solved},math::*,form::rotate};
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
    if (eagle||dh)&&g.hanger!="full"{
        out.warn("parts","Transmission uses the hangerless interface in Full Mount configuration. Check the hanger selection.")
    }
    if eagle{
        if out.m["chainstay"]<425.{out.warn("cs","Rear center is below the 425 mm Eagle Transmission MTB design reference. Verify the exact drivetrain.")}
        if !(52.0..=55.0).contains(&g.chain_line)||(old==142.&&g.chain_line!=52.)||(old==157.&&g.chain_line!=55.){
            out.warn("parts","Review the T-Type MTB chainline for this rear hub width. Check the actual chainring and spindle combination.")
        }
    }
    if dh&&(g.chain_line!=56.5||![148.,157.].contains(&old)){
        out.warn("parts","Check DH Transmission chainline and hub width against the current frame drawing.")
    }
    if g.fork_hub>0.&&(g.front_hub!=g.fork_hub||g.front_axle!=g.fork_axle){
        out.error("fork",format!("The selected fork expects {} × {} mm front hardware.",g.fork_hub,g.fork_axle))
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
            let rise=(dia-base)/2.;
            out.set(&format!("{end}RotorRise"),rise);
            if mount=="Post mount"&&rise<0.{out.warn("parts",format!("The {end} rotor is smaller than its native post mount."))}
        }
    }
    let ht=&d.tubes["ht"];
    if g.headset!="Custom"&&(ht.h<g.lower_bore+1.||ht.h2<g.upper_bore+1.){
        out.warn("ht","Head tube OD does not leave room for the selected bearing bores. Check the end profiles.")
    }
    let shown=out.m["postShown"];
    let shim=if g.post_type=="dropper"{g.post_shim}else{0.};
    let depth=out.m["postInsertion"]-shim;
    out.set("postInsertion",depth);
    let st=&out.tubes["st"];
    let seat_limit=st.bends.last().map_or(st.length,|b|st.length-b.run-b.arc);
    let avail=if g.post_clear_depth>0.{seat_limit.min(g.post_clear_depth)}else{seat_limit};
    let extra=shown-g.seat_collar_lip-(g.post_travel-shim)-g.post_stack;
    out.set("straightSeatDepth",seat_limit);out.set("postAvailable",avail);
    out.set("postMargin",avail-depth-g.post_allowance);out.set("postMinimumMargin",depth-g.post_minimum);
    out.set("dropperExtension",extra);
    out.set("rideRailHeight",shown-g.seat_collar_lip);
    out.set("maxDrop",shown-g.seat_collar_lip-g.post_stack);
    if g.post_type=="dropper"{
        if g.post_travel<=0.||shim<0.||shim>=g.post_travel{out.error("fit","Check dropper travel and travel reduction.")}
        if extra< -0.01{out.error("fit",format!("Dropper collar would sit below the seat clamp by {}.",reported(-extra)))}
        if depth+g.post_allowance>avail+0.01{out.error("fit",format!("Post and routing need {} more insertion depth.",reported(depth+g.post_allowance-avail)))}
        if depth<g.post_minimum-0.01{out.warn("fit",format!("Insertion is {} below the chosen minimum.",reported(g.post_minimum-depth)))}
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

