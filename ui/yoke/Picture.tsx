import React,{useMemo,useState} from 'react'
import {Viewer} from '../scene/Viewer'
import {type Viewpoint,viewCamera,assembly} from '../scene/assembly'
import {Segment} from '../Controls'
import {mid,dist,pt,O} from '../math'
import {useV} from '../studio'
import {frameAt} from '../linkage/Art'
import {axisNames} from './placement'
import {type Finding,type Sweep,type Reading,place} from './sweep'
import {findingKey} from './report'

import {display} from './display'
const body='#227d75',target='#6886bd'
export function Picture({run:r,row:f,reading:a,label}:{run:Sweep,row:Finding,reading:Reading,label:string}){
 const [pose,setPose]=useState<Viewpoint>('top')
 const [zoom,focus]=useState('part')
 const {data}=useV()
 const anchor=r.mount.on==='frame'?'BB':axisNames(r.mount,r.direct===true)[r.mount.atEnd?1:0]
 const point=a.pose.points?.[anchor],pin=point?pt(...point):O
 const parts=useMemo(()=>{
    const witness=display(r,f,a,zoom==='host')
    const {doc,s}=data,base=s.motion?.unloaded,h=doc.design.linkage?.hardware
    if(zoom!=='host'||!h||!base||!a.pose.points)return witness
    const current=frameAt(base,a.pose.points,h)
    const scene={doc:{...doc,drawing:{...doc.drawing,suspensionYoke:undefined}},s:{...s,pose:current,p:{...s.p,rear:a.pose.rear}}}
    const context=assembly(scene,[],{group:'frame',reference:false,mounts:false,tires:false,drive:false,spokes:false,travel:0,angle:0,crank:0,active:'',labels:false})
    const tint=[.66,.71,.77]
    return [...context.parts.map(part=>({...part,ink:tint})),...witness]
 },[r,f,a,data,zoom])
 const p=place(a.surface,a.pose),q=place(a.target,a.pose)
 const camera=useMemo(()=>{
    const center=mid(p,q)
    if(zoom==='host')return viewCamera(parts,pose,{point:mid(pin,center,.65),span:Math.max(335,dist(pin,center)*2.7,dist(p,q)*2.4)})
    if(zoom==='detail')return viewCamera(parts,pose,{point:center,span:Math.max(46,dist(p,q)*1.6)})
    const all=viewCamera(parts.slice(0,-1),pose)
    return viewCamera(parts,pose,{point:mid(all.origin,center,.28),span:Math.max(160,all.height*1.98,all.width*1.46,dist(p,q)*2.1)})
 },[parts,pose,zoom])
 const gap=a.gap<r.minimum?'#b33e21':'#233e61'
 return <div className="ycPicture">
   <div className="ycTools">
    <Segment label="Yoke view" value={pose} onChange={setPose} options={[['orbit','3D'],['top','Top'],['drive','Side'],['back','Rear']]}/>
    <Segment label="Yoke zoom" value={zoom} onChange={focus} options={r.kind==='shock'?[['part','Part'],['detail','Detail'],['host','Link']]:[['part','Part'],['detail','Detail']]}/>
   </div>
   <Viewer label="Yoke to component gap" parts={parts} camera={camera} orientation={pose+zoom+findingKey(f)} ground={false}
     overlay={(project,w,h)=>{
       if(a.limited)return null
       const u=project(p),v=project(q),m=mid(u,v),A=project(pin),B=project(a.pose.origin)
       const x=Math.max(50,Math.min(w-50,m.x+46)),y=Math.min(h-45,Math.max(55,m.y-40))
       return <g className="ycWitness">
         {zoom==='host'&&<g data-yoke-anchor={anchor}>
           <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#14375d" strokeDasharray="4 2" strokeWidth={2}/>
           <circle cx={A.x} cy={A.y} r={11} fill="#173a5f" stroke="white" strokeWidth="1.6"/>
           <text x={A.x} y={A.y+4} textAnchor="middle" fill="#fff" fontSize="11" fontWeight={650}>{anchor}</text>
           {dist(pin,a.pose.origin)>1&&<circle cx={B.x} cy={B.y} r={3.7} fill="#f16a26" stroke="#fff" strokeWidth={1.6}/>}
         </g>}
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
