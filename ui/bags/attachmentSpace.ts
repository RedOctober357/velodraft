import type {Attachment,Bag,BagPlan} from '../bagModel'
import type {Scene,TubeModel,V} from '../types'
import {clamp,cos,dist,dot,sin,sub} from '../math'
import {forkReach} from './attachmentProjection'

export type Band=[number,number]
const eps=1e-6
export const attachmentRows=(q:Bag,plan?:BagPlan)=>q.attachments??[...new Map((plan?.ties??[]).map(t=>[t.row,t.spec])).values()]
const plate=(a:Attachment)=>a.kind==='bolts'||a.kind==='cage'
const blades=(q:Bag)=>q.side==='both'?['fb','fbL']:[q.side==='left'?'fbL':'fb']
const supports=(q:Bag,a:Attachment)=>a.tube==='fork'?blades(q):[a.tube]

// Express all intervals along the support in mm. Plates project 12 mm
// past their outer bolts in mesh.ts. Plate width is transverse. A wrap
// occupies the whole circumference even when the bags sit on opposite faces.
export function footprint(a:Attachment,at=a.at):Band[]{
 const end=at+(a.count-1)*a.pitch,half=a.width/2
 if(plate(a)){
    const offset=a.offset??0
    return [[at+Math.min(-4.5,offset-12),end+Math.max(4.5,offset+12)]]
 }
 if(a.kind==='lace')return [[at-half,end+half]]
 return Array.from({length:a.count},(_,n)=>[at+n*a.pitch-half,at+n*a.pitch+half])
}
const invalidPitch=(a:Attachment,gap=0)=>a.count>1&&a.pitch<(plate(a)?9:a.kind==='lace'?a.width:a.width+gap)-eps

// A linked pair is represented by its two real stations in a single group.
// Store the negative station first. Other views can treat the pair like any
// repeated group, including old maker outputs and attachment counts.
export function mirrorPair(a:Attachment,distance:number):Attachment{
 const r=Math.abs(distance)
 return {...a,at:-r,pitch:2*r,count:2,mirrored:true}
}
export function mirrorBand(limits:Band[],blocked:Band[],a:Attachment,gap=0):Band[]{
 const single={...a,mirrored:false,count:1}
 const free=available(limits,blocked,single)
 // First positions must have room for a wrap on both sides. The 500 mm
 // upper bound comes from the 1000 mm maximum pitch of a repeated group.
 const negative=intersect(free,[[-500,-(gap+a.width)/2]])
 return intersect(negative,free.map(([l,h]):Band=>[-h,-l]).reverse())
}

// Intervals are sorted and closed. A strap can fit exactly between two edges.
export function intersect(a:Band[],b:Band[]){
 const result:Band[]=[]
 for(let i=0,j=0;i<a.length&&j<b.length;){
   const low=Math.max(a[i][0],b[j][0]),high=Math.min(a[i][1],b[j][1])
   if(low<=high)result.push([low,high])
   if(a[i][1]<b[j][1])i++
   else j++
 }
 return result
}

// The complementary gaps describe legal first positions. A single
// exact fit is a valid closed interval. Repeated straps may interleave
// through open gaps, but a lace run or mounting plate cannot.
export function available(limits:Band[],occupied:Band[],a:Attachment,gap=0):Band[]{
 if(a.mirrored)return mirrorBand(limits,occupied,a,gap)
 if(invalidPitch(a,gap))return []
 const shape=footprint(a,0)
 // Each discrete strap may occupy a different gap (e.g. across a stem).
 // Intersect their permitted first positions to preserve the group pitch.
 let free:Band[]=[]
 const sorted=occupied.slice().sort((a,b)=>a[0]-b[0])
 for(const [j,[from,to]] of shape.entries()){
   const part:Band[]=[]
   for(const [lower,upper] of limits){
     let lo=lower-from
     const hi=upper-to
     if(lo>hi)continue
     for(const [left,right] of sorted){
       if(right-from<=lo+eps)continue
       if(left-to>=hi-eps)break
       if(left-to>=lo-eps)part.push([lo,Math.max(lo,left-to)])
       lo=right-from
       if(lo>hi+eps)break
     }
     if(lo<=hi+eps)part.push([Math.min(lo,hi),hi])
   }
   free=j?intersect(free,part):part
   if(!free.length)return []
 }
 return free
}
export function nearest(free:Band[],target:number,prefer=target){
 let best:number|null=null
 for(const [lo,hi] of free){
    const at=clamp(target,lo,hi)
    if(best===null||Math.abs(at-target)<Math.abs(best-target)-eps||
       Math.abs(Math.abs(at-target)-Math.abs(best-target))<=eps&&Math.abs(at-prefer)<Math.abs(best-prefer))best=at
 }
 return best
}
export function widest(free:Band[]){
 if(!free.length)return null
 const [lo,hi]=free.reduce((best,v)=>v[1]-v[0]>best[1]-best[0]+eps?v:best)
 return clamp(Math.round((lo+hi)*5)/10,lo,hi)
}

export function obstacles(scene:Scene,plan:BagPlan,q:Bag,rows:Attachment[],a:Attachment,skip=-1){
 const keys=supports(q,a)
 const blocked:Band[]=[]
 const add=(bag:Bag,groups:Attachment[],except=-1)=>{
   if(!bag.enabled)return
   groups.forEach((b,j)=>{
     if(j===except||!supports(bag,b).some(k=>keys.includes(k)))return
     if(plate(a)&&plate(b)&&a.tube!=='fork'&&!!a.below!==!!b.below)return
     const gap=Math.max(q.attachmentGap??0,bag.attachmentGap??0)
     blocked.push(...footprint(b).map(([lo,hi]):Band=>[lo-gap,hi+gap]))
   })
 }
 add(q,rows,skip)
 for(const other of scene.s.bags)if(other!==plan&&other.spec.enabled)add(other.spec,attachmentRows(other.spec,other))
 return blocked
}

export function conflicts(a:Attachment,blocked:Band[],gap=0){
 return invalidPitch(a,gap)||footprint(a).some(([l,h])=>blocked.some(([x,y])=>l<y-eps&&h>x+eps))
}

// Project to the nearest part of the developed centerline, including
// bends. End-to-end distance alone underestimates a formed tube.
function station(m:TubeModel,p:V){
 let best=Infinity,d=0
 for(let i=1;i<m.stations.length;i++){
   const a=m.stations[i-1],b=m.stations[i],v=sub(b.p,a.p),delta=sub(p,a.p)
   const f=clamp(dot(delta,v)/Math.max(dot(v,v),1e-12),0,1)
   const error=dot(delta,delta)-2*f*dot(delta,v)+f*f*dot(v,v)
   if(error<best){best=error;d=a.d+f*(b.d-a.d)}
 }
 return d
}
function limits(scene:Scene,q:Bag,a:Attachment):Band[]{
 const {doc,s}=scene,g=doc.design.g
 if(a.tube==='post')return [[0,dist(s.p.post,s.p.stTop)]]
 if(a.tube==='saddle')return [[0,g.saddleLength/2]]
 if(a.tube==='fork'&&!doc.design.forkBuild)return [[0,forkReach(scene)]]
 if(a.tube==='bar'){
    const grip=g.barWidth/2-g.gripWidth
    const end=g.barStyle==='flat'||g.barStyle==='bmx'?grip-34:Math.min(grip,g.barWidth*.35)
    return [[-end,-g.stemFace/2],[g.stemFace/2,end]]
 }
 let lo=0,hi=Infinity
 for(const k of supports(q,a)){
   const m=s.tubes[k]
   if(!m?.form_ok||m.stations.length<2)return []
   lo=Math.max(lo,m.stock_plan.deep_a)
   hi=Math.min(hi,m.length-Math.max(0,m.stock_plan.deep_b))
 }
 return [[lo,hi]]
}
function panelRange(scene:Scene,plan:BagPlan,q:Bag,a:Attachment):Band|undefined{
 const profile=plan.profile??[]
 if(!profile.length)return
 const range=(f:(p:V)=>number):Band=>{
    const v=profile.map(f)
    return [Math.min(...v),Math.max(...v)]
 }
 if(a.tube==='bar')return q.kind==='bar'?[-q.width/2,q.width/2]:range(p=>-p.x)
 if(a.tube==='fork'){
   if(!scene.doc.design.forkBuild)return range(p=>p.y)
   const m=scene.s.tubes[blades(q)[0]]
   if(!m)return
   const axle=scene.s.p.front
   const angle=scene.doc.design.g.headAngle
   return range(p=>station(m,{x:axle.x-cos(angle)*p.y,y:axle.y+sin(angle)*p.y,z:m.a.z}))
 }
 if(a.tube==='post'||a.tube==='saddle')return
 const m=scene.s.tubes[a.tube]
 if(m)return range(p=>station(m,p))
}

// Keep the complete contact within the usable tube. New frame straps
// should land beside the panel. A manually moved strap can go farther.
export function openStations(scene:Scene,plan:BagPlan,q:Bag,rows:Attachment[],a:Attachment,skip=-1,adding=false){
 const support=limits(scene,q,a),blocked=obstacles(scene,plan,q,rows,a,skip)
 const keys=supports(q,a)
 if(!plate(a)){
   for(const {spec,marks} of scene.s.mounts)if(spec.enabled&&!spec.mockup&&keys.includes(spec.tube)){
     for(const m of marks)blocked.push([m.a-spec.diameter/2,m.a+spec.diameter/2])
   }
   for(const {spec,mark} of scene.s.routes)if(spec.enabled&&mark&&keys.includes(spec.tube))
     blocked.push([mark.a-spec.length/2,mark.a+spec.length/2])
 }
 const panel=adding||a.tube==='bar'?panelRange(scene,plan,q,a):undefined
 if(panel){
   const visible=support.map(([l,r]):Band=>[Math.max(l,panel[0]),Math.min(r,panel[1])])
   const free=available(visible,blocked,a,q.attachmentGap)
   if(free.length||a.tube==='bar'||!plate(a))return free
 }
 return available(support,blocked,a,q.attachmentGap)
}
