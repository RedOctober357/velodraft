import React,{useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,Download,FileSpreadsheet,FileText,Pause,Play,RotateCcw} from 'lucide-react'
import {useV} from '../studio'
import {Button,Section,Select,Hint,Switch,NumberBox,Segment,IconButton} from '../Controls'
import {WorkHeader,WorkReveal} from '../Stays'
import {saveOutput} from '../bridge'
import {compactU,compact} from '../math'
import {SheetPreview} from '../print/svg'
import {pdfFile} from '../print/pdf'
import {withDir} from '../jig'
import {bounds,tandem,rig,type Key,type Station,type Config,type Form} from './geometry'
import {fitSketch,tandemCsv,tandemSheets,station} from './drawing'
import {body} from './riders'
import {Fabrication} from './Fabrication'
import './tandem.css'

export function Tandem(){
 const v=useV(),{prefs,doc,s,sub,setSub}=v
 const {unit:u,digits,shop}=prefs
 const [shopMode,fabricate]=useState(sub==='tandem-fabrication')
 const [origin,setOrigin]=useState<Station>('captain'),[phase,setPhase]=useState(315)
 const [busy,setBusy]=useState(false),[rolling,play]=useState(false),[panel,setPanel]=useState<'fit'|'jig'|'members'>('fit')
 const [bodies,showBodies]=useState(false),[feet,shoes]=useState(true),[output,open]=useState(false)
 const actions=useRef<HTMLDivElement>(null),issues=useRef<HTMLDivElement>(null)
 const scene=useMemo(()=>({doc,s}),[doc,s]),d=useMemo(()=>tandem(scene),[scene]),{o}=d
 const jig=useMemo(()=>rig(scene,d,origin,shop,u,digits),[scene,d,origin,shop,u,digits])
 const update=(patch:Config)=>v.draw({tandem:{...doc.drawing.tandem,...patch}})
 const num=(k:Key,label:string,unit='mm')=>{
    const [min,max]=bounds[k]
    return <NumberBox label={label} unit={unit} min={min} max={max} v={o[k]} digits={unit==='T'?0:2}
      set={value=>update({[k]:unit==='T'?Math.round(value):value})}/>
 }
 const profile=(who:Station)=><Section name={station(who)+' measurements'} open={false}>
  <div className="td-rider" role="group" aria-label={station(who)+' measurements'}>
  <Select label="Rider profile" value={doc.drawing.tandem?.[who]?'copy':''} options={[['','Follow master fit'],...(doc.drawing.tandem?.[who]?[['copy','Study measurements'] as const]:[]),...prefs.riders.map((r,i)=>[String(i),r.name] as const)]} set={id=>{
    if(id==='copy')return
    const r=id?prefs.riders[Number(id)]:undefined
    const values=r?body(v.g,r.fields):undefined
    update({[who]:values,...(who==='captain'?{frontHeel:undefined}:{backToe:undefined})})
   }}/>
  {([['femur','Thigh'],['tibia','Lower leg'],['torso','Torso'],['torsoAngle','Torso angle'],['arm','Arm total'],['forearm','Forearm']] as const).map(([k,n])=>
   <NumberBox key={k} label={n} unit={k==='torsoAngle'?'°':'mm'} min={k==='torsoAngle'?0:25} max={k==='torsoAngle'?90:1400} v={o[who][k]} set={value=>update({[who]:{...o[who],[k]:value}})}/>)}
  <Hint>Load measurements from Fit or edit this station. The study copies dimensions without the profile name.</Hint>
  </div>
 </Section>
 const fmt=(n:number)=>compactU(n,u,digits)+' '+u
 const delta=(n:number)=>(n>0?'+':'')+fmt(n)
 const sketch=useMemo(()=>fitSketch(scene,d,origin,258,116,phase,feet,u,digits,bodies),[scene,d,origin,phase,feet,u,digits,bodies])
 const checks=[...d.problems,...jig.warnings,...d.notes]
 const run=async(file:'pdf'|'csv')=>{
   if(busy||d.problems.length)return
   setBusy(true);play(false)
   try{
     const data=file==='pdf'?await pdfFile(tandemSheets(scene,d,origin,jig,prefs.print,u,digits),doc,'Tandem layout study'):tandemCsv(d,origin,jig)
     if(await saveOutput(doc.name+' - Tandem '+station(origin)+' reference',file,data))v.say('Saved the tandem study.','ok')
   }catch(error){v.problem(error)}finally{setBusy(false)}
 }
 useEffect(()=>{
   if(sub==='tandem-fabrication'){play(false);fabricate(true);setSub('');return}
   if(sub!=='tandem-output'||shopMode)return
   play(false)
   if(!output){open(true);return}
   actions.current?.focus({preventScroll:true})
   actions.current?.scrollIntoView({block:'nearest'})
   setSub('')
 },[sub,setSub,output,shopMode])
 useEffect(()=>{
   if(!rolling||v.modal)return
   const timer=setInterval(()=>setPhase(p=>(p+4)%360),50)
   return ()=>clearInterval(timer)
 },[rolling,v.modal])
 const metrics=(rows:[string,string][])=>rows.map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)
 const alternative=station(origin==='captain'?'stoker':'captain')
 const note=d.chain.dx>0?'longer':'shorter'
 if(doc.design.linkage||!doc.design.g.bbPresent)return <div className="td-main"><div className="td-body">
   <h2>Tandem layout</h2><Hint warning>{d.problems[0]}</Hint><div><Button icon={ArrowLeft} onClick={()=>v.inspect('Geometry')}>Back to geometry</Button></div>
 </div></div>
 if(shopMode)return <Fabrication {...{scene,plan:d,origin,jig,setOrigin,update}} back={()=>fabricate(false)}/>
 return <>
 {!v.collapsed&&<aside className="inspector shopcol td-inspector">
  <WorkHeader title="Tandem"/>
  <div className="scroll">
   <button className="textlink" onClick={()=>v.inspect('Geometry')}><ArrowLeft size={14}/>Master geometry</button>
   <Section name="Rear bay">
    <Select label="Layout" value={o.layout} set={layout=>update({layout:layout as Form})} options={[['diamond','Double diamond'],['lateral','Continuous lateral'],['low','Low step']]}/>
    {num('span','BB spacing X')}{num('rise','Stoker BB rise')}{num('rear','Rear center')}
    <Switch label="Cross brace" value={o.brace} set={brace=>update({brace})}/>
   </Section>
   <Section name="Stoker">
    {num('backSeat','Seat angle','°')}{num('backTube','Seat C–T')}{num('backHeight','BB to saddle')}{num('backSlide','Saddle shift')}
    {num('stemStation','Clamp above C–T')}{num('stemLength','Stem back')}{num('stemRise','Stem rise')}
    {num('backCrank','Crank length')}{num('backToe','Toe past pedal')}
   </Section>
   <Section name="Captain" open={false}>
    <Hint>Seat axis and front triangle come from the master. Contact changes here stay in the study.</Hint>
    {num('frontHeight','BB to saddle')}{num('frontSlide','Saddle shift')}{num('frontCrank','Crank length')}{num('frontHeel','Heel behind pedal')}
    {num('barX','Bar X change')}{num('barY','Bar Y change')}
   </Section>
   <Section name="Timing drive" open={false}>
    <Segment label="Timing ring side" value={o.timing} onChange={timing=>update({timing})} options={[['left','Left'],['right','Right']]}/>
    {num('teeth','Both rings','T')}{num('phase','Crank phase','°')}{num('takeup','Adjustment ± X')}
    <Hint>Matched timing rings, 12.7 mm pitch. The stoker drives the rear wheel.</Hint>
   </Section>
   {profile('captain')}{profile('stoker')}
   <Section name="Tube landings" open={false}>
    {o.brace&&num('braceFoot','From CB along keel')}
    {o.layout==='lateral'&&<>{num('lateralDrop','Lateral below C–T')}{num('lateralHead','Above head base')}</>}
    {num('joinDrop','Rear top below C–T')}{num('seatDrop','Stays below C–T')}{num('stOD','Stoker seat OD')}
   </Section>
   <Section name="Fixture limits" open={false}>
    {num('headTravel','Head X reach')}{num('rearTravel',jig.arm?'Rear arm reach':'Rear X reach')}
    <Hint>Enter the available reach measured from the reference shell. Zero leaves this limit unchecked.</Hint>
    <button className="textlink" onClick={()=>v.go('Fixture')}>Edit jig calibration</button>
   </Section>
   <Button icon={RotateCcw} disabled={!doc.drawing.tandem} onClick={()=>v.draw({tandem:undefined})}>Reset tandem study</Button>
  </div>
 </aside>}
 <div className="td-main" role="region" aria-label="Tandem layout">
  <WorkReveal/>
  <div className="td-body">
   <div className="td-heading">
    <div><span>Geometry / {doc.name}</span><h2>Tandem layout</h2></div>
    <div><Segment label="Reference BB" value={origin} onChange={setOrigin} options={[['captain','Captain BB'],['stoker','Stoker BB']]}/>
     <Button icon={FileText} kind="primary" onClick={()=>{play(false);fabricate(true)}}>Fabrication</Button>
     <Button icon={Download} aria-expanded={output} aria-controls={output?'td-files':undefined} onClick={()=>open(!output)}>Study files</Button></div>
   </div>
   {output&&<div id="td-files" ref={actions} className="td-card td-output" tabIndex={-1} role="group" aria-label="Tandem study files">
    <strong>{station(origin)} BB origin</strong>
    <div><Button icon={FileText} disabled={!!d.problems.length||busy} onClick={()=>run('pdf')}>Layout PDF</Button>
     <Button icon={FileSpreadsheet} disabled={!!d.problems.length||busy} onClick={()=>run('csv')}>Station CSV</Button></div>
    {d.problems.length?<p role="status" className="td-blocked"><b>Export on hold.</b> {d.problems[0]} <button className="textlink" onClick={()=>issues.current?.focus()}>Review checks</button></p>:
      <p>The PDF includes the two-station drawing, fixture readings and reference spans. The CSV uses mm and degrees.</p>}
   </div>}
   <div className="td-card">
    <div className="td-metrics">{metrics([['Wheelbase',fmt(d.wheelbase)],['BB centers',fmt(d.chain.center)],['Captain BB height',fmt(s.m.bbHeight)],['Stoker BB height',fmt(s.m.bbHeight+o.rise)]])}</div>
    <SheetPreview sheet={sketch} className="td-plot"/>
    <div className="td-motion">
     <IconButton icon={rolling?Pause:Play} title={rolling?'Pause cranks':'Play cranks'} onClick={()=>play(!rolling)}/>
     <input type="range" aria-label="Captain crank angle" aria-valuetext={phase+' degrees'} min={0} max={359} value={phase} onChange={e=>{play(false);setPhase(Number(e.currentTarget.value))}}/>
     <span>{phase}°</span><Switch label="Riders" value={bodies} set={showBodies}/><Switch label="Shoe guides" value={feet} set={shoes}/>
    </div>
   </div>
   <div className="td-row">
    <Segment label="Study details" value={panel} onChange={setPanel} options={[['fit','Riders & drive'],['jig','Fixture'],['members','Tube spans']]}/>
    {checks.length?<button className="textlink" onClick={()=>issues.current?.focus()}>{d.problems.length?'Review required · ':''}{checks.length+(checks.length===1?' check':' checks')}</button>:<span>Layout study</span>}
   </div>
   {panel==='fit'&&<div className="td-columns">
    <section className="td-card">
     <h3>Rider stations</h3>
     <table aria-label="Rider comparison"><thead><tr><th scope="col">Dimension</th><th scope="col">Captain</th><th scope="col">Stoker</th></tr></thead>
     <tbody>{([['Seat angle',compact(s.m.seatAngle)+'°',compact(o.backSeat)+'°'],['Saddle to bar X',fmt(d.capReach),fmt(d.backReach)],
      ['Bar above saddle',delta(d.capBar.y-d.cSeat.y),delta(d.backBar.y-d.bSeat.y)],['Pedal to ground',fmt(d.capFloor),fmt(d.backFloor)],['Leg reach reserve',fmt(d.riders.captain.legReserve),fmt(d.riders.stoker.legReserve)]])
      .map(([a,b,c])=><tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody></table>
     <p>Minimum horizontal shoe gap over one turn <b>{fmt(d.footGap)}</b>. Stoker stem to captain rail area <b>{fmt(d.postRoom)}</b>.</p>
     {bodies&&<p>Side view only. The stoker grips at the bar center. A dashed red line indicates a reach conflict.</p>}
    </section>
    <section className="td-card">
     <h3>Timing chain <small>{o.teeth} T pair · {o.timing} · {o.phase}° phase</small></h3>
     <div className="td-options" role="group" aria-label="Even link count">{[-2,-1,0,1,2].map(slot=><button key={slot} aria-pressed={slot===o.slot} onClick={()=>update({slot})}>{d.chain.links+2*(slot-o.slot)}</button>)}</div>
     <p><b>{d.chain.links} links</b> at {fmt(d.chain.pitch)} pitch. {Math.abs(d.chain.dx)<.005?'Centers match the nominal length.':'Set the horizontal centers '+fmt(Math.abs(d.chain.dx))+' '+note+' for the nominal pitch length.'}</p>
     <p>Available each way <b>{fmt(o.takeup)}</b>. {d.chain.available<-.001?'Outside adjustment.':'Within the entered adjustment.'} Check actual chain slack.</p>
     <p>Stoker final drive <b>{v.g.ring} / {d.drive.teeth} T</b>. Direct pitch path {fmt(d.drive.length)} before derailleur routing.</p>
    </section>
   </div>}
   {panel==='jig'&&<div className="td-card">
    <h3>{jig.style.name} <small>{jig.axes} · {station(origin)} BB at zero</small></h3>
    <p><b>{alternative} BB</b> on raw jig axes · X {delta(jig.second.x)} · Y {delta(jig.second.y)}. Forward and up positive. Apply the second fixture’s offsets separately.</p>
    <table aria-label="Tandem jig"><thead><tr><th>Reference</th><th>Datum</th><th>With jig zero</th></tr></thead>
     <tbody>{jig.rows.map(r=><tr key={r.code}><th>{r.code} · {r.title}{r.warning?' · '+r.warning:''}</th><td>{withDir(r,false,u,digits)}</td><td>{withDir(r,true,u,digits)}</td></tr>)}</tbody>
    </table>
    <p>{jig.jigWord} · {jig.orientation}. Confirm tower reach from both origins and recheck datums after any re-clamping.</p>
   </div>}
   {panel==='members'&&<div className="td-card">
    <h3>Reference spans <small>Side projection</small></h3>
    <p>Lengths join the indicated points in the drawing plane. Bends, side offsets and miters are excluded. Rear tire to straight stoker seat tube <b>{fmt(d.tireGap)}</b>.</p>
    <table aria-label="Tandem members"><thead><tr><th>Member</th><th>Span</th></tr></thead>
    <tbody>{d.members.map(r=><tr key={r.code}><th>{r.code} · {r.name}</th><td>{fmt(r.length)}</td></tr>)}</tbody></table>
   </div>}
   {checks.length>0&&<div className="td-card td-notes" role="region" aria-label="Layout checks" tabIndex={-1} ref={issues}><h3>Layout checks</h3>
    {checks.map((n,i)=><Hint key={i} warning={i<d.problems.length+jig.warnings.length}>{n}</Hint>)}</div>}
   <div className="td-foot">Use Fabrication for tandem cuts and jig sheets. Save the project to keep this layout. The main drawing, 3D model, standard exports and workshop packet still describe the single-rider master. Verify fit and load capacity separately.</div>
  </div>
 </div>
 </>
}
