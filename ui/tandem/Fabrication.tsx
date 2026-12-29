import React,{useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,Box,Download,FileSpreadsheet,FileText,PencilRuler,Printer} from 'lucide-react'
import {Button,Hint,NumberBox,Section,Segment,Select,Switch} from '../Controls'
import {WorkHeader,WorkReveal} from '../Stays'
import {useV} from '../studio'
import type {Scene} from '../types'
import {compactU,compact,clock} from '../math'
import {withDir} from '../jig'
import {hasCutter,angleValue,sawSize,sawRange,tiltWords,faceCue} from '../shop'
import {SheetPreview} from '../print/svg'
import {pdfFile} from '../print/pdf'
import {saveOutput} from '../bridge'
import {Viewer} from '../scene/Viewer'
import {station} from './drawing'
import {type Config,type Plan,type Station,type Form} from './geometry'
import {assembly,layoutSheet} from './partsView'
import {shopSheets,type SectionId} from './shopSheets'
import {type Part,type Fabrication as Build,type Jig,type Work,type Run,axesDxf,factoryStock,inside,quality,ready,shopCsv,solveWork,stations,stockKey,passes,warnings,endAt,onReceiver} from './shop'
import './fabrication.css'

type Props={scene:Scene,plan:Plan,origin:Station,jig:Jig,setOrigin:(v:Station)=>void,update:(c:Config)=>void,back:()=>void}
const partName=(p:Part)=>p.code+' · '+p.name
const selected=(work:Work|undefined,id:string)=>work?.parts.find(p=>p.code===id)??work?.parts.find(p=>stockKey(p.code)===stockKey(id))??work?.parts.find(p=>p.code==='K')
function Stock({part,props}:{part?:Part,props:Props}){
 const {scene:{doc,s},plan:{o},update,back}=props,v=useV()
 const fab=doc.drawing.tandem?.fabrication??{}
 const change=(c:Build)=>update({fabrication:{...fab,...c}})
 const name=part?stockKey(part.code):''
 const key=fab.stock?.[name]??{}
 const t=part?.profile
 const editable=factoryStock(name)
 const patch=(p:typeof key)=>change({stock:{...fab.stock,[name]:{...key,...p}}})
 const reset=()=>{
   const stock={...fab.stock}
   delete stock[name]
   change({stock,...(name==='SB'?{width:undefined}:{})})
 }
 return <aside className="inspector shopcol td-inspector">
   <WorkHeader title="Tandem"/>
   <div className="scroll">
    <button className="textlink" onClick={back}><ArrowLeft size={14}/>Layout & riders</button>
    <Section name={part?partName(part):'Tube stock'} key={name}>
     {t&&editable?<>
       <Select label="Material" options={['Steel','Stainless','Titanium','Aluminium']} value={t.material} set={material=>patch({material})}/>
       <NumberBox label={name==='SB'?'Stoker shell OD':'Outside diameter'} v={t.h} min={name==='SB'?25:name==='ST'?16:8} max={name==='ST'?64:100} set={od=>name==='ST'?update({stOD:od}):patch({od})}/>
       {name==='SB'&&<NumberBox label="Stoker shell width" v={fab.width??doc.design.g.bbWidth} min={40} max={200} set={width=>change({width})}/>}
       <NumberBox label="Wall" v={t.wall} min={.1} max={Math.min(15,t.h/2-.01)} set={wall=>patch({wall})}/>
       <NumberBox label="Usable stock" v={t.stock} min={0} max={6000} set={length=>patch({length})}/>
       <Hint>{name==='SB'?'Finished width is the distance between the two faces.':name!==part?.code?'Both pieces use this size. Check inventory for each blank.':'Straight round stock. Zero stock length skips the inventory check.'}</Hint>
       {(fab.stock?.[name]||name==='SB'&&fab.width!=null)&&<button className="textlink" onClick={reset}>Reset this stock</button>}
     </>:t?<Hint>{part?.bay==='Captain'?'Inherits the tube, wall and bends from the master.':'Uses master stay or bridge stock at the stoker shell. Set the unassigned ends below.'}</Hint>:<Hint>Select a tube on the cut list to review its stock.</Hint>}
    </Section>
    <Section name="Joints & blanks">
      <Select label="Unassigned dropout ends" value={fab.squareDrops?'square':'hold'} set={k=>change({squareDrops:k==='square'})}
       options={[['hold','Hold for measurements'],['square','Square at master offsets']]}/>
      <Hint>Use square only if the actual cut faces are perpendicular at those offsets. Measured hoods, plugs and sockets keep their own geometry.</Hint>
      <NumberBox label="Allowance per tip" v={fab.allowance??2} min={0} max={300} set={allowance=>change({allowance})}/>
      <Switch label="Cross brace" value={o.brace} set={brace=>update({brace})}/>
      {o.brace&&<>
       {o.layout!=='lateral'&&<Switch label="Split brace at diagonal" value={!!fab.splitBrace} set={splitBrace=>change({splitBrace})}/>}
       <NumberBox label="From CB along keel" v={o.braceFoot} min={0} max={400} set={braceFoot=>update({braceFoot})}/>
       <Hint>Zero places the front end at the captain shell. Increase the distance to land on K.</Hint>
      </>}
      {o.layout==='lateral'&&<>
       <Switch label="Split lateral at captain seat" value={!!fab.splitLateral} set={splitLateral=>change({splitLateral})}/>
       <NumberBox label="Below stoker C–T" v={o.lateralDrop} min={0} max={o.backTube-.01} set={lateralDrop=>update({lateralDrop})}/>
       <NumberBox label="Above head base" v={o.lateralHead} min={0} max={s.m.headLength} set={lateralHead=>update({lateralHead})}/>
      </>}
    </Section>
    <Section name="Frame layout">
     <Select label="Construction" value={o.layout} set={layout=>update({layout:layout as Form})} options={[['diamond','Double diamond'],['lateral','Continuous lateral'],['low','Low step']]}/>
     <NumberBox label="BB spacing X" min={420} max={1200} v={o.span} set={span=>update({span})}/>
     <NumberBox label="Stoker BB rise" min={-140} max={140} v={o.rise} set={rise=>update({rise})}/>
     <NumberBox label="Rear center" min={280} max={900} v={o.rear} set={rear=>update({rear})}/>
     <NumberBox label="Rear top below C–T" min={0} max={280} v={o.joinDrop} set={joinDrop=>update({joinDrop})}/>
     <NumberBox label="Stays below C–T" min={0} max={360} v={o.seatDrop} set={seatDrop=>update({seatDrop})}/>
     <button className="textlink" onClick={back}>All station settings</button>
    </Section>
    <Section name="Fixture limits" open={false}>
     <NumberBox label="Head X reach" min={0} max={3000} v={o.headTravel} set={headTravel=>update({headTravel})}/>
     <NumberBox label={props.jig.arm?'Rear arm reach':'Rear X reach'} min={0} max={3000} v={o.rearTravel} set={rearTravel=>update({rearTravel})}/>
     <button className="textlink" onClick={()=>v.go('Fixture')}>Edit jig calibration</button>
    </Section>
   </div>
 </aside>
}

type Kind='list'|'points'|'fixture'|'review'
type View='side'|'3d'|'piece'
function Picture({r,part,view,fixture}:{r:Run,part:Part,view:View,fixture:boolean}){
 const picture=useMemo(()=>view==='side'?layoutSheet(r,252,87,part.code,fixture):undefined,[view,r,part,fixture])
 const preview=useMemo(()=>view!=='side'?assembly(r,part.code,view==='piece'):undefined,[r,part,view])
 return picture?<SheetPreview className="tf-plot" sheet={picture}/>:preview?<div className="tf-object">
  <Viewer {...preview} label="Tandem tubing in 3D" orientation="Assembly" key={view==='piece'?part.code:view}/>
 </div>:null
}

function Detail({r,part:p,show}:{r:Run,part:Part,show:()=>void}){
 const {unit:u,digits}=r
 const f=(n:number)=>compactU(n,u,digits)
 const ok=ready(p),m=p.model,t=p.profile
 const a=m.stations[0],b=m.stations.at(-1)!
 const section=(s:typeof a)=>f(s.h)+(Math.abs(s.h-s.w)>.00001?' × '+f(s.w):'')
 const anchor=(end:string,atB:boolean)=>{
    const host=r.work.parts.find(k=>k.code===end.split(' + ')[0])
    return host?<small>{f(onReceiver(host,endAt(p,atB)))} {u} from {host.code}.A</small>:null
 }
 return <section className="td-card tf-detail" aria-label="Selected tandem tube">
   <h3>{partName(p)}<span className={'tf-status'+(!ok?' onhold':'')}>{quality(p)}</span></h3>
   <p>{t.material} · {section(a)}{section(a)!==section(b)?' → '+section(b):''} {u} · Wall {f(t.wall)} {u}{p.grams!=null?' · '+compact(p.grams,1)+' g':''}</p>
   <div className="tf-ends"><div><b>A</b><span>{p.a}{anchor(p.a,false)}</span></div><div><b>B</b><span>{p.b}{anchor(p.b,true)}</span></div></div>
   {!ok&&<div className="tf-holds">{p.holds.map((text,i)=><Hint warning key={i}>{text}</Hint>)}</div>}
   <dl>
    {([['Axis chord',m.chord],['Developed',m.length],['Tip to tip',ok?m.blank:null],['Root to root',ok?inside(p):null],['Blank',ok?p.schedule?.cutLength:null]] as const).map(([k,n])=><div key={k}><dt>{k}</dt><dd>{n!=null?f(n)+' '+u:'Hold'}</dd></div>)}
   </dl>
   {ok&&passes(p).map(({pat,s,label})=><div key={label} className="tf-pass">
      <b>{label}</b>
      <strong>{hasCutter(pat,s)?angleValue(s,r.shop.angle==='off')+' '+(r.shop.angle==='off'?'off square':'included'):'Profile only'}</strong>
      {hasCutter(pat,s)&&<small>{tiltWords(s)} · Saw {sawSize(pat,s)}</small>}
      {sawRange(s)&&<small>{sawRange(s,u,digits)} · File to profile</small>}
      {hasCutter(pat,s)&&<small>Single {clock(s.stripe)} · {faceCue(s.stripe)}<br/>Double {clock(s.drive)} · {faceCue(s.drive)}</small>}
   </div>)}
   {ok&&(p.schedule!.rows.length>0||p.patterns.length>0)&&<Button icon={FileText} onClick={show}>Print this tube</Button>}
   {p.notes.map((n,i)=><p key={i}>{n}</p>)}
 </section>
}
function Data({r,part,choose,kind}:{r:Run,part:Part,choose:(s:string)=>void,kind:Kind}){
 const {work,jig,unit:u,digits}=r
 const f=(n:number)=>compactU(n,u,digits)
 if(kind==='fixture')return <section className="td-card"><h3>{jig.style.name}<small>{station(r.origin)} BB · {jig.axes}</small></h3>
   <p>Second holder on raw axes · X <b>{f(jig.second.x)} {u}</b> · Y <b>{f(jig.second.y)} {u}</b>. Apply its own offsets. Positive X is forward and positive Y is up.</p>
   <div className="tf-table"><table aria-label="Tandem fabrication fixture"><thead><tr><th>Control</th><th>Datum</th><th>With zero</th></tr></thead>
    <tbody>{jig.rows.map(d=><tr key={d.code}><th>{d.code} · {d.title}</th><td>{withDir(d,false,u,digits)}</td><td>{withDir(d,true,u,digits)} {d.warning}</td></tr>)}</tbody></table></div>
   {jig.warnings.map((v,i)=><p key={i}>{v}</p>)}
 </section>
 if(kind==='review')return <section className="td-card td-notes"><h3>Review before cutting</h3>
   {work.parts.filter(p=>!ready(p)).map(p=><div key={p.code}><button className="textlink" onClick={()=>choose(p.code)}>{partName(p)}</button>
    {p.holds.map((n,i)=><Hint key={i} warning>{n}</Hint>)}</div>)}
   {warnings(r).map((n,i)=><Hint key={i}>{n}</Hint>)}
 </section>
 if(kind==='points')return <section className="td-card"><h3>Joint stations<small>{station(r.origin)} BB zero · {u}</small></h3>
    <p>Level coordinates and raw jig axes. Positive Z points to the drive side. A and B mark joint datums.</p>
    <div className="tf-table"><table aria-label="Joint stations"><thead><tr>{['End','Receiver','Level X','Level Y','Z','Jig X','Jig Y'].map(s=><th key={s}>{s}</th>)}</tr></thead>
     <tbody>{stations(r).map(d=><tr key={d.id}><th>{d.id}</th><td>{d.ref}</td>{[d.level.x,d.level.y,d.level.z,d.raw.x,d.raw.y].map((x,i)=><td key={i}>{f(x)}</td>)}</tr>)}</tbody>
    </table></div>
 </section>
 return <section className="td-card"><h3>Fit order <small>Developed lengths · {u}</small></h3>
  <p>Choose a member to see its stock, receiving tubes and cuts. Tip to tip uses the two longest points.</p>
  <div className="tf-table"><table aria-label="Tandem cut list"><thead><tr><th>Tube</th><th>Developed</th><th>Tip to tip</th><th>Blank</th></tr></thead>
    <tbody>{work.parts.map(p=><tr key={p.code} className={'tf-pick'+(part.code===p.code?' chosen':'')} onClick={()=>choose(p.code)}>
     <th><button type="button" aria-pressed={part.code===p.code} onClick={e=>{e.stopPropagation();choose(p.code)}}>{partName(p)}</button></th>
     <td>{f(p.model.length)}</td>
     {ready(p)?<><td>{f(p.model.blank)}</td><td>{f(p.schedule!.cutLength!)}</td></>:<td colSpan={2}><span className="tf-status onhold">Hold</span></td>}
    </tr>)}</tbody></table></div>
 </section>
}

export function Fabrication(props:Props){
 const {scene,plan,origin,jig,update,back,setOrigin}=props
 const v=useV(),{prefs,sub,setSub}=v,{shop,unit,digits}=prefs
 const [id,choose]=useState('K'),[view,display]=useState<View>('side'),[kind,tab]=useState<Kind>('list')
 const [saving,save]=useState(false),[files,open]=useState(false),[section,select]=useState<SectionId>('all')
 const [single,one]=useState(false)
 const [result,setResult]=useState<{plan:Plan,shop:typeof shop,work?:Work,error?:string}>()
 const ref=useRef<HTMLDivElement>(null)
 const [error,setError]=useState('')
 useEffect(()=>{
   let active=true
   if(!plan.problems.length)solveWork(scene,plan,shop).then(work=>{if(active)setResult({plan,shop,work})}).catch(e=>{if(active)setResult({plan,shop,error:(e as Error).message})})
   return ()=>{active=false}
 },[scene,plan,shop])
 const current=result?.plan===plan&&result.shop===shop
 const work=result?.work,part=selected(work,id)
 const run=useMemo<Run|undefined>(()=>work?{work,plan,scene,jig,origin,shop,unit,digits}:undefined,[work,scene,plan,jig,origin,shop,unit,digits])
 const reason=plan.problems[0]||(current&&result?.error)
 const holds=work?.parts.filter(p=>!ready(p)).length||0
 const reveal=(tube:boolean)=>{
    one(tube);select('all');open(true);setError('')
    requestAnimationFrame(()=>{ref.current?.focus({preventScroll:true});ref.current?.scrollIntoView({block:'nearest'})})
 }
 useEffect(()=>{
    if(sub==='tandem-output'){reveal(false);setSub('')}
 },[sub,setSub])
 const write=async(mode:'pdf'|'csv'|'level'|'fixture')=>{
    if(!current||!run||!part||reason||saving)return
    save(true);setError('')
    try{
      const target=mode==='pdf'&&single?part.code:undefined
      const title='Tandem '+station(origin)+' '+(mode==='pdf'?(target?target+' ':'')+({all:'packet',layout:'layout',mill:'operations',wrap:'wraps'}[section]):mode==='csv'?'cut list':mode+' axes')
      const payload=mode==='pdf'?await pdfFile(shopSheets(run,prefs.print,section,target),scene.doc,title):mode==='csv'?shopCsv(run):axesDxf(run,mode)
      if(await saveOutput(scene.doc.name+' - '+title,mode==='pdf'||mode==='csv'?mode:'dxf',payload))v.say('Saved '+title+'.','ok')
    }catch(e){setError((e as Error).message)}finally{save(false)}
 }
 const disabled=!!reason||saving||!current||!run
 const pdfHold=single&&(!part||!ready(part))||!work?.parts.some(p=>(!single||p===part)&&ready(p)&&(p.patterns.length||section!=='wrap'&&p.schedule?.rows.length))
 return <>
  {!v.collapsed&&<Stock props={props} part={part}/>}
  <div className="td-main" role="region" aria-label="Tandem fabrication"><WorkReveal/>
   <div className="td-body tf-body">
     <div className="td-heading">
       <div><button type="button" className="textlink" onClick={back}>Tandem layout</button><h2>Fabrication</h2></div>
       <div><Segment label="Reference BB" value={origin} onChange={setOrigin} options={[['captain','Captain BB'],['stoker','Stoker BB']]}/>
        <Button kind="primary" icon={Download} aria-expanded={files} onClick={()=>files?open(false):reveal(false)}>Shop files</Button>
       </div>
     </div>
     {files&&<section className="td-card tf-files" tabIndex={-1} ref={ref} aria-label="Tandem shop files">
       <div><strong>{station(origin)} BB origin · {prefs.print.paper}</strong><small>Millimetres · scale 100% for wraps</small></div>
       <div className="tf-outputs">
        <Select aria="PDF contents" value={section} options={[['all','Complete packet'],['layout','Layout & cut list'],['mill','Feeds & mill setups'],['wrap','Full-size wraps']]} set={k=>{select(k as SectionId);if(k==='layout')one(false)}}/>
        <Select aria="PDF tubes" value={single?'one':'all'} disabled={section==='layout'} options={[['all','All available tubes'],['one',part?partName(part):'Selected tube']]} set={k=>one(k==='one')}/>
        <Button icon={Printer} disabled={disabled||section!=='layout'&&pdfHold} kind="primary" onClick={()=>write('pdf')}>{saving?'Saving…':'Save PDF'}</Button>
       </div>
       <div className="tf-outputs">
        <Button icon={FileSpreadsheet} disabled={disabled} onClick={()=>write('csv')}>Cut list CSV</Button>
        <Button icon={PencilRuler} disabled={disabled} onClick={()=>write('level')}>Level DXF</Button>
        <Button icon={PencilRuler} disabled={disabled} onClick={()=>write('fixture')}>Jig DXF</Button>
       </div>
       <small>CSV and projected DXF include the full frame. The packet includes a station map, both shell datums and the selected operations.</small>
       {!!holds&&<Hint warning>{holds} held members appear on reference sheets only. Their blank lengths, mill setups and wraps are withheld.</Hint>}
       {section!=='layout'&&pdfHold&&current&&<Hint>No available operations for this selection.</Hint>}
       {error&&<Hint warning>{error}</Hint>}
     </section>}
     {reason?<section className="td-card td-notes"><h3>Resolve the layout</h3><Hint warning>{reason}</Hint>
        <button className="textlink" onClick={back}>Review layout</button>
        {result?.error&&<button className="textlink" onClick={()=>update({fabrication:undefined})}>Reset fabrication options</button>}
      </section>:run&&work&&part?<div className="tf-work" aria-busy={!current}>
       <div className="td-card">
        <div className="tf-top">
          <Select aria="Selected member" accent value={part.code} options={work.parts.map(p=>[p.code,partName(p)] as const)} set={choose}/>
          <Segment label="Tandem view" value={view} onChange={display} options={[['side',kind==='fixture'?'Jig':'Side'],['3d','3D',Box],['piece','Isolate']]}/>
          <button className="textlink" onClick={()=>tab('review')}>{!current?'Updating…':holds?holds+' on hold':'Review checks'}</button>
        </div>
        <Picture r={run} part={part} view={view} fixture={kind==='fixture'}/>
        <div className="tf-key"><span>Captain</span><span>Between shells</span><span>Stoker</span>{!!holds&&<span>Hold · axes only</span>}</div>
       </div>
       <div className="td-row">
        <Segment label="Fabrication details" value={kind} onChange={k=>{tab(k);if(k==='fixture')display('side')}} options={[['list','Cut list'],['points','Stations'],['fixture','Fixture'],['review','Checks']]}/>
        <span>{work.parts.length} members · {station(origin)} BB zero</span>
       </div>
       <div className="tf-grid">
        <Data r={run} part={part} kind={kind} choose={choose}/>
        <Detail r={run} part={part} show={()=>reveal(true)}/>
       </div>
       <div className="td-foot">Save the project to keep these settings. This packet covers the tandem tubing. Check measured hardware, tooling, clearances and strength separately.</div>
      </div>:<div role="status">Calculating the two bays…</div>}
   </div>
  </div>
 </>
}
