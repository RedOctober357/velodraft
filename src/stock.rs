//! The raw-butt option moves gauge transitions with the cut on a stock tube.
//! The A crop is measured from the first usable end to the longest tip.
//! Miter length, feed length and retained thick wall are different quantities.
mod placement;
pub use placement::{placement,Placement};
use crate::{model::*,math::*};
use serde::Serialize;
use std::f64::consts::PI;
#[derive(Default,Debug,Serialize,Clone)]
pub struct Plan{
 pub deep_a:f64,pub deep_b:f64,
 pub crop_a:f64,pub crop_b:f64,pub usable:f64,
 pub zone_a:f64,pub zone_b:f64,pub kept_a:f64,pub kept_b:f64,
 pub at_a:f64,pub at_b:f64,pub density:f64,pub stock_ok:bool,
}
pub(crate) fn zones(t:&Profile,m:&Member)->(f64,f64){
    if !t.raw_butts{return (t.la,t.lb)}
    let crop_b=(t.stock-t.loss).max(0.)-t.crop-m.blank;
    (t.la-t.crop+m.trim_a,t.lb-crop_b+m.trim_b)
}
pub fn evaluate(data:&Design,out:&mut Solved){
 let mut issues=vec![];
 for (id,m) in out.tubes.iter_mut(){
    if (id=="dt"&&!data.g.down_present)||(id=="tt"&&!data.g.top_present)||(id=="bb"&&!data.g.bb_present){continue}
    let key=if id.ends_with('L')&&!data.g.asymmetric{&id[..2]}else{id};
    let t=data.tubes.get(key).unwrap_or_else(||&data.tubes[&id[..2]]);
    let (a,b)=zones(t,m);
    let plan=&mut m.stock_plan;
    let usable=(t.stock-t.loss).max(0.);
    plan.usable=usable;
    plan.crop_a=t.crop;
    plan.crop_b=usable-t.crop-m.blank;
    plan.density=t.density()*1000.;
    plan.stock_ok=m.form_ok&&m.pattern_ok&&m.blank>0.&&(t.stock<=0.&&!t.raw_butts||plan.crop_b>=-1e-6);
    plan.zone_a=a;plan.zone_b=b;
    plan.kept_a=a-plan.deep_a;plan.kept_b=b-plan.deep_b;
    plan.at_a=t.gauge_at(plan.deep_a,m.length,a,b);
    plan.at_b=t.gauge_at(m.length-plan.deep_b,m.length,a,b);
    let mut warn=|text:&str|issues.push(Issue{target:Some("stock".into()),level:"warning".to_owned(),area:id.clone(),text:format!("{} · {text}",t.label)});
    if t.taper_start>=m.length&&!matches!(id.as_str(),"bb"|"ht"){
        plan.stock_ok=false;warn("Taper begins beyond the end of the tube.")
    }
    if t.raw_butts&&(t.stock<=0.||t.loss>t.stock){
        warn("Set the raw stock length and usable allowance to locate the butts.")
    }else if t.stock>0.&&plan.crop_b< -0.01&&usable>=m.blank{warn("Move the cut toward A. The B end exceeds usable stock.")}
    if a+t.ta+b+t.tb>m.length+0.02&&(t.raw_butts||t.ta+t.tb>0.){
        plan.stock_ok=false;warn("Wall transitions overlap. Check both butt lengths and stock position.")
    }
    if t.raw_butts&&m.pattern_ok&&((t.la>0.&&plan.kept_a<0.)||(t.lb>0.&&plan.kept_b<0.)){
        warn("A miter runs through its end butt. Check the retained wall at the deepest cut.")
    }
    // Integrate in slabs split exactly at gauge change points. A constant
    // oval wall here means concentric ellipses with both radii reduced by t.
    let mut mass=0.;
    for pair in m.stations.windows(2){
        let lo=pair[0].d;let hi=pair[1].d;
        let mut splits=[lo,hi,a,a+t.ta,m.length-b,m.length-b-t.tb];
        splits.sort_by(f64::total_cmp);
        for range in splits.windows(2){
            if range[0]<lo||range[1]>hi||range[1]<=range[0]{continue}
            let d=(range[0]+range[1])/2.;
            let ratio=(d-lo)/(hi-lo);
            let mean=lerp(pair[0].h+pair[0].w,pair[1].h+pair[1].w,ratio)/2.;
            let wall=t.gauge_at(d,m.length,a,b);
            mass+=PI*wall*(mean-wall)*t.density()*(range[1]-range[0]);
        }
    }
    m.mass=mass;
    if id=="st"&&data.g.post_dia>t.h2.min(t.w2)-plan.at_b*2.+0.05{warn("Post diameter exceeds the modeled seat tube bore. Check reaming and wall thickness.")}
 }
 out.issues.extend(issues);
}

