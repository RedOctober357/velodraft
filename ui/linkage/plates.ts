import type {Trial,Plan} from './axles'
import type {Pair,Study,Kit} from './model'
import {bearingByCode,raceByCode} from '../../research/pivots'
import {pinHull} from './hull'
import {compact} from '../math'
export type Face='inside'|'outside'|'through'
export type Join='inboard'|'outboard'
export type Size={id:number,od:number,width:number}
export type Extension={inside:number,outside:number,diameter?:number|null}
export type Bank={bearing?:string|Size|null,count?:number|null,gramsEach?:number|null,extension?:Extension|null}
export type Seat={face?:Face,land?:number,recess?:number,supportWidth?:number|null,shift?:number,join?:Join|null}
export type WindowSpec={rim:number,seatWeb:number,radius:number}
export type Opening={centers:Pair[],radius:number,edge:number,webs:number[],area:number,perimeter:number,saved:number}
export const initialWindow:WindowSpec={rim:14,seatWeb:7,radius:7}
export type PlateSetup={enabled:boolean,axles?:Record<string,Trial|null>,window?:WindowSpec|null,secondWindow?:WindowSpec|null,gap:number,secondGap:number,edge:number,minimumWeb:number,density:number,seats:Record<string,Seat>}
export type HardwareChange=Partial<Omit<Kit,'plates'|'shockFit'|'members'>>&{members?:Record<string,Partial<import('./members').PairSpec>|null>,plates?:(Partial<Omit<PlateSetup,'axles'>>&{axles?:Record<string,Partial<Trial>|null>})|null,shockFit?:Partial<import('./fit').ShockFit>|null}
export type Joint={id:string,code:string|null,bearing:Size,count:number,drive:number,left:number,bank:number,extension?:Extension,inner:number,outer:number,paired:boolean,gramsEach:number,massSource:'Enduro'|'entered'|'scaled'}
export type Stack={boss:boolean,join:Join,supportWidth:number,shift:number,contact:Pair,spacer:Pair,free:Pair,raceIn:number,raceOut:number,reachIn:number,reachOut:number}
export type Hole={id:string,axle?:Plan,local:Pair,world:Pair,through:number,diameter:number,edge:number,face:Face,land:number,depth:number,floor:number,recess:number,bearing:Joint|null,stack:Stack|null}
export type Tie={ends:string,length:number,web:number}
export type Eye={boss:number,spacer:number,occupied:number,residual:number,trunnion:boolean}
export type Plate={
 key:string,gap:number,outer:number,thickness:number,radius:number,axis:number,included:number,holes:Hole[],ties:Tie[],
 low:Pair,high:Pair,area:number,perimeter:number,window?:Opening,volume:number|null,mass:number|null,cutHolds:string[],fitHolds:string[],warnings:string[],eye:Eye|null
}
export type Side='drive'|'non-drive'
export type View='inside'|'outside'
export const bdims=(b:Size)=>[b.id,b.od,b.width].map(n=>compact(n,3)).join(' × ')
export const partName=(j:Joint)=>j.code?(bearingByCode.get(j.code)?.variant.startsWith('DR ')?'DR ':'')+j.code:'Custom'
export const ringSpan=(j:Joint)=>j.bearing.width+(j.extension?.inside??0)+(j.extension?.outside??0)
export const envelope=(j:Joint)=>bdims(j.bearing)+(j.extension?'/'+compact(ringSpan(j),3):'')
export const codeName=(j:Joint)=>partName(j)+' · '+envelope(j)
export const reachLabel=(n:number)=>Math.abs(n)<1e-7?'Flush':compact(Math.abs(n),3)+' mm '+(n>0?'inset':'proud')
export const projectionLabel=(e:Extension)=>compact(e.inside,3)+' inward · '+compact(e.outside,3)+' outward · '+(e.diameter?'Ø'+compact(e.diameter,3):'OD unknown')
export function bearingGroups(joints:Joint[]){
 const groups=new Map<string,{joint:Joint,count:number,grams:number,positions:string[]}>()
 for(const j of joints){
   const e=j.extension
   const extra=e?[...([e.inside,e.outside].sort((a,b)=>a-b)),e.diameter]:[]
   const key=JSON.stringify([j.code,j.bearing.id,j.bearing.od,j.bearing.width,...extra])
   const row=groups.get(key)??{joint:j,count:0,grams:0,positions:[] as string[]}
   row.count+=j.count
   row.grams+=j.count*j.gramsEach
   row.positions.push(j.id)
   groups.set(key,row)
 }
 return [...groups.values()]
}
export const bearingList=(joints:Joint[])=>bearingGroups(joints).map(({joint:j,count,positions})=>
  count+' × '+(j.code?partName(j):envelope(j)+' mm')+' ('+positions.join('/')+')').join(' · ')
export const plateTitle=(p:Plate)=>p.key==='DCJ'?'Main rocker':p.key==='GHF'?'Shock rocker':'Rocker'
export const plateIssues=(p:Plate)=>[...p.cutHolds,...p.fitHolds]
export const plateWidth=(p:Plate)=>p.high[0]-p.low[0]
export const plateHeight=(p:Plate)=>p.high[1]-p.low[1]
export const faces=['inside','outside'] as const
export const sides=['drive','non-drive'] as const
export const sideName=(s:Side)=>s==='drive'?'Drive':'Non-drive'
// Re-register the datum and positive X after rolling the stock about
// that axis. With +Z toward drive the outer drive view is the base view.
export const viewSign=(s:Side,v:View)=>((s==='drive')===(v==='outside'))?1:-1
export const oriented=([x,y]:Pair,s:Side,v:View):Pair=>[x,y*viewSign(s,v)]
export const faceLabel=(s:Side,v:View)=>sideName(s)+' · '+v+' face'
export const profileBounds=(p:Plate,s:Side,v:View)=>{
 const sign=viewSign(s,v)
 return {left:p.low[0],right:p.high[0],bottom:sign===1?p.low[1]:-p.high[1],top:sign===1?p.high[1]:-p.low[1]}
}
export const rightFace=(p:Plate):View=>p.holes.every(h=>h.face!=='inside')&&p.holes.some(h=>h.face==='outside')?'outside':'inside'
export const usedFaces=(p:Plate):View[]=>p.holes.some(h=>h.face==='inside')&&p.holes.some(h=>h.face==='outside')?['inside','outside']:[rightFace(p)]
export const zoneGaps=(study:Study)=>study.r.gaps.filter(g=>g.check.toLowerCase().includes('plate'))
export const joinNames:Record<Join,string>={inboard:'Between plates',outboard:'Outside plates'}
export const tagFor=(h:Hole)=>h.bearing?partName(h.bearing):'Eye bolt'
export const plateStock=(p:Plate)=>[plateWidth(p),plateHeight(p),p.thickness].map(n=>compact(n,2)).join(' × ')

export interface Corner{center:Pair,r:number,start:number,sweep:number,a:Pair,b:Pair}
const angle=(a:Pair,b:Pair)=>Math.atan2(b[1]-a[1],b[0]-a[0])
const tau=2*Math.PI
// CCW tangent arcs in a right-handed millimetre plane. A straight
// rocker is a capsule. Windows already have a convex CCW core.
export const corners=(points:Pair[],radius:number)=>tangentArcs(pinHull(points),radius)
function tangentArcs(ps:Pair[],radius:number):Corner[]{
 const n=ps.length
 return ps.map((center,i)=>{
   const start=angle(ps[(i+n-1)%n],center)-Math.PI/2
   const sweep=n===2?Math.PI:(angle(center,ps[(i+1)%n])-Math.PI/2-start+tau)%tau
   const at=(u:number):Pair=>[center[0]+radius*Math.cos(u),center[1]+radius*Math.sin(u)]
   return {center,r:radius,start,sweep,a:at(start),b:at(start+sweep)}
 })
}
export const outerRim=(p:Plate,s:Side,v:View)=>corners(p.holes.map(h=>oriented(h.local,s,v)),p.radius)
export function windowRim(p:Plate,s:Side,v:View){
 const w=p.window
 if(!w)return []
 const centers=w.centers.map(c=>oriented(c,s,v))
 // Keep W numbers on the same physical corner after rolling the plate.
 const order=viewSign(s,v)>0?centers:[centers[0],...centers.slice(1).reverse()]
 return tangentArcs(order,w.radius).map(c=>({...c,id:'W'+(centers.indexOf(c.center)+1)}))
}
export const screenPath=(rim:Corner[])=>!rim.length?'':rim.map(({r,a,b,sweep},i)=>`${i?'L':'M'}${a[0]} ${-a[1]} A${r} ${r} 0 ${sweep>Math.PI+1e-7?1:0} 0 ${b[0]} ${-b[1]}`).join(' ')+' Z'
export const inView=(h:Hole,v:View)=>h.face==='through'||h.face===v

export const autoBank=(id:string)=>['D','G'].includes(id)?'6902':id==='J'?'6901':'3802'
export const plateJoint=(k:Kit,id:string)=>k.plates?.enabled&&'CDGHJ'.includes(id)
export function bearingAt(h:Kit,id:string):Size{
 const sel=h.banks?.[id]?.bearing??(plateJoint(h,id)?autoBank(id):null)
 const b=typeof sel==='string'?bearingByCode.get(sel)??raceByCode.get(sel):sel
 return b||{id:h.bearingId,od:h.bearingOd,width:h.bearingWidth}
}

// Dimensions are axial. Bearing races, supported lugs and spacer outside
// diameters are illustrative unless a measured radial profile is supplied.
export type BlockKind='plate'|'bearing'|'projection'|'support'|'spacer'|'eye'|'axle'|'cap'|'head'|'receiver'|'floor'|'shim'
export type Block={z0:number,z1:number,r0:number,r1:number,kind:BlockKind,side:-1|0|1}
export const stackColors:Record<BlockKind,string>={plate:'#d1dfeb',bearing:'#426891',projection:'#188379',support:'#8d9dad',spacer:'#f39759',eye:'#88bfb6',axle:'#e7ecf2',cap:'#699d7a',head:'#58677d',receiver:'#8470a9',floor:'#8470a9',shim:'#b8571e'}
export function stackParts(p:Plate,h:Hole){
 const blocks:Block[]=[]
 const put=(kind:BlockKind,side:Block['side'],start:number,end:number,ri:number,ro:number)=>{
   if(end<=start||ro<=ri||ri<0)return
   blocks.push({z0:side===-1?-end:start,z1:side===-1?-start:end,r0:ri,r1:ro,kind,side})
 }
 const trial=h.axle
 const pack=(side:number)=>side===1?trial?.spec.drive:trial?.spec.left??trial?.spec.drive
 const real=h.stack,bore=(h.bearing?.bearing.id??h.through)/2
 const relief=Math.max(0,h.through/2),top=h.diameter/2,u=p.gap/2,v=p.outer/2
 // Shims touch the support spacer at the ring. A short or long pack
 // is shown at the design length and reported separately in the audit.
 const spacer=(side:1|-1,start:number,end:number,rad:number,atStart:boolean)=>{
   if(start>=end)return
   const packSide=pack(side),measure=trial?.ends[side===1?0:1]
   const od=packSide?.spacerOd
   const ro=od&&od>2*bore?od/2:rad
   if(measure?.measured&&Math.abs(measure.residual)<1e-7)for(const n of packSide?.shims??[]){
      put('shim',side,atStart?start:end-n,atStart?start+n:end,bore,ro)
      if(atStart)start+=n;else end-=n
   }
   if(end-start>1e-7)put('spacer',side,start,end,bore,ro)
 }
 const r=bore+(real?Math.max(.25,Math.min(1.8,(Math.min(relief,top)-bore)*.72)):2)
 if(real?.boss)put('support',0,-real.contact[1],real.contact[0],bore,Math.max(r+2,top*.92))
 if(!real&&p.eye){
   const w=Math.max(0,p.eye.occupied/2-p.eye.spacer)
   put('eye',0,-w,w,bore,bore+6)
 }
 for(const sign of [1,-1] as const){
   const j=sign===1?0:1
   const a=h.face==='outside'?v-h.depth:u,b=h.face==='inside'?u+h.depth:v
   put('plate',sign,u,v,top,p.radius)
   put('plate',sign,u,a,relief,top)
   put('plate',sign,b,v,relief,top)
   if(real){
     const e=h.bearing?.extension,inner=real.raceIn+(e?.inside??0),outer=real.raceOut-(e?.outside??0)
     put('bearing',sign,inner,outer,bore,top)
     if(e){
       const neck=e.diameter?e.diameter/2:bore+(top-bore)*.28
       if(e.inside)put('projection',sign,real.raceIn,inner,bore,neck)
       if(e.outside)put('projection',sign,outer,real.raceOut,bore,neck)
     }
     const z=real.contact[j],gap=real.spacer[j]
     const out=real.join==='outboard',start=out?z:z-real.supportWidth
     if(!real.boss)put('support',sign,start,start+real.supportWidth,bore,Math.max(r+1.7,top*.94))
     if(gap>0)spacer(sign,out?real.raceOut:z,out?z:real.raceIn,r,out)
   }else if(p.eye){
     const e=p.eye
     put('spacer',sign,e.occupied/2-e.spacer,e.occupied/2,bore,r)
     spacer(sign,u-e.boss,u,r+1,false)
   }
 }
 for(const a of trial?.parts??[]){
   if(a.kind==='tip')continue // Exposed portion is already in the shaft.
   const kind=a.kind==='shaft'?'axle':a.kind
   const r0=a.bore/2,r1=a.od?a.od/2:r
   if(a.z1-a.z0>1e-7&&r1>r0)blocks.push({kind,r0,r1,z0:a.z0,z1:a.z1,side:a.side})
 }
 const fastener=trial?.spec.bolt
 if(trial&&fastener?.bottom!=null&&fastener.nutHeight-fastener.bottom>1e-7){
   for(const path of trial.paths){
     const sign=Math.sign(path.receiver-path.head)
     const near=path.receiver+sign*fastener.bottom,far=path.receiver+sign*fastener.nutHeight
     blocks.push({kind:'floor',side:path.receiver>0?1:-1,z0:Math.min(near,far),z1:Math.max(near,far),r0:0,r1:fastener.diameter/2})
   }
 }
 const reach=Math.max(v,...blocks.flatMap(b=>[Math.abs(b.z0),Math.abs(b.z1)]))
 if(trial?.spec.bolt)return {blocks,reach}
 if(real&&!real.boss){
   for(const side of [-1,1] as const){
    const parts=blocks.filter(b=>b.side===side)
    const zs=parts.flatMap(b=>[b.z0*side,b.z1*side])
    put('axle',side,Math.max(0,Math.min(...zs)-1.5),Math.max(...zs)+1.5,0,bore)
   }
 }else put('axle',0,-reach-1.5,reach+1.5,0,bore)
 return {blocks,reach}
}
