import React,{useEffect,useRef,useState} from 'react'
import {AlignStartVertical,Check,ChevronRight,ClipboardCheck,CopyPlus,FileDown,FileSpreadsheet,RotateCcw,TriangleAlert,X} from 'lucide-react'
import {Button,IconButton,Hint,Section,Segment,Select,Switch,NumberBox} from './Controls'
import {WorkHeader,WorkReveal} from './Stays'
import {useV} from './studio'
import {fixture} from './jig'
import {rpc,errorText,saveOutput} from './bridge'
import {compact,compactU,parseField,parseLength} from './math'
import {pdfFile} from './print/pdf'
import {Doc} from './types'
import {fields,fitSheets,fitCsv,display,resultRows,stages,strategies,initial,type Field,type Report,type Session} from './fitStudy'
import {FitLog} from './FitLog'
import {AlignmentTable} from './alignment/Alignment'
import './asBuilt.css'

// A study is scoped to this exact drawing and calibrated jig. Moving
// between Workshop pages cannot apply old readings to another setup.
const work=new WeakMap<Doc,Map<string,{session:Session,selected:string}>>()
function ReadingBox({field:f,delta,value,edit}:{field:Field,delta:boolean,value?:number,edit:(n?:number)=>void}){
 const {unit,digits}=useV().prefs
 const [draft,type]=useState<string>(),edited=useRef(false)
 useEffect(()=>{if(value==null)type(undefined)},[value])
 const fmt=(n:number)=>f.degree?compact(n,2):compactU(n,unit,digits)
 const current=value==null?'':!Number.isFinite(value)?'Invalid':fmt(delta?value-f.base:value)
 const parse=(s:string)=>f.degree?parseField(s):parseLength(s,unit)
 function done(text:string){
    if(!text.trim()){if(value!=null)edit();type(undefined);return}
    if(text===current&&!edited.current){type(undefined);return}
    const n=parse(text)
    if(!Number.isFinite(n)){edit(NaN);return}
    type(undefined);edit(n+(delta?f.base:0))
 }
 const fixed=value!=null&&Number.isFinite(value)
 return <div className={'ab-read'+(fixed?' recorded':'')} data-field={f.key}>
  <label><span>{f.key.length===2&&<b>{f.key}</b>}{f.label}<small>Design {fmt(f.base)}{f.degree?'°':' '+unit}</small></span>
   <div><input aria-label={f.key+' '+f.label} inputMode="decimal" value={draft??current} placeholder={delta?'±':'—'} aria-invalid={value!=null&&!fixed} onInput={()=>{edited.current=true}} onChange={e=>type(e.target.value)} onFocus={e=>{edited.current=false;e.target.select()}} onBlur={e=>done(e.target.value)}
     onKeyDown={e=>{if(e.key==='Escape'){edited.current=false;type(undefined);e.currentTarget.value=current;e.stopPropagation();e.currentTarget.blur()}if(e.key==='Enter')e.currentTarget.blur()}}/><small>{f.degree?'°':unit}</small></div>
  </label>
  <IconButton size={14} title={(value!=null?'Clear ':'Use design for ')+f.key+' '+f.label} icon={value!=null?X:Check} onClick={()=>{type(undefined);edit(value!=null?undefined:f.base)}}/>
 </div>
}

export function AsBuilt(){
 const v=useV()
 const [alignment,select]=useState(v.sub==='frame-alignment')
 useEffect(()=>{
   if(v.sub==='frame-alignment'||v.sub==='side-fit'){
     select(v.sub==='frame-alignment')
     v.setSub('')
   }
 },[v.sub])
 if(v.doc.design.linkage)return <div className="shopspace"><div className="shopbar"><h2>As built</h2><Button onClick={()=>v.go('Fixture')}>Fixture</Button></div><Hint warning>A moving axle needs pivot measurements. This fit is for a rigid rear triangle.</Hint></div>
 if(alignment)return <AlignmentTable key={v.version} back={()=>select(false)}/>
 const stamp=JSON.stringify(v.prefs.shop.jig)
 return <FitStudy key={stamp+'-'+v.version} stamp={stamp}/>
}

function FitStudy({stamp}:{stamp:string}){
 const v=useV(),{prefs,doc,m}=v,{unit,digits,shop}=prefs
 const {j,style,vertical,rows,arm}=fixture(v.data,shop)
 const {scale,geometry,tubes,all}=fields(v.data,rows,vertical)
 const saved=work.get(doc)?.get(stamp)
 const [reload,resetFields]=useState(0)
 const [r,set]=useState<Session>(()=>saved?.session??initial())
 const [selected,choose]=useState(saved?.selected??'headAngle'),[pending,wait]=useState(false)
 const [result,show]=useState<{source:Session,report?:Report,problem?:string}>()
 const [limits,mark]=useState<Record<string,boolean>>({})
 const limit=(k:string)=>(valid:boolean)=>mark(prev=>!!prev[k]===!valid?prev:{...prev,[k]:!valid})
 const invalidLimit=Object.keys(limits).find(k=>limits[k])
 const stage=r.stage,actual=stage==='complete',front=stage==='front'
 const keys=Object.keys(r.readings),missing=front?scale.filter(f=>!['R1','R2','S2'].includes(f.key)&&r.readings[f.key]==null):[]
 const invalid=keys.find(k=>!Number.isFinite(r.readings[k]))
 const missingAngle=actual&&!vertical&&!r.levelDatum&&r.readings.H3==null&&keys.some(k=>['H1','H2','R2','S1'].includes(k)||!arm&&k==='R1')
 const message=invalidLimit?'Check '+invalidLimit+' in Fit options. Confirm the restored value or enter a new one.':missingAngle?'Enter H3 as clamped or confirm the fixture was measured from level.':invalid?'Check the value for '+invalid+'.':missing.length?'Enter '+missing.map(f=>f.key).join(', ')+' to locate the welded front.':!keys.length?'Enter the measurements you have. Leave the rest blank.':''
 const update=(changes:Partial<Session>)=>set(prev=>({...prev,...changes}))
 const edit=(k:string,n?:number)=>set(prev=>{
    const readings={...prev.readings}
    if(n==null)delete readings[k];else readings[k]=n
    return {...prev,readings}
 })
 const generation=useRef(0)
 useEffect(()=>{
    const map=work.get(doc)??new Map<string,{session:Session,selected:string}>()
    map.set(stamp,{session:r,selected});work.set(doc,map)
 },[r,doc,stamp,selected])
 useEffect(()=>{
    const token=++generation.current
    if(message)return
    const timer=setTimeout(()=>void rpc<Report>('as_built',{doc,jig:j,...r}).then(report=>{
       if(token===generation.current)show({source:r,report})
    }).catch(e=>{if(token===generation.current)show({source:r,problem:errorText(e)})}),170)
    return ()=>{clearTimeout(timer);++generation.current}
 },[r,doc,stamp,message])
 const report=!message&&result?.source===r?result.report:undefined
 const problem=message||(result?.source===r?result.problem:'')
 const t=report?.trials.find(t=>t.policy===selected)??report?.trials[0]
 const values=actual&&t&&t.rank<5?undefined:t?.values,hasRear=r.readings.R1!=null&&(!vertical||r.readings.R2!=null)||r.readings.chainstay!=null||r.readings.chainX!=null
 const fmt=(n?:number,degree=false,sign=false)=>display(n,degree,unit,digits,sign)
 const field=(f:Field)=><ReadingBox key={f.key+unit+r.delta+reload} field={f} delta={r.delta} value={r.readings[f.key]} edit={n=>edit(f.key,n)}/>
 const activate=(stage:Session['stage'])=>{
    if(stage===r.stage)return
    update({stage});choose(stage==='complete'?'actual':'headAngle')
 }
 const orientation=report?.clampedAngle!=null?' · clamped at '+fmt(report.clampedAngle,true):''
 const reference=(j.name?j.name+' / ':'')+style.name+' · '+j.face+' face · '+(vertical?'head vertical':arm?'rear arm':'level X/Y')+orientation+' · '+fmt(m.forkSagged)+' '+unit+' fork axial at design sag'
 const copyEpoch=useRef(0)
 React.useLayoutEffect(()=>()=>{++copyEpoch.current},[r,doc,stamp,t?.policy,invalidLimit])
 const save=async(mode:'csv'|'pdf'|'copy')=>{
    if(pending||!report||!t||!values)return
    wait(true)
    const token=copyEpoch.current
    try{
       const label=stages[stage]+' · '+strategies[t.policy]+' · '+(t.ok?'Study':'HOLD')
       const name=doc.name+' - '+stages[stage]+' - '+strategies[t.policy]
       if(mode==='copy'){
         if(!t.ok)return
         const copy=await rpc<Report>('as_built',{doc,jig:j,...r,copy:t.policy})
         if(token!==copyEpoch.current)return
         const trial=copy.trials[0]
         if(!trial?.doc||!trial.ok)throw Error(trial?.holds.join(' ')||'Review this trial again.')
         const path=await rpc<string|null>('save',{doc:trial.doc,path:'',variant:true})
         if(path)v.say('Saved a separate bike. The source drawing is unchanged.','ok')
       }else{
         const table=resultRows(all,r,t,unit),flags=[...t.holds,...t.errors,...t.warnings]
         const data=mode==='csv'?fitCsv(table,label+' · '+reference,flags):await pdfFile(fitSheets(prefs.print,doc,table,label,reference,flags,digits),doc,'Frame measurements')
         if(token===copyEpoch.current&&await saveOutput(name,mode,data))v.say('Saved the measurement comparison.','ok')
       }
    }catch(e){if(token===copyEpoch.current)v.problem(e)}finally{wait(false)}
 }
 const check=values&&t?.residuals?all.filter(f=>r.readings[f.key]!=null):[]
 const fromStart=!!report?.clampedAngle
 return <>
 {!v.collapsed&&<aside className="inspector shopcol ab-controls">
   <WorkHeader title="Measurements"/>
   <div className="pinControls">
    <Button icon={AlignStartVertical} onClick={()=>v.setSub('frame-alignment')}>Alignment table</Button>
    <Select aria="Build stage" value={stage} set={stage=>activate(stage as Session['stage'])} options={Object.entries(stages) as [string,string][]}/>
    <Segment label="Enter measurements as" value={r.delta?'change':'actual'} onChange={val=>update({delta:val==='change'})} options={[[ 'actual','Actual value'],['change','Change ±']]}/>
   </div>
   <div className="scroll" key={stage}>
    <FitLog session={r} policy={selected} fields={all} invalid={!!invalid||!!invalidLimit||pending}
      recall={(s,policy)=>{show(undefined);mark({});set(s);choose(policy);resetFields(n=>n+1)}}/>
    <Section name="Fixture readings">
      <div className="ab-tip">{vertical?'Head tube vertical. S1 is the difference between the seat and head axes.':'Use signed scales with stored zero corrections.'} {arm?'R1 measures arm length. R2 is the arm angle.':'R1 reads back. R2 reads up.'} {!vertical&&stage==='loose'?'Read from level.':''}</div>
      {scale.map(field)}
      {!vertical&&stage!=='loose'&&<Switch label="Fixture measured from level" sub="Only turn on for readings at the riding angle. Otherwise enter H3 as clamped." value={r.levelDatum} set={levelDatum=>update({levelDatum})}/>}
      <div className="ab-tip">Leave unknowns blank. Use ✓ only if you verified the design value.</div>
    </Section>
    <Section key={'bike-'+stage} name="Bike measurements" open={!front}>
      <div className="ab-tip">Angles are from level on the wheels. Rear center runs from BB center to axle.</div>
      {geometry.slice(0,10).map(field)}
    </Section>
    <Section key={stage} name="Measured tubes" open={stage==='loose'}>
      <div className="ab-tip">Tip and root spans require two resolved cuts on a straight tube. Center chord is the direct distance between joint datums.</div>
      {tubes.map(field)}
    </Section>
    <Section name="Fit options" key={'options-'+reload} open={false}>
      {!actual&&<Switch label="Vary rear center" value={r.freeRear||hasRear} disabled={hasRear} set={freeRear=>update({freeRear})}/>}
      <NumberBox label="Length tolerance" validity={limit('length tolerance')} v={r.tolerance} min={.0001} max={5} set={tolerance=>update({tolerance})}/>
      <NumberBox label="Angle tolerance" validity={limit('angle tolerance')} unit="°" v={r.angleTolerance} min={.0001} max={1} set={angleTolerance=>update({angleTolerance})}/>
      <div className="ab-tip">Fit errors above {compact(r.tolerance,4)} mm or {compact(r.angleTolerance,4)}° put a trial on hold. These limits do not qualify a weld.</div>
    </Section>
    <Button icon={RotateCcw} disabled={!keys.length} onClick={()=>update({readings:{}})}>Clear measurements</Button>
   </div>
 </aside>}
 <div className="shopspace ab-main">
   <div className="shopbar"><WorkReveal/><h2>{stages[stage]}</h2>
    <div className="grow"/><Button icon={AlignStartVertical} onClick={()=>v.go('Fixture')}>Fixture</Button>
    <Button icon={FileSpreadsheet} disabled={!values||pending} onClick={()=>void save('csv')}>CSV</Button>
    <Button icon={FileDown} disabled={!values||pending} onClick={()=>void save('pdf')}>Report PDF</Button>
    <Button kind="primary" icon={CopyPlus} disabled={!t?.ok||pending} onClick={()=>void save('copy')}>Save as new bike</Button>
   </div>
   <div className="ab-scroll"><div className="ab-body">
   <div className="ab-title"><div><div className="overline">{reference}</div><h2>{front?'Place the rear axle':actual?'Inspect the finished frame':'Fit the cut tubes'}</h2></div><span>{keys.length} entered</span></div>
   <p>{front?'Hold the welded front together and compare the remaining choices.':actual?'Measure the frame as it stands. This is an inspection, with no adjustment instructions.':'Enter finished tube spans or known dimensions. Each entered value constrains the trial.'} Unmeasured tube lengths and offsets start at design.</p>
   {problem||!report||!t?<div className="ab-card ab-start" role="status">
     <ClipboardCheck size={32}/><h3>{problem||'Checking measurements…'}</h3>
     {problem&&<><p>{front?'Measure the head location and seat setting from the shell.':actual?'Use the head, seat and rear scales or equivalent independent measurements.':'Use a finished length from the same two reference points as the drawing.'}</p>
       <div className="ab-map">{scale.filter(f=>stage!=='front'||!f.key.startsWith('R')).map(f=><button key={f.key} onClick={()=>{v.setCollapsed(false);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('[data-field="'+f.key+'"] input')?.focus())}}>
        <strong>{f.key} · {f.label}</strong><span>{r.readings[f.key]==null?'Design ':'Entered '}{fmt(r.readings[f.key]??f.base,f.degree)}{f.degree?'':' '+unit}</span><ChevronRight size={15}/>
       </button>)}</div>
       <p>Head length {fmt(m.headLength)} {unit} · Seat C–T {fmt(m.seatCT)} {unit} · Rear center {fmt(m.chainstay)} {unit}</p></>}
   </div>:<>
   {!actual&&<div className="ab-options">{report.trials.map(opt=><button key={opt.policy} aria-pressed={t===opt} onClick={()=>choose(opt.policy)}>
    <strong>{strategies[opt.policy]}{!opt.ok?<TriangleAlert size={15}/>:t===opt?<Check size={16}/>:null}</strong>
    {opt.values?<><span>{fmt(opt.values.headAngle,true)} head · {fmt(opt.values.seatAngle,true)} seat</span><span>{fmt(opt.values.drop)} drop · {fmt(opt.values.reach)} reach</span></>:<span>Review inputs</span>}
    </button>)}</div>}
   {!t.ok&&<div className="ab-card ab-hold" role="alert"><h3>Review measurements</h3>{[...t.holds,...t.errors].map((w,i)=><p key={i}>{w}</p>)}</div>}
   {t.warnings.map((w,i)=><Hint warning key={i}>{w}</Hint>)}
   {values&&<>
   {!actual&&t.ok&&<div className="ab-moves">{rows.filter(q=>q.code[0]==='R').map(q=>{
      const n=values[q.code],diff=n-(r.readings[q.code]??q.read),degree=q.unit==='°'
      const unitStep=degree?0.01:10**-digits
      const small=fmt(Math.abs(diff),degree)===(degree?'0°':'0')
      const amount=small?'<'+compact(unitStep,Math.max(2,digits))+(degree?'°':''):fmt(Math.abs(diff),degree)
      const toward=arm&&!degree?diff>0?'longer':'shorter':(diff>0?q.positive:q.negative).toLowerCase()
      const direction=Math.abs(diff)<1e-5?'No change':amount+(degree?'':' '+unit)+' '+toward
      return <div key={q.code}><span>{q.code} · {q.title}</span><b>{fmt(n,degree)}{degree?'':' '+unit}</b><span>{direction} from {r.readings[q.code]!=null?'entered':'design'}</span></div>
   })}</div>}
   <div className="ab-panel">
     <div className="ab-card"><h3>{actual?'Fixture comparison':'Fixture settings'}<small>{unit} / °</small></h3>
     <table><thead><tr><th>Scale</th><th>Design</th><th>Entered</th><th>Result</th><th>Δ design</th></tr></thead>
     <tbody>{scale.map(f=><tr key={f.key}><td><b>{f.key}</b> {f.label}</td><td>{fmt(f.base,f.degree)}</td><td>{fmt(r.readings[f.key],f.degree)}</td><td>{fmt(values[f.key],f.degree)}</td><td>{fmt(values[f.key]-f.base,f.degree,true)}</td></tr>)}</tbody></table>
     <p>{fromStart?'Entered values use the clamped angle. Results use the riding position.':vertical?'The head and rear scales share the rotated axes.':'Results use level X/Y.'}</p>
     </div>
     <div className="ab-card"><h3>Bike on wheels<small>{unit} / °</small></h3>
     <table><thead><tr><th>Geometry</th><th>Design</th><th>Result</th><th>Δ design</th></tr></thead>
     <tbody>{geometry.filter((_,i)=>i<6||i>=9&&i<13).map(f=><tr key={f.key}><td>{f.label}</td><td>{fmt(f.base,f.degree)}</td><td>{fmt(values[f.key],f.degree)}</td><td>{fmt(values[f.key]-f.base,f.degree,true)}</td></tr>)}</tbody></table>
     </div>
   </div>
   <div className="ab-card"><h3>Check the readings<small>Calculated at the original jig angle</small></h3>
    <table><thead><tr><th>Measurement</th><th>Entered</th><th>Fitted</th><th>Fit error</th></tr></thead><tbody>{check.map(f=>{
      const residual=t.residuals![f.key],measured=r.readings[f.key]
      return <tr key={f.key} className={Math.abs(residual)>(f.degree?r.angleTolerance:r.tolerance)+1e-7?'ab-bad':''}><td>{f.key.length===2&&<b>{f.key} </b>}{f.label}</td><td>{fmt(measured,f.degree)}</td><td>{fmt(measured+residual,f.degree)}</td><td>{fmt(residual,f.degree,true)}</td></tr>
    })}</tbody></table>
    <p>{actual?'Inspection only.':(report.freeRear?'Rear center can vary.':'Rear center stays at design.')+' Closest fit balances reach, stack, drop, both angles and rear center. One degree counts as 10 mm.'} Check lateral alignment and cut contact separately.</p>
   </div>
   <div className="ab-card"><h3>Tube changes<small>{unit}</small></h3><table><thead><tr><th>Member</th><th>Design</th><th>Result</th><th>Δ design</th></tr></thead><tbody>{tubes.filter(f=>!f.key.endsWith('.roots')).map(f=>{
      const fit=values[f.key]
      return <tr key={f.key}><td>{f.label}</td><td>{fmt(f.base)}</td><td>{fmt(fit)}</td><td>{fmt(fit==null?undefined:fit-f.base,false,true)}</td></tr>
    })}</tbody></table>
    <p>Recheck both ends and clocking before cutting. Save a separate bike and regenerate affected shop sheets. The original drawing and its riding setups stay intact. Only the active setup goes into the copy.</p>
   </div>
   </>}
   </>}
   </div></div>
 </div></>
}
