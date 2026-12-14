import React,{useState,useMemo,useEffect} from 'react'
import type {HoodReport,V,Doc,Scene,Design} from './types'
import {type HardwareTrial,type Goal,outboard} from './hardwareFit'
import {Viewer,type Project,type Marker} from './scene/Viewer'
import {Shell,type Basis,Z,turn} from './scene/model'
import {flangeMesh} from './scene/flange'
import {referenceChunk} from './scene/reference'
import type {Comparison} from './modelContact'
import {surfacePoint,onHood} from './hoodView'
import {pt,sub,add,vec,perp,mul,dot,cos,sin,xy,fmt,compact,mid,delta} from './math'
import {Segment,Hint,Switch} from './Controls'
import {atDatum,type PartModel} from './partModels'
import {solveDesign,errorText} from './bridge'
import {ModelView} from './HardwareModels'
const ink=(id:string)=>id.startsWith('cs')?'#005aaa':'#ae430e'
const letter=(id:string)=>id.startsWith('cs')?'C':'S'
const visible=(h:HoodReport,d:V,angle:number)=>dot(vec(h.axis+angle),d)>.001
const xyText=(p:V)=>fmt(p.x,2)+' '+fmt(p.y,2)+' '
function ProjectedPad({h,view,toward,selected,comparison}:{comparison?:Comparison,h:HoodReport,view:Project,toward:V,selected:boolean}){
 const {spec:d}=h
 const radius=d.od/2,lo=d.clock-d.arc/2,count=Math.ceil(d.arc)
 const point=(a:number,z:number)=>xyText(view(surfacePoint(h,a,z)))
 let path=''
 if(selected)for(let i=0;i<count;i++){
    const a=lo+i*d.arc/count,b=lo+(i+1)*d.arc/count
    if(visible(h,toward,(a+b)/2))path+='M'+point(a,h.from)+'L'+point(a,h.to)+point(b,h.to)+point(b,h.from)+'Z'
 }
 // Split at invisible and missing samples instead of drawing a closing
 // chord between disconnected portions of a footprint.
 const lines=['','','']
 for(let i=0;i<h.contacts.length;i++){
    const [a,z,t]=h.contacts[i], [b,w,u]=h.contacts[(i+1)%h.contacts.length]
    if((b-a+720)%720!==1||!visible(h,toward,t)||!visible(h,toward,u))continue
    const margin=Math.min(z-h.from,h.to-z,d.arc>=360?Infinity:radius*(d.arc/2-Math.abs(delta(t-d.clock)))*Math.PI/180)
    lines[margin+1e-6<(d.reserve||0)?1:comparison?.checked&&comparison.missing.has(a)?2:0]+='M'+point(t,z)+'L'+point(u,w)
 }
 const color=ink(d.id)
 return <g>
   {selected&&<path d={path} fill="#12c8a9" opacity=".27"/>}
   {lines.map((p,i)=>p&&<g key={i} strokeLinecap="round">
     <path d={p} stroke="#fff" fill="none" strokeWidth={selected?4.6:3.3}/>
     <path d={p} stroke={i===2?'#9735d9':i?'#d92027':color} fill="none" strokeWidth={selected?2.7:1.9}/>
   </g>)}
 </g>
}
type Setup={comparison?:Comparison,d:Design,doc:Doc,trial:HardwareTrial,id:string,part?:PartModel,onPick:(goal:Goal)=>void}
export function HoodViewer({doc,d,trial,id,part,onPick,comparison}:Setup){
 const [angle,set]=useState('three'),[empty,miss]=useState(false),[model,show]=useState(true)
 const left=id.endsWith('L'),sign=outboard(id),h=trial.rows[id].hood!.fit
 const {spec}=h
 const peer=trial.rows[(id.startsWith('cs')?'ss':'cs')+(left?'L':'')]?.hood?.fit
 const pads=peer?[peer,h]:[h]
 const focus=add(h.center,pt(0,0,sign*(h.from+h.to)/2))
 const plane=vec(h.axis+spec.clock)
 const radial:Basis=[mul(Z,-1),perp(plane),plane]
 const basis=angle==='front'?radial:angle==='three'?turn(radial,27*sign,13):turn(radial,-35*sign,-6)
 const size=Math.max(spec.od+6,spec.width*.70)
 const camera={origin:focus,basis,width:Math.max(spec.width+12,size*1.5),height:size,depth:4500}
 const parts=useMemo(()=>{
   const shell=new Shell()
   if(model&&part){
     // Slot and hub datums are identical to the model on the bicycle.
     shell.surface(referenceChunk(atDatum({a:h.axis,start:h.origin,z:d.g.hubWidth/2},part,left),'#9cabbc'))
   }else{
     flangeMesh(shell,h,'#9baabc')
     if(peer&&(Math.hypot(peer.center.x-h.center.x,peer.center.y-h.center.y)>.00001||peer.spec.od!==spec.od))flangeMesh(shell,peer,'#b1bccc')
   }
   return shell.parts()
 },[part,model,trial,id,left,d,doc])
 const markers:Marker[]=pads.flatMap(p=>p.landing?[{at:p.landing.point,ink:ink(p.spec.id),text:letter(p.spec.id),dx:p.spec.id.startsWith('ss')?19:-17,dy:p.spec.id.startsWith('ss')?-19:19}]:[])
 const pick=(o:V,v:V)=>{
    const goal=onHood(h,o,v)
    miss(!goal)
    if(goal)onPick(goal)
 }
 const hit=h.landing
 return <div className="hoodView">
    <div className="hfNav">
       <Segment label="View of hood" value={angle} onChange={set} options={[['front','Face on'],['three','Outer'],['inside','Inner']]}/>
       <span className="grow"/>
       {part&&<Switch label="Show model" value={model} set={show}/>}
       <b style={{color:ink(id)}}>Place {letter(id)}</b>
    </div>
    <div className="hoodModel">
      <Viewer label="Place stay on hood" parts={parts} camera={camera} orientation={id+angle} onSurface={pick}
        overlay={(project,w,h,scale,basis)=>pads.map(p=><ProjectedPad key={p.spec.id} h={p} view={project} toward={basis[2]} selected={p.spec.id===id} comparison={p.spec.id===id?comparison:undefined}/>)} markers={markers}/>
    </div>
    <div className="hfSub">
      {hit&&<b>{compact(Math.abs(hit.angle),2)}° {hit.angle<0?'down':'up'} · {compact(Math.abs(hit.out),2)} mm {hit.out<0?'inboard':'outboard'}</b>}
      <span>{empty?'Click the green surface. Rotate to expose the other side.':'Green marks the selectable radius. Red marks an edge violation.'}</span>
    </div>
    <small>{comparison?'Purple marks samples without a nearby face. Only the selected outline is compared with the model.':'Pick on the measured cylinder. Check any slots, pockets or other interruptions separately.'}</small>
 </div>
}

export function TrialModel({doc,d,part,id}:{doc:Doc,d:Design,part:PartModel,id:string}){
 const [frame,set]=useState<Scene>()
 const [error,fail]=useState('')
 useEffect(()=>{
    let live=true
    fail('')
    const file={...doc,design:d}
    solveDesign(file).then(s=>{if(live)set({doc:file,s})}).catch(e=>{if(live)fail(errorText(e))})
    return()=>{live=false}
 },[doc,d])
 if(error)return <Hint warning>{error}</Hint>
 if(!frame)return <div className="pending">Fitting the stays…</div>
 return <div className="hfTrial"><ModelView scene={frame} part={part} handLeft={id.endsWith('L')}/></div>
}
