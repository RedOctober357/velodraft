import {useBagTextures} from './bags/finish'
import React,{useState,useMemo,useDeferredValue} from 'react'
import {Box,PanelLeftOpen,Route,ArrowLeft,ArrowUpRight,Focus,CircleHelp,Check,Eye,RotateCcw,Maximize2,Move3d,ChevronDown,TriangleAlert,Settings2,ScanLine,ChevronRight,Download} from 'lucide-react'
import {IconButton,Button,Select,Switch,Segment} from './Controls'
import {shopName} from './types'
import {fmt,compact,compactU,pt,clamp,mid,add,mul,sub,len,unit,O,cos,sin,vec} from './math'
import {useV} from './studio'
import {TubeView} from './scene/TubeView'
import {useTransfer} from './scene/Transfer'
import {section,axisCamera} from './scene/model'
import {hasBadge} from './Decal'
import {Viewer} from './scene/Viewer'
import {useInspect} from './scene/Inspect'
import {usePatterns} from './Notching'
import {canShowModels} from './yoke/placement'
import {motionScene} from './linkage/model'
import {steer} from './scene/parts'
import {forkCompression} from './forkParts'
import {limitedContour,trialContour} from './scene/stayHardware'
import {useDrawingPatterns} from './useHoodPreview'
import {referenceHood} from './scene/drawingHoods'
import {assembly,hasMounts,frameMarks,viewCamera,Viewpoint,Group,Show} from './scene/assembly'

const preset:readonly (readonly [Group,string])[]=[['bike','Complete bike'],['rolling','Wheels & frame'],['frame','Bare frame'],['rear','Rear end'],['front','Front end']]
const orientations:readonly (readonly [Viewpoint,string])[]=[['orbit','Orbit'],['drive','Drive'],['other','Non-drive'],['top','Top'],['back','Rear'],['front','Front']]
const directions:Record<Viewpoint,string>={
 orbit:'Drive side · looking forward',top:'Front right · drive side below',drive:'Drive side · front right',other:'Non-drive side · front left',back:'From rear · drive side right',front:'From front · drive side left'
}
export function Spatial(){
 const v=useV(),{s,doc,g}=v
 const [pose,look]=useState<Viewpoint>('orbit'),[group,choose]=useState<Group>('bike')
 const [reference,showReference]=useState(true)
 const {cables,extras:mounts}=v.layer,bikeOnly=doc.design.loadout==='bike'
 const [tires,tiresOn]=useState(true),[drive,driveOn]=useState(true),[labels,tag]=useState(false),[spokes,lace]=useState(true)
 const [angle,turn]=useState(0),[sag,compress]=useState<number|undefined>(),[crank,rotate]=useState<number|undefined>()
 const [tools,config]=useState(false),[info,explain]=useState(false),[rotated,mark]=useState(false)
 const [close,detail]=useState(false)
 const [inspect,setInspect]=useState(false)
 React.useEffect(()=>{if(v.sub==='find-inspect'){setInspect(true);v.setSub('')}},[v.sub])
 const active=v.panel==='Tubes'?v.id:''
 const direct=['joint-only','joint-A','joint-B'].includes(v.sub)
 const [solo,isolate]=useState(v.sub==='tube-only'||direct)
 const [coupled,withReceiver]=useState(direct?v.sub:'')
 React.useEffect(()=>{
    if(v.sub==='tube-only'||direct){isolate(true);withReceiver(direct?v.sub:'');v.setSub('')}
    else if(!active)isolate(false)
 },[v.sub,active])
 const shopPatterns=usePatterns()
 const pats=useDrawingPatterns(v.data,true,{patterns:shopPatterns})
 const {texture,failed,source}=useTransfer(doc.style)
 const badge=useTransfer(doc.style,true)
 const top=useTransfer(doc.style,'top')
 const [framed,showBadge]=useState(v.sub==='badge-view')
 React.useEffect(()=>{
   if(v.sub==='badge-view'){showBadge(true);choose('frame');look('front');mark(false);v.setSub('');v.fit()}
   else if(v.panel!=='Finish'||!hasBadge(doc.style))showBadge(false)
 },[v.sub,v.panel,hasBadge(doc.style)])
 const scene=useMemo(()=>motionScene(v.data,v.sim),[v.data,v.sim])
 const revision=useBagTextures(scene)
 React.useLayoutEffect(()=>compress(undefined),[v.sim,g.forkType,g.sag,g.travel])
 const travel=clamp(sag??forkCompression(g,v.sim),0,g.travel)
 const bottles=v.layer.bottles!==false,bags=v.layer.bags!==false
 const current=useMemo<Show>(()=>({bags,bottles,mounts,reference,group,tires,drive,spokes,cables,labels,angle,travel,crank:crank??g.crankAngle,active}),[bags,bottles,mounts,reference,group,tires,drive,spokes,cables,labels,angle,travel,crank,g.crankAngle,active])
 const opt=useDeferredValue(current)
 React.useLayoutEffect(()=>{
   // Selection blue, labels, zoom and the camera stay in the editor.
   v.assemblyView.current=solo&&active&&s.tubes[active]?undefined:{...current,framed,active:'',labels:false}
   return ()=>{v.assemblyView.current=undefined}
 },[v.assemblyView,solo,active,s,current,framed])
 const {parts,ids,invalid}=useMemo(()=>assembly(scene,pats||[],inspect?{...opt,shopDrawings:true}:opt,texture,badge.texture,framed,inspect,top.texture),[scene,revision,pats,opt,texture,badge.texture,framed,inspect,top.texture])
 const probe=useInspect(parts,ids,inspect,()=>setInspect(false))
 const selection=ids.includes(active)?scene.s.tubes[active]:undefined
 const center=selection?mid(selection.a,selection.b):O
 const point=active.startsWith('f')?steer(scene,opt.travel,opt.angle).move(center):center
 const focus=close&&selection?{point,span:Math.max(125,selection.length*1.5)}:undefined
 const cam=useMemo(()=>{
    if(probe.isolated)return viewCamera(probe.shown,pose)
    if(framed&&hasBadge(doc.style)){
       const tube=scene.s.tubes.ht,base=section(tube,tube.length*(100-doc.style.badgeAt)/100)
       const front=doc.style.badgeFace==='front'?mul(base.n,-1):mul(base.w,doc.style.badgeFace==='left'?-1:1)
       const span=Math.max(base.h*2.2,tube.length*1.65,doc.style.badgeHeight*2)
       return viewCamera(parts,axisCamera(front,base.axis),{point:mid(tube.a,tube.b),span})
    }
    return viewCamera(parts,pose,focus)
 },[parts,pose,close,active,framed,doc.style,probe.shown,probe.isolated])
 const markers=frameMarks(scene,{...opt,active:selection?active:''})
 const reset=()=>{showBadge(false);turn(0);compress(undefined);rotate(undefined);mark(false);detail(false);v.fit()}
 const side=()=>{v.setView('side');v.fit()}
 const preview=opt.angle!==0||sag!==undefined||crank!==undefined
 const hasFront=group!=='rear'&&group!=='frame',hasRear=group!=='front'&&group!=='frame'
 if(solo&&active&&s.tubes[active])return <div className="spatial" data-ui={v.prefs.theme}>{source}{badge.source}{top.source}<TubeView initialReceiver={!!coupled} initialEnd={coupled==='joint-A'?'A':coupled==='joint-B'?'B':undefined} key={active} scene={scene} id={active} patterns={pats} texture={active==='ht'?badge.texture:active==='tt'?top.texture:texture} exit={()=>{isolate(false);choose('frame');detail(false)}}/></div>
 return <div className="spatial" data-ui={v.prefs.theme}>
  {source}{badge.source}{top.source}
  <div className="viewRow">
   {v.collapsed&&<IconButton title="Open inspector" icon={PanelLeftOpen} onClick={()=>v.setCollapsed(false)}/>}
   <Button icon={ArrowLeft} kind="subtle" onClick={side}>2D drawing</Button>
   <Segment label="Frame view" options={orientations} value={framed?(doc.style.badgeFace==='left'?'other':doc.style.badgeFace):pose} onChange={q=>{showBadge(false);look(q);if(q===pose)v.fit()}}/>
   <div className="grow"/>
   {!framed&&<div className="viewSel"><Select aria="Assembly" value={group} set={k=>{showBadge(false);choose(k as Group);detail(false)}} options={preset}/></div>}
   <Button icon={ScanLine} kind={inspect?'primary':'subtle'} aria-pressed={inspect} onClick={()=>{setInspect(!inspect);config(false)}}>Inspect</Button>
   <IconButton title="Export 3D view to SolidCraft" icon={Download} onClick={()=>{config(false);v.setSub('cad|assembly');v.setModal('export')}}/>
   <IconButton title="Inspection settings" icon={Settings2} active={tools} onClick={()=>config(!tools)}/>
  </div>
  {probe.row}
  <div className="modelViewport">
   <Viewer gestureCaption="Click a surface · drag to orbit · wheel zoom" parts={probe.shown} cut={probe.clip} highlight={probe.chosen} overlay={probe.overlay} onSurface={probe.onSurface} camera={cam} orientation={pose+group+v.zoomReset+String(close)+active+probe.isolated+(framed?doc.style.badgeFace:'')} label="Frame inspection" markers={inspect?[]:markers} onRotate={mark}/>
   {probe.notes}
   <div className="viewStamp"><Box size={16}/>{rotated?'Free orbit':framed?'Head badge · '+doc.style.badgeFace:directions[pose]}{pats?.some(trialContour)&&group!=='front'&&<b>{pats.some(limitedContour)?'Check flange margins · cut held':pats.some(p=>p.hood?.neighbor?.overlap)?'Stay overlap · review':pats.some(p=>referenceHood(doc.design,p))?'Preset hood · verify fit':'Draft hood · preview'}</b>}{(preview||!pats)&&<b>{pats?'Preview':'Updating cuts'}</b>}</div>
   <div className="viewFlags" style={inspect?{display:'none'}:undefined}>
    {framed&&<button onClick={()=>{showBadge(false);look('orbit');mark(false);v.fit()}}><Focus size={15}/>Show whole frame</button>}
    {(failed||badge.failed||top.failed)&&<button onClick={()=>v.inspect('Finish')}><TriangleAlert size={14}/>Check decal in Finish</button>}
    {invalid.length>0&&<button onClick={()=>v.setModal('issues')}><TriangleAlert size={14}/>{invalid.length} unresolved · check bends and cuts</button>}
    {selection&&<button onClick={()=>detail(!close)}><Focus size={15}/>{close?'Show all':'Focus '+shopName(active)}</button>}
    {selection&&<button onClick={()=>isolate(true)}><Box size={15}/>Tube only</button>}
    {selection&&(s.stayJoints?.some(j=>j.spec.id===active)||doc.design.hoods?.some(h=>h.id===active))&&<button onClick={()=>{v.setStay(active);v.setEnd('A');v.setModal('hardwareFit')}}><ScanLine size={15}/>Hardware fit</button>}
    {selection&&(selection.target_a||selection.target_b)&&<button onClick={()=>{v.setNotch(active);v.setEnd(selection.target_a?'A':'B');v.go('Notching')}}><ScanLine size={15}/>Notching</button>}
   </div>
   {tools&&<div className="pop spatialPop">
     {canShowModels(scene)&&<Switch label="Placed hardware models" value={reference} set={showReference} sub="Visual reference only. Hide to see the modeled interfaces."/>}
     <Switch label="Hub & width labels" value={labels} set={tag}/>
     {!framed&&hasMounts(s,group)&&<Switch label="Mounts & fittings" value={mounts} set={extras=>v.layers({extras})}/>}
     {group!=='frame'&&<>
      <Switch label="Tires & rims" value={tires} set={tiresOn}/>
      {tires&&<Switch label="Spokes" value={spokes} set={lace}/>}
      <Switch label={g.bbPresent?'Drivetrain & rotors':'Brake rotors'} value={drive} set={driveOn}/>
      {group==='bike'&&s.bags?.some(b=>b.spec.enabled)&&<Switch disabled={bikeOnly} label="Bags" value={bags} set={bags=>v.layers({bags})}/>}
      {group==='bike'&&s.mounts.some(m=>m.spec.enabled&&m.envelope)&&<Switch disabled={bikeOnly} label="Water bottles" value={bottles} set={bottles=>v.layers({bottles})}/>}
      {group==='bike'&&<Switch label="Cable routing" value={cables} set={cables=>v.layers({cables})} sub="External spans with 3D pins and service loops. Check motion in Cable routing."/>}
      {group==='bike'&&bikeOnly&&<small>Bike only · Choose Empty or Packed in Cargo to show bags and bottles.</small>}
     </>}
     <Button onClick={()=>config(false)} kind="primary">Done</Button>
   </div>}
  </div>
  {group!=='frame'&&<div className="positionRow">
   {hasFront&&<label>Steer <input type="range" aria-label="Preview steering" value={angle} onChange={e=>turn(+e.target.value)} min="-90" max="90"/><b>{Math.abs(angle)}° {angle===0?'':angle>0?'R':'L'}</b></label>}
   {v.s.motion&&<label>Rear suspension <select aria-label="Rear position" value={v.sim} onChange={e=>{compress(undefined);v.setSim(e.target.value as typeof v.sim)}}><option value="unloaded">Extended</option><option value="sagged">At sag</option><option value="bottomOut">Bottom-out</option></select></label>}
   {hasFront&&g.forkType==='suspension'&&<label>Fork compression <input type="range" aria-label="Preview fork compression" value={travel} onChange={e=>compress(+e.target.value)} min={0} max={g.travel} step="any"/><b>{compactU(travel,v.prefs.unit,v.prefs.digits)} {v.prefs.unit}</b></label>}
   {hasRear&&drive&&g.bbPresent&&<label>Crank <input type="range" aria-label="Preview crank" min={0} max={359} value={((crank??g.crankAngle)%360+360)%360} onChange={e=>rotate(+e.target.value)}/><b>{compact(((crank??g.crankAngle)%360+360)%360)}°</b></label>}
   <IconButton title="Reset component positions" icon={RotateCcw} onClick={reset}/>
  </div>}
  <div className="spatialDesc"><button onClick={()=>explain(!info)}><CircleHelp size={15}/>View assumptions <ChevronDown size={13}/></button>
    <span>{group==='frame'?'Tube centerlines, profiles and notches':'Preview only · component positions reset on exit'}</span>
    <span className="grow"/><button onClick={()=>v.go('Clearance')}>Check clearance <ChevronRight size={15}/></button>
  </div>
  {info&&<div className="spatialAbout">The frame uses solved dimensions and available notch outlines. Plug tips, socket bores and hood sectors use the hardware settings. Isolate a stay and show the receiver for a cutaway. {texture?'The SVG follows the drive side of the down tube. Check actual wrap and position on the tube. ':''}{doc.design.forkBuild?'The fork blades follow the solved bends. Dropouts, yokes, crown hardware,':'Dropouts, yokes, fork legs,'} grips, saddle and hub bodies are schematic. {g.bbPresent?'The cassette, chain path and cranks are approximate. ':g.footrestWidth>0?'The footrest shows the available envelope. Check the actual supports and tube ends. ':''} Fully supported draft hood cuts are shown for preview only. Other held cuts remain square. Movements hold the frame fixed. Check rear travel in Suspension or hardtail gaps in Clearance before making parts.</div>}
 </div>
}

