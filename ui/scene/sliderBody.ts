import type {Scene,V} from '../types'
import {add,sub,mul,off,pt,vec,perp,unit} from '../math'
import {findPair,installedPart} from '../rearPartsData'
import {rim} from '../linkage/shapes'
import {type Shell,color} from './model'
import {identity,annulus} from './parts'

// The track datum and axle position come from the solved frame. The body,
// insert, fasteners and hanger silhouettes are visual aids only. No cut,
// fit or clearance numbers are derived from their cosmetic dimensions.
export function slideGeometry({doc,s}:Scene){
 const g=doc.design.g
 if(g.sliderModel==='fixed'||s.motion)return
 const body=installedPart(doc,'dropout')
 if(body?.inserts!=='conventional')return
 const pair=findPair(doc.hardware.choices?.insert)
 const axle=s.p.rear,u=vec(g.sliderAxis),v=perp(u)
 const at=(x:number,y:number)=>add(axle,add(mul(u,x),mul(v,y)))
 const stop=g.sliderPosition+(g.sliderOffset||0),travel=body.travel||g.sliderTravel,lift=g.sliderLift
 const screws=[at(0,lift),at(16,lift)]
 const slot=[at(stop-travel,lift),at(stop+16,lift)]
 const direct=pair?.drive==='Shimano Direct Mount',udh=pair?.hanger==='udh'||g.hanger==='udh'||g.hanger==='full'
 const hanger=g.hanger==='full'||g.hanger==='fixed'||pair?.hanger==='fixed'?undefined:
    direct?at(-22,-21):udh?at(-7,-25):at(-8,-19)
 return {axle,rail:rim(slot,11),opening:rim(slot,4.5),screws,
    nose:at(stop+24,lift),axleR:udh?13:11,hanger,pair,udh,u,v}
}
type Slide=NonNullable<ReturnType<typeof slideGeometry>>
export function sliderMesh(shell:Shell,f:Slide,scene:Scene,sense:number):V{
 const {design:{g},style:k}=scene.doc
 const outer=sense*(g.hubWidth/2+11),inner=sense*(g.hubWidth/2+3.5)
 const z=(a:V,n:number)=>pt(a.x,a.y,n)
 const loop=(p:V[],level:number)=>p.map(a=>z(a,level))
 // Keep the slot open on both faces, even at the extremes of adjustment.
 const bottom=loop(f.rail,outer-3.6),top=loop(f.rail,outer+3.6)
 const low=loop(f.opening,outer-3.6),high=loop(f.opening,outer+3.6)
 shell.join(bottom,top,k.frame)
 shell.join(high,low,color.inside)
 shell.join(top,high,k.frame)
 shell.join(low,bottom,k.frame)
 const bar=(a:V,b:V,r:number,tone:string)=>shell.cylinder(z(a,inner),z(b,inner),r,tone,20)
 const reach=(a:V,b:V,d:number)=>add(a,mul(unit(sub(b,a)),d))
 const tone=f.udh?'#424d5c':color.dark
 annulus(shell,f.axle,f.axleR,g.rearAxle/2,inner,7,tone,identity,40)
 for(const q of f.screws){
    bar(q,reach(f.axle,q,f.axleR-2),3.45,tone)
    shell.cylinder(z(q,inner),z(q,outer+3.7*sense),4,color.steel,20)
    annulus(shell,q,6.2,2.4,outer+5*sense,2.7,color.band,identity,24)
    shell.cylinder(z(q,outer+4*sense),z(q,outer+5.5*sense),2.45,color.dark,6)
 }
 bar(f.screws[0],f.screws[1],4.8,tone)
 if(sense>0&&f.hanger){
    bar(reach(f.axle,f.hanger,f.axleR-2),reach(f.hanger,f.axle,6),3.8,tone)
    annulus(shell,f.hanger,7.2,4.8,inner,7,tone,identity,26)
 }
 return z(f.nose,outer)
}
