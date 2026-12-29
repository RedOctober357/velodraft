import {add,mul,unit} from '../math'
import type {V} from '../types'
import type {Chunk} from './render'
export type Cut={axis:0|1|2,station:number,reverse:boolean}
export type Anchor={part:string,face:number[],b:number,c:number}
export type Hit=Anchor&{at:V}
export const axes=['X','Y','Z'] as const
export const coord=(p:V,k:number)=>k===0?p.x:k===1?p.y:p.z
export const inside=(p:V,plane?:Cut)=>!plane||(coord(p,plane.axis)-plane.station)*(plane.reverse?-1:1)<=1e-6
export function limits(parts:Chunk[],axis:number){
 let lo=Infinity,hi=-Infinity
 for(const {data} of parts)for(let i=axis;i<data.length;i+=6){
  lo=Math.min(lo,data[i]);hi=Math.max(hi,data[i])
 }
 if(!Number.isFinite(lo+hi))return [-1,1]
 return hi-lo>.001?[lo,hi]:[lo-1,hi+1]
}
// Two-sided, orthographic ray cast. Positive camera depth is closer to
// the viewer. The view does not apply the exploded-view offsets on chunks.
export function hitSurface(parts:Chunk[],origin:V,toward:V,cut?:Cut):Hit|undefined{
 let top=-Infinity,hit:Hit|undefined
 const d=unit(toward)
 for(const {component,data:a} of parts){
   for(let i=0;i<a.length;i+=18){
     const ax=a[i],ay=a[i+1],az=a[i+2]
     const ux=a[i+6]-ax,uy=a[i+7]-ay,uz=a[i+8]-az
     const vx=a[i+12]-ax,vy=a[i+13]-ay,vz=a[i+14]-az
     const px=d.y*vz-d.z*vy,py=d.z*vx-d.x*vz,pz=d.x*vy-d.y*vx
     const det=ux*px+uy*py+uz*pz
     if(Math.abs(det)<1e-10)continue
     const ox=origin.x-ax,oy=origin.y-ay,oz=origin.z-az
     const b=(ox*px+oy*py+oz*pz)/det
     if(b< -1e-7||b>1.0000001)continue
     const qx=oy*uz-oz*uy,qy=oz*ux-ox*uz,qz=ox*uy-oy*ux
     const c=(d.x*qx+d.y*qy+d.z*qz)/det
     if(c< -1e-7||b+c>1.0000001)continue
     const depth=(vx*qx+vy*qy+vz*qz)/det
     if(depth<=top)continue
     const at=add(origin,mul(d,depth))
     if(!inside(at,cut))continue
     top=depth
     hit={part:component||'Model',at,b,c,face:[ax,ay,az,a[i+6],a[i+7],a[i+8],a[i+12],a[i+13],a[i+14]]}
   }
 }
 return hit
}
