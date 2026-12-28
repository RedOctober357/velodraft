//! Indexed guides, cable ports and single bosses. Positive clocks turn
//! clockwise looking into A. Separate the local top generatrix from the
//! line transported through the dies on the straight blank.
use crate::{form::{phase,rotate},math::*,model::{Design,Member,Solved},project};
use serde::{Serialize,Deserialize};

#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(rename_all="camelCase",default,deny_unknown_fields)]
pub struct Fitting {
    pub tube:String, pub enabled:bool, pub kind:String, pub service:String,
    // Sequence along this service only. Keep workshop fitting IDs stable.
    #[serde(skip_serializing_if="Option::is_none")] pub order:Option<u16>,
    pub offset:f64, pub from_b:bool, pub side:bool, pub clock:f64,
    pub length:f64, pub width:f64, pub flush:bool,
}
impl Default for Fitting{
    fn default()->Self{Self{tube:"dt".into(),enabled:true,kind:"guide".into(),service:"brake".into(),
        offset:90.,from_b:true,side:false,clock:180.,length:12.,width:9.,flush:false,order:None}}
}
/// Drawing-only pins never enter the tube solver, cut list or fitting output.
/// Tube and moving-member pins follow a fraction from the member's start.
/// Free pins have millimetre coordinates in the bottom-bracket frame.
#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(default,deny_unknown_fields)]
pub struct Pin {
    pub target:String, pub at:f64, pub offset:f64, pub x:f64, pub y:f64,
    #[serde(skip_serializing_if="Option::is_none")] pub z:Option<f64>,
    #[serde(skip_serializing_if="not_set")] pub lower:bool,
    pub port:bool, pub order:u16,
}
impl Default for Pin {
    fn default()->Self{Self{target:"free".into(),z:None,lower:false,at:0.,offset:0.,x:0.,y:0.,port:false,order:0}}
}
#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(default,deny_unknown_fields)]
pub struct Cable {
    pub pins:Vec<Pin>, pub bow:f64, pub hidden:bool, pub manual:bool,
    #[serde(rename="serviceLoop",skip_serializing_if="zero")] pub service_loop:f64,
    #[serde(skip_serializing_if="zero")] pub available:f64,
}
fn not_set(v:&bool)->bool{!*v}
fn zero(v:&f64)->bool{*v==0.}
impl Default for Cable {
    fn default()->Self{Self{pins:vec![],bow:100.,hidden:false,manual:false,service_loop:0.,available:0.}}
}

pub fn other_arm(target:&str)->bool{
    matches!(target,"ABL"|"ARL"|"AFL"|"AEL"|"RFL"|"BCL"|"BRL"|"CRL"|"JHL")
}

pub fn validate(d:&Design)->Result<(),String>{
    for (key,line) in &d.cables {
        if !matches!(key.as_str(),"frontBrake"|"brake"|"shift"|"dropper"|"power"){
            return Err(format!("Unknown cable run '{key}'."))
        }
        if !(0.0..=200.).contains(&line.bow)||line.pins.len()>64{
            return Err("Use 0–200% cockpit sweep and at most 64 sketch points per cable.".into())
        }
        if !(0.0..=500.).contains(&line.service_loop)||!(0.0..=10000.).contains(&line.available){
            return Err("Check the cable service loop (0–500 mm) and available length (0–10000 mm).".into())
        }
        for pin in &line.pins{
            if pin.z.is_some_and(|z|!(-2000.0..=2000.).contains(&z))||pin.lower&&pin.target!="fork"{
                return Err("Check cable depth (±2000 mm). Only fork pins can follow the lower leg.".into())
            }
            if crate::extra::valid_id(&pin.target)&&!crate::extra::active(d,&pin.target){
                return Err(format!("Move the {} cable pins in Routing before removing that tube.",pin.target.to_uppercase()))
            }
            if !crate::extra::active(d,&pin.target)&&!other_arm(&pin.target)&&!matches!(pin.target.as_str(),"free"|"fork"|"dt"|"st"|"ht"|"tt"|"cs"|"csL"|"ss"|"ssL"|"brace"|
                "AB"|"AR"|"AF"|"AE"|"RF"|"BC"|"BR"|"CR"|"JH"|"RM"|"MN"){
                return Err(format!("Unknown cable attachment '{}'.",pin.target))
            }
            if !(0.0..=1.).contains(&pin.at)||!(-500.0..=500.).contains(&pin.offset)||
                !(-10000.0..=10000.).contains(&pin.x)||!(-10000.0..=10000.).contains(&pin.y){
                return Err("Check cable station (0–1), normal offset (±500 mm) or free position (±10000 mm).".into())
            }
        }
    }
    if d.routes.len()>64{return Err("Use up to 64 cable guides, ports or single bosses.".into())}
    for f in &d.routes{
        if crate::extra::valid_id(&f.tube)&&!crate::extra::active(d,&f.tube){
            return Err(format!("Move the {} fittings in Routing before removing that tube.",f.tube.to_uppercase()))
        }
        if !crate::extra::active(d,&f.tube)&&!matches!(f.tube.as_str(),"dt"|"st"|"tt"|"cs"|"csL"|"ss"|"ssL"|"brace"){
            return Err("Choose a main tube, stay, brace or installed extra tube for this guide.".into())
        }
        if !matches!(f.kind.as_str(),"guide"|"port"|"boss")||
           !matches!(f.service.as_str(),"brake"|"shift"|"dropper"|"power"|"bottle"|"other"){
            return Err("Unrecognized fitting style or line.".into())
        }
        if f.service=="bottle"&&f.kind!="boss"{return Err("Use a boss for bottle hardware.".into())}
        if !(0.0..=10000.).contains(&f.offset)||!(0.0..=360.).contains(&f.clock)||
            !(1.0..=160.).contains(&f.length)||!(1.0..=100.).contains(&f.width){
            return Err("Check fitting distance, dimensions and clock (0–360° from the single stripe).".into())
        }
    }
    Ok(())
}
#[derive(Clone,Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Mark{
    pub a:f64,pub b:f64,pub side_a:f64,pub side_b:f64,
    pub axis:V,pub center:V,pub skin:V,pub normal:V,pub ray:V,
    pub clock_a:f64,pub clock_b:f64,pub blank_a:f64,pub blank_b:f64,
    pub h:f64,pub w:f64,pub wall:f64,pub tip_a:Option<f64>,pub tip_b:Option<f64>,
}
#[derive(Clone,Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Placement{
    pub spec:Fitting, pub mark:Option<Mark>,pub holds:Vec<String>,
    pub length:f64,pub projected:f64,pub band:f64,pub wrap_issue:String,pub stop:Option<f64>,
}
fn clock(n:f64)->f64{
    let a=n.rem_euclid(360.);
    if a<1e-8||a>360.-1e-8{0.}else{a}
}
// In particular, a compound stay's side view may be a single straight
// line. Convert the original projected station to a developed distance.
fn projection(m:&Member)->Vec<f64>{
    let mut out=Vec::with_capacity(m.stations.len());
    let mut total=0.;
    out.push(0.);
    for z in m.stations.windows(2){
        let ab=z[1].p-z[0].p;
        let r=ab.side().len()/ab.len().max(1e-10);
        total+=if ab.z.abs()<1e-9{z[1].d-z[0].d}
            else if m.bends.is_empty(){ab.side().len()}
            else{
                // Simpson integration of the projected velocity on an arc.
                let mid=(z[0].d+z[1].d)*0.5;
                if let Some(b)=m.bends.iter().find(|b|b.run<mid&&mid<b.run+b.arc){
                    let a=(b.corner-b.start).norm();
                    let t=a.cross(b.center-b.start).norm();
                    let f=|d:f64|rotate(a,t,(d-b.run)/b.radius).side().len();
                    (z[1].d-z[0].d)*(f(z[0].d)+4.*f(mid)+f(z[1].d))/6.
                }else{r*(z[1].d-z[0].d)}
            };
        out.push(total);
    }
    out
}
fn pose(m:&Member,a:f64)->(V,V,V,V){
    let mut up=m.start_dir().perp().norm();
    let mut far=m.end_dir().perp().norm();
    let mut center=m.a;
    let mut axis=m.start_dir();
    let mut d=0.;
    for bend in &m.bends{
        if a<bend.run{break}
        let spin=(bend.corner-bend.start).cross(bend.center-bend.start).norm();
        let progress=(a-bend.run).min(bend.arc);
        let rad=progress/bend.radius;
        center=bend.center+rotate(bend.start-bend.center,spin,rad);
        up=rotate(up,spin,rad);
        axis=rotate((bend.corner-bend.start).norm(),spin,rad);
        d=bend.run+progress;
    }
    for bend in m.bends.iter().rev(){
        if a>=bend.run+bend.arc{break}
        let spin=(bend.corner-bend.start).cross(bend.center-bend.start).norm();
        far=rotate(far,spin,-(bend.run+bend.arc-a).min(bend.arc)/bend.radius);
    }
    (center+axis*(a-d),axis,up,far)
}
fn location(m:&Member,proj:&[f64],a:f64,from_side:bool)->(usize,f64,f64,f64){
    let j=if from_side{proj.partition_point(|&x|x<a)}else{m.stations.partition_point(|v|v.d<a)}.clamp(1,m.stations.len()-1);
    let s=&m.stations;
    let (l,r)=if from_side{(proj[j-1],proj[j])}else{(s[j-1].d,s[j].d)};
    let f=((a-l)/(r-l).max(1e-12)).clamp(0.,1.);
    (j,f,lerp(s[j-1].d,s[j].d,f),lerp(proj[j-1],proj[j],f))
}
fn place(d:&Design,s:&Solved,spec:Fitting)->Placement{
    let mut p=Placement{spec,mark:None,length:0.,projected:0.,band:0.,stop:None,holds:vec![],wrap_issue:String::new()};
    let f=&p.spec;
    if !project::available(s,&d.g,&f.tube){
        p.holds.push("The tube is not in this frame.".into());return p
    }
    let m=&s.tubes[&f.tube];
    let proj=projection(m);
    p.length=m.length;p.projected=*proj.last().unwrap();
    let span=if f.side{p.projected}else{m.length};
    let station=if f.from_b{span-f.offset}else{f.offset};
    if !m.form_ok||m.overrun>0.00001{
        p.holds.push("Resolve the tube bends before laying out this fitting.".into());return p
    }
    if !(0.0..=span).contains(&station)||span<0.01||m.stations.len()<2{
        p.holds.push("The mark lies outside the tube.".into());return p
    }
    let (j,t,a,side_a)=location(m,&proj,station,f.side);
    let b=m.length-a;
    let section=|n:f64|{
        let (k,w,_,_)=location(m,&proj,n,false);
        let (l,r)=(&m.stations[k-1],&m.stations[k]);
        l.cross().mix(r.cross(),w)
    };
    let (l,r)=(&m.stations[j-1],&m.stations[j]);
    let (h,w)=(lerp(l.h,r.h,t),lerp(l.w,r.w,t));
    let (center,axis,carried,back)=pose(m,a);
    if axis.perp().len()<0.0001||carried.len()<0.5||back.len()<0.5||h.min(w)<0.001{
        p.holds.push("No stable clock reference at this section.".into());return p
    }
    let high=axis.perp().norm();
    let radial=rotate(high,axis,f.clock.to_radians());
    let cross=axis.cross(high);
    let cut=l.cross().mix(r.cross(),t);
    let (scale,nh,nw)=cut.edge(cos(f.clock),sin(f.clock));
    let skin=center+radial*scale;
    let normal=(high*nh+cross*nw).norm();
    let profile=if f.tube.ends_with('L')&&!d.g.asymmetric{&d.tubes[&f.tube[..2]]}else{&d.tubes[&f.tube]};
    let wall=profile.gauge_at(a,m.length,m.stock_plan.zone_a,m.stock_plan.zone_b);
    let half=f.length*0.5;
    if f.kind=="boss"&&(f.width-f.length).abs()>0.001{p.holds.push("Match length and width for a round boss.".into());}
    if f.kind=="port"&&f.length<f.width{p.holds.push("The port length must cover its width.".into());}
    if f.width>=h.min(w){p.holds.push("The fitting spans the tube diameter.".into());}
    if !m.pattern_ok{p.holds.push("An end cut is unresolved.".into());}
    let mut room=(a-m.stock_plan.deep_a.max(0.)).min(b-m.stock_plan.deep_b.max(0.));
    if room<half{p.holds.push("The footprint reaches a joint or miter.".into());}
    for (i,bend) in m.bends.iter().enumerate(){
        let gap=(bend.run-a).max(a-bend.run-bend.arc);
        if gap<half{p.holds.push(format!("Footprint reaches bend {}.",i+1))}
        room=room.min(gap);
    }
    if let Some(other)=crate::mounts::landing(d,s,&f.tube,a,skin,half.max(f.width*0.5)){
        p.holds.push(format!("Fitting reaches the {} joint. Check the weld area.",other.to_uppercase()))
    }
    if f.tube=="st"&&f.kind!="guide"&&!f.flush{p.stop=Some((b-half).max(0.))}
    let ext=room.min((half+8.).max(12.)).max(0.);
    let round=|s:crate::sections::Cross|!s.formed()&&(s.h-h).abs().max((s.w-h).abs())<0.001;
    if !round(cut)||!round(section(a-ext))||!round(section(a+ext))||
        m.stations.iter().any(|r|(r.d-a).abs()<=ext&&!round(r.cross())){
        p.wrap_issue="A paper band needs a round, constant diameter. Verify the clock on the formed tube.".into();
    }else if ext<half+1.{
        p.wrap_issue="Too close to a bend or cut for a flat band.".into();
    }else{
        p.band=ext*2.;
    }
    p.mark=Some(Mark{a,b,side_a,side_b:p.projected-side_a,center,skin,axis,ray:radial,normal,h,w,wall,
        clock_a:clock(f.clock),clock_b:clock(-f.clock),blank_a:clock(phase(axis,carried,radial)),blank_b:clock(phase(-axis,back,radial)),
        tip_a:(m.pattern_ok&&a>=m.trim_a).then_some(a-m.trim_a),tip_b:(m.pattern_ok&&b>=m.trim_b).then_some(b-m.trim_b)});
    p
}

// Broad-phase footprint check. The cylinder chord is no longer than the
// corresponding surface arc, keeping a close call on the review list.
fn conflict(a:&Mark,f:&Fitting,b:f64,normal:V,length:f64,width:f64)->bool{
    let along=(a.a-b).abs();
    if along>=0.5*(length+f.length){return false}
    let across=(a.ray-normal).len()*a.h.min(a.w)*0.5;
    across<0.5*(width+f.width)
}
pub fn conflicts_with_row(rows:&[Placement],g:&crate::mounts::Plan)->bool{
    rows.iter().filter(|p|p.spec.enabled&&p.spec.tube==g.spec.tube).any(|p|{
        p.mark.as_ref().is_some_and(|a|g.marks.iter().any(|b|conflict(a,&p.spec,b.a,b.normal,g.spec.diameter,g.spec.diameter)))
    })
}
pub fn evaluate(d:&Design,s:&mut Solved){
    let mut rows:Vec<_>=d.routes.iter().cloned().map(|f|place(d,s,f)).collect();
    let mut stop=f64::INFINITY;
    for (i,p) in rows.iter_mut().enumerate(){
        let Some(a)=&p.mark else{continue};
        if let Some(t)=p.stop{
            if p.spec.enabled{stop=stop.min(t)}
            if t<s.m["postInsertion"]+d.g.post_allowance-0.001{
                p.holds.push(format!("Check internal clearance. The fitting extends {:.2} mm into the post and routing allowance.",s.m["postInsertion"]+d.g.post_allowance-t));
            }
        }
        for (k,g) in s.mounts.iter_mut().enumerate().filter(|(_,g)|g.spec.installed()&&g.spec.tube==p.spec.tube){
            for b in &g.marks{
                if conflict(a,&p.spec,b.a,b.normal,g.spec.diameter,g.spec.diameter){
                    if p.spec.enabled{g.holds.push(format!("Check boss {} against fitting {}.",b.number,i+1));}
                    p.holds.push(format!("Check overlap with boss row {}, mark {}.",k+1,b.number));
                }
            }
        }
    }
    for j in 1..rows.len(){
        let (prev,tail)=rows.split_at_mut(j);
        let v=&mut tail[0];
        let Some(b)=&v.mark else{continue};
        for (i,p) in prev.iter_mut().enumerate(){
            if v.spec.tube!=p.spec.tube{continue}
            let Some(a)=&p.mark else{continue};
            if conflict(a,&p.spec,b.a,b.ray,v.spec.length,v.spec.width){
                if v.spec.enabled{p.holds.push(format!("Footprint near fitting {}.",j+1));}
                if p.spec.enabled{v.holds.push(format!("Footprint near fitting {}.",i+1));}
            }
        }
    }
    for (i,p) in rows.iter_mut().enumerate(){
        if !p.holds.is_empty(){
            p.band=0.;
            if p.spec.enabled{s.flag("error",&p.spec.tube,&format!("fitting/{}",i+1),format!("Fitting {} · {}",i+1,p.holds[0]));}
        }
    }
    if stop.is_finite(){s.set("fittingStop",stop)}
    s.routes=rows;
}
