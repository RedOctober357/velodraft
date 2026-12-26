//! Finite cylindrical pads attached to the fixed dropout body. Test both
//! the lateral flange limits and the available arc at every contour point.
pub mod landing;
pub mod neighbor;
pub mod trace;
use crate::{math::*,model::{Design,Solved},miter,project};
use serde::{Serialize,Deserialize};
use serde_json::{json,Value};
use std::collections::HashSet;
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct Hood{
    pub id:String,
    pub x:f64,pub y:f64,pub od:f64,pub width:f64,pub inner:f64,
    pub clock:f64,pub arc:f64,pub thickness:f64,
    #[serde(default)] pub draft:bool,
    #[serde(default)] pub reserve:f64,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Report{
    pub spec:Hood,pub origin:V,pub center:V,pub from:f64,pub to:f64,pub axis:f64,
    pub min_z:f64,pub max_z:f64,pub min_angle:f64,pub max_angle:f64,
    pub contacts:Vec<[f64;3]>,pub landing:Option<landing::Landing>,pub neighbor:Option<neighbor::Neighbor>,
    pub edge:f64,pub arc_margin:f64,pub coverage:usize,pub count:usize,pub complete:bool,
}
pub fn validate(d:&Design)->Result<(),String>{
    let mut seen=HashSet::new();
    for h in &d.hoods{
        if !matches!(h.id.as_str(),"cs"|"csL"|"ss"|"ssL")||!seen.insert(&h.id){return Err("Choose a unique stay for each flange.".into())}
        if !(2.0..=300.).contains(&h.od)||!(0.1..=300.).contains(&h.width)||h.x.abs()>500.||h.y.abs()>500.||
           h.inner.abs()>250.||!(0.0..=100.).contains(&h.reserve)||h.clock.abs()>360.||!(1.0..=360.).contains(&h.arc)||h.thickness<0.1||h.thickness>=h.od*0.5{
            return Err(format!("Check {} flange dimensions, arc and wall.",h.id))
        }
    }
    Ok(())
}
pub fn datum(d:&Design,s:&Solved)->(V,f64){
    let g=&d.g;
    let axle=s.p["rear"];
    if g.slider_model=="fixed"{return (axle,0.)}
    let u=unit(g.slider_axis);
    (axle+u*(g.slider_position+g.slider_offset)+u.perp()*g.slider_lift,g.slider_axis)
}
impl Report{
    pub fn new(d:&Design,s:&Solved,id:&str)->Option<Self>{
        let spec=d.hoods.iter().find(|h|h.id==id)?.clone();
        let (origin,axis)=datum(d,s);
        let center=origin+unit(axis)*spec.x+unit(axis).perp()*spec.y;
        let from=d.g.hub_width*0.5+spec.inner;
        let to=from+spec.width;
        let mut pad=Self{contacts:vec![],neighbor:None,landing:None,spec,center,origin,axis,from,to,min_z:1e6,max_z:-1e6,min_angle:1e6,max_angle:-1e6,
            edge:1e6,arc_margin:180.,count:0,coverage:0,complete:false};
        pad.landing=landing::landing(d,s,&pad);
        Some(pad)
    }
    pub fn contact(&mut self,index:usize,p:V){
        let z=if self.spec.id.ends_with('L'){-p.z}else{p.z};
        let delta=((p-self.center).angle()-self.axis-self.spec.clock+180.).rem_euclid(360.)-180.;
        let angle=self.spec.clock+delta;
        self.contacts.push([index as f64,z,angle]);
        self.min_z=self.min_z.min(z);
        self.max_z=self.max_z.max(z);
        self.min_angle=self.min_angle.min(angle);
        self.max_angle=self.max_angle.max(angle);
        let arc=if self.spec.arc>=360.{180.}else{self.spec.arc*0.5-delta.abs()};
        let edge=(z-self.from).min(self.to-z);
        self.edge=self.edge.min(edge);
        self.arc_margin=self.arc_margin.min(arc);
        self.count+=1;
        if edge>=self.spec.reserve-1e-6&&(self.spec.arc>=360.||arc.to_radians()*self.spec.od*0.5>=self.spec.reserve-1e-6){self.coverage+=1}
    }
    pub fn finish(&mut self,samples:usize)->Option<String>{
        self.complete=self.count==samples&&self.coverage==samples;
        if self.count==0{
            self.min_z=0.;self.max_z=0.;self.min_angle=0.;self.max_angle=0.;self.edge=0.;self.arc_margin=0.;
        }
        if self.count<samples{return Some("The cutter misses part of the tube. Check the stay end and flange center.".into())}
        let small=|v:f64|if v<0.001{"less than 0.001".to_string()}else{format!("{v:.3}")};
        if self.arc_margin< -1e-6&&self.arc_margin.to_radians()*self.spec.od*0.5<=self.edge.min(0.) {
            let over=-self.arc_margin;
            return Some(format!("The cut reaches {}° past the available flange arc ({} mm along the surface). Check both ends of the pad.",small(over),small(over.to_radians()*self.spec.od*0.5)))
        }
        if self.edge< -1e-6{return Some(format!("The contour extends {} mm past a flange edge. Check width and the lateral inset.",small(-self.edge)))}
        if self.arc_margin< -1e-6{return Some(format!("The cut reaches {}° past the available flange arc.",small(-self.arc_margin)))}
        if self.spec.reserve>0.&&!self.complete {
            let arc=if self.spec.arc>=360.{f64::INFINITY}else{self.arc_margin.to_radians()*self.spec.od/2.};
            let margin=self.edge.min(arc);
            return Some(format!("The smallest margin is {margin:.3} mm. Keep {:.3} mm at both edges and both arc ends.",self.spec.reserve))
        }
        None
    }
}
pub fn preview(d:&Design)->Result<Value,String>{
    let s=crate::solve::solve(d)?;
    let mut pats=vec![];
    for h in &d.hoods{
        if !project::available(&s,&d.g,&h.id){return Err("Select an available stay.".into())}
        let mut p=miter::pattern(d,&s,&h.id,false,720).ok_or("The stay is missing.")?;
        p.points=p.points.into_iter().step_by(4).collect();
        p.source=p.source.into_iter().step_by(4).collect();
        let member=&s.tubes[&h.id];
        pats.push(json!({"pat":p,"developed":member.length,"tip":member.pattern_ok.then_some(member.blank)}))
    }
    Ok(json!({"results":pats,"issues":s.issues}))
}