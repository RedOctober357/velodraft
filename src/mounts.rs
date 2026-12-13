//! Layout for bosses on the principal tubes. All placement coordinates are
//! developed centre-line distances. A boss lands on the local tube skin.
//! Bottle fit is a side-view rectangular clearance envelope, not a cage model.
use crate::{model::{Design,Member,Solved},math::*};
use serde::{Serialize,Deserialize};

#[derive(Serialize,Deserialize,Clone,Debug)]
#[serde(rename_all="camelCase",default,deny_unknown_fields)]
pub struct Mount {
    pub tube:String,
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
impl Default for Mount {
    fn default()->Self{
        Self{tube:"dt".into(),enabled:true,from_b:false,below:false,offset:200.,pitch:64.,count:2,
            diameter:9.,height:2.,flush:false,cargo:true,length:210.,width:74.,base:45.,lift:14.,reverse:false,extract:0.}
    }
}
impl Mount {
    fn validate(&self)->Result<(),String>{
        if !matches!(self.tube.as_str(),"tt"|"dt"|"st"){return Err("Use a DT, ST or TT boss row.".into())}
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
    for row in rows{row.validate()?}
    Ok(())
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Boss{
    pub number:usize,pub a:f64,pub b:f64,pub skin:V,pub axis:V,pub normal:V,pub wall:f64,
}
#[derive(Serialize,Clone,Debug)]
pub struct Envelope{
    pub start:V,pub end:V,pub width:f64,pub axis:V,pub normal:V,
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Plan{
    pub spec:Mount,pub marks:Vec<Boss>,pub envelope:Option<Envelope>,
    pub gap:Option<f64>,pub nearest:String,pub stop:Option<f64>,pub holds:Vec<String>,
}
fn mark(d:&Design,m:&Member,spec:&Mount,a:f64,number:usize)->Boss{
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
    let normal=axis.perp().norm()*if spec.below{-1.}else{1.};
    let skin=point+normal*(lerp(p.h,q.h,f)*0.5);
    let wall=d.tubes[&m.id].gauge_at(a,m.length,m.stock_plan.zone_a,m.stock_plan.zone_b);
    Boss{number,a,b:m.length-a,skin,axis,normal,wall}
}
fn plan(d:&Design,out:&Solved,spec:Mount)->Plan{
    let mut holds=vec![];
    let mut marks=vec![];
    let mut envelope=None;
    let mut stop:Option<f64>=None;
    let m=&out.tubes[&spec.tube];
    if (spec.tube=="tt"&&!d.g.top_present)||(spec.tube=="dt"&&!d.g.down_present){
        holds.push("Tube is switched off.".into());
    }else if !m.form_ok {
        holds.push("Resolve tube bends before positioning bosses.".into());
    }else{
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
            if m.bends.iter().any(|b|a+half>b.run&&a-half<b.run+b.arc){
                holds.push(format!("Mark {} reaches a bend.",j+1));
            }
            let point=mark(d,m,&spec,a,j+1);
            if spec.tube=="st"&&!spec.flush{
                let depth=(point.b-half).max(0.);
                stop=Some(stop.map_or(depth,|k|k.min(depth)));
            }
            marks.push(point)
        }
        if marks.len()==spec.count{
            let first=&marks[0];
            if marks.iter().any(|b|b.axis.dot(first.axis)<0.99999||((b.skin-first.skin).dot(first.normal)).abs()>0.5){
                holds.push("Faces are not coplanar. Check taper or a bend between marks.".into());
            }
            if spec.cargo{
                let sign=if spec.reverse{-1.}else{1.};
                let anchor=marks.iter().min_by(|a,b|(sign*a.a).total_cmp(&(sign*b.a))).unwrap();
                let axis=anchor.axis*sign;
                let start=anchor.skin+anchor.normal*(spec.lift+spec.width/2.)-axis*spec.base;
                envelope=Some(Envelope{start,end:start+axis*spec.length,axis,normal:anchor.normal,width:spec.width});
            }
        }
    }
    Plan{spec,marks,holds,envelope,stop,gap:None,nearest:String::new()}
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
fn clearance(d:&Design,out:&Solved,rows:&[Plan],id:usize)->(Option<f64>,String){
    let row=&rows[id];
    let Some(env)=&row.envelope else{return (None,String::new())};
    let b=Envelope{end:env.end+env.axis*row.spec.extract,..env.clone()};
    let (mut gap,mut label)=(f64::INFINITY,String::new());
    let mut check=|name:&str,x:f64|if x<gap{label=name.into();gap=x;};
    let g=&d.g;
    for (key,name,present) in [("dt","Down tube",g.down_present),("st","Seat tube",true),("tt","Top tube",g.top_present),("ht","Head tube",true),("brace","Brace",true)]{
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
        (front-dir*g.sag,front+dir*(g.travel-g.sag))
    }else{(front,front)};
    check("Front tire travel",b.segment(top,bottom)-g.front_dia/2.);
    for (i,other) in rows.iter().enumerate(){
        if i!=id&&other.spec.enabled{
            if let Some(cargo)=&other.envelope{check(&format!("Row {}",i+1),b.other(cargo))}
        }
    }
    // An overlap is a conflict. A signed penetration depth would not be
    // meaningful for the projected rectangles, so report contact as zero.
    (Some(gap.max(0.)),label)
}
pub fn evaluate(d:&Design,out:&mut Solved){
    let mut rows:Vec<_>=inputs(d).into_iter().map(|q|plan(d,out,q)).collect();
    let mut stop=f64::INFINITY;
    for i in 0..rows.len(){
        if !rows[i].spec.enabled{continue}
        for j in 0..i{
            if !rows[j].spec.enabled||rows[j].spec.tube!=rows[i].spec.tube||rows[j].spec.below!=rows[i].spec.below {continue}
            let min=(rows[i].spec.diameter+rows[j].spec.diameter)/2.;
            if rows[i].marks.iter().any(|a|rows[j].marks.iter().any(|b|(a.a-b.a).abs()<min)){
                rows[i].holds.push(format!("Boss overlaps row {}.",j+1));
                rows[j].holds.push(format!("Boss overlaps row {}.",i+1));
            }
        }
        (rows[i].gap,rows[i].nearest)=clearance(d,out,&rows,i);
        if let Some(n)=rows[i].stop{stop=stop.min(n)}
    }
    let mut count=0;
    for (i,p) in rows.iter().enumerate(){
        if !p.spec.enabled{continue}
        count+=p.marks.len();
        let row=i+1;
        for msg in &p.holds{out.flag("error","parts","mounts",format!("Boss row {row} · {msg}"))}
        if let Some(dist)=p.gap{
            if dist<0.01{out.flag("warning","parts","mounts",format!("Row {row} · Cargo envelope reaches {} in side view.",p.nearest))}
            else if dist<d.g.min_gap{out.flag("warning","parts","mounts",format!("Row {row} · Only {dist:.1} mm to {} in side view.",p.nearest))}
        }
    }
    out.set("bossCount",count as f64);
    if stop.is_finite(){out.set("bossStop",stop)}
    out.mounts=rows;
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
    let len=out.tubes[&spec.tube].length;
    let max=(len-spec.pitch*(spec.count-1) as f64).floor().clamp(0.,10000.) as usize;
    let mut ranges:Vec<[usize;2]>=vec![];
    let mut closest=None;
    let mut delta=f64::INFINITY;
    for station in 0..=max{
        spec.offset=station as f64;
        let candidate=plan(d,out,spec.clone());
        if !candidate.holds.is_empty()||candidate.stop.is_some_and(|stop|stop<out.m["postInsertion"]+d.g.post_allowance-1e-8){continue}
        let collision=rows.iter().enumerate().any(|(i,row)|{
            if i==index||!row.spec.enabled||row.spec.tube!=spec.tube||row.spec.below!=spec.below{return false}
            let min=(spec.diameter+row.spec.diameter)/2.;
            candidate.marks.iter().any(|a|row.marks.iter().any(|b|(a.a-b.a).abs()<min))
        });
        if collision||crate::routes::conflicts_with_row(&out.routes,&candidate){continue}
        rows[index]=candidate;
        let (gap,nearest)=clearance(d,out,&rows,index);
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
