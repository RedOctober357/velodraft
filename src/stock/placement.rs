//! Feasible position of a rough blank inside usable stock. The crop saved
//! on a tube is from usable A to the finished A tip. Rough saw distances
//! also exclude the material reserved outside that tip by the schedule.
use crate::model::{Member, Profile};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all="camelCase")]
pub struct Placement {
    pub status:&'static str,
    pub note:&'static str,
    pub usable:f64,
    pub required:f64,
    pub room:f64,
    pub min_a:f64,
    pub max_a:f64,
    pub current:f64,
    pub crop_b:f64,
    pub rough_a:f64,
    pub rough_b:f64,
    pub balance:Option<f64>,
    pub margin:f64,
    pub has_butts:bool,
    pub variable:bool,
    pub retained_a:Option<f64>,
    pub retained_b:Option<f64>,
    pub ideal_a:Option<f64>,
    pub ideal_b:Option<f64>,
}
impl Placement {
    fn issue(&mut self,status:&'static str,note:&'static str){
        self.status=status;
        self.note=note;
    }
}
pub fn placement(m:&Member, t:&Profile, tip_a:f64, tip_b:f64, margin:f64)->Placement {
    let usable=(t.stock-t.loss).max(0.);
    let spare=usable-m.blank;
    let a=tip_a.max(0.);
    let b=tip_b.max(0.);
    let room=spare-a-b;
    let crop_b=spare-t.crop;
    let has_butts=t.la>0.||t.lb>0.||t.ta>0.||t.tb>0.;
    let variable=!t.sections.is_empty()||(t.h-t.h2).abs()>1e-6||(t.w-t.w2).abs()>1e-6;
    // With raw butt lengths, moving the cut toward B spends A wall and
    // gains an equal amount at B. The minimum of the two reserves is
    // maximal at their intersection, clipped by the blank edge limits.
    let supply_a=t.la-(m.stock_plan.deep_a-m.trim_a);
    let supply_b=t.lb-(m.stock_plan.deep_b-m.trim_b);
    let raw_a=t.raw_butts&&(t.la>0.||t.ta>0.);
    let raw_b=t.raw_butts&&(t.lb>0.||t.tb>0.);
    let min_a=if raw_b{a.max(spare-supply_b+margin)}else{a};
    let max_a=if raw_a{(spare-b).min(supply_a-margin)}else{spare-b};
    let mut p=Placement{
        status:"ready",note:"Both rough ends fit the usable length.",
        usable,room,required:m.blank+a+b+t.loss,margin,min_a,max_a,current:t.crop,crop_b,
        rough_a:t.crop-a,rough_b:crop_b-b,balance:None,has_butts,variable,
        retained_a:raw_a.then_some(supply_a-t.crop),retained_b:raw_b.then_some(supply_b-crop_b),
        ideal_a:None,ideal_b:None,
    };
    let eps=1e-6;
    if t.stock<=0.{
        p.issue("measure","Enter the raw length and unusable material first.");
    }else if room< -eps{
        p.issue("short","The usable length does not cover both ends of the rough blank.");
    }else if has_butts&&!t.raw_butts{
        p.issue("datum","Butt lengths start at joint datums. Measure at the usable stock ends before positioning.");
    }else if has_butts&&t.la+t.ta+t.lb+t.tb>usable+eps {
        p.issue("overlap","The two butts and their transitions overlap on the usable stock.");
    }else if min_a>max_a+eps {
        p.issue("reserve","No position covers both rough ends and the requested full-wall reserves.");
    }else{
        let ideal=match (raw_a,raw_b){
            (true,true)=>(supply_a-supply_b+spare)*0.5,
            (true,false)=>min_a,
            (false,true)=>max_a,
            _=>a+room/2.,
        };
        let pos=ideal.max(min_a).min(max_a.max(min_a));
        p.balance=Some(pos);
        p.ideal_a=raw_a.then_some(supply_a-pos);
        p.ideal_b=raw_b.then_some(supply_b-(spare-pos));
        if t.crop<min_a-eps||t.crop>max_a+eps{
            p.issue("move","Move the blank to keep the allowances and butt reserves inside the usable ends.");
        }else if variable{
            p.issue("taper","Match the actual taper and clock to the design. This check covers axial position only.");
        }else if raw_a||raw_b{
            p.note="The current position covers the selected allowances and full-wall reserves.";
        }
    }
    p
}
