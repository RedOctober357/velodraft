import React,{useMemo,useState} from 'react'
import {ArrowRight,ChevronRight,FileDown,Sheet as TableIcon,TriangleAlert} from 'lucide-react'
import {Button,Hint,LengthUnits,Switch} from './Controls'
import {useV} from './studio'
import {amount,change,cutReview,scaleLabels,value,type CutItem,type Dimension} from './cutReview'
import {display,itemName,type Comparison} from './revisions'
import {cutSheets,cutCsv} from './print/cutReview'
import {pdfFile} from './print/pdf'
import {errorText,saveOutput} from './bridge'
import './cutChanges.css'

type Labels={from:string,to:string}
type View={info:Comparison,proposal:boolean,inspect:(id:string)=>void}
function Length({item,d}:{item:CutItem,d:Dimension}){
 const {unit,digits}=useV().prefs
 const diff=change(item,d),n=value(item.b,d)
 const show=(v:number|null,signed=false)=>amount(v,unit,digits,signed)
 const before=value(item.a,d)
 return <span className="cutChangeLength" title={show(before)+' → '+show(n)+' '+unit}>
   <b>{show(n)}</b>
   <small data-delta={!!diff}>{diff!=null?diff?show(diff,true):'Same':item.b?.held?'On hold':!item.b&&before!=null?show(before)+' prior':n==null?'':'New'}</small>
 </span>
}
function Member({item,labels,inspect}:{item:CutItem,labels:Labels,inspect:View['inspect']}){
 const {unit,digits}=useV().prefs
 const {a,b,id,action,tags,rows}=item
 const show=(d:Dimension)=>(p:typeof a)=>amount(value(p,d),unit,digits)
 const first=(p:typeof a,i:number)=>p?(p.ends[i].code+' · '+p.ends[i].title):'—'
 const setup=(p:typeof a,i:number)=>p?.held?'Hold':p?.ends[i].passes.join(' / ')
 const dimensions=['rough','tips','span','developed','chord'] as const
 const titles=['Rough cut','Tip to tip','Miter to miter','Developed','3D chord']
 return <details data-cut-id={id} className="cutChangeItem">
   <summary className="cutChangeColumns">
     <span className="cutChangeMember"><ChevronRight size={14}/><span>{item.name}
       <small className={b?.held||item.turned?'warn':''}>{b?.held?'Hold · ':''}{action}{item.turned?' · reorient':''}</small></span></span>
     <Length item={item} d="rough"/><Length item={item} d="tips"/><Length item={item} d="span"/>
     <span className="cutChangeTags">{tags.length?tags.map(t=><small key={t} className={t.includes('reorient')?'turn':''}>{t.replace(' · reorient','')}</small>):action==='Same'?'—':action}</span>
   </summary>
   <div className="cutChangeBody">
     <table><thead><tr><th>Member · {unit}</th><th>{labels.from}</th><th>{labels.to}</th></tr></thead><tbody>
       {dimensions.map((d,i)=><tr key={d}><th>{titles[i]}</th><td>{show(d)(a)}</td><td>{show(d)(b)}</td></tr>)}
       {[0,1].map(i=><tr key={i} data-end-change={item.ends.includes(i)}>
         <th>{i?'Second end':'First end'}{item.turns.includes(i)&&<small className="warn">Reorient</small>}</th>{[a,b].map((p,j)=><td key={j}>{first(p,i)}<small>{setup(p,i)}</small></td>)}</tr>)}
       {(a?.review||b?.review)&&<tr><th>Check</th><td>{a?.review||'—'}</td><td>{b?.review||'—'}</td></tr>}
     </tbody></table>
     <div className="cutChangeNote">
       <small>{item.turned?'Recheck which end faces the spindle, free-end tilt and stripe positions.':
         item.ends.length?'Check the new end profile, angle, stripes and cutter offset.':item.b?.held?'Resolve the hold before using this cut.':'Use the current setup sheets to confirm this part.'}</small>
       {rows.length>0&&<Button onClick={()=>inspect(id)}>Workshop details <ArrowRight size={14}/></Button>}
     </div>
   </div>
 </details>
}
export function CutChanges({info,proposal,inspect}:View){
 const v=useV(),{unit,digits}=v.prefs
 const run=useMemo(()=>cutReview(info),[info]),{changed,tubes,jig,tools}=run
 const labels={from:proposal?'Current':'Before',to:proposal?'Proposed':'After'}
 const [all,showAll]=useState(false),[busy,doing]=useState(''),[error,warn]=useState('')
 const rows=all?tubes:changed
 const save=async(pdf:boolean)=>{
   if(busy)return
   doing(pdf?'pdf':'csv');warn('')
   try{
     const name=(proposal?'Proposed cut list':'Cut list changes')+' '+info.b.doc.name+' '+info.a.doc.revision+' to '+info.b.doc.revision
     const body=pdf?await pdfFile(cutSheets(info,run,proposal),info.b.doc,'Cut list changes'):cutCsv(info,run,proposal)
     const out=await saveOutput(name,pdf?'pdf':'csv',body)
     if(out)v.say(pdf?'Saved cut list changes':'Saved all members and jig changes','ok')
   }catch(e){warn(errorText(e))}finally{doing('')}
 }
 return <>
   <div className="revisionBar cutChangeBar">
     <b>{changed.length} of {tubes.length} members changed</b>
     <span className="grow"/>
     <Switch label="Show all" value={all} set={showAll}/>
     <LengthUnits/>
   </div>
   <div className="revisionScroll cutChangeScroll">
     {!!rows.length?<div className="cutChangeList">
       <div className="cutChangeColumns cutChangeHead">
         <span>Member · {unit}</span><span>Rough cut</span><span>Tip to tip</span><span>Miter to miter</span><span>Review</span>
       </div>
       {rows.map(item=><Member key={item.id} {...{item,labels,inspect}}/>)}
     </div>:<p className="cutMatch">No member changes in the checked readings. Show all to inspect unchanged lengths.</p>}
     <p className="cutExplanation">{proposal?'Proposed':'Current'} lengths are in bold. Positive means longer. Select a member to compare both ends.</p>
     {(!!run.turned||!!run.held)&&<Hint warning>{[run.turned?run.turned+' to reorient':'',run.held?run.held+' on hold across the current list':''].filter(Boolean).join(' · ')}. Check setup sheets before cutting.</Hint>}
     <h3 className="cutJigTitle">{jig.name}<small>{jig.axes} · {jig.face}</small></h3>
     {!!jig.settings.length?<table className="cutJigTable">
       <thead><tr><th>Jig setting</th><th>{labels.from}</th><th>{labels.to}</th><th>Adjust by</th></tr></thead>
       <tbody>{jig.settings.map(r=>{
         const s=scaleLabels(r,unit,digits)
         return <tr key={r.label}><th>{r.code&&<b>{r.code}</b>}{r.label}</th><td>{s.before}</td><td>{s.after}</td><td>{r.warning&&<TriangleAlert size={13}/>}{s.move}</td></tr>
       })}</tbody>
     </table>:<p className="cutExplanation">No frame jig readings changed.</p>}
     {!!jig.settings.length&&<p className="cutExplanation">Moves use unrounded measurements. Set the jig to the {proposal?'proposed':'new'} reading.</p>}
     {jig.warnings.map(t=><Hint key={t} warning>{t}</Hint>)}
     {!!tools.length&&<>
       <h3 className="cutJigTitle">Other fixtures</h3>
       <table className="cutJigTable cutTools">
         <thead><tr><th>Setting</th><th>{labels.from}</th><th>{labels.to}</th></tr></thead>
         <tbody>{tools.map((r,i)=><tr key={i}><th>{itemName(r)} {r.unit}</th><td>{display(r.before)}</td><td>{display(r.after)}</td></tr>)}</tbody>
       </table>
     </>}
   </div>
   <div className="revisionExports">
     {error&&<Hint warning>{error}</Hint>}
     <div className="revisionBar">
       <small>Shop exports in mm</small><span className="grow"/>
       <Button icon={TableIcon} disabled={!!busy} onClick={()=>save(false)}>{busy==='csv'?'Saving…':'All members CSV'}</Button>
       <Button icon={FileDown} disabled={!!busy} onClick={()=>save(true)}>{busy==='pdf'?'Preparing…':'Cut changes PDF'}</Button>
     </div>
   </div>
 </>
}
