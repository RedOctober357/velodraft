import React,{useMemo,useState} from 'react'
import {ArrowLeft,ArrowUpRight,FileDown,Search,Table2,ClipboardCheck,TriangleAlert,Info,BookOpen} from 'lucide-react'
import type {Card} from './Projects'
import {ModalBox,Button,Hint} from './Controls'
import {useV} from './studio'
import {fmt,compact} from './math'
import {pairReasons,pairFlagText,categories,files,included,reviewCSV,primary,action,topic,Result,status,gapText,title} from './review'
import {saveOutput} from './bridge'
import {reviewSheets} from './print/review'
import {pdfFile} from './print/pdf'
import {shortName} from './types'

const nameOf=(c:Card)=>c.relative.split(/[\\/]/).at(-1)||c.name
const pathOf=(c:Card)=>c.relative.slice(0,-nameOf(c).length).replace(/[\\/]$/,'')||c.name
export function Review({list,name,back,chosen,pick}:{list:Card[],name:string,back:()=>void,chosen:string,pick:(s:string)=>void}){
 const v=useV()
 const [mode,choose]=useState('all'),[q,search]=useState(''),[busy,lock]=useState(false)
 const [active,set]=useState(chosen),[reason,filter]=useState('')
 const base=useMemo(()=>files(list),[list])
 const shown=useMemo(()=>base.filter(r=>(r.c.name+' '+r.c.relative+' '+r.items.map(i=>i.text+' '+action(i)).join(' ')).toLowerCase().includes(q.toLowerCase().trim())),[base,q])
 const match=(r:Result,key:string)=>!key||r.c.review?.pairFlags?.some(f=>f.reason===key)
 const filtered=shown.filter(r=>match(r,reason))
 const hits=filtered.filter(r=>included(r,mode))
 const label=Object.entries(pairReasons).find(([k])=>k===reason)?.[1]
 const chosenRow=hits.find(r=>r.c.path===active)??hits[0]
 const c=chosenRow?.c,r=c?.review
 const ready=!!chosenRow&&!chosenRow.c.error
 const display=chosenRow?[...chosenRow.items].sort((a,b)=>Number(topic(b)===mode)-Number(topic(a)===mode)):[]
 const save=async(pdf:boolean)=>{
    if(!hits.length||busy)return
    lock(true)
    try{
      const title='Workshop review - '+name+' - '+hits.length+(hits.length===1?' design':' designs')
      const out=pdf?await saveOutput(title,'pdf',await pdfFile(reviewSheets({...v.data,print:v.prefs.print,shop:v.prefs.shop},hits,mode,name,label),{...v.doc,name,revision:'Folder'},'Workshop review')):
        await saveOutput(title,'csv',reviewCSV(hits))
      if(out)v.say('Saved '+hits.length+(hits.length>1?' design reviews.':' design review.'),'ok')
    }catch(e){v.problem(e)}finally{lock(false)}
 }
 const select=(n:Result)=>{set(n.c.path);pick(n.c.path)}
 const go=()=>{if(ready)void v.open(c.path,false,true)}
 return <ModalBox extra="reviewPane" title="Workshop review" tag={'Design folder  /  '+name} foot={<>
  <Button icon={ArrowLeft} onClick={back}>Designs</Button>
  <Button icon={FileDown} disabled={busy||!hits.length} onClick={()=>save(true)}>Review PDF</Button>
  <Button icon={Table2} disabled={busy||!hits.length} onClick={()=>save(false)}>Review CSV</Button>
  <span className="grow"/>
  <span className="minor">Export includes {hits.length} {hits.length===1?'file':'files'}</span>
  <Button icon={ArrowUpRight} kind="primary" disabled={!ready||busy} onClick={go}>Open & check</Button>
 </>}>
 <div className="reviewCounts" role="group" aria-label="Review category">
 {categories.map(([k,label])=>{
   const count=filtered.filter(row=>included(row,k)).length
   return <button key={k} aria-label={label} onClick={()=>{choose(k);set('')}} aria-pressed={mode===k}>
    <span>{label}</span><strong className={k==='holds'&&count?'red':''}>{count}</strong></button>
 })}
 </div>
 <div className="reviewBody">
  <div className="reviewFilePanel">
   <div className="reviewTools">
    <label className="folderSearch"><Search size={16}/><input type="search" placeholder="Search files or findings…" aria-label="Search files or findings" value={q} onChange={e=>{search(e.target.value);set('')}}/></label>
    <span>{hits.length} of {base.length} · {title(mode)}</span>
   </div>
   <div className="reviewTools pairFilter">
    <label htmlFor="pairFilter">Stay checks</label>
    <select id="pairFilter" value={reason} onChange={e=>{filter(e.target.value);set('')}}>
      <option value="">All causes</option>{Object.entries(pairReasons).map(([id,name])=><option key={id} value={id}>{name} · {shown.filter(r=>included(r,mode)&&match(r,id)).length}</option>)}
    </select>
   </div>
   <div className="reviewFileList" key={mode+'|'+q+reason}>
    {hits.map(row=>{
       const item=primary(row,mode)
       const text=item?.text||'No flags in modeled checks.'
       return <button className="reviewFile" key={row.c.path} aria-pressed={row===chosenRow} onClick={()=>select(row)} onDoubleClick={()=>{if(!row.c.error)void v.open(row.c.path,false,true)}}>
         <span className="reviewFileLine"><b title={row.c.relative}>{nameOf(row.c)}</b><span title={row.c.relative}>{pathOf(row.c)}</span></span>
         <span className={'reviewBadge '+(row.count?'hold':row.items.length?'check':'')}>{row.count&&!row.c.error?row.count+' · ':''}{status(row)}</span>
         <small title={text}>{item&&<b>{action(item)}</b>}{text}</small>
       </button>
    })}
    {!hits.length&&<div className="badThumb">No matching files. Choose another category or clear the search.</div>}
   </div>
  </div>
  <aside className="reviewDetail" key={c?.path}>
    {chosenRow&&<>
      <small>{pathOf(c)}</small><h3>{nameOf(c)}</h3>
      {r&&<>
        {!!r.pairFlags?.length&&<p className="low">{r.pairFlags.map(pairFlagText).join("  /  ")}</p>}
        <div className="reviewGaps">{([['tire','Tire to stay'],['ring','Chainring'],['arm','Crank arm']] as const).map(([k,label])=>
          <div key={k} className={r[k]&&r[k]!.gap<r.gapTarget?'low':''}><span>{label}</span><b>{gapText(r[k])}</b></div>)}</div>
        <p>{r.heldStays.length?'Partial check. Excludes '+r.heldStays.map(shortName).join(', ')+'. ':'Lowest modeled gaps in mm. '}Target {compact(r.gapTarget)} mm.</p>
        {r.referenceCrank&&<p>Saved crankset was hidden. Confirm its dimensions before relying on ring or arm gaps.</p>}
        <div className="reviewPost"><strong>{r.post==='dropper'?compact(r.travel)+' mm dropper':'Seatpost'}</strong>
         {r.postInsertion<=0?<><span>Outside tube</span><span className="low">{fmt(-r.postInsertion,2)} mm short</span></>:<>
          <span>{fmt(r.postInsertion,2)} mm inserted</span><span className={r.postMargin<0?'low':''}>{fmt(Math.abs(r.postMargin),2)} mm {r.postMargin<0?'over':'left'}</span></>}</div>
        {(r.fittingStop!=null||r.bossStop!=null)&&<p>Stop at {fmt(r.postAvailable,2)} mm from bare tube top. Includes {compact(r.allowance)} mm routing allowance in the margin.</p>}
        {!!(r.fittings||r.off)&&<p>Cable fittings · {r.fittings} on · {r.off} off</p>}
      </>}
      <div className="reviewLegend">Findings · {chosenRow.items.length}</div>
      {display.map((i,j)=><div className={'reviewDetailRow '+i.level} key={j}>
       {i.level==='note'?<BookOpen size={15}/>:i.level==='error'?<TriangleAlert size={15}/>:<Info size={15}/>}
       <div><strong>{action(i)}</strong><p>{i.text}</p></div>
      </div>)}
      {!display.length&&<Hint>No flags in modeled checks. Confirm physical dimensions and clearances before fabrication.</Hint>}
    </>}
  </aside>
 </div>
 <div className="reviewBottom"><ClipboardCheck size={15}/>A hold applies to a specific modeled check or output. Resolve bends first. Verify the actual hardware and stock. Refresh the folder after changes.</div>
 </ModalBox>
}
