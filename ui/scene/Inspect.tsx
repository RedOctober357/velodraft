import React,{useMemo,useEffect,useState,useRef} from 'react'
import {CircleDot,Eye,Focus,MousePointer2,Pencil,Ruler,Scissors,Undo2,X} from 'lucide-react'
import {IconButton,Button,Select,Segment,NumberBox} from '../Controls'
import {lines} from '../cables/paths'
import {shopName,type V} from '../types'
import {compactU,dist,sub,clamp,pt} from '../math'
import {useV,type Studio} from '../studio'
import type {Chunk} from './render'
import type {Project} from './Viewer'
import {axes,coord,hitSurface,limits,type Hit,type Cut} from './inspection'
import {useDimensions} from './DimensionNotes'
import './inspect.css'

function edit(v:Studio,part:string,ids:string[]){
 const [group,name]=part.split(' / ')
 const id=ids.find(k=>part===(k.startsWith('f')?'Fork':'Frame')+' / '+shopName(k))
 if(id){v.pick(id);return}
 if(group==='Cables'){
   const service=lines.find(([,label])=>label===name)?.[0]
   if(service)v.setSub('cable/'+service)
   v.go('Cable routing');return
 }
 if(group==='Mounts'&&/ · (guide|port|boss)$/.test(name)){
   v.inspect('Parts');v.setTopic('Cable guides');return
 }
 if(group==='Suspension'){v.go('Suspension');return}
 if(group==='Bags'){v.go('Frame Bags');return}
 if(group==='Rear hardware'||group==='Custom hardware'){v.inspect(name?.startsWith('Yoke')?'Yokes':'Dropouts');return}
 if(group==='Front wheel'||group==='Rear wheel'){v.inspect('Wheels');v.setTopic(group==='Front wheel'?'Front':'Rear');return}
 const target=group==='Cockpit'?name==='Headset'?'Headset':'Cockpit':
   group==='Seating'?name?.startsWith('Saddle')?'Saddle':'Seatpost':
   group==='Fork'?'Fork':group==='Brakes'?'Brakes':group==='Drivetrain'?'Drivetrain':'Cargo'
 v.inspect('Parts');v.setTopic(target)
}

export function useInspect(parts:Chunk[],ids:string[],enabled:boolean,stop:()=>void){
 const v=useV(),{unit,digits}=v.prefs
 const [mode,tool]=useState('select'),[part,select]=useState(''),[only,solo]=useState('')
 const [points,set]=useState<Hit[]>([]),[cut,clip]=useState<Cut>()
 const names=useMemo(()=>[...new Set(parts.map(p=>p.component||'Model'))].sort(),[parts])
 const chosen=enabled&&names.includes(part)?part:''
 const isolated=enabled&&names.includes(only)?only:''
 const shown=useMemo(()=>isolated?parts.filter(p=>(p.component||'Model')===isolated):parts,[parts,isolated])
 const axis=cut?.axis??0
 const bounds=useMemo(()=>[0,1,2].map(i=>enabled?limits(shown,i):[-1,1]),[shown,enabled])
 const [lo,hi]=bounds[axis]
 const drag=useRef<{x:number,y:number,stepX:number,stepY:number,start:number}|undefined>(undefined)
 const plane=enabled&&cut?{...cut,station:clamp(cut.station,lo,hi)}:undefined
 const dimensions=useDimensions(parts,enabled,isolated,plane,points,()=>{tool('measure');set([])})
 const fmt=(n:number)=>compactU(n,unit,digits)
 // A point belongs to the mesh and pose that produced it. A camera
 // change alone does not move that mesh.
 useEffect(()=>{set([])},[parts,enabled,isolated])
 useEffect(()=>{
   if(!enabled){solo('');clip(undefined);select('');tool('select')}
   else if(only&&!names.includes(only)){solo('');clip(undefined)}
   if(part&&!names.includes(part))select('')
 },[names,enabled])
 const start=(axis:Cut['axis'])=>{
    const [a,b]=bounds[axis]
    clip({axis,station:clamp(0,a,b)===a||clamp(0,a,b)===b?(a+b)/2:0,reverse:!!cut?.reverse});set([])
 }
 const onSurface=(origin:V,toward:V)=>{
   const hit=hitSurface(shown,origin,toward,plane)
   if(!hit){if(mode==='select'&&!isolated)select('');return}
   if(mode==='measure')set(old=>old.length===1?[old[0],hit]:[hit])
   else select(hit.part)
 }
 const overlay=(project:Project,w:number,h:number)=>{
    if(!enabled)return null
    const [a,b]=(mode==='measure'?points:[]).map(p=>project(p.at))
    const center=bounds.map(([l,r],i)=>i===axis?plane?.station??0:(l+r)/2)
    const at=project(pt(center[0],center[1],center[2]))
    center[axis]++
    const dir=sub(project(pt(center[0],center[1],center[2])),at)
    const den=dir.x**2+dir.y**2
    return <g className="probe-marks">
      {dimensions.overlay(project,w,h)}
      {plane&&den>.002&&<g className="probe-handle" data-section-handle="" transform={'translate('+clamp(at.x,32,w-32)+' '+clamp(at.y,32,h-32)+') rotate('+Math.atan2(dir.y,dir.x)*180/Math.PI+')'}
        onPointerDown={e=>{
         e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)
         drag.current={x:e.clientX,y:e.clientY,stepX:dir.x/den,stepY:dir.y/den,start:plane.station}
        }}
        onPointerMove={e=>{
          const d=drag.current
          if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
          clip({...plane,station:clamp(d.start+(e.clientX-d.x)*d.stepX+(e.clientY-d.y)*d.stepY,lo,hi)});set([])
        }}
        onLostPointerCapture={()=>drag.current=undefined}>
        <title>Drag the section plane</title>
        <rect x={-23} y={-11} width={46} height={22} rx={11} fill="#bd4e18" stroke="white" strokeWidth={1.5}/>
        <path d="M-15 0H15M-10 -5L-15 0L-10 5M10 -5L15 0L10 5" stroke="white" strokeWidth={1.7} fill="none"/>
      </g>}
      {b&&<><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="white" strokeWidth={4}/><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#1360b0" strokeWidth={2} strokeDasharray="6 3"/></>}
      {mode==='measure'&&points.map((p,i)=>{
       const at=project(p.at)
       return <g key={i}><circle cx={at.x} cy={at.y} r={5} fill="#1674d1" stroke="#fff" strokeWidth={2}/>
         <text x={clamp(at.x+8,5,w-15)} y={clamp(at.y-9,13,h-5)} fill="#0a4d9c" stroke="#fff" strokeWidth={3} paintOrder="stroke" fontWeight={700}>{i?'B':'A'}</text>
       </g>
      })}
    </g>
 }
 const delta=points.length===2?sub(points[1].at,points[0].at):null
 const toggle=()=>{solo(isolated?'':chosen);clip(undefined);set([])}
 const row=enabled&&<section className="probe" aria-label="Model inspection">
   <div className="probe-bar">
    <Segment label="Inspection mode" value={mode} onChange={m=>{tool(m);set([])}} options={[[ 'select','Pick part',MousePointer2],['measure','Measure',Ruler]]}/>
    {mode==='select'&&<>
      <div className="probe-part"><Select aria="Selected part" value={chosen} options={['',...names].map(k=>[k,k||'Click a part in 3D'] as const)} set={name=>{select(name);if(isolated){solo(name);clip(undefined)}}}/></div>
      <Button icon={Pencil} disabled={!chosen} onClick={()=>edit(v,chosen,ids)}>Edit part</Button>
    </>}
    {mode==='measure'&&<>
      <strong>{delta?fmt(dist(points[0].at,points[1].at))+' '+unit:points.length?'Pick point B':'Pick point A'}</strong>
      {delta&&<span className="probe-delta">{axes.map((a,i)=>'Δ'+a+' '+fmt(coord(delta,i))).join('  ·  ')}</span>}
      <IconButton icon={Undo2} title="Clear measurement" disabled={!points.length} onClick={()=>set([])}/>
    </>}
    {(mode==='select'||isolated)&&<Button icon={isolated?Eye:Focus} disabled={!chosen&&!isolated} onClick={toggle}>{isolated?'Show all':'Isolate'}</Button>}
    <span className="grow"/>
    {dimensions.tools}
    <Button icon={Scissors} aria-pressed={!!plane} onClick={()=>{if(plane){clip(undefined);set([])}else start(2)}}>Section</Button>
    <IconButton icon={X} title="Close inspection" onClick={stop}/>
   </div>
   {mode==='measure'&&dimensions.save}
   {plane&&<div className="probe-bar probe-cut">
     <Segment label="Section axis" value={axes[axis]} options={[[ 'X','X'],['Y','Y'],['Z','Z']]} onChange={a=>start(axes.indexOf(a) as Cut['axis'])}/>
     <span>{['Fore / aft','Vertical','Side to side'][axis]}</span>
     <input aria-label="Section position" type="range" min={lo} max={hi} step="any" value={plane.station} onChange={e=>{clip({...plane,station:+e.target.value});set([])}}/>
     <NumberBox label="Plane" v={plane.station} min={lo} max={hi} set={station=>{clip({...plane,station});set([])}}/>
     <Button onClick={()=>{clip({...plane,reverse:!plane.reverse});set([])}}>Flip side</Button>
   </div>}
   <div className="probe-note"><CircleDot size={13}/>{mode==='measure'?points.length?points.map((p,i)=>(i?'B':'A')+' · '+p.part).join('   /   '):'Click two visible surfaces. Drag to orbit between picks.':'Click a visible surface to select its part.'} <span>{mode==='measure'?'Mesh distance · illustrative components':'Labels stay out of 3D exports'}{plane?' · Open section':''}</span></div>
 </section>
 return {shown,row,notes:dimensions.list,isolated,chosen,clip:plane,overlay,onSurface:enabled?onSurface:undefined}
}
