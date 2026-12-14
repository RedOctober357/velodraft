import {report} from './connect'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Download,FolderOpen,ScanLine,Check,BookOpen} from 'lucide-react'
import {TraceGraph} from './TraceGraph'
import {Button,Select,Switch,Hint,Segment} from '../Controls'
import {useV} from '../studio'
import {errorText,saveOutput} from '../bridge'
import {compact} from '../math'
import {Axis,probes,Report,val} from './model'
import {checkHeader,compareFields,comparisonCsv,differences,Diff,fieldKeys,parseReadings,readReferenceFile,summarizeDeltas} from './compare'
import {useStudy} from './session'
import {Metric,Section} from './Design'

const verySmall=(n:number)=>n!==0&&Math.abs(n)<.00001
const signed=(v:number,digits=5)=>(v>=.5*10**-digits?'+':'')+compact(Math.abs(v)<.5*10**-digits?0:v,digits)
function ChannelSummary({axis,items,channel,pick}:{axis:Axis,items:Diff[],channel:string,pick:(id:string)=>void}){
 const totals=useMemo(()=>summarizeDeltas(items),[items])
 const posUnit=axis.endsWith('Percent')?'%':' mm'
 const xs=items.map(q=>q.at),lo=Math.min(...xs),hi=Math.max(...xs)
 return <>
   <div className={'deltaCards'+(totals.length===4?' four':'')} data-testid="channel-summary">
    {totals.map(({id,peak,mean,valid,total,review,missing})=>{
     const f=compareFields[id],unit=f.unit==='%'?'pp':f.unit
     const span=Math.max(f.tol*1.35,Math.abs(peak?.delta||0)),band=15*f.tol/span
     const marks=(outside:boolean)=>valid.filter(q=>q.outside===outside).map(q=>{
       const x=lo===hi?90:3+174*((q.at-lo)/(hi-lo)),y=18-15*(q.delta/span)
       return `M${x.toFixed(2)},${y.toFixed(2)}v.01`
     }).join('')
     return <button key={id} type="button" aria-label={'Filter '+f.label} aria-pressed={id===channel} onClick={()=>pick(id===channel?'':id)}>
       <div><b>{f.label}</b><span className={review?'trWarn':''}>{review?review+' / '+total+' review':total+' within'}</span></div>
       <svg viewBox="0 0 180 36" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0" width="180" y={18-band} height={2*band} fill="#eaf1fa"/>
        <path d="M0 18h180" stroke="#9caec5" strokeWidth=".8"/>
        {valid.length>0&&[false,true].map(outside=><path key={String(outside)} strokeLinecap="round" d={marks(outside)} strokeWidth={outside?4:3} stroke={outside?'#b5470d':'#235990'}/>)}
       </svg>
       <div>{peak?<><strong>Peak {verySmall(peak.delta)?'<0.00001':signed(peak.delta)} {unit}</strong>{!verySmall(peak.delta)&&peak.delta!==0&&<span>at {compact(peak.at,4)}{posUnit}</span>}</>:'No calculated values'}</div>
       <div>{mean!=null&&<span>Mean |Δ| {verySmall(mean)?'<0.00001':compact(mean,5)} {unit}</span>}{!!missing&&<span className="trWarn">{missing} missing</span>}</div>
     </button>
    })}
   </div>
   <small>All readings by {axis.startsWith('shock')?'shock compression':'wheel travel'} ({compact(lo,4)}{posUnit}{hi!==lo?' to '+compact(hi,4)+posUnit:''}). Each band shows its own review threshold. Peak gives the signed difference of greatest magnitude. Select a card to filter the table.</small>
 </>
}

export function CheckData(){
 const {r:bike,a,scene,busy}=useStudy(),v=useV()
 const [normcalc,reference]=useState(false)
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
 const [entry,choose]=useState<'table'|'image'>('table')
 const [axis,setAxis]=useState<Axis>('shock'),[body,edit]=useState('')
 const fileInput=useRef<HTMLInputElement>(null),loadId=useRef(0)
 const [loading,load]=useState(false)
 const [center,asCenter]=useState(false)
 const [error,fail]=useState(''),[running,setRunning]=useState(false),[review,filter]=useState(false)
 const [channel,pick]=useState(''),[show,setShow]=useState(80)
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
  fail('');update(undefined);filter(false);pick('');setRunning(true);setShow(80)
  try{
    const {readings,unknown}=parseReadings(body,axis,center)
    const actual=await report(scene.doc,{normcalc,gears:false,clearance:false,rows:false,samples:2,readings:readings.map(q=>q.probe)})
    update({doc:scene.doc,axis,center,normcalc,text:body,items:differences(readings,actual.readings),rows:readings.length,unknown})
  }catch(e){fail(errorText(e))}
  finally{setRunning(false)}
 }
 const save=async()=>{
  if(!current)return
  try{
   const name=await saveOutput(scene.doc.name+' - Comparison','csv',comparisonCsv(axis,current.items,normcalc))
   if(name)v.say('Saved '+name,'ok')
  }catch(e){v.problem(e)}
 }
 const demo=()=>{
   const data=[r.rows[0],r.sag,r.rows[Math.floor(r.rows.length/2)],r.rows.at(-1)!]
   setAxis('shock');asCenter(false)
   edit([checkHeader('shock').join(','),...data.map(q=>[q.s,q.travel,q.dx,q.lr,compareFields.squat.read(q),compareFields.rise.read(q),q.force.drive?.growth,q.force.drive?.kick,q.ground.fork].map(n=>n==null?'':Number(n.toFixed(8))).join(','))].join('\n'))
   remember(true);fail('')
 }
 const items=current?.items||[]
 const diff=items.filter(q=>(!channel||q.id===channel)&&(!review||q.outside))
 const bad=items.filter(q=>q.outside).length
 return <div className="motionColumns audit">
   <div className="motionSidebar">
    <Section title="Force comparison">
     <Select aria="Force reference" value={normcalc?'normcalc':'bike'} set={s=>{reference(s==='normcalc');fail('')}} options={[[ 'bike','Bike settings'],['normcalc','NormCalc · rear contact']]}/>
     <small>{normcalc?'Fixed frame, extended fork and height above the rear contact. Sprocket radius uses 2.024 mm per tooth. Only anti-squat and anti-rise use this reference.':'Use this bike’s force settings for all comparisons. Choose NormCalc only for a matching reference table or chart.'}</small>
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
      <Segment label="Reference source" value={entry} onChange={choose} options={[[ 'table','Paste a table'],['image','Trace a graph']]}/>
    </div>
    {normcalc&&<div className="trMode"><Hint warning={!!result?.error}>{result?.error|| (waiting?'Preparing comparison…':'NormCalc reference active for anti-squat and anti-rise. The bike, dashboard and Curves tab keep their own settings.')}</Hint></div>}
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
    {current?<div className="motionPaper">
      <div className="motionTrialHead"><h3>{current.rows} {current.rows===1?'row':'rows'} · {items.length} {items.length===1?'reading':'readings'} · {bad} to review</h3><div className="grow"/><Button icon={Download} onClick={save}>Differences CSV</Button></div>
      {current.unknown.length>0&&<small>{current.unknown.length} unrecognized columns skipped, including {current.unknown.slice(0,5).join(', ')}. Verify the channel names below.</small>}
      <p>Δ = Velodraft minus reference. Percentage differences are percentage points (pp). An unavailable value needs review.</p>
      <ChannelSummary items={items} axis={axis} channel={channel} pick={k=>{pick(k);filter(false);setShow(80)}}/>
      <div className="motionTools">
       <Select label="Channel" inline value={channel} set={pick} options={[['','All channels'],...fieldKeys.filter(id=>items.some(q=>q.id===id)).map(id=>[id,compareFields[id].label] as const)]}/>
       <Switch label="Review only" value={review} set={filter}/>
      </div>
      <table className="motionTable" data-testid="deltas"><thead><tr><th>At</th><th>Channel</th><th>Reference</th><th>Velodraft</th><th>Δ</th></tr></thead>
      <tbody>{diff.slice(0,show).map((q,i)=><tr key={i} className={q.outside?'flagged':''}>
       <td>{compact(q.at,4)}</td><td>{compareFields[q.id].label}</td><td>{val(q.given,4)}</td><td>{val(q.calc,4)}</td><td>{val(q.delta,5)}</td>
      </tr>)}</tbody></table>
      {!diff.length&&<small>No readings match this filter.</small>}
      {diff.length>show&&<Button onClick={()=>setShow(show+100)}>Show more</Button>}
    </div>:<div className="motionPaper"><h3>What to compare first</h3>
     <p>Start with travel, axle ΔX and vertical leverage. Then check the active cog, brake mount, center of mass and fork reference before comparing anti-squat and anti-rise.</p>
     <small>dx is signed change in axle X from top-out. lr is vertical wheel travel per mm of shock compression. Match the reference’s definition of growth. Choose BB to axle Δ for a change in rear center distance. Kickback is positive backward. Extra headers include x, y, cx, cy, path, pathLr and center.</small>
    </div>}
    </div>
   </div>
 </div>
}
