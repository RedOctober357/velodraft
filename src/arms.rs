//! Inboard faces of rotating arms, in the radial / lateral half-plane.
//! Both lateral offsets are unsigned distances from the frame center.
use crate::model::{Geometry,Solved};
use crate::math::lerp;

pub type Sample=[f64;2];
const RADII:[f64;7]=[25.,35.,65.,85.,105.,130.,190.];
// SRAM Eagle and DH Transmission frame-fit drawings, Rev F, pp.22-25.
// The right-hand column is W5, a reference for the OUTER arm only.
// Never mirror the non-drive bosses or assume a drive-side root profile.
fn spec(mode:&str)->Option<(f64,[f64;7],f64)>{
    Some(match mode {
        "wide"=>(174.,[61.,62.2,69.7,72.,73.1,73.5,73.6],73.5),
        "sl"=>(168.,[56.3,58.4,68.,70.3,70.6,70.7,70.8],70.5),
        "dh"=>(183.,[69.8,71.5,75.8,78.,79.,79.,79.],79.),
        "eagle70"=>(174.,[65.1,66.1,71.6,75.1,76.4,76.5,76.5],76.5),
        _=>return None,
    })
}
pub fn validate(g:&Geometry)->Result<(),String>{
    if !matches!(g.arm_mode.as_str(),"flat"|"measured")&&spec(&g.arm_mode).is_none(){
        return Err("Select a supported arm measurement method.".into())
    }
    if !(0.0..=12.).contains(&g.arm_boot)||!(1.0..=300.).contains(&g.arm_boot_span){
        return Err("Check boot thickness and length.".into())
    }
    for rows in [&g.arm_right,&g.arm_left]{
        if rows.is_empty()&&g.arm_mode!="measured"{continue}
        if !(2..=32).contains(&rows.len())||rows.iter().any(|[r,z]|!(0.0..=800.).contains(r)||!(1.0..=300.).contains(z)||*z<=g.arm_boot)
          ||rows.windows(2).any(|p|p[1][0]-p[0][0]<0.001){
            return Err("Enter 2–32 increasing radii per arm and positive inner-face distances larger than the boot thickness.".into())
        }
    }
    Ok(())
}
pub fn inside(points:&[Sample],r:f64)->f64{
    let i=points.partition_point(|p|p[0]<=r);
    if i==0{return points[0][1]}
    if i==points.len(){return points[i-1][1]}
    let ([a,y],[b,z])=(points[i-1],points[i]);
    lerp(y,z,(r-a)/(b-a))
}

pub struct Pair{
    pub right:Vec<Sample>,pub left:Vec<Sample>,pub source:&'static str
}
fn boot(rows:&mut Vec<Sample>,g:&Geometry){
    if g.arm_boot==0.{return}
    let [high,tail]=*rows.last().unwrap();
    let start=high-g.arm_boot_span;
    let inner=inside(rows,start);
    for p in rows.iter_mut(){if p[0]>=start{p[1]-=g.arm_boot}}
    if start>rows[0][0]{
        let i=rows.partition_point(|p|p[0]<start);
        if rows[i][0]>start{rows.insert(i,[start,inner-g.arm_boot]);}
        rows.insert(i,[start,inner]);
    }
    rows.push([high+g.arm_boot,tail-g.arm_boot])
}
pub fn pair(g:&Geometry,out:&mut Solved)->Option<Pair>{
    let mut pair=if g.arm_mode=="measured"{
        if g.arm_left.iter().chain(&g.arm_right).any(|p|p[1]>=g.q_factor/2.){
            out.warn("crank","A measured inside face reaches or exceeds half Q. Check each arm against the installed spindle and center plane.")
        }
        if [&g.arm_left,&g.arm_right].iter().any(|p|p.last().unwrap()[0]<g.crank){
            out.warn("crank","The arm readings stop short of a pedal axis. Clearance only covers the entered radial range.")
        }
        Pair{left:g.arm_left.clone(),right:g.arm_right.clone(),source:"Measured stations"}
    }else if let Some((_,width,right))=spec(&g.arm_mode).filter(|(q,_,_)|(q-g.q_factor).abs()<0.01&&g.crank>=120.&&g.crank<=175.){
        let high=g.crank+15.;
        let all=RADII.into_iter().zip(width).map(|(r,z)|[r,z]).collect::<Vec<_>>();
        let mut left=all.iter().copied().filter(|p|p[0]<high).collect::<Vec<_>>();
        left.push([high,inside(&all,high)]);
        Pair{left,right:vec![[(g.crank*0.65).max(105.),right],[high,right]],source:"SRAM"}
    }else{
        if g.arm_mode!="flat"{
            out.warn("crank","Arm length or Q differs from the reference range. Using a flat arm estimate. Verify the installed arms in Clearance.")
        }
        let low=if g.crank_check_start>0.{g.crank_check_start}else{g.crank*0.65};
        let high=if g.crank_check_end>0.{g.crank_check_end}else{g.crank+15.};
        if high<=low{
            out.error("crank","The outer crank sweep must exceed its starting radius.");
            return None
        }
        let inside=g.q_factor/2.-g.crank_thick;
        if inside<=g.arm_boot{out.warn("crank","The arm estimate reaches the frame center. Check Q factor, arm thickness and boot.")}
        let face=vec![[low,inside],[high,inside]];
        Pair{left:face.clone(),right:face,source:"Flat estimate"}
    };
    boot(&mut pair.left,g);boot(&mut pair.right,g);
    Some(pair)
}
