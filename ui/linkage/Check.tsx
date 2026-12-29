import {report} from './connect'
import React,{useEffect,useRef,useState} from 'react'
import {FolderOpen,ScanLine} from 'lucide-react'
import {TraceGraph} from './TraceGraph'
import {Button,Select,Hint,Segment} from '../Controls'
import {CheckResults} from './CheckResults'
import {X3Sheet} from './X3Sheet'
import {errorText} from '../bridge'
import {compact} from '../math'
import {Axis,probes,Report,val} from './model'
import {checkHeader,compareFields,differences,Diff,fieldKeys,parseReadings,readReferenceFile} from './compare'
import {useStudy} from './session'
import {Metric,Section} from './Design'

export function CheckData({request}:{request?:{page:'table'|'x3'}}){
 const {r:bike,a,scene,busy}=useStudy()
 const [entry,choose]=useState<'table'|'image'|'x3'>(request?.page||'table')
 useEffect(()=>{if(request)choose(request.page)},[request])
 const [useAlt,reference]=useState(false),normcalc=entry!=='x3'&&useAlt
 const [other,setOther]=useState<{doc:typeof scene.doc,r?:Report,error?:string}>()
 const result=normcalc&&other?.doc===scene.doc?other:undefined
 const r=result?.r||bike,waiting=normcalc&&!result?.r
 useEffect(()=>{
   if(!normcalc||busy||result)return
   let live=true
   const doc=scene.doc
   report(doc,{normcalc:true,samples:bike.rows.length,gears:false,clearance:false})
     .then(r=>{if(live)setOther({doc,r})}).catch(e=>{if(live)setOther({doc,error:errorText(e)})})
   return ()=>{live=false}
 },[normcalc,busy,scene.doc,bike.rows.length,result])
 const [axis,setAxis]=useState<Axis>('shock'),[body,edit]=useState('')
 const fileInput=useRef<HTMLInputElement>(null),loadId=useRef(0)
 const [loading,load]=useState(false)
 const [center,asCenter]=useState(false)
 const [error,fail]=useState(''),[running,setRunning]=useState(false)
 const [data,update]=useState<{text:string,axis:Axis,center:boolean,normcalc:boolean,doc:typeof scene.doc,rows:number,items:Diff[],unknown:string[]}>()
 const current=data&&data.text===body&&data.center===center&&data.doc===scene.doc&&data.axis===axis&&data.normcalc===normcalc?data:undefined
 const [sample,remember]=useState(false)
 const open=async(file?:File)=>{
   if(!file||body.trim()||loading)return
   const id=++loadId.current
   load(true);fail('')
   try{
      const text=await readReferenceFile(file)
      if(id===loadId.current){edit(text);remember(false);update(undefined)}
   }catch(e){if(id===loadId.current)fail(errorText(e))}
   finally{if(id===loadId.current)load(false)}
 }
 const fields=checkHeader(axis).join(', ')
 const check=async()=>{
  fail('');update(undefined);setRunning(true)
  try{
    const {readings,unknown}=parseReadings(body,axis,center)
    const actual=await report(scene.doc,{normcalc,gears:false,clearance:false,rows:false,samples:2,readings:readings.map(q=>q.probe)})
    update({doc:scene.doc,axis,center,normcalc,text:body,items:differences(readings,actual.readings),rows:readings.length,unknown})
  }catch(e){fail(errorText(e))}
  finally{setRunning(false)}
 }
 const demo=()=>{
   const data=[r.rows[0],r.sag,r.rows[Math.floor(r.rows.length/2)],r.rows.at(-1)!]
   setAxis('shock');asCenter(false)
   edit([checkHeader('shock').join(','),...data.map(q=>[q.s,q.travel,q.dx,q.lr,compareFields.squat.read(q),compareFields.rise.read(q),q.force.drive?.growth,q.force.drive?.kick,q.ground.fork].map(n=>n==null?'':Number(n.toFixed(8))).join(','))].join('\n'))
   remember(true);fail('')
 }
 return <div className="motionColumns audit">
   <div className="motionSidebar">
    <Section title="Force comparison">
     <Select disabled={entry==='x3'} aria="Force reference" value={normcalc?'normcalc':'bike'} set={s=>{reference(s==='normcalc');fail('')}} options={[[ 'bike','Bike settings'],['normcalc','NormCalc · rear contact']]}/>
     <small>{entry==='x3'?'The X3 worksheet uses the current bike settings.':normcalc?'Fixed frame, extended fork and height above the rear contact. Sprocket radius uses 2.024 mm per tooth. Only anti-squat and anti-rise use this reference.':'Use this bike’s force settings for all comparisons. Choose NormCalc only for a matching reference table or chart.'}</small>
    </Section>
    <Section title="Match these settings">
     <Metric label="Layout" value={r.name}/>
     <Metric label="Shock" value={val(r.eye,2)+' × '+val(r.stroke,2)}/>
     <Metric label="Travel" value={val(r.travel,4,' mm')}/>
     <Metric label="Front / rear radius" value={compact(r.setup.frontRadius)+' / '+compact(r.setup.rearRadius)}/>
     <Metric label="Front X, Y" value={r.setup.front.map(q=>val(q,3)).join(', ')}/>
     <Metric label="Ring × cog" value={r.setup.ring+' × '+a.cog+' T'}/>
     <Metric label="Chain" value={a.chain+(r.setup.points.I?' · '+a.idlerTeeth+' T':'')}/>
     <Metric label="Brake / hub" value={a.brake+' / '+a.hub}/>
     <Metric label="CG" value={compact(a.cgHeight)+' mm · '+(normcalc?'rear contact':a.center)}/>
     <Metric label="Fork / ground" value={normcalc?'extended / fixed':a.fork+' / '+a.reference}/>
     <table className="motionTable"><thead><tr><th>Top</th><th>X</th><th>Y</th></tr></thead>
       <tbody>{r.nodes.map(({id})=><tr key={id}><td>{id}</td><td>{val(r.setup.points[id][0],4)}</td><td>{val(r.setup.points[id][1],4)}</td></tr>)}</tbody></table>
     <small>BB origin. Forward and up positive. All points at full extension. Match wheel radii, fork and mass references first.</small>
    </Section>
    <Section title="Review thresholds">
      {fieldKeys.map(k=><Metric key={k} label={compareFields[k].label} value={compareFields[k].tol+' '+(compareFields[k].unit==='%'?'pp':compareFields[k].unit)}/>)}
      <small>Numerical comparison only. These values do not set shop tolerances.</small>
    </Section>
   </div>
   <div className="motionScroll motionAudit">
    <div className="trMode">
      <Segment label="Reference source" value={entry} onChange={choose} options={[[ 'table','Paste a table'],['image','Trace a graph'],['x3','X3 worksheet']]}/>
    </div>
    {normcalc&&<div className="trMode"><Hint warning={!!result?.error}>{result?.error|| (waiting?'Preparing comparison…':'NormCalc reference active for anti-squat and anti-rise. The bike, dashboard and Curves tab keep their own settings.')}</Hint></div>}
    <div style={{display:entry==='x3'?'contents':'none'}}><X3Sheet active={entry==='x3'}/></div>
    <div style={{display:entry==='image'?'contents':'none'}}><TraceGraph active={entry==='image'} normcalc={normcalc} r={r} pending={waiting}/></div>
    <div style={{display:entry==='table'?'contents':'none'}}>
    <div className="motionPaper">
      <div className="overline">Independent readings</div>
      <h2>Compare suspension readings</h2>
      <p>Enter readings from Linkage X3 or another reference for the same design. Each position is solved at the requested coordinate. Open a CSV, TSV or text file or paste rows below. Use a header to identify columns. Leave unavailable measurements blank.</p>
      <Select label="Match by" value={axis} set={s=>{setAxis(s as Axis);remember(false);fail('')}} options={Object.entries(probes)}/>
      <Select label="Growth channel" value={center?'center':'chain'} set={s=>{asCenter(s==='center');remember(false);fail('')}} options={[['chain','Tangent + wrap'],['center','BB to axle Δ']]}/>
      <code>{fields}</code>
      <textarea aria-label="Reference readings" rows={6} disabled={loading} value={body} onChange={e=>{edit(e.target.value);remember(false);fail('')}} placeholder={fields+'\n0, 0, 0, …'} spellCheck={false}/>
      <small>Up to 512 rows, separated by commas, tabs or semicolons. Decimal commas work with tabs or semicolons. “fork” optionally fixes front compression in mm for this row. Values are kept only while this view is open.</small>
      <div className="motionTools">
       <input type="file" hidden ref={fileInput} accept=".csv,.tsv,.txt" aria-label="Reference table file" onChange={e=>{open(e.target.files?.[0]);e.target.value=''}}/>
       <Button icon={FolderOpen} onClick={()=>fileInput.current?.click()} disabled={loading||!!body.trim()}>{loading?'Reading…':'Open CSV'}</Button>
       <Button onClick={demo} disabled={loading||waiting||!!body.trim()}>Load self-check</Button>
       <Button onClick={()=>{loadId.current++;load(false);edit('');update(undefined);fail('');remember(false)}} kind="quiet">Clear</Button><div className="grow"/>
       <Button icon={ScanLine} kind="primary" disabled={busy||waiting||!body.trim()||running} onClick={check}>{running?'Solving…':'Compare readings'}</Button>
      </div>
      {sample&&<Hint>Self-check uses readings generated from this bike. It tests data entry only.</Hint>}
      {error&&<Hint warning>{error}</Hint>}
    </div>
    {current?<CheckResults current={current}/>:<div className="motionPaper"><h3>What to compare first</h3>
     <p>Start with travel, axle ΔX and vertical leverage. Then check the active cog, brake mount, center of mass and fork reference before comparing anti-squat and anti-rise.</p>
     <small>dx is signed change in axle X from top-out. lr is vertical wheel travel per mm of shock compression. Match the reference’s definition of growth. Choose BB to axle Δ for a change in rear center distance. Kickback is positive backward. Extra headers include x, y, cx, cy, path, pathLr and center.</small>
    </div>}
    </div>
   </div>
 </div>
}
