import {useEffect,useMemo,useState} from 'react'
import type {Design,Pattern,Scene} from './types'
import {rpc} from './bridge'
import {drawingHoods,drawingRims,type HoodDrawing} from './scene/drawingHoods'

// UI only. In the assembly, reuse the real shop patterns and append just
// the missing visual joints. A stale result never belongs to a new bike.
export function useDrawingPatterns(scene:Scene,enabled:boolean,source?:{patterns?:Pattern[]}){
 const d=scene.doc.design
 const [last,set]=useState<{design:Design,patterns:Pattern[]}>()
 const design=useMemo(()=>enabled?drawingHoods(scene):undefined,[enabled,scene])
 const pending=source&&design===d?undefined:design
 useEffect(()=>{
    if(!pending)return
    let live=true
    const timer=setTimeout(()=>{
       rpc<Pattern[]>('patterns',{design:pending}).then(patterns=>{
          if(live)set({design:pending,patterns})
       }).catch(()=>{if(live)set({design:pending,patterns:[]})})
    },80)
    return ()=>{live=false;clearTimeout(timer)}
 },[pending])
 const result=pending&&last?.design===pending?last.patterns:undefined
 const base=source?.patterns
 return useMemo(()=>{
    if(!source)return result
    if(!base||!result)return base
    const extra=result.filter(p=>p.end==='A'&&p.hood&&!d.hoods?.some(h=>h.id===p.id)
        &&!base.some(v=>v.id===p.id&&v.end==='A'))
    return extra.length?[...base,...extra]:base
 },[!!source,base,result,d])
}

const empty:HoodDrawing={edges:{},unresolved:{}}
export function useHoodPreview(scene:Scene,enabled=true){
 const d=scene.doc.design
 const needed=enabled&&!scene.s.motion&&(d.g.sliderModel!=='fixed'||!!d.hoods?.some(h=>{
    const t=scene.s.tubes[h.id]
    return t?.form_ok&&t.target_a==='hood'&&!t.rimA
 }))
 const patterns=useDrawingPatterns(scene,needed)
 return useMemo(()=>patterns?drawingRims(d,patterns):empty,[d,patterns])
}
