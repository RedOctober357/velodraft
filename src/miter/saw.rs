//! Approximate a tapered head-tube notch with a straight cutter.
//! Establish the angle from the line joining the two side-view contacts.
//! Compare a cylinder at that angle against every ray of the finished wrap.
//! Only translate it away from the kept material. Never change the wrap.
use super::{HoleSaw, Pattern};
use serde::Serialize;
use serde_json::Value;

#[derive(Serialize,Debug,Clone)]
#[serde(rename_all="camelCase")]
pub struct Trial {
    pub midpoint:f64,
    pub upper:f64,
    pub lower:f64,
    pub nominal_angle:f64,
    pub nominal_rise:bool,
    pub diameter:Option<f64>,
    pub backoff:f64,
    pub max_file:f64,
    pub file_clock:f64,
    pub reason:Option<String>,
}

fn choose(mid:f64,min:f64,width:f64,saws:&Value)->Option<f64>{
    let below=|step:f64|((mid+1e-8)/step).floor()*step;
    let bit=match saws["mode"].as_str(){
        Some("inch")=>below(25.4/16.),
        Some("minimum")=>min,
        Some("midpoint")=>mid,
        Some("rack")=>{
            return saws["rack"].as_array()?.iter().filter_map(Value::as_f64)
                .filter(|d|*d>=width-1e-7&&*d<=mid+1e-7)
                .max_by(f64::total_cmp)
        }
        _=>below(1.),
    };
    (bit>=width-1e-7).then_some(bit)
}

pub(super) fn fit(p:&mut Pattern,edges:[f64;2],saws:&Value){
    let single=p.setups.len()==1;
    let s=&mut p.setups[0];
    let Some(HoleSaw::Taper{min,..})=s.hole_saw else{return};
    if !matches!(s.receiver.as_str(),"ht"|"HT")||p.issue.is_some(){return}
    let [upper,lower]=edges;
    let midpoint=(upper+lower)/2.;
    let mut t=Trial{
        midpoint,upper,lower,nominal_angle:s.angle,nominal_rise:s.rise,
        diameter:None,backoff:0.,max_file:0.,file_clock:0.,reason:None,
    };
    let n=p.points.len()-1;
    if p.stock.formed()||upper<=0.||lower<=0.||!n.is_multiple_of(2)||p.approximation||p.cone!=0.
        ||s.offset.abs()>1e-6||s.direction.z.abs()>1e-7||s.axis.z.abs()>1e-7
        ||s.stripe.min(360.-s.stripe)>1e-5||!single{
        t.reason=Some("Use the finished contour. The saw approximation needs a centered straight end with a constant round or oval section.".into());
        p.trial=Some(t);return
    }
    let Some(diameter)=choose(midpoint,min,p.breadth,saws) else{
        t.reason=Some("No matching saw spans the stock width at or below the target. Change the saw selection or file to the wrap.".into());
        p.trial=Some(t);return
    };
    let radius=diameter/2.;
    let hi=p.points[0][1];
    let lo=p.points[n/2][1];
    let slope=(hi-lo)/p.height;
    let sec=1f64.hypot(slope);
    let y0=(hi+lo)/2.;
    let axis_at=y0-radius*sec;
    let mut excess=0f64;
    let mut most=0f64;
    let mut phase=0.;
    for (i,[_,finished]) in p.points.iter().take(n).enumerate(){
        let (sin,cos)=(std::f64::consts::TAU*i as f64/n as f64).sin_cos();
        let z=sin*p.breadth*0.5;
        let y=cos*p.height*0.5;
        let raw=axis_at+y*slope+sec*(radius*radius-z*z).max(0.).sqrt();
        excess=excess.max(raw-finished);
        if finished-raw>most{
            most=finished-raw;
            phase=z.atan2(y).to_degrees()
        }
    }
    // A greater axial distance shortens the stock. Round the worst excess
    // upward before backing off, in the units printed on the setup sheet.
    let backoff=((excess-1e-9).max(0.)*100.).ceil()/100.;
    let dir=s.direction;
    let normal=(s.axis-dir*dir.dot(s.axis)).norm();
    s.axis=(normal+dir*slope).norm();
    s.tilt=slope.atan().to_degrees().abs();
    s.angle=90.-s.tilt;
    s.rise=slope>=0.;
    s.along=axis_at-backoff;
    s.diameter=diameter;
    t.diameter=Some(diameter);
    t.backoff=backoff;
    t.max_file=most+backoff;
    t.file_clock=(s.stripe+if p.end=="B"{-phase}else{phase}).rem_euclid(360.);
    p.trial=Some(t);
}
