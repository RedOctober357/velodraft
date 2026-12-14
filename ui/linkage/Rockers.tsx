import React,{useEffect,useState} from 'react'
import {useV} from '../studio'
import {plateDxfHold} from './plateExchange'
import {AlertTriangle,Download,FileText,PenTool,ChevronRight,ArrowRight,Layers,BookOpen,CircleDot,Nut} from 'lucide-react'
import {rpc,errorText} from '../bridge'
import {Button,Select,NumberBox,Segment,Hint,Switch} from '../Controls'
import {compact} from '../math'
import {useStudy} from './session'
import {nodeName,Report,val,Pair} from './model'
import {Section,Metric} from './Design'
import {AxleDesk} from './AxleDesk'
import {Pivots,BearingStudy,BankFields} from './Bearings'
import {RockerModel} from './RockerModel'
import {ShowRocker} from '../scene/rockers'
import {FaceDrawing,StackDrawing} from './RockerDrawing'
import {Plate,Hole,Seat,Join,Side,View,PlateSetup,WindowSpec,initialWindow,windowRim,HardwareChange,tagFor,plateTitle,plateStock,plateIssues,zoneGaps,oriented,rightFace,reachLabel} from './plates'
import {surveyedFamily} from '../../research/pivots'
import './rockers.css'

type Target='Plates'|'Bearings'|'Study'|'Axles'
type FaceChoice={side:Side,view:View,set:number,focus:string}
type SelectCode=(code?:string|null)=>void
const mm=(n:number)=>val(Math.abs(n)<.000005?0:n,2,' mm')
const direction=(v:number,axis:'x'|'y',unit='')=>Math.abs(v)<.00001?'Datum':val(Math.abs(v),2,unit)+(axis==='x'?v>0?' right':' left':v>0?' up':' down')

export function RockerOutputs(){
 const v=useV(),{busy,r}=useStudy()
 const open=(where:string)=>{v.setSub(where);v.setModal('export')}
 const reason=plateDxfHold(r)
 if(!r.hardware.rockers.length)return <Button icon={Download} disabled={busy} onClick={()=>open('data|bearings')}>Bearing CSV</Button>
 return <>
   <Button disabled={busy} title="Rocker hole coordinates and stacks" icon={Download} onClick={()=>open('data|rockers')}>CSV</Button>
   <Button disabled={busy||!!reason} title={reason||'Rocker contours, pockets and holes'} icon={PenTool} onClick={()=>open('cad|rockers')}>DXF</Button>
   <Button disabled={busy} title="Rocker references and full-size templates" icon={FileText} onClick={()=>open('Rockers')} kind="primary">Plate PDF</Button>
 </>
}

export function Rockers(){
 const {a,r}=useStudy()
 const single=a.layout==='direct'
 const [page,open]=useState<Target>(single?'Bearings':'Plates')
 const [id,setId]=useState(single?'A':'D')
 const [plate,orient]=useState<FaceChoice>({side:'drive',view:'inside',set:0,focus:'D'})
 const pick=(id:string)=>{setId(id);if('CDGHJ'.includes(id))orient(s=>({...s,focus:id}))}
 const [code,size]=useState('6902')
 const [from,back]=useState<Target>('Bearings')
 const choose:SelectCode=c=>{size(c||'6902');back(page);open('Study')}
 const tab=single&&(page==='Plates'||page==='Axles')?'Bearings':page
 const target=r.hardware.pivots.some(q=>q.id===id)?id:single?'A':'D'
 const options=[...(!single?[['Plates','Plate pair',Layers] as const,['Axles','Axles & shims',Nut] as const]:[]),['Bearings','Pivot bearings',CircleDot] as const,['Study','Bearing study',BookOpen] as const]
 return <div className="rpDesk" data-testid="rockers">
  <div className="rpNav">
    <Segment<Target> value={tab} options={options} onChange={open} label="Rocker and bearing tools"/>
    <span>{single?'Direct swingarm · no separate rocker':tab==='Study'?'29 builds · 8 brands · 17 sizes':tab==='Plates'?'Two matching plates per rocker':'Dimensions in mm'}</span>
  </div>
  {tab==='Axles'?<AxleDesk focus={plate.focus} pick={v=>{
     const index=r.hardware.rockers.findIndex(p=>p.key.includes(v))
     if(v!=='F')setId(v)
     orient(state=>({...state,focus:v,set:Math.max(0,index)}))
  }} back={()=>open('Plates')}/>:tab==='Plates'?<PlateDesk state={plate} save={patch=>orient(s=>({...s,...patch}))} pick={pick} browse={choose} axles={()=>open('Axles')}/>:tab==='Study'?
   <BearingStudy id={target} pick={pick} code={code} setCode={size} applied={()=>open(from==='Plates'&&!'CDGHJ'.includes(target)?'Bearings':from)}/>:
   <Pivots id={target} pick={pick} browse={choose}/>}
 </div>
}

function PlateDesk({state,save,pick,browse,axles}:{axles:()=>void,state:FaceChoice,save:(part:Partial<FaceChoice>)=>void,pick:(v:string)=>void,browse:SelectCode}){
 const study=useStudy(),{a,r,change,scene}=study
 const h=a.hardware,on=!!h.plates?.enabled
 const [preview,setPreview]=useState<{doc:typeof scene.doc,data?:Report,error?:string}>()
 const {side,set,focus}=state
 const [corner,markCorner]=useState('')
 const [inspect,inspectAs]=useState<ShowRocker|'drawing'>('drawing')
 const group=inspect==='pair'||inspect==='split'
 const view=group?'outside':state.view
 const resetCount=Object.keys(h.banks||{}).filter(k=>'CDGHJ'.includes(k)&&h.banks?.[k]?.count!=null&&h.banks[k].count!==2)
 function task(enabled:boolean):HardwareChange{
   return {plates:{enabled},...enabled&&resetCount.length?{banks:Object.fromEntries(resetCount.map(k=>[k,{count:2}]))}:{}}
 }
 useEffect(()=>{
   if(on)return
   let live=true
   const doc=scene.doc,patch=task(true),hardware={...h,plates:{...h.plates,enabled:true},banks:{...h.banks}}
   for(const code of resetCount)hardware.banks[code]={...h.banks?.[code],...patch.banks![code]}
   const design={...doc.design,linkage:{...a,hardware}}
   rpc<Report>('suspension',{design,samples:9,gears:false,rows:false,clearance:false}).then(data=>{if(live)setPreview({doc,data})})
    .catch(e=>{if(live)setPreview({doc,error:errorText(e)})})
   return ()=>{live=false}
 },[scene.doc,on])
 const sample=preview?.doc===scene.doc?preview:undefined
 const motion=on?r:sample?.data,plates=motion?.hardware.rockers
 if(!plates?.length)return <div className="motionLoading">{sample?.error||'Preparing a side plate preview…'}</div>
 const selected=plates.findIndex(z=>z.key.includes(focus))
 const i=selected>=0&&focus!=='F'?selected:Math.min(set,plates.length-1)
 const p=plates[i]
 const hole=p.holes.find(q=>q.id===focus)||p.holes[0]
 const access=(key:string)=>{save({set:i,focus:key});if(key!=='F')pick(key)}
 const setView=(i:number)=>{save({set:i,view:rightFace(plates[i])});pick(plates[i].key[0])}
 const enable=()=>change({hardware:task(!on)})
 const notes=plateIssues(p)
 const arcs=windowRim(p,side,view).sort((a,b)=>a.id.localeCompare(b.id))
 const mark=arcs.find(a=>a.id===corner)
 const gaps=on?zoneGaps(study):[]
 return <div className={'rpGrid'+(on?'':' rpDraft')}>
  <div className="motionSidebar">
   <div className="rpIntro">
    {on?<Switch label="Matched plates" value={on} set={enable} sub="Flat, parallel faces"/>:<>
     <h3>Matched rocker plates</h3>
     <p>Previewing one bearing per side at each pivot. Plate gaps replace the separate rocker offsets. Your pivot coordinates stay fixed.</p>
     {resetCount.length>0&&<Hint warning>Enabling sets {resetCount.join(', ')} to two bearings each.</Hint>}
     <Button kind="primary" className="wideButton" icon={Layers} onClick={enable}>Use matched plates</Button>
    </>}
    {plates.length>1&&<Select label="Rocker" aria="Choose rocker" value={p.key} options={plates.map(v=>[v.key,plateTitle(v)+' · '+v.key] as const)} set={key=>setView(plates.findIndex(v=>v.key===key))}/>}
   </div>
   {on?<PlateSettings p={p} cfg={h.plates!}/>:<div className="rpGuide">
    <h3>Check the pair</h3>
    <p><b>1.</b> Start on the drive side. Select a hole to see its cross section.</p>
    <p><b>2.</b> Change to non-drive. With the same datum line, the third hole moves to the opposite side.</p>
    <p><b>3.</b> Check both pocket faces and all gaps before printing a mock-up.</p>
    <small>Preview only. Enable the pair to edit, check motion or export.</small>
   </div>}
   <Section title="Plate dimensions">
     <Metric label="Stock envelope" value={plateStock(p)+' mm'}/>
     <Metric label="Outside span" value={mm(p.outer)}/>
     <Metric label="Corner radius" value={mm(p.radius)}/>
     <Metric label="Included at datum" value={val(p.included,2,'°')}/>
     <Metric label="Outline length" value={mm(p.perimeter)}/>
     <Metric label="Pair weight" value={p.mass===null?'Held':val(p.mass,0,' g')}/>
     <small>{p.window?'Profile with opening and nominal bores.':'Solid profile with nominal bores.'} Excludes bearings, bolts and spacers.</small>
   </Section>
  </div>
  <div className="motionScroll rpCanvas">
   <div className="motionPaper rpSheet">
    <div className="rpSpread">
     <h3>{plateTitle(p)} · {p.key} <span className="rpMode">{on?'mm':'Preview'}</span></h3>
     <div className="rpFaceTools">
      <Segment<Side> label="Plate side" options={[[ 'drive','Drive'],['non-drive','Non-drive']]} value={side} onChange={side=>save({side})}/>
      {!group&&<Segment<View> label="Face toward you" options={[[ 'inside','Inside'],['outside','Outside']]} value={view} onChange={view=>save({view})}/>}
      {group&&<span className="rpMode">Outer face</span>}
     </div>
    </div>
    <Segment<ShowRocker|'drawing'> className="rpInspect" label="Rocker view" value={inspect} onChange={inspectAs} options={[['drawing','Drawing'],['plate','Plate in 3D'],['pair','Assembled'],['split','Exploded']]}/>
    {inspect==='drawing'?<>
    <FaceDrawing plate={p} side={side} view={view} selected={hole.id} select={access} corner={mark}/>
    <div className="rpCaption"><b>{side==='drive'?'Drive':'Non-drive'} · {view} face toward you</b><span>Solid pocket on this face&nbsp; · &nbsp;Dashed on reverse</span></div>
    {p.window&&<div className="rpAperture">
     <div className="rpSpread">
       <b>Through opening · R{compact(p.window.radius)} mm</b>
       <div role="group" aria-label="Find a corner">{arcs.map(c=><button key={c.id} aria-pressed={c.id===corner} onClick={()=>markCorner(c.id===corner?'':c.id)}>{c.id}</button>)}</div>
     </div>
     {mark?<p><b>{mark.id}</b> from {p.key[0]} · {direction(mark.center[0],'x',' mm')} · {direction(mark.center[1],'y',' mm')} · {val(mark.sweep*180/Math.PI,2,'°')} arc</p>:<p>Select a corner to find its center. The labels stay with the plate when you flip it.</p>}
    </div>}
    </>:<RockerModel plate={p} which={inspect} selected={hole.id} side={side} view={view}/>}
    {inspect!=='drawing'&&notes.length>0&&<Hint warning>Hold · {notes[0]}</Hint>}
    <div className="rpHoleList">{p.holes.map(q=><button key={q.id} aria-pressed={hole===q} onClick={()=>access(q.id)}>
     <b className="rpBadge">{q.id}</b><span><b>{tagFor(q)}</b><small>{q.face==='through'?'Through':q.face==='inside'?'Inside':'Outside'} Ø{compact(q.diameter)}</small></span>
    </button>)}</div>
   </div>
   {notes.length>0&&<div className="rpWarnings"><h3><AlertTriangle size={15}/>{notes.length} to review</h3>{notes.map(msg=><p key={msg}>{msg}</p>)}</div>}
   <div className="motionPaper">
    <div className="rpSpread"><h3>Section {hole.id} · {nodeName(a,hole.id)}</h3><small>Looking forward from the rear</small></div>
    <StackDrawing plate={p} hole={hole}/>
    <p className="rpNote">Axial dimensions shown to scale. Check spacer contact, seals, shoulder relief and retention against measured parts. {hole.axle?.spec.bolt?'Bolt shown at the entered length.':'Fastener lengths are unspecified.'}</p>
    {on&&<button className="rpLink" onClick={()=>{access(hole.id);axles()}}>Check spacers, shims and bolt <ArrowRight size={13}/></button>}
   </div>
   <div className="motionPaper rpCoords"><h3>Hole positions · {side} {view} face</h3>
    <p>Zero on {p.key[0]}. Point toward {p.key[1]} for positive X. Positive Y is up.</p>
    <table className="motionTable"><thead><tr><th>Hole</th><th>X</th><th>Y</th><th>Through</th><th>Pocket</th><th>Depth</th></tr></thead>
     <tbody>{p.holes.map(q=>{
       const [x,y]=oriented(q.local,side,view)
       return <tr key={q.id}><td>{q.id}</td><td>{direction(x,'x')}</td><td>{direction(y,'y')}</td>
        <td>{q.through>0?'Ø'+compact(q.through,3):'Hold'}</td><td>{q.face==='through'?'—':'Ø'+compact(q.diameter)+(q.face===view?'':' back')}</td><td>{q.depth>0?val(q.depth,2):'—'}</td></tr>
     })}</tbody></table>
    {p.window&&<div className="rpTies">{p.holes.map((h,i)=><span key={h.id}><b>{h.id} to opening</b>Web {mm(p.window!.webs[i])}</span>)}</div>}
    <div className="rpTies">{p.ties.map(t=><span key={t.ends}><b>{t.ends} · {mm(t.length)}</b>Web {mm(t.web)}</span>)}</div>
   </div>
   {p.warnings.map(m=><Hint key={m}>{m}</Hint>)}
  </div>
  {on&&<div className="motionSidebar motionRight">
    <RockerStation key={hole.id} h={hole} p={p} browse={browse}/>
    <Section title="Through travel">
      <small>Minimum gaps for all matched plates. {plates.some(p=>p.window)?'The check treats openings as solid. ':''}Select a row to see the position in Clearances.</small>
      {gaps.map(g=><button key={g.check+g.side} className={'rpGap'+(g.value<g.minimum?' flagged':'')} onClick={()=>{study.selectGap(r.gaps.indexOf(g));study.show('Clearances')}}>
       <span>{g.check}<small>{g.side} · {g.detail}</small></span><b>{mm(g.value)}</b><ChevronRight size={13}/></button>)}
    </Section>
   </div>}
 </div>
}

function PlateSettings({p,cfg}:{p:Plate,cfg:PlateSetup}){
 const {a,change}=useStudy(),k=a.hardware
 const update=(v:Partial<PlateSetup>)=>change({hardware:{plates:v}})
 const main=p.key!=='GHF'
 const key=main?'window':'secondWindow'
 const trial=cfg[key],w=p.window
 const setOpening=(spec:WindowSpec|null)=>update({[key]:spec})
 const [reset,ask]=useState(false)
 return <>
  <Section title="Pair setup">
    <NumberBox label="Plate thickness" v={k.rocker} min={1} max={45} step={.5} set={rocker=>change({hardware:{rocker}})}/>
    <NumberBox label="Inside gap" v={p.gap} min={1} max={360} set={gap=>update(main?{gap}:{secondGap:gap})}/>
    <NumberBox label="Edge margin" v={cfg.edge} min={.1} max={75} step={.5} set={edge=>update({edge})}/>
    <NumberBox label="Minimum web" v={cfg.minimumWeb} min={0} max={100} step={.5} set={minimumWeb=>update({minimumWeb})}/>
    <NumberBox label="Plate density" unit="g/cm³" v={cfg.density} min={.1} max={25} step={.1} set={density=>update({density})}/>
    <small>Edge starts at the widest seat. Minimum web also applies around any opening. {a.layout==='six'?'Stock settings apply to both pairs. Each pair has its own gap.':''}</small>
  </Section>
  <Section title={'Opening · '+p.key}>
    <Switch label="Through opening" value={!!trial} set={on=>setOpening(on?{...initialWindow,rim:Math.max(cfg.minimumWeb,initialWindow.rim),seatWeb:Math.max(cfg.minimumWeb,initialWindow.seatWeb)}:null)} sub="Same profile on both plates"/>
    {trial&&<>
     <NumberBox label="Outer rim" v={trial.rim} min={.1} max={250} step={.5} set={rim=>setOpening({...trial,rim})}/>
     <NumberBox label="Web to holes" v={trial.seatWeb} min={.1} max={250} step={.5} set={seatWeb=>setOpening({...trial,seatWeb})}/>
     <NumberBox label="Inside radius" v={trial.radius} min={.5} max={200} step={.5} set={radius=>setOpening({...trial,radius})}/>
     {w&&p.mass!=null?<div className="rpSavings">
       <b>{val(p.mass+w.saved,0)} g → {val(p.mass,0)} g</b>
       <span>{val(w.saved,1)} g saved across both plates</span>
       <small>Min rim {mm(w.edge)} · min web to holes {mm(Math.min(...w.webs))}</small>
     </div>:<Hint warning>{p.cutHolds[0]||'Check opening and hole geometry.'}</Hint>}
     <small>Minimum distances, measured to full seat diameters. The motion check assumes solid stock. Strength needs separate review.</small>
    </>}
  </Section>
  {a.layout==='six'&&<Section title="Coupler example" closed>
    <p>Place both coupler lugs outboard at 62 mm from center. Use a 76 mm gap on DCJ and 64 mm on GHF.</p>
    <Button onClick={()=>change({hardware:{plates:{gap:76,secondGap:64,seats:{J:{join:'outboard'},H:{join:'outboard'}}},offsets:{J:[62,62],H:[62,62]}}})}>Try outboard coupler</Button>
    <small>Updates J and H on both sides. Review the full sweep. Undo to restore.</small>
  </Section>}
  {reset?<div className="rpGuide">
    <p>Remove the gaps, seats, openings and edge settings for every plate pair? Pivot bearings, offsets and stock thickness will be kept.</p>
    <Button onClick={()=>change({hardware:{plates:null}})}>Remove plate settings</Button>
    <Button onClick={()=>ask(false)}>Cancel</Button>
  </div>:<button className="rpLink" onClick={()=>ask(true)}>Clear plate setup…</button>}
 </>
}

function RockerStation({h,p,browse}:{h:Hole,p:Plate,browse:SelectCode}){
 const {a,change,show}=useStudy()
 const commit=(v:HardwareChange)=>change({hardware:v})
 const id=h.id,k=a.hardware
 const seat=(v:Seat)=>commit({plates:{seats:{[id]:v}}})
 const x=h.stack,eye=p.eye
 const shift=(j:number,v:number)=>{
   const pair=[...k.offsets[id]] as Pair
   pair[j]=v;commit({offsets:{[id]:pair}})
 }
 if(!x||!h.bearing)return <Section title="F · Driven shock eye">
  <NumberBox label="Bolt diameter" v={k.boltF} min={2} max={50} set={boltF=>commit({boltF})}/>
  <NumberBox label="Mount gap" v={k.gapF} min={1} max={200} set={gapF=>commit({gapF})}/>
  <NumberBox label="Mount width" v={k.widthF} min={1} max={200} set={widthF=>commit({widthF})}/>
  <NumberBox label="Spacer per side" v={k.spacerF} min={0} max={75} set={spacerF=>commit({spacerF})}/>
  {eye&&<>
    <Metric label={eye.boss<0?'Overlap per side':'Stand-off per side'} value={mm(Math.abs(eye.boss))} bad={eye.boss<0}/>
    <Metric label={eye.residual<0?'Mount overlap':'Unfilled at mount'} value={mm(Math.abs(eye.residual))} bad={Math.abs(eye.residual)>.01}/>
    <Metric label="Outside to outside" value={mm(p.outer)}/>
    <small>Stand-offs reduce the distance between plates to the mount gap. Spacers sit between stand-offs and eye. Check both dimensions.</small>
  </>}
  <button className="rpLink" onClick={()=>show('Hardware')}>Shock hardware <ArrowRight size={13}/></button>
 </Section>
 return <>
  <Section title={id+' · '+nodeName(a,id)}>
   <BankFields q={h.bearing} browse={()=>browse(surveyedFamily(h.bearing?.code))}/>
  </Section>
  <Section title="Bearing seat">
   <Select label="Pocket opens on" value={h.face} options={[[ 'inside','Inside · toward bike'],['outside','Outside · away from bike'],['through','Through · centered']]} set={face=>seat({face:face as Hole['face']})}/>
   {h.face!=='through'&&<>
    <NumberBox label="Radial land" v={h.land} min={0} max={40} set={land=>seat({land})} step={.1}/>
    <NumberBox label="Face recess" v={h.recess} min={0} max={50} set={recess=>seat({recess})} step={.1}/>
    <Metric label="Pocket depth" value={mm(h.depth)}/>
    <Metric label={h.floor<0?'Pocket exceeds stock':'Floor remaining'} value={mm(Math.abs(h.floor))} bad={h.floor<=0}/>
   </>}
   <Metric label="Through diameter" value={h.through>0?mm(h.through):'Hold'} bad={h.through<=h.bearing.bearing.id}/>
   <Metric label="To outside edge" value={mm(h.edge)}/>
   <small>Nominal seat sizes. Confirm fits, floor thickness and inner race access.</small>
  </Section>
  <Section title={x.boss?'Frame boss':'Support lugs'}>
    {x.boss?<><NumberBox label="Boss width" v={x.supportWidth} min={.1} max={360} set={supportWidth=>seat({supportWidth})}/>
    <NumberBox label="Shift toward drive" v={x.shift} min={-180} max={180} step={.25} set={shift=>seat({shift})}/></>:<>
     <Select label="Lug position" value={x.join} options={[[ 'outboard','Outside plates'],['inboard','Between plates']]} set={v=>seat({join:v as Join})}/>
     <NumberBox label="Each lug width" v={x.supportWidth} min={.1} max={360} set={supportWidth=>seat({supportWidth})}/>
     {k.plates?.seats[id]?.supportWidth!=null&&<button className="rpLink" onClick={()=>seat({supportWidth:null})}>Use tube OD</button>}
     <NumberBox label="Drive from center" v={k.offsets[id][0]} min={0} max={250} set={v=>shift(0,v)}/>
     <NumberBox label="Non-drive from center" v={k.offsets[id][1]} min={0} max={250} set={v=>shift(1,v)}/>
    </>}
    {x.spacer.map((n,i)=><Metric key={i} label={(i?'Non-drive':'Drive')+(n<0?' overlap':' spacer')} value={mm(Math.abs(n))} bad={n<0}/>)}
    <Metric label="Inside contact" value={reachLabel(x.reachIn)}/>
    <Metric label="Outside contact" value={reachLabel(x.reachOut)}/>
    <small>Inset means below the plate face. Proud means the inner ring extends past it. Spacers already account for both.</small>
  </Section>
 </>
}
