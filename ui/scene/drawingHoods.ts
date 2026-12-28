import type {Scene,Pattern,Rim,Design,Doc,Hood} from '../types'
import {bodyPoint,setBody} from '../hardwareFit'
import {pt,dist} from '../math'
import {placedModels} from '../partModels'
import {installedPart} from '../rearPartsData'
import {displayPad} from './dropoutBody'
import {atJoint,limitedContour,trialContour} from './stayHardware'

// Recognize only a complete, unmodified set of the original four draft
// surfaces. Never infer consent from the body name, or from a single hood.
export function earlierHoods(doc:Doc){
 const d=doc.design,part=installedPart(doc,'dropout'),hoods=d.hoods
 if(!part||part.kind!=='hood'||d.linkage||hoods?.length!==4||
     d.stayJoints?.some(j=>j.end==='A')||doc.drawing.models?.some(m=>m.mount==='dropout'))return
 const pmw=['ds0001','ds1001','ds1007'].includes(part.id)
 const vgs=['vgs','vgs-pm'].includes(part.id)
 const lr=part.id==='lr29a2'
 if(!pmw&&!vgs&&!lr&&!['tange-lr26','ogq','c82','c101'].includes(part.id))return
 const next:Hood[]=[]
 let stops=d.g,untouched=pmw
 for(const id of ['cs','csL','ss','ssL']){
   const a=hoods.find(h=>h.id===id)
   if(!a?.draft||a.reserve||a.thickness!==2)return
   const cs=id.startsWith('cs'),width=pmw?part.width||22:vgs?25.4:lr?19.75:part.id==='tange-lr26'?20:22
   const [x,y,z]=pmw?cs?[50,-15,13]:[45,17,11.2]:vgs?cs?[44,-13,19]:[45,17,18]:
       lr?cs?[23,1,14.875]:[7,42,14.875]:cs?[19,0,15]:[13,21,15]
   const od=pmw&&cs?44.45:lr?cs?63.6:30:part.id==='tange-lr26'?66:34.925
   const prior={width,od,inner:z-width/2,x:lr&&!cs?x:x-od*(cs?.25:.15),y:cs?y:lr?37.5:y-od*.18,
      clock:cs?0:50,arc:cs?105:lr?120:110}
   for(const k of Object.keys(prior) as (keyof typeof prior)[]){
     if(!(Math.abs(a[k]-prior[k])<1e-6))return
   }
   if(pmw){
     const anchor=cs?part.cs:part.ss
     if(!anchor||dist(bodyPoint(d.g,id),pt(x,y,z))>.001)untouched=false
     if(anchor)stops=setBody(stops,id,pt(anchor[0],anchor[1],anchor[2]))
     const surface=displayPad(part,id)
     if(!surface)return
     next.push({...surface,reserve:0})
   }
 }
 // The slider update needs only new surfaces. Other earlier drafts also
 // need revised attachments or a plug. Offer a full, explicit re-selection.
 const landings=untouched?Object.fromEntries(Object.entries(stops).filter(([key,value])=>value!==d.g[key as keyof typeof d.g])):undefined
 return pmw?{hoods:next,landings}:{reload:true}
}

// Older frames can name a slider but have no flange records. Solve a
// temporary drawing only. Never add a joint to the original design.
export function drawingHoods(scene:Scene):Design{
 const {doc,s}=scene,d=doc.design
 if(s.motion||d.linkage||d.g.sliderModel==='fixed')return d
 const part=installedPart(doc,'dropout')
 if(part?.kind!=='hood'||!part.travel)return d
 const models=placedModels(scene)
 const extra=['cs','csL','ss','ssL'].flatMap(id=>{
   const t=s.tubes[id]
   if(!t?.form_ok||t.rimA||t.target_a||atJoint(s,id,'A')||d.hoods?.some(h=>h.id===id))return []
   if(models.some(m=>m.model.mount==='dropout'&&(m.model.side==='whole'||m.left===id.endsWith('L'))))return []
   const h=displayPad(part,id)
   return h?[h]:[]
 })
 return extra.length?{...d,hoods:[...(d.hoods||[]),...extra]}:d
}

export type HoodRim=Rim&{kind:'draft'|'reference'|'limited',message:string}
export type PreviewEdges=Partial<Record<string,HoodRim>>
export type HoodDrawing={edges:PreviewEdges,unresolved:Partial<Record<string,string>>}
export const referenceHood=(d:Design,p:Pattern)=>!!p.hood&&!d.hoods?.some(h=>h.id===p.id)
export function drawingRims(d:Design,patterns:Pattern[]):HoodDrawing{
 const edges:PreviewEdges={},unresolved:HoodDrawing['unresolved']={}
 for(const p of patterns){
    if(p.end!=='A'||!p.hood)continue
    if(!trialContour(p)){
      if(p.issue)unresolved[p.id]=p.issue
      continue
    }
    const depths=p.points.map(v=>v[1])
    if(depths.length<3||!depths.every(Number.isFinite))continue
    const kind=limitedContour(p)?'limited':referenceHood(d,p)?'reference':'draft'
    const message=kind==='reference'?'Preset hood only. Measure and confirm this landing in Hardware fit.':p.issue||'Check the actual flange.'
    edges[p.id]={kind,message,depths,stock:p.stock,hi:p.hi}
 }
 return {edges,unresolved}
}
