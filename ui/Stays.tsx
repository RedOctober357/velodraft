import {YokeOffset,YokeTracking} from './YokeOffset'
import {fromDrawing} from './hardwareFit'
import {roughLength} from './stockFit'
import React,{useState,useRef,useEffect} from 'react'
import {FlipHorizontal2,ChevronRight,ArrowRight,Route,Printer,Axis3D,Layers3,Plus,SlidersHorizontal,ArrowDownUp,Radius,Move3d,Eye,Settings2,PanelLeftClose,PanelLeft,ArrowLeftRight,Link2,Unlink2,ScanLine,Box,Bike,Cylinder,Crosshair} from 'lucide-react'
import {RearView} from './RearView'
import {BridgeBoard,BridgeControls} from './Bridges'
import {useV} from './studio'
import {IconButton,Section,Select,Switch,Num,Hint,Metric,Button,NumberBox,Stat,Segment,LengthUnits} from './Controls'
import {LengthLink} from './TubeLengths'
import {BendEditor,FeedSettings,useSchedule,ScheduleTable} from './Bends'
import {Schedule,TubeModel,Doc,profile,Scene,V,Shop,Row,tubeLabel} from './types'
import {clamp,unit,xy,sub,fmt,fmtU,compactU,perp,pt,off,dot,linePath,along,times,mid,len,mul,add,cos,sin,angle} from './math'
import {enabledReliefs,reliefArc} from './relief'
import {localViews,pair,stayOutline,stayEnd,markDescription,dieInfo,turnWords,ang,bendOrder} from './shop'

function Joints(){
 const v=useV(),{g,m,stay:id,geo}=v
 const left=g.asymmetric&&id.endsWith('L'),cs=id.startsWith('cs'),yoke=cs&&g.yoke&&(!id.endsWith('L')||!g.yokeDs)
 const detected=fromDrawing(v.doc,v.doc.design).label
 const enable=cs?g.enableCSBridge:g.enableSSBridge
 const bridge=cs?'bridgeCS':'bridgeSS'
 return <>
  <div className="pinControls"><Button icon={Route} kind="subtle" onClick={()=>v.setModal('jointFit')}>Compare stay options</Button><Button onClick={()=>v.setModal('pairReview')}>Review pair</Button></div>
  <Button icon={Crosshair} onClick={()=>v.setModal('hardwarePoints')}>Locate hardware points</Button>
  {!!v.doc.drawing.models?.length&&<Button icon={Box} onClick={()=>v.setModal('hardwareModels')}>Placed hardware</Button>}
  <Button icon={Box} kind="subtle" onClick={()=>{v.setEnd('A');v.setModal('hardwareFit')}}>Hardware fit</Button>
  <small className="hardwareIntro">{detected?'Imported · '+detected:'Plugs, sockets, hooded ends & yokes'}</small>
  {(v.s.stayJoints?.some(f=>f.spec.id===id)||v.doc.design.hoods?.some(h=>h.id===id))&&<Button icon={Box} onClick={()=>{v.inspect('Tubes');v.setId(id);v.setSub('joint-only');v.setView('spatial')}}>Inspect joint in 3D</Button>}
  {!!(v.s.stayJoints?.length||v.doc.design.hoods?.length)&&<Button icon={Printer} onClick={()=>{v.setSub('Hardware');v.setModal('export')}}>Dropouts & yokes PDF</Button>}
  <Section name="A · Dropout">
   <Button icon={ArrowLeftRight} kind="subtle" onClick={()=>v.setModal('slider')}>Sliding dropouts</Button>
   <Button icon={ScanLine} onClick={()=>v.setModal('slayer')}>Cobra Stay Slayer</Button>
   {v.s.stayJoints?.some(f=>f.spec.id===id&&f.spec.end==='A')?<Button icon={Cylinder} onClick={()=>{v.setEnd('A');v.setModal('hardwareFit')}}>Check square end A</Button>:<Button icon={Cylinder} onClick={()=>v.setModal('flange')}>Dropout flange</Button>}
   <Num k={cs?left?'leftCsX':'csEndX':left?'leftSsX':'ssEndX'} label="Forward of axle"/>
   <Num k={cs?left?'leftCsY':'csEndY':left?'leftSsY':'ssEndY'} label="Above axle"/>
   <Num k={cs?left?'leftCsInset':'csInset':left?'leftSsInset':'ssInset'} label="In from hub face"/>
   <Stat label="From center plane" n={Math.abs((v.s.p[id+'ReferenceA']||v.s.tubes[id].a).z)}/>
   <Switch label="Independent left stays" value={g.asymmetric} set={asymmetric=>geo({asymmetric})} sub={g.asymmetric?'Switch off to use mirrored drive-side shapes.':'Both sides share profile, bends and axle offsets.'}/>
  </Section>
  <Section name={'B · '+stayEnd(v.data,id)}>
   {cs?<><Select label="Stay ends at" inline value={g.csDatum} set={csDatum=>geo({csDatum})} options={[['surface','BB surface'],['axis','BB axis']]} disabled={yoke}/>
    {(!yoke||!(g.yokeSplit&&id==='csL'?g.leftYokeFixed:g.yokeFixed))&&<Num k="csShift" label="Rise at BB"/>}
    {!yoke&&<Num k="csRoot" label="From center plane" min={0}/>}
    <Num k="bbWidth" label="Shell width" min={10}/>
    <Button icon={Box} onClick={()=>{v.setEnd('B');v.setModal('hardwareFit')}}>Design yoke joint</Button>
    <Switch label="Chainstay yoke" value={g.yoke} set={yoke=>geo({yoke})}/>
    {g.yoke&&<><Switch label="Drive side only" value={g.yokeDs} disabled={v.doc.design.yokeModel==='cobra-v19'&&g.yokeDs} set={yokeDs=>geo({yokeDs})}/>
     {yoke&&<><YokeOffset design={v.doc.design} id={id} brief/><YokeTracking/><Num k={g.yokeSplit&&id==='csL'?'leftYokeLength':'yokeLength'} label="Length from BB" min={0}/>
     <Num k={g.yokeSplit&&id==='csL'?'leftYokeWidth':'yokeWidth'} label="Side offset" min={0}/>
     <Num k={g.yokeSplit&&id==='csL'?'leftYokeRise':'yokeRise'} label="Rise"/></>}
    </>}</>:<>
    <Select value={g.ssMount} set={ssMount=>geo({ssMount})} options={[['top','Below seat tube top'],['joint','Below TT junction'],['axis','Seat axis from top'],['topTube','Forward on top tube']]}/>
    <Num k="ssDrop" label={g.ssMount==='topTube'?'Forward distance':'Drop from reference'}/>
    <Num k="ssRoot" label="From center plane" min={0}/>
   </>}
  </Section>

 </>
}
export function WorkHeader({title}:{title:string}){
 const v=useV()
 return <div className="inspecttitle"><h2>{title}</h2><LengthUnits/><IconButton title="Collapse inspector" icon={PanelLeftClose} size={16} onClick={()=>v.setCollapsed(true)}/></div>
}
export function WorkReveal(){
 const v=useV()
 return v.collapsed?<IconButton icon={PanelLeft} title="Show inspector" onClick={()=>v.setCollapsed(false)}/>:null
}
export function WorkPrint({what,label='Print sheets'}:{what:string,label?:string}){
 const v=useV()
 return <Button icon={Printer} kind="primary" onClick={()=>{v.setSub(what);v.setModal('export')}}>{label}</Button>
}
function StayControls({active,choose,tab,set}:{active:number,choose:(n:number)=>void,tab:string,set:(tab:string)=>void}){
 const v=useV(),{g,m,stay:id,setStay}=v,{unit:u,digits}=v.prefs
 const profileSize=({h,w}:{h:number,w:number})=>compactU(h,u,digits)+' × '+compactU(w,u,digits)
 const left=id.endsWith('L'),cs=id.startsWith('cs')
 const t=profile(v.doc.design,id)
 return <aside className="inspector shopcol">
 <WorkHeader title="Stay design"/>
 <div className="pinControls">
  <Segment value={id.slice(0,2)} onChange={s=>{setStay(s+(left?'L':''));choose(0)}} options={[['cs','Chainstays'],['ss','Seatstays']]}/>
  {tab!=='bridge'&&<Select value={left?'L':'R'} inline label="Side" set={c=>setStay(id.slice(0,2)+(c==='L'?'L':''))} options={[['R','Right · drive'],['L','Left · non-drive']]}/>}
  {tab!=='bridge'&&<LengthLink id={id}/>}
 </div>
 <div className="subtabs">{[['bends','Bends'],['joints','Joints'],['bridge','Bridge'],['feed','Bender']].map(([k,name])=><button key={k} className={tab===k?'active':''} onClick={()=>set(k)}>{name}</button>)}</div>
 <div className="scroll" key={id+tab}>
  {tab==='bends'?<>
   <Section name="Bend layout"><Button icon={Route} kind="primary" onClick={()=>v.setModal('derive')}>Derive stay bends</Button>{!v.s.tubes[id].pattern_ok&&<Button icon={ScanLine} kind="subtle" onClick={()=>v.setModal('jointFit')}>Compare stay options</Button>}{!v.s.tubes[id].form_ok&&<Button icon={Route} kind="subtle" onClick={()=>v.setModal('fitStay')}>Preview bend adjustment</Button>}<BendEditor id={id} active={active} choose={choose}/>
   {!!t.bends.length&&v.s.tubes[id].form_ok&&<Button icon={Route} onClick={()=>v.setModal('fitStay')}>Set final straight</Button>}</Section>
   <Section name="Tube profile">
    <Stat label="A · height × width" n={profileSize(v.s.tubes[id].stations[0])} u={u}/>
    <Stat label="B · height × width" n={profileSize(v.s.tubes[id].stations.at(-1)!)} u={u}/>
    <Button icon={Cylinder} onClick={()=>{v.setSub(id);v.setModal('sections')}}>{t.sections?.length?'Edit '+t.sections.length+' sections':'Section editor'}</Button>
    <Button icon={Cylinder} onClick={()=>{v.setId(id);v.inspect('Tubes')}}>Edit tube & stock</Button>
   </Section>
   <Section name="Clearance">
    <Button icon={Cylinder} onClick={()=>{v.setSub('');v.setModal('reliefs')}}>Stay reliefs</Button>
    {v.s.reliefs.some(r=>r.spec.enabled&&r.spec.tube===id)&&<Hint warning={v.s.reliefs.some(r=>r.spec.enabled&&r.spec.tube===id&&r.holds.length>0)}>See reliefs for the projected outline. Gap checks use the full stay.</Hint>}
    <Button icon={ScanLine} onClick={()=>{v.selectGap('tire-'+id+'-0');v.go('Clearance')}}>Locate closest point</Button>
    <Stat label="Tire gap" n={m[id+'Gap']} warn={m[id+'Gap']<g.minGap}/>
    {cs&&!left&&<Stat label="Chainring gap" n={m.ringGap} warn={m.ringGap<g.minGap}/>}
    {cs&&<Stat label="Crank gap" n={m.crankGap} warn={m.crankGap<g.minGap}/>}
    <Num k="minGap" label="Target clearance" min={0}/>
   </Section></>:tab==='joints'?<Joints/>:tab==='bridge'?<BridgeControls/>:<>
    <Section name="Feed & datum"><FeedSettings/></Section>
    <Section name="Marking the blank"><Hint>Measure start and end marks on straight stock from the same square end. Feed straight is the clear distance since the previous bend. Arc lengths are along the centerline.</Hint>
    <Hint>Test the first part against the 1:1 sheet. Springback, take-up and minimum straight lengths depend on the tube and die.</Hint></Section>
   </>}
   <div className="colfoot">{g.asymmetric?<Unlink2 size={14}/>:<Link2 size={14}/>} {g.asymmetric?'Independent stays':'Mirrored stays · edit either side'}</div>
 </div>
 </aside>
}
type ViewProps={sc?:Schedule,active:number,pick:(n:number)=>void}
export function useBox(){
 const el=useRef<HTMLDivElement>(null),[size,set]=useState({w:850,h:410})
 useEffect(()=>{
   if(!el.current)return
   const obs=new ResizeObserver(([a])=>set({w:Math.floor(a.contentRect.width),h:Math.floor(a.contentRect.height)}))
   obs.observe(el.current);return()=>obs.disconnect()
 },[])
 return {el,...size}
}
const blue='#2066da',orange='#d86323',muted='#617387'
export function StepBadge({at,number,hot,select}:{at:V,number:number,hot:boolean,select:()=>void}){
 return <g className="steppick" onClick={select} transform={`translate(${at.x} ${at.y})`}>
  <circle r={11} fill={hot?blue:'#fff'} stroke={blue} strokeWidth={1.5}/>
  <text y={4} textAnchor="middle" fontSize={11} fontWeight={700} fill={hot?'white':blue}>{number}</text>
 </g>
}


function StayDrawing({sc,active,pick,view,pairOn}:ViewProps&{view:string,pairOn:boolean}){
 const v=useV(),{s,g,stay:id}=v,{unit:u,digits}=v.prefs
 const {w,h,el}=useBox()
 const [probe,set]=useState<number>()
 const m=s.tubes[id],other=s.tubes[pair(id)]
 const {side,plan,topOutline,sideOutline,s:sideAxis,z,run}=localViews(m)
 const ghost=pairOn?stayOutline(m,other,plan):[]
 const left=id.endsWith('L'),cs=id.startsWith('cs')
 const both=view==='both',showSide=view!=='plan',showPlan=view!=='side'
 const ys=(pts:V[])=>[Math.min(0,...pts.map(p=>p.y)),Math.max(0,...pts.map(p=>p.y))]
 const extent=ys(sideOutline),planExtent=ys([...topOutline,...ghost,pt(0,g.rearTire/2),pt(0,-g.rearTire/2)])
 const sh=extent[1]-extent[0],ph=planExtent[1]-planExtent[0]
 const safeW=Math.max(1,w-180)
 const scale=Math.max(.001,Math.min(safeW/Math.max(run,1),(h-(both?152:89))/Math.max((showSide?sh:0)+(showPlan?ph:0),.01)))
 const x=(w-scale*run)/2
 const split=both?Math.round(78+scale*sh+Math.max(0,h-152-scale*(sh+ph))*.36):showSide?h:0
 const y1=(split+11)/2+scale*(extent[0]+extent[1])/2
 const y2=(h+split+5)/2+scale*(planExtent[0]+planExtent[1])/2
 const pos=(p:V,y:number)=>pt(x+p.x*scale,y-p.y*scale),sc1=(p:V)=>pos(p,y1),sc2=(p:V)=>pos(p,y2)
 const at=(px:number)=>x+px*scale
 const mat=(b:Row)=>m.stations.filter(q=>q.d>=m.bends[b.index].run-.0001&&q.d<=m.bends[b.index].run+m.bends[b.index].arc+.0001)
 const root=stayEnd(v.data,id)
 const section=g.rearTire/2,rear=side(s.p.rear),rr=g.rearDia/2-section
 const tire=pt(at(rear.x+Math.sqrt(Math.max(rr*rr-rear.y*rear.y,0))),y2)
 const enabled=cs?g.enableCSBridge:g.enableSSBridge,bridge=cs?'bridgeCS':'bridgeSS'
 const selectedRow=sc?.rows?.find(r=>r.index===active)
 const nearest=probe!==undefined?m.stations.reduce((a,b)=>Math.abs(at(plan(a.p).x)-probe)<Math.abs(at(plan(b.p).x)-probe)?a:b):undefined
 const rise=nearest?side(nearest.p).y:0
 const center=(p:V,label:string,flip=false)=><g>
    <circle cx={p.x} cy={p.y} r={4.4} stroke="white" fill="#1a354d" strokeWidth={1.4}/>
    <text x={p.x+(flip?14:-14)} textAnchor={flip?'start':'end'} y={p.y+4} fontSize={11.4} fill="#2f4258" fontWeight={620}>{label}</text>
  </g>
 const bands=sc?.rows?.map(r=>{
   const a=at(plan(r.start).x),b=at(plan(r.end).x)
   const p=sc1(side(r.start)),q=sc2(plan(r.start))
   const hot=r.index===active
   return <g key={r.index} onClick={()=>pick(r.index)} className="steppick">
    {both&&<path d={`M${a} ${p.y}V${q.y}`} stroke={hot?'#7ea7ec':'#c6d2de'} strokeDasharray="3 5" fill="none"/>}
    {([showSide?[p,true]:null,showPlan?[q,false]:null] as ([V,boolean]|null)[]).map((item,i)=>{
     if(!item)return null
     const [start,first]=item, convert=first?(v:V)=>sc1(side(v)):(v:V)=>sc2(plan(v)),end=convert(r.end)
     const top=first||left
     const y=first?y1-extent[1]*scale-17:top?y2-planExtent[1]*scale-17:y2-planExtent[0]*scale+17
     const badgeX=(a+b)*.5
     return <g key={i}>
      <path d={linePath(mat(r).map(q=>convert(q.p)))} fill="none" stroke={hot?'#e76823':'#91b7ea'} strokeWidth={hot?6:5} strokeLinecap="round"/>
      <path d={`M${a} ${start.y}L${badgeX} ${y}L${b} ${end.y}`} stroke={hot?blue:'#8da4c2'} fill="none" strokeWidth={.9}/>
      {[start,end].map((a,j)=><circle key={j} cx={a.x} cy={a.y} r={3.7} fill={hot?orange:blue} stroke="#fff" strokeWidth={1.2}/>)}
      <StepBadge at={pt(badgeX,y)} number={r.i} hot={hot} select={()=>pick(r.index)}/>
     </g>
    })}
   </g>
 })
 const label=(y:number,title:string,sub:string)=><g transform={`translate(18 ${y+22})`}><text fontSize={11} fill={muted} fontWeight={690} letterSpacing={1.2}>{title}</text>
  <text fontSize={11.4} fill={muted} x={w-36} textAnchor="end">{sub}</text></g>
 const outline=(outline:V[],center:V[],convert:(p:V)=>V)=><>
   <path d={linePath(outline.map(convert),true)} fill="url(#tube-finish)" stroke={blue} strokeWidth={1.35}/>
   <path d={linePath(center.map(convert))} fill="none" stroke="#2761ae" strokeWidth={1} strokeDasharray="7 3 1.5 3"/>
 </> 
 return <div ref={el} className="staydrawing">
 <svg width="100%" height="100%" onMouseMove={e=>{let dx=e.clientX-e.currentTarget.getBoundingClientRect().left;set(dx>=x&&dx<=w-x?dx:undefined)}} onMouseLeave={()=>set(undefined)} style={{display:'block'}}>
  <defs><pattern id="staygrid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx=".9" cy=".9" r=".85" fill="#d9e2eb" opacity=".83"/></pattern>
  <pattern id="staytire" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="6" height="6" fill="#edf1f6"/><path d="M0 0V6" stroke="#cbd4de" strokeWidth="1.6"/></pattern>
  <linearGradient id="tube-finish" x1="0" x2=".02" y1="0" y2="1"><stop stopColor="#bcd9fc"/><stop offset=".45" stopColor="#e0efff"/><stop offset="1" stopColor="#a8cdfb"/></linearGradient></defs>
  <rect width={w} height={h} fill="url(#staygrid)"/>
  {both&&<path d={`M0 ${split}h${w}`} stroke="#e2e8f0"/>}
  {showSide&&<>
    {label(0,'SIDE VIEW','Leveled from A to B  ·  '+fmt(Math.abs(m.angle))+'° '+(m.angle>=0?'rise':'fall')+' on bike')}
    <path d={`M${x} ${y1}H${w-x}`} stroke="#acb9c9" strokeDasharray="4 4"/>
    {outline(sideOutline,sideAxis,sc1)}
    {center(sc1(side(m.a)),'A · Dropout')}{center(sc1(side(m.b)),'B  ·  '+root,true)}
    <path d={`M${x} ${split-22}v10m0 -5H${w-x}m0 -5v10`} stroke="#9eacbb" fill="none"/>
    <rect x={w/2-64} y={split-26} rx={4} width={128} height={19} fill="#fff"/>
    <text textAnchor="middle" x={w/2} y={split-13} fontSize={11.5} fill={muted}>{fmtU(run,u,digits)} {u} projected</text>
  </>}
  {showPlan&&<>
    {label(split,'LEVELED TOP VIEW','Looking down on leveled stay  ·  drive side ↓')}
    <path d={`M${x-29} ${y2}H${w-x+29}`} stroke="#95a5b5" strokeDasharray="9 4 1 4"/>
    {pairOn&&<path d={linePath(ghost.map(sc2),true)} fill="#f2f5f8" stroke="#a7b7c6" strokeWidth="1.35"/>}
    {tire.x<w-18&&<><circle cx={tire.x} cy={tire.y} r={scale*section} fill="url(#staytire)" stroke="#8799ac"/>
      <text x={tire.x-scale*section-8} y={tire.y-7} fontSize={11} fill={muted} textAnchor="end">Tire · {compactU(g.rearTire,u,digits)} {u}</text></>}
    {enabled&&<path d={linePath([s.p[bridge+'D'],s.p[bridge+'L']].map(p=>sc2(plan(p))))} stroke="#929fae" strokeWidth={Math.max(2,v.doc.design.tubes[cs?'cbr':'sbr'].h*scale)}/>}
    {outline(topOutline,z,sc2)}
    {enabledReliefs(v.data,id).map(({r,i})=>{
       if(!r.mark)return null
       const {edge,arc}=reliefArc(s.relief_edges[id],r)
       const pos=(p:V)=>sc2(pt(p.x,-p.y)),o=pos(r.mark.pin),color=r.holds.length?'#af2828':'#b54c13'
       return <g key={i} style={{cursor:'pointer'}} onClick={()=>{v.setSub('relief/'+(i+1));v.setModal('reliefs')}}>
         <title>Relief {i+1} · {r.spec.outside?'Outside':'Inside'} · {compactU(r.spec.offset,u,digits)} {u} from {r.spec.fromB?'B':'A'}{r.holds.length?' · Hold':''}</title>
         <path d={linePath([...edge,...arc.slice().reverse()].map(pos),true)} fill="#fdd9b4" stroke="none"/>
         <path d={linePath(arc.map(pos))} fill="none" stroke={color} strokeWidth={2}/>
         <circle cx={o.x} cy={o.y} r={3.2} fill="white" stroke={color} strokeWidth={1.7}/>
         <circle cx={o.x} cy={o.y} r={9} fill="transparent"/>
       </g>
    })}
    {center(sc2(plan(m.a)),(left?'Left':'Drive')+'  ·  A')}{center(sc2(plan(m.b)),'B · '+compactU(Math.abs(m.b.z),u,digits)+' '+u,true)}
    {pairOn&&<text x={x-14} y={sc2(plan(other.a)).y+3} fill={muted} textAnchor="end" fontSize={11}>{left?'Drive':'Left'}</text>}
  </>}
  {bands}
  {nearest&&<g pointerEvents="none"><line x1={at(plan(nearest.p).x)} x2={at(plan(nearest.p).x)} y1={5} y2={h-7} stroke="#4271b3" strokeDasharray="2 3"/>
   {[showSide?sc1(side(nearest.p)):null,showPlan?sc2(plan(nearest.p)):null].map((p,i)=>p&&<circle key={i} cx={p.x} cy={p.y} r={4} fill="#263d54" stroke="white"/>)}</g>}
 </svg>
 {nearest&&<div className="readprobe">From A {fmtU(nearest.d,u,digits)} · Rise {rise>0?'+':''}{fmtU(rise,u,digits)} · {nearest.p.z<0?'Left':'Right'} {fmtU(Math.abs(nearest.p.z),u,digits)} {u}</div>}
 </div>
}



export function Stays(){
 const v=useV(),{stay:id,g,s,m}=v,{unit:u,digits}=v.prefs
 const [tab,setTab]=useState('bends')
 const [active,pick]=useState(0),[view,project]=useState('both'),[pairOn,flip]=useState(true)
 useEffect(()=>{if(v.sub.startsWith('find-stay/')){const dest=v.sub.slice(10).split('/')[0];project(dest==='installed'?'installed':'both');setTab(dest==='installed'?'bends':dest);pick(0);v.setSub('')}},[v.sub])
 const sc=useSchedule()[id],t=s.tubes[id],tube=profile(v.doc.design,id),left=id.endsWith('L')
 const gap=m[id+'Gap'],invalid=gap<g.minGap
 const n=Math.min(Math.max(0,tube.bends.length-1),active)
 const index=bendOrder(tube).indexOf(tube.bends[n])
 const selected=sc?.rows?.find(b=>b.index===index)
 return <>
 {!v.collapsed&&<StayControls tab={tab} set={name=>{setTab(name);if(name==='feed'&&view==='installed')project('both')}} active={n} choose={pick}/>}
 <div className="shopspace">
  <div className="shopbar"><WorkReveal/>
   <h2>{tubeLabel[id.slice(0,2)]}<span className="sep">/</span><span className="minor">{tab==='bridge'?'Bridge':view==='installed'?'Installed pair':left?'Left side':'Drive side'}</span></h2>
   <span className="grow"/>
   {tab==='bridge'?<>
     <Button kind="subtle" icon={Route} onClick={()=>setTab('bends')}>Bend layout</Button>
     <Button kind="primary" icon={Printer} disabled={!(id.startsWith('cs')?g.enableCSBridge:g.enableSSBridge)} onClick={()=>{v.setSub('Bridges');v.setModal('export')}}>Bridge PDF</Button>
   </>:<><Segment value={view} options={[['both','Both views'],['side','Side'],['plan','Top'],['installed','Installed']]} onChange={project}/>
   {view==='installed'?<WorkPrint what="Rear" label="Rear PDF"/>:<>
     <IconButton title="Shop floor" icon={Route} onClick={()=>v.setModal('floor')}/>
     <IconButton title="Open Stay Slayer" icon={ScanLine} onClick={()=>v.setModal('slayer')}/>
     <IconButton title="Show opposite stay" active={pairOn} icon={Layers3} onClick={()=>flip(!pairOn)}/>
     <WorkPrint what="Stays" label="Stay PDF"/>
   </>}</>}
  </div>
  {tab==='bridge'?<BridgeBoard/>:view==='installed'?<RearView/>:<div className="shopdeck">
   <div className="shopmetrics">
    <Metric name="Joint to joint" value={t.chord} digits={digits}/>
    <Metric name="Developed length" value={t.length} digits={digits}/>
    <Metric name="Blank with allowances" value={sc?.provisional?'Hold':sc?.total!=null?roughLength(sc):'—'} digits={digits} highlight/>
    <div style={{color:invalid?'var(--error)':'var(--success)'}}><Metric name="Tire clearance" value={gap===999?'—':gap} digits={digits}/></div>
   </div>
   <section className="shopcard stayCard">
    <StayDrawing view={view} sc={sc} pairOn={pairOn} active={index} pick={i=>pick(tube.bends.indexOf(bendOrder(tube)[i]))}/>
    {selected&&<div className="stepcaption">
      <div className="dotbend"/><b>Bend {selected.i}</b>
      <span>Start <strong>{fmtU(selected.mark,u,digits)}</strong> {u}</span>
      <span>Turn <strong>{dieInfo(v.prefs.shop,tube,selected).rotation}</strong></span>
      <span>Bend <strong>{fmt(selected.turn)}°</strong></span>
      <span className="grow"/>
      <span className={invalid?'alert':''}>{invalid?'Below target · ':''}{fmtU(g.minGap,u,digits)} {u} target gap</span>
    </div>}
   </section>
   <section className="shopcard">
    <ScheduleTable schedule={sc} active={index} choose={i=>pick(tube.bends.indexOf(bendOrder(tube)[i]))}/>
   </section>
  </div>}
 </div>
 </>
}

