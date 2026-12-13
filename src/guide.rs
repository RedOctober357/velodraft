//! A 1:1 tracing collar, based on the same developed surface as the paper
//! pattern. The flat back is the print bed. Seen from the shaped end, the
//! SINGLE rib is the zero meridian. The DOUBLE rib marks the drive side.
//! One raised band at the base identifies A, two identify B. The identification
//! stays on the solid if files are renamed or a split pair gets separated.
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
    if !options.ring{
        if let Some(issue)=&pattern.issue{return Err(issue.clone())}
        if options.body+pattern.hi>pattern.straight+0.001{
            return Err(format!("Only {:.1} mm of straight stock after this cut. Shorten the sleeve or move the bend.",pattern.straight-pattern.hi))
        }
        if pattern.cone< -1e-8&&!options.split{
            return Err("The large end of this taper blocks a closed sleeve. Select Split pair.".into())
        }
        if pattern.cone==0.&&pattern.taper*(options.body+pattern.hi-pattern.parallel).max(0.)>0.20{return Err("This end changes diameter. A fixed-bore sleeve would not register reliably. Use a parallel end portion.".into())}
    }
    if !(0.0..=3.).contains(&options.clearance)||!(0.8..=10.).contains(&options.wall)||!(5.0..=180.).contains(&options.body){
        return Err("Check radial clearance (0–3 mm), wall (0.8–10 mm) and land (5–180 mm).".into())
    }
    let a=pattern.breadth/2.;
    let b=pattern.height/2.;
    let flip=if pattern.end=="B"{-1.}else{1.};
    let count=if options.split{n/2}else{n};
    // Split 45 degrees away from both indexing ribs. A true 180° arc can be
    // applied radially. Each half has its own two closed planar end faces.
    let start=if options.split{(n*7/8+part*count)%n}else{0};
    let section=|index:usize|{
        let i=index%n;
        let t=i as f64*TAU/n as f64;
        let p=xy(flip*a*t.sin(),b*t.cos());
        let v=xy(flip*t.sin()/a,t.cos()/b).norm();
        let h=if options.ring{9.}else{options.body+pattern.hi-pattern.points[i][1]};
        let r=a.min(b)+options.wall;
        let twin=(2.0/r).min(0.31);
        let ribs=rib(t,r).max(rib(t-TAU/4.-twin,r)).max(rib(t-TAU/4.+twin,r));
        let slope=if options.ring{0.}else{pattern.cone};
        let inner=p+v*(options.clearance+slope*(pattern.hi+options.body));
        let outside=inner+v*(options.wall+ribs);
        let relief=if options.ring{0.}else{(options.wall*0.50).min(2.).min(options.body*0.20)};
        let mut pairs=vec![(inner,outside)];
        if !options.ring{
            let num=if pattern.end=="B"{2}else{1};
            // No horizontal overhang. Both identification bands stay below
            // the chamfer even on the shortest supported body.
            for band in 0..num{
                let base=0.60+band as f64*1.90;
                for (dz,gain) in [(0.,0.),(0.45,0.40),(0.80,0.40),(1.25,0.)]{
                    let up=(Z-v*slope)*(base+dz);
                    pairs.push((inner+up,outside+up+v*gain));
                }
            }
        }
        pairs.push((inner+(Z-v*slope)*h,outside+(Z-v*slope)*(h-relief)));
        pairs
    };
    let mut tris=Vec::with_capacity(count*44+40);
    let mut left=section(start);
    for i in start..start+count{
        let right=section(i+1);
        let top=left.len()-1;
        quad(&mut tris,left[0].0,right[0].0,right[0].1,left[0].1);
        quad(&mut tris,left[top].1,right[top].1,right[top].0,left[top].0);
        for j in 0..top{
            let k=j+1;
            quad(&mut tris,left[j].1,right[j].1,right[k].1,left[k].1);
            quad(&mut tris,left[k].0,right[k].0,right[j].0,left[j].0);
            if options.split&&i==start{
                quad(&mut tris,left[j].0,left[j].1,left[k].1,left[k].0);
            }
            if options.split&&i+1==start+count{
                quad(&mut tris,right[j].0,right[k].0,right[k].1,right[j].1);
            }
        }
        left=right;
    }
    let vol:f64=tris.iter().map(|[p,q,r]|p.dot(q.cross(*r))/6.).sum();
    if vol<0. {for face in &mut tris{face.swap(1,2)}}
    Ok(tris)
}
pub fn stl(faces:&[Face],label:&str)->Vec<u8>{
    let mut bytes=vec![0u8;80];
    let double=if label.starts_with("cbr-")||label.starts_with("sbr-"){"front"}else{"drive"};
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
    let mut out=vec![];
    for part in 0..if options.split{2}else{1}{
        let tris=mesh(pattern,options,part)?;
        let name=format!("{}-{}-{}{}",&pattern.id,pattern.end,if options.ring{"test-ring"}else{"tracing-guide"},if options.split{if part==0{"-datum"}else{"-reverse"}}else{""});
        let bytes=stl(&tris,&name);
        out.push(json!({"name":name,"triangles":tris.len(),"base64":STANDARD.encode(bytes)}))
    }
    Ok(json!(out))
}

