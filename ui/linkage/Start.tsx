import React,{useState,useEffect} from 'react'
import {ChevronLeft,ArrowRight,Check} from 'lucide-react'
import {useV} from '../studio'
import {Button,Hint} from '../Controls'
import {rpc,errorText,solveDesign} from '../bridge'
import type {Doc,Scene} from '../types'
import {MiniBike} from '../Canvas'
import {Layout,layoutList,layouts,starters,val} from './model'

const descriptions:Record<Layout|'hardtail',string>={
 horst:'A pivot near the dropout puts the axle on the seatstay. The rocker drives the shock.',
 direct:'A single rigid arm carries the axle and compresses the shock directly.',
 driven:'A rigid swingarm sets the axle path. A separate rocker shapes the leverage curve.',
 twin:'Two short links carry the rear triangle. Both links control the moving center of rotation.',
 high:'A raised main pivot and an upper chain idler separate axle path and chain routing.',
 floating:'Both shock eyes move. One eye rides on the lower arm and the other on the rocker.',
 six:'A four-bar axle path drives a second rocker through a connecting rod.',
 hardtail:'Return to rigid stays using the stored tube and bend settings. Review the stays before making any cuts.'
}
export function Start({back}:{back:()=>void}){
 const v=useV(),{doc}=v,a=doc.design.linkage
 const [id,choose]=useState<Layout|'hardtail'>(a?.layout||'horst')
 const [draft,setDraft]=useState<Scene>(),[problem,fail]=useState('')
 const choices=a?[...layoutList,['hardtail','Hardtail'] as const]:layoutList
 const same=a?.layout===id
 const patch={linkage:id==='hardtail'?null:{layout:id}}
 useEffect(()=>{
  let live=true
  setDraft(undefined);fail('')
  if(same){setDraft(v.data);return}
  rpc<Doc>('update',{doc,patch}).then(async doc=>({doc,s:await solveDesign(doc)}))
   .then(view=>{if(live)setDraft(view)}).catch(e=>{if(live)fail(errorText(e))})
  return()=>{live=false}
 },[id,doc])
 const confirm=async()=>{
  if(!draft||same)return
  if(!await v.tryPatch(patch,true,doc))return
  if(id==='hardtail')v.go('Design')
  else back()
 }
 return <div className="motionStart">
   <div className="motionChoices">
    <div className="overline">Rear suspension</div>
    <h2>Choose a layout</h2>
    <p>Preview a mechanism on your current frame. The axle and front triangle stay in place.</p>
    <div className="motionList">{choices.map(([key,label])=><button type="button" aria-pressed={id===key} className={id===key?'selected':''} key={key} onClick={()=>choose(key)}>
     <span>{label}</span>{a?.layout===key?<small>On bike</small>:id===key?<Check size={16}/>:<ArrowRight size={15}/>}
    </button>)}</div>
    {a&&<Button icon={ChevronLeft} onClick={back}>Back to design</Button>}
   </div>
   <div className="motionPreview">
     <div className="motionSample dotgrid">{draft&&<MiniBike scene={draft} uid="trial-rear"/>}
     {!draft&&<div>{problem?<Hint warning>{problem}</Hint>:'Solving layout…'}</div>}</div>
     <div className="motionChoose">
       <div><div className="overline">Preview · {doc.name}</div>
       <h2>{id==='hardtail'?'Hardtail':layouts[id]}</h2>
       <p>{descriptions[id]}</p></div>
       <div className="motionStartAction">
        {draft?.s.motion&&<strong>{val(draft.s.m.rearTravel)} mm rear · {val(draft.s.m.shockEye,0)} × {val(draft.s.m.shockStroke,0)} mm</strong>}
        <Button kind="primary" onClick={same?back:confirm} disabled={!draft}>{same?'Edit current layout':id==='hardtail'?'Restore hardtail':a?'Replace layout':'Use this layout'}<ArrowRight size={15}/></Button>
       </div>
     </div>
     <div className="motionCaution">{a&&!same?'Changing the layout replaces the current pivots, hardware and lock settings. Use Undo to restore them.':'Study geometry only. Check pivot supports, shock mounts and clearance on an actual mock-up. Moving links do not get hardtail cutting sheets.'}</div>
   </div>
 </div>
}
