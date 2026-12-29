import React,{useState,useRef,useMemo,useEffect} from 'react'
import {Bookmark,Check,Eye,EyeOff,FileSpreadsheet,Pencil,Ruler,Trash2,X} from 'lucide-react'
import {useV} from '../studio'
import {Button,IconButton} from '../Controls'
import {uid} from '../bench'
import {compactU,clamp} from '../math'
import {saveOutput,errorText} from '../bridge'
import {anchor,measureCsv,checkMeasures,measureLimit,type SavedMeasure,type Measurement} from './dimensions'
import type {Hit,Cut} from './inspection'
import type {Chunk} from './render'
import type {Project} from './Viewer'

type Move=(m:SavedMeasure,change:Partial<SavedMeasure>)=>void

function Callout({row,project,w,h,text,update,open,active}:{row:Measurement,project:Project,w:number,h:number,text:string,update:Move,open:()=>void,active:boolean}){
 const {mark:m}=row
 const a=project(row.a),b=project(row.b)
 const drag=useRef<{x:number,y:number}|null>(null)
 const [offset,preview]=useState<{dx:number,dy:number}>()
 if(Math.max(a.x,b.x)<0||Math.max(a.y,b.y)<0||Math.min(a.x,b.x)>w||Math.min(a.y,b.y)>h)return null
 const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2
 const label=m.label.length>22?m.label.slice(0,21)+'…':m.label
 const caption=label+'  ·  '+text
 const width=Math.min(w-16,caption.length*6.65+26)
 const x=clamp(cx+(offset??m).dx,8+width/2,w-8-width/2),y=clamp(cy+(offset??m).dy,17,h-18)
 const stroke=active?'#99401c':'#135279'
 return <g data-dimension={m.id}>
   <path d={'M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'M'+cx+' '+cy+'L'+x+' '+y} fill="none" stroke="white" strokeWidth={4}/>
   <line x1={a.x} x2={b.x} y1={a.y} y2={b.y} stroke={stroke} strokeWidth={1.9}/>
   <line x1={cx} x2={x} y1={cy} y2={y} stroke={stroke} strokeWidth={1.15} strokeDasharray="3 2"/>
   {[a,b].map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={4} fill={stroke} stroke="white" strokeWidth={1.4}/>)}
   <g className="dim-tag" transform={'translate('+x+' '+y+')'} onPointerDown={e=>{
      if(e.button!==0)return
      e.preventDefault();e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={x:e.clientX-x,y:e.clientY-y}
    }} onPointerMove={e=>{
      if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return
      const dx=clamp(e.clientX-drag.current.x-cx,-4096,4096),dy=clamp(e.clientY-drag.current.y-cy,-4096,4096)
      if(offset||Math.hypot(cx+dx-x,cy+dy-y)>3)preview({dx,dy})
    }} onPointerUp={e=>{
      if(!drag.current)return
      if(offset)update(m,offset)
      else open()
      drag.current=null;preview(undefined)
    }} onLostPointerCapture={()=>{drag.current=null;preview(undefined)}}>
     <title>{m.label+' · '+text+' · Drag to move, click to edit'}</title>
     <rect x={-width/2} y={-12} width={width} height={24} rx={6} fill={stroke} stroke="white" strokeWidth={1.5}/>
     <text y={4} textAnchor="middle" fill="white" fontSize={11.5} fontWeight={620} textLength={width-21} lengthAdjust="spacingAndGlyphs">{caption}</text>
   </g>
 </g>
}

const safe=(s:string)=>s.replace(/[\x00-\x1f\x7f-\x9f]/g,'').trim().slice(0,80)
const none:SavedMeasure[]=[]

export function useDimensions(parts:Chunk[],enabled:boolean,isolated:string,cut:Cut|undefined,hits:Hit[],restart:()=>void){
 const v=useV(),{unit,digits}=v.prefs
 const marks=v.doc.drawing.dimensions3d??none
 const [expanded,toggle]=useState(false),[active,choose]=useState(''),[replacing,replace]=useState('')
 const [rename,edit]=useState(''),[title,name]=useState(''),[draft,caption]=useState('')
 const rows=useMemo(()=>enabled?checkMeasures(marks,parts,isolated,cut):[],[marks,parts,isolated,cut?.axis,cut?.station,cut?.reverse,enabled])
 const old=marks.find(m=>m.id===replacing)
 const format=(value:number)=>compactU(value,unit,digits)+' '+unit
 const show=(m:SavedMeasure)=>{toggle(true);choose(m.id)}
 useEffect(()=>{if(!enabled){toggle(false);edit('');replace('');caption('');choose('')}},[enabled])
 useEffect(()=>{if(!marks.some(m=>m.id===replacing))replace('')},[marks])
 const set=(dimensions3d:SavedMeasure[])=>v.draw({dimensions3d:dimensions3d.length?dimensions3d:undefined})
 const update:Move=(m,p)=>set(marks.map(d=>d.id===m.id?{...d,...p}:d))
 const add=()=>{
   if(hits.length!==2||(!old&&marks.length>=measureLimit))return
   const m={id:old?.id??uid(),label:safe(draft)||old?.label||'Dimension '+(marks.length+1),hidden:false,
     a:anchor(hits[0]),b:anchor(hits[1]),dx:old?.dx??0,dy:old?.dy??(-40-29*(marks.length%3))}
   if(old)update(old,m);else set([...marks,m])
   replace('');caption('');restart();show(m)
 }
 const exportList=async()=>{
   try{
     if(await saveOutput(v.doc.name+' 3D dimensions','csv',measureCsv(rows)))v.say('Saved 3D dimensions','ok')
   }catch(e){v.say(errorText(e),'error')}
 }
 const review=rows.filter(r=>r.status==='Recheck surface'||r.status==='Part unavailable').length
 const tools=<Button icon={Bookmark} aria-label="Saved dimensions" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>
   Saved ({marks.length}){review>0&&<span className="dim-warning">· {review} to check</span>}
 </Button>
 const save=hits.length===2?<div className="dim-save">
    <input aria-label="Dimension label" maxLength={80} placeholder={old?.label||'Name this dimension'} value={draft} onChange={e=>caption(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')add()}}/>
    <Button kind="primary" icon={Check} disabled={!old&&marks.length>=measureLimit} onClick={add}>{old?'Replace picks':marks.length>=measureLimit?'64 saved':'Save dimension'}</Button>
    {old&&<Button onClick={()=>{replace('');caption('');restart()}}>Cancel</Button>}
  </div>:old?<Button onClick={()=>{replace('');caption('');restart()}}>Cancel replacing {old.label}</Button>:null
 const list=enabled&&expanded&&<aside className="dim-list" aria-label="Dimension notes">
   <header><b>3D dimensions</b><span className="grow"/>
     <IconButton icon={FileSpreadsheet} title="Export dimensions CSV" disabled={!rows.length} onClick={exportList}/>
     <IconButton icon={X} title="Close dimensions" onClick={()=>toggle(false)}/>
   </header>
   <p>{!rows.length?'Choose Measure and click two surfaces. Enter a name and save the dimension.':'Drag labels on the bike. Values are saved with the drawing.'}</p>
   {rows.map(({mark:m,status,length,delta})=><article key={m.id} className={active===m.id?'selected':''} onClick={()=>choose(m.id)}>
    {rename===m.id?<form onSubmit={e=>{e.preventDefault();if(safe(title)){update(m,{label:safe(title)});edit('')}}}>
      <input autoFocus value={title} aria-label="Rename dimension" maxLength={80} onChange={e=>name(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')edit('')}}/>
      <IconButton icon={Check} type="submit" title="Apply name" disabled={!safe(title)}/><IconButton icon={X} title="Cancel rename" onClick={()=>edit('')}/>
    </form>:<header><b>{m.label}</b><span>{status==='Current'?'':'Saved '}{format(length)}</span></header>}
    <small>{m.a.part} → {m.b.part}</small>
    <small>ΔX {format(delta.x)} · ΔY {format(delta.y)} · ΔZ {format(delta.z)}</small>
    <footer><span className={['Recheck surface','Part unavailable'].includes(status)?'dim-warning':''}>{status==='Current'&&m.hidden?'Hidden':status}</span>
      <IconButton icon={m.hidden?Eye:EyeOff} title={(m.hidden?'Show ':'Hide ')+m.label} onClick={()=>update(m,{hidden:!m.hidden})}/>
      <IconButton icon={Pencil} title={'Rename '+m.label} onClick={()=>{edit(m.id);name(m.label)}}/>
      <IconButton icon={Ruler} title={'Remeasure '+m.label} onClick={()=>{caption('');replace(m.id);restart();toggle(false)}}/>
      <IconButton icon={Trash2} title={'Remove '+m.label} onClick={()=>set(marks.filter(d=>d.id!==m.id))}/>
    </footer>
    {status==='Recheck surface'&&<p>Return to the saved pose or pick both points again.</p>}
    {status==='Part unavailable'&&<p>Show both parts to check this measurement.</p>}
   </article>)}
 </aside>
 const overlay=(project:Project,w:number,h:number)=>rows.map(r=>r.status==='Current'&&!r.mark.hidden&&
   <Callout key={r.mark.id} row={r} project={project} w={w} h={h} text={format(r.length)} update={update} open={()=>show(r.mark)} active={r.mark.id===active}/>)
 return {tools,save,list,overlay}
}
