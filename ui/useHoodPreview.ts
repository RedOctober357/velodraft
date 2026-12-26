import {useEffect,useState} from 'react'
import type {Design,Pattern,Rim,Scene} from './types'
import {rpc} from './bridge'
import {trialContour} from './scene/stayHardware'

// Keep display-only contours out of the solved members and shop outputs.
// Drop the previous result immediately when any design input changes.
type Edges=Record<string,Rim>
const empty:Edges={}
export function useHoodPreview(scene:Scene,enabled=true){
 const [last,set]=useState<{design:Design,edges:Edges}>()
 const d=scene.doc.design
 const needed=enabled&&!scene.s.motion&&d.hoods?.some(h=>{
    const t=scene.s.tubes[h.id]
    return t?.form_ok&&t.target_a==='hood'&&!t.rimA
 })
 const design=needed?d:undefined
 useEffect(()=>{
    if(!design)return
    let live=true
    const timer=setTimeout(()=>{
       rpc<Pattern[]>('patterns',{design}).then(list=>{
          if(!live)return
          const edges:Edges={}
          for(const p of list)if(p.end==='A'&&trialContour(p)){
             const depths=p.points.map(v=>v[1])
             if(depths.length>2&&depths.every(Number.isFinite))edges[p.id]={depths,stock:p.stock,hi:p.hi}
          }
          set({design,edges})
       }).catch(()=>{if(live)set({design,edges:empty})})
    },90)
    return ()=>{live=false;clearTimeout(timer)}
 },[design])
 return design&&last?.design===design?last.edges:empty
}
