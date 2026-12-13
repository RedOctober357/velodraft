//! A stay bridge runs from the drive stay (end A) to the opposite stay (B).
//! Run is a true distance along a formed stay. Axle distances are measured
//! in side elevation, including the radial offset to the drilled face.
use crate::{math::*,model::*};

pub fn is_bridge(id:&str)->bool {matches!(id,"cbr"|"sbr")}

#[derive(Clone,Copy)]
struct Mount { centre:V, tangent:V, face:V, run:f64, width:f64, depth:f64, valid:bool }

fn mount(stay:&Member,rear:V,mode:&str,target:f64,face_offset:f64,shift:f64)->Mount {
    let chord=(stay.b-stay.a).side().norm();
    let make=|run:f64,ok:bool|{
        let d=run.clamp(0.,stay.length);
        let i=stay.stations.partition_point(|q|q.d<d).clamp(1,stay.stations.len()-1);
        let a=&stay.stations[i-1];let b=&stay.stations[i];
        let dx=(b.d-a.d).max(1e-8);
        let k=(d-a.d)/dx;
        let tangent=(b.p-a.p).norm();
        let centre=a.p.lerp(b.p,k)+tangent*(run-d);
        let face=centre+chord.perp()*face_offset;
        Mount{centre,tangent,face,run,width:lerp(a.w,b.w,k),depth:lerp(a.h,b.h,k),
            valid:ok&&stay.form_ok&&run>0.&&run<stay.length}
    };
    if mode=="run"{return make(target+shift,true)}
    // The first outward intersection is the relevant one on an S bend.
    let delta=if mode=="hole"{chord.perp()*face_offset}else{O};
    for pair in stay.stations.windows(2){
        let a=(pair[0].p-rear+delta).side();let b=(pair[1].p-rear+delta).side();
        if a.len()>target||b.len()<target{continue}
        let u=(b-a).norm();
        let x=leg(target,a.cross(u).z)-a.dot(u);
        return make(lerp(pair[0].d,pair[1].d,x/a.distance(b).max(1e-8))+shift,true)
    }
    let start=(stay.a+delta-rear).side().len();let end=(stay.b+delta-rear).side().len();
    let mut out=make(if target<start{target-start}else{stay.length+target-end}+shift,false);
    // Keep an out-of-range reference visible at its requested radius on
    // the projected stay axis. It must never produce a valid template.
    let rel=(stay.a+delta-rear).side();
    let projected=rel+chord*(leg(target,rel.cross(chord).z)-rel.dot(chord)+shift);
    out.centre=rear+projected-delta+Z*if target<start{stay.a.z}else{stay.b.z};
    out.face=out.centre+chord.perp()*face_offset;
    out
}

// Sectional distance to the tread crown, retaining negative sign inside
// the tire silhouette. A skew bridge may approach the tire off centre.
pub fn tire_gap(bridge:&Member,rear:V,dia:f64,width:f64)->f64{
    let f=|k:f64|{
        let p=bridge.a.lerp(bridge.b,k)-rear;
        p.side().len()-dia*0.5+width*0.5-leg(width*0.5,p.z)-bridge.stations[0].h/2.
    };
    let (mut lo,mut hi)=(0.,1.);
    let dz=bridge.a.z-bridge.b.z;
    if dz>1e-8 {
        lo=((bridge.a.z-width*0.5)/dz).clamp(0.,1.);
        hi=((bridge.a.z+width*0.5)/dz).clamp(0.,1.);
    }
    for _ in 0..42 {
        let a=(lo*2.+hi)/3.;let b=(lo+2.*hi)/3.;
        if f(a)<f(b){hi=b}else{lo=a}
    }
    f((lo+hi)/2.)
}

fn intercept(m:Mount,direction:V)->f64{
    let n=m.tangent.perp().norm();
    let w=m.tangent.cross(n);
    let k=(direction.dot(n)/m.depth).hypot(direction.dot(w)/m.width);
    0.5/k.max(1e-5)
}

pub fn build(data:&Design,out:&mut Solved){
    let g=&data.g;
    let rear=out.p["rear"];
    for (id,key,part,mode,enabled,station,left,clear,drilled,hole) in [
        ("cs","bridgeCS","cbr",&g.bridge_c_s_mode,g.enable_c_s_bridge,g.bridge_c_s,g.bridge_c_s_left,g.cs_bridge_from_tyre,g.bridge_c_s_hole,g.bridge_c_s_drill),
        ("ss","bridgeSS","sbr",&g.bridge_s_s_mode,g.enable_s_s_bridge,g.bridge_s_s,g.bridge_s_s_left,g.ss_bridge_from_tyre,g.bridge_s_s_hole,g.bridge_s_s_drill)] {
        let t=&data.tubes[part];let r=t.h/2.;
        let toward=if id=="cs"{-r}else{r};
        let at=if mode=="gap"{g.rear_dia/2.+clear+r}else{station};
        let a=mount(&out.tubes[id],rear,mode,at,toward,0.);
        let b=mount(&out.tubes[&format!("{id}L")],rear,mode,at,toward,left);
        let p=a.centre;let q=b.centre;
        let k=if p.z-q.z>1e-7{p.z/(p.z-q.z)}else{0.5};
        let centre=p.lerp(q,k);let face=a.face.lerp(b.face,k);
        let u=(q-p).norm();
        let span=p.distance(q)-intercept(a,u)-intercept(b,u);
        let mut tube=crate::form::build(part,p,q,t,g,&mut Vec::new());
        let gap=tire_gap(&tube,rear,g.rear_dia,g.rear_tire);
        out.pt(key,centre);
        for (suffix,point) in [("D",p),("L",q),("Face",face)]{out.pt(&format!("{key}{suffix}"),point)}
        for (suffix,value) in [("DriveAxle",(p-rear).side().len()),("DriveFace",(a.face-rear).side().len()),
            ("Clear",gap),("Width",span),("Length",tube.length),("Run",a.run),
            ("LeftRun",b.run),("Axle",(centre-rear).side().len()),("Hole",(face-rear).side().len()),
            ("DrillAt",tube.length*k),("Skew",u.angle_to(-Z)),("DWidth",a.width),("LWidth",b.width)]{
            out.set(&format!("{key}{suffix}"),value);
        }
        if !enabled{continue}
        let mut invalid=|why:&str|{
            tube.form_ok=false;tube.pattern_ok=false;
            out.error(part,format!("{} · {why}",t.label));
        };
        if !a.valid||!b.valid{
            invalid("Station falls outside a usable stay. Check both bends and the distance from the axle.")
        }else if p.z<=0.||q.z>=0.||span<=0.01{
            invalid("There is no open span at the frame center. Move the bridge toward the wheel.")
        }else if u.angle_to(-Z)>60.{
            invalid("Check the left station. The bridge is nearly parallel to the frame.")
        }else if (drilled||mode=="hole") && (hole>=t.h||k*tube.length<intercept(a,u)+hole/2.||(1.-k)*tube.length<intercept(b,u)+hole/2.){
            invalid("The hole reaches a tube edge or stay. Verify stock and placement.")
        }
        if gap<g.min_gap-0.00001{
            let msg=format!("{} · tire clearance is {gap:.1} mm.",t.label);
            if tube.form_ok{out.flag(if gap<0.{"error"}else{"warning"},part,"bridgeGap",msg)}
        }
        if (drilled||mode=="hole")&&u.angle_to(-Z)>0.1{
            out.warn(part,format!("{} · check drilling direction on the skew bridge.",t.label));
        }
        out.tubes.insert(part.into(),tube);
    }
}

