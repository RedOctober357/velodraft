import earcut,{deviation} from 'earcut'
import type {V} from '../types'
import {pt,off} from '../math'
import {Cheek,rim,openingPath} from '../linkage/shapes'
import {Block,Plate,Hole,Side,View,stackParts,viewSign} from '../linkage/plates'
import {Shell,color} from './model'
import {annulus,identity} from './parts'

const steps=96
const atZ=(points:V[],z:number)=>points.map(q=>pt(q.x,q.y,z))
const circle=(p:V,r:number,z:number)=>Array.from({length:steps},(_,i)=>{
 const t=2*Math.PI*i/steps
 return pt(p.x+r*Math.cos(t),p.y+r*Math.sin(t),z)
})
function flat(surface:V[],rings:V[][]){
 const verts=surface.slice(),indices:number[]=[]
 for(const r of rings){indices.push(verts.length);verts.push(...r)}
 const xy=verts.flatMap(q=>[q.x,q.y])
 const mesh=earcut(xy,indices,2)
 const check=deviation(xy,indices,2,mesh)
 if(!mesh.length||!Number.isFinite(check)||check>1e-7)return null
 return (s:Shell,tone:string,top:boolean)=>{
   for(let i=0;i<mesh.length;i+=3)s.tri(tone,verts[mesh[i]],verts[mesh[i+(top?1:2)]],verts[mesh[i+(top?2:1)]])
 }
}
const plateColor='#405776'
const palette={plate:plateColor,spacer:'#dd883f',support:'#8193a8',axle:color.aluminum,bearing:'#416b94',projection:'#16887d',cap:'#739d7e',head:'#566984',receiver:'#8878b4',floor:'#8878b4',shim:'#b8571e',eye:'#668f8a'}

// Revolved steps use the same plate faces and axial limits as the section.
// No material is left across a bore. Return before emitting any triangles
// when the two planar faces cannot both be triangulated.
export function boredPlate(s:Shell,face:Cheek,p:Plate,apart=0,tone=plateColor){
 if(p.cutHolds.length||face.ear||p.holes.some(h=>!face.id.includes(h.id)||h.through<=0))return false
 const drive=face.side==='Drive'
 const lo=drive?p.gap/2+apart:-p.outer/2-apart,hi=lo+p.thickness
 const path=rim(face.centers,p.radius,2.5),low=atZ(path,lo),high=atZ(path,hi)
 const holes=p.holes.map(h=>{
    const q=face.centers[face.id.indexOf(h.id)]
    const highSeat=drive?h.face==='outside':h.face==='inside'
    const a=(highSeat?h.through:h.diameter)/2,b=(highSeat?h.diameter:h.through)/2
    const floor=highSeat?hi-h.depth:lo+h.depth
    return {q,low:circle(q,a,lo),high:circle(q,b,hi),floor,a,b}
 })
 const cut=openingPath(face,p,2.5)
 const lows=holes.map(o=>o.low),highs=holes.map(o=>o.high)
 const insideLo=atZ(cut,lo),insideHi=atZ(cut,hi)
 if(cut.length){lows.push(insideLo);highs.push(insideHi)}
 const bottom=flat(low,lows),top=flat(high,highs)
 if(!bottom||!top)return false
 s.join(low,high,tone)
 if(cut.length)s.join(insideHi,insideLo,color.inside)
 bottom(s,tone,false);top(s,tone,true)
 for(const h of holes){
    if(h.a===h.b){s.join(h.high,h.low,color.inside);continue}
    const upper=circle(h.q,h.b,h.floor),lower=circle(h.q,h.a,h.floor)
    s.join(h.high,upper,color.inside)
    s.join(upper,lower,color.aluminum)
    s.join(lower,h.low,color.inside)
 }
 return true
}

// Exploded views separate each layer along the pivot axis. The plate
// stays between its inner and outer seats, including mixed-face setups.
function layer(h:Hole,b:Block){
 if(!b.side)return 0
 if(b.kind==='bearing'||b.kind==='projection')return h.face==='outside'?4:2
 if(b.kind==='support')return h.stack?.join==='outboard'?6:0
 const out=h.stack?.join==='outboard'
 if(b.kind==='cap')return out?1:5
 if(b.kind==='head'||b.kind==='receiver'||b.kind==='floor'){
    if(!h.axle?.split)return 6
    return (b.kind==='head')===out?(out?0:-1):7
 }
 if(b.kind==='spacer'||b.kind==='shim'){
    if(!h.stack)return 1
    return h.stack.join==='outboard'?5:1
 }
 return 0
}
export function rockerHardware(s:Shell,p:Plate,h:Hole,q:V,pitch=0,selected=false){
 if(p.cutHolds.length)return
 for(const b of stackParts(p,h).blocks){
   if(b.kind==='plate'||(pitch&&b.kind==='axle'))continue
   const a=b.z0+b.side*layer(h,b)*pitch,t=b.z1-b.z0,z=a+t/2
   const tone=palette[b.kind]
   if(b.r0===0){
     s.cylinder(off(q,0,0,a),off(q,0,0,a+t),b.r1,tone,36)
   }else if(b.kind==='bearing'){
     // Race/seal colors are visual guides only. The race split is not a
     // bearing cross-section drawing and does not set a spacer diameter.
     const r=(b.r1-b.r0)*.22
     annulus(s,q,b.r1,b.r1-r,z,t,color.steel,identity,48)
     annulus(s,q,b.r1-r,b.r0+r,z,t*.96,selected?color.blue:tone,identity,48)
     annulus(s,q,b.r0+r,b.r0,z,t,color.aluminum,identity,48)
   }else annulus(s,q,b.r1,b.r0,z,t,tone,identity,48)
 }
}

export type ShowRocker='plate'|'pair'|'split'
// In part space D (or G) is the origin, C (or H) is on +X. Never
// recompute a face from the bike picture or a changing screen rotation.
export function rockerModel(p:Plate,which:ShowRocker,side:Side,view:View,selected:string){
 const pitch=which==='split'?Math.max(14,p.thickness+5):0
 const centers=p.holes.map(h=>pt(h.local[0],h.local[1],0))
 const s=new Shell(),single=which==='plate'
 const near=side==='drive'?'Drive':'Non-drive'
 for(const hand of ['Drive','Non-drive']){
   if(single&&hand!==near)continue
   const face={id:p.key,side:hand,centers,radius:p.radius,thickness:p.thickness,ear:false}
   if(!boredPlate(s,face,p,3*pitch))return null
 }
 if(!single)p.holes.forEach((h,i)=>rockerHardware(s,p,h,centers[i],pitch,h.id===selected))
 return {parts:s.parts(),centers,pitch,sign:viewSign(side,single?view:'outside')}
}
