import React,{useMemo,useState} from 'react'
import {RotateCcw} from 'lucide-react'
import type {Scene} from '../types'
import type {BagPlan} from '../bagModel'
import {IconButton} from '../Controls'
import {add,sub,mul,mid,pt,compact,off} from '../math'
import {assembly,viewCamera} from '../scene/assembly'
import {steer} from '../scene/parts'
import {Viewer} from '../scene/Viewer'
import {useV} from '../studio'
import {compactU} from '../math'
import {useBagTextures} from './finish'

function framing(scene:Scene,plan:BagPlan,travel:number,angle:number){
 const {spec:q,poses,profile}=plan
 if(!plan.outline.length)return
 const {move,front}=steer(scene,travel,angle)
 const offset=sub(front,scene.s.p.front)
 const points=profile?.length&&poses?.length?
   poses.flatMap(p=>profile.flatMap(v=>[-1,1].map(k=>add(add(add(p.origin,mul(p.u,v.x)),mul(p.v,v.y)),mul(p.n,q.width/2*k))))):
   plan.outline.flatMap(p=>[off(p,0,0,-q.width/2),off(p,0,0,q.width/2)])
 const shown=points.map(p=>q.kind==='bar'||q.kind==='handlebar'?move(p):q.kind==='fork'?move(add(p,offset)):p)
 const xs=shown.map(p=>p.x),ys=shown.map(p=>p.y),zs=shown.map(p=>p.z)
 const low=pt(Math.min(...xs),Math.min(...ys),Math.min(...zs))
 const high=pt(Math.max(...xs),Math.max(...ys),Math.max(...zs))
 const span=sub(high,low)
 return {point:mid(low,high),span:Math.max(span.x,span.y*1.24,span.z*1.3)*1.2+95}
}

export function BagModel({scene,focus,pose,i}:{scene:Scene,focus?:BagPlan,pose:'orbit'|'top',i:number}){
 const {unit,digits}=useV().prefs
 const {g}=scene.doc.design
 const revision=useBagTextures(scene)
 const [angle,turn]=useState(0),[stroke,compress]=useState<number>()
 const travel=stroke??(scene.s.motion?0:g.sag)
 const {parts}=useMemo(()=>assembly(scene,[],{group:'bike',tires:true,drive:true,spokes:true,angle,
   travel,crank:g.crankAngle,active:'',labels:false,bottles:true,bags:true}),[scene,revision,angle,travel])
 const camera=useMemo(()=>viewCamera(parts,pose,focus?framing(scene,focus,travel,angle):undefined),[parts,pose,focus,travel,angle,scene])
 return <div className="bagSpatial">
    <Viewer parts={parts} camera={camera} ground={false} orientation={pose+(focus?'-'+i:'-all')} label="Bag preview"/>
    <div className="bagMotion">
      <label>Steer <input aria-label="Bag preview steering" type="range" min={-90} max={90} value={angle} onChange={e=>turn(+e.target.value)}/><b>{Math.abs(angle)}°{angle<0?' L':angle>0?' R':''}</b></label>
      {g.forkType==='suspension'&&<label>Compression <input aria-label="Bag preview fork compression" type="range" min={0} max={g.travel} value={travel} onChange={e=>compress(+e.target.value)}/><b>{compactU(travel,unit,digits)} {unit}</b></label>}
      <IconButton title="Reset steering and compression" icon={RotateCcw} size={14} onClick={()=>{turn(0);compress(undefined)}}/>
    </div>
 </div>
}
