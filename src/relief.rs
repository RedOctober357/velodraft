//! Projected cutout geometry. The reference follows a particular edge
//! of one stay, not its centerline or a straight datum. No material,
//! structural or clearance credit is inferred from the 2D outline.
use crate::math::*;
use crate::model::{Design,Member,Solved};
use serde::{Deserialize,Serialize};
use std::collections::BTreeMap;

#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(rename_all="camelCase",default,deny_unknown_fields)]
pub struct Relief{
    pub tube:String,pub enabled:bool,pub outside:bool,pub from_b:bool,
    pub offset:f64,pub width_mode:bool,pub size:f64,pub depth:f64,
}
impl Default for Relief{
    fn default()->Self{Self{tube:"cs".into(),enabled:true,outside:false,from_b:false,offset:180.,width_mode:false,size:70.,depth:4.}}
}
pub fn validate(d:&Design)->Result<(),String>{
    if d.reliefs.len()>32{return Err("Use up to 32 stay reliefs.".into())}
    for a in &d.reliefs{
        if !matches!(a.tube.as_str(),"cs"|"csL"|"ss"|"ssL"){
            return Err("Specify a chainstay or seatstay for a relief.".into())
        }
        if !(0.0..=10000.).contains(&a.offset)||!(0.01..=4000.).contains(&a.size)||!(0.01..=100.).contains(&a.depth){
            return Err("Check the relief offset, width or diameter, and depth.".into())
        }
    }
    Ok(())
}
#[derive(Debug,Serialize,Clone)]
pub struct Edges{
    pub inside:Vec<V>,pub outside:Vec<V>,pub approximate:bool,
}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Mark{
    pub pin:V,pub center:V,pub normal:V,pub edge_a:f64,pub edge_b:f64,
    pub run:f64,pub back:f64,pub station:f64,pub stock_width:f64,
    pub first:Option<f64>,pub last:Option<f64>,
}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Layout{
    pub spec:Relief,pub diameter:f64,pub width:f64,pub edge_length:f64,
    pub mark:Option<Mark>,pub holds:Vec<String>,pub hints:Vec<String>,
}

// A planar circular bend with constant width has two concentric edges.
// Approximate with tangent-continuous cubics, then flatten to .01 mm.
// This also preserves the dimension directions of legacy 2D drawings.
fn flat(points:&mut Vec<V>,[a,b,c,d]:[V;4],level:usize){
    let u=(d-a).norm().perp();
    if level>=12||(d-a).len()<1e-7||(b-a).dot(u).abs().max((c-a).dot(u).abs())<0.01{
        points.push(d);return
    }
    let q=(a+b)/2.;let r=(b+c)/2.;let s=(c+d)/2.;
    let i=(q+r)/2.;let j=(r+s)/2.;let mid=(i+j)/2.;
    flat(points,[a,q,i,mid],level+1);flat(points,[mid,j,s,d],level+1);
}
fn edge(m:&Member,positive:bool,planar:bool)->Vec<V>{
    let dir=(m.b-m.a).side().norm();
    let proj=|v:V|xy((v-m.a).dot(dir),v.z);
    let a=proj(m.a);let b=proj(m.b);
    let sign=if positive{1.}else{-1.};
    let mut points=vec![];
    if planar{
        let radius=m.stations[0].w*0.5;
        let mut at=a;
        for bend in &m.bends{
            let first=proj(bend.start);let last=proj(bend.end);
            let center=proj(bend.center);
            let r=first-center;let end=last-center;
            let sense=r.cross(end).z.signum();
            let arc=bend.turn.to_radians()*sense;
            let tangent=r.perp().norm()*sense;
            if points.is_empty(){points.push(at+tangent.perp()*(sign*radius))}
            let reach=r.len()-radius*sign*sense;
            let sections=(bend.turn/90.).ceil().max(1.) as usize;
            let portion=arc/sections as f64;
            let k=(4./3.)*(portion/4.).tan();
            let arm=|i:usize|{
                let angle=i as f64*portion;
                let (s,c)=angle.sin_cos();
                (r*c+r.perp()*s).norm()*reach
            };
            points.push(center+arm(0));
            for i in 0..sections{
                let u=arm(i);let v=arm(i+1);
                flat(&mut points,[center+u,center+u+u.perp()*k,center+v-v.perp()*k,center+v],0)
            }
            at=last
        }
        let tangent=(b-at).norm();
        if points.is_empty(){points.push(at+tangent.perp()*(sign*radius))}
        points.push(b+tangent.perp()*(sign*radius));
    }else{
        let n=m.plan.len()/2;
        points=if positive{m.plan[..n].to_vec()}else{m.plan[n..].iter().rev().copied().collect()};
    }
    // A is normal to the tip of the stay. The front edge on the
    // auxiliary drawing ends at the plane through the B joint.
    if points.len()>=2{
        while points.len()>2&&points[points.len()-2].x>=b.x{points.pop();}
        let n=points.len();let start=points[n-2];let delta=points[n-1]-start;
        if delta.x>1e-8&&start.x<=b.x{points[n-1]=start+delta*((b.x-start.x)/delta.x)}
    }
    points.dedup_by(|p,q|p.distance(*q)<1e-8);
    points
}
pub fn edges(m:&Member)->Edges{
    let positive=!m.id.ends_with('L');
    let lateral=(m.b-m.a).side().norm().perp();
    let planar=m.form_ok&&m.stations.iter().all(|p|(p.w-m.stations[0].w).abs()<1e-7&&(p.p-m.a).dot(lateral).abs()<1e-5)&&
        m.bends.iter().all(|v|v.turn>1e-8&&v.turn<179.9999&&v.radius>m.stations[0].w/2.+1e-7)&&
        m.bends.last().is_none_or(|v|v.end.distance(m.b)>1e-4);
    Edges{inside:edge(m,!positive,planar),outside:edge(m,positive,planar),approximate:!planar}
}
fn length(path:&[V])->f64{path.windows(2).map(|v|v[0].distance(v[1])).sum()}
fn along(path:&[V],distance:f64)->Option<(V,V)>{
    let mut left=distance;
    for pair in path.windows(2){
        let delta=pair[1]-pair[0];let n=delta.len();
        if n<1e-9{continue}
        if left<=n+1e-8{return Some((pair[0]+delta*(left/n),delta/n))}
        left-=n;
    }
    None
}
// Finite segment intersections in edge-distance order, preserving a
// tangency only once even if it lands at a segment transition.
fn intersections(path:&[V],center:V,r:f64)->Vec<f64>{
    let mut found=vec![];let mut run=0.;
    for p in path.windows(2){
       let v=p[1]-p[0];let n=v.len();if n<1e-9{continue}
       let delta=center-p[0];let k=delta.dot(v/n);
       let sq=r*r-delta.dot(delta)+k*k;
       if sq>=-1e-7{
          let det=sq.max(0.).sqrt();
          for t in [k-det,k+det]{
             if t>=-1e-8&&t<=n+1e-8{found.push(run+t.clamp(0.,n))}
          }
       }
       run+=n
    }
    found.dedup_by(|a,b|(*a-*b).abs()<0.0001);
    found
}
fn project_to_axis(m:&Member,target:V)->(f64,f64){
    let dir=(m.b-m.a).side().norm();
    let mut best=f64::INFINITY;let mut station=0.;let mut w=0.;
    let proj=|v:V|xy((v-m.a).dot(dir),v.z);
    for seg in m.stations.windows(2){
        let a=proj(seg[0].p);let b=proj(seg[1].p);
        let u=b-a;
        let f=((target-a).dot(u)/u.dot(u).max(1e-10)).clamp(0.,1.);
        let error=target.distance(a+u*f);
        if error<best{
            best=error;
            station=lerp(seg[0].d,seg[1].d,f);w=lerp(seg[0].w,seg[1].w,f);
        }
    }
    (station,w)
}
fn layout(m:&Member,e:&Edges,spec:Relief)->Layout{
    let path=if spec.outside{&e.outside}else{&e.inside};
    let opposite=if spec.outside{&e.inside}else{&e.outside};
    let size=spec.size;let h=spec.depth;
    let (diameter,width)=if spec.width_mode{(h+size*size/(4.*h),size)}
        else{(size,2.*((size-h).max(0.)*h).sqrt())};
    let edge_length=length(path);
    let mut r=Layout{spec,diameter,width,edge_length,mark:None,holds:vec![],hints:vec![]};
    let spec=&r.spec;
    if !m.form_ok{r.holds.push("Resolve the stay bends first.".into());return r}
    if !m.pattern_ok{r.hints.push("Unresolved miter. Edge dimensions use the untrimmed joint datum.".into());}
    if h>=diameter*0.5||width<0.1||diameter>10000.{
        r.holds.push("Use a shallow circular segment. Depth must be less than half the width and diameter.".into());return r
    }
    let a=if spec.from_b{edge_length-spec.offset}else{spec.offset};
    if !(0.0..=edge_length).contains(&a){r.holds.push("The mark is beyond the selected edge.".into());return r}
    let Some((pin,t))=along(path,a)else{r.holds.push("No usable edge at this distance.".into());return r};
    let normal=t.perp()*if spec.outside!=m.id.ends_with('L'){1.}else{-1.};
    let radius=diameter/2.;
    let center=pin+normal*(radius-h);
    let hits=intersections(path,center,radius);
    let (station,stock_width)=project_to_axis(m,pin);
    let first=hits.iter().copied().filter(|s|*s<a).next_back();
    let last=hits.iter().copied().find(|s|*s>a);
    let crosses_end=if path.len()>1&&opposite.len()>1{
        [[path[0],opposite[0]],[path[path.len()-1],opposite[opposite.len()-1]]].into_iter()
            .any(|ends|!intersections(&ends,center,radius).is_empty())
    }else{true};
    if first.is_none()||last.is_none()||crosses_end{r.holds.push("Relief runs through a joint or beyond the edge. Move it in or reduce its span.".into())}
    if hits.len()>2{r.holds.push("The circle crosses this edge more than twice. Check both bends.".into())}
    if h>=stock_width||!intersections(opposite,center,radius).is_empty(){r.holds.push("The circle reaches the opposite side of the stay.".into())}
    if let (Some(first),Some(last))=(first,last){
        let (Some((pa,_)),Some((pb,_)))=(along(path,first),along(path,last))else{
            r.holds.push("Check the end of the projected edge.".into());return r
        };
        let sa=project_to_axis(m,pa).0;let sb=project_to_axis(m,pb).0;
        if sa<m.stock_plan.deep_a.max(0.)||sb>m.length-m.stock_plan.deep_b.max(0.){
            r.holds.push("The relief extends into an end cut.".into());
        }
        if m.bends.iter().any(|b|sa<b.run+b.arc&&sb>b.run){r.hints.push("On a bend. Check the curved edge span against the actual stay.".into())}
    }
    if e.approximate{r.hints.push("Shaped or compound tube. The projected edge is an estimate.".into())}
    let len=(m.b-m.a).side().len();
    r.mark=Some(Mark{pin,center,normal,edge_a:a,edge_b:edge_length-a,run:pin.x,back:len-pin.x,station,stock_width,first,last});
    r
}
pub fn evaluate(data:&Design,s:&mut Solved){
    let mut paths:BTreeMap<String,Edges>=BTreeMap::new();
    let mut rows=vec![];
    for spec in &data.reliefs{
        let m=&s.tubes[&spec.tube];
        let edges=paths.entry(spec.tube.clone()).or_insert_with(||edges(m));
        rows.push(layout(m,edges,spec.clone()));
    }
    for i in 0..rows.len(){
        let (left,right)=rows.split_at_mut(i);
        let row=&mut right[0];
        if !row.spec.enabled{continue}
        let Some(mark)=row.mark.as_ref()else{continue};
        for (j,other) in left.iter_mut().enumerate(){
            if !other.spec.enabled||row.spec.tube!=other.spec.tube{continue}
            let Some(b)=&other.mark else{continue};
            if let (Some(x),Some(y),Some(u),Some(v))=(mark.first,mark.last,b.first,b.last){
                if row.spec.outside!=other.spec.outside{
                    if mark.center.distance(b.center)<=(other.diameter+row.diameter)*0.5+1e-6{
                        row.holds.push(format!("Circle meets opposing relief {} in plan. Check remaining material.",j+1));
                        other.holds.push(format!("Circle meets opposing relief {} in plan. Check remaining material.",i+1));
                    }
                }else if x<=v&&y>=u{
                    row.holds.push(format!("Overlaps relief {} on this edge.",j+1));
                    other.holds.push(format!("Overlaps relief {} on this edge.",i+1));
                }
            }
        }
    }
    for (i,r) in rows.iter().enumerate(){
        if !r.spec.enabled{continue}
        let key=format!("relief/{}",i+1);
        let lead=format!("Relief {} · {}",i+1,if r.spec.outside{"outside"}else{"inside"});
        if let Some(first)=r.holds.first(){
            s.flag("error",&r.spec.tube,&key,format!("{lead} · {first}"));
        }else{
            s.flag("warning",&r.spec.tube,&key,format!("{lead} · Check the 2D outline. Clearance still uses the full tube."));
        }
    }
    s.relief_edges=paths;s.reliefs=rows;
}
