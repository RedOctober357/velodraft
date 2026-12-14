import {supports} from './supports'
import React from 'react'
import {Cheek,cheeks,rim,linkPaint,elevation,visibleJoint} from './shapes'
import {tubePaint} from '../paint'
import type {Scene,V} from '../types'
import {linePath,add,sub,times,vec,dist,angle,unit,mul,shade,rot,xy} from '../math'
import {Bar,Frame,Kit,Points,xyz} from './model'

// The in-plane link centerlines are rigid. Keep each lateral flare and
// split station attached to its member while the chart cursor advances.
export function frameAt(base:Frame,p:Points,kit:Kit):Frame{
 const {points:q}=base
 const map=(v:V,i:string,j:string)=>{
   const d=sub(xyz(q[j]),xyz(q[i]))
   return add(xyz(p[i]),rot(sub(v,xyz(q[i])),angle(sub(xyz(p[j]),xyz(p[i])))-angle(d)))
 }
 const bars=base.bars.map(b=>{
   const [i,j]=b.code==='BRG'?(q.B?(base.bars.some(k=>k.code==='CR')?'RC':'BC'):'RF'):b.code
   return {...b,start:map(b.start,i,j),end:map(b.end,i,j)}
 })
 const a=xyz(p[kit.bodyAtF?'F':'E']),b=xyz(p[kit.bodyAtF?'E':'F'])
 const u=unit(sub(b,a)),point=(n:number)=>add(a,mul(u,n))
 const tail=point(Math.max(0,Math.min(dist(a,b)-8,kit.bodyLen+12)))
 const onBody=(v:V)=>kit.bodyAtF?map(v,'F','E'):map(v,'E','F')
 const shock=base.shock.map(k=>{
   const [start,end]=k.code==='RES'?[onBody(k.start),onBody(k.end)]:k.code==='CAN'?[point(12),tail]:[tail,point(dist(a,b)-10)]
   return {...k,start,end,length:dist(start,end)}
 })
 return {...base,bars,shock,points:p}
}

export function LinkageArt({scene,at,ink=false,diagram=false,uid='rear-motion'}:{scene:Scene,at?:Frame,ink?:boolean,diagram?:boolean,uid?:string}){
 const {doc,s}=scene,k=doc.style,a=doc.design.linkage,f=at||s.pose||s.motion?.unloaded
 if(!a||!f)return null
 const h=a.hardware,p=f.points
 const frame=k.frame,dark='#25334a',metal='#73869b',edge=ink?'#374c67':'#142136',render=!ink&&!diagram
 const runs=elevation(f),faces=cheeks(f,h).filter(v=>v.side==='Drive')
 const color=(b:Bar)=>diagram?b.part.startsWith('Brake')?'#a066ce':['AB','AR','AE'].includes(b.code)?'#ed6b35':'#069e95':linkPaint(k,b)
 const bar=(b:Bar,j:number)=>{
   const {start,end,radius:r}=b
   const q=xy(start),v=sub(xy(end),q),len=dist(q,xy(end)),id=uid+'-'+j
   const body=b.class==='body'
   const c=body?b.code==='ROD'?'#b79c65':'#354459':color(b)
   const border=ink?edge:shade(c,-.32),fill=ink?'white':diagram?c:`url(#${id})`
   return <g key={id} data-member={b.code} transform={`translate(${q.x} ${q.y}) rotate(${angle(v)})`}>
    {render&&<defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{[-.4,-.14,.2,.03,-.22].map((m,i)=><stop key={i} offset={i/4} stopColor={shade(c,m)}/>)}</linearGradient></defs>}
    {body?<><rect x={0} y={-r} width={len} height={r*2} rx={Math.min(4,len/3)} stroke={border} fill={fill} strokeWidth={1.3}/>
      {b.code==='CAN'&&len>14&&[3,len-8].map(x=><rect key={x} x={x} y={-r-1.3} width={5} height={r*2+2.6} fill={ink?'white':x===3?'#131e2d':'#dd8029'} stroke={edge} strokeWidth={1}/>)}
    </>:len<.01?<circle r={r} fill={fill} stroke={border} strokeWidth={1.2}/>:
       <rect x={-r} y={-r} width={len+2*r} height={r*2} rx={r} fill={fill} stroke={border} strokeWidth={ink?1.4:1.2}/>}
   </g>
 }
 const plate=({id,centers,radius,ear}:Cheek)=>{
   const c=ear?(diagram?'#069e95':tubePaint(k,'ss')):'#284876'
   const plateFill=ink?'white':diagram?c:ear?c:`url(#${uid}-face)`
   return <g key={id} data-rocker={ear?undefined:id} data-ear={ear?id:undefined}>
     <path d={linePath(rim(centers,radius),true)} fill={plateFill} stroke={ink?edge:ear?shade(c,-.4):'#142235'} strokeWidth={ink?1.5:1.6}/>
     {render&&<path d={linePath(rim(centers,radius-1.7),true)} stroke="#fff" strokeOpacity={.24} strokeWidth={1} fill="none"/>}
     {render&&!ear&&!s.motion?.rockers?.length&&<path d={linePath(rim(centers,Math.max(3,radius-8)),true)} fill={`url(#${uid}-relief)`} stroke="#172436" strokeWidth={1.2}/>}
   </g>
 }
 const e=xyz(p.E),t=xyz(p.F)
 const disks=[...new Set([...f.pivots,'E','F','R',...(p.I?['I']:[]),...(p.M?['M','N']:[])])]
 return <g data-motion={a.layout} strokeLinejoin="round">
   {render&&<defs>
     <linearGradient id={uid+'-face'} x1=".25" y1="1" x2=".64" y2="0">
       <stop stopColor="#55677e"/><stop offset=".47" stopColor="#35445b"/><stop offset="1" stopColor="#202e41"/>
     </linearGradient>
     <linearGradient id={uid+'-relief'} x1=".3" y1="1" x2=".5" y2="0">
       <stop stopColor="#152337"/><stop offset=".85" stopColor="#2a394d"/><stop offset="1" stopColor="#415267"/>
     </linearGradient>
     <linearGradient id={uid+'-bolt'} x1="0" y1="1" x2=".6" y2="0">
       <stop stopColor="#c8d2dc"/><stop offset="1" stopColor="#67798b"/>
     </linearGradient>
   </defs>}
   <g data-symbolic="grounded joints" fill={ink?'white':diagram?'#b5c2d1':shade(frame,-.12)} stroke={ink?edge:diagram?'#95a2b0':shade(frame,-.36)} strokeWidth={1.35}>
     {supports(scene,f).map(m=><g key={m.id} data-support={m.id}>
       {m.d>.01&&<path d={linePath(m.outline,true)}/>}
       <circle cx={m.eye.x} cy={m.eye.y} r={m.width+.5}/>
     </g>)}
   </g>
   <line x1={e.x} y1={e.y} x2={t.x} y2={t.y} stroke={ink?edge:dark} strokeWidth={ink?2:Math.min(15,h.shaftDia)}/>
   {h.piggy&&f.shock[2]&&<line x1={f.shock[0].start.x} y1={f.shock[0].start.y} x2={f.shock[2].start.x} y2={f.shock[2].start.y} stroke={ink?edge:dark} strokeWidth={ink?2:13}/>}
   {f.shock.map((b,i)=>bar(b,i+80))}
   {runs.filter(b=>b.side==='Non-drive').map((b,i)=>bar(b,i+70))}
   {runs.filter(b=>b.side!=='Non-drive').map(bar)}
   {faces.map(plate)}
   {disks.map(id=>{
      const j=visibleJoint(h,id,s.motion?.rockers)
      const eye=id==='E'||id==='F',rad=id==='R'?16:id==='I'?a.idlerTeeth*doc.design.g.chainPitch/Math.PI*.5:j.matched?j.radius:j.radius+(eye?0.5:2)
      const hole=id==='R'?doc.design.g.rearAxle/2:j.bore
      const seat=j.matched?(hole+rad)*.5:Math.max(hole,rad-3.3)
      return <g key={id} data-joint={id} transform={`translate(${p[id].join(' ')})`} stroke={edge} strokeWidth={1.3} fill={ink?'white':dark}>
       <circle r={rad}/>{seat>hole+.65&&<circle r={seat} fill={ink?'white':render?`url(#${uid}-bolt)`:metal}/>}
       <circle r={hole} fill={ink?'white':edge}/>
       {render?<path d={linePath(times(6).map(i=>vec(i*60+30,hole*.57)),true)} fill="#8293a7" stroke="#09131f" strokeWidth={1}/>:!ink&&<circle r={hole*.57} fill="#a4afba"/>}
      </g>
   })}
 </g>
}
