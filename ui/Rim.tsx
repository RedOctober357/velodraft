import React,{useMemo} from 'react'
import {FileText,ScanSearch,AlertTriangle} from 'lucide-react'
import {SheetPreview} from './print/svg'
import {EndCheck,rimClock,missed,span,reason,clockKey,focusOn} from './print/contact'
import {fmt} from './math'
import {receive} from './shop'
import {useV} from './studio'
import {Button} from './Controls'
import './joints.css'

export const isStay=(id:string)=>/^(cs|ss)L?$/.test(id)
export function Rim({p,title,compact=false}:{p:EndCheck,title?:string,compact?:boolean}){
 const clock=useMemo(()=>rimClock(p),[p])
 return <div className={'rimResult'+(compact?' mini':'')+(p.issue?' hold':'')}>
  <div className="rimHeader"><strong>{title||('End '+p.end+' · '+receive(p.into))}</strong><b>{missed(p)}</b></div>
  <div className="rimContent">
   <SheetPreview sheet={clock} className="rimArt"/>
   <div className="rimText">
    {p.coverage?<>{p.coverage.sectors.map((s,i)=><div className="rimSpan" key={i}><strong>{reason[s.cause]}</strong><span>{span(s)} · {fmt(s.rim,2)} mm</span></div>)}<small>Dashed arcs, clockwise. Approximate rim length.</small></>:
     <><strong>{p.issue?'No rim map':'Full contour'}</strong><small>{p.issue?'Resolve the hold before cutting.':'Check fit on the actual receiver.'}</small></>}
   </div>
  </div>
  {!compact&&<div className="rimLegend"><b>{clockKey(p)}</b> Inspection only. Do not set the vise from this clock.</div>}
 </div>
}
export function HeldEnd({p}:{p:EndCheck}){
 const v=useV()
 return <section className="shopcard heldEnd">
   <Rim p={p}/>
   <div className="rimWarning"><AlertTriangle size={17}/><div><b>Hold this cut</b><p>{p.issue}</p><p>{focusOn(p)}</p></div></div>
   <div className="rimActions">
    {isStay(p.id)&&<Button icon={ScanSearch} kind="primary" onClick={()=>{v.setStay(p.id);v.setModal(p.end==='A'?'flange':'jointFit')}}>{p.end==='A'?'Inspect dropout flange':'Compare stay options'}</Button>}
    {isStay(p.id)&&<Button onClick={()=>{v.setStay(p.id);v.setModal('pairReview')}}>Review pair</Button>}
    <Button icon={FileText} onClick={()=>{v.setSub('Contacts|'+p.id);v.setModal('export')}}>Joint check PDF</Button>
   </div>
 </section>
}
