import React,{useState,useEffect,useRef} from 'react'
import {Pin,PinOff,ChevronDown,Play,Pause,Download,FileText,AlertTriangle,ChevronRight,Undo2} from 'lucide-react'
import {Button,IconButton,Hint} from '../Controls'
import {useV} from '../studio'
import {errorText,saveOutput} from '../bridge'
import {clamp,compact} from '../math'
import {armId} from '../types'
import type {Scene,Patch} from '../types'
import {Study,pct,val,held} from './model'
import {Session,SessionContext,tabs,Tab,useStudy} from './session'
import {Start} from './Start'
import {LayoutDesk} from './Design'
import {CoordinateEditor} from './Coordinates'
import {Curves} from './Curves'
import {ShockDesk} from './ShockDesk'
import {Hardware,Clearances} from './Hardware'
import {RockerOutputs,Rockers} from './Rockers'
import {ArmOutputs,MovingArms} from './MovingArms'
import {BoardOutputs,PivotBoard} from './PivotBoard'
import {Targets} from './Targets'
import {CheckData} from './Check'
import {motionCsv} from './compare'
import {report,movePoint,saveStudy} from './connect'
import './studio.css'

export function Linkage(){
 const v=useV(),{doc}=v
 const [choose,chooser]=useState(false),[current,solved]=useState<Study>()
 const [err,fail]=useState(''),[selected,pick]=useState('B'),[step,setStep]=useState(1)
 const [tab,open]=useState<Tab>(v.sub==='suspension-sweep'?'Clearances':v.sub==='suspension-hardware'?'Hardware':'Layout'),[pin,compare]=useState<Study>()
 const [percent,set]=useState(0),[playing,play]=useState(false),[gapIndex,selectGap]=useState(0)
 const [enter,coordinates]=useState(false)
 const [moving,setMoving]=useState(false)
 const [checkPage,openCheck]=useState<{page:'table'|'x3'}>()
 const [startArm,focusArm]=useState({id:'',revision:0})
 const a=doc.design.linkage,ref=useRef(doc)
 ref.current=doc
 useEffect(()=>{
   let live=true
   if(!a){solved(undefined);return}
   fail('')
   const scene=v.data
   const timer=setTimeout(()=>{
    report(doc,{frames:true}).then(r=>{if(live)solved({scene,a,r})}).catch(e=>{if(live){fail(errorText(e));solved(undefined)}})
   },18)
   return()=>{live=false;clearTimeout(timer)}
 },[doc])
 useEffect(()=>{selectGap(0);play(false)},[doc])
 useEffect(()=>{set(0);pick(a?.layout==='direct'?'A':'B')},[a?.layout])
 useEffect(()=>{
  if(!playing)return
  // RAF timestamps mark the frame start. Under load the first one can
  // precede the event handler, so start the clock in that same time base.
  let start:number|undefined
  let id=0,alive=true,last=-1000
  const animate=(t:number)=>{
    if(!alive)return
    if(t-last>=32){
     start??=t
     const x=(percent+Math.max(0,t-start)/37)%200
     set(x>100?200-x:x);last=t
    }
    id=requestAnimationFrame(animate)
  }
  id=requestAnimationFrame(animate)
  return()=>{alive=false;cancelAnimationFrame(id)}
 },[playing])
 const seek=(x:number)=>{play(false);set(clamp(x,0,100))}
 const show=(t:Tab)=>{open(t);coordinates(false);play(false)}
 useEffect(()=>{
   const target:Record<string,Tab>={'find-suspension-layout':'Layout','suspension-members':'Arms','suspension-board':'Pivot board','suspension-fit':'Shock fit','suspension-rockers':'Rockers','suspension-sweep':'Clearances','suspension-hardware':'Hardware','suspension-curves':'Curves','suspension-targets':'Targets','suspension-readings':'Check data','suspension-x3':'Check data'}
   const [area,id]=v.sub.split('|')
   if(target[area]){
    focusArm(old=>({id:area==='suspension-members'&&armId(id)?id:'',revision:old.revision+1}))
    if(target[area]==='Check data')openCheck({page:area==='suspension-x3'?'x3':'table'})
    show(target[area]);chooser(false);v.setSub('suspension-layout')
   }
 },[v.sub])
 const back=()=>{chooser(false);show('Layout');seek(0)}
 if(!a||choose)return <div className="motion"><Start back={back}/></div>
 if(!current||err)return <div className="motion motionLoading">
  {err?<><Hint warning>{err}</Hint><Button onClick={()=>chooser(true)}>Review layout</Button><Button icon={Undo2} onClick={v.undo} disabled={!v.canUndo}>Undo</Button></>:'Calculating motion and clearances…'}
 </div>
 const {r,scene}=current,busy=scene.doc!==doc||moving
 const point=r.nodes.some(n=>n.id===selected)?selected:'A'
 const index=Math.round(clamp(percent,0,100)/100*(r.rows.length-1))
 const row=percent===current.a.sag?r.sag:r.rows[index]
 const apply=(patch:Patch)=>{
   if(busy)return
   play(false);setMoving(true)
   void v.patch(patch,true,scene.doc).finally(()=>setMoving(false))
 }
 const move:Session['move']=async(point,to)=>{
   if(busy)return
   setMoving(true)
   try{
    const patch=await movePoint(doc,point,to)
    if(ref.current===doc){seek(0);await v.patch(patch,true,doc)}
   }catch(e){v.setFailure(errorText(e));v.problem(e)}
   finally{setMoving(false)}
 }
 const ctx:Session={...current,point,pick,step,setStep,tab,show,pin,compare,row,index,seek,play,playing,
    apply,change:q=>apply({linkage:q}),move,editLayout:()=>{play(false);chooser(true)},busy,selectGap,
    gap:r.gaps[gapIndex],witness:r.gapFrames?.[gapIndex]}
 const save=async(pdf:boolean)=>{
  try{
    const saved=pdf?await saveStudy(current,v.prefs):await saveOutput(doc.name+' - Suspension curves','csv',motionCsv(current))
    if(saved)v.say('Saved '+saved,'ok')
  }catch(e){v.problem(e)}
 }
 const activeTab=tab==='Shock fit'?'Hardware':tab
 const count=held(r).length+r.hardware.holds.length+r.warnings.length
 return <SessionContext.Provider value={ctx}>
 <div className="motion" data-testid="suspension" data-layout={current.a.layout} aria-busy={busy}>
  <div className="motionHeader">
    <button className="motionTitle" onClick={ctx.editLayout} title="Change suspension layout">{r.name}<ChevronDown size={15}/></button>
    <div className="motionTabs">{tabs.map(t=><button className={t===activeTab?'active':''} key={t} aria-pressed={t===activeTab} onClick={()=>show(t)}>{t}
      {t==='Arms'&&r.armTubes?.some(m=>m.holds.length)&&<i>{r.armTubes.filter(m=>m.holds.length).length}</i>}
      {t==='Clearances'&&held(r).length>0&&<i>{held(r).length}</i>}
      {t==='Hardware'&&r.hardware.holds.length>0&&<i>{r.hardware.holds.length}</i>}</button>)}</div>
    <div className="grow"/>
    {tab==='Shock fit'?<small>Fitment preview</small>:tab==='Rockers'?<RockerOutputs/>:tab==='Arms'?<ArmOutputs/>:tab==='Pivot board'?<BoardOutputs/>:<>
    <Button className="motionPin" disabled={busy} onClick={()=>compare(pin?undefined:current)} icon={pin?PinOff:Pin} title={pin?'Clear reference curves':'Freeze this layout for comparison while editing'}>{pin?'Unpin':'Pin'}</Button>
    <Button icon={Download} disabled={busy} onClick={()=>save(false)} title="Save full suspension curves as CSV">CSV</Button>
    <Button icon={FileText} disabled={busy} onClick={()=>save(true)} title="Save suspension study as PDF" kind="primary">PDF</Button>
    </>}
  </div>
  <div className="motionStats">{[
    ['Wheel travel',val(r.travel),'mm'],['Shock',compact(r.eye,1)+' × '+compact(r.stroke),'mm'],
    ['Avg. leverage',val(r.mean,3),'×'],['Progression',val(r.progression),'%'],
    ['Anti-squat · sag',val(r.sag.force.drive?.squat),'%'],['Anti-rise · sag',val(r.sag.force.rise),'%'],
    [tab==='Shock fit'?'Current bike gap':'Tightest gap',val(r.gaps[0]?.value,2),'mm']
   ].map(([key,x,u])=><div key={key}><small>{key}</small><strong>{x} <span>{x==='—'?'':u}</span></strong></div>)}
  </div>
  {v.failure&&<div className="motionAlert" role="alert"><AlertTriangle size={14}/>{v.failure}<button onClick={()=>v.setFailure('')}>Dismiss</button></div>}
  <div className={'motionBody'+(busy?' working':'')} inert={busy}>
   {tab==='Layout'?(enter?<CoordinateEditor back={()=>coordinates(false)}/>:<LayoutDesk edit={()=>{play(false);coordinates(true)}}/>):tab==='Curves'?<Curves/>:tab==='Shock fit'?<ShockDesk key={JSON.stringify([current.a.layout,current.a.hardware.bodyAtF,current.a.hardware.shockFit])}/>:tab==='Hardware'?<Hardware/>:tab==='Clearances'?<Clearances/>:tab==='Rockers'?<Rockers key={current.a.layout}/>:tab==='Arms'?<MovingArms key={current.a.layout+startArm.revision} initial={startArm.id}/>:tab==='Pivot board'?<PivotBoard key={JSON.stringify([scene.doc.name,scene.doc.revision,r.setup.points,r.layout,r.stroke,current.a.sag])}/>:tab==='Targets'?<Targets/>:<CheckData request={checkPage}/>}
  </div>
  {!enter&&['Layout','Curves','Hardware','Pivot board'].includes(tab)&&<Playback/>}
  <div className="motionFoot">
   <span>{busy?'Updating…':pin?'Pinned · '+pin.r.name+' / '+val(pin.r.travel)+' mm':'Study only · verify the physical mock-up'}</span>
   <span>{compact(r.setup.ring)} × {current.a.cog} T · CG {compact(current.a.cgHeight)} mm · Fork {current.a.fork==='extended'?'extended':current.a.fork==='static'?'at sag':'paired'}</span>
   <button onClick={()=>show(r.hardware.holds.length?'Hardware':r.warnings.length?'Curves':'Clearances')} className={count?'flagged':''}>{count?count+' to review':'Review sweep'}<ChevronRight size={13}/></button>
  </div>
 </div>
 </SessionContext.Provider>
}
function Playback(){
 const {r,a,row,playing,play,seek}=useStudy()
 const valNow=pct(r,row)
 return <div className="motionPlay">
   <IconButton title={playing?'Pause travel':'Play travel'} icon={playing?Pause:Play} onClick={()=>play(!playing)}/>
   {([['Top',0],['Sag',a.sag],['Bottom',100]] as const).map(([label,s])=><button key={label} aria-pressed={Math.abs(valNow-s)<.0001} onClick={()=>seek(s)}>{label}</button>)}
   <div className="motionRange"><i style={{left:a.sag+'%'}}/><input type="range" min={0} max={100} step={.25} value={valNow} onChange={e=>seek(+e.target.value)} aria-label="Rear shock compression"/></div>
   <strong>{val(valNow,1)}%</strong>
   <span>{val(row.s,2)} mm shock</span><span>{val(row.travel,2)} mm wheel</span>
 </div>
}
