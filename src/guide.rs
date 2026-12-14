//! A 1:1 tracing collar, based on the same developed surface as the paper
//! pattern. The flat back is the print bed. Seen from the shaped end, the
//! SINGLE rib is the zero meridian. The DOUBLE rib marks the drive side.
//! One raised band at the base identifies A, two identify B. The identification
//! stays on the solid if files are renamed or a split pair gets separated.
mod lettering;
pub use lettering::code;
use crate::{miter::Pattern,math::*};
use serde::Deserialize;
use std::f64::consts::TAU;
use base64::{Engine,engine::general_purpose::STANDARD};
use serde_json::{Value,json};

#[derive(Clone,Deserialize,Debug)]
pub struct Options{
    pub clearance:f64,pub wall:f64,pub body:f64,pub split:bool,pub ring:bool,
}
impl Default for Options{
    fn default()->Self{Self{clearance:0.25,wall:2.4,body:30.,split:false,ring:false}}
}
type Face=[V;3];
fn quad(tris:&mut Vec<Face>,p:V,q:V,r:V,s:V){tris.push([p,q,r]);tris.push([p,r,s]);}
fn torad(a:f64)->f64{(a+TAU/2.).rem_euclid(TAU)-TAU/2.}
fn rib(delta:f64,r:f64)->f64{(1.-(torad(delta).abs()*r-0.42).max(0.)/0.8).clamp(0.,1.)*0.72}
pub fn mesh(pattern:&Pattern,options:&Options,part:usize)->Result<Vec<Face>,String>{
    let n=pattern.points.len()-1;
    if n<32||!n.is_multiple_of(8){return Err("Guide resolution must be divisible by eight.".into())}
    if pattern.stock.formed()&&(pattern.stock.run<1e-6||((pattern.height/2.-pattern.stock.flat_h)-(pattern.breadth/2.-pattern.stock.flat_w)).abs()>1e-6) {
        return Err("Use a guide only on a constant rectangular end section.".into())
    }
    if !options.ring{
        if let Some(issue)=&pattern.issue{return Err(issue.clone())}
        if options.body+pattern.hi>pattern.straight+0.001{
            return Err(format!("Only {:.1} mm of straight stock after this cut. Shorten the sleeve or move the bend.",pattern.straight-pattern.hi))
        }
        if options.body+pattern.hi>pattern.stock.run+1e-6{
            return Err(format!("The tube profile changes after {:.2} mm of grip. Shorten the guide or review the taper.",(pattern.stock.run-pattern.hi).max(0.)))
        }
        if pattern.stock.split()&&!options.split{
            return Err("The taper narrows behind this cut. Select Split pair to fit the guide from the sides.".into())
        }
    }
    if !(0.0..=3.).contains(&options.clearance)||!(0.8..=10.).contains(&options.wall)||!(5.0..=180.).contains(&options.body){
        return Err("Check radial clearance (0–3 mm), wall (0.8–10 mm) and land (5–180 mm).".into())
    }
    let a=pattern.breadth/2.;
    let b=pattern.height/2.;
    let flip=if pattern.end=="B"{-1.}else{1.};
    let count=if options.split{n/2}else{n};
    // Split 45 degrees away from both indexing ribs. A true 180° arc can be
    // applied radially. Each half has two matching closed seam faces.
    let start=if options.split{(n*7/8+part*count)%n}else{0};
    let relief=if options.ring{0.}else{(options.wall*0.50).min(2.).min(options.body*0.20)};
    let stamp=lettering::Stamp::new(pattern,options,n,part,relief);
    let section=|index:usize|{
        let i=index%n;
        let t=i as f64*TAU/n as f64;
        // Sample the true local ellipse and offset it along its outward
        // normal. Height and width can even have opposite taper signs.
        let point=|z:f64,offset:f64|{
            let d=if options.ring{0.}else{pattern.hi+options.body-z};
            let w=a+pattern.stock.width_rate*d;
            let h=b+pattern.stock.height_rate*d;
            let u=flip*t.sin();let v=t.cos();
            if pattern.stock.formed(){
                let extra=options.clearance+offset;
                let (height,width)=pattern.stock.cross(2.*(h+extra),2.*(w+extra)).point(v,u);
                return xy(width,height)+Z*z
            }
            xy(w*u,h*v)+Z*z+xy(u/w,v/h).norm()*(options.clearance+offset)
        };
        let h=if options.ring{9.}else{options.body+pattern.hi-pattern.points[i][1]};
        let r=a.min(b)+options.wall;
        let twin=(2.0/r).min(0.31);
        let ribs=rib(t,r).max(rib(t-TAU/4.-twin,r)).max(rib(t-TAU/4.+twin,r));
        let radial=options.wall+ribs;
        let mut pairs=vec![(point(0.,0.),point(0.,radial))];
        if !options.ring{
            let num=if pattern.end=="B"{2}else{1};
            // No horizontal overhang. Both identification bands stay below
            // the chamfer even on the shortest supported body.
            for band in 0..num{
                let base=0.60+band as f64*1.90;
                for (dz,gain) in [(0.,0.),(0.45,0.40),(0.80,0.40),(1.25,0.)]{
                    pairs.push((point(base+dz,0.),point(base+dz,radial+gain)));
                }
            }
        }
        let marks=if let Some(ref id)=stamp{
            pairs.push((point(id.top,0.),point(id.top,radial)));
            id.rows(t,|z,extra|point(z,radial+extra))
        }else{vec![]};
        if !options.ring&&pattern.approximation{
            // For a changing oval, normals rotate along each generator.
            // Keep matching vertex counts across the variable-height rim.
            let start=pairs.last().unwrap().0.z;
            for j in 1..8{
                let z=lerp(start,h-relief,j as f64/8.);
                pairs.push((point(z,0.),point(z,radial)));
            }
        }
        pairs.push((point(h,0.),point(h-relief,radial)));
        (pairs,marks)
    };
    let mut tris=Vec::with_capacity(count*44+40);
    let (mut left,mut mark_l)=section(start);
    for i in start..start+count{
        let (right,mark_r)=section(i+1);
        let top=left.len()-1;
        quad(&mut tris,left[0].0,right[0].0,right[0].1,left[0].1);
        quad(&mut tris,left[top].1,right[top].1,right[top].0,left[top].0);
        for j in 0..top{
            let k=j+1;
            if stamp.as_ref().is_some_and(|s|s.band==j){
                lettering::join(&mut tris,&mark_l,&mark_r,left[j].1,right[j].1,right[k].1,left[k].1)
            }else{
                quad(&mut tris,left[j].1,right[j].1,right[k].1,left[k].1)
            }
            quad(&mut tris,left[k].0,right[k].0,right[j].0,left[j].0);
            if options.split&&i==start{
                quad(&mut tris,left[j].0,left[j].1,left[k].1,left[k].0);
            }
            if options.split&&i+1==start+count{
                quad(&mut tris,right[j].0,right[k].0,right[k].1,right[j].1);
            }
        }
        left=right;mark_l=mark_r;
    }
    let vol:f64=tris.iter().map(|[p,q,r]|p.dot(q.cross(*r))/6.).sum();
    if vol<0. {for face in &mut tris{face.swap(1,2)}}
    Ok(tris)
}
pub fn stl(faces:&[Face],label:&str)->Vec<u8>{
    let mut bytes=vec![0u8;80];
    let double=if label.starts_with("cbr-")||label.starts_with("sbr-"){"front"}else if label.starts_with("Arm-"){"stripe"}else{"drive"};
    let header=format!("Velodraft | {label} | mm | 1 datum, 2 {double}");
    let size=header.len().min(80);
    bytes[..size].copy_from_slice(&header.as_bytes()[..size]);
    bytes.extend_from_slice(&(faces.len() as u32).to_le_bytes());
    for &[a,b,c] in faces{
        let n=(b-a).cross(c-a).norm();
        for v in [n,a,b,c]{for f in [v.x,v.y,v.z]{bytes.extend_from_slice(&(f as f32).to_le_bytes());}}
        bytes.extend_from_slice(&[0,0]);
    }
    bytes
}
pub fn files(pattern:&Pattern,options:&Options)->Result<Value,String>{
    for_end(pattern,options,&format!("{}-{}",pattern.id,pattern.end))
}
pub(crate) fn for_end(pattern:&Pattern,options:&Options,prefix:&str)->Result<Value,String>{
    let mut out=vec![];
    for part in 0..if options.split{2}else{1}{
        let tris=mesh(pattern,options,part)?;
        let name=format!("{}-{}{}",prefix,if options.ring{"test-ring"}else{"tracing-guide"},if options.split{if part==0{"-datum"}else{"-reverse"}}else{""});
        let bytes=stl(&tris,&name);
        out.push(json!({"name":name,"triangles":tris.len(),"base64":STANDARD.encode(bytes)}))
    }
    Ok(json!(out))
}

