// Optional check against an embedded reference. The machining authority
// remains the measured part dimensions. A faceted shell may deviate from
// the source, and samples cannot prove clearance between samples.
import type {HoodReport,StayFit,V} from './types'
import type {Placement} from './partModels'
import {pt,add,mul,unit,vec,cos,sin} from './math'
import {referenceChunk} from './scene/reference'
import {cross,Z,X} from './scene/model'
import {surfacePoint} from './hoodView'

type Sample={id:number,p:V,n:V,hit?:boolean}
type Box={x0:number,x1:number,y0:number,y1:number,z0:number,z1:number}
type Branch=Box&{children?:Branch[],points?:Sample[]}
export type Comparison={missing:Set<number>,count:number,checked:boolean,tol:number}
const tol=.15
const normalLimit=.85
function tree(points:Sample[]):Branch{
 const x=points.map(s=>s.p.x),y=points.map(s=>s.p.y),z=points.map(s=>s.p.z)
 const box:Box={x0:Math.min(...x)-tol,x1:Math.max(...x)+tol,
   y0:Math.min(...y)-tol,y1:Math.max(...y)+tol,z0:Math.min(...z)-tol,z1:Math.max(...z)+tol}
 if(points.length<=7)return {...box,points}
 const a=box.x1-box.x0,b=box.y1-box.y0,c=box.z1-box.z0
 const axis=a>=b&&a>=c?'x':b>=c?'y':'z'
 points.sort((p,q)=>p.p[axis]-q.p[axis])
 const i=points.length>>1
 return {...box,children:[tree(points.slice(0,i)),tree(points.slice(i))]}
}
function compare(points:Sample[],model:Placement):Comparison|undefined{
 if(!points.length)return
 const root=tree(points),{data:f}=referenceChunk(model)
 // The tree bounds short lines along each true surface normal. Visit
 // only triangles that can meet them. Reject tangential slot walls.
 let budget=3600000
 let ax=0,ay=0,az=0,bx=0,by=0,bz=0,cx=0,cy=0,cz=0,nx=0,ny=0,nz=0
 let x0=0,x1=0,y0=0,y1=0,z0=0,z1=0
 const visit=(b:Branch)=>{
   if(budget<1||x1<b.x0||x0>b.x1||y1<b.y0||y0>b.y1||z1<b.z0||z0>b.z1)return
   if(b.children){visit(b.children[0]);visit(b.children[1]);return}
   for(const item of b.points!){
      if(item.hit)continue
      if(--budget<1)return
      const {p,n}=item
      const incidence=nx*n.x+ny*n.y+nz*n.z
      if(Math.abs(incidence)<normalLimit)continue
      const t=((ax-p.x)*nx+(ay-p.y)*ny+(az-p.z)*nz)/incidence
      if(Math.abs(t)>tol)continue
      const x=p.x+n.x*t,y=p.y+n.y*t,z=p.z+n.z*t
      if(x<x0-.00001||x>x1+.00001||y<y0-.00001||y>y1+.00001||z<z0-.00001||z>z1+.00001)continue
      // All three oriented edge distances must be nonnegative. Normal
      // follows the registered triangle winding, including mirrored hands.
      const edge=(u:number,v:number,w:number,j:number,k:number,l:number)=>{
          const dx=j-u,dy=k-v,dz=l-w
          return (dy*(z-w)-dz*(y-v))*nx+(dz*(x-u)-dx*(z-w))*ny+(dx*(y-v)-dy*(x-u))*nz>=-1e-5*Math.max(1,Math.abs(dx)+Math.abs(dy)+Math.abs(dz))
      }
      item.hit=edge(ax,ay,az,bx,by,bz)&&edge(bx,by,bz,cx,cy,cz)&&edge(cx,cy,cz,ax,ay,az)
   }
 }
 for(let i=0;i+17<f.length&&budget>0;i+=18){
   ax=f[i];bx=f[i+6];cx=f[i+12];ay=f[i+1];by=f[i+7];cy=f[i+13];az=f[i+2];bz=f[i+8];cz=f[i+14]
   nx=f[i+3];ny=f[i+4];nz=f[i+5]
   x0=Math.min(ax,bx,cx);x1=Math.max(ax,bx,cx);y0=Math.min(ay,by,cy);y1=Math.max(ay,by,cy)
   z0=Math.min(az,bz,cz);z1=Math.max(az,bz,cz)
   visit(root)
 }
 return {missing:new Set(points.filter(p=>!p.hit).map(p=>p.id)),count:points.length,checked:budget>0,tol}
}
export function hoodSamples(h:HoodReport,model?:Placement){
 if(!model?.model.visible)return
 return compare(h.contacts.map(([id,z,a])=>({id,p:surfacePoint(h,a,z),n:vec(h.axis+a)})),model)
}
export function jointSamples(f:StayFit,model?:Placement){
 if(!model?.model.visible||f.spec.diameter<=0||f.spec.depth<=0)return
 const {axis,spec}=f
 const u=unit(cross(axis,Math.abs(axis.z)>.88?X:Z)),v=cross(axis,u)
 const points:Sample[]=[]
 for(const k of [.05,.25,.50,.75,.95]){
    const base=add(f.face,mul(axis,(spec.kind==='socket'?-1:1)*spec.depth*k))
    for(let i=0;i<96;i++){
       const a=i*360/96
       const n=add(mul(u,cos(a)),mul(v,sin(a)))
       points.push({id:points.length,p:add(base,mul(n,spec.diameter*.5)),n})
    }
 }
 return compare(points,model)
}
export const unmatched=(r:Comparison)=>!r.checked||r.missing.size>0
export function checkLabel(r:Comparison){
 if(!r.checked)return 'Reference too complex to compare. Inspect the part.'
 return r.missing.size?`${r.missing.size} of ${r.count} samples miss the model within ${r.tol} mm. Check for holes, coarse facets or placement errors.`:
    `Reference matches ${r.count} samples within ${r.tol} mm. Check between samples.`
}
