import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,ArrowLeftRight,Box,Check,ExternalLink,Lock,AlertTriangle,ChevronRight,ChevronLeft,ClipboardList,Crosshair,Layers3,Printer,Route} from 'lucide-react'
import {Button,IconButton,Select,Section,Segment} from './Controls'
import {useV} from './studio'
import {partTabs,currentTab} from './partData'
import {activeIds,tubeLabel} from './types'
import {rpc,solveDesign,errorText} from './bridge'
import {compact,signed} from './math'
import {BodyPicker} from './BodyPicker'
import {InsertPicker,insertPrefs} from './InsertPicker'
import {HardwareSketch} from './HardwareSketch'
import {HardwarePreview} from './HardwarePreview'
import {models,identity,suggestPair,findPair,nameOf,description,allowsInserts,warnings,type LocalRear,type Slot,type RearPart,type Selection} from './rearPartsData'
import './hardwareNav.css'
import {Dropouts} from './Parts'
import type {Doc,Panel,Scene} from './types'
const frameTabs=['Tubes','Dropouts','Yokes'] as const
export const framePage=(p:Panel)=>frameTabs.some(k=>k===p)
export function FrameTabs(){
 const v=useV()
 if(!framePage(v.panel))return null
 return <div className="frameTabs"><Segment label="Frame design" value={v.panel} onChange={v.inspect} options={frameTabs.map(k=>[k,k] as const)}/></div>
}

// Keep the chooser outside the moving pane. A scroll offset cannot put
// a partially visible field underneath the selector, even at 150% DPI.
export function GroupPicker(){
 const v=useV(),parts=v.panel==='Parts',tube=v.panel==='Tubes'
 const host=useRef<HTMLDivElement>(null)
 const list=parts?[...partTabs]:tube?activeIds(v.doc.design,v.s):[]
 const value=parts?currentTab(v.topic):list.includes(v.id)?v.id:list[0]
 useLayoutEffect(()=>{host.current?.nextElementSibling?.scrollTo(0,0)},[v.panel,value])
 if(!value)return null
 const set=parts?v.setTopic:v.setId,kind=parts?'component':'tube'
 const move=(d:number)=>set(list[(list.indexOf(value)+d+list.length)%list.length])
 return <div ref={host} className="groupPicker">
   <div><b>Choose {kind}</b><small>{list.indexOf(value)+1} of {list.length}</small></div>
   <div>
    <Select aria={parts?'Component group':'Tube to edit'} value={value} set={set} options={list.map(k=>[k,parts?k:tubeLabel[k]+(k==='cs'||k==='ss'?' · drive':'')] as const)}/>
    <IconButton icon={ChevronLeft} title={'Previous '+kind} disabled={list.length<2} onClick={()=>move(-1)}/>
    <IconButton icon={ChevronRight} title={'Next '+kind} disabled={list.length<2} onClick={()=>move(1)}/>
   </div>
 </div>
}


function Specs({row:p,slot}:{row:RearPart,slot:Slot}){
 const v=useV()
 const mm=(n?:number)=>n?compact(n,3)+' mm':'Measure'
 const ref=(drawing=false)=>rpc('openFrameReference',{slot,id:p.id,drawing}).catch(v.problem)
 const facts:{label:string,value:string}[]=[]
 const push=(label:string,value:string)=>facts.push({label,value})
 if(slot==='yoke'){
   if(p.length)push(p.id==='cobra-v18'?'Raw length':'BB to shoulder',mm(p.length))
   if(p.width)push('Out from center',mm(p.width))
   if(p.tube)push('Stay OD'+(p.wall?' × wall':''),p.tube+(p.wall?' × '+p.wall:'')+' mm')
   if(p.shellOD||p.shell)push('BB shell',p.shell||'Ø'+mm(p.shellOD))
   if(p.length||p.plug)push('Plug OD',mm(p.plug))
   if(p.length||p.plug)push('Engagement',mm(p.depth))
 }else{
   if(p.kind==='hood'){
     if(p.csOD&&p.csOD===p.ssOD)push('Hood diameter',mm(p.csOD))
     else {push('Chainstay hood Ø',mm(p.csOD));push('Seatstay hood Ø',mm(p.ssOD))}
   }
   if(p.width)push(p.kind==='plate'?'Plate thickness':'Flange width',mm(p.width))
   if(p.axle)push('Axle',p.pitch?'M'+p.axle+' × '+p.pitch.toFixed(1):mm(p.axle))
   if(p.slot)push('Cut slot length',mm(p.slot))
   if(p.travel)push('Body travel',mm(p.travel))
   if(p.brake)push('Brake',p.brake)
   if(p.body)push('Reference bounds',compact(p.body[0])+' × '+compact(p.body[1])+' mm')
 }
 if(p.grams)push('Approx. weight',p.grams+' g')
 return <>{!!facts.length&&<dl className="hnSpecs">{facts.map(({label,value})=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
   {p.note&&<small>{p.note}</small>}
   {p.source&&<div className="hnLinks"><Button kind="subtle" icon={ExternalLink} onClick={()=>ref()}>Supplier</Button>{p.drawing&&<Button kind="subtle" icon={ExternalLink} onClick={()=>ref(true)}>Drawing</Button>}</div>}
 </>
}
type Trial={base:Doc,key:string,next?:Scene,error?:string}
function ModelPanel({slot,open,edit}:{slot:Slot,open:()=>void,edit:()=>void}){
 const v=useV(),{doc,g}=v,locked=doc.setups?.locked,yoke=slot==='yoke'
 const [local,setLocal]=useState<LocalRear>(),[error,fail]=useState('')
 useEffect(()=>{let live=true;rpc<LocalRear>('local_frame_parts').then(q=>{if(live)setLocal(q)}).catch(e=>{if(live)fail(errorText(e))});return()=>{live=false}},[])
 const rows=useMemo(()=>models(slot,doc,local,v.parts),[doc,slot,local,v.parts])
 const current=identity(doc,slot),savedPair=doc.hardware.choices?.insert||''
 const [id,choose]=useState(current),[pair,change]=useState(()=>insertPrefs(savedPair,g.sliderOffset))
 const top=useRef<HTMLDivElement>(null)
 const [pending,preview]=useState<Trial>(),[saving,save]=useState(false)
 useLayoutEffect(()=>{choose(current);change(insertPrefs(savedPair,g.sliderOffset));preview(undefined)},[doc,slot])
 const p=rows.find(a=>a.id===id)||{id,title:id.startsWith('installed:')?id.slice(10):'Current '+slot,brand:'Options'} as RearPart
 const paired=allowsInserts(p),same=id===current
 const select=(row:RearPart)=>{
    const next=row.id===current?savedPair:savedPair||suggestPair(g)
    choose(row.id);change(insertPrefs(next,row.id===current?g.sliderOffset:undefined));preview(undefined)
 }
 const clear=()=>{choose(current);change(insertPrefs(savedPair,g.sliderOffset));preview(undefined)}
 const group=paired?findPair(pair.code):undefined
 const changed=id!=='custom'&&(!same||paired&&(pair.code!==savedPair||Math.abs((g.sliderOffset||0)-pair.offset)>.0001))
 const opt:Selection=paired&&same?{slot:'insert',id:pair.code||'none',keep:pair.keep,offset:pair.offset}
   :{slot,id,...(group?{insert:group.id,offset:pair.offset}:{})}
 const key=JSON.stringify(opt),file=p.file,trial=pending?.base===doc&&pending.key===key?pending:undefined
 useEffect(()=>{
   if(!changed||locked)return
   let live=true
   const run=async()=>{
     try{
       const proposed=file?await rpc<Doc>('component',{category:file.category,file:file.file,doc})
        :await rpc<Doc>('update',{doc,patch:{framePart:JSON.parse(key)}})
       if(!live)return
       const s=await solveDesign(proposed)
       if(live)preview({base:doc,key,next:{doc:proposed,s}})
     }catch(e){if(live)preview({base:doc,key,error:errorText(e)})}
   }
   const timer=setTimeout(run,32)
   return()=>{live=false;clearTimeout(timer)}
 },[doc,key,changed,locked,file])
 const apply=async()=>{
    if(!trial?.next||saving)return
    save(true)
    const ok=await v.commit(trial.next,true,trial.base)
    if(ok)top.current?.closest('.scroll')?.scrollTo(0,0)
    if(ok)v.say(id==='none'?'Yoke removed.':(same?'Insert pair updated.':nameOf(p)+' applied.')+' Undo restores the previous setup.','ok')
    save(false)
 }
 const notes=warnings(doc,p,group)
 const candidate=changed?trial?.next:undefined,next=candidate?.s
 const status=changed?'Preview':same?'On bike':'Custom'
 const draft=yoke?doc.design.stayJoints?.some(j=>j.end==='B'&&j.draft):doc.design.hoods?.some(j=>j.draft)||doc.design.stayJoints?.some(j=>j.end==='A'&&j.draft)
 const diff=next?['chainstay','wheelbase'].filter(k=>Math.abs(next.m[k]-v.m[k])>.005):[]
 const side=slot==='dropout'?g.hubWidth+' mm hub · End A':'Chainstay · End B'
 const view=candidate||v.data
 const overruns=(yoke?(view.doc.design.g.yokeDs?['cs']:['cs','csL']):['cs','csL','ss','ssL'])
    .map(k=>view.s.tubes[k]).filter(t=>t?.overrun>1e-5).sort((a,b)=>b.overrun-a.overrun)
 const problem=overruns[0]
 return <>
   <Section name={yoke?'Chainstay yoke':'Dropout body'}>
    <div className="hnSummary" ref={top}><span>{side}</span><b data-pending={changed}>{status}</b></div>
    <BodyPicker slot={slot} rows={rows} selected={p} onPick={select}/>
    {error&&<small role="alert">{error}</small>}
    {paired&&<InsertPicker body={p} value={pair} set={change} same={same}/>}
    {id!=='custom'&&id!=='none'&&(!changed||next)&&<HardwarePreview scene={view} slot={slot} item={p}>
       <HardwareSketch scene={view} slot={slot} item={p} pair={group}/>
    </HardwarePreview>}
    {id==='none'&&<small>Chainstays land directly on the bottom bracket shell.</small>}
    {problem&&(!changed||candidate)&&<div className="hnWarn">
       <AlertTriangle size={14}/><span>{tubeLabel[problem.id]} · bend runs {compact(problem.overrun,1)} mm past {problem.id.startsWith('cs')&&view.doc.design.g.yoke&&(!problem.id.endsWith('L')||!view.doc.design.g.yokeDs)?'the yoke shoulder':'the end joint'}.</span>
    </div>}
    {problem&&!locked&&!changed&&<Button icon={Route} onClick={()=>{v.setStay(problem.id);v.setModal('fitStay')}}>Preview bend adjustment</Button>}
    {notes.map(t=><div className="hnWarn" key={t}><AlertTriangle size={14}/>{t}</div>)}
    {locked?<div className="hnWarn"><Lock size={14}/>Unlock the frame to change rear hardware.</div>:changed?<div className="hnTrial">
       {trial?.error?<div className="hnWarn" role="alert">{trial.error}</div>:!candidate?<small>Solving the rear end…</small>:<>
          {!!diff.length&&next&&<dl className="hnSpecs">{diff.map(k=><div key={k}><dt>{k==='chainstay'?'Rear center':'Wheelbase'}</dt><dd>{compact(next.m[k],2)} ({signed(next.m[k]-v.m[k],2)})</dd></div>)}</dl>}
          <small>{same?pair.keep==='frame'?'Stay lengths held. Check axle and brake fit.':'Axle held. Check the new stay lengths.':id==='none'?'Remove the yoke and its end B fittings.':'Replaces '+(yoke?'end B on the chainstays':'all end A fittings')+'. Check the draft against the part.'}</small>
       </>}
       <div><Button disabled={saving} onClick={clear}>Cancel</Button><Button disabled={!candidate||saving} icon={Check} kind="primary" onClick={apply}>{same?'Apply inserts':id==='none'?'Remove yoke':yoke?'Use yoke':'Use dropout'}</Button></div>
    </div>:<>
      {draft&&same&&<div className="hnWarn"><AlertTriangle size={14}/>Draft fit · verify before cutting.</div>}
      {id!=='none'&&<Button icon={Box} onClick={open}>{id==='custom'?'Fit custom '+slot:yoke?'Fit yoke to stays':'Fit stays to body'}</Button>}
      {id==='custom'&&yoke&&!g.yoke&&<small>Set the shoulder location, then fit a plug or socket.</small>}
      {!yoke&&<Button kind="subtle" icon={ArrowLeftRight} onClick={()=>v.setModal('slider')}>{g.sliderModel==='fixed'?'Set up sliding dropouts':'Axle position · '+compact(g.sliderPosition,2)+' / '+compact(g.sliderTravel,2)+' mm'}</Button>}
      <Button kind="subtle" icon={Route} onClick={edit}>{yoke?'Yoke placement & sides':'Adjust stay landings'}</Button>
    </>}
   </Section>
   {!['custom','none'].includes(id)&&!p.file&&<Section name={p.brand+' · '+description(p,slot)}><Specs row={p} slot={slot}/></Section>}
 </>
}
export function FrameHardware(){
 const v=useV(),{doc}=v,yoke=v.panel==='Yokes'
 const focus=v.id.startsWith('ss')||v.id.startsWith('cs')?v.id:'cs'
 const stay=yoke&&(focus.startsWith('ss')||v.g.yokeDs)?'cs':focus
 const open=()=>{v.setStay(stay);v.setEnd(yoke?'B':'A');v.setSub('');v.setModal('hardwareFit')}
 const edit=()=>{v.setStay(stay);v.setSub('find-stay/joints');v.go('Stays')}
 if(doc.design.linkage)return <>
   <Section name="Moving rear end">
    <p>Set the axle and pivot hardware on the moving links in Suspension. Fixed stay joints are unavailable for this frame.</p>
    <Button icon={Route} onClick={()=>v.go('Suspension')}>Open suspension</Button>
   </Section>
   {!yoke&&<Dropouts/>}
 </>
 return <>
   <ModelPanel slot={yoke?'yoke':'dropout'} open={open} edit={edit}/>
   {!yoke&&<Dropouts/>}
   <Section name="Custom hardware" open={!!doc.drawing.models?.length}>
    <Button icon={Crosshair} onClick={()=>{v.setStay(stay);v.setEnd(yoke?'B':'A');v.setModal('hardwarePoints')}}>Locate hardware points</Button>
    <small>STEP, STL, OBJ, DXF, SVG or image</small>
    {!!doc.drawing.models?.length&&<Button icon={Layers3} onClick={()=>v.setModal('hardwareModels')}>Placed hardware</Button>}
    <Button icon={ClipboardList} kind="subtle" onClick={()=>{v.setStay(stay);v.setModal('pairReview')}}>Review pair</Button>
    {!!(doc.design.hoods?.length||doc.design.stayJoints?.length)&&<Button icon={Printer} onClick={()=>{v.setSub('Hardware');v.setModal('export')}}>Dropouts & yokes PDF</Button>}
   </Section>
   <Button kind="subtle" icon={ArrowRight} onClick={()=>{v.setId(stay);v.inspect('Tubes')}}>Edit {tubeLabel[stay].toLowerCase()}</Button>
 </>
}
