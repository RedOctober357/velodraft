//! Intersection with the outside skin of the receiving member. A span ends
//! wherever a bend or a change of section slope starts. A far-away bend must
//! never tilt the spindle or shift the wrap on a straight section.
use crate::{math::*,model::*};

#[derive(Clone,Copy,Debug)]
pub(super) struct Frame {
    pub origin:V,pub axis:V,pub n:V,pub w:V,pub r:f64,pub s:f64,pub flat_h:f64,pub flat_w:f64,
}
impl Frame {
    fn new(origin:V,axis:V,h:f64,w:f64)->Frame{
        let n=if axis.side().len()<1e-8{xy(1.,0.)}else{axis.perp().norm()};
        Frame{origin,axis,n,w:axis.cross(n).norm(),r:h*0.5,s:w*0.5,flat_h:0.,flat_w:0.}
    }
    fn flats(mut self,h:f64,w:f64)->Self{self.flat_h=h;self.flat_w=w;self}
    pub fn formed(self)->bool{self.flat_h>1e-8||self.flat_w>1e-8}
    fn local(self,p:V)->V{xy(p.dot(self.n)/self.r,p.dot(self.w)/self.s)}
    fn residual(self,p:V)->f64{
        if self.formed(){
            let v=p-self.origin;
            let (h,w)=(v.dot(self.n),v.dot(self.w));
            let d=h.hypot(w);
            if d<1e-12{return -1.}
            let s=crate::sections::Cross{h:2.*self.r,w:2.*self.s,flat_h:self.flat_h,flat_w:self.flat_w};
            return d/s.edge(h/d,w/d).0-1.
        }
        let q=self.local(p-self.origin);
        q.dot(q)-1.
    }
}

#[derive(Debug,Clone,Copy)]
pub(super) struct Hit {
    pub d:f64,pub frame:Frame,pub curved:bool,
    /// Developed station on the receiver. A chord projection is wrong
    /// when a connection is beyond a bend or lands on the bend itself.
    pub station:f64,
}

#[derive(Clone,Copy)]
struct Arc {
    center:V,radial:V,radius:f64,
}
#[derive(Clone,Copy)]
struct Span {
    a:Frame,b:Frame,arc:Option<Arc>,offset:f64,len:f64,mid:V,bound:f64,
}
impl Span{
    fn frame(self,progress:f64)->Frame{
        let t=progress.clamp(0.,1.);
        let (origin,axis)=if let Some(c)=self.arc{
            let (sn,cs)=(self.len*t/c.radius).sin_cos();
            (c.center+(c.radial*cs+self.a.axis*sn)*c.radius,self.a.axis*cs-c.radial*sn)
        }else{
            (self.a.origin.lerp(self.b.origin,t),self.a.axis)
        };
        Frame::new(origin,axis,2.*lerp(self.a.r,self.b.r,t),2.*lerp(self.a.s,self.b.s,t)).flats(lerp(self.a.flat_h,self.b.flat_h,t),lerp(self.a.flat_w,self.b.flat_w,t))
    }
    fn distance_along(self,p:V)->f64{
        let t=if let Some(c)=self.arc{
            let delta=p-c.center;
            delta.dot(self.a.axis).atan2(delta.dot(c.radial))*c.radius
        }else{(p-self.a.origin).dot(self.a.axis)};
        t.clamp(0.,self.len)
    }
    fn nearest(self,p:V)->Frame{
        self.frame(self.distance_along(p)/self.len)
    }

    // The radius is affine on a straight span. For constant aspect ratio
    // the implicit equation of the full elliptic frustum is quadratic.
    // Only an outward root is a surface the free end can seat against.
    fn frustum(self,p:V,d:V)->Option<Hit>{
        let a=self.a;
        let v=p-a.origin;
        let x=a.local(v);let y=a.local(d);
        let along=v.dot(a.axis);let delta=d.dot(a.axis);
        let slope=(self.b.r/a.r-1.)/self.len;
        let r=1.+slope*along;let dr=slope*delta;
        let qa=y.dot(y)-dr*dr;let qb=x.dot(y)-r*dr;let qc=x.dot(x)-r*r;
        let discr=qb*qb-qa*qc;
        if discr< -1e-11{return None}
        let t=if qa.abs()<1e-13{
            if qb<=1e-12{return None}
            -qc/(2.*qb)
        }else if discr<=0.{
            // A graze on an equal-size pair. The rationalized root divides
            // two residuals close to zero in this case.
            -qb/qa
        }else if qb>0.{
            -qc/(qb+discr.sqrt())
        }else{(discr.sqrt()-qb)/qa};
        let station=along+delta*t;
        if !t.is_finite()||station< -1e-6||station>self.len+1e-6{return None}
        Some(Hit{d:t,frame:self.frame(station/self.len),curved:false,station:self.offset+station})
    }

    // For a bend or an oval with independently changing axes, restrict the
    // generator to the tangent planes bounding this span. Intersect the
    // continuous skin (including circular-arc centers), never the facets of
    // a mesh. The sphere contains the complete section at every station.
    fn numeric(self,p:V,d:V)->Option<Hit>{
        let m=self.mid-p;let along=m.dot(d);
        let sq=self.bound*self.bound-m.cross(d).dot(m.cross(d));
        if sq<0.{return None}
        let radius=sq.sqrt();
        let (mut lo,mut hi)=(along-radius,along+radius);
        for (point,n) in [(self.a.origin,self.a.axis),(self.b.origin,-self.b.axis)]{
            let dot=d.dot(n);let q=(point-p).dot(n);
            if dot.abs()<1e-11{
                if q>1e-8{return None}
            }else if dot>0.{lo=lo.max(q/dot)}else{hi=hi.min(q/dot)}
        }
        if hi<lo-1e-8{return None}
        let at=|t:f64|{
            let q=p+d*t;
            self.nearest(q).residual(q)
        };
        if at(hi)< -1e-8{return None}
        if at(lo)>0.{
            // A generator can enter and exit a span with both bounds
            // outside. Use a closest-point seed before minimizing.
            let f=self.nearest(p+d*along);
            let dir=d-f.axis*d.dot(f.axis);
            let seed=((f.origin-p).dot(dir)/dir.dot(dir).max(1e-12)).clamp(lo,hi.max(lo));
            if at(seed)<=0.{lo=seed}else{
                let (mut l,mut h)=(lo,hi);
                for _ in 0..35{
                    let x=(2.*l+h)/3.;let y=(l+2.*h)/3.;
                    if at(x)<at(y){h=y}else{l=x}
                }
                lo=(h+l)/2.;
                if at(lo)>1e-8{return None}
            }
        }
        for _ in 0..38{
            let t=(hi+lo)/2.;
            if at(t)>0.{hi=t}else{lo=t}
        }
        let t=(hi+lo)/2.;
        let station=self.distance_along(p+d*t);
        Some(Hit{d:t,frame:self.frame(station/self.len),curved:self.arc.is_some(),station:self.offset+station})
    }
    fn hit(self,p:V,d:V)->Option<Hit>{
        if self.arc.is_none()&&!self.a.formed()&&!self.b.formed()&&(self.a.r*self.b.s-self.b.r*self.a.s).abs()<1e-8{
            self.frustum(p,d)
        }else{self.numeric(p,d)}
    }
}
pub(super) struct Receiver {
    pub local:Frame,
    spans:Vec<Span>,
}
impl Receiver{
    pub fn cylinder(center:V,dia:f64)->Self{
        let local=Frame::new(center,Z,dia,dia);
        // Infinite-cylinder construction. The caller checks the actual limits
        // of the measured flange after contact.
        let a=Frame::new(center-Z*20000.,Z,dia,dia);
        let b=Frame::new(center+Z*20000.,Z,dia,dia);
        Self{local,spans:vec![Span{a,b,arc:None,offset:0.,len:40000.,mid:center,bound:20000.+dia}]}
    }
    pub fn new(m:&Member,end:V)->Self{
        let mut spans=vec![];
        let mut closest=f64::INFINITY;
        let mut local=Frame::new(m.a,(m.b-m.a).norm(),m.stations[0].h,m.stations[0].w);
        let st=&m.stations;
        let mut i=0;
        while i+1<st.len(){
            let a=&st[i];let next=&st[i+1];
            let bend=m.bends.iter().find(|b|a.d>=b.run-1e-7&&next.d<=b.run+b.arc+1e-7);
            let slope=|v:&Section|xy(v.h-a.h,v.w-a.w)/(v.d-a.d).max(1e-9);
            let flats=|v:&Section|xy(v.flat_h-a.flat_h,v.flat_w-a.flat_w)/(v.d-a.d).max(1e-9);
            let ds=slope(next);let df=flats(next);
            let mut j=i+1;
            while j+1<st.len(){
                let q=&st[j+1];
                if let Some(b)=bend{
                    if q.d>b.run+b.arc+1e-7||(q.d-a.d)/b.radius>0.14{break}
                }else if m.bends.iter().any(|b|b.run>=a.d-1e-7&&q.d>b.run+1e-7){break}
                if slope(q).distance(ds)>1e-8||flats(q).distance(df)>1e-8{break}
                j+=1;
            }
            let b=&st[j];
            i=j;
            let len=b.d-a.d;
            if len<1e-8{continue}
            let (first,last,arc)=if let Some(curve)=bend{
                let axis=(curve.start-curve.center).cross(curve.end-curve.center).norm();
                let frame=|s:&Section|{
                    let rot=(s.d-curve.run)/curve.radius;
                    let r=crate::form::rotate(curve.start-curve.center,axis,rot);
                    Frame::new(curve.center+r,axis.cross(r).norm(),s.h,s.w)
                };
                let f=frame(a);
                (f,frame(b),Some(Arc{center:curve.center,radial:(f.origin-curve.center).norm(),radius:curve.radius}))
            }else{
                let axis=(b.p-a.p).norm();
                (Frame::new(a.p,axis,a.h,a.w),Frame::new(b.p,axis,b.h,b.w),None)
            };
            let first=first.flats(a.flat_h,a.flat_w);
            let last=last.flats(b.flat_h,b.flat_w);
            let r=a.cross().bound().max(b.cross().bound());
            let mut part=Span{a:first,b:last,arc,offset:a.d,len,mid:O,bound:r+len*0.5+0.00001};
            part.mid=part.frame(0.5).origin;
            let near=part.nearest(end);
            if near.origin.distance(end)<closest{
                closest=near.origin.distance(end);
                local=near
            }
            spans.push(part)
        }
        Self{local,spans}
    }
    pub fn hit(&self,p:V,d:V)->Option<Hit>{
        let mut result=None;
        for span in &self.spans{
            if let Some(hit)=span.hit(p,d){
                if result.as_ref().is_none_or(|best:&Hit|hit.d>best.d){result=Some(hit)}
            }
        }
        result
    }
    pub fn misses_face(&self,p:V,d:V)->bool{
        let s=self.local;
        let v=s.local(p-s.origin);let u=s.local(d);
        let qa=u.dot(u);let qb=v.dot(u);let qc=v.dot(v)-1.;
        qa>1e-12&&qb*qb-qa*qc>=-1e-10
    }
}



#[cfg(test)]
mod tests{
    use super::*;
    use crate::form;
    fn check(expected:f64,actual:f64){
        assert!((expected-actual).abs()<0.00001,"expected {expected} got {actual}");
    }
    #[test]
    fn equal_diameter_grazing_rays_do_not_move_the_long_tips(){
        let mut d=Design::default();
        let t=d.tubes.get_mut("st").unwrap();
        t.h=31.8;t.h2=t.h;t.w=t.h;t.w2=t.h;t.bends.clear();
        for k in [61.2,64.,71.,72.2,74.5,75.,77.,78.,81.,87.9]{
            let axis=up(k);
            let end=axis*466.;
            let tube=form::build("st",O,axis*515.2,t,&d.g,&mut vec![]);
            let s=Receiver::new(&tube,end);
            for a in [-15.,2.5,8.,11.3,16.7,27.]{
                let u=unit(a);
                for i in 0..=720{
                    let ang=i as f64/2.;
                    let p=end+u.perp()*(cos(ang)*t.h/2.)+Z*(sin(ang)*t.h/2.);
                    let actual=s.hit(p,u).unwrap();
                    let side=forward(k);
                    let expected=(cos(ang).abs()*t.h/2.-(p-end).dot(side))/u.dot(side);
                    check(expected,actual.d);
                }
            }
        }
    }
    #[test]
    fn tapered_tubes_meet_the_actual_oval_at_the_intersection(){
        let mut d=Design::default();
        let t=d.tubes.get_mut("st").unwrap();
        t.h=40.;t.h2=24.;t.w=34.;t.bends.clear();
        t.taper_start=60.;t.taper=215.;
        for w in [20.4,24.,34.,53.]{
            t.w2=w;
            let tube=form::build("st",O,xy(400.,0.),t,&d.g,&mut vec![]);
            let s=Receiver::new(&tube,xy(100.,0.));
            for x in [5.,58.,60.,78.,150.,272.,274.,275.,330.]{
                let fraction=((x-60.)/215.0_f64).clamp(0.,1.);
                let ry=lerp(20.,12.,fraction);
                let rz=lerp(17.,w/2.,fraction);
                for i in 0..36{
                    let a=i as f64*10.;
                    let q=xy(x,ry*cos(a))+Z*(rz*sin(a));
                    let dir=(xy(0.42,cos(a))+Z*sin(a)).norm();
                    let p=q-dir*32.12;
                    let hit=s.hit(p,dir).unwrap();
                    check(32.12,hit.d);
                    check(ry,hit.frame.r);
                    check(rz,hit.frame.s);
                }
            }
        }
    }
    #[test]
    fn contacts_do_not_depend_on_the_polygonal_bend_preview(){
        let mut d=Design::default();
        let t=d.tubes.get_mut("st").unwrap();
        t.h=30.;t.h2=30.;t.w=23.;t.w2=23.;
        t.mode="points".into();
        t.bends=serde_json::from_value(serde_json::json!([{"at":50.,"rise":93.,"radius":128.}])).unwrap();
        let tube=form::build("st",O,xy(405.,0.),t,&d.g,&mut vec![]);
        let b=&tube.bends[0];
        let s=Receiver::new(&tube,b.start);
        let axis=(b.start-b.center).cross(b.end-b.center).norm();
        for j in 1..31{
            let radial=form::rotate(b.start-b.center,axis,b.turn.to_radians()*j as f64/31.);
            let n=radial.norm();let center=b.center+radial;
            for angle in [0.,23.,50.,89.,116.,171.,185.,245.,312.]{
                let expected=1./(cos(angle)/15.).hypot(sin(angle)/11.5);
                let u=n*cos(angle)+Z*sin(angle);
                let hit=s.hit(center,u).unwrap();
                check(expected,hit.d);
                assert!(hit.curved)
            }
        }
    }
}

