import React,{useMemo,useState,useEffect} from 'react'
import {Box,Eye,Trash2,RotateCcw,Check} from 'lucide-react'
import type {Scene,Pattern} from './types'
import {rpc} from './bridge'
import {limitedContour,trialContour,visualContour} from './scene/stayHardware'
import {useV} from './studio'
import {Button,Hint,IconButton,ModalBox,NumberBox,Select,Segment,Switch} from './Controls'
import {type PartModel,modelName,placement} from './partModels'
import {Shell,member} from './scene/model'
import {referenceChunk} from './scene/reference'
import {Viewer,type Marker} from './scene/Viewer'
import {viewCamera,type Viewpoint} from './scene/assembly'

export function ModelView({scene,part,handLeft}:{scene:Scene,part:PartModel,handLeft?:boolean}){
 const [pose,orient]=useState<Viewpoint>('orbit')
 const [other,hand]=useState(false)
 const [stays,show]=useState(true),[marks,guide]=useState(true)
 const {s,doc}=scene
 const yoke=part.mount==='yoke',both=part.side==='whole'
 const paired=part.side==='pair'&&(!yoke||!doc.design.g.yokeDs)
 const left=part.side==='left'||(paired&&(handLeft??other))
 const active=!s.motion&&(!yoke||doc.design.g.yoke&&(!left||!doc.design.g.yokeDs))
 const [geometry,receive]=useState<{scene:Scene,pats:Pattern[]}>()
 useEffect(()=>{
   if(yoke||s.motion||!doc.design.hoods?.length)return
   let live=true
   rpc<Pattern[]>('patterns',{design:doc.design}).then(pats=>{if(live)receive({scene,pats})}).catch(()=>{})
   return()=>{live=false}
 },[scene,yoke])
 // Switching from a dropout to a yoke can reuse this scene. A saved
 // A-end cut must never extend the B-end close-up or move its markers.
 const pats=!yoke&&geometry?.scene===scene?geometry.pats:undefined
 const visible=pats?.filter(p=>p.id.endsWith('L')===left)
 const draft=visible?.some(trialContour)
 const conflict=visible?.some(p=>p.hood?.neighbor?.overlap)
 const missed=visible?.some(p=>p.hood&&p.issue&&!trialContour(p))
 const {parts,markers}=useMemo(()=>{
    if(s.motion)return {parts:[],markers:[]}
    const shell=new Shell()
    const at=placement(scene,part,left)
    const markers:Marker[]=[]
    shell.surface(referenceChunk(at,'#8c9cae'))
    const ids=(both&&!doc.design.g.yokeDs?['cs','csL']:yoke?['cs']:['cs','ss']).map(k=>k+(left?'L':''))
    if(active)for(const id of ids){
       const m=s.tubes[id]
       if(!m||m.length<=.001)continue
       const end=yoke?'B':'A',q=s.p[id+'Reference'+end]||(yoke?m.b:m.a)
       const trim=Math.min(m.length,Math.max(58,(yoke?m.rimB:m.rimA)?.hi||0)+16)
       if(stays)member(shell,scene,id,{tone:id.startsWith('cs')?'#2268aa':'#dd702d',fitted:true,patterns:pats?.filter(p=>p.id===id&&p.end==='A').map(visualContour),
         ...yoke?{start:m.length-trim}:{end:trim}})
       const landing=!yoke?pats?.find(p=>p.id===id&&p.end==='A')?.hood?.landing:undefined
       if(marks){
          const second=both&&id.endsWith('L')
          markers.push({at:landing?.point||q,text:both?second?'Non-drive':'Drive':id.startsWith('cs')?'C':'S',
             dx:second?-18:14,dy:id.startsWith('ss')||second?-24:24})
       }
    }
    return {parts:shell.parts(),markers}
 },[scene,part,left,stays,marks,active,pats])
 const camera=useMemo(()=>viewCamera(parts,pose),[parts,pose])
 if(s.motion)return <Hint>Reference models are stored with the hardtail design.</Hint>
 return <div className="partViewer">
   <div className="hfNav">
     <Segment label="Model view" value={pose} onChange={orient} options={[['orbit','Orbit'],['drive','Drive'],['top','Top'],['back','Rear']]}/>
     <span className="grow"/>
     {paired&&handLeft==null&&<Segment label="Preview hand" value={left?'left':'drive'} options={[['drive','R'],['left','L']]} onChange={s=>hand(s==='left')}/>}
     <IconButton title={stays?'Hide stays':'Show stays'} icon={Eye} active={stays} onClick={()=>show(!stays)}/>
     <IconButton title={marks?'Hide points':'Show points'} icon={Box} active={marks} onClick={()=>guide(!marks)}/>
   </div>
   <div className="modelViewport">
     {stays&&(draft||missed||conflict)&&<div className="viewStamp"><b>{conflict?'Overlapping stay footprints':visible?.some(limitedContour)?'Check flange margins · cut held':missed?'Unresolved cuts shown square':'Draft miter preview'}</b></div>}
     <Viewer parts={parts} camera={camera} markers={markers} orientation={pose+left+part.side+part.mount} label="Registered hardware"/>
   </div>
   <small>{active?'Gray model · blue chainstay'+(yoke?'':' · orange seatstay')+(yoke?'. Markers show yoke attachment references.':'. Markers show hood landings or attachment references.'):'This yoke is off. The reference is stored with the drawing.'}</small>
 </div>
}

export function ModelManager(){
 const v=useV(),{doc,s}=v
 const [original]=useState(doc)
 const [list,change]=useState(doc.drawing.models??[]),[i,choose]=useState(0)
 const p=list[i],yoke=p?.mount==='yoke'
 const [remove,ask]=useState(false)
 const edit=(patch:Partial<PartModel>)=>{change(list.map((q,j)=>i===j?{...q,...patch}:q));ask(false)}
 const scene=useMemo(()=>({doc,s}),[doc,s])
 const apply=async()=>{if(original!==v.doc)return;await v.draw({models:list});v.dismiss()}
 return <ModalBox wide extra="axleDialog modelManager" title="Placed hardware" tag="Visual references  /  millimeters" foot={<>
   {original!==doc?<Hint warning>The design changed. Reopen this view.</Hint>:<span className="minor">Edits here only reposition the reference. Use Hardware fit to move a stay.</span>}
   <span className="grow"/>
   <Button kind="quiet" onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} onClick={apply} disabled={original!==doc}>Apply models</Button>
 </>}>
 {p?<div className="axleGrid">
   <div className="axleMain">
     <Select aria="Placed model" value={String(i)} set={n=>{choose(Number(n));ask(false)}} options={list.map((p,k)=>[String(k),modelName(p)])}/>
     <ModelView scene={scene} part={p}/>
     <Hint>Use a model to verify orientation. Dimensions and cuts come from the measured joints. Sharp features, loads and collisions with this mesh are not evaluated.</Hint>
   </div>
   <div className="axleParams">
     <h3>{modelName(p)}</h3>
     <small>{p.faces.toLocaleString()} triangles · {Math.ceil(p.data.length/1024)} KB in this bike file</small>
     <Switch label="Show reference" value={p.visible} set={visible=>edit({visible})} sub="Hidden references stay in the file."/>
     <Switch label="Flip depth" value={p.flip} set={flip=>edit({flip})} sub="Reflects about the depth datum."/>
     <h3>Placement</h3>
     <small>{yoke?'X follows the stay toward the front. Depth is from bike center.':'X is forward along the slot or frame. Depth is outward from the hub face.'} Y is perpendicular to X.</small>
     <NumberBox label="X shift" min={-1000} max={1000} v={p.x} digits={3} set={x=>edit({x})}/>
     <NumberBox label="Y shift" min={-1000} max={1000} v={p.y} digits={3} set={y=>edit({y})}/>
     <NumberBox label="Depth datum" min={-1000} max={1000} v={p.z} digits={3} set={z=>edit({z})}/>
     <NumberBox label="Rotation" min={-360} max={360} unit="°" v={p.turn} digits={3} set={turn=>edit({turn})}/>
     <Button icon={RotateCcw} onClick={()=>edit({x:0,y:0,turn:0,flip:false,z:original.drawing.models?.find(m=>m.data===p.data)?.z??0})}>Reset placement</Button>
     {remove?<><Hint warning>Remove the model from this file? Stays and joint dimensions will stay in place.</Hint>
        <Button icon={Trash2} onClick={()=>{change(list.filter((_,n)=>n!==i));ask(false);choose(0)}}>Remove reference</Button>
        <Button kind="quiet" onClick={()=>ask(false)}>Keep reference</Button>
     </>:<Button icon={Trash2} kind="quiet" onClick={()=>ask(true)}>Remove model</Button>}
   </div>
 </div>:<div className="pad stack"><Hint>All models will be removed. Your stay settings and joint dimensions are unchanged.</Hint></div>}
 </ModalBox>
}
