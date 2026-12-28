import React,{useLayoutEffect,useRef,useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {Button,Hint,NumberBox,Segment,Select} from '../Controls'
import {dist,fmtU,linePath,sub} from '../math'
import {useV} from '../studio'
import type {V} from '../types'
import type {Bag,BagPlan,SideStation} from '../bagModel'
import type {Update} from './panelMath'
import {addLevel,levelRange,maxLevels,minDepth,movedLevel,profileBox,profileName,profiles,storedProfile,type Edge,type Profile} from './sideLevels'
import './SideProfile.css'

export function useSideProfile(q?:Bag){
 const [level,select]=useState(0),[draft,preview]=useState<{bag:Bag,rows:SideStation[]}>()
 useLayoutEffect(()=>select(0),[q?.points])
 const rows=(draft&&draft.bag===q?draft.rows:q?.sideProfile)??profiles.uniform
 return {rows,index:Math.min(level,rows.length-1),select,preview,dragging:!!draft&&draft.bag===q}
}
export type SideProfileEdit=ReturnType<typeof useSideProfile>
type Shared={q:Bag,edit:SideProfileEdit,update:Update}
type InspectorProps=Shared&{plan?:BagPlan,ready:boolean,open:boolean}
export function SideProfile({q,edit,plan,ready,open,update}:InspectorProps){
 const {unit,digits}=useV().prefs
 const box=profileBox(plan,q.width)
 if(open)return <Hint>Close the front outline in Shape before editing the side profile.</Hint>
 if(!q.enabled)return <Hint>Enable this bag to edit its side profile.</Hint>
 if(q.kind!=='handlebar'||!box)return <Hint>Check the front outline to set the side profile height.</Hint>
 const {index:i,rows,select,dragging}=edit,s=rows[i],last=rows.length-1
 const shape=profileName(rows),[low,high]=levelRange(rows,i),insert=addLevel(rows,i)
 const change=(next:SideStation[]|undefined,index=i)=>{
   if(dragging||next===rows)return
   select(index)
   update({sideProfile:storedProfile(next)})
 }
 const preset=(name:Profile)=>{
    if(name===shape)return
    if(name==='custom'){if(insert)change(insert.rows,insert.index)}
    else change(name==='uniform'?undefined:profiles[name].map(p=>({...p})),0)
 }
 const depths=rows.map(r=>(r.front-r.back)*q.width),min=Math.min(...depths),max=Math.max(...depths)
 const length=(mm:number)=>fmtU(mm,unit,digits)+' '+unit
 return <>
   <span className="bagGroupHead">Side profile</span>
   <Segment label="Side profile shape" className="sidePresets" value={shape} onChange={preset}
     options={[['uniform','Uniform'],['taper','Taper'],['lid','Sloped lid'],['custom','Custom']]}/>
   <p className="bagGuide">Drag either edge in Side view. Middle levels also move up and down. Esc cancels a drag.</p>
   <NumberBox label="Nominal depth" min={10} max={1000} v={q.width} set={width=>update({width})} disabled={dragging}/>
   <p className="bagGuide">Scales the entire profile. Actual depth {length(min)}{max-min>1e-6?' to '+length(max):''}.</p>
   <div className="bagFieldGroup">
     <Select label="Profile level" value={String(i)} set={n=>select(+n)} options={rows.map((r,j)=>[String(j),
       j+1+' · '+(!j?'Bottom':j===last?'Top':length(r.level*box.height)+' up')])}/>
     <div className="sideActions">
       <Button icon={Plus} disabled={!ready||dragging||!insert} onClick={()=>insert&&change(insert.rows,insert.index)}>Add level</Button>
       <Button icon={Trash2} disabled={!ready||dragging||!i||i===last} onClick={()=>change(rows.filter((_,j)=>j!==i),i-1)}>Remove level</Button>
     </div>
     <NumberBox label="Height from bottom" v={s.level*box.height} min={low*box.height} max={high*box.height} disabled={dragging||low>=high}
       set={n=>change(movedLevel(rows,i,'front',s.front,n/box.height))}/>
     <NumberBox label="Rear inset" v={s.back*box.width} min={0} max={(s.front-minDepth)*box.width} disabled={dragging}
       set={n=>change(movedLevel(rows,i,'back',n/box.width))}/>
     <NumberBox label="Depth at level" v={(s.front-s.back)*box.width} min={minDepth*box.width} max={(1-s.back)*box.width} disabled={dragging}
       set={n=>change(movedLevel(rows,i,'front',s.back+n/box.width))}/>
     <p className="bagGuide">Rear inset moves the back edge forward from the dashed line. Depth moves the front edge. The front outline sets the top and bottom.</p>
     {rows.length>=maxLevels&&<p className="bagGuide">All {maxLevels} levels are in use. Remove a middle level to add another.</p>}
   </div>
 </>
}

type HandleProps=Shared&{plan:BagPlan,project:(v:V)=>V,point:(e:React.PointerEvent)=>V}
type Gesture={id:number,host:SVGGElement,origin:V,rows:SideStation[],index:number,edge:Edge}
export function SideProfileHandles({q,plan,project,point,edit,update}:HandleProps){
 const {unit,digits}=useV().prefs
 const drag=useRef<Gesture|null>(null)
 const {rows,index,preview}=edit
 const box=profileBox(plan,q.width)
 const cancel=()=>{
   const g=drag.current
   if(!g)return
   drag.current=null
   preview(undefined)
   if(g.host.hasPointerCapture(g.id))g.host.releasePointerCapture(g.id)
 }
 useLayoutEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     if(!drag.current||e.key!=='Escape')return
     e.preventDefault();e.stopImmediatePropagation();cancel()
   }
   window.addEventListener('keydown',key,true)
   window.addEventListener('blur',cancel)
   return ()=>{window.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancel);cancel()}
 },[q,plan])
 if(!box||!q.enabled||q.kind!=='handlebar')return null
 const at=(s:SideStation,edge:Edge)=>project(box.at(s[edge],s.level))
 const handles=rows.flatMap((s,i)=>(['back','front'] as const).map(edge=>({i,edge,v:at(s,edge),active:i===index})))
 const begin=(e:React.PointerEvent<SVGGElement>)=>{
   if(e.button||e.shiftKey||!e.isPrimary||drag.current)return
   e.stopPropagation();e.preventDefault()
   e.currentTarget.ownerSVGElement?.focus({preventScroll:true})
   // The large hit areas can overlap in Whole bike view and around tight bends.
   const origin=point(e),hit=project(origin)
   const {i,edge}=handles.reduce((a,b)=>dist(b.v,hit)<=dist(a.v,hit)?b:a)
   edit.select(i)
   drag.current={id:e.pointerId,host:e.currentTarget,origin,rows,index:i,edge}
   e.currentTarget.setPointerCapture(e.pointerId)
 }
 const move=(e:React.PointerEvent,finish=false)=>{
   const g=drag.current
   if(!g||g.id!==e.pointerId)return
   e.stopPropagation()
   const d=sub(point(e),g.origin),s=g.rows[g.index]
   const next=movedLevel(g.rows,g.index,g.edge,s[g.edge]+d.x/box.width,s.level+d.y/box.height)
   if(!finish){preview({bag:q,rows:next});return}
   cancel()
   if(next!==g.rows)update({sideProfile:storedProfile(next)})
 }
 const a=project(box.at(0,1)),b=project(box.at(1,0))
 const path=[...rows.map(s=>at(s,'back')),...rows.map(s=>at(s,'front')).reverse()]
 const selected=rows[index],center=project(box.at((selected.back+selected.front)/2,selected.level))
 const label=fmtU((selected.front-selected.back)*box.width,unit,digits)+' '+unit,w=label.length*7.1+16
 return <g className="sideProfileHandles" data-side-profile="" onPointerDown={begin}
    onPointerMove={e=>move(e)} onPointerUp={e=>move(e,true)} onPointerCancel={cancel} onLostPointerCapture={cancel}>
   <g pointerEvents="none">
     <rect x={a.x} y={a.y} width={b.x-a.x} height={b.y-a.y} fill="none" stroke="#456482" strokeDasharray="5 4"/>
     <path d={linePath(path,true)} stroke="#135a94" strokeWidth={2} fill="#2e86cd" fillOpacity={edit.dragging?.24:.08}/>
     {rows.map((s,i)=>{
       const rear=at(s,'back'),front=at(s,'front')
       return <line key={i} x1={rear.x} x2={front.x} y1={rear.y} y2={front.y} stroke={i===index?'#c24a13':'#365675'} strokeWidth={i===index?2:1} strokeDasharray={i===index?undefined:'4 3'}/>
     })}
     <g transform={'translate('+center.x+' '+(center.y+(selected.level>.5?18:-18))+')'}>
       <rect x={-w/2} y={-10} width={w} height={20} rx={5} fill="#182e44"/>
       <text textAnchor="middle" y={4} fontSize={12} fill="white">{label}</text>
     </g>
   </g>
   {handles.sort((a,b)=>Number(a.active)-Number(b.active)).map(({v,i,edge,active})=>
      <g key={i+edge} transform={'translate('+v.x+' '+v.y+')'} data-side-level={i} data-side-edge={edge}
        cursor={!i||i===rows.length-1?'ew-resize':'move'}>
        <title>{'Level '+(i+1)+' · '+(edge==='back'?'Rear':'Front')+' edge'}</title>
        <circle r={12} fill="transparent"/>
        <circle r={active?6:5} fill={active?'#c24a13':'white'} stroke={active?'white':'#135a94'} strokeWidth={2}/>
      </g>)}
 </g>
}
