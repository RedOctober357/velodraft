import React,{useMemo,useState} from 'react'
import {ArrowLeft,Check,Download,Printer as PrinterIcon,Plus,Ruler,RotateCcw,Trash2} from 'lucide-react'
import {useV} from './studio'
import {saveOutput,errorText} from './bridge'
import {Button,Hint,ModalBox,NumberBox,Segment,Select} from './Controls'
import {compact} from './math'
import {pdfFile} from './print/pdf'
import {SheetPreview} from './print/svg'
import {scaleTest} from './print/packet'
import {deviation,Direction,directionName,directions,fieldsFor,newPrinter,noPrinters,pageSetup,parseReading,Printer,Reading,ReadFields,readingIssue,sameSetup,selectedPrinter} from './printers'
import './printers.css'
const values=(p:Printer)=>({portrait:fieldsFor(p.portrait),landscape:fieldsFor(p.landscape)})
const papers=['Letter','A4','A3','Tabloid',['Roll','Custom roll']] as const
function ReadingSummary({r,length}:{r:Reading,length:number}){
 const issue=readingIssue(r)
 const diagonal=r.d1!=null&&r.d2!=null?Math.abs(r.d1-r.d2):null
 return <div className={'scaleResult'+(issue?' differs':'')}>
   <div className="printerRow"><b>{issue?'Measured difference':'Matches the test square'}</b><span>{r.day}</span></div>
   <div className="printerRow"><span>Across {compact(length)} mm</span><span>Estimated print error</span></div>
   <div className="printerRow"><span>X · Width</span><b>{deviation(r.x,length)}</b></div>
   <div className="printerRow"><span>Y · Height</span><b>{deviation(r.y,length)}</b></div>
   {diagonal!=null&&<div className="printerRow"><span>Diagonal difference</span><b>{compact(diagonal,3)} mm</b></div>}
   <small>{issue?'Check the paper size, resizing and driver. Reprint and measure before marking.':'Check the current print at actual size before using it.'} The PDF stays at 1:1.</small>
 </div>
}
export function PrinterProfiles({back,required=[],cancel='Back to export'}:{back:()=>void,required?:Direction[],cancel?:string}){
 const v=useV(),{prefs}=v
 const saved=prefs.printers||noPrinters
 const [p,update]=useState(()=>selectedPrinter(saved)||newPrinter(prefs.print))
 const previous=saved.items.find(s=>s.key===p.key)
 const [side,turn]=useState<Direction>(required[0]||'portrait')
 const [entries,write]=useState(()=>values(p))
 const [newTests,test]=useState<Partial<Record<Direction,boolean>>>({})
 const [length,setLength]=useState(500)
 const [remove,confirm]=useState(false)
 const [busy,work]=useState(false)
 const [error,fail]=useState('')
 const fields=entries[side]
 const input=(key:keyof ReadFields,label:string,title:string)=><label className="fieldLabel">
   {label}
   <input type="text" aria-label={title} className="field" inputMode="decimal" maxLength={9} placeholder="mm" value={fields[key]} onChange={e=>{
     write({...entries,[side]:{...fields,[key]:e.target.value}})
     test({...newTests,[side]:true})
   }}/>
 </label>
 const change=(q:Printer)=>{
   update(q);write(values(q));test({});confirm(false);fail('')
 }
 const set=(next:Partial<Printer>)=>{
    const q={...p,...next}
    if(!sameSetup(p,q))change({...q,portrait:undefined,landscape:undefined})
    else update(q)
 }
 const pick=(key:string)=>change(saved.items.find(p=>p.key===key)??newPrinter(prefs.print))
 const changed=previous&&!sameSetup(previous,p)
 const parsed={
    portrait:parseReading(entries.portrait,newTests.portrait?undefined:p.portrait),
    landscape:parseReading(entries.landscape,newTests.landscape?undefined:p.landscape)
 }
 const reading=parsed[side].reading
 const duplicate=saved.items.some(s=>s.key!==p.key&&s.name.trim().toLowerCase()===p.name.trim().toLowerCase())
 const missing=directions.find(d=>parsed[d].problem)
 const errorName=duplicate?'Choose a unique profile name.':!previous&&saved.items.length>=40?'You can save up to 40 profiles.':
    /[\x00-\x1F\x7F-\x9F]/.test(p.name+p.note)?'Enter the name and notes on a single line.':''
 const print={...prefs.print,...pageSetup(p)}
 const pages=useMemo(()=>directions.map(d=>scaleTest({...v.data,shop:prefs.shop,print},d==='landscape',p.name.trim())),[v.data,prefs.shop,prefs.print,p.name,p.margin,p.overlap,p.paper])
 const saveTest=async(preview:boolean)=>{
    if(busy)return
    work(true);fail('')
    try{
      const pagesOut=preview?[pages[directions.indexOf(side)]]:pages
      const title='Printer check '+(print.paper==='Roll'?'A3 roll':print.paper)+(preview?' '+directionName(side):'')
      const out=await saveOutput(title,'pdf',await pdfFile(pagesOut,v.doc,title),preview)
      if(out)v.say(preview?'Select the intended printer and Actual size.':'Saved portrait and landscape test sheets.','ok')
    }catch(e){fail(errorText(e))}finally{work(false)}
 }
 const commit=()=>{
    if(missing||errorName||!p.name.trim())return
    const next={...p,name:p.name.trim(),note:p.note.trim(),portrait:parsed.portrait.reading,landscape:parsed.landscape.reading}
    v.pref({print,printers:{active:p.key,items:previous?saved.items.map(i=>i.key===p.key?next:i):[next,...saved.items]}})
    v.say('Paper setup applied. Choose the device in the print dialog.','ok')
    back()
 }
 const discard=()=>{
    const items=saved.items.filter(s=>s.key!==p.key)
    v.pref({printers:items.length?{items,active:saved.active===p.key?'':saved.active}:undefined})
    change(newPrinter(prefs.print))
 }
 const reset=()=>{
    write({...entries,[side]:fieldsFor()})
    test({...newTests,[side]:true})
 }
 const clean=previous&&p===previous&&!newTests.portrait&&!newTests.landscape
 return <ModalBox units wide title="Printer profiles" tag="Workshop   /   Actual size" extra="printerModal" x={!busy} close={back} foot={<>
   <Button icon={ArrowLeft} disabled={busy} onClick={back}>{cancel}</Button>
   <span className="grow"/>
   {previous&&(!remove?<Button disabled={busy} icon={Trash2} onClick={()=>confirm(true)}>Remove</Button>:
    <><Button onClick={()=>confirm(false)}>Keep</Button><Button kind="danger" onClick={discard}>Remove profile</Button></>)}
   <Button icon={Check} kind="primary" disabled={busy||!!missing||!!errorName||!p.name.trim()||remove} onClick={commit}>{clean?'Use this setup':'Save and use'}</Button>
 </>}>
  <div className="printerGrid">
   <div className="printerEdit" inert={busy}>
    <div className="printerRow"><h3>Page setup</h3><Button icon={Plus} onClick={()=>pick('')}>New profile</Button></div>
    {!!saved.items.length&&<Select value={previous?.key||''} aria="Saved printer" options={[[ '', 'New printer profile'],...saved.items.map(x=>[x.key,x.name+' · '+x.paper] as const)]} set={pick}/>}
    <label className="fieldLabel">Profile name<input className="field" aria-label="Profile name" maxLength={60} placeholder="e.g. Shop laser · Letter" value={p.name} onChange={e=>set({name:e.target.value})}/></label>
    <Select label="Paper size" inline options={papers} value={p.paper} set={paper=>set({paper:paper as Printer['paper']})}/>
    <NumberBox label="Print margin" min={5} max={22} v={p.margin} set={margin=>set({margin})}/>
    <NumberBox label="Tile overlap" min={6} max={30} v={p.overlap} set={overlap=>set({overlap})}/>
    {!sameSetup(p,prefs.print)&&<Button icon={RotateCcw} onClick={()=>set(pageSetup(prefs.print))}>Use current export settings</Button>}
    {changed&&<small>New page settings need fresh readings. Reopen the saved profile to discard the changes.</small>}
    {p.paper==='Roll'&&<small>The roll test uses an A3 sheet. Verify the ruler on the final custom page as well.</small>}
    <label className="fieldLabel">Print notes<input className="field" maxLength={200} placeholder="Viewer, tray or driver settings" value={p.note} onChange={e=>set({note:e.target.value})}/></label>
    {errorName&&<Hint warning>{errorName}</Hint>}
    <div className="printerRow"><h3>{directionName(side)} readings</h3><Button kind="subtle" onClick={reset}>Clear readings</Button></div>
    <div className="printMeasure">{input('x','X · Width (mm)','Measured width')}{input('y','Y · Height (mm)','Measured height')}</div>
    <details key={side} open={!!fields.d1||!!fields.d2}>
      <summary>Optional diagonals · 141.42 mm</summary>
      <div className="printMeasure">{input('d1','Top left to bottom right','First diagonal')}{input('d2','Top right to bottom left','Second diagonal')}</div>
    </details>
    {missing&&<Hint warning>{directionName(missing)} · {parsed[missing].problem}</Hint>}
    {reading?<><NumberBox label="Estimate over" v={length} min={1} max={5000} set={setLength}/>
      <ReadingSummary r={reading} length={length}/></>:<small>You can save a setup before measuring it. Enter both readings from one printed sheet, to 0.001 mm or your tool’s precision.</small>}
    <small>Applies paper, margin and overlap in Velodraft. Choose the actual printer and 100% in Windows. Shop backups include profile notes.</small>
   </div>
   <div className="printerProof">
    <div className="printerRow"><h3><Ruler size={17}/> Scale check</h3><Segment label="Test orientation" value={side} onChange={turn} options={directions.map(d=>[d,directionName(d)] as const)}/></div>
    <div className="testPage"><SheetPreview sheet={pages[directions.indexOf(side)]}/></div>
    <div className="measureStatus">{directions.map(d=><button type="button" key={d} aria-label={'View '+d+' readings'} onClick={()=>turn(d)}>
      <strong>{directionName(d)}{required.includes(d)?' · in job':''}</strong>
      {parsed[d].reading?<span>{compact(parsed[d].reading!.x,3)} × {compact(parsed[d].reading!.y,3)} mm</span>:<span>{parsed[d].problem?'Incomplete':'No readings'}</span>}
     </button>)}</div>
    {error&&<Hint warning>{error}</Hint>}
    <div className="printerActions">
     <Button disabled={busy} onClick={()=>saveTest(false)} icon={Download}>Save both tests</Button>
     <Button disabled={busy} kind="primary" onClick={()=>saveTest(true)} icon={PrinterIcon}>Open {side} test</Button>
    </div>
   </div>
  </div>
 </ModalBox>
}
