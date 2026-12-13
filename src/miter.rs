//! Surface intersections for wrap templates. Profile x is arc length around
//! the cut tube, not degrees * average radius (important on an oval).
use crate::{math::*,model::*,form::head_dia};
use std::f64::consts::TAU;
use serde::Serialize;

#[derive(Serialize,Debug,Clone)]
pub struct Setup {
    pub receiver:String,pub angle:f64,pub tilt:f64,pub rise:bool,pub stripe:f64,pub drive:f64,
    pub offset:f64,pub along:f64,pub diameter:f64,pub shaped:bool,pub axis:V,pub direction:V,
}
#[derive(Serialize,Debug,Clone)]
pub struct Pattern{
    pub id:String,pub end:String,pub into:String,pub width:f64,pub lo:f64,pub hi:f64,
    pub angle:f64,pub points:Vec<[f64;2]>,pub issue:Option<String>,pub approximation:bool,
    pub height:f64, pub breadth:f64, pub setups:Vec<Setup>, pub longest:f64, pub shortest:f64,
    pub straight:f64, pub taper:f64,pub parallel:f64,pub source:Vec<u8>,
}
struct Surface{
    origin:V,axis:V,n:V,w:V,r:f64,s:f64
}
impl Surface{
    fn local(&self,p:V)->V{xy(p.dot(self.n)/self.r,p.dot(self.w)/self.s)}
    fn hit(&self,p:V,direction:V)->Option<f64>{
        let v=self.local(p-self.origin);let u=self.local(direction);
        let a=u.dot(u);let b=v.dot(u);let c=v.dot(v)-1.;
        let det=b*b-a*c;
        if a<1e-10||det< -1e-7{return None}
        Some((-b+det.max(0.).sqrt())/a)
    }
}
fn receiver(which:&str,m:&Member,end:V)->Surface{
    let mut closest=f64::INFINITY;
    let mut origin=m.a;let mut axis=(m.b-m.a).norm();
    let mut h=m.stations[0].h;let mut w=m.stations[0].w;
    for pair in m.stations.windows(2){
        let a=pair[0].p;let b=pair[1].p;
        let q=end.closest(a,b);let dist=end.distance(q);
        if dist<closest{
            closest=dist;origin=q;axis=(b-a).norm();
            let f=a.distance(q)/a.distance(b).max(1e-9);
            h=lerp(pair[0].h,pair[1].h,f);
            w=lerp(pair[0].w,pair[1].w,f);
        }
    }
    let n=if which=="bb"{xy(1.,0.)}else{axis.perp().norm()};
    Surface{origin,axis,n,w:axis.cross(n).norm(),r:h/2.,s:w/2.}
}
fn setup(surf:&Surface,dir:V,normal:V,lateral:V,end:V,into:&str,shaped:bool)->Setup{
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
    Setup{receiver:into.into(),angle,tilt:90.-angle,rise:proj>=0.,stripe:clock(normal),drive:clock(lateral),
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
    let m=sol.tubes.get(id)?;
    let (a,b)=targets(&data.g,id);
    let into=if end_b{b}else{a};
    if into.is_empty(){return None}
    let target=&sol.tubes[into];
    let end=if end_b{m.b}else{m.a};
    let tube_dir=if end_b{m.end_dir()}else{m.start_dir()};
    let dir=if end_b{-tube_dir}else{tube_dir};
    let s=if end_b{m.stations.last()?}else{m.stations.first()?};
    let surf=receiver(into,target,end);
    let axis=surf.axis;
    let angle=dir.angle_to(axis).min(dir.angle_to(-axis));
    // On transverse bridges use the projected top and forward faces.
    let bridge=crate::bridges::is_bridge(id);
    let normal=if bridge{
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
    let ht=&data.tubes["ht"];
    let nonuniform=into=="ht"&&(data.g.head_profile=="butted"||(ht.h-ht.h2).abs()>1e-7);
    let mut setups=vec![setup(&surf,dir,normal,lateral,end,into,nonuniform||!target.bends.is_empty()||(target.stations[0].h-target.stations.last()?.h).abs()>0.01)];
    let other=if into=="bb"&&id=="dt"&&data.g.st_first{Some("st")}else if into=="bb"&&id=="st"&&data.g.down_present&&!data.g.st_first{Some("dt")}else{None};
    let second=other.map(|k|(k,receiver(k,&sol.tubes[k],end)));
    let mut source=vec![];
    let (mut least_od,mut most_od)=(f64::INFINITY,0_f64);
    let (mut longest,mut shortest)=(0.,0.);
    let step=TAU/samples as f64;
    let speed=|a:f64|(h*a.sin()).hypot(w*a.cos());
    for i in 0..=samples{
        let a=i as f64*step;
        if i>0{wrap+=step*(speed(a-step)+4.*speed(a-step/2.)+speed(a))/6.;}
        let p=end+normal*(a.cos()*h)+lateral*(a.sin()*w);
        let mut hit=surf.hit(p,dir);
        if nonuniform{
            // For a varying head tube solve along a generator, in the outward
            // half of the receiver. Limit the domain to the actual head tube.
            let radial=|v:V|(v-axis*v.dot(axis)).len();
            let f=|d:f64|{
                let q=p+dir*d-target.a;
                radial(q)-head_dia(&data.g,ht,q.dot(axis).clamp(0.,target.length),target.length)/2.
            };
            let tp=(p-target.a)-axis*(p-target.a).dot(axis);
            let td=dir-axis*dir.dot(axis);
            let mut lower=-tp.dot(td)/td.dot(td).max(1e-10);
            let mut upper=lower+ht.h.max(ht.h2).max(data.g.head_waist)/td.len().max(0.03);
            if f(lower)>1e-7 {hit=None}else{
                for _ in 0..38{let mid=0.5*(lower+upper);if f(mid)>0.{upper=mid}else{lower=mid}}
                hit=Some(0.5*(lower+upper));
            }
        }
        let mut pass=0;
        if let Some((key,cutter))=&second {
            if let Some(relief)=cutter.hit(p,dir) {
                let axial=(p+dir*relief-sol.tubes[*key].a).dot(cutter.axis);
                if axial>=0. && axial<=sol.tubes[*key].length && hit.is_none_or(|d|relief>d+1e-8) {
                    hit=Some(relief);
                    pass=1;
                }
            }
        }
        source.push(pass);
        let d=hit.unwrap_or_else(||{
            issue=Some("The receiver does not cover the full circumference. No closed wrap exists for this joint.".to_owned());0.
        });
        if d>limit+0.0001{issue=Some("The cut enters a bend. This straight-end wrap would be invalid.".into())}
        if into=="ht"||into=="bb"||into=="st"||into=="tt"||into=="dt"||bridge{
            let at=if !target.bends.is_empty(){
                let k=target.stations.iter().min_by(|a,b|a.p.distance(surf.origin).total_cmp(&b.p.distance(surf.origin))).unwrap();
                k.d+(p+dir*d-k.p).dot(axis)
            }else{(p+dir*d-target.a).dot(axis)};
            if nonuniform{
                let od=head_dia(&data.g,ht,at.clamp(0.,target.length),target.length);
                least_od=least_od.min(od);most_od=most_od.max(od);
            }
            if at< -0.05||at>target.length+0.05{
                issue=Some("The cut extends beyond the receiver face. Check the tube offsets.".into());
            }
        }
        // On an ellipse the polar angle of a point differs from its parameter.
        let physical=||(w*a.sin()).atan2(h*a.cos()).to_degrees().rem_euclid(360.);
        if d<lo-1e-9{longest=physical()}
        if d>hi+1e-9{shortest=physical()}
        lo=lo.min(d);hi=hi.max(d);
        points.push([wrap,d]);
    }
    if nonuniform&&most_od-least_od<=0.001&&target.bends.is_empty()&&issue.is_none(){
        setups[0].shaped=false;
        setups[0].diameter=most_od;
    }
    let mut approximation=!target.bends.is_empty()||(!nonuniform&&((target.stations[0].h-target.stations.last()?.h).abs()>0.01||(target.stations[0].w-target.stations.last()?.w).abs()>0.01));
    if !m.form_ok || !target.form_ok {issue=Some(if bridge{"Check both stays and bridge placement before making a wrap."}else{"Fix this tube's bends before making a wrap."}.into())}
    if let Some((key,other_surf))=second{
        if source.contains(&1){
            let receiver=&sol.tubes[key];
            approximation|=!receiver.bends.is_empty()||(receiver.stations[0].h-receiver.stations.last()?.h).abs()>0.01||(receiver.stations[0].w-receiver.stations.last()?.w).abs()>0.01;
            setups.push(setup(&other_surf,dir,normal,lateral,end,key,!receiver.bends.is_empty()||(receiver.stations[0].h-receiver.stations.last()?.h).abs()>0.01));
        }
    }
    let profile=if id.ends_with('L')&&!data.g.asymmetric{&data.tubes[&id[..2]]}else{data.tubes.get(id).unwrap_or_else(||&data.tubes[&id[..2]])};
    let available=(m.length-profile.taper_start).max(0.0001);
    let tapered_len=if profile.taper>0.{profile.taper.min(available)}else{available};
    let taper=(profile.h-profile.h2).abs().max((profile.w-profile.w2).abs())/tapered_len.max(1e-5);
    let parallel=if taper<1e-8{m.length}else if end_b{available-tapered_len}else{profile.taper_start};
    approximation|=taper*(hi-parallel).max(0.)>0.01;
    Some(Pattern{height:2.*h,breadth:2.*w,straight:limit,taper,parallel,source,setups,longest,shortest,id:id.into(),end:if end_b{"B"}else{"A"}.into(),into:into.into(),angle,width:wrap,lo,hi,points,issue,approximation})
}
pub fn lengths(data:&Design,out:&mut Solved){
    for id in ["st","dt","tt","cs","ss","csL","ssL","brace","cbr","sbr"]{
        if !out.tubes.contains_key(id){continue;}
        let a=pattern(data,out,id,false,720);
        let b=pattern(data,out,id,true,720);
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
        let short=prof.stock>0.&&prof.stock-prof.loss<m.blank;
        if short{out.warn(id,format!("{} · stock is shorter than the calculated blank.",prof.label));}
    }
}
pub fn all(data:&Design,out:&Solved)->Vec<Pattern>{
    out.tubes.keys().flat_map(|id|[false,true].into_iter().filter_map(move |e|pattern(data,out,id,e,720))).collect()
}
