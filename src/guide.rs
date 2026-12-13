//! A 1:1 tracing collar, based on the same developed surface as the paper
//! pattern. The flat back is the print bed. Seen from the shaped end, the
//! SINGLE rib is the zero meridian. The DOUBLE rib marks the drive side.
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
        if pattern.taper*options.body>0.20{return Err("This end changes diameter. A fixed-bore sleeve would not register reliably. Use a parallel end portion.".into())}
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
        let inner=p+v*options.clearance;
        let outside=inner+v*(options.wall+ribs);
        let relief=if options.ring{0.}else{(options.wall*0.50).min(2.)};
        [inner,outside,outside+Z*(h-relief),inner+Z*h]
    };
    let mut tris=Vec::with_capacity(count*8+4);
    for i in start..start+count{
        let left=section(i);let right=section(i+1);
        for j in 0..4{
            let k=(j+1)%4;
            quad(&mut tris,left[j],right[j],right[k],left[k]);
        }
    }
    if options.split{
        let lo=section(start);let hi=section(start+count);
        quad(&mut tris,lo[0],lo[1],lo[2],lo[3]);
        quad(&mut tris,hi[0],hi[3],hi[2],hi[1]);
    }
    let vol:f64=tris.iter().map(|[p,q,r]|p.dot(q.cross(*r))/6.).sum();
    if vol<0. {for face in &mut tris{face.swap(1,2)}}
    Ok(tris)
}
pub fn stl(faces:&[Face],label:&str)->Vec<u8>{
    let mut bytes=vec![0u8;80];
    let header=format!("Velodraft | {label} | mm | single rib = datum, double = drive");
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

