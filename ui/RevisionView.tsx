import React,{useEffect,useRef,useState,useMemo} from 'react'
import {FileDown,Sheet as TableIcon,TriangleAlert,Printer,ArrowRight,GitCompare,ChevronRight} from 'lucide-react'
import {Button,Hint,Segment,Switch,Select} from './Controls'
import {useV} from './studio'
import {Scene,Prefs,Schedule,shopName,shortName} from './types'
import {Batch} from './print/book'
import {SheetPreview} from './print/svg'
import {packDefault} from './print/packet'
import {revisionSheets,revisionArt,orientations,turnDrawing} from './print/revision'
import {ShopCuts} from './slayer'
import {MiniBike} from './Canvas'
import {rpc,errorText,saveOutput} from './bridge'
import {pdfFile} from './print/pdf'
import {recentPackets} from './packetHistory'
import {nextRevision,revisionData,Comparison,Difference,sections,changesCSV,sheetChanges,Impact,display,changeText,sheetReason,sheetRange,rowName} from './revisions'
import './revision.css'
import {CutChanges} from './CutChanges'

import {packetMotion} from './linkage/useReport'
export async function shopBatch(scene:Scene,prefs:Prefs):Promise<Batch>{
 const {shop,print,stockRack:rack}=prefs,design=scene.doc.design
 const [motion,cuts,runs]=await Promise.all([packetMotion(scene.doc),
   rpc<ShopCuts>('shop_miters',{design,saws:shop.saws,slayer:shop.slayer}),
   rpc<Record<string,Schedule>>('schedules',{design,options:shop.schedule})
 ])
 return {...scene,shop,print,rack,...cuts,runs,motion}
}

type Pair={a:Scene,b:Scene,proposal:boolean}
type Props=Pair&{cuts?:boolean,last?:boolean,baseline?:React.ReactNode,reference?:string,warning:React.ReactNode,children:React.ReactNode,changes:number,inputs:React.ReactNode}
function Side({a,b,proposal,last,baseline,reference,warning,info,showFlags}:Omit<Props,'children'|'changes'|'inputs'>&{info?:Comparison,showFlags:()=>void}){
 const v=useV()
 const [mode,set]=useState('lines')
 const same=a.doc.revision===b.doc.revision&&a.doc.name===b.doc.name
 const next=!proposal&&same&&a.doc!==b.doc?nextRevision(b.doc.revision):''
 const art=useMemo(()=>revisionArt(a,b),[a,b])
 const label=(s:Scene,old:boolean)=><div className={'revisionLabel'+(old?' old':'')}>
  <i/><small>{proposal?old?'Current':'Proposed':old?'Reference':'Current'}</small><b title={s.doc.name}>{s.doc.name}</b><em>Rev {s.doc.revision}</em>
 </div>
 return <div className="compareLeft">
   {warning}
   {baseline}
   <Segment label="Drawing mode" value={mode} options={[['lines','BB overlay'],['side','Full bikes']]} onChange={set}/>
   {mode==='lines'?<div className="overlayBox">
     {label(a,true)}{label(b,false)}
     <SheetPreview sheet={art}/>
     <small>Centerlines at the same scale, aligned at the BB</small>
   </div>:<div className="revisionPair">
     {label(a,true)}<MiniBike scene={a} uid="revA"/>
     {label(b,false)}<MiniBike scene={b} uid="revB"/>
    </div>}
   {!proposal&&<div className="revisionOrigin" title={reference}>
     <small>{reference?reference.split(/[\\/]/).at(-1):'Captured in this session'}</small>
     {!last&&next&&!!info?.rows.length&&<div className="revisionSame"><small>Same revision label</small>
       <Button title="Change the label in the editor. Save when ready." onClick={()=>v.patch({revision:next},true,b.doc)}>Set current to {next}</Button>
     </div>}
     {!last&&<Switch label="Overlay reference in editor" value={v.ghost} set={v.setGhost}/>}
   </div>}
   {info&&<>
    <div className="revisionNumbers">
      <div><small>Changed values</small><b>{info.rows.length}</b></div>
      <div><small>Tubes affected</small><b>{info.updated}</b></div>
      <div><small>Held ends</small><b className={info.held?'flagged':''}>{info.wasHeld} <ArrowRight size={13}/> {info.held}</b></div>
    </div>
    {!!info.alerts&&<button className="revisionFlag" onClick={showFlags}>
     <TriangleAlert size={17}/><span>{info.swaps?info.swaps+' orientation '+(info.swaps===1?'change':'changes'):'Review '+info.alerts+' flagged '+(info.alerts===1?'change':'changes')}</span><ChevronRight size={14}/>
    </button>}
   </>}
   {b.s.issues.length>0&&<details className="revisionIssues"><summary>{proposal?'Proposed':'Current'} bike · {b.s.issues.length} design {b.s.issues.length===1?'check':'checks'}</summary>
     {b.s.issues.map((i,j)=><Hint key={j} warning>{i.text}</Hint>)}</details>}
   <small className="revisionTip">Both designs use your current shop settings. Check held ends and the full setup sheets before cutting.</small>
 </div>
}
function Values({rows,proposal,info}:{rows:Difference[],proposal:boolean,info:Comparison}){
 const turns=orientations(info,rows)
 if(!rows.length)return <div className="noRevision"><GitCompare size={29}/><b>No matching workshop changes</b><span>Check Inputs for edits outside these readings or below displayed precision.</span></div>
 return <>{turns.map(t=><SheetPreview key={t.id+t.end+t.pass} className="compareTurn" sheet={turnDrawing(t,proposal)}/>)}<table className="deltaRows"><thead><tr>
   <th>Setting</th><th>{proposal?'Current':'Before'}</th><th>{proposal?'Proposed':'After'}</th><th>Change</th>
 </tr></thead><tbody>
 {rows.map((r,i)=><React.Fragment key={i}>
    {(!i||rows[i-1].area!==r.area||rows[i-1].flip!==r.flip)&&<tr className="revisionBand"><th colSpan={4}>{r.flip?'Check orientation · ':''}{r.area}</th></tr>}
    <tr className={r.attention?'flagged':''}>
      <td>{rowName(r)&&<b>{rowName(r)}</b>}{r.label}{r.unit&&<small> {r.unit}</small>}</td>
      <td>{display(r.before)}</td><td>{display(r.after)}</td>
      <td>{r.attention&&<TriangleAlert size={13}/>}{changeText(r)}</td>
    </tr>
 </React.Fragment>)}
 </tbody></table></>
}
function SheetList({impact,proposal}:{impact:Impact,proposal:boolean}){
 const v=useV()
 const [all,set]=useState(false)
 const match=recentPackets().find(r=>r.id===impact.refId)
 const rows=impact.rows.filter(a=>all||a.action!=='Keep')
 return <div className="revisionPaper">
    <div className="revisionBar"><h3>Estimated print changes</h3><span className="grow"/>
     {!proposal&&<Button icon={Printer} onClick={()=>{v.setSub('Pack|changes|'+impact.refId);v.setModal('export')}}>Reprint changes</Button>}
    </div>
    <div className="revisionSheetCount">{[[impact.reprint,'To print'],[impact.kept,'Matching'],[impact.removed,'To remove'],[impact.total,'Final sheets']].map(([n,s])=><div key={s}><b>{n}</b><small>{s}</small></div>)}</div>
    <div className="revisionOrigin"><b>{impact.scope} · {impact.paper}</b><small>{impact.refCode} → {impact.newCode}</small></div>
    {!proposal&&<div className="revisionMatch">{match?'Saved packet '+impact.refCode+' matches this reference. Verify the cover code on your binder.':'No saved packet matches this estimate. Reprint changes lets you choose your original PDF.'}</div>}
    <Hint warning={impact.differentName}>{impact.differentName?'The bike names differ, so every sheet gets replaced. ':''}This compares both designs with the same packet and paper settings. Use Reprint changes with the original PDF to verify the pages in your binder.</Hint>
    <Switch label="Include matching sheets" value={all} set={set}/>
    {!rows.length?<p>The simulated packets match.</p>:<table className="deltaRows sheetRows"><thead><tr><th>Binder</th><th>Sheet or set</th><th>Estimate</th></tr></thead><tbody>
     {rows.map(row=><tr key={row.start}><td>{sheetRange(row)}</td><td>{row.title}</td><td>{sheetReason(row.action)}</td></tr>)}
    </tbody></table>}
 </div>
}
type View='Workshop'|'Cuts'|'Solved'|'Inputs'|'Sheets'
export function RevisionView({a,b,proposal,last,baseline,cuts,warning,reference,changes,children,inputs}:Props){
 const v=useV(),{prefs,gapSelection}=v
 const [mode,set]=useState<View>(cuts?'Cuts':'Workshop'),[area,filter]=useState('All'),[id,tube]=useState(''),[flags,flag]=useState(false)
 const [busy,doing]=useState(''),[message,warn]=useState('')
 const [checking,include]=useState(true)
 const base=useMemo(()=>({a,b,prefs,gapSelection}),[a,b,prefs,gapSelection])
 const [payload,write]=useState<{base:typeof base,info?:Comparison,error?:string}>()
 const [paper,report]=useState<{base:typeof base,impact?:Impact,error?:string}>()
 const request=useRef<{base:typeof base,work:Promise<Impact>}|undefined>(undefined)
 const current=payload?.base===base?payload:undefined,info=current?.info
 const sheets=paper?.base===base?paper:undefined
 const scroll=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   let alive=true
   warn('');tube('');filter('All');flag(false)
   // Wait until the reference settles before running two workshop solves.
   const timer=setTimeout(()=>Promise.all([shopBatch(a,prefs),shopBatch(b,prefs)])
     .then(([before,after])=>{if(alive)write({base,info:revisionData(before,after)})})
     .catch(e=>{if(alive)write({base,error:errorText(e)})}),60)
   return ()=>{alive=false;clearTimeout(timer)}
 },[base])
 const impact=()=>{
   if(!info)throw Error('Wait for the comparison to finish.')
   if(request.current?.base===base)return request.current.work
   const work=sheetChanges(info,{...packDefault,...prefs.packet},gapSelection)
   request.current={base,work}
   work.then(value=>{if(request.current?.base===base)report({base,impact:value})})
     .catch(e=>{if(request.current?.base===base){report({base,error:errorText(e)});request.current=undefined}})
   return work
 }
 useEffect(()=>{
   if(mode==='Sheets'&&info&&!sheets)impact().catch(()=>{})
 },[mode,info,sheets])
 useEffect(()=>{scroll.current?.scrollTo(0,0)},[mode,area,id,flags,base])
 const rows=info?.rows||[],forArea=rows.filter(r=>area==='All'||area===r.area)
 const ids=[...new Set(forArea.flatMap(k=>k.id?[k.id]:[]))]
 const shown=forArea.filter(r=>(!id||r.id===id)&&(!flags||r.attention))
 const scope=[area==='All'?'':area,id?shopName(id):'',flags?'Flagged':''].filter(Boolean).join(' · ')||'All changes'
 const save=async(pdf:boolean)=>{
    if(!info||busy)return
    doing(pdf?'PDF':'CSV');warn('')
    try{
       await new Promise(done=>setTimeout(done,20))
       const plan=checking||mode==='Sheets'?await impact():undefined
       const body=pdf?await pdfFile(revisionSheets(info,shown,scope,plan,proposal),b.doc,proposal?'Proposed changes':'Design changes'):changesCSV(info,shown,plan)
       const label=proposal?'Proposal':'Changes'
       const out=await saveOutput(label+' '+b.doc.name+' '+a.doc.revision+' to '+b.doc.revision,pdf?'pdf':'csv',body)
       if(out)v.say('Saved '+(pdf?'revision report':'changes table'),'ok')
    }catch(e){warn(errorText(e))}
    finally{doing('')}
 }
 const showFlags=()=>{set('Workshop');filter('All');tube('');flag(true)}
 return <div className="compareGrid revisions">
  <Side {...{a,b,proposal,reference,last,baseline,warning,info,showFlags}}/>
  <div className="compareRight">
   <Segment label="Compare by" value={mode} options={[['Workshop','Workshop'],['Cuts','Cut list'],['Solved','Measurements'],['Inputs','Inputs ('+changes+')'],['Sheets','Sheets']]} onChange={set}/>
   {info&&mode==='Workshop'&&<div className="revisionBar">
     <Select aria="Workshop area" value={area} options={[['All','All changes'],...sections.filter(s=>rows.some(r=>r.area===s))]} set={a=>{filter(a);tube('')}}/>
     <Select aria="Filter by tube" value={id} options={[['','All tubes'],...ids.map(k=>[k,shopName(k)] as const)]} set={tube} disabled={!ids.length}/>
     <Switch label="Flagged" value={flags} set={flag}/>
     <small>{shown.length} / {rows.length}</small>
   </div>}
   {info&&mode==='Cuts'?<CutChanges info={info} proposal={proposal} inspect={member=>{filter('All');tube(member);flag(false);set('Workshop')}}/>:<div className="revisionScroll" ref={scroll}>
     {mode==='Solved'?children:mode==='Inputs'?inputs:current?.error?<Hint warning>{current.error}</Hint>:!info?<p>Checking both workshop setups…</p>:
       mode==='Sheets'?(sheets?.error?<Hint warning>{sheets.error} Change the packet selection in Export or leave the estimate out of your report.</Hint>:sheets?.impact?<SheetList impact={sheets.impact} proposal={proposal}/>:<p>Comparing the artwork of each workshop sheet…</p>):
       <Values rows={shown} proposal={proposal} info={info}/>}
   </div>}
   {info&&(mode==='Workshop'||mode==='Sheets')&&<div className="revisionExports">
    {message&&<Hint warning>{message}</Hint>}
    <div className="revisionBar">{mode==='Workshop'?<Switch label="Include sheet estimate" value={checking} set={include}/>:<small>Includes {shown.length} workshop changes</small>}
      <span className="grow"/>
      <Button icon={TableIcon} onClick={()=>save(false)} disabled={!!busy||(!shown.length&&mode==='Workshop'&&!checking)}>{busy==='CSV'?'Saving…':'Changes CSV'}</Button>
      <Button icon={FileDown} onClick={()=>save(true)} disabled={!!busy}>{busy==='PDF'?'Preparing…':'Revision PDF'}</Button>
    </div>
   </div>}
  </div>
 </div>
}
