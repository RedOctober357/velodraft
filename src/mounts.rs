//! Layout for bosses on the principal tubes. All placement coordinates are
//! developed centre-line distances. A boss lands on the local tube skin.
//! Bottle fit is a side-view rectangular clearance envelope, not a cage model.
use crate::{model::{Design,Member,Solved},math::*};
use serde::{Serialize,Deserialize};

#[derive(Serialize,Deserialize,Clone,Debug)]
#[serde(rename_all="camelCase",default,deny_unknown_fields)]
pub struct Mount {
    pub tube:String,
    /// Fork blades only. Zero faces outboard, positive turns toward the front.
    #[serde(skip_serializing_if="zero")]
    pub azimuth:f64,
    #[serde(skip_serializing_if="Load::bottle")]
    pub load:Load,
    #[serde(skip_serializing_if="plain")]
    pub mockup:bool,
    #[serde(skip_serializing_if="direct")]
    pub rail:u8,
    #[serde(skip_serializing_if="zero")]
    pub slide:f64,
    #[serde(skip_serializing_if="zero")]
    pub grams:f64,
    #[serde(skip_serializing_if="zero")]
    pub contents_grams:f64,
    pub enabled:bool,
    pub from_b:bool,
    pub below:bool,
    pub offset:f64,
    pub pitch:f64,
    pub count:usize,
    pub diameter:f64,
    pub height:f64,
    pub flush:bool,
    pub cargo:bool,
    pub length:f64,
    pub width:f64,
    pub base:f64,
    pub lift:f64,
    pub reverse:bool,
    pub extract:f64,
}
#[derive(Serialize,Deserialize,Clone,Copy,Debug,Default,PartialEq)]
#[serde(rename_all="lowercase")]
pub enum Load { #[default] Bottle, Keg, Bag, Brad, Pump, PocketHv }
fn plain(b:&bool)->bool{!*b}
fn zero(n:&f64)->bool{*n==0.}
fn direct(n:&u8)->bool{*n==0}
impl Load {fn bottle(&self)->bool{*self==Self::Bottle}}
impl Default for Mount {
    fn default()->Self{
        Self{tube:"dt".into(),azimuth:0.,load:Load::Bottle,mockup:false,slide:0.,rail:0,grams:0.,contents_grams:0.,enabled:true,from_b:false,below:false,offset:200.,pitch:64.,count:2,
            diameter:9.,height:2.,flush:false,cargo:true,length:210.,width:74.,base:45.,lift:14.,reverse:false,extract:0.}
    }
}
impl Mount {
    pub fn is_fork(&self)->bool{matches!(self.tube.as_str(),"fb"|"fbL")}
    pub fn installed(&self)->bool{self.enabled&&!self.mockup}
    pub fn has_accessory_fields(&self)->bool{self.mockup||self.load!=Load::Bottle||self.rail!=0||self.grams!=0.||self.tube=="brace"}
    pub fn load_grams(&self)->f64 {
        if !self.installed()||!self.cargo{return 0.}
        let mount=match self.rail {2=>27.,3=>41.,4=>75.,_=>0.};
        let item=if self.load==Load::Brad{42.}else if self.load==Load::PocketHv && self.grams==0.&&(self.width-30.).abs()<0.001&&(self.length-145.).abs()<0.001{93.}else{0.};
        mount+item+self.grams
    }
    fn validate(&self)->Result<(),String>{
        if self.mockup&&!self.cargo{return Err("A mock-up needs a load. Insert bosses or remove the row.".into())}
        let travel=match self.rail{0=>0.,2=>54.,3=>118.,4=>201.,_=>return Err("Choose direct mounting or a B-RAD 2, 3 or 4.".into())};
        if !(-travel..=travel).contains(&self.slide){return Err("Check accessory travel on the selected base.".into())}
        if !(0.0..=100000.).contains(&self.contents_grams){return Err("Enter contents up to 100000 g per carrier.".into())}
        if !(0.0..=100000.).contains(&self.grams){return Err("Enter a load weight up to 100000 g.".into())}
        if self.is_fork(){
            if self.cargo||self.mockup||self.below||self.rail!=0||self.load!=Load::Bottle {
                return Err("Use a bare boss row on a custom fork blade. Place the fork bag in Bags.".into())
            }
            if !(-90.0..=90.).contains(&self.azimuth){return Err("Set fork bosses between 90° rearward and 90° forward.".into())}
        }else{
            if self.azimuth!=0.{return Err("Only fork blade bosses use an outboard angle.".into())}
            if !matches!(self.tube.as_str(),"tt"|"dt"|"st"|"brace")&&!crate::extra::valid_id(&self.tube){return Err("Choose an active frame tube or custom fork blade for the boss row.".into())}
        }
        if !(1..=8).contains(&self.count){return Err("Use 1 to 8 bosses per row.".into())}
        for (name,n,min,max) in [
            ("position",self.offset,0.,10000.),("pitch",self.pitch,1.,1000.),("boss diameter",self.diameter,1.,100.),
            ("boss projection",self.height,0.,100.),("cargo length",self.length,1.,2000.),("cargo width",self.width,1.,500.),
            ("base offset",self.base,-500.,1000.),("lift",self.lift,0.,500.),("extraction",self.extract,0.,1000.)
        ]{
            if !(min..=max).contains(&n){return Err(format!("Check {name}. Use {min} to {max} mm."))}
        }
        Ok(())
    }
}
pub fn inputs(d:&Design)->Vec<Mount> {
    let mut rows=d.mounts.clone();
    // v1 projects without individual rows had two shared bottle switches.
    let g=&d.g;
    for (tube,on,offset) in [("dt",g.bottle_dt,g.bottle_dt_pos),("st",g.bottle_st,g.bottle_st_pos)]{
        if on{rows.push(Mount{tube:tube.into(),offset,below:tube=="st",pitch:g.bottle_boss,length:g.bottle_height,width:g.bottle_dia,..Mount::default()})}
    }
    rows
}
pub fn validate(d:&Design)->Result<(),String>{
    if d.mounts.len()>24{return Err("Use at most 24 boss rows.".into())}
    let rows=inputs(d);
    if rows.len()>24{return Err("Use at most 24 boss rows.".into())}
    for row in rows{
        row.validate()?;
        if row.is_fork()&&d.fork_build.is_none(){return Err("Remove blade bosses in Cargo before switching to a purchased fork. Only a custom rigid fork can carry fabrication marks.".into())}
        if crate::extra::valid_id(&row.tube)&&!crate::extra::active(d,&row.tube){return Err(format!("Move the {} boss rows in Cargo before removing that tube.",row.tube.to_uppercase()))}
        if row.tube=="brace"&&!d.g.brace{return Err("Move the cross brace boss rows in Cargo before removing that tube.".into())}
    }
    Ok(())
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Boss{
    /// Spacer above a uniform boss to level a straight, tapered blade row.
    #[serde(skip_serializing_if="zero")]
    pub shim:f64,
    pub number:usize,pub a:f64,pub b:f64,pub skin:V,pub axis:V,pub normal:V,pub wall:f64,
}
#[derive(Serialize,Clone,Debug)]
pub struct Envelope{
    pub start:V,pub end:V,pub width:f64,pub axis:V,pub normal:V,
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Plan{
    pub load_grams:f64,
    pub spec:Mount,pub marks:Vec<Boss>,pub envelope:Option<Envelope>,
    #[serde(skip_serializing_if="Vec::is_empty")]
    pub proposed:Vec<Boss>,
    pub gap:Option<f64>,pub nearest:String,pub stop:Option<f64>,pub holds:Vec<String>,
}
pub(crate) fn mark(d:&Design,m:&Member,spec:&Mount,a:f64,number:usize)->(Boss,f64){
    let s=&m.stations;
    let i=s.partition_point(|p|p.d<a).clamp(1,s.len()-1);
    let (p,q)=(&s[i-1],&s[i]);
    let f=((a-p.d)/(q.d-p.d).max(1e-9)).clamp(0.,1.);
    let mut point=p.p.lerp(q.p,f);
    let mut axis=(q.p-p.p).norm();
    if let Some(b)=m.bends.iter().find(|e|e.arc>1e-8&&a>=e.run&&a<=e.run+e.arc){
        let r=b.start-b.center;
        let spin=r.cross(b.end-b.center).norm();
        let radius=crate::form::rotate(r,spin,(a-b.run)/b.radius);
        point=b.center+radius;
        axis=spin.cross(radius).norm();
    }
    let (normal,radius)=if spec.is_fork(){
        // The pair shares a profile, but each blade has its own tangent.
        // Intersect the actual elliptical or formed skin along the hole ray.
        let stripe=crate::fork::stripe(&spec.tube,axis,d.g.head_angle).unwrap();
        let c=-sin(spec.azimuth);
        let s=if spec.tube=="fb"{cos(spec.azimuth)}else{-cos(spec.azimuth)};
        (stripe*c+axis.cross(stripe)*s,m.section_at(a).edge(c,s).0)
    }else{(axis.perp().norm()*if spec.below{-1.}else{1.},lerp(p.h,q.h,f)*0.5)};
    let skin=point+normal*radius;
    let profile=if spec.is_fork(){"fb"}else{&m.id};
    let wall=d.tubes[profile].gauge_at(a,m.length,m.stock_plan.zone_a,m.stock_plan.zone_b);
    let limit=lerp(p.h,q.h,f).min(lerp(p.w,q.w,f));
    (Boss{shim:0.,number,a,b:m.length-a,skin,axis,normal,wall},limit)
}
/// A carrier can slide past a weld but the boss on the tube stays put.
/// Test the actual face against the receiver's attached members. Use the
/// larger radius along each segment so a taper cannot hide a close call.
pub(crate) fn landing<'a>(d:&Design,s:&'a Solved,tube:&str,at:f64,skin:V,footprint:f64)->Option<&'a str>{
    let origin=crate::form::at_d(&s.tubes[tube],at);
    let facing=(skin-origin).norm();
    for (name,t) in &s.tubes{
        if (t.target_a!=tube&&t.target_b!=tube)||!crate::project::available(s,&d.g,name){continue}
        if d.linkage.is_some()&&crate::linkage::stay(name){continue}
        for pair in t.stations.windows(2){
            let a=&pair[0];
            let b=&pair[1];
            // Member axes run to the host centerline. Its buried end is
            // not a weld on the opposite face, even for equal diameters.
            if (a.p-origin).dot(facing).max((b.p-origin).dot(facing))<0.001{continue}
            let radius=|x:&crate::model::Section|if x.flat_h>0.||x.flat_w>0.{x.h.hypot(x.w)*0.5}else{x.h.max(x.w)*0.5};
            let limit=footprint+radius(a).max(radius(b));
            if skin.distance(skin.closest(a.p,b.p))<limit-0.001{return Some(name)}
        }
    }
    None
}
fn same_marks(a:&[Boss],b:&[Boss])->bool{
    !a.is_empty()&&a.len()==b.len()&&a.iter().all(|p|b.iter().any(|q|(p.a-q.a).abs()<0.02))
}
fn plan(d:&Design,out:&Solved,spec:Mount)->Plan{
    let mut holds=vec![];
    let mut marks=vec![];
    let mut envelope=None;
    let mut stop:Option<f64>=None;
    let Some(m)=out.tubes.get(&spec.tube) else{
        return Plan{load_grams:0.,spec,marks,proposed:vec![],holds:vec!["The mounting tube is unavailable.".into()],envelope,stop,gap:None,nearest:String::new()}
    };
    if (spec.tube=="tt"&&!d.g.top_present)||(spec.tube=="dt"&&!d.g.down_present){
        holds.push("Tube is switched off.".into());
    }else if !m.form_ok {
        holds.push("Resolve tube bends before positioning bosses.".into());
    }else{
        if !m.pattern_ok{holds.push("An end cut is unresolved. Check both joints before marking bosses.".into())}
        let half=spec.diameter*0.5;
        if spec.count>1&&spec.pitch<spec.diameter{holds.push("Boss footprints overlap.".into())}
        for j in 0..spec.count{
            let k=spec.offset+spec.pitch*j as f64;
            let a=if spec.from_b{m.length-k}else{k};
            if a-half<0. || a+half>m.length {
                holds.push(format!("Mark {} extends beyond the tube.",j+1));
                continue
            }
            if a-half<m.stock_plan.deep_a||m.length-a-half<m.stock_plan.deep_b{
                holds.push(format!("Mark {} reaches an end cut.",j+1));
            }
            if spec.is_fork(){
                if let Some(f)=&d.fork_build{
                    if f.kind==crate::fork::Kind::Socket&&a+half>m.length-f.insertion{
                        holds.push(format!("Mark {} enters the crown socket.",j+1))
                    }
                    if f.kind==crate::fork::Kind::Segmented&&a+half>m.length-f.cap-d.tubes["fc"].h.max(d.tubes["fc"].w)/2.{
                        holds.push(format!("Mark {} reaches the crown tube.",j+1))
                    }
                }
            }
            if m.bends.iter().any(|b|a+half>b.run&&a-half<b.run+b.arc){
                holds.push(format!("Mark {} reaches a bend.",j+1));
            }
            let (point,limit)=mark(d,m,&spec,a,j+1);
            if spec.diameter>=limit {
                holds.push(format!("Mark {} · The boss spans the local tube section ({limit:.2} mm). Check the fitting diameter.",j+1))
            }
            if let Some(other)=landing(d,out,&spec.tube,a,point.skin,half){
                holds.push(format!("Mark {} reaches the {} joint. Move the boss clear of the weld.",j+1,other.to_uppercase()))
            }
            if spec.tube=="st"&&!spec.flush{
                let depth=(point.b-half).max(0.);
                stop=Some(stop.map_or(depth,|k|k.min(depth)));
            }
            marks.push(point)
        }
        if marks.len()==spec.count{
            let first=&marks[0];
            let same_axis=marks.iter().all(|b|b.axis.dot(first.axis)>0.99999&&b.normal.dot(first.normal)>0.99999);
            let straight=!m.bends.iter().any(|b|{
                let last=marks.last().unwrap().a;
                first.a.max(last)>b.run&&first.a.min(last)<b.run+b.arc
            });
            if spec.is_fork()&&same_axis&&straight {
                // A constant boss height follows the taper. Solve required
                // spacers to a plane through the proudest installed face.
                let n=first.normal;
                let plane=marks.iter().map(|b|b.skin.dot(n)).fold(f64::NEG_INFINITY,f64::max);
                for b in &mut marks{b.shim=(plane-b.skin.dot(n)).max(0.)}
            }else if !same_axis||spec.is_fork()&&!straight||marks.iter().any(|b|((b.skin-first.skin).dot(first.normal)).abs()>0.5){
                holds.push("Faces are not coplanar. Check taper or a bend between marks.".into());
            }
            if spec.cargo{
                if (spec.rail!=0||spec.load==Load::Brad)&&(spec.count<2||(spec.pitch-64.).abs()>0.01){
                    holds.push("B-RAD needs two mounting points on 64 mm centers. Check the actual spacing.".into())
                }
                if spec.load==Load::Brad&&!(50.0..=80.).contains(&spec.width){
                    holds.push("Check the strapped load. The medium strap fits 50–80 mm diameters.".into())
                }
                if spec.rail==2&&spec.slide.abs()<10.{holds.push("B-RAD 2 requires at least 10 mm of movement.".into())}
                let lift=spec.lift+if spec.rail>0{6.}else{0.};
                if lift+0.01<spec.height{holds.push("The load intersects a mounting boss. Check cage lift.".into())}
                let sign=if spec.reverse{-1.}else{1.};
                let anchor=marks.iter().min_by(|a,b|(sign*a.a).total_cmp(&(sign*b.a))).unwrap();
                let axis=anchor.axis*sign;
                // Rail travel is signed along A to B. It never moves a frame boss.
                let start=anchor.skin+anchor.axis*spec.slide+anchor.normal*(lift+spec.width/2.)-axis*spec.base;
                envelope=Some(Envelope{start,end:start+axis*spec.length,axis,normal:anchor.normal,width:spec.width});
            }
        }
    }
    Plan{load_grams:spec.load_grams(),spec,marks,holds,envelope,stop,gap:None,nearest:String::new(),proposed:vec![]}
}


// Minimum distance from an oriented box to a segment. Closest points are
// either endpoints, box corners or an intersection in the box's local axes.
impl Envelope{
    fn local(&self,p:V)->V{
        let t=p-self.start;
        xy(t.dot(self.axis),t.dot(self.normal))
    }
    fn segment(&self,a:V,b:V)->f64{
        let a=self.local(a);
        let b=self.local(b);
        let (l,w)=(self.start.distance(self.end),self.width/2.);
        let dist=|p:V| p.distance(xy(p.x.clamp(0.,l),p.y.clamp(-w,w)));
        let mut best=dist(a).min(dist(b));
        if best<1e-9{return 0.}
        let (mut lo,mut hi)=(0.0f64,1.0f64);
        for (base,v,min,max) in [(a.x,b.x-a.x,0.,l),(a.y,b.y-a.y,-w,w)]{
            if v.abs()<1e-9 {
                if base<min||base>max {lo=2.;}
            } else {
                let u=(min-base)/v;
                let t=(max-base)/v;
                lo=lo.max(t.min(u));hi=hi.min(t.max(u));
            }
        }
        if hi>=lo{return 0.}
        for c in [xy(0.,w),xy(0.,-w),xy(l,w),xy(l,-w)]{best=best.min(c.distance(c.closest(a,b)))}
        best
    }
    fn other(&self,b:&Self)->f64{
        let n=b.normal*(b.width/2.);
        let corners=[b.start+n,b.end+n,b.end-n,b.start-n];
        let inside=b.segment(self.start,self.start)<1e-7;
        if inside{return 0.}
        (0..4).map(|i|self.segment(corners[i],corners[(i+1)%4])).fold(f64::INFINITY,f64::min)
    }
}
fn clearance(d:&Design,out:&Solved,rows:&[Plan],id:usize,previews:bool)->(Option<f64>,String){
    measure(d,out,rows,id,previews,None)
}
fn measure(d:&Design,out:&Solved,rows:&[Plan],id:usize,previews:bool,travel:Option<f64>)->(Option<f64>,String){
    let row=&rows[id];
    let Some(env)=&row.envelope else{return (None,String::new())};
    let b=Envelope{end:env.end+env.axis*travel.unwrap_or(row.spec.extract),..env.clone()};
    let (mut gap,mut label)=(f64::INFINITY,String::new());
    let mut check=|name:&str,x:f64|if x<gap{label=name.into();gap=x;};
    let g=&d.g;
    for (key,name,present) in [("dt","Down tube",g.down_present),("st","Seat tube",true),("tt","Top tube",g.top_present),("ht","Head tube",true),("brace","Brace",true)].into_iter().chain(d.extra_tubes.iter().map(|t|(t.id.as_str(),t.id.as_str(),true))){
        if !present{continue}
        let Some(m)=out.tubes.get(key) else{continue};
        for w in m.stations.windows(2){
            let dist=b.segment(w[0].p,w[1].p)-w[0].h.max(w[1].h)*0.5;
            if key!=row.spec.tube || dist<=0.001 {check(name,dist)}
        }
    }
    if g.bb_present{check("BB shell",b.segment(O,O)-d.tubes["bb"].h/2.)}
    let rear=out.p["rear"];
    let front=out.p["front"];
    check("Rear tire",b.segment(rear,rear)-g.rear_dia/2.);
    let (top,bottom)=if g.fork_type=="suspension" {
        let dir=up(g.head_angle);
        // Suspension projects use the unloaded axle as the solve datum.
        let sag=if d.linkage.is_some(){0.}else{g.sag};
        (front-dir*sag,front+dir*(g.travel-sag))
    }else{(front,front)};
    check("Front tire travel",b.segment(top,bottom)-g.front_dia/2.);
    for (i,other) in rows.iter().enumerate(){
        if i!=id&&other.spec.enabled&&(previews||!other.spec.mockup){
            if let Some(cargo)=&other.envelope{
                check(&format!("Row {}",i+1),b.other(cargo));
                // Other containers must be removable with this one installed. Never
                // require two bottles to be pulled out at the same time.
                if travel.is_none()&&other.spec.extract>0. {
                    let exit=Envelope{end:cargo.end+cargo.axis*other.spec.extract,..cargo.clone()};
                    check(&format!("Row {} removal",i+1),env.other(&exit));
                }
            }
            if other.spec.mockup||other.spec.is_fork(){continue}
            // The attachment's own hardware is allowed inside its lift.
            // An already solved preview has moved its marks to proposed.
            let candidate=if row.marks.is_empty(){&row.proposed}else{&row.marks};
            if row.spec.mockup&&!other.spec.cargo&&row.spec.tube==other.spec.tube&&row.spec.below==other.spec.below
                &&other.holds.is_empty()&&other.spec.count==other.marks.len()&&same_marks(candidate,&other.marks){continue}
            for mark in &other.marks {
                let projection=mark.skin+mark.normal*other.spec.height;
                check(&format!("Row {} boss",i+1),b.segment(mark.skin,projection)-other.spec.diameter/2.);
            }
        }
    }
    // The removal study adds moving bags and links using precomputed poses.
    if travel.is_none(){
        for (i,bag) in out.bags.iter().enumerate(){
            if let Some(mm)=crate::bags::cargo_gap(bag,env,row.spec.extract){check(&format!("Bag {}",i+1),mm)}
        }
    }
    // An overlap is a conflict. A signed penetration depth would not be
    // meaningful for the projected rectangles, so report contact as zero.
    (Some(gap.max(0.)),label)
}
/// Pull just the selected load. Other bottles remain seated. The extended
/// rectangle is the continuous union of all positions up to a distance, so
/// its minimum clearance cannot increase. Bisect both thresholds rather
/// than relying on the animation's frame rate to catch a narrow contact.
pub fn removal(d:&Design,s:&Solved,id:usize,travel:f64,target:f64)->Result<serde_json::Value,String>{
    use serde_json::json;
    if !(0. ..=1000.).contains(&travel){return Err("Use a removal distance from 0 to 1000 mm.".into())}
    if !(0. ..=500.).contains(&target){return Err("Use a trial gap from 0 to 500 mm.".into())}
    let row=s.mounts.get(id).filter(|r|r.spec.enabled&&r.spec.cargo)
        .ok_or("Select an active cargo row to check removal.")?;
    let env=row.envelope.as_ref().ok_or("Resolve the placement before checking removal.")?;
    let (incomplete,motion)=crate::bags::removal_limits(d,s,env);
    let trial=|at:f64|{
        // Include visible mock-ups, even for an installed load. This study
        // is private to the layout and does not rewrite the installed report.
        let (gap,name)=measure(d,s,&s.mounts,id,true,Some(at));
        let gap=gap.unwrap_or(0.);
        match motion(at) {
            Some((other,value)) if value<gap=>(value.max(0.),other),
            _=>(gap,name)
        }
    };
    let seated=trial(0.);
    let end=trial(travel);
    let limit=|threshold:f64|{
        if seated.0<threshold{return Some(json!({"at":0,"nearest":seated.1}))}
        if end.0>=threshold{return None}
        let (mut lo,mut hi,mut name)=(0.,travel,end.1.clone());
        while hi-lo>0.001 {
            let mid=(hi+lo)*0.5;
            let (gap,obstacle)=trial(mid);
            if gap<threshold{hi=mid;name=obstacle}else{lo=mid}
        }
        Some(json!({"at":hi,"nearest":name}))
    };
    let contact=limit(0.01);
    let margin=if target>0.01{limit(target)}else{contact.clone()};
    Ok(json!({"travel":travel,"target":target,"seated":seated.0,"gap":end.0,"nearest":end.1,
        "contact":contact,"margin":margin,"incomplete":incomplete}))
}
pub fn evaluate(d:&Design,out:&mut Solved){
    let mut rows:Vec<_>=inputs(d).into_iter().map(|q|plan(d,out,q)).collect();
    let mut stop=f64::INFINITY;
    for i in 0..rows.len(){
        if !rows[i].spec.enabled{continue}
        for j in 0..i{
            if rows[i].spec.mockup||!rows[j].spec.installed()||rows[j].spec.tube!=rows[i].spec.tube||rows[j].spec.below!=rows[i].spec.below {continue}
            let min=(rows[i].spec.diameter+rows[j].spec.diameter)/2.;
            if rows[i].marks.iter().any(|a|rows[j].marks.iter().any(|b|(a.a-b.a).abs()<min)){
                rows[i].holds.push(format!("Boss overlaps row {}.",j+1));
                rows[j].holds.push(format!("Boss overlaps row {}.",i+1));
            }
        }
        (rows[i].gap,rows[i].nearest)=clearance(d,out,&rows,i,rows[i].spec.mockup);
        if !rows[i].spec.mockup {
            if let Some(n)=rows[i].stop{
                stop=stop.min(n);
                let intrusion=out.m["postInsertion"]+d.g.post_allowance-n;
                if intrusion>0.001{
                    rows[i].holds.push(format!("The boss obstructs the seatpost and routing allowance by {intrusion:.2} mm. Move the row or verify a clear bore."));
                }
            }
        }
    }
    // Keep tentative centers separate from all manufacturing outputs and
    // seatpost stop calculations. Only insertion promotes them to marks.
    for p in &mut rows {
        if p.spec.mockup {
            p.proposed=std::mem::take(&mut p.marks);
            p.stop=None;
        }
    }
    let mut count=0;
    for (i,p) in rows.iter().enumerate(){
        if !p.spec.enabled{continue}
        if p.spec.mockup {continue}
        count+=p.marks.len();
        let row=i+1;
        for msg in &p.holds{out.flag("error","parts","mounts",format!("Boss row {row} · {msg}"))}
        if p.spec.is_fork()&&p.marks.iter().any(|m|m.shim>0.01){
            out.flag("warning","parts","mounts",format!("Boss row {row} · Tapered fork blade. Check the individual spacers on the boss sheet and verify plate seating and bolt engagement."))
        }
        if let Some(dist)=p.gap{
            if dist<0.01{out.flag("warning","parts","mounts",format!("Row {row} · Cargo envelope reaches {} in side view.",p.nearest))}
            else if dist<d.g.min_gap{out.flag("warning","parts","mounts",format!("Row {row} · Only {dist:.1} mm to {} in side view.",p.nearest))}
        }
    }
    out.set("bossCount",count as f64);
    if stop.is_finite(){out.set("bossStop",stop)}
    out.mounts=rows;
}

/// Convert selected previews in one edit. Respect real boss dimensions and
/// the original measuring datum when an existing complete pattern matches.
pub fn insert(d:&Design,s:&Solved,only:Option<usize>)->Result<serde_json::Value,String>{
    use serde_json::json;
    let mut rows=inputs(d);
    let mut drop=vec![];
    let (mut added,mut reused)=(0,0);
    for (i,p) in s.mounts.iter().enumerate() {
        if !p.spec.enabled||!p.spec.mockup||only.is_some_and(|idx|idx!=i+1){continue}
        if !p.holds.is_empty()||p.proposed.len()!=p.spec.count{
            return Err(format!("Row {} · {}",i+1,p.holds.first().map_or("Check the proposed centers.",String::as_str)))
        }
        let mut found=None;
        for (j,other) in s.mounts.iter().enumerate(){
            if j==i||!other.spec.installed()||p.spec.tube!=other.spec.tube||p.spec.below!=other.spec.below{continue}
            if same_marks(&p.proposed,&other.marks){
                if !other.holds.is_empty()||other.marks.len()!=other.spec.count{
                    return Err(format!("Row {} is incomplete or on hold. Resolve its centers before reusing the pattern.",j+1))
                }
                found=Some(j);break
            }
        }
        if let Some(j)=found{
            if rows[j].cargo{return Err(format!("Row {} already has a load here. Edit that row to change it.",j+1))}
            let base=&rows[j];
            rows[j]=Mount{mockup:false,count:base.count,from_b:base.from_b,offset:base.offset,pitch:base.pitch,
                 diameter:base.diameter,height:base.height,flush:base.flush,..p.spec.clone()};
            drop.push(i);
            reused+=1;
        }else{
            rows[i].mockup=false;
            added+=p.spec.count;
        }
    }
    if added==0&&reused==0{return Err("Select an active cargo mock-up first.".into())}
    let mut preview=d.clone();
    preview.g.bottle_dt=false;
    preview.g.bottle_st=false;
    preview.mounts=rows.iter().enumerate().filter(|(i,_)|!drop.contains(i)).map(|(_,r)|r.clone()).collect();
    let solved=crate::solve::solve(&preview)?;
    for (index,row) in solved.mounts.iter().enumerate(){
        if !row.spec.installed(){continue}
        let prior=s.mounts.iter().find(|p|p.spec.installed()&&row.spec.tube==p.spec.tube&&p.spec.below==row.spec.below&&
             (row.spec.offset-p.spec.offset).abs()<0.001&&p.spec.from_b==row.spec.from_b);
        for hold in &row.holds{
            if prior.is_none_or(|p|!p.holds.contains(hold)){
                return Err(format!("Row {} · {hold} Adjust the layout before inserting bosses.",index+1))
            }
        }
    }
    if solved.m.get("postMargin").is_some_and(|v|*v< -0.01&&*v<s.m["postMargin"]-0.01){
        return Err("The proposed bosses reduce seatpost room below its insertion requirement. Move the row or verify a flush mount.".into())
    }
    Ok(json!({"patch":{"mounts":preview.mounts},"added":added,"reused":reused}))
}

/// Sample offset candidates without altering the design. The search keeps
/// the caller's datum and other rows fixed, including any enabled cargo.
pub fn positions(d:&Design,out:&Solved,index:usize,target:f64)->Result<serde_json::Value,String>{
    use serde_json::json;
    if !(0.0..=500.0).contains(&target){return Err("Set a gap between 0 and 500 mm.".into())}
    let mut rows=out.mounts.clone();
    let mut spec=rows.get(index).ok_or("Choose an existing boss row.")?.spec.clone();
    spec.enabled=true;
    let original=spec.offset;
    let len=out.tubes.get(&spec.tube).ok_or("The mounting tube is unavailable.")?.length;
    let max=(len-spec.pitch*(spec.count-1) as f64).floor().clamp(0.,10000.) as usize;
    let mut ranges:Vec<[usize;2]>=vec![];
    let mut closest=None;
    let mut delta=f64::INFINITY;
    for station in 0..=max{
        spec.offset=station as f64;
        let candidate=plan(d,out,spec.clone());
        if !candidate.holds.is_empty()||candidate.stop.is_some_and(|stop|stop<out.m["postInsertion"]+d.g.post_allowance-1e-8){continue}
        let collision=rows.iter().enumerate().any(|(i,row)|{
            if i==index||!row.spec.installed()||row.spec.tube!=spec.tube||row.spec.below!=spec.below{return false}
            if spec.mockup&&!row.spec.cargo&&row.holds.is_empty()&&row.spec.count==row.marks.len()
               &&row.spec.height<=spec.lift+if spec.rail==0{0.01}else{6.01}
               &&same_marks(&candidate.marks,&row.marks){return false}
            let min=(spec.diameter+row.spec.diameter)/2.;
            candidate.marks.iter().any(|a|row.marks.iter().any(|b|(a.a-b.a).abs()<min))
        });
        if collision||crate::routes::conflicts_with_row(&out.routes,&candidate){continue}
        rows[index]=candidate;
        let (gap,nearest)=clearance(d,out,&rows,index,true);
        if gap.is_some_and(|mm|mm<target.max(0.01)){continue}
        match ranges.last_mut(){
            Some([_,end]) if *end+1==station=>*end=station,
            _=>ranges.push([station,station]),
        }
        if (spec.offset-original).abs()<delta{
            delta=(spec.offset-original).abs();
            closest=Some(json!({"offset":station,"gap":gap,"nearest":nearest,"stop":rows[index].stop}));
        }
    }
    Ok(json!({"row":index+1,"ranges":ranges,"suggestion":closest,"target":target,
        "note":"Whole-mm trial stations from the selected end. Avoids bends, end cuts, other boss footprints and the current post stop. Cargo uses side-view rectangles. Verify actual hardware, welds and access."}))
}

#[cfg(test)]
mod tests{
    use super::*;
    use crate::solve::solve;
    #[test]
    fn installed_st_rows_must_leave_the_post_and_routing_allowance_clear(){
        let mut d=Design::default();
        d.g.post_length=489.;
        d.mounts=vec![Mount{tube:"st".into(),offset:245.,below:true,cargo:false,..Default::default()}];
        let s=solve(&d).unwrap();
        assert!(s.m["postMargin"]<0.);
        assert!(s.mounts[0].holds.iter().any(|h|h.contains("seatpost")));
        d.mounts[0].flush=true;
        let clear=solve(&d).unwrap();
        assert!(!clear.mounts[0].holds.iter().any(|h|h.contains("seatpost")));
        assert_eq!(clear.mounts[0].stop,None);
    }
    #[test]
    fn the_entire_boss_must_fit_the_local_section_before_insertion(){
        let mut d=Design::default();
        d.mounts=vec![Mount{offset:285.,pitch:64.,diameter:55.,mockup:true,..Default::default()}];
        let s=solve(&d).unwrap();
        assert!(s.mounts[0].holds.iter().any(|h|h.contains("local tube section")));
        assert!(insert(&d,&s,None).is_err());
        d.mounts[0].diameter=9.;
        let ok=solve(&d).unwrap();
        assert!(ok.mounts[0].holds.is_empty());
        assert_eq!(insert(&d,&ok,None).unwrap()["added"],2);
    }
    #[test]
    fn repositioning_a_carrier_cannot_hide_an_attachment_on_a_weld(){
        let mut d=Design::default();
        d.extra_tubes=serde_json::from_value(serde_json::json!([{"id":"x1","a":{"tube":"st","at":155},"b":{"tube":"free","angle":14.5,"at":80}}])).unwrap();
        d.tubes.insert("x1".into(),crate::extra::default_profile("x1"));
        d.mounts.push(Mount{tube:"st".into(),below:true,offset:155.,mockup:true,flush:true,rail:3,slide:75.,base:30.,width:30.,length:145.,load:Load::Pump,..Default::default()});
        let s=solve(&d).unwrap();
        assert!(s.mounts[0].holds.iter().any(|v|v.contains("X1 joint")));
        assert!(insert(&d,&s,None).is_err());
        let pick=positions(&d,&s,0,0.).unwrap();
        assert_ne!(pick["suggestion"]["offset"],155);
        d.mounts[0].mockup=false;
        d.mounts[0].cargo=false;
        assert!(!solve(&d).unwrap().mounts[0].holds.is_empty());
        d.mounts[0].below=false;
        assert!(solve(&d).unwrap().mounts[0].holds.is_empty());
    }
    #[test]
    fn an_exact_reusable_pair_is_valid_in_the_position_search(){
        let mut d=Design::default();
        let mounted=Mount{offset:285.,cargo:false,..Default::default()};
        d.mounts.push(mounted.clone());
        d.mounts.push(Mount{mockup:true,cargo:true,load:Load::PocketHv,lift:8.,base:40.,width:30.,length:145.,..mounted});
        let s=solve(&d).unwrap();
        assert_eq!(positions(&d,&s,1,5.).unwrap()["suggestion"]["offset"],285);
        assert_eq!(insert(&d,&s,Some(2)).unwrap()["reused"],1);
    }
    #[test]
    fn proposed_load_flags_its_own_conflict_and_preserves_the_installed_report(){
        let mut d=Design::default();
        d.mounts.push(Mount{offset:285.,..Default::default()});
        let before=solve(&d).unwrap();
        d.mounts.push(Mount{offset:295.,mockup:true,..Default::default()});
        let after=solve(&d).unwrap();
        assert_eq!(after.mounts[0].gap,before.mounts[0].gap);
        assert_eq!(after.mounts[0].nearest,before.mounts[0].nearest);
        assert_eq!(after.mounts[1].gap,Some(0.));
    }
    #[test]
    fn a_partial_drilling_row_cannot_be_replaced_by_its_two_visible_marks(){
        let mut d=Design::default();
        let end=solve(&d).unwrap().tubes["dt"].length;
        let row=Mount{offset:end-120.,pitch:64.,count:3,cargo:false,..Default::default()};
        d.mounts.push(row.clone());
        d.mounts.push(Mount{count:2,cargo:true,mockup:true,..row});
        let s=solve(&d).unwrap();
        assert_eq!(s.mounts[0].marks.len(),2);
        assert!(!s.mounts[0].holds.is_empty());
        assert!(insert(&d,&s,Some(2)).unwrap_err().contains("incomplete"));
        assert_eq!(d.mounts[0].count,3);
    }
    #[test]
    fn post_stops_at_the_near_edge_of_the_highest_boss(){
        let mut d=Design::default();
        d.mounts.push(Mount{tube:"st".into(),below:true,offset:130.,diameter:10.,pitch:64.,cargo:false,..Default::default()});
        let s=solve(&d).unwrap();
        let l=s.tubes["st"].length;
        assert!((s.m["bossStop"]-(l-199.)).abs()<1e-7);
        assert_eq!(s.m["bossStop"],s.m["postAvailable"]);
        assert_eq!(s.mounts[0].marks.len(),2);
        assert!(s.mounts[0].marks[0].normal.x>0.);
        d.mounts[0].from_b=true;
        d.mounts[0].offset=l-194.;
        let reverse=solve(&d).unwrap();
        assert!((s.m["bossStop"]-reverse.m["bossStop"]).abs()<1e-7);
        assert!(s.mounts[0].marks[0].skin.distance(reverse.mounts[0].marks[1].skin)<1e-7);
        d.mounts[0].flush=true;
        assert!(!solve(&d).unwrap().m.contains_key("bossStop"));
        d.mounts[0].flush=false;d.mounts[0].enabled=false;
        assert!(!solve(&d).unwrap().m.contains_key("bossStop"));
    }
    #[test]
    fn envelope_and_coplanar_overlaps(){
        let b=Envelope{start:O,end:xy(200.,0.),axis:xy(1.,0.),normal:xy(0.,1.),width:80.};
        assert_eq!(b.segment(xy(100.,-100.),xy(100.,100.)),0.);
        assert_eq!(b.segment(xy(50.,60.),xy(300.,60.)),20.);
        assert_eq!(b.segment(xy(-12.,-45.),xy(-18.,-100.)),13.);
        assert_eq!(b.other(&b),0.);
        let mut d=Design::default();
        d.mounts=vec![Mount::default();2];
        let s=solve(&d).unwrap();
        assert_eq!(s.mounts[0].gap,Some(0.));
        assert!(s.mounts.iter().all(|p|!p.holds.is_empty()));
        d.mounts[0].count=9;
        assert!(solve(&d).is_err());
    }
    #[test]
    fn placement_search_excludes_the_current_post(){
        let mut d=Design::default();
        d.mounts.push(Mount{tube:"st".into(),offset:400.,cargo:false,..Default::default()});
        let s=solve(&d).unwrap();
        let trial=positions(&d,&s,0,5.).unwrap();
        let pick=trial["suggestion"]["offset"].as_f64().unwrap();
        let bound=s.tubes["st"].length-s.m["postInsertion"]-4.5-64.;
        assert_eq!(pick,bound.floor());
        assert_eq!(s.mounts[0].spec.offset,400.);
        d.mounts[0].offset=pick;
        assert!(solve(&d).unwrap().m["postMargin"]>=0.);
    }
}
