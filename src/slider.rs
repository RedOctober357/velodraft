//! Sliding dropout trials keep all welded members fixed. Move the axle first,
//! then pitch the frame onto a level floor using the two rolling radii.
//! Coordinates returned for the drawing are in the original, fixed frame.
use crate::{form::rotate, math::*, model::{Design,Solved}, clearance::axle_gaps,project};
use serde_json::{json,Value};
use std::f64::consts::PI;

pub fn validate(d:&Design)->Result<(),String>{
    let g=&d.g;
    if !matches!(g.slider_model.as_str(),"fixed"|"custom"|"dso22"|"ds0001")||
        !(0.1..=150.).contains(&g.slider_travel)||g.slider_axis.abs()>90.||
        g.slider_lift.abs()>500.||g.slider_offset.abs()>150.||!(0.0..=g.slider_travel).contains(&g.slider_position){
        return Err("Check slot travel, angle and current axle position.".into())
    }
    Ok(())
}
struct Track<'a>{
    d:&'a Design,s:&'a Solved,model:&'a str,u:V,angle:f64,lift:f64,travel:f64,at:f64,offset:f64,forward:V
}
struct Step{rear:V,local:V,tilt:f64,base:f64}
impl<'a> Track<'a>{
    fn new(d:&'a Design,s:&'a Solved,args:&'a Value)->Result<Self,String>{
        let g=&d.g;
        let model=args["model"].as_str().unwrap_or(&g.slider_model);
        if !matches!(model,"custom"|"dso22"|"ds0001"){return Err("Choose a sliding dropout first.".into())}
        let number=|k:&str,current:f64,min:f64,max:f64|->Result<f64,String>{
            let value=match args.get(k){None=>Some(current),Some(v)=>v.as_f64()};
            value.filter(|n|*n>=min&&*n<=max).ok_or_else(||format!("Enter {k} between {min:.1} and {max:.1}."))
        };
        let angle=number("angle",g.slider_axis,-90.,90.)?;
        let travel=number("travel",g.slider_travel,0.1,150.)?;
        let lift=number("lift",g.slider_lift,-500.,500.)?;
        let at=number("at",g.slider_position,0.,travel)?;
        let u=unit(angle);
        let offset=if model==g.slider_model{g.slider_offset}else{0.};
        Ok(Self{d,s,model,u,angle,lift,travel,at,offset,forward:s.p["rear"]+u*at})
    }
    fn step(&self,t:f64)->Result<Step,String>{
        let rear=self.forward-self.u*t;
        let direction=self.s.p["front"]-rear;
        let dh=(self.d.g.front_dia-self.d.g.rear_dia)/2.;
        if direction.len()<dh.abs()+1e-6||rear.x>=0.||direction.x<=0.{return Err("The rolling radii do not admit this axle position.".into())}
        let base=leg(direction.len(),dh);
        let tilt=direction.angle()-xy(base,dh).angle();
        let local=rotate(rear,Z,-tilt.to_radians());
        Ok(Step{rear,local,tilt,base})
    }
    fn links(&self,rear:V)->f64{
        let g=&self.d.g;
        let c=rear.len()/g.chain_pitch;
        let delta=(g.ring-g.sprocket)/(2.*PI);
        2.*leg(c,delta)+(g.ring+g.sprocket)/2.+2.*delta*(delta/c).clamp(-1.,1.).asin()
    }
    fn sample(&self,t:f64)->Result<Value,String>{
        let k=self.step(t)?;
        let g=&self.d.g;
        let gaps=axle_gaps(self.d,self.s,k.rear);
        let (limit,gap)=gaps.iter().copied().min_by(|a,b|a.1.total_cmp(&b.1)).unwrap();
        let mut readings=json!({});
        for (name,value) in gaps{readings[name]=json!(value)}
        let mut joints=json!({});
        for id in ["cs","ss","csL","ssL"]{
            let v=crate::connections::reference(self.s,id,false)-k.rear;
            joints[id]=json!({"x":v.dot(self.u)-t-self.offset,"y":v.dot(self.u.perp())-self.lift,"z":v.z,"local":v,"actual":rotate(v,Z,-k.tilt.to_radians())});
        }
        Ok(json!({"position":t,"point":k.rear,"pitch":k.tilt,"wheelbase":k.base,"chainstay":k.rear.len(),"drop":k.local.y,
            "bbHeight":g.rear_dia/2.-k.local.y,"headAngle":g.head_angle+k.tilt,"seatAngle":self.s.m["seatAngle"]+k.tilt,
            "links":self.links(k.rear),"gaps":readings,"limit":limit,"gap":gap,"joints":joints}))
    }
    fn patch(&self,t:f64)->Result<(Value,f64),String>{
        let k=self.step(t)?;
        let g=&self.d.g;
        let s=self.s;
        let rot=|p:V|rotate(p,Z,-k.tilt.to_radians());
        let mut fields=json!({"sliderModel":self.model,"sliderAxis":self.angle-k.tilt,"sliderTravel":self.travel,
            "sliderPosition":t,"sliderOffset":self.offset,"sliderLift":self.lift,"dropoutType":"slider"});
        // Re-express measured pads when the user changes the slot datum.
        let mut patch=json!({});
        if !self.d.hoods.is_empty(){
            let mut pads=self.d.hoods.clone();
            let (origin,angle)=crate::hood::datum(self.d,s);
            let u=unit(angle);
            let to=self.forward+self.u*self.offset+self.u.perp()*self.lift;
            for h in &mut pads {
                let rel=origin+u*h.x+u.perp()*h.y-to;
                h.x=rel.dot(self.u);
                h.y=rel.dot(self.u.perp());
                h.clock=(h.clock+angle-self.angle+180.).rem_euclid(360.)-180.;
            }
            patch["hoods"]=json!(pads);
        }
        if (t-self.at).abs()<1e-9{patch["g"]=fields;return Ok((patch,0.))}
        let top=rot(s.p["htTop"]);
        project::merge(&mut fields,&json!({"frontMode":"stack","reach":top.x,"stack":top.y,"headAngle":g.head_angle+k.tilt,
            "bbMode":"drop","drop":k.local.y,"rearMode":"horizontal","chainX":-k.local.x,"seatOffset":s.m["seatOffset"],
            "saddleMode":"polar","seatAngle":s.m["seatAngle"]+k.tilt,"saddleHeight":s.m["saddleHeight"],
            "barAngle":g.bar_angle-k.tilt,"saddleTilt":g.saddle_tilt-k.tilt}));
        if !g.saddle_rails{fields["saddleAxisPitch"]=json!(g.saddle_axis_pitch-k.tilt);}
        for (id,x,y) in [("cs","csEndX","csEndY"),("ss","ssEndX","ssEndY"),("csL","leftCsX","leftCsY"),("ssL","leftSsX","leftSsY")]{
            let p=rot(crate::connections::reference(s,id,false)-k.rear);
            fields[x]=json!(p.x);
            fields[y]=json!(p.y);
        }
        crate::connections::rotate_patch(self.d,&mut patch,&mut fields,-k.tilt);
        // Radially dimensioned bridges must stay attached to the same
        // developed stations when the wheel moves.
        for (key,on) in [("bridgeCS",g.enable_c_s_bridge),("bridgeSS",g.enable_s_s_bridge)]{
            if !on{continue}
            let a=s.m[&format!("{key}Run")];
            fields[key]=json!(a);
            fields[format!("{key}Mode")]=json!("run");
            fields[format!("{key}Left")]=json!(s.m[&format!("{key}LeftRun")]-a);
        }
        patch["g"]=fields;
        let doc=project::new_doc("Axle trial",self.d);
        let next=project::update(&doc,&patch)?;
        let updated=project::solve_doc(&next)?;
        let mut worst=updated.p["rear"].distance(k.local).max(updated.p["front"].distance(rot(s.p["front"])));
        for (id,m) in &s.tubes{
            if !project::available(s,g,id){continue}
            let other=updated.tubes.get(id).ok_or("A tube disappeared during this trial.")?;
            worst=worst.max(other.a.distance(rot(m.a))).max(other.b.distance(rot(m.b))).max((m.length-other.length).abs());
            if !self.d.hoods.is_empty(){worst=worst.max((other.trim_a-m.trim_a).abs());}
            if other.bends.len()!=m.bends.len(){return Err("The bend layout changed. Keep this position as a preview only.".into())}
            for (v,w) in m.bends.iter().zip(&other.bends){
                worst=worst.max(w.start.distance(rot(v.start))).max(w.end.distance(rot(v.end))).max(w.center.distance(rot(v.center)));
            }
        }
        if worst>0.001{return Err(format!("This frame would move a joint by {worst:.3} mm. Preview only."))}
        Ok((patch,worst))
    }
    fn chain_positions(&self)->Vec<Value>{
        let g=&self.d.g;
        if g.drive=="derailleur"||g.chain_pitch<1.||g.chain_pitch>50.{return vec![]}
        let cd=|t:f64|self.links(self.forward-self.u*t);
        let step=if g.drive=="belt"{1}else{2};
        // The distance to the BB can turn around at the perpendicular foot.
        let mid=self.u.dot(self.forward).clamp(0.,self.travel);
        let mut out=vec![];
        for (start,end) in [(0.,mid),(mid,self.travel)]{
            if end-start<1e-8{continue}
            let a=cd(start);let b=cd(end);
            if a.min(b)<1.||a.max(b)>1000.{continue}
            for count in (a.min(b)-1e-8).ceil() as i32..=(a.max(b)+1e-8).floor() as i32{
                if count%step!=0{continue}
                let mut lo=start;let mut hi=end;
                for _ in 0..48{
                    let t=(lo+hi)*0.5;
                    if (cd(t)<count as f64)==(b>a){lo=t}else{hi=t}
                }
                let t=(lo+hi)*0.5;
                if out.iter().any(|row:&Value|(n(row,"position")-t).abs()<1e-6){continue}
                out.push(json!({"links":count,"position":t,"chainstay":(self.forward-self.u*t).len()}));
            }
        }
        out.sort_by(|a,b|n(a,"position").total_cmp(&n(b,"position")));
        out
    }
}
fn n(v:&Value,k:&str)->f64{v[k].as_f64().unwrap_or(0.)}
/// Re-index the usable window while holding the slot, pads and welded
/// stays in place. The old axle may be outside the new window.
pub fn change_insert(d:&Design,s:&Solved,offset:f64,travel:f64,position:f64)->Result<Value,String>{
    let fields=json!({});
    let mut track=Track::new(d,s,&fields)?;
    track.at+=track.offset-offset;
    track.forward=s.p["rear"]+track.u*track.at;
    track.offset=offset;
    track.travel=travel;
    let (patch,_)=track.patch(position)?;
    Ok(patch)
}

pub fn preview(d:&Design,s:&Solved,args:&Value)->Result<Value,String>{
    let track=Track::new(d,s,args)?;
    let t=args.get("position").map_or(Some(track.at),Value::as_f64)
        .filter(|v|*v>=0.&&*v<=track.travel).ok_or("Choose a position within the slot.")?;
    let count=args.get("steps").map_or(Some(track.travel.ceil() as u64),Value::as_u64)
        .filter(|v|*v>=1&&*v<=200).ok_or("Use 1 to 200 sample intervals.")?;
    let mut rows=vec![];
    for i in 0..=count{
        let value=track.travel*(i as f64/count as f64);
        rows.push(track.sample(value)?)
    }
    let (patch,residual,error)=match track.patch(t){
        Ok((p,r))=>(p,Some(r),None),Err(e)=>(Value::Null,None,Some(e))
    };
    let invalid=["st","cs","csL","ss","ssL","cbr","sbr"].into_iter().filter(|&id|s.tubes.get(id).is_some_and(|m|!m.form_ok)).collect::<Vec<_>>();
    Ok(json!({"invalid":invalid,"model":track.model,"at":track.at,"angle":track.angle,"travel":track.travel,"lift":track.lift,
      "offset":track.offset,"track":track.forward+track.u*track.offset+track.u.perp()*track.lift,"front":track.forward,"back":track.forward-track.u*track.travel,
      "samples":rows,"base":track.sample(track.at)?,"trial":track.sample(t)?,"patch":patch,"maxDrift":residual,
      "hold":error,"chains":track.chain_positions(),
      "note":"Fixed welds. Position is rearward from the forward stop. Pitch is clockwise. Each tire gap is a sampled geometric estimate. Verify fit at the chosen position. Direct-drive chain or belt positions assume pitch circles and zero slack."}))
}
