//! Surface intersections for wrap templates. Profile x is arc length around
//! the cut tube, not degrees * average radius (important on an oval).
use crate::{math::*,model::*};
mod surface;
pub(crate) mod cluster;
pub mod contact;
use contact::Cause;
mod saw;
pub mod order;
use serde_json::Value;
use surface::{Frame,Receiver,Hit};
use std::f64::consts::TAU;
use serde::Serialize;

/// Diameter of the receiving surface over this pass's actual contact line.
/// A tapered range is a stock-removal reference. A round tool cannot cut
/// the entire final surface of a taper in one pass.
#[derive(Serialize,Debug,Clone,Copy)]
#[serde(tag="kind",rename_all="camelCase")]
pub enum HoleSaw{
    Exact{diameter:f64},
    Taper{min:f64,max:f64},
    Profile,
}
#[derive(Serialize,Debug,Clone)]
pub struct Setup {
    #[serde(rename="holeSaw")]
    pub hole_saw:Option<HoleSaw>,
    pub receiver:String,pub angle:f64,pub tilt:f64,pub rise:bool,pub stripe:f64,pub drive:f64,
    pub offset:f64,pub along:f64,pub diameter:f64,pub shaped:bool,pub axis:V,pub direction:V,
}
/// Local stock envelope along the end axis, with distances measured from
/// the joint datum into material. Radius rates are signed mm/mm. The first
/// tangent or the next change in the tube profile ends the usable interval.
#[derive(Serialize,Debug,Clone,Copy)]
#[serde(rename_all="camelCase")]
pub struct EndStock{
    pub height_rate:f64,pub width_rate:f64,pub run:f64,
    pub flat_h:f64,pub flat_w:f64,
}
impl EndStock{
    fn new(m:&Member,end_b:bool,straight:f64)->Self{
        let section=|i:usize|&m.stations[if end_b{m.stations.len()-1-i}else{i}];
        let base=section(0);
        let mut result=Self{height_rate:0.,width_rate:0.,run:straight.max(0.),flat_h:base.flat_h,flat_w:base.flat_w};
        let mut last=0.;
        // form::member includes the exact start and end of a taper. Walking
        // these stations handles both a reversed profile and a curved stay
        // whose final straight generator extends past a taper transition.
        for i in 1..m.stations.len(){
            let s=section(i);
            let d=(base.d-s.d).abs();
            if d<1e-7{continue}
            if (base.formed()||s.formed())&&((s.flat_h-base.flat_h).abs()>1e-8||(s.flat_w-base.flat_w).abs()>1e-8
                ||(s.h-base.h).abs()>1e-8||(s.w-base.w).abs()>1e-8){
                result.run=last;
                break
            }
            if last==0.{
                let slope=|delta:f64|if delta.abs()<1e-10{0.}else{delta/(2.*d)};
                result.height_rate=slope(s.h-base.h);
                result.width_rate=slope(s.w-base.w);
            }else if (s.h-base.h-2.*d*result.height_rate).abs()>1e-6
                ||(s.w-base.w-2.*d*result.width_rate).abs()>1e-6 {
                result.run=result.run.min(last);
                break
            }
            if d>=straight-1e-7{break}
            last=d;
        }
        result
    }
    pub fn formed(self)->bool{self.flat_h>1e-8||self.flat_w>1e-8}
    pub fn cross(self,h:f64,w:f64)->crate::sections::Cross{
        crate::sections::Cross{h,w,flat_h:self.flat_h,flat_w:self.flat_w}
    }
    pub fn varying(self)->bool{self.height_rate!=0.||self.width_rate!=0.}
    pub fn split(self)->bool{self.height_rate<0.||self.width_rate<0.}
}
#[derive(Serialize,Debug,Clone)]
pub struct Pattern{
    #[serde(skip_serializing_if="Option::is_none")]
    pub coverage:Option<contact::Coverage>,
    /// Least axial distance to a face, only for fully resolved contact
    /// on a straight stay receiver (or to the edges of a measured pad).
    pub face_margin:Option<f64>,
    pub stock:EndStock,
    #[serde(rename="guideId")] pub guide_id:String,
    #[serde(skip_serializing_if="Option::is_none")]
    pub trial:Option<saw::Trial>,
    #[serde(skip_serializing_if="Option::is_none")]
    pub hood:Option<crate::hood::Report>,
    pub id:String,pub end:String,pub into:String,pub width:f64,pub lo:f64,pub hi:f64,
    pub angle:f64,pub points:Vec<[f64;2]>,pub issue:Option<String>,pub approximation:bool,
    pub height:f64, pub breadth:f64, pub setups:Vec<Setup>, pub longest:f64, pub shortest:f64,
    pub straight:f64, pub taper:f64,pub parallel:f64,pub source:Vec<u8>,
    /// Signed change in radius per axial millimeter toward the free stock.
    pub cone:f64,
}
/// One generator per 2.5° plus the closing sample. Keep the solver's
/// signed depths, radius slopes and exact axis convention at both ends.
/// A held end deliberately has no visual cut to mistake for a usable rim.
#[derive(Serialize, Debug, Clone)]
pub struct Rim {
    stock: EndStock,
    hi: f64,
    #[serde(skip_serializing_if="Option::is_none")]
    secondary: Option<&'static str>,
    depths: Vec<f64>,
}
impl Rim {
    pub(crate) fn solved(pattern: &Option<Pattern>) -> Option<Self> {
        let p = pattern.as_ref().filter(|p| p.issue.is_none())?;
        Some(Self {
            stock: p.stock,
            hi: p.hi,
            secondary: if p.into=="bb"&&p.source.contains(&1) {
                match p.id.as_str(){"dt"=>Some("st"),"st"=>Some("dt"),_=>None}
            }else{None},
            depths: p.points.iter().step_by(5).map(|v| v[1]).collect(),
        })
    }
}
#[derive(Default)]
struct Contacted {first:Option<Frame>,non_circular:bool,min:f64,max:f64}
impl Contacted {
    fn add(&mut self,hit:Hit){
        let f=hit.frame;
        if self.first.is_none(){self.min=2.*f.r;self.max=self.min}
        self.min=self.min.min(2.*f.r);
        self.max=self.max.max(2.*f.r);
        let first=self.first.get_or_insert(f);
        self.non_circular|=hit.curved||f.formed()||(f.r-f.s).abs()>1e-7||
             first.axis.distance(f.axis)>0.00001||(first.origin-f.origin).cross(first.axis).len()>0.001;
    }
    fn setting(&self,fallback:Frame,dir:V,normal:V,lateral:V,end:V,key:&str)->Setup{
        let saw=self.first.map(|_|if self.non_circular{
            HoleSaw::Profile
        }else if self.max-self.min>1e-7{
            HoleSaw::Taper{min:self.min,max:self.max}
        }else{
            HoleSaw::Exact{diameter:self.min}
        });
        let shaped=!matches!(saw,Some(HoleSaw::Exact{..}));
        let frame=if shaped{fallback}else{self.first.unwrap_or(fallback)};
        let mut result=setup(&frame,dir,normal,lateral,end,key,shaped);
        result.hole_saw=saw;
        result
    }
}
fn setup(surf:&Frame,dir:V,normal:V,lateral:V,end:V,into:&str,shaped:bool)->Setup{
    // Operator sees the free stock to the right of a vertical cutter.
    // Choose the equivalent spindle direction keeping the stripe near 12.
    let axis=if surf.axis.dot(normal)< -1e-8{-surf.axis}else{surf.axis};
    let vertical=(axis-dir*dir.dot(axis)).norm();
    let toward=dir.cross(axis).norm();
    let delta=surf.origin-end;
    let proj=dir.dot(axis);
    let along=(delta.dot(dir)-delta.dot(axis)*proj)/(1.-proj*proj).max(1e-9);
    let angle=dir.angle_to(axis).min(dir.angle_to(-axis));
    let clock=|v:V|crate::form::phase(dir,vertical,v).rem_euclid(360.);
    Setup{hole_saw:None,receiver:into.into(),angle,tilt:90.-angle,rise:proj>=0.,stripe:clock(normal),drive:clock(lateral),
        offset:delta.dot(toward),along,diameter:2.*surf.r,shaped:shaped||(surf.r-surf.s).abs()>0.001,axis,direction:dir}
}
fn targets(g:&Geometry,id:&str)->(&'static str,&'static str){
    match id{
        "tt"=>if g.top_present{("st","ht")}else{("","")},
        "dt"=>if g.down_present{(if g.bb_present{"bb"}else{""},"ht")}else{("","")},
        "st"=>(if g.bb_present{"bb"}else{""},""),"brace"=>("st","dt"),
        "cbr"=>("cs","csL"),"sbr"=>("ss","ssL"),
        "cs"|"csL"=>("",if !g.bb_present||g.yoke&&(!g.yoke_ds||id=="cs"){""}else{"bb"}),
        "ss"|"ssL"=>("",if g.ss_mount=="topTube"{"tt"}else{"st"}),
        _=>("","")
    }
}
pub fn pattern(data:&Design,sol:&Solved,id:&str,end_b:bool,samples:usize)->Option<Pattern>{
    pattern_with_saws(data,sol,id,end_b,samples,&Value::Null)
}
pub fn pattern_with_saws(data:&Design,sol:&Solved,id:&str,end_b:bool,samples:usize,saws:&Value)->Option<Pattern>{
    pattern_pass(data,sol,id,end_b,samples,saws,true)
}
fn pattern_pass(data:&Design,sol:&Solved,id:&str,end_b:bool,samples:usize,saws:&Value,neighbors:bool)->Option<Pattern>{
    let m=sol.tubes.get(id)?;
    let extra=crate::extra::targets(data,id);
    let (a,b)=if crate::fork::member(id){crate::fork::targets(data,id)}else{extra.unwrap_or_else(||targets(&data.g,id))};
    let mut hood=if !end_b{crate::hood::Report::new(data,sol,id)}else{None};
    let into=if hood.is_some(){"hood"}else if end_b{b}else{a};
    if into.is_empty(){return None}
    let target=sol.tubes.get(into);
    let end=if end_b{m.b}else{m.a};
    let tube_dir=if end_b{m.end_dir()}else{m.start_dir()};
    let dir=if end_b{-tube_dir}else{tube_dir};
    let s=if end_b{m.stations.last()?}else{m.stations.first()?};
    let barrel=data.fork_build.as_ref().filter(|_|into=="forkBoss");
    let surf=if let Some(f)=barrel{Receiver::cylinder(end,f.boss_diameter)}else if let Some(ref pad)=hood{Receiver::cylinder(pad.center,pad.spec.od)}else{Receiver::new(target?,end)};
    let axis=surf.local.axis;
    let angle=dir.angle_to(axis).min(dir.angle_to(-axis));
    // On transverse bridges use the projected top and forward faces.
    let bridge=crate::bridges::is_bridge(id);
    let normal=if let Some(mark)=crate::fork::stripe(id,tube_dir,data.g.head_angle){mark}else if bridge{
        let up=xy(0.,1.);
        (up-tube_dir*up.dot(tube_dir)).norm()
    }else{tube_dir.perp().norm()};
    let lateral=tube_dir.cross(normal);
    let mut issue=None;
    let (h,w)=(s.h/2.,s.w/2.);
    let mut lo=f64::INFINITY;let mut hi=f64::NEG_INFINITY;
    let mut wrap=0.;
    let mut points=vec![];
    let limit=if end_b{m.bends.last().map(|b|m.length-b.run-b.arc)}else{m.bends.first().map(|b|b.run)}.unwrap_or(m.length);
    let (mut primary,mut relief)=(Contacted::default(),Contacted::default());
    let other=if into=="bb"&&id=="dt"&&data.g.st_first{Some("st")}else if into=="bb"&&id=="st"&&data.g.down_present&&!data.g.st_first{Some("dt")}else{None};
    let second=other.map(|k|(k,Receiver::new(&sol.tubes[k],end)));
    let mut source=vec![];
    let mut flags=Vec::with_capacity(samples);
    let mut edges=[0.;2];
    let face_target=target.filter(|t|extra.is_some()||matches!(id,"cs"|"csL"|"ss"|"ssL")&&t.bends.is_empty());
    let mut margin=f64::INFINITY;

    let stock=EndStock::new(m,end_b,limit);
    let kh=stock.height_rate;
    let kw=stock.width_rate;
    let cone=if (h-w).abs()<1e-7&&(kh-kw).abs()<1e-9{kh}else{0.};
    let (mut longest,mut shortest)=(0.,0.);
    let step=TAU/samples as f64;
    let speed=|a:f64|(h*a.sin()).hypot(w*a.cos());
    for i in 0..=samples{
        let a=i as f64*step;
        if stock.formed(){wrap=s.cross().perimeter_at(if i==samples{TAU}else{a})}
        else if i>0{wrap+=step*(speed(a-step)+4.*speed(a-step/2.)+speed(a))/6.;}
        let (y,z)=s.cross().point(a.cos(),a.sin());
        let p=end+normal*y+lateral*z;
        // The two semi-axes of a formed oval can change independently.
        // Keep the parameter fixed along its generator. Intersections use
        // unit rays, but all trim and registration dimensions remain axial.
        let vector=dir+normal*(a.cos()*kh)+lateral*(a.sin()*kw);
        let slant=1f64.hypot((a.cos()*kh).hypot(a.sin()*kw));
        let ray=vector/slant;
        let mut hit=surf.hit(p,ray);
        let mut pass=0;
        if let Some((_,cutter))=&second {
            if let Some(side)=cutter.hit(p,ray) {
                if hit.is_none_or(|q|side.d>q.d+1e-8) {
                    hit=Some(side);
                    pass=1;
                }
            }
        }
        source.push(pass);
        let mut cause=Cause::Clear;
        let d=if let Some(found)=hit{
            if i==0{edges[0]=2.*found.frame.r}
            if i*2==samples{edges[1]=2.*found.frame.r}
            if pass==0{primary.add(found)}else{relief.add(found)}
            if let Some(f)=barrel{
                let z=(p+ray*found.d).z*end.z.signum()-data.g.front_hub/2.;
                margin=margin.min(z.min(f.boss_width-z));
                if margin< -1e-5{
                    cause=Cause::Face;
                    issue=Some("Blade cut runs off the dropout barrel. Check the width and blade offset from the hub face.".into());
                }
            }
            if into=="fs"{
                let depth=(sol.p["crown"]-p-ray*found.d).dot(up(data.g.head_angle));
                margin=margin.min(depth.min(data.fork_build.as_ref()?.tail-depth));
                if depth< -1e-5{cause=Cause::Face;issue=Some("Joint reaches above the crown race. Lower the joint or revise the tube size.".into());}
            }
            if let Some(t)=face_target{
                let along=if extra.is_some(){found.station}else{(p+ray*found.d-t.a).dot(t.start_dir())};
                let (a,b)=if extra.is_some(){(t.stock_plan.deep_a,t.stock_plan.deep_b)}else{(0.,0.)};
                margin=margin.min((along-a).min(t.length-along-b));
                if extra.is_some()&&margin< -1e-5{
                    cause=Cause::Face;
                    issue=Some("The joint reaches a cut or end of its receiving tube. Move the attachment farther in.".into());
                }
            }
            if i<samples{if let Some(ref mut pad)=hood{
                let old=pad.coverage;
                pad.contact(i,p+ray*found.d);
                if pad.coverage==old{cause=Cause::Flange}
            }}
            found.d/slant
        }else{
            issue=Some(if surf.misses_face(p,ray){
                cause=Cause::Face;
                "The cut extends beyond the receiver face. Check the tube offsets."
            }else{
                cause=Cause::Miss;
                "The receiver does not cover the full circumference. No closed wrap exists for this joint."
            }.into());
            0.
        };
        if cause==Cause::Clear&&d>stock.run+0.0001{cause=Cause::Transition}
        if h+kh*d<=0.||w+kw*d<=0.{cause=Cause::Apex;issue=Some("The contour passes the apex of the taper. Check the joint.".into())}
        if d>stock.run+0.0001&&issue.is_none(){
            issue=Some("The contour crosses a change in the stock profile. Check taper position and length before making a template.".into())
        }
        if d>limit+0.0001{cause=Cause::Bend;issue=Some("The cut enters a bend. This straight-end wrap would be invalid.".into())}
        // On an ellipse the polar angle of a point differs from its parameter.
        let physical=||(w*a.sin()).atan2(h*a.cos()).to_degrees().rem_euclid(360.);
        if d<lo-1e-9{longest=physical()}
        if d>hi+1e-9{shortest=physical()}
        lo=lo.min(d);hi=hi.max(d);
        if i<samples{flags.push(cause)}
        points.push([wrap,d]);
    }
    if barrel.is_some_and(|f|f.boss_diameter<=data.g.front_axle){
        issue=Some("The dropout barrel must be larger than the axle bore.".into());
    }
    if (extra.is_some()||crate::fork::member(id))&&issue.is_none()&&m.stock_plan.deep_a+m.stock_plan.deep_b>=m.length-1e-6{
        issue=Some("The two cut envelopes overlap. Increase separation or reduce receiver sizes.".into());
    }
    let mut setups=vec![primary.setting(surf.local,dir,normal,lateral,end,into)];
    if let Some(ref mut pad)=hood{
        if let Some(why)=pad.finish(samples){issue=Some(why)}
        if neighbors&&pad.count==samples
            &&let Some(second)=crate::hood::neighbor::other(data,pad)
            &&let Some(peer)=pattern_pass(data,sol,second,false,samples,&Value::Null,false).and_then(|p|p.hood){
            pad.neighbor=crate::hood::neighbor::compare(pad,&peer,samples);
            if issue.is_none()&&pad.neighbor.as_ref().is_some_and(|n|n.overlap){
                issue=Some("Stay footprints touch or overlap on the same hood. Separate the chainstay and seatstay landings.".into());
            }
        }
    }
    if !m.form_ok || target.is_some_and(|m|!m.form_ok) {issue=Some(if bridge{"Check both stays and bridge placement before making a wrap."}else{"Fix this tube's bends before making a wrap."}.into())}
    if crate::extra::valid_id(into)&&target.is_some_and(|t|!t.pattern_ok){
        issue=Some(format!("Resolve the receiving tube {into} cuts before using this wrap."));
    }
    if let Some((key,other_surf))=second{
        if relief.first.is_some(){
            if !sol.tubes[key].form_ok{issue=Some("Resolve the receiving tube bends before making a relief cut.".into())}
            setups.push(relief.setting(other_surf.local,dir,normal,lateral,end,key));
        }
    }
    let profile=if id.ends_with('L')&&!data.g.asymmetric{&data.tubes[&id[..2]]}else{data.tubes.get(id).unwrap_or_else(||&data.tubes[&id[..2]])};
    let available=(m.length-profile.taper_start).max(0.0001);
    let tapered_len=if profile.taper>0.{profile.taper.min(available)}else{available};
    let taper=if m.stock_origin.is_some(){2.*kh.abs().max(kw.abs())}else{(profile.h-profile.h2).abs().max((profile.w-profile.w2).abs())/tapered_len.max(1e-5)};
    let parallel=if m.stock_origin.is_some(){if taper<1e-8{stock.run}else{0.}}else if taper<1e-8{m.length}else if end_b{available-tapered_len}else{profile.taper_start};
    // A changing oval is generally not developable. The physical rim and
    // tracing guide follow the true axes. Its flat outline is an estimate.
    let approximation=cone==0.&&stock.varying();
    if issue.is_none()&&lo< -0.0001&&stock.varying()&&(hood.is_some()||stock.run<m.length-1e-6){
        issue=Some("The cut needs material beyond the defined taper. Check the stock profile and joint position.".into())
    }
    if issue.is_none()&&hood.as_ref().is_some_and(|p|p.spec.draft){
        issue=Some("Draft flange. Confirm measurements in Stays → Joints → Hardware fit.".into())
    }
    if issue.is_none()&&sol.stay_joints.iter().any(|f|f.spec.id==id&&!f.holds.is_empty()){
        issue=Some("Resolve the opposite plug or socket in Stays → Joints → Hardware fit before cutting.".into())
    }
    if into=="tt"&&!data.g.top_present{issue=Some("The top tube is absent. Choose an installed receiver for the seatstays.".into())}
    if m.stock_origin.is_some()&&(
        stock.run<1e-6||(stock.formed()&&((h-stock.flat_h)-(w-stock.flat_w)).abs()>1e-6)){
        issue=Some("The end cut reaches a formed transition. Leave a constant section across the cut.".into())
    }
    if let Some(origin)=m.stock_origin{
        // A tip extending past the axis must also stay on the same slope.
        let from=if end_b{origin+m.length}else{origin};
        let sign=if end_b{-1.}else{1.};
        let invalid=|d:f64|{
            let q=profile.stock_section(from+sign*d);
            (q.h-2.*(h+d*kh)).abs()>1e-5||(q.w-2.*(w+d*kw)).abs()>1e-5||
                (q.flat_h-stock.flat_h).abs()>1e-6||(q.flat_w-stock.flat_w).abs()>1e-6
        };
        if issue.is_none()&&lo<0.&&(invalid(lo)||profile.sections.iter().any(|v|{
            let d=sign*(v.at-from);
            d>lo&&d<0.&&invalid(d)
        })){issue=Some("The projecting tip crosses a section change. Check the crop and joint position.".into())}
    }
    // With a partial hit there is no valid diameter range for this joint.
    if issue.is_some(){for pass in &mut setups{pass.hole_saw=None}}
    let coverage=if !stock.formed()&&(into!="tt"||data.g.top_present)&&issue.is_some()&&m.form_ok&&target.is_none_or(|m|m.form_ok){
        contact::report(&flags,h,w,end_b)
    }else{None};
    let face_margin=if issue.is_none(){hood.as_ref().map(|h|h.edge).or_else(||margin.is_finite().then_some(margin))}else{None};
    let mut p=Pattern{coverage,face_margin,guide_id:crate::guide::code(id,end_b),stock,trial:None,hood,height:2.*h,breadth:2.*w,straight:limit,cone,taper,parallel,source,setups,longest,shortest,id:id.into(),end:if end_b{"B"}else{"A"}.into(),into:into.into(),angle,width:wrap,lo,hi,points,issue,approximation};
    saw::fit(&mut p,edges,saws);
    Some(p)
}
pub fn lengths(data:&Design,out:&mut Solved){
    for id in ["st","dt","tt","cs","ss","csL","ssL","brace","cbr","sbr","fb","fbL","fc","fcL","fs"]
        .into_iter().chain(data.extra_tubes.iter().map(|t|t.id.as_str())){
        if !out.tubes.contains_key(id){continue;}
        let a=pattern(data,out,id,false,720);
        let b=pattern(data,out,id,true,720);
        for p in [&a,&b].into_iter().flatten(){
            if let Some(why)=&p.issue{
                let name=match id{
                    "tt"=>"Top tube","dt"=>"Down tube","st"=>"Seat tube","cs"=>"Chainstay · drive",
                    "csL"=>"Chainstay · non-drive","ss"=>"Seatstay · drive","ssL"=>"Seatstay · non-drive",
                    "fb"=>"Fork blade · drive","fbL"=>"Fork blade · non-drive","fc"=>"Crown tube · drive","fcL"=>"Crown tube · non-drive",
                    "cbr"=>"Chainstay bridge","sbr"=>"Seatstay bridge","brace"=>"Brace",_=>&data.tubes[id].label
                };
                let part=if p.hood.is_some(){"flange"}else{"miter"};
                out.flag("error",id,&format!("cut/{}",p.end),format!("{name} · {} {part} · {why}",p.end));
            }
        }
        let m=out.tubes.get_mut(id).unwrap();
        let trim=|v:&Option<Pattern>|v.as_ref().filter(|p|p.issue.is_none()).map_or(0.,|p|p.lo);
        let angle=|v:&Option<Pattern>|v.as_ref().map_or(90.,|p|p.angle);
        let target=|v:&Option<Pattern>|v.as_ref().map_or_else(String::new,|p|p.into.clone());
        m.a_angle=angle(&a);m.b_angle=angle(&b);m.target_a=target(&a);m.target_b=target(&b);
        m.trim_a=trim(&a);m.trim_b=trim(&b);
        m.pattern_ok=m.pattern_ok&&[&a,&b].iter().all(|p|p.as_ref().is_none_or(|v|v.issue.is_none()));
        m.blank=m.length-m.trim_a-m.trim_b;
        m.stock_plan.deep_a=a.as_ref().filter(|p|p.issue.is_none()).map_or(0.,|v|v.hi);
        m.stock_plan.deep_b=b.as_ref().filter(|p|p.issue.is_none()).map_or(0.,|v|v.hi);
        let prof=if id.ends_with('L')&&!data.g.asymmetric{&data.tubes[&id[..2]]}else{data.tubes.get(id).unwrap_or_else(||&data.tubes[&id[..2]])};
        if (crate::fork::member(id)||crate::extra::valid_id(id))&&m.stock_plan.deep_a+m.stock_plan.deep_b>=m.length-1e-6{
            m.pattern_ok=false;
            let (page,problem)=if crate::extra::valid_id(id){("cut/A","the cut envelopes overlap or reach the free end. Increase the separation or reduce the receiver sizes.")}else{("fork","the two cut envelopes overlap. Review the fork dimensions.")};
            out.issues.push(Issue{level:"error".into(),area:id.into(),target:Some(page.into()),text:format!("{} · {problem}",prof.label)});
        }
        if m.stock_plan.deep_a+m.stock_plan.deep_b<m.length-1e-6 {
            m.rim_a=Rim::solved(&a);
            m.rim_b=Rim::solved(&b);
        } else {
            m.rim_a=None;
            m.rim_b=None;
        }
        m.cut_mass=crate::weights::cut_mass(prof,m,a.as_ref(),b.as_ref());
        let short=prof.stock>0.&&prof.stock-prof.loss<m.blank;
        if short{out.warn(id,format!("{} · stock is shorter than the calculated blank.",prof.label));}
    }
}
pub fn all(data:&Design,out:&Solved)->Vec<Pattern>{
    with_saws(data,out,&Value::Null)
}
pub fn with_saws(data:&Design,out:&Solved,saws:&Value)->Vec<Pattern>{
    out.tubes.keys().flat_map(|id|[false,true].into_iter().filter_map(move |e|pattern_with_saws(data,out,id,e,720,saws))).collect()
}
