import type {Scene,Pattern,Rim,Design} from '../types'
import {placedModels} from '../partModels'
import {installedPart} from '../rearPartsData'
import {displayPad} from './dropoutBody'
import {atJoint,limitedContour,trialContour} from './stayHardware'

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
