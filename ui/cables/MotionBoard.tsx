import React,{useState,useMemo,useDeferredValue} from 'react'
import {ChartNoAxesCombined,Download} from 'lucide-react'
import {useV} from '../studio'
import {Button,Select,Segment,Hint,NumberBox} from '../Controls'
import type {CableKey} from '../types'
import {clamp,compact,compactU} from '../math'
import {saveOutput} from '../bridge'
import {csv} from '../output/csv'
import {forkCompression} from '../forkParts'
import {motionScene,type Pose} from '../linkage/model'
import {assembly,viewCamera} from '../scene/assembly'
import {Viewer} from '../scene/Viewer'
import {Shell} from '../scene/model'
import {pipe,steer} from '../scene/parts'
import {buildRuns} from './paths'
import {envelope,includePose,poseName,trace} from './motion'

export function CableMotion({service,selected,select,busy}:{service:CableKey,selected:number,select:(i:number)=>void,busy:boolean}){
 const v=useV(),{data,doc,g,prefs}=v,{unit,digits}=prefs
 const [angle,turn]=useState(0),[limit,setLimit]=useState(70),[travel,compress]=useState(()=>forkCompression(g,v.sim))
 const [rear,setRear]=useState<Pose>(v.sim),[view,camera]=useState<'drive'|'orbit'|'top'|'front'>('orbit')
 const [solo,isolate]=useState(false),[xray,seeInside]=useState(true)
 const liveAngle=useDeferredValue(clamp(angle,-limit,limit)),liveTravel=useDeferredValue(clamp(travel,0,g.travel))
 const scene=useMemo(()=>motionScene(data,rear),[data,rear])
 const grid=useMemo(()=>envelope(data,service,limit),[data,service,limit])
 const {run,info,parts,route}=useMemo(()=>{
   const front=steer(scene,liveTravel,liveAngle)
   const run=buildRuns(scene,front.front).find(r=>r.key===service)!
   const info=trace(scene,front,run)
   const shell=new Shell()
   for(const s of info.pieces)pipe(shell,s.points.map(p=>[p,3.2]),s.inside?'#3674bc':'#f26619',10)
   const background=solo?[]:assembly(scene,[],{group:'bike',tires:true,spokes:false,drive:true,angle:liveAngle,crank:g.crankAngle,active:'',travel:liveTravel,labels:false,reference:false,bottles:false,bags:false,cables:false}).parts.map(p=>({...p,ink:[.69,.76,.84],art:undefined}))
   const route=shell.parts()
   return {run,info,route,parts:[...background,...route]}
 },[scene,service,liveAngle,liveTravel,g,solo])
 const cameraFit=useMemo(()=>{
   const fit=viewCamera(route.length?route:parts,view)
   // A short accessory wire still needs the frame behind it for context.
   return solo?fit:{...fit,width:Math.max(240,fit.width),height:Math.max(170,fit.height),depth:Math.max(2400,fit.depth??0)}
 },[route,parts,view,solo])
 const pending=busy||liveAngle!==clamp(angle,-limit,limit)||liveTravel!==clamp(travel,0,g.travel)
 const fmt=(n?:number)=>n==null?'—':compactU(n,unit,digits)+' '+unit
 const steerName=(n:number)=>compact(Math.abs(n),1)+'°'+(n<0?' L':n>0?' R':'')
 const stock=run.line.available||0,loop=run.line.serviceLoop||0
 const result=includePose(grid,{pose:data.s.motion?rear:'unloaded',angle:liveAngle,travel:liveTravel},info,loop)
 const max=result.max
 const margin=stock&&result.needed!=null?stock-result.needed:undefined
 const smallDeficit=margin!=null&&margin<0&&compactU(margin,unit,digits)==='0'
 const worst=()=>{if(max){setRear(max.pose);compress(max.travel);turn(max.angle)}}
 const save=async()=>{
   const table=csv({title:run.name+' motion',columns:['Run','Rear','Fork mm','Steering deg right','3D route mm','Outside mm','Internal mm','Service loop mm','With loop mm','Available mm','Balance mm','Sample only'],
     rows:result.samples.map(s=>[run.name,poseName[s.pose],s.travel,s.angle,s.length,s.outside,s.length-s.outside,loop,s.length+loop,stock||null,stock?stock-s.length-loop:null,'Check at the bike including fittings and stops'])})
   if(await saveOutput(doc.name+' - '+run.name+' 3D lengths','csv',table))v.say('Saved the sampled lengths.','ok')
 }
 const markers=info.nodes.flatMap((node,i)=>{
    const index=run.nodes[i].stop?run.stops.indexOf(run.nodes[i].stop!):-1
    if(i!==0&&i!==info.nodes.length-1&&index!==selected)return []
    return [{at:node.at,text:index>=0?'Point '+(index+1):node.name,dx:i===0?26:-26,dy:i===info.nodes.length-1?20:-20}]
 })
 return <div className="cableRight cableMotion" data-testid="cable-motion">
   <div className="cableView">
    <div className="cm-tools">
      <Segment label="Cable orientation" value={view} options={[[ 'orbit','Orbit'],['drive','Side'],['top','Top'],['front','Front']]} onChange={camera}/>
      <Button aria-pressed={solo} onClick={()=>isolate(!solo)}>{solo?'Show bike':'Route only'}</Button>
      {!solo&&!!info.pieces.length&&<Button aria-pressed={xray} onClick={()=>seeInside(!xray)}>X-ray</Button>}
      <span className="grow"/>
      <Button icon={ChartNoAxesCombined} disabled={pending||!result.valid} onClick={worst}>Longest sample</Button>
      <Button icon={Download} disabled={pending||!result.valid} onClick={()=>void save().catch(v.problem)}>CSV</Button>
    </div>
    <div className="cm-preview">
     {parts.length>0&&<Viewer label="3D cable motion" parts={parts} camera={cameraFit} orientation={view+service+solo+v.zoomReset} markers={markers}
       overlay={project=><g>
         {xray&&!solo&&info.pieces.map((s,i)=><polyline key={i} fill="none" stroke={s.inside?'#1565c0':'#df580c'} strokeWidth={2.5} strokeDasharray={s.inside?'5 4':undefined} points={s.points.map(q=>{const t=project(q);return t.x+','+t.y}).join(' ')}/>)}
         {info.nodes.map((n,i)=>{
           const stop=run.nodes[i].stop
           if(!stop)return null
           const j=run.stops.indexOf(stop),p=project(n.at)
           return <g key={i} className="cm-pin" onClick={()=>select(j)}>
             <circle cx={p.x} cy={p.y} r={j===selected?8:5} stroke="#fff" strokeWidth={2} fill={j===selected?'#cc3e06':'#17467c'}/>
             <title>Point {j+1} · {n.name}</title>
           </g>
         })}
       </g>}/>}
     <div className="cm-legend"><b/>Outside <b/>Inside · {run.name}</div>
    </div>
    <div className="cm-tools cm-pose">
     <label>Steering<input aria-label="Cable steering" type="range" min={-limit} max={limit} step="any" value={clamp(angle,-limit,limit)} onChange={e=>turn(+e.target.value)}/><b>{steerName(liveAngle)}</b></label>
     <NumberBox label="Steer limit" unit="°" v={limit} min={0} max={100} set={n=>{setLimit(n);turn(clamp(angle,-n,n))}}/>
     {g.forkType==='suspension'&&<label>Fork<input aria-label="Cable fork compression" type="range" min={0} max={g.travel} step="any" value={travel} onChange={e=>compress(+e.target.value)}/><b>{fmt(liveTravel)}</b></label>}
     {data.s.motion&&<Select aria="Cable rear position" options={Object.entries(poseName) as [string,string][]} value={rear} set={s=>setRear(s as Pose)}/>}
    </div>
   </div>
   {!result.valid||!max?<Hint warning>{run.reason||info.alerts[0]||'Complete the route and resolve missing points before checking the motion.'}</Hint>:<>
    <div className="cableFooter">
      <div>This pose + loop<b>{fmt(info.baseLength+loop)}</b></div>
      <div>Sample range<b>{fmt(max.length-result.min)}</b></div>
      <div>Longest + loop<b>{fmt(result.needed)}</b></div>
      {margin!=null&&<div>Balance<b className={margin<0?'cm-short':''}>{smallDeficit?'< 0 '+unit:fmt(margin)}</b></div>}
      <p>{result.samples.length} samples · Longest at {steerName(max.angle)}{g.forkType==='suspension'?' · fork '+fmt(max.travel):''}{data.s.motion?' · rear '+poseName[max.pose]:''}. Verify the real routing and connector allowances at full travel.</p>
    </div>
    {margin!=null&&margin<0&&<Hint warning>Available housing is {smallDeficit?'less than '+compact(10**-digits,digits)+' '+unit:fmt(-margin)} short of the longest sampled route with the loop.</Hint>}
   </>}
 </div>
}
