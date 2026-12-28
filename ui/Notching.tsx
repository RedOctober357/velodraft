import React,{useState,useEffect} from 'react'
import {FileDown,Printer,Settings2,ScanLine,FlipHorizontal2,ShieldCheck,Eye,ArrowRight,ArrowRightLeft,Box,PanelLeft,Download,Cylinder,SlidersHorizontal,Scissors,Layers3,Crosshair,ChevronRight,FileText,RotateCcw,Drill,TriangleAlert} from 'lucide-react'
import {useV} from './studio'
import {rpc} from './bridge'
import {Select,Num,NumberBox,Stat,Button,IconButton,Segment,ModalBox,Switch,Hint,Section,Metric} from './Controls'
import {WorkHeader,WorkPrint,WorkReveal} from './Stays'
import {Pattern,Doc,Scene,profile,Setup,activeIds,shortName,tubeLabel} from './types'
import {compactU} from './math'
import {passName,materialToAxis,tipAngle,cutView,sideWord,receive,opposite,angleValue,turnWords,ang,CutView,tiltWords,receiverOffset,stripeWord} from './shop'
import {HeldEnd,isStay} from './Rim'
import {Inspection} from './Inspection'
import {SawControls} from './HoleSaws'
import {LengthLink} from './TubeLengths'
import {Mill,ClockFace} from './Mill'
import {Wrap,WrapControls,FullWrapControls} from './Wrap'
import {tryFull} from './fullWrap'
import {wrapIssue} from './endStock'
import {Guide,GuideControls} from './Guide'
import type {ShopCuts} from './slayer'
import type {StayFit} from './types'
import {jointLabel,jointSection,sense} from './print/hardware'
import {SheetPreview} from './print/svg'

function SquareEnd({fit:f}:{fit:StayFit}){
 const v=useV(),j=f.spec,plug=j.kind==='plug',m=v.s.tubes[j.id]
 const held=!!f.holds.length||!m.pattern_ok||!m.stock_plan.stock_ok
 return <article className="squareEnd">
   <div className="hfTitle"><b>{j.end} · {j.end==='A'?'Dropout':'Yoke'} · {jointLabel(f)}</b>
    <span className="grow"/><b className={'hfStatus '+(held?'warning':'')}>{held?'On hold':'Square cut · no hole saw'}</b></div>
   {v.prefs.unit==='in'&&<small>Joint drawing in mm</small>}
   <SheetPreview sheet={jointSection(f)} className="hfSection"/>
   <div className="hfNav">
    <Metric name={plug?'Plug OD':'Socket ID'} value={j.diameter||'—'} digits={3}/>
    <Metric name="Mark from cut" value={j.depth?f.engagement:'—'} digits={2}/>
    <Metric name="Stop gap" value={j.gap} digits={2}/>
    <Metric name="Ø clearance" value={f.clearance??'—'} digits={3}/>
   </div>
   <small>From the {j.end==='A'?'dropout toward the front':'yoke toward the rear'} · {sense(f.angles.elevation)} · {sense(f.angles.splay,true)}{j.name?' · '+j.name:''}</small>
   <Hint warning={held}>{held?f.holds[0]||'Check the opposite end and stock before cutting.':plug?'Cut square. Mark the depth of the hidden plug tip and check the shoulder gap.':'Cut square. Mark the insertion from the cut and check the socket mouth against the mark.'}</Hint>
   <div className="hfNav">
    <Button icon={Cylinder} onClick={()=>{v.setStay(j.id);v.setEnd(j.end);v.setModal('hardwareFit')}}>Edit end {j.end}</Button>
    <Button icon={Box} onClick={()=>{v.inspect('Tubes');v.setId(j.id);v.setEnd(j.end);v.setSub('joint-'+j.end);v.setView('spatial')}}>3D cutaway</Button>
   </div>
 </article>
}
export function usePatterns(){return useShopCuts()?.pats}
export function useShopCuts(){
 const {doc,problem,prefs:{shop:{saws,slayer}}}=useV()
 const [data,set]=useState<{design:Doc['design'],saws:typeof saws,fixture:typeof slayer,cuts:ShopCuts}>()
 useEffect(()=>{
  let active=true
  rpc<ShopCuts>('shop_miters',{design:doc.design,saws,slayer}).then(cuts=>{if(active)set({design:doc.design,cuts,saws,fixture:slayer})}).catch(problem)
  return()=>{active=false}
 },[doc.design,saws,slayer])
 return data?.design===doc.design&&data.saws===saws&&data.fixture===slayer?data.cuts:undefined
}
export function PickEnd({cut}:{cut:CutView}){
 const {setEnd}=useV()
 return <Segment value={cut.selected.end} onChange={setEnd} options={cut.pats.map(p=>[p.end,p.end+' · '+receive(p.into)] as const)} label="Choose tube end"/>
}
function RefInfo({cut}:{cut:CutView}){
 const v=useV(),{tube,pats}=cut
 return <Section name="End details" open={false}>
  {pats.map(p=><React.Fragment key={p.end}>
   <b className="subcap">{p.end} · {receive(p.into)}</b>
   {!p.issue&&<><Stat label={'Longest tip · '+(p.lo<0?'beyond':'inside')} n={Math.abs(p.lo)} d={2}/>
   <Stat label={'Shortest point · '+(p.hi<0?'beyond':'inside')} n={Math.abs(p.hi)} d={2}/>
   <Stat label="Depth" n={p.hi-p.lo} d={2}/>
   <Stat label="Wrap length" n={p.width} d={2}/>
   <Stat label="Straight left" n={p.straight-p.hi} d={2}/></>}
   {p.issue&&<Hint warning>{p.issue}</Hint>}
  </React.Fragment>)}
  <small>End measurements start at the design joint and run into the tube. “Beyond” adds length outside that joint.</small>
 </Section>
}
function MillControls({cut}:{cut:CutView}){
 const v=useV(),{shop}=v.prefs,{tube}=cut
 if(cut.pats.every(p=>p.issue))return <Section name="Joint review">
   <Hint warning>Check the receiving tube and the bend layout before choosing a cutter. These diagrams use a fixed clock for inspection.</Hint>
   <small>Dashed arcs show the part of the rim that needs review. A missing map means the shape or joint has to be resolved first.</small>
   {isStay(tube.id)&&<Button icon={ScanLine} onClick={()=>{v.setStay(tube.id);v.go('Stays');v.setSub('find-stay/joints')}}>Edit stay joints</Button>}
 </Section>
 return <>
 <Section name="Angle reference">
  <Segment label="Angle convention" value={shop.angle} onChange={angle=>v.setShop({angle})} options={[['included','Included'],['off','Off square']]}/>
  <Hint>{shop.angle==='included'?'90° means a square notch. Read the smaller angle between tube and cutter.':'0° means square. Read how far the tube tilts from level.'} The arrow shows which way the free end points.</Hint>
 </Section>
 {(tube.id==='dt'||tube.id==='st')&&v.g.bbPresent&&<Section name="Bottom bracket">
  <Select aria="First joint at shell" value={v.g.stFirst?'st':'dt'} set={id=>v.geo({stFirst:id==='st'})} options={[['st','Seat tube fitted first'],['dt','Down tube fitted first']]}/>
  <small>The second tube can need a relief cut where it meets the first.</small>
 </Section>}
 <Section name="Bridgeport setup">
   <div className="rig"><Crosshair size={18}/><div><b>Vertical spindle</b><small>Tube tilted in fixture or vise</small></div></div>
   <div className="rig"><Eye size={18}/><div><b>Saw left · free end right</b><small>Face the mill. Dashed marks face away.</small></div></div>
   <div className="rig"><ScanLine size={18}/><div><b>Check both stripes</b><small>Match the single line and the pair</small></div></div>
 </Section>
 </>
}
export function Notching(){
 const v=useV(),{notch,setNotch,doc,collapsed}=v
 const {unit,digits}=v.prefs,length=(n:number)=>compactU(n,unit,digits)
 const [tab,change]=useState('mill'),[wantFull,setFull]=useState(false)
 useEffect(()=>{if(v.sub.startsWith('find-notch/')){change(v.sub.slice(11));v.setSub('')}},[v.sub])
 const all=usePatterns()
 const list=all?activeIds(doc.design,v.s).filter(id=>all.some(p=>p.id===id)||v.s.stayJoints?.some(f=>f.spec.id===id)):[]
 const id=list.includes(notch)?notch:list[0]
 const cut=all&&cutView(v.data,all,id,v.end)
 const mode=tab==='mill'
 const square=(v.s.stayJoints||[]).filter(f=>f.spec.id===id).sort((a,b)=>a.spec.end.localeCompare(b.spec.end))
 const only=!!square.length&&!cut
 const full=React.useMemo(()=>tab==='wrap'&&all&&id?tryFull(v.data,all,id):undefined,[v.data,tab,all,id])
 const dev=wantFull?full?.dev:null
 // Keep a blocked end selected when opening Print. The operator can then
 // explicitly choose the other end without mistaking it for this one.
 const wrapTarget='Wrap|'+id+(cut&&wrapIssue(cut.selected)?'|'+cut.selected.end:'')
 const t=profile(doc.design,id||'tt')
 const a=v.s.tubes[id]?.stations[0],b=v.s.tubes[id]?.stations.at(-1)!
 const pick=(id:string)=>{setNotch(id);v.setEnd('A');if(!all?.some(p=>p.id===id))change('mill')}
 return <>
  {!collapsed&&<aside className="inspector shopcol">
   <WorkHeader title="Notching"/>
   <div className="scroll">
    {(cut||only)&&<>
    <Section name="Tube">
     <Select aria="Notch tube" value={id} set={pick} options={list.map(i=>[i,tubeLabel[i]+(i==='cs'||i==='ss'?' · drive':'')] as const)}/>
     <LengthLink id={id}/>
     <Button icon={Drill} onClick={()=>{v.setNotch(id);v.setModal('floor')}}>Shop floor</Button>
     {id.startsWith('f')&&<Button icon={Cylinder} onClick={()=>v.go('Fork builder')}>Open fork builder</Button>}
     {cut&&!mode&&!dev&&<PickEnd cut={cut}/>}
     {cut&&(mode||tab==='inspect')&&<Button icon={ArrowRightLeft} onClick={()=>{v.setNotch(id);v.setModal('passes')}}>Pass order</Button>}
     {isStay(id)&&<Button icon={ScanLine} kind="subtle" onClick={()=>{v.setStay(id);v.setModal('jointFit')}}>Compare stay options</Button>}
     {cut&&['cs','csL','ss','ssL'].includes(id)&&<Button icon={Crosshair} onClick={()=>{v.setStay(id);v.setEnd(cut.selected.end);v.setModal('slayer')}}>Cobra Stay Slayer</Button>}
     {isStay(id)&&<Button icon={Cylinder} onClick={()=>{v.setStay(id);v.setEnd(square[0]?.spec.end||'A');v.setModal('hardwareFit')}}>Hardware fit</Button>}
     {!only&&!!square.length&&<WorkPrint what={'Hardware|'+id} label="Hardware PDF"/>}
     <div className="tubeinfo"><span>{t.material}</span><b>{length(a.h)}{a.h!==a.w||a.flatH||a.flatW?' × '+length(a.w):''} → {length(b.h)}{b.h!==b.w||b.flatH||b.flatW?' × '+length(b.w):''} {unit}</b></div>
    </Section>
    {cut&&<><SawControls pats={mode||dev?cut.pats:[cut.selected]} show={!mode}/>
    {mode||tab==='inspect'?<MillControls cut={cut}/>:tab==='guide'?<GuideControls cut={cut}/>:<>
      <Section name="Paper layout">
        <Switch label="Full-length wrap" value={!!dev} set={setFull} disabled={!full?.dev}/>
        {full?.issue&&<Hint>{full.issue}</Hint>}
        {full?.dev&&!dev&&<small>Keep both ends on one continuous strip. Include cargo bosses and fitting centers.</small>}
      </Section>
      {dev?<FullWrapControls d={dev}/>:<WrapControls cut={cut}/>}
     </>}
    <RefInfo cut={cut}/></>}
    <div className="pinControls"><Button icon={Cylinder} onClick={()=>{v.setId(id);v.inspect('Tubes')}}>Edit tube profile</Button></div>
    </>}
   </div>
  </aside>}
  <div className="shopspace notching" data-feedback-tube={id} data-feedback-end={cut&&!mode&&!dev?cut.selected.end:''}>
   <div className="shopbar">
    <WorkReveal/>{id&&<h2>{tubeLabel[id]}</h2>}<div className="grow"/>
    {only?<strong className="hfTitle">Square ends</strong>:<Segment value={tab} onChange={change} options={[['mill','Mill setup',Drill],['inspect','Check orientation',Eye],['wrap','Paper wrap',FileText],['guide','3D guide',Box]]}/>}
    {only?<WorkPrint label="Hardware PDF" what={'Hardware|'+id}/>:<WorkPrint label={mode||tab==='inspect'?'Setup PDF':tab==='guide'?'Guide kit':'Wrap PDF'} what={mode||tab==='inspect'?'Notching|'+id:tab==='guide'?'Guides|'+id:dev?'Sleeve|'+id:wrapTarget}/>}
   </div>
   <div className="shopdeck" key={id+tab}>
    {!all?<div className="pending">Calculating contours…</div>:only?null:!cut?<Hint>No tube ends meet a receiver in this frame. Add a tube with an intersecting end.</Hint>:mode?<Mill cut={cut}/>:tab==='inspect'?<Inspection cut={cut}/>:cut.selected.issue&&!(tab==='guide'&&v.prefs.shop.guide.ring)?<HeldEnd p={cut.selected}/>:tab==='guide'?<Guide cut={cut}/>:<Wrap cut={cut} dev={dev??null}/>}
    {!!square.length&&(mode||only)&&<div className="squareGrid">{square.map(f=><SquareEnd key={f.spec.end} fit={f}/>)}</div>}
   </div>
  </div>
 </>
}

