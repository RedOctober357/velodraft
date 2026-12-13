//! Frame coordinates are in millimetres. X points forwards, Y up, Z toward the drive side.
use serde::{Deserialize, Serialize};
use std::ops::{Add, Sub, Div, Mul, Neg};
#[derive(Copy, Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct V { pub x:f64, pub y:f64, #[serde(default)] pub z:f64 }
pub const O:V = V{x:0.,y:0.,z:0.};
pub const Z:V = V{x:0.,y:0.,z:1.};
pub fn xy(x:f64,y:f64)->V { V{x,y,z:0.} }
pub fn dir(a:f64)->V{xy(a.cos(),a.sin())}
pub fn sin(a:f64)->f64 { a.to_radians().sin() }
pub fn cos(a:f64)->f64 { a.to_radians().cos() }
pub fn unit(a:f64)->V{dir(a.to_radians())}
pub fn up(a:f64)->V{xy(-cos(a),sin(a))}
pub fn forward(a:f64)->V{xy(sin(a),cos(a))}
pub fn leg(len:f64,axis:f64)->f64{(len*len-axis*axis).max(0.).sqrt()}
impl Add for V{type Output=Self;fn add(self,v:Self)->Self{Self{x:self.x+v.x,y:self.y+v.y,z:self.z+v.z}}}
impl Sub for V{type Output=Self;fn sub(self,v:Self)->Self{self+(-v)}}
impl Neg for V{type Output=Self;fn neg(self)->Self{self*(-1.)}}
impl Mul<f64> for V{type Output=Self;fn mul(self,k:f64)->Self{Self{x:self.x*k,y:self.y*k,z:self.z*k}}}
impl Div<f64> for V{type Output=Self;fn div(self,k:f64)->Self{self*(1./k)}}
impl V {
    pub fn dot(self,v:Self)->f64{self.x*v.x+self.y*v.y+self.z*v.z}
    pub fn cross(self,v:Self)->Self{Self{x:self.y*v.z-self.z*v.y,y:self.z*v.x-self.x*v.z,z:self.x*v.y-self.y*v.x}}
    pub fn len(self)->f64{self.dot(self).sqrt()}
    pub fn norm(self)->Self{self/self.len().max(1e-12)}
    pub fn side(self)->Self{xy(self.x,self.y)}
    pub fn perp(self)->Self{xy(-self.y,self.x)}
    pub fn angle(self)->f64{self.y.atan2(self.x).to_degrees()}
    pub fn angle_to(self,other:Self)->f64{self.cross(other).len().atan2(self.dot(other)).to_degrees()}
    pub fn lerp(self,b:Self,t:f64)->Self{self+(b-self)*t}
    pub fn distance(self,b:Self)->f64{(self-b).len()}
    pub fn closest(self,a:Self,b:Self)->Self{let v=b-a;a+v*((self-a).dot(v)/v.dot(v).max(1e-12)).clamp(0.,1.)}
    pub fn finite(self)->bool{self.x.is_finite()&&self.y.is_finite()&&self.z.is_finite()}
}
pub fn intersection(p:V,d:V,q:V,e:V)->Option<V>{
    let den=d.cross(e).z;
    (den.abs()>1e-8).then(||p+d*((q-p).cross(e).z/den))
}
pub fn lerp(a:f64,b:f64,t:f64)->f64{a+(b-a)*t}
pub fn elbow(a:V,b:V,r1:f64,r2:f64,side:f64)->(V,bool){
    let d=a.distance(b).max(1e-8);
    let l=(r1*r1-r2*r2+d*d)/(2.*d);
    let u=(b-a)/d;
    let reach=(r1-r2).abs()<=d&&d<=r1+r2;
    (a+u*l.clamp(-r1,r1)+u.perp()*(side*leg(r1,l)),reach)
}
