import type {Scene,TubeModel,V} from '../types'
import type {BagPose} from '../bagModel'
import type {Tie} from './mounts'
import type {Face} from './panelMath'
import {add,along,clamp,cos,dist,dot,mid,mul,pt,rot,sin,sub,vec,xy} from '../math'
import {forkLeg} from '../forkParts'
import {panelLocal} from '../output/bagShape'

// Coordinates use BagCanvas.point(), before screen scaling or left-side
// mirroring. Stations are signed mm along the host, not bag coordinates.
export type AttachmentProjection={
 min:number,max:number,project:(world:V)=>V,point:(station:number)=>V,
 station:(pointer:V,near?:number)=>number
}
type Span={lo:number,hi:number,a:V,b:V,sag:number}
const eps=1e-6

// The section changes in bags/place.rs do not affect the centerline.
// Generic legs use distance parallel to the steering axis from the axle.
function forkPath({doc,s}:Scene,hand:number){
 const {g}=doc.design,{front,crown}=s.p
 const half=(g.forkHub>0?g.forkHub:g.frontHub)/2+8
 const side=(amount:number)=>pt(0,0,hand*amount)
 const base=add(front,side(half))
 const axis=pt(-cos(g.headAngle),sin(g.headAngle))
 const height=(p:V)=>dot(sub(p,front),axis)
 if(g.forkType!=='suspension'){
   const upper=sub(crown,mul(axis,g.crownDepth/2))
   return {height,path:[base,add(mid(front,crown,.22),side(half+4)),
     add(mid(front,crown,.84),side(half)),add(upper,side(half*.45))]}
 }
 const axial=height(crown),leg=forkLeg(g,axial)
 const shaft=sub(base,pt(sin(g.headAngle)*leg.lug,cos(g.headAngle)*leg.lug))
 return {height,path:[base,add(shaft,mul(axis,4)),add(shaft,mul(axis,Math.max(24,axial-leg.crown)))]}
}

export function forkReach(scene:Scene){
 const {path,height}=forkPath(scene,1)
 return Math.max(...path.map(height))
}

// bar_station uses transverse position, positive to the rider's right.
// The vertical drop after the first point at full width has no station span.
function barPath({doc,s}:Scene,hand:number){
 const {g}=doc.design,{bar,barEnd,hands}=s.p
 const half=g.barWidth/2,at=(p:V,d:number)=>add(p,pt(0,0,hand*d))
 if(g.barStyle!=='flat'&&g.barStyle!=='bmx')
   return [bar,at(bar,half*.7),at(add(bar,rot(pt(13,0),g.barAngle)),half)]
 const straight=clamp(g.barStraight,20,half*.6)
 const end=at(barEnd,half),grip=at(hands,half-g.gripWidth/2)
 const corner=mid(at(bar,straight),grip,.28)
 return [bar,at(bar,straight*.67),corner,sub(mul(grip,2),end),end]
}

// Cache this once per gesture. Subtract the initial pointer-to-hub offset
// before calling station() so grabbing the strap or buckle causes no jump.
export function attachmentProjection(scene:Scene,tie:Tie,face:Face,pose?:BagPose):AttachmentProjection|undefined{
 const {doc,s}=scene,{g,forkBuild}=doc.design,{tube,kind}=tie.spec
 const fork=tube==='fork',bar=tube==='bar'
 if(kind==='bolts'||kind==='cage'||bar&&face!=='front'||!fork&&!bar&&face!=='side')return
 if(fork&&tie.side==='center')return
 if(face==='fork'){
   pose??=s.bags.find(b=>b.ties?.includes(tie))?.poses?.find(p=>p.side===tie.side)
   if(!pose||pose.side!==tie.side)return
 }
 const project=(p:V)=>face==='front'?pt(-p.z,p.y-s.p.bar.y):face==='fork'?xy(panelLocal(pose!,p)):xy(p)
 const spans:Span[]=[]
 let member:TubeModel|undefined
 const line=(lo:number,hi:number,a:V,b:V,sag=0)=>{
   if(hi>lo)spans.push({lo,hi,a:project(a),b:project(b),sag})
 }
 // As in the solver, use the first increasing branch at a given station.
 const path=(points:V[],measure:(v:V)=>number,sign=1)=>{
   let end=0
   for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],start=measure(a),high=measure(b)
     if(high<=start+eps||high<=end)continue
     const low=Math.max(start,end),first=mid(a,b,(low-start)/(high-start))
     if(sign<0)line(-high,-low,b,first)
     else line(low,high,first,b)
     end=high
   }
 }
 if(bar){
   for(const hand of [1,-1])path(barPath(scene,hand),p=>Math.abs(p.z),hand)
 }else if(tube==='post'){
   const {post,stTop}=s.p
   line(0,dist(post,stTop),post,stTop)
 }else if(tube==='saddle'){
   const {clamp:origin}=s.p,half=g.saddleLength/2
   line(0,half,origin,add(origin,vec(g.saddleTilt+g.saddleRailAngle,-half)))
 }else if(fork&&!forkBuild){
   const leg=forkPath(scene,tie.side==='left'?-1:1)
   path(leg.path,leg.height)
 }else{
   if(tube==='tt'&&!g.topPresent||tube==='dt'&&!g.downPresent)return
   member=s.tubes[fork?(tie.side==='left'?'fbL':'fb'):tube]
   if(!member?.form_ok||member.stations.length<2)return
   const {stations,bends}=member
   for(let i=1;i<stations.length;i++){
     const a=stations[i-1],b=stations[i],d=(a.d+b.d)/2
     const bend=bends.find(t=>d>=t.run&&d<=t.run+t.arc)
     // Orthogonal projection can only decrease the chord's deviation
     // from the true 3D arc. Use that bound to skip distant intervals.
     const sag=bend?bend.radius*(1-Math.cos((b.d-a.d)/(2*bend.radius))):0
     line(a.d,b.d,a.p,b.p,sag)
   }
 }
 if(!spans.some(t=>dist(t.a,t.b)>eps))return
 const min=Math.min(...spans.map(t=>t.lo)),max=Math.max(...spans.map(t=>t.hi))
 const point=(d:number)=>{
   d=clamp(d,min,max)
   if(member)return project(along(member,d))
   const t=spans.find(t=>d>=t.lo-eps&&d<=t.hi+eps)!
   return mid(t.a,t.b,clamp((d-t.lo)/(t.hi-t.lo),0,1))
 }
 const station=(pointer:V,near=tie.station)=>{
   const p=xy(pointer),prior=clamp(near,min,max)
   const gap=(d:number)=>dist(p,point(d))
   let best=prior,error=gap(prior)
   // Intersecting projected branches and views straight down a host
   // can have multiple equally good answers. Stay near the prior station.
   const consider=(d:number,e=gap(d))=>{
     if(e<error-1e-9||Math.abs(e-error)<=1e-9&&Math.abs(d-prior)<Math.abs(best-prior)){
       best=d;error=e
     }
   }
   for(const {a,b,lo,hi,sag} of spans){
     const v=sub(b,a),l2=dot(v,v)
     const k=l2>1e-16?clamp(dot(sub(p,a),v)/l2,0,1):clamp((prior-lo)/(hi-lo),0,1)
     const distance=dist(p,mid(a,b,k))
     if(distance>error+sag+1e-9)continue
     const d=lo+(hi-lo)*k
     if(!sag){
       consider(d,member?distance:gap(d))
       continue
     }
     // Formed stations divide each bend into at most 1.5° pieces.
     // Refine on the projected arc, including both exact tangencies.
     consider(lo);consider(hi);consider(d)
     let left=lo,right=hi
     for(let i=0;i<44;i++){
       const a=(2*left+right)/3,b=(left+2*right)/3
       if(gap(a)<gap(b))right=b
       else left=a
     }
     consider((left+right)/2)
   }
   return clamp(best,min,max)
 }
 return {min,max,project,point,station}
}
