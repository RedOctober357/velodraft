// The rigid tube uses the native path once, then moves with its two
// pivots. Keep the stripe frame through every arc. For a ready end, trim
// each outside and inside generator against the same transverse barrel.
import type {V} from '../types'
import type {Arm,EndCut,Run} from '../linkage/members'
import {add,sub,mul,len,unit,dot,cos,sin,angle,rot,clamp,xy} from '../math'
import {Shell,cross,color} from './model'

type Section={point:V,tangent:V,single:V,double:V,cut?:EndCut}
const rotate=(v:V,n:V,a:number)=>add(add(mul(v,cos(a)),mul(cross(n,v),sin(a))),mul(n,dot(n,v)*(1-cos(a))))
export function stockSection(m:Arm,i:number):Section{
 const {point,run}=m.path[i],start=m.cuts[0],end=m.cuts[1]
 if(i===0)return {point,tangent:start.direction,single:start.single,double:start.double,cut:m.wrapReady?start:undefined}
 if(i===m.path.length-1)return {point,tangent:mul(end.direction,-1),single:end.single,double:end.double,cut:m.wrapReady?end:undefined}
 let tangent=start.direction,single=start.single
 for(const {geometry:g} of m.bends){
    if(run<=g.run)break
    const axis=unit(cross(sub(g.start,g.center),sub(g.end,g.center)))
    const t=clamp((run-g.run)/g.arc,0,1)
    tangent=rotate(tangent,axis,g.turn*t)
    single=rotate(single,axis,g.turn*t)
    if(t<1)break
 }
 return {point,tangent,single,double:cross(tangent,single)}
}
export function armRing(q:Section,r:number,count:number){
 const axis=q.cut?.direction,barrel=q.cut?.contact
 return Array.from({length:count},(_,i)=>{
    const a=360*i/count
    const radial=add(mul(q.single,r*cos(a)),mul(q.double,r*sin(a)))
    let p=add(q.point,radial)
    if(axis&&barrel){
       const lateral=xy(axis),out=xy(radial)
       const aa=dot(lateral,lateral),ab=dot(out,lateral)
       const cc=dot(out,out)-.25*barrel.diameter**2
       // Far root, measured from the axis into the retained stock.
       const distance=(Math.sqrt(Math.max(0,ab*ab-aa*cc))-ab)/aa
       p=add(p,mul(axis,distance))
    }
    return p
 })
}

export function rigidMove(m:Arm,run:Run){
 const [a,b]=m.cuts
 const axis=sub(b.pivot,a.pivot)
 const now=sub(run.end,run.start)
 if(Math.abs(len(axis)-len(now))>.00002||Math.abs(axis.z-now.z)>.00002)return
 const rotation=angle(now)-angle(axis)
 return (p:V)=>add(run.start,rot(sub(p,a.pivot),rotation))
}

export function armSkin(shell:Shell,m:Arm,tone:string,run?:Run,marked=false){
 if(m.developed==null)return false
 const move=run?rigidMove(m,run):(v:V)=>v
 if(!move)return false
 const count=marked?128:36
 const ring=(i:number)=>{
   const station=stockSection(m,i)
   return {outer:armRing(station,m.od/2,count).map(move),
        inner:armRing(station,m.od/2-m.wall,count).map(move)}
 }
 let last=ring(0)
 shell.join(last.inner,last.outer,color.edge)
 const surface=(i:number)=>{
    const a=(i+.5)*360/count
    if(a<5||a>355)return color.blue
    if(Math.abs(Math.abs(a-90)-8)<3.3)return color.orange
    return tone
 }
 for(let i=1;i<m.path.length;i++){
    const next=ring(i)
    shell.join(last.outer,next.outer,marked?surface:tone)
    shell.join(next.inner,last.inner,color.inside)
    last=next
 }
 shell.join(last.outer,last.inner,color.edge)
 return true
}
