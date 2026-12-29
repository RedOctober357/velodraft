import {activeIds,CableKey,FittingPlan,G,Pin,Scene,shopName,V} from '../types'
import {add,along,angle,clamp,dist,dot,len,mid,mul,off,perp,pt,rot,sub,unit,xy} from '../math'
import {tubeRuns} from '../linkage/members'
import {xyz} from '../linkage/model'

export const pin=(target:string,at=0,offset=0,port=false):Pin=>({target,at,offset,x:0,y:0,port,order:0})
export const free=(p:V):Pin=>({...pin('free'),x:p.x,y:p.y})
type Station={d:number,p:V}
export type Rail={id:string,lowerTravel?:V,name:string,length:number,physical:boolean,stations:Station[],position:(at:number)=>V,radius:(at:number)=>number}
export type Rails=Record<string,Rail>
export const axis=(r:Rail,f:number)=>unit(sub(r.position(Math.min(1,f+.0001)),r.position(Math.max(0,f-.0001))))
export const locate=(r:Rail,f:number,offset=0)=>add(r.position(f),mul(perp(axis(r,f)),offset))
export function resolvePin(rails:Rails,p:Pin){
 if(p.target==='free')return pt(p.x,p.y)
 const r=rails[p.target]
 if(!r)return null
 const point=locate(r,p.at,p.offset)
 return p.lower&&r.lowerTravel?add(point,r.lowerTravel):point
}

// Neutral handlebar coordinates shared by the control models and their
// cable connections. Steering rotates each point about the same axis.
export function gripMount({s:{p},doc:{design:{g}}}:Scene,sign:number){
 const end=off(p.barEnd,0,0,sign*g.barWidth/2)
 const grip=off(p.hands,0,0,sign*(g.barWidth-g.gripWidth)/2)
 const drop=sub(end,grip),joint=sub(grip,drop),u=unit(drop)
 return {end,grip,joint,at:(x:number,y:number,w:number)=>off(add(joint,mul(u,w)),x,y)}
}
export function hoodMount({s:{p},doc:{design:{g}}}:Scene,sign:number){
 return off(add(p.bar,rot(pt(g.barReach,-g.barDrop*.22),g.barAngle)),0,0,sign*g.barWidth/2)
}

// Front and rear hardware share the exact centers used by the cable paths.
export function rearTurn({s,doc}:Scene){
 const a=doc.design.linkage,f=s.pose||s.motion?.unloaded,base=s.motion?.unloaded
 if(!a||!base||!f)return 0
 const k=a.brake==='arm'?'M':['direct','driven','high'].includes(a.layout)?'A':'C'
 if(!f.points[k]||!base.points[k])return 0
 return angle(sub(xyz(f.points[k]),xyz(f.points.R)))-angle(sub(xyz(base.points[k]),xyz(base.points.R)))
}
// Depth of the cable connection on the non-drive caliper.
export function brakeDepth(g:G,front:boolean){
 if(g.brakes==='rim')return -Math.max(front?g.frontRimWidth:g.rearRimWidth,front?g.frontTire:g.rearTire)/2-8
 return -(front?g.frontHub:g.hubWidth)/2+g.rotorOffset-8
}
export function caliper(scene:Scene,front:V,isFront:boolean){
 const {s,doc}=scene,{g}=doc.design,{p}=s
 if(g.brakes==='rim'){
   const hub=isFront?front:p.rear,f=s.pose||s.motion?.unloaded
   const toward=isFront?p.crown:f?xyz(f.points.C||f.points.F):p.ttA
   const dir=unit(sub(xy(toward),xy(hub)))
   const r=(isFront?g.frontBsd:g.rearBsd)/2-6
   return {p:add(xy(hub),mul(dir,r)),angle:angle(dir)}
 }
 if(isFront){
   const suspension=g.forkType==='suspension'
   const q=pt(-g.frontRotor*.34,-g.frontRotor*(suspension?.32:.30))
   return {p:add(xy(front),rot(q,-g.headAngle)),angle:-g.headAngle+(suspension?-35:40)}
 }
 // The rear caliper is a symbolic placement on the rotor, turning with
 // the carrier (or floating brake arm) instead of with the wheel.
 const a=27+rearTurn(scene)
 return {p:add(xy(p.rear),rot(pt(g.rearRotor*.47,0),a)),angle:a-90}
}
export function fittingCenter({spec:f,mark:m}:FittingPlan){
 return m?xy(f.kind==='guide'?add(m.skin,mul(m.ray,f.width/2)):m.skin):null
}

export function railRadius(t:import('../types').TubeModel,d:number,dimension:'h'|'w'='h'){
 const j=t.stations.findIndex(x=>x.d>=d),i=j<0?t.stations.length-1:Math.max(1,j)
 const a=t.stations[i-1],b=t.stations[i]
 return (a[dimension]+(b[dimension]-a[dimension])*clamp((d-a.d)/Math.max(.0001,b.d-a.d),0,1))/2
}
export function targets(scene:Scene,front:V):Rails{
 const {s,doc}=scene,out:Rails={}
 for(const id of activeIds(doc.design,s)){
   if(id.startsWith('f')||['bb','cbr','sbr'].includes(id))continue
   const t=s.tubes[id]
   if(t.length<=.01||t.stations.length<2)continue
   const radius=(u:number)=>railRadius(t,u*t.length)
   out[id]={id,name:shopName(id),length:t.length,physical:id!=='ht',stations:t.stations,position:u=>xy(along(t,t.length*u)),radius}
 }
 const line=(id:string,name:string,a:V,b:V,r:number)=>{
   const l=dist(xy(a),xy(b))
   if(l<.01)return
   out[id]={id,name,length:l,physical:false,stations:[{d:0,p:a},{d:l,p:b}],position:u=>mid(xy(a),xy(b),u),radius:()=>r}
 }
 const blade=s.tubes.fbL
 if(doc.design.forkBuild&&blade){
   out.fork={id:'fork',name:'Fork · left blade',physical:false,length:blade.length,
    stations:[...blade.stations].reverse().map(q=>({p:xy(q.p),d:blade.length-q.d})),
    position:u=>xy(along(blade,(1-u)*blade.length)),radius:u=>railRadius(blade,(1-u)*blade.length)}
 }else if(doc.design.g.forkType==='suspension'){
   // Keep the station fixed on the reference fork. Compression translates
   // lower guides with the axle and leaves upper guides on the crown.
   line('fork','Fork',s.p.crown,s.p.front,19)
   if(out.fork)out.fork.lowerTravel=xy(sub(front,s.p.front))
 }else line('fork','Fork',s.p.crown,front,19)
 const f=s.pose||s.motion?.unloaded
 if(f)for(const b of tubeRuns(f.bars)){
   if(b.class==='plate'||b.code==='BRG')continue
   const other=b.side==='Non-drive'&&b.class==='tube'
   const id=b.code+(other?'L':''),name=b.part+' · '+b.code
   if(out[id])continue
   // A moving tube pin uses its own hand and material station. Project
   // onto the sampled centerline after the mechanism has moved.
   const d=b.length
   const stations=b.chain.map((p,i)=>({p:xy(p),d:b.runs[i]}))
   if(d<.01)continue
   const position=(t:number)=>{
     const at=clamp(t,0,1)*d
     const i=stations.findIndex((v,k)=>k>0&&v.d>=at)
     if(i<1)return stations.at(-1)!.p
     const a=stations[i-1],b=stations[i]
     return mid(a.p,b.p,(at-a.d)/Math.max(b.d-a.d,1e-9))
   }
   out[id]={id,name:name+' · '+b.side,length:d,physical:false,stations,position,radius:()=>b.radius}
 }
 return out
}

export type Snap={rail:Rail,at:number,offset:number,distance:number,point:V}
// Invert the drawn side projection segment by segment. The interpolation
// uses developed distance, including the lateral run of a formed stay.
export function nearest(rails:Rails,p:V,key:CableKey,physical:boolean,only='',lower=false):Snap|null{
 let best:Snap|null=null
 for(const r of Object.values(rails)){
   if(physical&&!r.physical||only&&r.id!==only)continue
   if(!only&&key==='frontBrake'&&r.id!=='fork')continue
   const stations=r.stations
   const pointOnReference=lower&&r.lowerTravel?sub(p,r.lowerTravel):p
   for(let j=1;j<stations.length;j++){
     const a=stations[j-1],b=stations[j],v=xy(sub(b.p,a.p)),rel=sub(pointOnReference,xy(a.p))
     const t=clamp(dot(v,rel)/Math.max(1e-9,dot(v,v)),0,1)
     const d=len(sub(rel,mul(v,t)))
     if(best&&d>best.distance+.001)continue
     if(best&&Math.abs(d-best.distance)<.001&&!(key==='brake'&&r.id.endsWith('L')))continue
     const at=(a.d+t*(b.d-a.d))/r.length
     const point=r.position(at)
     best={rail:r,at,offset:dot(sub(pointOnReference,point),perp(axis(r,at))),distance:d,point}
   }
 }
 return best
}

export function projectPin(rails:Rails,q:V,key:CableKey,tolerance:number,only='',lower=false){
 const s=nearest(rails,q,key,false,only,lower)
 if(!s||s.distance>s.rail.radius(s.at)+tolerance)return free(q)
 return pin(s.rail.id,s.at,clamp(s.offset,-500,500))
}
export function hoseEnds(scene:Scene){
 const kit=scene.doc.design.linkage?.hardware
 if(kit?.hose&&scene.s.motion)return [xyz(kit.hoseAnchor),add(xy(scene.s.p.rear),rot(xyz(kit.hoseEnd),rearTurn(scene)))]
 return []
}
