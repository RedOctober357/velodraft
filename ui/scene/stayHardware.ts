import type {Hood,HoodReport,Scene,StayFit,V,Pattern} from '../types'
import {pt,add,sub,rot,mul,vec,perp,cos,sin,unit,mid,xy,dist,shade,clamp} from '../math'
import {Shell,color,cross} from './model'
import {flangeMesh} from './flange'

export type LocatedPad=Pick<HoodReport,'spec'|'origin'|'axis'|'center'|'from'|'to'>
// A finite flange can be too narrow even though the full cylinder
// intersection is known. Display that edge as a warning, without passing
// it to cutting, stock, or export code. Never bridge a missing sample.
export function limitedContour(p:Pattern){
 const h=p.hood,c=p.coverage
 return !!(p.issue&&h&&!h.complete&&h.coverage>0&&c&&c.samples===h.count&&p.points.length===h.count+1
    &&c.sectors.length&&c.sectors.every(s=>s.cause==='flange')
    &&p.hi<=Math.min(p.straight,p.stock.run)+.0001
    &&(p.lo>=-.0001||!p.stock.heightRate&&!p.stock.widthRate))
}
export const trialContour=(p:Pattern)=>limitedContour(p)||!!(p.hood?.complete&&(p.hood.spec.draft&&p.issue?.startsWith('Draft flange.')||p.issue?.startsWith('Stay footprints'))&&p.points.length===p.hood.count+1)
export const visualContour=(p:Pattern)=>trialContour(p)?{...p,issue:null}:p
export const atJoint=(s:Scene['s'],id:string,end:string)=>s.stayJoints?.find(f=>f.spec.id===id&&f.spec.end===end)
export function locateHood({s,doc}:Scene,spec:Hood):LocatedPad{
 const g=doc.design.g,slide=g.sliderModel!=='fixed',axis=slide?g.sliderAxis:0
 const origin=slide?add(s.p.rear,rot(pt(g.sliderPosition+(g.sliderOffset||0),g.sliderLift),axis)):s.p.rear
 const center=add(origin,rot(pt(spec.x,spec.y),axis)),from=g.hubWidth/2+spec.inner
 return {spec,origin,axis,center,from,to:from+spec.width}
}
export function hoodEdge({spec,center,axis}:LocatedPad,inside=false){
 const r=spec.od/2-(inside?spec.thickness:0)
 const n=Math.max(12,Math.ceil(spec.arc/2))
 return Array.from({length:n+1},(_,i)=>add(center,mul(vec(spec.clock+axis+spec.arc*(i/n-.5)),r)))
}
export const hoodOutline=(p:LocatedPad)=>[...hoodEdge(p),...hoodEdge(p,true).reverse()]
export const shoulderRadius=(f:StayFit)=>Math.max(f.tubeOd/2,f.spec.diameter/2+(f.spec.kind==='socket'?f.spec.wall:0))
export const shoulderLength=(f:StayFit)=>clamp(shoulderRadius(f)*.44,1,5)
export const backing=(f:StayFit)=>sub(f.stop,mul(f.axis,shoulderLength(f)))
export const tubeTone=(f:StayFit,tone:string)=>f.holds.length?'#dd842e':tone
export function hardwareAnchor(scene:Scene,id:string,end:'A'|'B'){
 const f=atJoint(scene.s,id,end)
 if(f)return backing(f)
 const pad=end==='A'&&scene.doc.design.hoods?.find(h=>h.id===id)
 if(!pad)return end==='A'?scene.s.tubes[id].a:scene.s.tubes[id].b
 const p=locateHood(scene,pad)
 const at=add(p.center,mul(vec(pad.clock+p.axis),pad.od/2-pad.thickness))
 return pt(at.x,at.y,(id.endsWith('L')?-1:1)*((p.from+p.to)/2))
}
// A true axial section in the local plane of each tube. No assumed wall
// on a socket of unknown thickness. Only the ID surface is then drawn.
export function coupling(shell:Shell,f:StayFit,tone:string,cutaway=false,offset=0){
 const {axis,spec:j}=f,plug=j.kind==='plug',r=j.diameter/2,R=shoulderRadius(f)
 const n=unit(perp(axis)),w=cross(axis,n)
 const steps=cutaway?48:72,arc=cutaway?180:360,start=cutaway?180:0
 const to=(d:number,v:number,theta:number)=>add(f.stop,add(mul(axis,d-offset),add(mul(n,cos(theta)*v),mul(w,sin(theta)*v))))
 const body=shade(tone,-.13),rim=shade(tone,.28),inside=shade(tone,-.32)
 type Run=[number,number,string]
 // Closed meridian traversed from back outside to the bore and center.
 const back=-shoulderLength(f)
 const path:Run[]=plug?
  [[back,R,body],[0,R,rim],[0,r,tone],[j.depth,r,rim],[j.depth,0,inside],[back,0,body]]:
  [[back,R,body],[0,R,rim],[0,r+j.wall,tone],[j.depth,r+j.wall,rim],[j.depth,r,inside],[0,r,body],[0,0,inside],[back,0,body]]
 const ring=(a:number)=>path.map(([d,v])=>to(d,v,a))
 let before=ring(start)
 for(let i=1;i<=steps;i++){
    const next=ring(start+arc*(i/steps))
    for(let k=0;k<path.length;k++){
      const h=(k+1)%path.length
      if(path[k][1]===0&&path[h][1]===0||dist(before[k],before[h])<1e-8)continue
      if(!plug&&k===2&&j.wall===0)continue
      if(path[k][1]===0)shell.tri(path[k][2],before[k],next[h],before[h])
      else if(path[h][1]===0)shell.tri(path[k][2],before[k],next[k],before[h])
      else shell.quad(path[k][2],before[k],next[k],next[h],before[h])
    }
    before=next
 }
 if(cutaway){
   for(const a of [180,360]){
      const span=(d:number,e:number,lo:number,hi:number)=>{
        if(hi<=lo||e<=d)return
        const p=[to(d,hi,a),to(e,hi,a),to(e,lo,a),to(d,lo,a)]
        if(a===360)p.reverse()
        shell.quad(rim,p[0],p[1],p[2],p[3])
      }
      span(back,0,0,R)
      span(0,j.depth,plug?0:r,plug?r:r+j.wall)
   }
 }
}
// Generic links end behind the measured part so they cannot cap a bore
// or obscure the stay's miter on the outside of a finite hood.
export function rearHardware(shell:Shell,scene:Scene,id:string,end:'A'|'B',base:V,rad:number,tone:string,fromBody=false){
 const fit=atJoint(scene.s,id,end),point=hardwareAnchor(scene,id,end)
 const pad=end==='A'&&scene.doc.design.hoods?.find(h=>h.id===id)
 if(fit)coupling(shell,fit,tubeTone(fit,color.steel))
 if(pad){
    const h=locateHood(scene,pad)
    flangeMesh(shell,h,scene.s.tubes[id].rimA?color.steel:'#d88727')
 }
 const r=fit?Math.min(shoulderRadius(fit),rad):pad?Math.min(6,pad.width*.36,pad.od*.17):rad
 const start=end==='A'&&!fromBody?add(base,mul(unit(sub(point,base)),scene.doc.design.g.rearAxle/2+5)):base
 if(dist(base,point)>dist(base,start)+.1){
    if(fit){
       const len=Math.min(9,dist(point,start)*.27)
       const q=sub(point,mul(fit.axis,len))
       shell.cylinder(start,q,rad,tone,28,r)
       shell.cylinder(q,point,r,tone,28,shoulderRadius(fit))
    }else if(pad){
       const u=vec(pad.clock+locateHood(scene,pad).axis)
       const q=sub(point,mul(u,Math.min(6,pad.od*.2)))
       shell.cylinder(start,q,rad,tone,28,r)
       shell.cylinder(q,point,r,tone,28)
    }else shell.cylinder(start,point,rad,tone,16,r)
 }
}
// Elevation outlines used in the drawing and on the frame sheets. The
// plug is inside the tube, and the sleeve is outside it.
export function jointLines(f:StayFit){
 const {axis,spec:j}=f,n=unit(perp(axis)),R=shoulderRadius(f)
 const box=(a:V,b:V,r:number)=>[add(a,mul(n,r)),add(b,mul(n,r)),sub(b,mul(n,r)),sub(a,mul(n,r))].map(xy)
 return {base:box(backing(f),f.stop,R),part:box(f.stop,f.tip,j.diameter/2+(j.kind==='socket'?j.wall:0)),inner:j.kind==='socket'?box(f.stop,f.tip,j.diameter/2):undefined}
}
