//! Circular centreline bends. The two input styles meet at the intersections
//! of the extended tangents. Developed distances always refer to the neutral
//! centreline, not the edge of the tube or a projected distance.
use crate::{math::*,model::*};
use std::f64::consts::PI;
const X:V=V{x:1.,y:0.,z:0.};
const Y:V=V{x:0.,y:1.,z:0.};

pub fn rotate(p:V, axis:V, a:f64)->V{
    p*a.cos()+axis.cross(p)*a.sin()+axis*(axis.dot(p)*(1.-a.cos()))
}
fn carry(p:V, a:V,b:V)->V{
    let n=a.cross(b);
    if n.len()<1e-10{if a.dot(b)>0.{p}else{rotate(p,Z,PI)}}
    else{rotate(p,n.norm(),n.len().atan2(a.dot(b)))}
}
pub fn phase(axis:V,from:V,to:V)->f64{
    let a=axis.dot(from.cross(to)).atan2(from.dot(to)).to_degrees();
    if (a.abs()-180.).abs()<1e-6{180.}else if a.abs()<1e-7{0.}else{a}
}

struct FeedPath{
    end:V,
    tangent:V,
    corners: Vec<(V,f64)>,
}
// Construct a sequence starting at (0,0,0) tangent to X. Roll is an absolute
// angle about the transported tangent relative to the original bending plane.
fn feed_path(t:&Profile,mirror:f64)->FeedPath{
    let mut p=O;let mut f=X;let mut n=Y;
    let mut corners=Vec::new();
    for bend in &t.bends{
        p=p+f*bend.straight;
        let a=bend.angle.to_radians();
        if a.abs()<1e-9{continue}
        let q=rotate(n,f,bend.roll.to_radians()*mirror);
        let axis=f.cross(q).norm();
        let next=rotate(f,axis,a).norm();
        let off=bend.radius*(a.abs()*0.5).tan();
        corners.push((p+f*off,bend.radius));
        p=p+(f+next)*off;
        n=rotate(n,axis,a).norm();
        f=next;
    }
    FeedPath{end:p,tangent:f,corners}
}
// The final straight part of a bent seat tube defines the seatpost axis.
// Return its signed forward translation at the BB reference plane.
pub fn seat_shift(t:&Profile)->f64{
    if t.bends.is_empty(){return 0.}
    if t.mode=="feed"{
        let path=feed_path(t,1.);
        path.end.cross(path.tangent).z
    }else{ -t.bends.last().map_or(0.,|b|b.rise) }
}

pub fn bases(id:&str,a:V,b:V)->(V,V,V){
    let e=(b-a).norm();
    let mirror=if id.ends_with('L'){-1.}else{1.};
    let vertical=e.perp().norm();
    let outward=e.cross(vertical)*mirror;
    (e,vertical,outward)
}
fn corners(id:&str,a:V,b:V,t:&Profile)->Result<(Vec<(V,f64)>,V,f64),String>{
    let len=a.distance(b);
    let (e,v,w)=bases(id,a,b);
    if t.mode=="feed"{
        let left=id.ends_with('L');
        let stay=id.starts_with("cs")||id.starts_with("ss");
        let first=if stay{w}else{v};
        let path=feed_path(t,if left{-1.}else{1.});
        let s=path.end.dot(path.tangent);
        let off=(path.end-path.tangent*s).len();
        if off>len+1e-6{
            return Err("The bends overrun the joint. Reduce a feed, radius or angle.".into());
        }
        let last=leg(len,off)-s;
        let skew=(path.end+path.tangent*last).norm();
        let result=path.corners.iter().map(|(p,r)|{
            let local=carry(*p,skew,X);
            (a+e*local.x+first*local.y+e.cross(first)*local.z,*r)
        }).collect();
        let extra=(-last).max(0.);
        let tail=carry(path.tangent,skew,X);
        let end=b+(e*tail.x+first*tail.y+e.cross(first)*tail.z)*extra;
        Ok((result,end,extra))
    } else {
        let mut order=t.bends.clone();
        order.sort_by(|x,y|x.at.total_cmp(&y.at));
        let mut c=vec![];
        for bend in order{
            if id=="st"&&t.mode=="seatOffset"{
                let seatdir=(b-a).norm();
                let shift=seat_shift(t);
                let u=rotate(seatdir,Z,(shift/len).clamp(-1.,1.).asin());
                c.push((a+u*(leg(len,shift)*bend.at/100.)+u.perp()*bend.rise,bend.radius));
            }else{
                c.push((a.lerp(b,bend.at/100.)+v*bend.rise+w*bend.side,bend.radius));
            }
        }
        Ok((c,b,0.))
    }
}

pub fn head_dia(g:&Geometry,t:&Profile,d:f64,l:f64)->f64{
    if g.head_profile!="butted" {return t.height(t.progress(d,l))}
    let x=d.min(l-d);
    let outer=if d<l/2.{t.h}else{t.h2};
    lerp(outer,g.head_waist,((x-g.head_flat)/g.head_transition.max(0.01)).clamp(0.,1.))
}
/// Shared tangent and circular centerline construction. Both stock
/// profiles and moving arms pass their actual three-dimensional corners.
pub(crate) fn form_bends(a:V,draw_end:V,corners:&[(V,f64)],extent:f64,bad:&mut dyn FnMut(&str))->(Vec<FormedBend>,f64,V){
    let mut bends=Vec::new();
    let mut d=0.;
    let mut cursor=a;
    let mut last_axis=None;
    for (i,&(corner,radius)) in corners.iter().enumerate(){
        let prev=if i>0 {corners[i-1].0}else{a};
        let next=if i+1<corners.len(){corners[i+1].0}else{draw_end};
        let f=(corner-prev).norm();
        let after=(next-corner).norm();
        if (corner-prev).len()<1e-5||(next-corner).len()<1e-5{
            bad("Two bend points coincide. Separate the points.");continue;
        }
        let turn=f.angle_to(after);
        if turn<1e-6{continue}
        if turn>169.99||radius<=0.{
            bad(&format!("Bend {} needs a positive radius and a turn under 170°.",i+1));continue;
        }
        let axis=f.cross(after).norm();
        let tangent=radius*(turn.to_radians()/2.).tan();
        let start=corner-f*tangent;
        let end=corner+after*tangent;
        let center=start+axis.cross(f)*radius;
        let travel=(start-cursor).dot(f);
        if travel< -1e-4 || (next-end).dot(after)< -1e-4{
            bad(&format!("Bend {} overlaps a tangent or joint. Move the start or reduce the radius.",i+1));
            continue
        }
        if 2.*radius<=extent{
            bad(&format!("Bend {} has no inside radius.",i+1));
        }
        d+=travel.max(0.);
        let arc=radius*turn.to_radians();
        let rotation=last_axis.map_or(0.,|prev|phase(f,prev,axis));
        last_axis=Some(axis);
        bends.push(FormedBend{corner,start,end,center,radius,turn,run:d,arc,rotation});
        d+=arc;
        cursor=end;
    }
    (bends,d,cursor)
}

pub fn build(id:&str,a:V,b:V,t:&Profile,g:&Geometry,issues:&mut Vec<Issue>)->Member{
    with_corners(id,a,b,t,g,issues,None)
}
pub(crate) fn with_corners(id:&str,a:V,b:V,t:&Profile,g:&Geometry,issues:&mut Vec<Issue>,custom:Option<Vec<(V,f64)>>)->Member{
    let chord=a.distance(b);
    let mut ok=true;
    let mut bad=|msg:&str|{
        ok=false;
        issues.push(Issue{target:Some("bend".into()),level:"error".into(),area:id.into(),text:format!("{}{} · {}",t.label,if id.ends_with('L'){" (left)"}else{""},msg)});
    };
    let (corners,draw_end,overrun)=match custom.map_or_else(||corners(id,a,b,t),|c|Ok((c,b,0.))){Ok(v)=>v,Err(msg)=>{bad(&msg);(vec![],b,0.)}};
    let (mut bends,mut d,mut cursor)=form_bends(a,draw_end,&corners,t.extent(),&mut bad);
    if !ok {bends.clear();d=0.;cursor=a;}
    let last=if ok{draw_end}else{b};
    let length=d+cursor.distance(last);
    if overrun>1e-5{issues.push(Issue{target:Some("bend".into()),level:"error".into(),area:id.into(),text:format!("{} · bend extends {:.1} mm past the joint. Reduce the last straight or bend before cutting.",t.label,overrun)});}
    if !t.raw_butts && t.la+t.lb>length+1e-3 {
        issues.push(Issue{target:Some("stock".into()),level:"warning".into(),area:id.into(),text:format!("{} · butt zones overlap by {:.1} mm.",t.label,t.la+t.lb-length)});
    }
    let mut seq:Vec<(V,f64)>=vec![(a,0.)];
    let straight=|end:V,run:f64,out:&mut Vec<(V,f64)>|{
        let (start,base)=*out.last().unwrap();
        let n=((run-base)/5.).ceil().clamp(1.,1600.) as usize;
        if run-base>1e-7{
            for i in 1..=n{
                let f=i as f64/n as f64;
                out.push((start.lerp(end,f),lerp(base,run,f)));
            }
        }
    };
    for bend in &bends{
        straight(bend.start,bend.run,&mut seq);
        let n=(bend.turn/1.5).ceil().max(4.) as usize;
        let r=bend.start-bend.center;
        let axis=r.cross(bend.end-bend.center).norm();
        for i in 1..=n{
            let f=i as f64/n as f64;
            seq.push((bend.center+rotate(r,axis,bend.turn.to_radians()*f),bend.run+bend.arc*f));
        }
    }
    straight(last,length,&mut seq);
    if seq.len()<2{seq.push((b,length));}
    // Exact profile transitions keep the side silhouette, intersections and
    // DXF vertices independent of the nominal station spacing.
    let stock_origin=(!t.sections.is_empty()).then_some(t.origins[usize::from(id.ends_with('L'))]);
    let mut steps=if let Some(origin)=stock_origin{
        t.sections[1..t.sections.len()-1].iter().map(|v|v.at-origin).collect()
    }else{vec![t.taper_start,t.taper_start+t.taper]};
    if id=="ht"&&g.head_profile=="butted" {
        let d=g.head_flat;
        let b=d+g.head_transition;
        steps=vec![d,b,length-b,length-d];
    }
    for dist in steps{
        if dist<=1e-7 || dist>=length-1e-7 {continue}
        let i=seq.partition_point(|p|p.1<dist);
        if i==0||i>=seq.len(){continue}
        let ((a,u),(b,v))=(seq[i-1],seq[i]);
        if dist-u>1e-6&&v-dist>1e-6 {
            let center=on_arc(&bends,dist).unwrap_or_else(||a.lerp(b,(dist-u)/(v-u)));
            seq.insert(i,(center,dist));
        }
    }
    let mut mass=0.;
    let mut stations=vec![];
    let mut prev=0.;
    for (p,run) in &seq{
        let f=t.progress(*run,length);
        let h=if id=="ht"{head_dia(g,t,*run,length)}else{t.height(f)};
        let w=if id=="ht"{h}else{t.width(f)};
        let sec=stock_origin.map_or_else(||crate::sections::Cross::ellipse(h,w),|origin|t.stock_section(origin+run));
        let gauge=t.gauge((run+prev)/2.,length);
        mass+=sec.wall_area(gauge)*t.density()*(run-prev);
        stations.push(Section{p:*p,d:*run,h:sec.h,w:sec.w,flat_h:sec.flat_h,flat_w:sec.flat_w});
        prev=*run;
    }
    let plane=(b-a).side().norm();
    let outlines=outline(&stations,|s|(s.p.side(),s.h));
    let plan=outline(&stations,|s|(xy((s.p-a).dot(plane),s.p.z),s.w));
    Member{stock_origin,id:id.into(),a,b,chord,length,angle:(b-a).angle(),mass,stations,outlines,plan,bends,overrun,form_ok:ok&&overrun<=1e-5,pattern_ok:ok&&overrun<=1e-5,blank:length,..Default::default()}
}
fn outline(stations:&[Section],project:impl Fn(&Section)->(V,f64))->Vec<V>{
    let mut upper=vec![];let mut lower=vec![];
    for i in 0..stations.len(){
        let (p,h)=project(&stations[i]);
        let (before,_)=project(&stations[i.saturating_sub(1)]);
        let (after,_)=project(&stations[(i+1).min(stations.len()-1)]);
        let offset=(after-before).perp().norm()*(h/2.);
        upper.push(p+offset);
        lower.push(p-offset);
    }
    upper.extend(lower.into_iter().rev());upper
}
fn on_arc(bends:&[FormedBend],d:f64)->Option<V>{
    let b=bends.iter().find(|b|d>=b.run&&d<=b.run+b.arc)?;
    let u=(b.corner-b.start).norm();
    let a=(d-b.run)/b.radius;
    Some(b.center+(b.start-b.center)*a.cos()+u*(b.radius*a.sin()))
}
pub fn at_d(m:&Member,d:f64)->V{
    if let Some(p)=on_arc(&m.bends,d){return p}
    let s=&m.stations;
    let i=s.partition_point(|p|p.d<d).clamp(1,s.len()-1);
    s[i-1].p.lerp(s[i].p,((d-s[i-1].d)/(s[i].d-s[i-1].d).max(1e-8)).clamp(0.,1.))
}
pub fn at_x(m:&Member,x:f64)->V{
    for pair in m.stations.windows(2){
        let (a,b)=(pair[0].p,pair[1].p);
        if (a.x-x)*(b.x-x)<=0. && (a.x-b.x).abs()>1e-10{return a.lerp(b,(x-a.x)/(b.x-a.x))}
    }
    if (m.b.x-x).abs()<(m.a.x-x).abs(){m.b}else{m.a}
}


// Recover the absolute plane angle and tangent feed from solved tangencies.
// Work in the actual 3-D chord frame. In particular the projected angle seen
// on a plan view is not a suitable bender angle for a compound bend.
pub fn convert(data:&Design,id:&str,want_feed:bool)->Result<Profile,String>{
    let solved=crate::solve::solve(data)?;
    let m=solved.tubes.get(id).ok_or("Choose a tube in the design.")?;
    let key=if id.ends_with('L')&&!data.g.asymmetric {&id[..2]}else{id};
    let t=data.tubes.get(key).ok_or("Tube is missing.")?;
    if !m.form_ok{return Err("Resolve the current bend errors before converting.".into())}
    let (e,v,w)=bases(id,m.a,m.b);
    let seat=id=="st";
    let mode=if want_feed{"feed"}else if seat{"seatOffset"}else{"points"};
    if t.mode==mode{return Ok(t.clone())}
    let mut out=t.clone();
    out.mode=mode.into();
    out.bends.clear();
    if t.mode!="feed"{out.reverse=false}
    let mut input=t.bends.clone();
    if t.mode!="feed"{input.sort_by(|a,b|a.at.total_cmp(&b.at))}
    let side=if id.ends_with('L'){-1.}else{1.};
    let mut n=if id.starts_with("cs")||id.starts_with("ss"){w}else{v};
    let mut finish=0.;
    
    let shift=seat_shift(t);
    let u=if seat{rotate(e,Z,(shift/m.chord).clamp(-1.,1.).asin())}else{e};
    for (i,b) in m.bends.iter().enumerate(){
        let f=(b.corner-b.start).norm();
        let normal=(b.center-b.start).norm();
        if i==0{n=carry(n,e,f)}
        let roll=phase(f,n,normal)*side;
        let offset=b.corner-m.a;
        let rise=offset.dot(if seat{u.perp()}else{v});
        let at=100.*offset.dot(u)/if seat{leg(m.chord,shift)}else{m.chord};
        if !want_feed&&!(0.0..100.).contains(&at){return Err("A corner is beyond its chord. Keep the feed layout.".into())}
        if seat&&offset.z.abs()>1e-5{return Err("The seat tube offset view requires planar bends.".into())}
        let die=input.get(i).filter(|v|(v.radius-b.radius).abs()<1e-7).map(|x|x.die.clone()).unwrap_or_default();
        out.bends.push(Bend{die,straight:(b.run-finish).max(0.),angle:b.turn,roll,radius:b.radius,at,rise,side:offset.dot(w)});
        n=rotate(n,f.cross(normal).norm(),b.turn.to_radians());

        finish=b.run+b.arc;
    }
    if out.bends.len()!=t.bends.len(){return Err("Remove the unused zero angle or collinear point first.".into())}
    let mut proof=data.clone();
    proof.tubes.insert(key.into(),out.clone());
    let check=crate::solve::solve(&proof)?;
    let shape=&check.tubes[id];
    if !shape.form_ok||shape.bends.len()!=m.bends.len()||shape.a.distance(m.a)>1e-4||shape.b.distance(m.b)>1e-4||
       shape.bends.iter().zip(&m.bends).any(|(a,b)|a.corner.distance(b.corner)>1e-4){
        return Err("This shape cannot be represented exactly in that mode. The original shape was kept.".into())
    }
    Ok(out)
}



// Preview only. A fabricator can substitute this profile on a working copy.
// On feed layouts the last straight is a vector along the incoming tangent.
// Solving |end + feed*incoming + tail*outgoing| = chord preserves all radii,
// rotations, and bend angles, even when the planes differ.
pub fn fit_tail(data:&Design,id:&str,tail:f64)->Result<Profile,String>{
    if !matches!(id,"cs"|"csL"|"ss"|"ssL"){return Err("Choose a stay.".into())}
    if !(0.0..=2000.).contains(&tail){return Err("Choose a straight length from zero to 2000 mm.".into())}
    let solved=crate::solve::solve(data)?;
    let member=solved.tubes.get(id).ok_or("The selected stay is unavailable.")?;
    fit_member(data,id,member,tail)
}
pub(crate) fn fit_member(data:&Design,id:&str,member:&Member,tail:f64)->Result<Profile,String>{
    let key=if id.ends_with('L')&&!data.g.asymmetric{&id[..2]}else{id};
    let mut t=data.tubes.get(key).ok_or("No stay profile.")?.clone();
    let count=t.bends.len();
    if count==0{return Err("A straight stay has no bends to move.".into())}
    let chord=member.chord;
    if tail>=chord{return Err("The requested clear straight is longer than the stay chord.".into())}
    let check=|t:&Profile|{
        let test=build(id,member.a,member.b,t,&data.g,&mut vec![]);
        let remain=test.bends.last().map_or(0.,|b|test.length-b.run-b.arc);
        test.form_ok && test.bends.len()==count && remain>=tail-1e-5
    };
    if t.mode=="feed"{
        let sign=if id.ends_with('L'){-1.}else{1.};
        let mut previous=t.clone();previous.bends.pop();
        let incoming=feed_path(&previous,sign).tangent;
        t.bends[count-1].straight=0.;
        let p=feed_path(&t,sign);
        let base=p.end+p.tangent*tail;
        let direct=base.dot(incoming);
        let discriminant=chord*chord-base.dot(base)+direct*direct;
        if discriminant>=0.{
            for x in [discriminant.sqrt()-direct,-discriminant.sqrt()-direct]{
                if !(0.0..=2500.).contains(&x){continue}
                t.bends[count-1].straight=x;
                if check(&t){return Ok(t)}
            }
        }
        // If the final straight before the bend is already zero, look for
        // the nearest feasible reduction of earlier straight lengths.
        t.bends[count-1].straight=0.;
        for ix in (0..count-1).rev(){
            previous=t.clone();previous.bends.truncate(ix);
            let axis=feed_path(&previous,sign).tangent;
            t.bends[ix].straight=0.;
            let p=feed_path(&t,sign);
            let base=p.end+p.tangent*tail;
            let dot=base.dot(axis);
            let det=chord*chord-base.dot(base)+dot*dot;
            if det<0.{continue}
            let x=det.sqrt()-dot;
            if (0.0..=2500.).contains(&x){
                t.bends[ix].straight=x;
                if check(&t){return Ok(t)}
                t.bends[ix].straight=0.;
            }
        }
    }else{
        // For position constraints keep each corner's local offsets. First
        // try moving only the last intersection. If that is insufficient,
        // separate earlier corners with the smallest step toward even spacing.
        t.bends.sort_by(|a,b|a.at.total_cmp(&b.at));
        if check(&t){return Ok(t)}
        let input=t.clone();
        let limit=100.*(1.-tail/chord);
        for i in 1..=180{
            let f=i as f64/180.;
            for style in 0..3{
                for (j,b) in t.bends.iter_mut().enumerate(){
                    let old=input.bends[j].at;
                    let even=limit*(j as f64+1.)/(count as f64+1.);
                    let dest=match style {0 if j+1<count=>old,0=>even.min(old),1=>even,_=>100.*(j as f64+1.)/(count as f64+1.)};
                    b.at=lerp(old,dest,f);
                }
                if t.bends.windows(2).any(|w|w[0].at>=w[1].at){continue}
                if check(&t){return Ok(t)}
            }
        }
    }
    Err("No layout at these radii and angles leaves that much straight stock. Try a shorter tail or adjust the bend geometry.".into())
}

