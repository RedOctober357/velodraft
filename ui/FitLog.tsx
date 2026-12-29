import React,{useEffect,useMemo,useState} from 'react'
import {BookmarkPlus,ChevronDown,Trash2} from 'lucide-react'
import {fileKey,frameKey,stamp,uid} from './bench'
import {Button,IconButton,Select} from './Controls'
import {stages,strategies,type Field,type Session} from './fitStudy'
import {useV} from './studio'

// Measurements belong to one saved file, one drawing state and one set of
// calibrated scales. Store only opaque identifiers and shop inputs locally.
// A recalled study always runs through the current engine again.
export type FitEntry={id:string,bike:string,base:string,at:number,session:Session,policy:string}
function readable(entry:FitEntry,fields:Field[]){
 const s=entry.session
 if(!s||!Object.hasOwn(stages,s.stage)||!Object.hasOwn(strategies,entry.policy)
   ||(s.stage==='complete')!==(entry.policy==='actual')||!Number.isFinite(entry.at))return false
 if(![s.delta,s.freeRear,s.levelDatum].every(v=>typeof v==='boolean')
   ||![s.tolerance,s.angleTolerance].every(n=>Number.isFinite(n)&&n>=.0001)
   ||s.tolerance>5||s.angleTolerance>1||!s.readings||typeof s.readings!=='object')return false
 const readings=Object.entries(s.readings)
 return readings.length>0&&readings.every(([key,n])=>fields.some(f=>f.key===key)&&Number.isFinite(n))
}

export function FitLog({session,policy,invalid,fields,recall}:{
 session:Session,policy:string,invalid:boolean,fields:Field[],recall:(s:Session,policy:string)=>void
}){
 const v=useV(),{doc,path,prefs}=v
 const bike=path?fileKey(doc,path):''
 const base=useMemo(()=>stamp([doc.revision,frameKey(doc),prefs.shop.jig,fields.map(f=>[f.key,f.base])]),[doc,v.s,prefs.shop.jig])
 const records=Array.isArray(prefs.fitEntries)?prefs.fitEntries:[]
 const own=records.filter(e=>bike&&e?.bike===bike&&typeof e.id==='string'&&Number.isFinite(e.at))
 const [open,toggle]=useState(false),[choice,select]=useState(''),[ask,confirm]=useState<'remove'|'replace'>()
 const entry=own.find(e=>e.id===choice)??own.find(e=>e.base===base)??own[0]
 const matches=entry?.base===base
 const count=Object.keys(session.readings).length
 const identical=(e:FitEntry)=>e.base===base&&e.policy===policy&&stamp(e.session)===stamp(session)
 const duplicate=own.some(identical)
 const blocked=!bike||v.dirty||!count||invalid||duplicate
 const problem=!bike||v.dirty?'Save the bike first to link readings to this drawing.':invalid?'Correct invalid entries before saving.':!count?'Enter at least one reading. Partial sets are OK.':duplicate?'This set is already saved on this PC.':'Save this set on this PC. It stays separate from the bike file.'
 useEffect(()=>confirm(undefined),[session,choice,policy,base])
 const save=()=>{
   if(blocked)return
   const record:FitEntry={id:uid(),bike,base,at:Date.now(),session,policy}
   v.pref({fitEntries:[record,...records]})
   select(record.id);toggle(true)
 }
 const load=()=>{
   if(!entry||!matches||!readable(entry,fields))return
   if(count&&!duplicate&&ask!=='replace'){confirm('replace');return}
   confirm(undefined);recall(entry.session,entry.policy)
 }
 const remove=()=>{
   if(!entry)return
   if(ask!=='remove'){confirm('remove');return}
   v.pref({fitEntries:records.filter(e=>e!==entry)})
   confirm(undefined);select('')
 }
 const label=(e:FitEntry)=>{
   const stage=e.session&&Object.hasOwn(stages,e.session.stage)?stages[e.session.stage]:'Unknown'
   const date=new Date(e.at).toLocaleString(undefined,{month:'short',day:'numeric',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
   return stage+' · '+date
 }
 return <div className="ab-log">
   <div className="ab-log-line">
     <button type="button" className="ab-disclose" aria-expanded={open} onClick={()=>{toggle(!open);confirm(undefined)}}>
       Saved sets ({own.length}) <ChevronDown size={14}/>
     </button>
     <Button icon={BookmarkPlus} title={problem} disabled={blocked} onClick={save}>Save readings</Button>
   </div>
   {open&&<>
     <div className="ab-tip">{problem}</div>
     {entry&&<>
       <Select aria="Saved measurement set" value={entry.id} set={select} options={own.map(e=>[e.id,label(e)] as [string,string])}/>
       {ask?<><div role="status" className="ab-tip">{ask==='remove'?'Remove this set from this PC? Current readings will stay.':'Replace the unsaved readings on screen?'}</div>
         <div className="ab-log-line"><Button onClick={()=>confirm(undefined)}>Cancel</Button>
          <Button onClick={ask==='remove'?remove:load}>{ask==='remove'?'Remove set':'Replace readings'}</Button></div></>:
       <div className="ab-log-line">
         {matches&&readable(entry,fields)?<>
           <span className="ab-tip">{strategies[entry.policy]}<br/>{Object.keys(entry.session.readings).length} entered</span>
           <Button disabled={identical(entry)} onClick={load}>Recall set</Button></>:
           <span className="ab-tip" role="status">{matches?'Check saved values.':'Restore the original geometry, revision and jig to recall.'}</span>}
         <IconButton title="Remove saved set" icon={Trash2} onClick={remove}/>
       </div>}
     </>}
   </>}
 </div>
}
