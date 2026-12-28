import {HeldEnd} from './Rim'
import React,{useState,useEffect,useMemo} from 'react'
import {ArrowRightLeft,Axis3D,Eye,CircleCheck,Check,RotateCcw,TriangleAlert,MoveDiagonal2} from 'lucide-react'
import {useV} from './studio'
import {Button,Segment,IconButton,Hint,Switch,Metric} from './Controls'
import {hasCutter,sawSize,sawRange,sawNote,CutView,ang,tiltWords,swapInstruction,turnWords,angleValue,angleLabel,tipAngle,passName,receive,stripeWord,doubleWord,faceCue,receiverOffset,opposite} from './shop'
import {clock,fmt,compact,cos,sin,pt,mid,add,sub,len,dot,mul,along,clamp} from './math'
import {section} from './scene/model'
import {inspection,Pose} from './scene/check'
import {Viewer,Project} from './scene/Viewer'
import {ClockFace,StripeKey,ProfileOnly} from './Mill'
import {Setup} from './types'

function dial(w:number,h:number,r:number,x:number,y:number,s:Setup){
 return <g>
   <circle cx={x} cy={y} r={r} fill="none" stroke="#BECBD8" strokeWidth={1}/>
   {Array.from({length:12},(_,i)=>{
    const at=i*30,k=r+(i%3===0?16:13)
    return <g key={i}>
      <line x1={x+r*sin(at)} y1={y-r*cos(at)} x2={x+(r-8)*sin(at)} y2={y-(r-8)*cos(at)} stroke="#6A8098"/>
      <text stroke="#ffffff" strokeWidth={3.2} paintOrder="stroke" textAnchor="middle" x={x+k*sin(at)} y={y+4-k*cos(at)} fill={i%3===0?'#183754':'#68839D'} fontSize={12} fontWeight={i%3===0?650:470}>{i||12}</text>
    </g>
   })}
   {[[s.stripe,0],[s.drive-2,1],[s.drive+2,1]].map(([deg,orange],i)=><line key={i}
     x1={x+(r-13)*sin(deg)} y1={y-(r-13)*cos(deg)}
     x2={x+(r+3)*sin(deg)} y2={y-(r+3)*cos(deg)}
     stroke={orange?'#E16812':'#115DE1'} strokeWidth={orange?3:4} strokeLinecap="round"/>)}
 </g>
}
export function Inspection({cut}:{cut:CutView}){
 const v=useV(),{tube,pats,selected:p}=cut,off=v.prefs.shop.angle==='off'
 const [wanted,setPose]=useState<Pose>('mill'),[pass,pick]=useState(0),[show,toggle]=useState(true),[turned,rotate]=useState(false)
 const s=p.setups[pass]||p.setups[0]
 const manual=!p.issue&&!hasCutter(p,s)
 const pose=manual&&wanted!=='bike'?'detail':wanted
 useEffect(()=>{pick(0)},[p.end])
 const model=useMemo(()=>p.issue||!tube.form_ok?null:inspection(v.data,cut,s,pose,show),[p,s,show,pose])
 const flip=()=>{pick(0);v.setEnd(opposite(p.end))}
 const isEnd=pose==='end',mill=pose==='mill'
 const overlay=(project:Project,w:number,h:number,scale:number)=>{
   if(turned||!model)return null
   if(isEnd){
    const q=project(p.end==='A'?tube.a:tube.b)
    return dial(w,h,(model.r*1.19)*scale,q.x,q.y,s)
   }
   if(mill){
    const joint=project(p.end==='A'?tube.a:tube.b)
    const sign=s.rise?1:-1
    const tilt=s.tilt*sign
    const start=clamp((p.hi+model.r*.5)*scale,25,Math.max(25,w*.21))
    const end=Math.max(start+70,Math.min(w*.42,(p.straight-model.r*.9)*scale,tube.chord*scale*.74))
    const d=clamp(model.r*scale+14,24,75),cx=joint.x-d*sin(tilt),cy=joint.y-d*cos(tilt)
    const u=pt(cx+start*cos(tilt),cy-start*sin(tilt)),t=pt(cx+end*cos(tilt),cy-end*sin(tilt))
    const lx=(u.x+t.x)/2,ly=Math.min(u.y,t.y)-19
    const stripe=tube.stations.filter(n=>n.d>(pats.find(t=>t.end==='A')?.hi||0)&&n.d<tube.length-(pats.find(t=>t.end==='B')?.hi||0))
      .map(n=>{const q=section(tube,n.d),a=project(add(q.center,mul(q.n,q.h/2)));return [fmt(a.x),fmt(a.y)].join(',')})
    const ok=ly>19&&lx>80&&lx<w-80&&ly<h-20&&Math.abs(tilt)<62&&tube.chord>170
    return <>
      <line x1={0} y1={joint.y} x2={w} y2={joint.y} stroke="#8495A5" strokeDasharray="5 5" opacity={.56}/>
      {Math.abs(sin(s.stripe))<.04&&scale*model.r<56&&Math.abs(tube.a.z-tube.b.z)<.0001&&tube.stations.every(q=>Math.abs(q.p.z)<.0001)&&<polyline points={stripe.join(' ')} fill="none" stroke="#2170f6" strokeWidth="1.45"/>}
      {ok&&<g>
       <line x1={u.x} y1={u.y} x2={t.x} y2={t.y} stroke="#1261da" strokeWidth="1.8"/>
       <path d="M-10 -4 L0 0 L-10 4" stroke="#1261da" strokeWidth="2" fill="none" transform={`translate(${t.x} ${t.y}) rotate(${-tilt})`}/>
       <rect x={lx-72} y={ly-12} width="144" height="24" fill="#e8f2ff" rx="6"/>
       <text x={lx} y={ly+4} fontSize={12} fontWeight={620} textAnchor="middle" fill="#185fcc">{angleValue(s,off)} · {tiltWords(s)}</text>
      </g>}
    </>
   }
   return null
 }
 const caption=turned?'Free orbit':isEnd?'Looking into '+p.end+' · spindle side':mill?'Operator view · spindle vertical':pose==='detail'?'Oblique joint detail':'Tube as installed'
 const haveOther=pats.length===2
 const ok=!p.issue&&tube.form_ok
 return <>
  <div className="shopcard inspectSwitch">
    <div className="poseTitles">
      <span className="endkey">{p.end}</span><b>{receive(s.receiver)}{pass?' relief':''}</b>
      {p.setups.length>1&&<Segment value={String(pass)} onChange={k=>pick(+k)} label="Inspect cutter pass" options={p.setups.map((q,i)=>[String(i),passName(p,i)] as const)}/>}
    </div>
    <span className="grow"/>
    {haveOther&&<Button onClick={flip} icon={ArrowRightLeft}>Turn to {opposite(p.end)}</Button>}
  </div>
  {!ok?<HeldEnd p={p}/>:model&&<>
   <div className="shopcard inspectObject">
    <div className="runTitle">
     <Segment value={pose} label="View setup from" onChange={setPose} options={manual?[['bike','On bike'],['detail','Joint detail']]:[['bike','On bike'],['mill','At mill'],['end','Into end'],['detail','Joint detail']]}/>
     <span className="grow"/>
     {!isEnd&&<Switch label={mill?'Spindle axis':'Show receiver'} value={show} set={toggle}/>}
    </div>
    <div className="poseView">
     <Viewer parts={model.parts} camera={model.camera} label="Rotate tube and check orientation" markers={model.markers}
       orientation={tube.id+p.end+pass+pose} overlay={overlay} onRotate={rotate}/>
     <div className="poseLabel"><Eye size={15}/>{caption}</div>
    </div>
    <div className="inspectKey">
     <span><i className="stripe single"/> Single · {tube.id.startsWith('fb')?'one line':stripeWord(tube.id)}{mill&&!turned&&<b className="faceCue">{faceCue(s.stripe)}</b>}</span>
     <span><i className="stripe double"/> Double · {tube.id.startsWith('fb')?'two lines':doubleWord(tube.id)}{mill&&!turned&&<b className="faceCue pair">{faceCue(s.drive)}</b>}</span>
     <span className="grow"/>
     {tube.length-pats.reduce((u,q)=>u+Math.max(0,q.hi),0)>12&&<><span>1 band at A</span><span>2 bands at B</span></>}
    </div>
   </div>
   {manual?<div className="shopcard"><ProfileOnly p={p} s={s}/></div>:<>
   <div className="shopcard poseRead">
    <div><span>End {p.end} · {angleLabel(off)}</span><b>{angleValue(s,off)}</b></div>
    <div><span>Stock on right</span><b>{tiltWords(s)}</b></div>
    <div className="clockMetric blue"><span>Single stripe</span><b>{clock(s.stripe)}</b></div>
    <div className="clockMetric orange"><span>Double stripe</span><b>{clock(s.drive)}</b></div>
    <div><span>Long tip</span><b>{clock(tipAngle(p,s))}</b></div>
    <div><span>Hole saw{sawRange(s,v.prefs.unit,v.prefs.digits)?' · '+sawRange(s,v.prefs.unit,v.prefs.digits):''}</span><b>{sawSize(p,s)}</b></div>
   </div>
   {sawNote(p,s,false,v.prefs.unit,v.prefs.digits)&&<Hint warning>{sawNote(p,s,false,v.prefs.unit,v.prefs.digits)}</Hint>}
   <div className="shopcard axisNote"><ArrowRightLeft size={17}/><span>{pass>0&&hasCutter(p,p.setups[pass-1])?'Same end. Turn '+turnWords(s.stripe-p.setups[pass-1].stripe)+' from the previous pass.':swapInstruction(pats,!!tube.bends.length)} {mill&&show?'Gold line shows the spindle axis. ':''}Verify both marks against the setup card.</span></div>
   </>}
   {pats.some(a=>a.issue)&&<Hint warning>The other end is unresolved. Its shape is left square in this preview.</Hint>}
   <div className="inspectionNote">Orientation aid · The rim follows the outer contour. Wall edges and the spindle are schematic. Check the fit with actual stock.</div>
  </>}
 </>
}

