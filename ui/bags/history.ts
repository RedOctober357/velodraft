import {useReducer,useRef} from 'react'
import type {Bag,BagAssets} from '../bagModel'
import type {Mount,Scene} from '../types'
import type {Details,Update} from './panelMath'
import {maxBags,movePreset,symmetric} from './panelMath'

type Draft={rows:Bag[],mounts:Mount[],assets:BagAssets,index:number,details:Details[]}
type History={current:Draft,past:Draft[],future:Draft[],tag?:string,time?:number}
type Action={run:(d:Draft)=>Draft,tag?:string,time:number}|{step:'undo'|'redo'}
const details=(q:Bag,open=false):Details=>({point:0,open,mirror:q.kind==='handlebar'&&symmetric(q.points??[])})
function initial(scene:Scene):History{
 const rows=scene.s.bags?.map(p=>p.spec)??scene.doc.design.bags??[]
 const mounts=scene.s.mounts?.map(p=>p.spec)??scene.doc.design.mounts
 const current={rows,index:0,mounts,assets:scene.doc.drawing.bagAssets??{},details:rows.map(q=>details(q))}
 return {current,past:[],future:[]}
}
// Geometry, images and staged boss insertions travel together on undo.
// Selection and tool changes alone never consume a history entry.
function reducer(state:History,action:Action):History{
 const {current,past,future}=state
 if('step' in action){
   if(action.step==='undo')return past.length?{current:past.at(-1)!,past:past.slice(0,-1),future:[current,...future]}:state
   return future.length?{current:future[0],past:[...past,current],future:future.slice(1)}:state
 }
 const next=action.run(current)
 if(next===current)return state
 if(next.rows===current.rows&&next.mounts===current.mounts&&next.assets===current.assets)
    return {current:next,past,future}
 const {tag,time}=action
 const merge=!!tag&&tag===state.tag&&(tag.startsWith('drag:')||time-(state.time??0)<650)
 return {current:next,tag,time,past:merge?past:[...past.slice(-63),current],future:[]}
}
export function activeAssets(rows:Bag[],assets:BagAssets){
 const used=new Set(rows.map(q=>q.finish?.print?.asset).filter(Boolean))
 return Object.fromEntries(Object.entries(assets).filter(([key])=>used.has(key)))
}
export function useLayout(scene:Scene){
 const [history,dispatch]=useReducer(reducer,scene,initial)
 const apply=(run:(d:Draft)=>Draft,tag?:string)=>dispatch({run,tag,time:Date.now()})
 const {current,past,future}=history
 // Undo is bounded. Reaching its oldest remaining entry need not mean
 // the layout is back at the original project state.
 const opened=useRef(current).current
 const dirty=current.rows!==opened.rows||current.assets!==opened.assets||current.mounts!==opened.mounts
 const {rows,index,details:flags}=current
 const pick=(i:number)=>apply(d=>i>=0&&i<d.rows.length?{...d,index:i}:d)
 const change=(i:number,patch:Partial<Bag>,meta?:Partial<Details>,tag?:string)=>apply(d=>{
    if(!d.rows[i])return d
    const values=movePreset(scene,d.rows[i],patch)
    const update=Object.entries(values).some(([k,v])=>d.rows[i][k as keyof Bag]!==v)
    if(!meta&&!update)return d
    return {...d,
       rows:update?d.rows.map((q,j)=>i===j?{...q,...values}:q):d.rows,
       details:meta?d.details.map((r,j)=>i===j?{...r,...meta}:r):d.details}
 },tag)
 const update:Update=(patch,meta,tag)=>{
    // Group continuous input within one bag. A zipper dialog commit or an
    // attachment add, remove or reset is always a separate undo step.
    const prior=rows[index]?.attachments
    if(patch.attachments&&prior&&patch.attachments.length===prior.length){
       const j=patch.attachments.findIndex((a,j)=>a.color!==prior[j].color)
       if(j>=0)tag='attachment-color:'+j
    }
    if('finish' in patch)tag='finish'
    change(index,patch,meta,tag?tag+':'+index:undefined)
 }
 const add=(bag:Bag,assets?:BagAssets,open=false)=>apply(d=>d.rows.length>=maxBags?d:{
    ...d,rows:[...d.rows,bag],index:d.rows.length,details:[...d.details,details(bag,open)],
    assets:assets?{...d.assets,...assets}:d.assets
 })
 const remove=()=>apply(d=>({...d,index:Math.max(0,index-1),rows:d.rows.filter((_,i)=>i!==index),details:d.details.filter((_,i)=>i!==index)}))
 const setAssets=(assets:BagAssets)=>apply(d=>({...d,assets}),'finish:'+index)
 const setMounts=(mounts:Mount[])=>apply(d=>({...d,mounts}))
 return {...current,dirty,firstMounts:opened.mounts,q:rows[index],selection:flags[index],canUndo:!!past.length,canRedo:!!future.length,
   add,remove,update,change,pick,setAssets,setMounts,
   undo:()=>dispatch({step:'undo'}),redo:()=>dispatch({step:'redo'})}
}
