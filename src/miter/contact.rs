//! Identify the parts of a tube rim for which the contour could not
//! be resolved. This is inspection data. It is never a partial template.
//! The clock is viewed into the cut end with the single stripe at 12.
use serde::Serialize;
use std::f64::consts::TAU;

#[derive(Debug,Clone,Copy,Serialize,Default,PartialEq,Eq)]
#[serde(rename_all="camelCase")]
pub enum Cause {
    #[default] Clear, Miss, Face, Flange, Bend, Transition, Apex,
}
#[derive(Debug,Clone,Serialize)]
pub struct Sector {
    pub cause:Cause,
    pub start:f64,
    pub sweep:f64,
    pub rim:f64,
}
#[derive(Debug,Clone,Serialize)]
pub struct Coverage {
    pub samples:usize,
    pub lost:usize,
    pub fraction:f64,
    pub sectors:Vec<Sector>,
}
pub fn report(flags:&[Cause],h:f64,w:f64,end_b:bool)->Option<Coverage>{
    let samples=flags.len();
    let lost=flags.iter().filter(|f|**f!=Cause::Clear).count();
    if lost==0||h<=0.||w<=0.{return None}
    let step=TAU/samples as f64;
    let angle=|a:f64|(w*a.sin()).atan2(h*a.cos()).to_degrees().rem_euclid(360.);
    let speed=|a:f64|(h*a.sin()).hypot(w*a.cos());
    let size=|i:usize|{
        let a=i as f64*step;
        step*(speed(a-step/2.)+4.*speed(a)+speed(a+step/2.))/6.
    };
    let circumference=(0..samples).map(size).sum::<f64>();
    // Start at a transition so a failed span across the zero seam
    // remains one continuous clock interval. Use half-sample boundaries.
    let start=(0..samples).find(|i|flags[*i]!=flags[(*i+samples-1)%samples]).unwrap_or(0);
    let mut sectors=vec![];
    let mut i=start;
    while i<start+samples{
        let cause=flags[i%samples];
        let mut j=i+1;
        while j<start+samples&&flags[j%samples]==cause{j+=1;}
        if cause!=Cause::Clear{
            let a=angle((i as f64-0.5)*step);
            let b=angle((j as f64-0.5)*step);
            let all=j-i==samples;
            let start=if all{0.}else if end_b{(-b).rem_euclid(360.)}else{a};
            let sweep=if all{360.}else{(b-a).rem_euclid(360.)};
            sectors.push(Sector{cause,start,sweep,rim:(i..j).map(size).sum()});
        }
        i=j;
    }
    sectors.sort_by(|a,b|a.start.total_cmp(&b.start));
    let missing=sectors.iter().map(|s|s.rim).sum::<f64>();
    Some(Coverage{samples,lost,fraction:(1.-missing/circumference).clamp(0.,1.),sectors})
}

#[cfg(test)]
mod tests{
    use super::*;
    fn near(a:f64,b:f64){assert!((a-b).abs()<1e-6,"{a} vs {b}")}
    #[test]
    fn prints_one_sector_across_zero_and_reverses_the_clock_at_b(){
        let mut flags=[Cause::Clear;360];
        assert!(report(&flags,10.,10.,true).is_none());
        for i in 350..380{flags[i%360]=Cause::Miss}
        let a=report(&flags,10.,10.,false).unwrap();
        let b=report(&flags,10.,10.,true).unwrap();
        assert_eq!(a.sectors.len(),1);
        near(a.sectors[0].start,349.5);near(b.sectors[0].start,340.5);
        near(a.sectors[0].sweep,30.);near(b.sectors[0].sweep,30.);
        near(a.sectors[0].rim,TAU*10./12.);
        near(a.fraction,11./12.);near(b.fraction,a.fraction);
    }
    #[test]
    fn elliptical_angle_and_arc_lengths_follow_the_physical_rim(){
        let mut flags=[Cause::Clear;720];
        flags[45..135].fill(Cause::Face);
        let a=report(&flags,15.,7.5,false).unwrap();
        let part=&a.sectors[0];
        assert!(part.sweep<45.);
        near(part.start,(0.5*22.25f64.to_radians().tan()).atan().to_degrees());
        let total=report(&[Cause::Bend;720],15.,7.5,false).unwrap();
        near(total.fraction,0.);near(total.sectors[0].sweep,360.);
        near(1.-a.fraction,part.rim/total.sectors[0].rim);
        assert!(total.sectors[0].rim>72.6&&total.sectors[0].rim<72.7)
    }
}
