//! Closest points between a formed stay and axisymmetric envelopes.
//!
//! X forward, Y up, Z toward the drivetrain. At every centerline station,
//! height is normal to the side projection and width is perpendicular to
//! both the tangent and the height vector. Preserve that local ellipse
//! through rolls, tapers and bends. This is a layout check, not a strength
//! analysis or a manufacturer-specific mesh of the crank or teeth.
use crate::{form::rotate,math::*,model::{Design,Member,Solved}};
use serde::Serialize;
use std::f64::consts::{PI,TAU};

#[derive(Debug,Clone,Serialize,Default)]
#[serde(rename_all="camelCase")]
pub struct Contact {
    #[serde(skip_serializing_if="Vec::is_empty")] pub outline:Vec<[f64;2]>,
    #[serde(skip_serializing_if="String::is_empty")] pub origin:String,
    pub id:String,
    pub kind:String,
    pub index:usize,
    pub valid:bool,
    pub measured:bool,
    pub axis:V,
    pub low:f64,
    pub high:f64,
    pub face:f64,
    pub thickness:f64,
    pub gap:f64,
    pub station:f64,
    pub center:V,
    pub tangent:V,
    pub h:f64,
    pub w:f64,
    pub surface:V,
    pub target:V,
}
#[derive(Clone,Copy)]
struct Envelope<'a> {
    outline:&'a [[f64;2]],
    axis:V, tire:bool, low:f64, high:f64, face:f64, sign:f64, thickness:f64, measured:bool
}
impl Envelope<'_> {
    // For a ring or arm, the area outboard of the inner face in the
    // swept radial band is treated as occupied. This catches a stay
    // crossing through the part, even if the surface exits on its far side.
    fn closest(self,p:V)->(f64,V){
        let planar=p.side()-self.axis;
        let r=planar.len();
        let direction=if r<1e-10{xy(1.,0.)}else{planar/r};
        if self.tire {
            let c=self.axis+direction*((self.low+self.high)/2.);
            let radius=(self.high-self.low)/2.;
            let delta=p-c;
            let l=delta.len();
            let unit=if l>1e-10{delta/l}else{Z};
            return (l-radius,c+unit*radius);
        }
        if !self.outline.is_empty(){
            let rows=self.outline;
            let z=p.z*self.sign;
            let filled=(self.low..=self.high).contains(&r)&&z>=crate::arms::inside(rows,r);
            // Find the shortest segment to any sampled face or to either
            // end wall. Include a vertical step at the edge of a boot.
            let mut best=(f64::INFINITY,0.,0.);
            let mut check=|x:f64,y:f64|{
                let d=(x-r).powi(2)+(y-z).powi(2);
                if d<best.0{best=(d,x,y)}
            };
            check(self.low,z.max(rows[0][1]));
            check(self.high,z.max(rows[rows.len()-1][1]));
            for pair in rows.windows(2){
                let ([a,b],[c,d])=(pair[0],pair[1]);
                let (x,y)=(c-a,d-b);
                let t=(((r-a)*x+(z-b)*y)/(x*x+y*y).max(1e-20)).clamp(0.,1.);
                check(a+x*t,b+y*t);
            }
            return (if filled{-best.0.sqrt()}else{best.0.sqrt()},self.axis+direction*best.1+Z*(best.2*self.sign))
        }
        let edge=r.clamp(self.low,self.high);
        let radial=(r-self.high).max(self.low-r);
        let lateral=(self.face-p.z)*self.sign;
        if radial<0.&&lateral<0.{
            if lateral>=radial{return(lateral,p.side()+Z*self.face)}
            let rim=if r-self.high>=self.low-r{self.high}else{self.low};
            return(radial,self.axis+direction*rim+Z*p.z)
        }
        let dist=radial.max(0.).hypot(lateral.max(0.));
        (dist,self.axis+direction*edge+Z*if lateral>0.{self.face}else{p.z})
    }
}

// Cheap screening for the bend planner. Reuse each fitted envelope,
// including the measured crank stations and all enabled rings. A tangent
// plane estimate is only a search score. Reported gaps always come from
// surface_contact on a complete, re-solved frame.
impl Contact {
    pub(crate) fn screen(&self, m: &Member) -> f64 {
        let e=Envelope{outline:&self.outline,axis:self.axis,tire:self.kind=="tire",
            low:self.low,high:self.high,face:self.face,sign:if self.id.ends_with('L'){-1.}else{1.},
            thickness:self.thickness,measured:self.measured};
        let mut best=f64::INFINITY;
        let st=&m.stations;
        for (i,s) in st.iter().enumerate(){
            let r=(s.p.side()-self.axis).len();
            if e.tire || best>=0. {
                let bound=s.cross().bound();
                if (r-self.high).max(self.low-r)>bound+best.max(0.) {continue}
            }
            let (d,q)=e.closest(s.p);
            if d-s.cross().bound()>=best{continue}
            let v=(st[(i+1).min(st.len()-1)].p-st[i.saturating_sub(1)].p).norm();
            let up=v.perp().norm();
            let normal=(s.p-q).norm();
            let a=normal.dot(up).abs();
            let b=normal.dot(v.cross(up)).abs();
            let support=if d.abs()<1e-8{s.cross().bound()}else{
                s.flat_h*a+s.flat_w*b+((s.h/2.-s.flat_h)*a).hypot((s.w/2.-s.flat_w)*b)
            };
            best=best.min(d-support);
        }
        best
    }
}

#[derive(Clone,Copy)]
struct Section {
    d:f64,center:V,tangent:V,up:V,across:V,h:f64,w:f64,cross:crate::sections::Cross
}
impl Section {
    fn at(m:&Member,d:f64)->Self{
        let d=d.clamp(0.,m.length);
        let list=&m.stations;
        let i=list.partition_point(|p|p.d<d).clamp(1,list.len()-1);
        let a=&list[i-1];let b=&list[i];
        let fraction=((d-a.d)/(b.d-a.d).max(1e-10)).clamp(0.,1.);
        let h=lerp(a.h,b.h,fraction);
        let w=lerp(a.w,b.w,fraction);
        let mut tangent=(b.p-a.p).norm();
        let mut center=a.p.lerp(b.p,fraction);
        for bend in &m.bends{
            if d<bend.run-1e-8{break}
            if d>bend.run+bend.arc+1e-8{continue}
            let arm=bend.start-bend.center;
            let axis=arm.cross(bend.end-bend.center).norm();
            let local=rotate(arm,axis,(d-bend.run)/bend.radius);
            center=bend.center+local;
            tangent=axis.cross(local).norm();
            break
        }
        let up=crate::fork::stripe(&m.id,tangent,m.fork_angle).unwrap_or_else(||if tangent.side().len()<1e-9{xy(0.,1.)}else{tangent.perp().norm()});
        Self{d,center,tangent,up,across:tangent.cross(up).norm(),h,w,cross:a.cross().mix(b.cross(),fraction)}
    }
    fn surface(self,s:f64,c:f64)->V{let (x,y)=self.cross.point(c,s);self.center+self.up*x+self.across*y}
}
#[derive(Clone,Copy)]
struct Candidate {d:f64,phi:f64,gap:f64}
pub(crate) fn front_contact(m:&Member,g:&crate::model::Geometry,axle:V)->Contact{
    let e=Envelope{outline:&[],axis:axle,tire:true,low:g.front_dia/2.-g.front_tire,
      high:g.front_dia/2.,face:0.,sign:1.,thickness:g.front_tire,measured:false};
    let lo=m.trim_a.clamp(0.,m.length);
    let hi=(m.length-m.trim_b).clamp(lo,m.length);
    surface_contact(m,e,"frontTire",0,lo,hi)
}
fn contact(m:&Member,e:Envelope<'_>,kind:&str,index:usize)->Contact{
    surface_contact(m,e,kind,index,0.,m.length)
}
fn surface_contact(m:&Member,e:Envelope<'_>,kind:&str,index:usize,lo:f64,hi:f64)->Contact{
    const SAMPLES:usize=32;
    let mut best=Candidate{d:0.,phi:0.,gap:f64::INFINITY};
    let step=TAU/SAMPLES as f64;
    let angles:[(f64,f64);SAMPLES]=std::array::from_fn(|i|(i as f64*step).sin_cos());
    // Use a bounding circle large enough for every corner of a formed section.
    for st in &m.stations{
        if st.d>=lo&&st.d<=hi&&e.closest(st.p).0-st.cross().bound()>best.gap+0.1{continue}
        let section=Section::at(m,st.d.clamp(lo,hi));
        for (j,(s,c)) in angles.iter().copied().enumerate(){
            let gap=e.closest(section.surface(s,c)).0;
            if gap<best.gap{best=Candidate{d:st.d,phi:j as f64*step,gap}}
        }
    }
    // Refine in both station and azimuth. This removes quantization at a
    // ring edge and on the inside of a bend between preview vertices.
    let (mut ds,mut da)=(2.5,step/2.);
    for _ in 0..38{
        let initial=best;
        for dd in [-ds,0.,ds]{
            let section=Section::at(m,(initial.d+dd).clamp(lo,hi));
            for delta in [-da,0.,da]{
                let phi=initial.phi+delta;
                let (s,c)=phi.sin_cos();
                let gap=e.closest(section.surface(s,c)).0;
                if gap<best.gap-1e-11{best=Candidate{d:section.d,phi,gap}}
            }
        }
        if best.gap==initial.gap{
            ds*=0.5;da*=0.5;
            if ds<0.00005{break}
        }
    }
    let section=Section::at(m,best.d);
    let (s,c)=best.phi.sin_cos();
    let surface=section.surface(s,c);
    let (gap,target)=e.closest(surface);
    Contact{outline:vec![],origin:String::new(),id:m.id.clone(),kind:kind.into(),index,valid:m.form_ok,measured:e.measured,
        axis:e.axis,low:e.low,high:e.high,face:e.face,thickness:e.thickness,gap,station:section.d,
        center:section.center,tangent:section.tangent,h:section.h,w:section.w,surface,target}
}

/// Radius of an unmeasured tooth envelope. Legacy profiles follow the
/// saved drawing convention. Actual OD data always take priority.
pub(crate) fn outside_radius(g:&crate::model::Geometry,teeth:f64)->f64{
    let pitch=g.chain_pitch/(2.*(PI/teeth).sin());
    if g.legacy_ring_profile{
        pitch+if g.drive=="belt"||teeth<16.{-1.}else{3.2+((teeth-24.)/28.).trunc()*0.08}
    }else{pitch+4.}
}
pub fn populate(d:&Design,out:&mut Solved){
    let g=&d.g;
    let tire=Envelope{outline:&[],axis:out.p["rear"],tire:true,low:g.rear_dia/2.-g.rear_tire,high:g.rear_dia/2.,face:0.,sign:1.,thickness:g.rear_tire,measured:false};
    for key in ["cs","csL","ss","ssL"]{
        let c=contact(&out.tubes[key],tire,"tire",0);
        // A held path is drawn on its chord. Its preview is never a dimension.
        out.set(&format!("{key}Gap"),if c.valid{c.gap}else{999.});
        if c.valid{out.set(&format!("{key}GapStation"),c.station);}
        out.pt(&format!("{key}Near"),c.center);
        out.pt(&format!("{key}Skin"),c.surface);
        out.pt(&format!("{key}Tire"),c.target);
        out.gaps.push(c);
    }
    let mut ring_gap=999.0_f64;let mut arm_gap=999.0_f64;
    if g.bb_present{
        let rings=[(g.ring,g.ring_dia),(g.ring2,g.inner_ring_dia),(g.ring3,g.third_ring_dia)];
        let count=rings.iter().filter(|(n,_)|*n>=5.).count() as f64;
        let offset=if g.chainline_mid{(count-1.)*g.ring_spacing/2.}else{0.};
        let outer=g.chain_line+offset;
        out.set("outerRingLine",outer);
        let mut spacing=0.;
        for (i,(teeth,dia)) in rings.into_iter().enumerate(){
            if teeth<5.{continue}
            let high=if dia>0.{dia/2.}else{outside_radius(g,teeth)};
            let face=outer-spacing-g.ring_thick/2.;
            let e=Envelope{outline:&[],axis:O,tire:false,low:(high-14.).max(0.),high,face,sign:1.,thickness:g.ring_thick,measured:dia>0.};
            let c=contact(&out.tubes["cs"],e,"ring",i);
            if c.valid{ring_gap=ring_gap.min(c.gap);}
            out.gaps.push(c);
            spacing+=g.ring_spacing;
        }
        if let Some(arms)=crate::arms::pair(g,out){
            for (key,sign,rows) in [("cs",1.,arms.right),("csL",-1.,arms.left)]{
                let low=rows[0][0];let high=rows[rows.len()-1][0];
                let e=Envelope{axis:O,tire:false,low,high,face:rows[0][1]*sign,sign,thickness:g.crank_thick,
                    measured:arms.source=="Measured stations",outline:if arms.source=="Flat estimate"&&g.arm_boot==0.{&[]}else{&rows}};
                let mut c=contact(&out.tubes[key],e,"arm",0);
                if c.valid{arm_gap=arm_gap.min(c.gap);}
                c.face=sign*crate::arms::inside(&rows,c.target.side().len());
                c.origin=match arms.source{
                    "SRAM"=>if sign>0.{"SRAM W5 · outer arm"}else{"SRAM W1–W7"},
                    label=>label
                }.into();
                c.outline=rows;
                out.set(&format!("{key}ArmGap"),if c.valid{c.gap}else{999.});
                out.gaps.push(c);
            }
        }
    }
    out.set("ringGap",ring_gap);out.set("crankGap",arm_gap);
}



use serde_json::{Value,json};

fn trial_envelope(s:&Solved,diameter:f64,width:f64)->Envelope<'static>{
    let radius=diameter/2.;
    Envelope{outline:&[],axis:s.p["rear"],tire:true,low:radius-width,high:radius,face:0.,thickness:width,sign:1.,measured:false}
}

/// Evaluate the actual stays and bridges at a different rear axle, keeping
/// every tube, bend, and bridge fixed. The seat and BB gaps need a fresh datum.
pub(crate) fn axle_gaps(d:&Design,s:&Solved,rear:V)->Vec<(&'static str,f64)>{
    let g=&d.g;
    let r=g.rear_dia/2.;
    let e=Envelope{axis:rear,..trial_envelope(s,g.rear_dia,g.rear_tire)};
    let mut list=vec![];
    for id in ["cs","csL","ss","ssL"]{
        list.push((id,contact(&s.tubes[id],e,"tire",0).gap));
    }
    list.push(("st",crate::solve::closest_section(&s.tubes["st"],rear).0-r));
    if g.bb_present{list.push(("bb",rear.len()-d.tubes["bb"].h/2.-r));}
    if g.enable_c_s_bridge{list.push(("cbr",crate::bridges::tire_gap(&s.tubes["cbr"],rear,g.rear_dia,g.rear_tire)));}
    if g.enable_s_s_bridge{list.push(("sbr",crate::bridges::tire_gap(&s.tubes["sbr"],rear,g.rear_dia,g.rear_tire)));}
    list
}

fn tire_margins(d:&Design,s:&Solved,diameter:f64,width:f64)->Vec<(&'static str,f64)>{
    let e=trial_envelope(s,diameter,width);
    let mut list=vec![];
    for id in ["cs","csL","ss","ssL"]{
        list.push((id,contact(&s.tubes[id],e,"tire",0).gap));
    }
    let g=&d.g;
    let change=(g.rear_dia-diameter)/2.;
    list.push(("st",s.m["seatTireGap"]+change));
    if g.bb_present{list.push(("bb",s.m["bbTireGap"]+change));}
    if g.enable_c_s_bridge{list.push(("bridgeCS",crate::bridges::tire_gap(&s.tubes["cbr"],s.p["rear"],diameter,width)));}
    if g.enable_s_s_bridge{list.push(("bridgeSS",crate::bridges::tire_gap(&s.tubes["sbr"],s.p["rear"],diameter,width)));}
    list
}
fn limiting(gaps:&[(&'static str,f64)])->(&'static str,f64){
    gaps.iter().copied().min_by(|a,b|a.1.total_cmp(&b.1)).unwrap()
}

/// Preview envelopes on fixed, solved tubing. Never update the frame
/// constraints in a trial. Front-end geometry is evaluated by travel_curve.
pub fn limits(d:&Design,s:&Solved,args:&Value)->Result<Value,String>{
    let g=&d.g;
    let number=|k:&str,current:f64|->Result<f64,String>{
        args.get(k).map_or(Ok(current),|v|v.as_f64().ok_or_else(||format!("Specify {k} in mm.")))
    };
    let width=number("width",g.rear_tire)?;
    let diameter=number("diameter",g.rear_dia)?;
    let target=number("target",g.min_gap)?;
    let line=number("chainLine",g.chain_line)?;
    if !(1.0..=300.).contains(&width)||!(60.0..=2500.).contains(&diameter)||diameter<=width*2.||
        !(0.0..=150.).contains(&target)||!(0.0..=240.).contains(&line){
        return Err("Check the mounted diameter, tire width, clearance target and chainline.".into())
    }
    let held=["cs","csL","ss","ssL","st","cbr","sbr"].into_iter().filter(|id|s.tubes.get(*id).is_some_and(|m|!m.form_ok)).collect::<Vec<_>>();
    let gaps=tire_margins(d,s,diameter,width);
    let (feature,gap)=limiting(&gaps);
    // With a fixed outside radius, broader round cross sections contain
    // narrower ones. That makes width a monotone search for a given gap.
    let cap=(diameter/2.-0.1).min(180.);
    let mut low=0.;let mut high=cap;
    let mut width_feature=feature;
    let mut capped=false;
    if held.is_empty(){
        for _ in 0..14{
            let w=(low+high)*0.5;
            let (id,free)=limiting(&tire_margins(d,s,diameter,w));
            width_feature=id;
            if free>=target{low=w}else{high=w}
        }
        capped=low>cap-0.02;
    }
    let max_width=if low>=1.&&held.is_empty(){Some((low*10.).floor()/10.)}else{None};
    let mut widths:Vec<f64>=(0..9).map(|n|(width+((n-4)*4) as f64).clamp(1.,cap)).collect();
    if let Some(w)=max_width{widths.push(w)}
    widths.push(width);
    widths.sort_by(f64::total_cmp);widths.dedup_by(|a,b|(*a-*b).abs()<0.002);
    let mut tires=vec![];
    for w in widths.into_iter().filter(|_|held.is_empty()){
        let clear=tire_margins(d,s,diameter,w);
        let (id,gap)=limiting(&clear);
        tires.push(json!({"width":w,"gap":gap,"against":id,"cs":clear[0].1.min(clear[1].1),"ss":clear[2].1.min(clear[3].1)}));
    }
    let mut rings=vec![];
    if g.bb_present&&s.tubes["cs"].form_ok{
        let line_outer=line+s.m["outerRingLine"]-g.chain_line;
        let mut sizes:Vec<f64>=(-6..=6).map(|k|(g.ring+(k*2) as f64).clamp(5.,220.)).collect();
        sizes.dedup();
        for count in sizes{
            let measured=(count-g.ring).abs()<1e-7&&g.ring_dia>0.;
            let r=if measured{g.ring_dia*0.5}else{outside_radius(g,count)};
            let e=Envelope{outline:&[],axis:O,tire:false,low:(r-14.).max(0.),high:r,face:line_outer-g.ring_thick/2.,sign:1.,thickness:g.ring_thick,measured};
            let c=contact(&s.tubes["cs"],e,"ring",0);
            rings.push(json!({"teeth":count,"diameter":r*2.,"measured":measured,"gap":c.gap,"station":c.station}));
        }
    }
    let values=gaps.iter().filter(|(k,_)|match *k{
        "bridgeSS"=>!held.contains(&"sbr"),"bridgeCS"=>!held.contains(&"cbr"),_=>!held.contains(k)
    }).map(|(k,n)|(k.to_string(),json!(n))).collect::<serde_json::Map<_,_>>();
    Ok(json!({"contacts":s.gaps.iter().filter(|x|x.valid).collect::<Vec<_>>(),"fixedFrame":true,"width":width,"diameter":diameter,"target":target,
        "limiting":held.is_empty().then_some(feature),"gap":held.is_empty().then_some(gap),"gaps":values,"held":held,"maxWidth":max_width,"maxFeature":held.is_empty().then_some(width_feature),
        "capped":capped,"tires":tires,"chainLine":line,"rings":rings,"yoke":g.yoke,
        "assumptions":"Contacts describe the current frame. Trials hold stay positions fixed. Width scan uses round sections at one outside diameter. Ring scan tests the outer ring only. Excludes yoke shape, spider, chain, knobs, runout, flex, fenders and hardware. Resolve held stays before use."}))
}

