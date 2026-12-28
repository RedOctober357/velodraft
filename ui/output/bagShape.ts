// The dimensional files share one trimmed perimeter. In particular, rounded
// corner controls are construction points, not corners of the finished panel.
import type {BagPlan,BagPose,BagSegment,BagSide,SideStation} from '../bagModel'
import {bagName,drawnBag} from '../bagModel'
import type {V,Unit} from '../types'
import {add,sub,mul,pt,mid,dist,off,dot,xy,compact,fmtU} from '../math'

export type BagShape={
 name:string,width:number,area:number,perimeter:number,
 sideProfile?:SideStation[],volume?:number,surface?:number,
 path:BagSegment[],poses:BagPose[],color:string,
 bounds:{left:number,right:number,top:number,bottom:number,w:number,h:number}
}
const tau=Math.PI*2
const near=(a:V,b:V)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-6
const finite=(p?:V)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
const cross2=(a:V,b:V)=>a.x*b.y-a.y*b.x
const point=(p:V)=>pt(p.x,p.y)
export const panelWorld=(pose:BagPose,p:V,depth=0)=>add(pose.origin,add(mul(pose.u,p.x),add(mul(pose.v,p.y),mul(pose.n,depth))))
export function panelLocal(pose:BagPose,p:V){
 const d=sub(p,pose.origin)
 return pt(dot(d,pose.u),dot(d,pose.v),dot(d,pose.n))
}
// X forward, Y left, Z up, in mm, matching frame STEP exports.
export const bagCad=(v:V)=>pt(v.x,-v.z,v.y)
export const sideLabel=(side:BagPose['side'])=>side==='left'?'Left':side==='right'?'Right':'Center'
export const placementName=(a:BagPose[])=>a.length===2?'Left + right':sideLabel(a[0].side)
export const bagAxes=(q:BagPlan['spec'],unit:Unit='mm',digits=2)=>q.kind==='handlebar'?'Front view · X to your right, Y up from the bar center. Depth runs forward. Bar gap '+fmtU(q.gap,unit,digits)+' '+unit+'.':
 q.kind==='fork'?'Axle plane · X along panel, Y up the fork. Face '+compact(Math.abs(q.angle||0))+'° '+((q.angle||0)<0?'rearward':'forward')+' from outboard. Blade gap '+fmtU(q.gap,unit,digits)+' '+unit+'.':
 'Drive side · X forward, Y up from the BB center. Width runs across the bike.'

export function alongEdge(s:BagSegment,t:number){
 if(s.kind==='line')return mid(s.a,s.b,t)
 if(s.kind==='arc'){
   const c=s.center!,u=Math.atan2(s.a.y-c.y,s.a.x-c.x)+t*s.sweep!
   return off(c,Math.cos(u)*s.radius!,Math.sin(u)*s.radius!)
 }
 const a=mid(s.a,s.c1!,t),b=mid(s.c1!,s.c2!,t),c=mid(s.c2!,s.b,t)
 return mid(mid(a,b,t),mid(b,c,t),t)
}
// Exact signed boundary integral. The cubic integrand is degree <= 5, so
// three-point Gauss quadrature is sufficient even with an inward curve.
function doubleArea(s:BagSegment){
 if(s.kind==='line')return cross2(s.a,s.b)
 if(s.kind==='arc')return cross2(s.center!,sub(s.b,s.a))+s.radius!**2*s.sweep!
 const a=sub(s.c1!,s.a),b=sub(s.c2!,s.c1!),c=sub(s.b,s.c2!)
 const term=(t:number)=>cross2(alongEdge(s,t),mul(mid(mid(a,b,t),mid(b,c,t),t),3))
 const r=.5*Math.sqrt(.6)
 return (5*term(.5-r)+8*term(.5)+5*term(.5+r))/18
}
export function edgeLimits(s:BagSegment){
   const limits=[0,1]
   if(s.kind==='arc'){
     const start=Math.atan2(s.a.y-s.center!.y,s.a.x-s.center!.x)
     for(let k=0;k<4;k++){
       const angle=k*tau/4
       const t=((angle-start)*Math.sign(s.sweep!)+tau)%tau/Math.abs(s.sweep!)
       if(t>0&&t<1)limits.push(t)
     }
   }
   if(s.kind==='curve')for(const k of ['x','y'] as const){
     const a=s.a[k],b=s.c1![k],c=s.c2![k],d=s.b[k]
     const A=d-3*c+3*b-a,B=2*(c-2*b+a),D=b-a,h=B*B-4*A*D
     const roots=Math.abs(A)<1e-10?(Math.abs(B)>1e-10?[-D/B]:[]):h<0?[]:[(-B-Math.sqrt(h))/(2*A),(-B+Math.sqrt(h))/(2*A)]
     for(const t of roots)if(t>0&&t<1)limits.push(t)
   }
   return limits
}
function box(path:BagSegment[]){
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
 for(const s of path)for(const t of edgeLimits(s)){
   const p=alongEdge(s,t)
   left=Math.min(left,p.x);right=Math.max(right,p.x);bottom=Math.min(bottom,p.y);top=Math.max(top,p.y)
 }
 return {left,bottom,top,right,w:right-left,h:top-bottom}
}
function perimeter(plan:BagPlan):BagSegment[]{
 const q=plan.spec,profile=plan.profile?.length?plan.profile:plan.outline
 if(!profile||profile.length<3||!profile.every(finite))throw Error('Finish a closed bag outline before exporting.')
 if(q.kind==='bar'){
   // The handlebar roll is a cylinder, even when the screen uses a polygon.
   const c=mul(profile.reduce((a,b)=>add(a,point(b)),pt(0,0)),1/profile.length)
   const r=q.depth/2,at=(k:number)=>off(c,Math.cos(k*tau/4)*r,Math.sin(k*tau/4)*r)
   return Array.from({length:4},(_,i)=>({kind:'arc',a:at(i),mid:at(i+.5),b:at(i+1),center:c,radius:r,sweep:tau/4,length:r*tau/4,i}))
 }
 if(plan.path?.length){
   return plan.path.map(s=>{
     if(!finite(s.a)||!finite(s.b)||!Number.isFinite(s.length)||s.length<=0)throw Error('Check the bag edges for missing or zero lengths.')
     const edge:BagSegment={kind:s.kind,a:point(s.a),b:point(s.b),length:s.length,i:s.i}
     if(s.kind==='arc'){
       if(!finite(s.center)||!finite(s.mid)||!s.radius||s.radius<=0||!s.sweep||!Number.isFinite(s.sweep))throw Error('Resolve the rounded corners first.')
       Object.assign(edge,{center:point(s.center!),mid:point(s.mid!),radius:s.radius,sweep:s.sweep})
       if(!near(alongEdge(edge,1),edge.b)||!near(alongEdge(edge,.5),edge.mid!))throw Error('The corner radius does not match its trimmed ends.')
     }else if(s.kind==='curve'){
       if(!finite(s.c1)||!finite(s.c2))throw Error('Resolve both curve handles first.')
       edge.c1=point(s.c1!);edge.c2=point(s.c2!)
     }else if(s.kind!=='line')throw Error('This edge type cannot be exported.')
     return edge
   })
 }
 if(drawnBag(q))throw Error('The edited outline is still being calculated.')
 const points=profile.map(xy)
 if(near(points[0],points.at(-1)!))points.pop()
 return points.map((a,i)=>{const b=points[(i+1)%points.length];return {kind:'line' as const,a,b,i,length:dist(a,b)}}).filter(s=>s.length>1e-7)
}
// Orthographic projection for the bag maker. Its horizontal axis starts
// at the rear datum and points forward. Keep the actual bar-center Y datum.
export function sideOutline(b:BagShape):BagShape {
 const rows=b.sideProfile
 if(!rows)throw Error('Choose a side profile before exporting its projection.')
 const at=(level:number,depth:number)=>pt(b.width*depth,b.bounds.bottom+b.bounds.h*level)
 const points=[...rows.map(s=>at(s.level,s.front)),...rows.slice().reverse().map(s=>at(s.level,s.back))]
 const path:BagSegment[]=points.map((a,i)=>{
   const next=points[(i+1)%points.length]
   return {kind:'line',i,a,b:next,length:dist(a,next)}
 })
 const area=Math.abs(path.reduce((v,s)=>v+doubleArea(s),0))/2
 return {name:'Side profile',width:b.width,area,path,bounds:box(path),poses:[],color:b.color,perimeter:path.reduce((n,e)=>n+e.length,0)}
}
export function bagShape(plan:BagPlan,side?:BagSide):BagShape{
 const spec=plan?.spec
 if(!spec?.enabled)throw Error('Enable this bag to export it.')
 const {width,kind}=spec
 const path=perimeter(plan)
 if(path.length<2||path.some((s,i)=>!near(s.b,path[(i+1)%path.length].a)))throw Error('The panel has an open edge. Close the outline before exporting.')
 const area=Math.abs(path.reduce((a,b)=>a+doubleArea(b),0))/2
 const length=path.reduce((a,b)=>a+b.length,0)
 if(!(area>1e-6&&width>0&&Number.isFinite(width*area+length)))throw Error('Check the panel area and the bag width.')
 const identity:BagPose={origin:pt(0,0),u:pt(1,0),v:pt(0,1),n:pt(0,0,1),side:'center'}
 const all=plan.poses?.length?plan.poses:drawnBag(spec)?[]:[identity]
 const poses=all.filter(p=>kind!=='fork'||!side||side==='both'||p.side===side)
 const both=kind==='fork'&&(side??spec.side)==='both'
 if(poses.length!==(both?2:1)||both&&poses[0].side===poses[1].side||kind==='fork'&&poses.some(p=>p.side==='center'))
   throw Error('Check the selected bag side and placement.')
 for(const p of poses){
   const axes=[p.u,p.v,p.n]
   if(![p.origin,...axes].every(v=>finite(v)&&Number.isFinite(v.z))||axes.some((u,i)=>axes.some((v,j)=>Math.abs(dot(u,v)-(i===j?1:0))>1e-5)))
     throw Error('The bag placement is unresolved.')
 }
 const color=spec.finish?.face?.color
 const body:BagShape={name:bagName[kind],width,area,perimeter:length,path,poses,bounds:box(path),color:color&&/^#[0-9a-f]{6}$/i.test(color)?color:'#426D71'}
 if(spec.sideProfile){
   const volume=plan.liters*1e6,surface=(plan.panelArea??0)+(plan.gussetArea??0)
   const rows=spec.sideProfile
   if(kind!=='handlebar'||rows.length<2||rows.length>12||rows[0].level!==0||rows.at(-1)?.level!==1||
      rows.some(({level,back,front},i)=>!Number.isFinite(level+back+front)||back<0||front>1||front-back<.05-1e-9||i>0&&level-rows[i-1].level<.01-1e-9)||
      !Number.isFinite(volume+surface)||volume<=0||surface<=0)
     throw Error('Check the side profile and recalculate the bag before exporting.')
   body.sideProfile=rows.map(({level,front,back})=>({level,front,back}))
   body.volume=volume
   body.surface=surface
 }
 return body
}
