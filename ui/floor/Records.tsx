import React,{useMemo,useState} from 'react'
import {Check,Copy,FileDown,Save,TriangleAlert} from 'lucide-react'
import {Button} from '../Controls'
import {useV} from '../studio'
import {journal,uid} from '../bench'
import {saveOutput} from '../bridge'
import {csv} from '../output/csv'
import {qrArt} from './qr'
import {num,readingTargets,tubeName} from './wire'
import type {Card,FloorReading,Issued} from './cards'

const delta=(d:number,n:number)=>(+d.toFixed(n)>0?'+':'')+num(d,n)
const day=(t:string)=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})
const title=(key:string)=>tubeName(key.split('.')[0])+' · '+key.split('.')[1].replace('bend','Bend ')
export function Phone({card}:{card:Card}){
 const link=card.link||''
 const art=useMemo(()=>link&&qrArt(link),[link])
 const [copied,set]=useState(false)
 const copy=async()=>{
    try{await navigator.clipboard.writeText(link);set(true)}
    catch{document.querySelector<HTMLInputElement>('.flPhone input')?.select()}
 }
 if(!art)return null
 return <div className="flPhone">
  <p>Scan with your camera to open this step.</p>
  <svg role="img" aria-label="Setup QR code" viewBox={'0 0 '+art.size+' '+art.size} shapeRendering="crispEdges">
   <rect width={art.size} height={art.size} fill="white"/><path d={art.path} fill="black"/>
  </svg>
  <b>{card.code}</b>
  <p>Match both codes before use. A phone card is a fixed copy and will not update.</p>
  <div><input value={link} aria-label="Phone card link" readOnly onFocus={e=>e.target.select()}/><Button icon={copied?Check:Copy} onClick={copy}>{copied?'Copied':'Copy'}</Button></div>
  <small>Anyone with the link can read these settings. Opening the viewer needs internet. The link leaves out names, notes and files.</small>
 </div>
}
export function Review({changed,pick}:{changed:Issued[],pick:(key:string)=>void}){
 return <div className="flReview"><p>Compare with the last cards exported for this file on this PC. Retire old printouts and phone copies.</p>
  {changed.length?changed.map(r=><button key={r.card} onClick={()=>pick(r.card)}><TriangleAlert size={18}/><span><b>{title(r.card)}</b><small>{r.code} · {day(r.at)}</small></span></button>):<b>No changed cards on file</b>}
  <small>Only the most recent export of each step is tracked. If a step has disappeared, the previous code no longer applies.</small>
 </div>
}
export function RecordPanel({project,card,all}:{project:string,card:Card,all:Card[]}){
 const v=useV(),book=journal(v.prefs),logs=book.floor||[]
 const [index,select]=useState(0),[actual,set]=useState(''),[note,annotate]=useState('')
 const [allRows,toggle]=useState(false)
 const readings=logs.filter(r=>r.project===project),rows=allRows?readings:readings.filter(r=>r.card===card.key)
 const current=(r:FloorReading)=>all.some(a=>a.key===r.card&&a.code===r.code&&!a.held)
 const list=card.data?readingTargets(card.data):[],target=list[index]
 const input=actual.replace(',','.').trim()
 const valid=!!target&&/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(input)&&+input<=(target.unit==='°'?360:100000)
 const expected=target?+target.value.toFixed(target.digits):0
 const result=valid?delta(+input-expected,target.digits)+' '+target.unit:'—'
 const full=logs.length>=10000
 function log(){
   if(!valid||full||!project||!target||!card.data)return
   const record:FloorReading={key:uid(),project,at:new Date().toISOString(),card:card.key,code:card.code,
     label:target.name,unit:target.unit,target:expected,actual:+input,note:note.trim()}
   v.pref({book:{...book,floor:[record,...logs]}})
   set('');annotate('')
 }
 const download=async()=>{
   try{
    const file=csv({title:'Shop readings',columns:['Time','Step','Reference','Status','Measurement','Target','Actual','Actual minus target','Unit','Note'],
     rows:readings.map(r=>[r.at,title(r.card),r.code,current(r)?'Match':'Previous',r.label,r.target,r.actual,r.actual-r.target,r.unit,r.note])})
    if(await saveOutput(v.doc.name+' Shop readings','csv',file))v.say('Readings saved','ok')
   }catch(e){v.problem(e)}
 }
 return <div className="flRecords">
  {target&&<form onSubmit={e=>{e.preventDefault();log()}}>
    <label>Compare to drawing<select value={index} onChange={e=>{select(+e.target.value);set('')}}>{list.map((m,i)=><option value={i} key={i}>{m.name} · {num(m.value,m.digits)} {m.unit}</option>)}</select></label>
    <div><label>Actual ({target.unit})<input type="text" maxLength={14} inputMode="decimal" value={actual} autoComplete="off" placeholder="Measured" onChange={e=>set(e.target.value)}/></label>
     <div>Difference<output aria-live="polite">{result}</output></div></div>
    <small>{actual&&!valid?'Enter a positive value or zero in the units shown.':'Actual minus displayed target. No tolerance assumed.'}</small>
    {project?<><label>Note (optional)<input type="text" value={note} maxLength={280} onChange={e=>annotate(e.target.value)}/></label>
     <Button type="submit" icon={Check} kind="primary" disabled={full||!valid}>Record measurement</Button>
     {full&&<small>The log is full. Export the readings to CSV.</small>}
     <small>Stored with workshop settings on this PC. Measurements never change the design.</small></>:
      <><small>Save the bike file to keep a measurement log.</small><Button type="button" icon={Save} onClick={()=>v.save()}>Save bike</Button></>}
   </form>}
   {!!readings.length&&<>
    <div className="flLogHeader"><b>Log · {rows.length}</b><button type="button" onClick={()=>toggle(!allRows)}>{allRows?'This step':'All steps ('+readings.length+')'}</button></div>
    {rows.slice(0,50).map(r=><div className="flRecord" key={r.key}><span>{title(r.card)} · {day(r.at)}</span>
      <b>{r.label} · {r.actual} {r.unit}</b><span>Target {r.target} · {delta(r.actual-r.target,4)} {r.unit}</span>
      <span className={current(r)?'':'flOld'}>{r.code}{!current(r)&&' · Previous setup'}</span>{r.note&&<p>{r.note}</p>}</div>)}
    {rows.length>50&&<small>Showing the last 50. Export for the complete list.</small>}
    <Button icon={FileDown} onClick={download}>Export all readings CSV</Button>
   </>}
 </div>
}
