import React,{useMemo,useState} from 'react'
import {Viewer} from '../scene/Viewer'
import {type Viewpoint,viewCamera} from '../scene/assembly'
import {Segment} from '../Controls'
import {mid,dist} from '../math'
import {type Finding,type Sweep,type Reading,place} from './sweep'
import {findingKey} from './report'

import {display} from './display'
const body='#227d75',target='#6886bd'
export function Picture({run:r,row:f,reading:a,label}:{run:Sweep,row:Finding,reading:Reading,label:string}){
 const [pose,setPose]=useState<Viewpoint>('top')
 const [zoom,focus]=useState('part')
 const parts=useMemo(()=>display(r,f,a),[r,f,a])
 const p=place(a.surface,a.pose),q=place(a.target,a.pose)
 const camera=useMemo(()=>{
    const center=mid(p,q)
    if(zoom==='detail')return viewCamera(parts,pose,{point:center,span:Math.max(46,dist(p,q)*1.6)})
    const all=viewCamera(parts.slice(0,-1),pose)
    return viewCamera(parts,pose,{point:mid(all.origin,center,.28),span:Math.max(160,all.height*1.98,all.width*1.46,dist(p,q)*2.1)})
 },[parts,pose,zoom])
 const gap=a.gap<r.minimum?'#b33e21':'#233e61'
 return <div className="ycPicture">
   <div className="ycTools">
    <Segment label="Yoke view" value={pose} onChange={setPose} options={[['orbit','3D'],['top','Top'],['drive','Side'],['back','Rear']]}/>
    <Segment label="Yoke zoom" value={zoom} onChange={focus} options={[['part','Part'],['detail','Detail']]}/>
   </div>
   <Viewer label="Yoke to component gap" parts={parts} camera={camera} orientation={pose+zoom+findingKey(f)} ground={false}
     overlay={(project,w,h)=>{
       if(a.limited)return null
       const u=project(p),v=project(q),m=mid(u,v)
       const x=Math.max(50,Math.min(w-50,m.x+46)),y=Math.min(h-45,Math.max(55,m.y-40))
       return <g className="ycWitness">
         <path d={`M${u.x} ${u.y} L${v.x} ${v.y}`} fill="none" stroke="white" strokeWidth={5}/>
         <path d={`M${u.x} ${u.y} L${v.x} ${v.y} M${m.x} ${m.y} L${x} ${y}`} fill="none" stroke={gap} strokeWidth={1.6}/>
         <circle cx={u.x} cy={u.y} r={4.2} fill={body} stroke="white" strokeWidth="1.5"/>
         <circle cx={v.x} cy={v.y} r={3.6} fill={target} stroke="white" strokeWidth="1.5"/>
         <rect x={x-46} y={y-12} width={92} height={24} rx={6} fill={gap}/>
         <text x={x} y={y+4} fill="#fff" fontWeight={650} textAnchor="middle" fontSize={12}>{label}</text>
       </g>
     }}/>
 </div>
}
