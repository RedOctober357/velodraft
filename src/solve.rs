//! Constraint solution in the bottom-bracket frame.
use crate::{form::*,math::*,model::*,miter};
use std::f64::consts::PI;

pub fn bar_end(g:&Geometry,inset:f64)->V{
    let half=g.bar_width/2.-inset;
    let back=(half-g.bar_straight).max(0.)*g.bar_sweep.to_radians().tan();
    let rise=g.bar_rise-(g.bar_stock/2.-half)*g.bar_upsweep.to_radians().tan();
    xy(-back,rise)
}
fn grip(g:&Geometry)->V{
    let v=match g.bar_style.as_str(){
        "flat"|"bmx" if g.bar_method=="sweep"=>bar_end(g,g.grip_width/2.),
        "flat"|"bmx"=>xy(-g.bar_reach,g.bar_rise),
        _=>match g.hand_position.as_str(){
            "tops"=>xy(0.,12.),
            "drops"=>xy(g.bar_reach-37.,-g.bar_drop+8.),
            _=>xy(g.bar_reach+g.grip_x,g.grip_y)
        }
    };
    rotate(v,Z,g.bar_angle.to_radians())
}
pub(crate) fn closest_section(m:&Member,wheel:V)->(f64,V){
    let mut best=(f64::INFINITY,O);
    for v in m.stations.windows(2){
        let a=v[0].p.side();let b=v[1].p.side();
        let nearest=wheel.closest(a,b);
        let h=lerp(v[0].h,v[1].h,a.distance(nearest)/a.distance(b).max(1e-9));
        let p=nearest+(wheel-nearest).norm()*(h/2.);
        let len=nearest.distance(wheel)-h/2.;
        if len<best.0 {best=(len,p)}
    }
    best
}
fn edge_offset(angle:f64,tube_radius:f64,receiver:f64,sign:f64)->f64{
    let k=sin(angle);
    (tube_radius+sign*receiver*cos(angle))/if k.abs()<0.03{0.03}else{k}
}

pub fn solve(data:&Design)->Result<Solved,String>{
    data.validate()?;
    let g=&data.g;
    let mut out=Solved::default();
    let rr=g.rear_dia/2.;
    let fr=g.front_dia/2.;
    let drop=match g.bb_mode.as_str(){
        "height"=>rr-g.bb_height,"pedal"=>rr-g.pedal_height-g.crank,_=>g.drop
    };
    let height=rr-drop;
    let front_y=fr-height;
    let sh=if g.fork_type=="suspension"{g.sag}else{0.};
    let axial=if g.fork_mode=="axial"{g.fork_length}else{leg(g.fork_length,g.rake)};
    let ac=axial.hypot(g.rake);
    let h=g.head_angle;
    let uh=up(h);let fh=forward(h);
    let head_rel=uh*(axial-sh+g.lower_stack)-fh*g.rake;
    let head_y=front_y+head_rel.y;
    let steer_height=g.spacers+g.upper_stack+g.collar/2.-g.collar_dia/2.*g.stem_angle.to_radians().tan()+g.stem_offset;
    let stem=unit(90.-h+g.stem_angle)*g.stem;
    let handlebar=uh*steer_height+stem;
    let hand=grip(g);
    let st=&data.tubes["st"];let ht=&data.tubes["ht"];
    let tt=&data.tubes["tt"];let dt=&data.tubes["dt"];
    let shift=seat_shift(st);
    // A bent seat tube can clear the tire by more than the BB shell.
    // Use the same limiting feature for display and inverse rear-center sizing.
    let shell_r=if g.bb_present {data.tubes["bb"].h/2.}else{f64::NEG_INFINITY};
    let mut seat_offset=g.seat_offset;
    let mut seat=g.seat_angle;
    let mut cx=match g.rear_mode.as_str(){
        "horizontal"=>g.chain_x,
        "axle"=>leg(g.chainstay,drop),
        "gap"=>(g.wheel_gap+rr+st.h/2.+drop*cos(seat)-seat_offset)/sin(seat),
        _=>leg(g.chainstay,drop)
    };
    if (g.rear_mode=="length"||g.rear_mode=="axle")&&g.chainstay<=drop.abs(){return Err("Chainstay length must exceed the absolute BB drop.".into());}
    for _ in 0..8{
        if g.rear_mode=="axle"{seat_offset=g.axle_to_seat+st.h/2.-cx*sin(seat)+drop*cos(seat)-shift;}
        if g.saddle_mode=="xy"{
            let saddle=xy(g.saddle_x-g.saddle_shift,g.saddle_y);
            if saddle.len()<1. || saddle.y<0.{return Err("The saddle must lie above the BB.".into())}
            seat=180.-saddle.angle()-((seat_offset+shift)/saddle.len()).clamp(-1.,1.).asin().to_degrees();
        }
    }
    if !(25.0..115.0).contains(&seat){return Err("The saddle coordinates require a seat angle outside the drawing range.".into());}
    let us=up(seat);let fs=forward(seat);
    let st_base=fs*seat_offset;
    let origin=fs*(seat_offset+shift);
    let ref_height=if g.saddle_mode=="xy"{(xy(g.saddle_x-g.saddle_shift,g.saddle_y)-origin).dot(us)}
                   else{leg(g.saddle_height,seat_offset+shift)};
    let saddle=origin+us*ref_height+xy(g.saddle_shift,0.);
    let saddle_post=origin+us*(ref_height-g.saddle_depth/us.y);
    let saddle_clamp=saddle_post-xy(g.post_setback,0.);
    let mut top=match g.front_mode.as_str(){
        "stack"=>xy(g.reach,g.stack),
        "front"|"horizontal"=>{
            let fx=if g.front_mode=="front"{
                if g.front_center<=front_y.abs(){return Err("Front center is shorter than the vertical distance to the axle.".into())}
                leg(g.front_center,front_y)
            }else{g.front_x};
            xy(fx,front_y)+head_rel+uh*g.head_length
        },
        "bar"=>xy(g.bar_x,g.bar_y)-handlebar,
        "hands"=>unit(g.hand_angle)*g.hand_distance-hand-handlebar,
        "triangle"=>{
            let (point,valid)=elbow(O,saddle,g.bar_distance,g.compartment,-1.);
            if !valid{return Err("The saddle, bar and BB distances cannot form a triangle.".into())}
            point-handlebar
        },
        "top"|"actual"=>xy(400.,570.),
        "wheelbase"=>xy(g.front_center-cx,front_y)+head_rel+uh*g.head_length,
        _=>return Err("Unknown front-end constraint.".into())
    };
    let edge=g.ext_mode=="edge";
    let mut alpha=if matches!(g.front_mode.as_str(),"top"|"actual"){g.top_angle}else{8.};
    let mut seat_ext=g.seat_ext;
    let mut head_ext=g.upper_ext;
    let (mut stcc,mut stct,mut tt_a,mut tt_b)=(0.,0.,O,O);

    for pass in 0..2{
        for _ in 0..24{
            if edge{
                seat_ext=g.seat_ext+edge_offset(seat+alpha,tt.h/2.,st.h2/2.,-1.);
                head_ext=g.upper_ext+edge_offset(h+alpha,tt.h2/2.,ht.h2/2.,1.);
            }
            stcc=if g.seat_mode=="ct"{g.seat_length-seat_ext}else{g.seat_length};
            stct=stcc+seat_ext;
            tt_a=origin+us*stcc;
            if matches!(g.front_mode.as_str(),"top"|"actual"){
                let l=if g.front_mode=="top"{g.top_length*sin(seat)/sin(seat+alpha).max(0.05)}else{g.top_length};
                tt_b=tt_a+unit(alpha)*l;
                top=tt_b+uh*head_ext;
            }else{
                tt_b=top-uh*head_ext;
                let next=(tt_b-tt_a).angle();
                if (next-alpha).abs()<1e-10 {alpha=next;break}
                alpha=next;
            }
            if !edge{break}
        }
        if pass==1 ||g.rear_mode!="gap" {break}
        let st_piece=build("st",st_base,origin+us*stct,st,g,&mut vec![]);
        let mut lo=0.;let mut hi=2500.;
        for _ in 0..55{
            let trial=(lo+hi)/2.;
            let gap=closest_section(&st_piece,xy(-trial,drop)).0.min(trial.hypot(drop)-shell_r)-rr;
            if gap<g.wheel_gap {lo=trial}else{hi=trial}
        }
        cx=(lo+hi)/2.;
        if g.front_mode=="wheelbase"{top=xy(g.front_center-cx,front_y)+head_rel+uh*g.head_length;}
    }
    let st_top=origin+us*stct;
    let rear=xy(-cx,drop);
    let cs=rear.len();
    let ht_len=(top.y-head_y)/uh.y;
    let bottom=top-uh*ht_len;
    let front=bottom-head_rel;
    let crown=bottom-uh*g.lower_stack;
    let tt_length=tt_a.distance(tt_b);
    let ett=(tt_b.x-tt_a.x)+(tt_b.y-tt_a.y)*cos(seat)/sin(seat);
    let mut beta=45.;
    let mut low_ext=g.lower_ext;
    let mut dt_b=O;
    for _ in 0..25{
        if edge{low_ext=g.lower_ext+edge_offset(h+beta,dt.h2/2.,ht.h/2.,-1.);}
        dt_b=bottom+uh*low_ext;
        beta=dt_b.angle()-(g.down_offset/dt_b.len().max(1.)).clamp(-1.,1.).asin().to_degrees();
        if !edge{break;}
    }
    let dt_a=unit(beta).perp()*g.down_offset;
    let stem_base=top+uh*steer_height;
    let bar=top+handlebar;
    let hands=bar+hand;
    let mech=fr*cos(h)-g.rake;
    let trail=mech/sin(h);
    if ht_len<=1.0{return Err(format!("Head tube would be {ht_len:.1} mm. Increase stack or shorten the fork."))}
    if stcc<5.||stct<5. ||st_top.y<1.{return Err("The seat extension places the top tube below the BB.".into())}
    if front.x<1.||cx<=0.||tt_b.x<=tt_a.x||height<1.||top.len()>5000.||front.x>5000.||stct>4000.||cx>4000.{
        return Err("The current constraints place a joint outside the frame. Check the controlling measurements.".into())
    }
    for (key,point) in [
        ("bb",O),("stBase",st_base),("seatOrigin",origin),("rear",rear),("front",front),("stTop",st_top),
        ("htTop",top),("htBottom",bottom),("crown",crown),("ttA",tt_a),("ttB",tt_b),("dtA",dt_a),("dtB",dt_b),
        ("steerTop",top+uh*(g.spacers+g.upper_stack+g.collar)),("bar",bar),("stemBase",stem_base),("hands",hands),
        ("saddle",saddle),("post",saddle_post),("clamp",saddle_clamp),("contact",xy(front.x,-height)),("trail",xy(front.x+trail,-height)),
        ("pedal",unit(g.crank_angle)*g.crank),("pedalL",unit(g.crank_angle)*-g.crank)
    ]{out.pt(key,point);}
    let cup=head_ext-edge_offset(h+alpha,tt.h2/2.,ht.h2/2.,1.);
    let low=low_ext-edge_offset(h+beta,dt.h2/2.,ht.h/2.,-1.);
    let seat_lip=seat_ext-edge_offset(seat+alpha,tt.h/2.,st.h2/2.,-1.);
    for (key,n) in [
        ("stack",top.y),("reach",top.x),("headAngle",h),("seatAngle",seat),("headLength",ht_len),
        ("frontCenter",front.len()),("frontX",front.x),("wheelbase",front.x+cx),("trail",trail),("mechTrail",mech),
        ("wheelFlop",mech*cos(h)),("drop",drop),("bbHeight",height),("pedalHeight",height-g.crank),
        ("seatCC",stcc),("seatCT",stct),("seatExt",seat_ext),("upperExt",head_ext),("lowerExt",low_ext),
        ("seatLip",seat_lip),("upperLip",cup),("lowerLip",low),("topLength",ett),("topAngle",alpha),("actualTop",tt_length),
        ("chainstay",cs),("chainX",cx),("seatOffset",seat_offset),("effectiveOffset",seat_offset+shift),("downAngle",beta),
        ("downLength",dt_a.distance(dt_b)),("forkAxial",axial),("forkAC",ac),("forkSagged",leg(ac,g.rake)-sh),
        ("saddleHeight",(saddle-xy(g.saddle_shift,0.)).len()),("saddleX",saddle.x),("saddleY",saddle.y),
        ("barX",bar.x),("barY",bar.y),("barDistance",bar.len()),("compartment",bar.distance(saddle)),
        ("saddleDrop",saddle.y-bar.y),("saddleToBar",bar.x-saddle.x),("handDistance",hands.len()),("handAngle",hands.angle()),
        ("postShown",(saddle_post-st_top).dot(us)),("postInsertion",g.post_length-(saddle_post-st_top).dot(us)),
        ("steererLength",g.spacers+g.upper_stack+g.collar+g.lower_stack+ht_len),
        ("htx",bottom.dot(fh)),("hty",bottom.dot(uh)),("dax",rear.dot(fh)),("day",rear.dot(uh)),
        ("staDiff",seat-h),("jigSeatOffset",seat_offset+shift),("headBottomX",bottom.x),("headBottomY",bottom.y),
        ("ttSeatAngle",seat+alpha),("ttHeadAngle",180.-h-alpha),("dtHeadAngle",180.-h-beta),
        ("axleToSeat",origin.dot(fs)-rear.dot(fs)-st.h/2.)
    ]{out.set(key,n);}
    if g.top_present&&g.down_present&&low_ext+head_ext>=ht_len{out.error("frame","Top and down tube centerlines cross within the head tube.")}
    if low<0. || g.top_present&&(cup<0. ||seat_lip<0.) {out.warn("frame","A tube edge reaches past its receiver. Check extensions and end profiles.")}
    if g.fork_type=="suspension"&& (g.sag>g.travel ||g.sag<0.) {out.error("fork","Fork sag must lie between zero and full travel.")}
    if edge&&[st,dt,tt].iter().any(|t|!t.bends.is_empty()){
        out.warn("frame","Edge extensions on bent tubes are measured from their chords. Use centerline offsets for the joint layout.")
    }
    if g.head_profile=="butted"&&2.*(g.head_transition+g.head_flat)>ht_len+0.01{out.warn("ht","The head tube transitions overlap at mid-height.")}
    if g.bb_present&&height-g.crank-g.pedal_stack<=0.{out.error("parts","Pedal reaches the ground at bottom dead center.")}
    if out.m["postInsertion"]<0.{out.error("parts","Seatpost does not reach the seat tube.")}

    for (id,a,b) in [("bb",Z*(-g.bb_width/2.),Z*(g.bb_width/2.)),("st",st_base,st_top),("tt",tt_a,tt_b),("ht",bottom,top),("dt",dt_a,dt_b)]{
        let member=build(id,a,b,&data.tubes[id],g,&mut out.issues);
        out.tubes.insert(id.into(),member);
    }
    if g.brace {
        let a=at_d(&out.tubes["st"],g.brace_a);
        let b=at_d(&out.tubes["dt"],g.brace_b);
        if g.brace_a>out.tubes["st"].length||g.brace_b>out.tubes["dt"].length{out.error("brace","A brace end is outside its receiving tube.")}
        let tube=build("brace",a,b,&data.tubes["brace"],g,&mut out.issues);
        out.pt("braceA",a);out.pt("braceB",b);out.set("braceLength",tube.length);
        out.tubes.insert("brace".into(),tube);
    }
    let (gap,near)=closest_section(&out.tubes["st"],rear);
    let shell=cs-shell_r;
    let frame=if shell<gap{rear.norm()*shell_r}else{near};
    out.pt("gapSeat",near);
    out.pt("gapFrame",frame);
    out.pt("gapTire",rear+(frame-rear).norm()*rr);
    out.set("seatTireGap",gap-rr);
    out.set("bbTireGap",if g.bb_present{shell-rr}else{999.});
    out.set("gapAtBB",if shell<gap{1.}else{0.});
    out.set("wheelGap",gap.min(shell)-rr);
    let at=if g.standover_mode=="x"{g.standover_x}else if g.standover_mode=="edges" {
        let member=&out.tubes["tt"];
        let rear_face=tt_a+fs*(st.h2/2.)+us*(seat_ext-seat_lip);
        let front_face=tt_b-fh*(head_dia(g,ht,ht_len-cup,ht_len)/2.)+uh*(head_ext-cup);
        let aa=intersection(tt_a+member.start_dir().perp()*(tt.h/2.),member.start_dir(),tt_a+fs*(st.h2/2.),us).unwrap_or(rear_face);
        // The upper tangent of the top tube can meet a head-tube
        // transition, so the OD at the centerline is insufficient.
        let head=&out.tubes["ht"];
        let along=member.end_dir();
        let edge_p=tt_b+along.perp()*(tt.h2/2.);
        let ab=head.outlines[..head.stations.len()].windows(2).filter_map(|line|{
            let ray=line[1]-line[0];
            let q=intersection(edge_p,along,line[0],ray)?;
            ((q-line[0]).dot(q-line[1])<=1e-7).then_some(q)
        }).min_by(|a,b|a.distance(tt_b).total_cmp(&b.distance(tt_b)))
            .unwrap_or_else(||intersection(edge_p,along,front_face,uh).unwrap_or(front_face));
        (aa.x+ab.x)*0.5
    }else{lerp(tt_a.x,tt_b.x,g.standover_at/100.)};
    let mut so=at_x(&out.tubes["tt"],at);
    for line in out.tubes["tt"].outlines.windows(2){
        if (line[0].x-at)*(line[1].x-at)<=0. && (line[1].x-line[0].x).abs()>1e-8{
            let p=line[0].lerp(line[1],(at-line[0].x)/(line[1].x-line[0].x));
            if p.y>so.y{so=p}
        }
    }
    out.pt("stand",so);out.set("standover",height+so.y);
    out.set("standGap",g.inseam-height-so.y);
    stays(data,&mut out);
    clearance(data,&mut out);
    drivetrain(data,&mut out);
    wheel_build(g,&mut out);
    miter::lengths(data,&mut out);
    crate::stock::evaluate(data,&mut out);
    crate::mtb::evaluate(data,&mut out);
    fit(data,&mut out);
    let mass=out.tubes.values().filter(|t|!(t.id=="bb"&&!g.bb_present||t.id=="tt"&&!g.top_present||t.id=="dt"&&!g.down_present)).map(|t|t.mass).sum::<f64>();
    out.set("frameMass",mass);
    if out.p.values().any(|v|!v.finite())||out.m.values().any(|n|!n.is_finite()){
        return Err("Degenerate geometry. Check the angles and lengths.".into());
    }
    Ok(out)
}



fn stays(data:&Design,out:&mut Solved){
    let g=&data.g;
    let rear=out.p["rear"];
    let top=out.p["stTop"];
    let tt=out.p["ttA"];
    let u=up(out.m["seatAngle"]);
    let f=forward(out.m["seatAngle"]);
    let station=if g.ss_mount=="joint"{tt-u*g.ss_drop}else{top-u*g.ss_drop};
    let tube=&data.tubes["st"];
    let z=g.ss_root;
    let r=tube.height((station-out.p["seatOrigin"]).dot(u)/out.m["seatCT"])/2.;
    let root=match g.ss_mount.as_str(){
        "topTube"=>{
            let axis=(out.p["ttB"]-tt).norm();
            tt+axis*g.ss_drop-axis.perp()*leg(data.tubes["tt"].h/2.,z)
        }
        "axis"=>station,
        _=>station-f*leg(r,z)
    };
    if z>r+0.1 && g.ss_mount!="topTube"{out.warn("ss","Seatstay center is outside the seat tube radius. Verify the side joint.")}
    for left in [false,true]{
        let side=if left{-1.}else{1.};
        let independent=left&&g.asymmetric;
        let (cs_x,cs_y,cs_i,ss_x,ss_y,ss_i)=if independent{
            (g.left_cs_x,g.left_cs_y,g.left_cs_inset,g.left_ss_x,g.left_ss_y,g.left_ss_inset)
        }else{(g.cs_end_x,g.cs_end_y,g.cs_inset,g.ss_end_x,g.ss_end_y,g.ss_inset)};
        let a=rear+xy(cs_x,cs_y)+Z*(side*(g.hub_width/2.-cs_i));
        let b=rear+xy(ss_x,ss_y)+Z*(side*(g.hub_width/2.-ss_i));
        let cs_axis=rotate((-a.side()).norm(),Z,(g.cs_shift/a.side().len().max(1.)).clamp(-1.,1.).asin());
        let line_origin=cs_axis.perp()*g.cs_shift;
        let yoke=g.yoke&&(!left||!g.yoke_ds);
        let cs_surface=if g.bb_present&&g.cs_datum=="surface"{leg(data.tubes["bb"].h/2.,g.cs_shift)}else{0.};
        let cs_end=if yoke{line_origin-cs_axis*g.yoke_length+cs_axis.perp()*g.yoke_rise+Z*(side*g.yoke_width)}
                   else{line_origin-cs_axis*cs_surface+Z*(side*g.cs_root)};
        let ss_end=root+Z*(side*z);
        for (part,start,end) in [("cs",a,cs_end),("ss",b,ss_end)]{
            let id=if left{format!("{part}L")}else{part.into()};
            let prof=if independent{data.tubes.get(&id).unwrap_or(&data.tubes[part])}else{&data.tubes[part]};
            let member=build(&id,start,end,prof,g,&mut out.issues);
            let plane=(end-start).side().norm();
            let mark=(start-rear).dot(plane);
            out.set(&format!("{id}Origin"),mark);
            out.set(&format!("{id}Run"),(end-start).side().len());
            out.set(&format!("{id}Chord"),member.chord);
            out.set(&format!("{id}Length"),member.length);
            out.pt(&format!("{id}A"),start);out.pt(&format!("{id}B"),end);
            out.tubes.insert(id,member);
        }
    }
    if !g.yoke&&g.cs_root+data.tubes["cs"].w2/2.>g.bb_width/2.+1.{
        out.warn("cs","The chainstay extends beyond the BB shell face. Check shell width and lateral position.")
    }
    if g.yoke&&g.yoke_length+5.>out.m["chainstay"]{
        out.error("cs","The yoke reaches the rear axle. Shorten the yoke or lengthen the rear center.")
    }
    for (id,key,d) in [("cs","bridgeCS",g.bridge_c_s),("ss","bridgeSS",g.bridge_s_s)]{
        let ds=&out.tubes[id];
        let nds=&out.tubes[&format!("{id}L")];
        let a=at_d(ds,d);
        let b=at_d(nds,d);
        let p=a.lerp(b,0.5);
        let dia=data.tubes[id].width(d/ds.length.max(1.));
        let gap=p.side().distance(rear)-g.rear_dia/2.-g.bridge_dia/2.;
        out.pt(key,p);out.pt(&format!("{key}D"),a);out.pt(&format!("{key}L"),b);
        out.set(&format!("{key}Clear"),gap);out.set(&format!("{key}Width"),a.distance(b)-dia);
        if (id=="cs"&&g.enable_c_s_bridge)||(id=="ss"&&g.enable_s_s_bridge){
            if d>=out.tubes[id].length{out.error(id,"Bridge station exceeds the stay length.")}
            if gap<g.min_gap{out.warn(id,format!("Bridge clearance is {gap:.1} mm."))}
        }
    }
}
fn clearance(data:&Design,out:&mut Solved){
    let g=&data.g;
    let fr=out.p["front"];
    let rr=out.p["rear"];
    let rad=g.rear_dia/2.;
    let section=g.rear_tire/2.;
    let wheel_centre=rad-section;
    let gear_radius=g.chain_pitch/(2.*(PI/g.ring).sin())+4.;
    let q=g.q_factor/2.;
    let mut ring_gap=f64::INFINITY;
    let mut crank_gap=f64::INFINITY;
    for key in ["cs","csL","ss","ssL"]{
        let tube=&out.tubes[key];
        let mut gap=f64::INFINITY;
        let mut loc=O;
        let mut surface=O;
        let mut axis=0.;
        let mut tire=O;
        // Sweep a cross section around each station, then evaluate signed
        // distance to a torus with a round section. Taper and bends are retained.
        for (i,s) in tube.stations.iter().enumerate(){
            let t=(tube.stations[(i+1).min(tube.stations.len()-1)].p-tube.stations[i.saturating_sub(1)].p).norm();
            let v=t.perp().norm();let w=t.cross(v);
            for j in 0..40{
                let a=j as f64*PI/20.;
                let p=s.p+v*(s.h/2.*a.cos())+w*(s.w/2.*a.sin());
                let radial=(p.side()-rr).norm();
                let refp=rr+radial*wheel_centre;
                let dist=p.distance(refp)-section;
                if dist<gap{
                    gap=dist;loc=s.p;surface=p;axis=s.d;
                    tire=refp+(p-refp).norm()*section;
                }
                if key=="cs" && p.side().len()<gear_radius && p.side().len()>gear_radius-14.{
                    ring_gap=ring_gap.min(g.chain_line-g.ring_thick/2.-p.z)
                }
                if key.starts_with("cs")&&p.side().len()<=g.crank+15.&&p.side().len()>g.crank*0.65{
                    crank_gap=crank_gap.min(q-g.crank_thick-p.z.abs())
                }
            }
        }
        out.set(&format!("{key}Gap"),gap);
        out.set(&format!("{key}GapStation"),axis);
        out.pt(&format!("{key}Near"),loc);
        out.pt(&format!("{key}Skin"),surface);
        out.pt(&format!("{key}Tire"),tire);
    }
    let front_gap=closest_section(&out.tubes["dt"],fr).0-g.front_dia/2.;
    let sag_front=if g.fork_type=="suspension"{fr+up(g.head_angle)*(g.travel-g.sag)}else{fr};
    let compressed=closest_section(&out.tubes["dt"],sag_front).0-g.front_dia/2.;
    let tire_to_crown=out.p["crown"].distance(sag_front)-g.front_dia/2.-g.crown_depth;
    let foot=xy(g.crank+g.cleat,g.pedal_stack);
    let toe=foot.distance(fr)-g.front_dia/2.;
    let bottom=out.m["pedalHeight"]-g.pedal_stack;
    let lean=bottom.atan2(q+g.pedal_width).to_degrees();
    out.pt("toe",foot);out.pt("toeTire",fr+(foot-fr).norm()*(g.front_dia/2.));
    out.pt("compressedFront",sag_front);
    let cs=out.m["csGap"].min(out.m["csLGap"]);
    let ss=out.m["ssGap"].min(out.m["ssLGap"]);
    let seat=out.m["seatTireGap"];let shell=out.m["bbTireGap"];
    for (key,n) in [("chainstayGap",cs),("seatstayGap",ss),("toeClearance",toe),("leanAngle",lean),("frontGap",front_gap),
        ("compressionGap",compressed),("crownGap",tire_to_crown),("pedalGround",bottom),
        ("ringGap",ring_gap.min(999.)),("crankGap",crank_gap.min(999.))]{out.set(key,n)}
    for (area,label,value) in [
        ("cs","Rear tire to chainstays",cs),("ss","Rear tire to seatstays",ss),("st","Rear tire to seat tube",seat),("bb","Rear tire to BB shell",shell),
        ("dt","Front tire to down tube at full compression",compressed),("fork","Tire to crown at full compression",tire_to_crown),
        ("cs","Chainring to right chainstay",ring_gap),("cs","Cranks to stays",crank_gap)
    ]{
        let msg=format!("{label} · {value:.1} mm estimated clearance.");
        if !g.bb_present&&matches!(label,"Chainring to right chainstay"|"Cranks to stays"){continue}
        if value<0.{out.error(area,msg)}else if value<g.min_gap{out.warn(area,msg)}
    }
}
fn drivetrain(data:&Design,out:&mut Solved){
    let g=&data.g;let pitch=g.chain_pitch;let length=out.m["chainstay"];
    let rear=if g.drive=="derailleur"{g.big_cog}else{g.sprocket};
    let r=g.ring*pitch/(2.*PI);
    let s=rear*pitch/(2.*PI);
    let theta=((r-s)/length).clamp(-1.,1.).asin();
    let drive_len=2.*leg(length,r-s)+PI*(r+s)+2.*theta*(r-s);
    let links=drive_len/pitch;
    let rollout=PI*g.rear_dia*g.ring/g.sprocket;
    for (k,v) in [
        ("chainLength",drive_len),("linkCount",links),
        ("links",if g.drive=="belt"{links.round()}else{(links/2.).ceil()*2.}),
        ("gearInches",g.rear_dia/25.4*g.ring/g.sprocket),("gearRatio",g.ring/g.sprocket),
        ("rollout",rollout),("speed90",rollout*90.*60./1e6),
        ("gearRange",100.*g.big_cog/g.small_cog.max(1.)*if g.ring3>0.{g.ring/g.ring3}else if g.ring2>0.{g.ring/g.ring2}else{1.}),
        ("ringRadius",pitch/(2.*(PI/g.ring).sin())),("cogRadius",pitch/(2.*(PI/g.sprocket).sin()))
    ]{out.set(k,v)}
}

fn fit(data:&Design,out:&mut Solved){
    let g=&data.g;
    let hip=out.p["saddle"]+xy(-g.hip_setback,g.hip_rise);
    let shoulder=hip+unit(g.torso_angle)*g.torso;
    let head=shoulder+unit(g.torso_angle+12.)*102.+xy(34.,48.);
    let wrist=out.p["hands"]+xy(-g.wrist_back,g.wrist_rise);
    // In the shoulder plane the arm forms a triangle. The measured width
    // difference contributes half its value to the shoulder-to-wrist chord.
    let span=if g.fit_width{(out.m["gripSpan"]-g.shoulders)/2.}else{0.};
    let arm_vec=wrist-shoulder+Z*span;
    let chord=arm_vec.len().max(1e-8);
    let upper=(g.arm-g.forearm).max(1.);
    let along=(upper*upper+chord*chord-g.forearm*g.forearm)/(2.*chord);
    let elbow3=shoulder+arm_vec.norm()*along.clamp(-upper,upper)-arm_vec.side().norm().perp()*leg(upper,along);
    let elbow_joint=elbow3.side();
    let elbow_angle=(shoulder-elbow3).angle_to(wrist+Z*span-elbow3);
    let armok=chord<=g.arm&&chord>=(upper-g.forearm).abs()&&g.arm>g.forearm&&g.forearm>0.;
    out.set("armLateral",span);
    out.set("armReserve",g.arm-chord);out.set("elbowOut",elbow3.z);
    let heel=unit(-g.ankle_angle);
    let ankle_from_pedal= -heel*(g.foot-g.cleat-g.ankle_from_heel)+heel.perp()*(g.pedal_stack+g.ankle_above);
    let leg=|angle| {
        let ankle=unit(angle)*g.crank+ankle_from_pedal;
        let (knee,ok)=elbow(hip,ankle,g.femur,g.tibia,1.);
        (ankle,knee,(hip-knee).angle_to(ankle-knee),ok)
    };
    let (ankle,knee,angle,legok)=leg(g.crank_angle);
    let (ankle2,knee2,_,secondok)=leg(g.crank_angle+180.);
    let nearest=(hip-ankle_from_pedal).angle();
    let (_,_,kmin,ok_min)=leg(nearest);
    let (_,_,kmax,ok_max)=leg(nearest+180.);
    let reach=ok_min&&ok_max&&g.femur>0.&&g.tibia>0.;
    let reserve=g.femur+g.tibia-hip.distance(ankle_from_pedal)-g.crank;
    out.set("legReserve",reserve);
    out.set("peakKneeAngleAt",(nearest+180.).rem_euclid(360.));
    out.set("kneeToAxle",leg(0.).1.x-g.crank);
    out.pt("ankleOffset",ankle_from_pedal);
    let body=(hip*0.37+shoulder*0.27+head*0.08+elbow_joint*0.07+(knee+knee2)*0.075+(ankle+ankle2)*0.03)/1.03;
    let rear=out.p["rear"];
    let bike=xy(rear.x+out.m["wheelbase"]*g.front_mass/100.,95.);
    let cg=(body*g.rider_mass+bike*g.bike_mass)/(g.rider_mass+g.bike_mass).max(0.1);
    for (k,p) in [("hip",hip),("knee",knee),("ankle",ankle),("kneeL",knee2),("ankleL",ankle2),
        ("shoulder",shoulder),("elbow",elbow_joint),("wrist",wrist),("head",head),("cg",cg)]{out.pt(k,p)}
    for (k,v) in [("kneeAngle",angle),("minKnee",kmin),("maxKnee",kmax),("elbowAngle",elbow_angle),
        ("hipAngle",(knee-hip).angle_to(shoulder-hip)),("armReach",chord),("frontLoad",(cg.x-rear.x)/out.m["wheelbase"]*100.),
        ("fitArms",if armok{1.}else{0.}),("fitLegs",if legok&&secondok&&reach{1.}else{0.})]{out.set(k,v)}
}



fn wheel_build(g:&Geometry,out:&mut Solved){
    // Centerline lengths measured between spoke holes. Positive spoke bed
    // offset is toward the drive side. Keep the builder adjustment separate.
    for (id,erd,count,cross,ds,nd,pd,pn,hub) in [
        ("rear",g.rear_erd,g.rear_spokes,g.rear_cross,g.rear_fd,g.rear_fn,g.rear_pd,g.rear_pn,g.hub_width),
        ("front",g.front_erd,g.front_spokes,g.front_cross,g.front_fd,g.front_fn,g.front_pd,g.front_pn,g.front_hub)
    ]{
        let (off,individual,adjust,pattern,bsd,diameter)=if id=="front"{
            (g.front_rim_offset,g.front_cross_nd,g.front_spoke_adjust,&g.front_pattern,g.front_bsd,g.front_dia)
        }else{(g.rear_rim_offset,g.rear_cross_nd,g.rear_spoke_adjust,&g.rear_pattern,g.rear_bsd,g.rear_dia)};
        let cross_nd=if individual<0.{cross}else{individual};
        let mut ratio=1.;
        out.set(&format!("{id}CasingHeight"),(diameter-bsd)/2.);
        out.set(&format!("{id}Circumference"),PI*diameter);
        for (side,d,p,cross) in [("DS",ds-off,pd,cross),("ND",nd+off,pn,cross_nd)]{
            let angle=4.*PI*cross/count.max(1.);
            out.set(&format!("{id}Effective{side}"),d);
            out.set(&format!("{id}Lace{side}"),angle.to_degrees());
            let length=((erd*erd+p*p-2.*erd*p*angle.cos())/4.+d*d).max(0.).sqrt();
            out.set(&format!("{id}Spoke{side}"),length);
            out.set(&format!("{id}AdjustedSpoke{side}"),length+adjust);
            let slope=d/length.max(0.01);
            out.set(&format!("{id}Brace{side}"),slope.clamp(-1.,1.).asin().to_degrees());
            if side=="DS"{ratio=slope}else{ratio/=slope.max(0.001)}
        }
        out.set(&format!("{id}TensionRatio"),ratio*100.);
        if pattern!="spokes"{continue}
        if erd<=pd.max(pn)||erd>bsd+2.||pd<=0.||pn<=0.{out.warn("wheels",format!("Check {id} effective rim diameter and flange diameters."))}
        if ds-off<=0.||nd+off<=0.{out.warn("wheels",format!("The {id} spoke bed must be between the flanges."))}
        if ds>=hub/2.||nd>=hub/2.||ds<=0.||nd<=0.{out.warn("wheels",format!("Check {id} hub flange distances against hub width."))}
        if cross.max(cross_nd)*4.>count/2.||cross.min(cross_nd)<0.||cross.fract()!=0.||cross_nd.fract()!=0.||count%2.!=0.{
            out.warn("wheels",format!("Check {id} spoke count and crossings. The lacing may pass another spoke hole."))
        }
    }
}

