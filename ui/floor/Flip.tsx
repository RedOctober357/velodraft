import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Play,Pause,RotateCcw} from 'lucide-react'
import {Button} from '../Controls'
import {mid,sin,cos,dot,unit,rad} from '../math'
import {member,Shell,turn,section,cross,transform,Y} from '../scene/model'
import {Viewer} from '../scene/Viewer'
import type {Scene} from '../types'
import type {Pass} from '../passPlan'
import {clockPair} from '../passPlan'
import {clockAt} from './wire'
import {swing} from './motion'

function Sight({angle,second,end}:{angle:number,second:number,end:string}){
  return <div className="flSight">
    <strong>View from {end}</strong>
    <svg viewBox="-79 -79 158 158" aria-label={'End '+end+' · Single '+clockAt(angle)+' · Double '+clockAt(second)}>
      <circle r="58" stroke="#91a5ba" fill="#f1f5fb"/>
      <circle r="46" stroke="#bccadd" fill="#fff"/>
      {Array.from({length:12},(_,i)=><g key={i} transform={'rotate('+i*30+')'}><path d="M0 -58V-52" stroke="#364968"/></g>)}
      {[12,3,6,9].map((n,i)=><text key={n} x={70*sin(i*90)} y={4-70*cos(i*90)} textAnchor="middle" fontSize="12" fill="#233451">{n}</text>)}
      <path transform={'rotate('+angle+')'} d="M0 -58V-23" stroke="#175bd9" strokeWidth="5"/>
      <path transform={'rotate('+second+')'} d="M-4 -58V-23 M4 -58V-23" stroke="#bd471d" strokeWidth="3"/>
      <text textAnchor="middle" y="6" fontWeight="650" fontSize="19" fill="#15324f">{end}</text>
    </svg>
    <span><b className="flSingle">{clockAt(angle)}</b><b className="flDouble">{clockAt(second)}</b></span>
   </div>
}
type Motion=NonNullable<ReturnType<typeof swing>>
export function Flip({scene,prior,pass,move}:{scene:Scene,prior:Pass,pass:Pass,move:Motion}){
 const {id}=pass.p,tube=scene.s.tubes[id]
 const [t,seek]=useState(0),[active,play]=useState(false)
 const value=useRef(0)
 const pick=(f:number)=>{play(false);seek(f);value.current=f}
 const toggle=()=>{if(active){play(false);return}if(t>=1)pick(0);play(true)}
 useEffect(()=>{
   if(!active)return
   let started=performance.now(),at=value.current,id=0
   const tick=(now:number)=>{
     const v=Math.max(0,Math.min(1,at+(now-started)/(move.n*1830)))
     value.current=v
     seek(v)
     if(v<1)id=requestAnimationFrame(tick)
     else play(false)
   }
   id=requestAnimationFrame(tick)
   return ()=>cancelAnimationFrame(id)
 },[active,move.n])
 // No cutter or vise is in the scene. The mesh moves as a single rigid
 // body, with the completed end contour only after all its passes.
 const parts=useMemo(()=>{
   const shell=new Shell()
   const complete=prior.index===prior.p.setups.length-1
   member(shell,scene,id,{patterns:complete?[prior.p]:[],mark:true})
   return shell.parts()
 },[id,scene,prior])
 const stage=Math.max(0,Math.ceil(t*move.n-1e-6))
 const height=Math.max(.33,sin(prior.s.tilt),sin(pass.s.tilt))*tube.chord+Math.max(pass.p.height,prior.p.height)*1.2
 const basis=move.at(t),swapIndex=move.stages.findIndex(m=>m.axis==='y')
 const looking=swapIndex>=0&&t*move.n<swapIndex+.5?prior:pass
 const face=section(tube,looking.p.end==='B'?tube.length:0)
 const direction=transform(basis,looking.s.direction),side=unit(cross(direction,Y)),up=cross(side,direction)
 const angle=(mark:typeof face.n)=>{
   const at=transform(basis,mark)
   return Math.atan2(dot(at,side),dot(at,up))/rad
 }
 const camera={origin:mid(tube.a,tube.b),basis:turn(basis,0,-17),height,width:tube.chord*1.05}
 const marks=[{at:tube.a,text:'A',ink:'#1955ae',dx:0,dy:-40},{at:tube.b,text:'B',ink:'#af440f',dx:0,dy:40}]
 const stops=['From '+prior.code,...move.stages.map(s=>s.label)]
 return <div className="flFlip">
  <div className="flDemonstration"><div className="flCanvas">
   <Viewer camera={camera} parts={parts} markers={marks} ground={false} label="Detached stock between passes" orientation={id+pass.code} sync/>
   <div className="flCaption">{prior.code} → {pass.code} · Clear of the mill</div>
  </div>
  <Sight angle={angle(face.n)} second={angle(face.w)} end={looking.p.end}/>
  </div>
  <div className="flPlay">
   <Button icon={active?Pause:t===1?RotateCcw:Play} onClick={toggle} kind="primary">{active?'Pause':t===1?'Replay':'Play'}</Button>
   <input type="range" aria-label="Tube movement" min="0" max="1000" value={Math.round(t*1000)} onChange={e=>pick(+e.target.value/1000)}/>
   <span>{t>=1?'At '+pass.code:stops[stage]}</span>
  </div>
  <div className="flStops">{stops.map((s,i)=><button key={i} aria-pressed={stage===i} onClick={()=>pick(i/move.n)}>{s}</button>)}</div>
  <p>Blue single / orange double · {prior.p.end} {clockPair(prior)} → {pass.p.end} {clockPair(pass)}. Read the clocks from the end at the spindle.</p>
 </div>
}
