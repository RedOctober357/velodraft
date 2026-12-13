import {supports} from './supports'
import React from 'react'
import type {Scene,V} from '../types'
import {linePath,add,sub,pt,mid,dist,angle,perp,unit,mul,shade,rot,xy} from '../math'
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
 const tail=point(Math.min(dist(a,b)-8,kit.bodyLen+12))
 const shock=base.shock.map(k=>k.code==='RES'?{...k,start:map(k.start,'E','F'),end:map(k.end,'E','F')}:k.code==='CAN'?{...k,start:point(12),end:tail}:{...k,start:tail,end:point(dist(a,b)-10)})
 return {...base,bars,shock,points:p}
}

export function LinkageArt({scene,at,ink=false,diagram=false,uid='rear-motion'}:{scene:Scene,at?:Frame,ink?:boolean,diagram?:boolean,uid?:string}){
 const {doc,s}=scene,k=doc.style,a=doc.design.linkage,f=at||s.pose||s.motion?.unloaded
 if(!a||!f)return null
 const h=a.hardware,p=f.points
 const frame=k.paintTubes?.cs||(k.finish==='rear'?k.accent:k.frame)
 const dark='#25334a',metal='#73869b',edge=ink?'#374c67':'#142136'
 const tubeColor=(b:Bar)=>diagram?(b.class==='plate'?'#284876':b.part.startsWith('Brake')?'#a066ce':['AB','AR','AE'].includes(b.code)?'#ed6b35':'#069e95'):b.class==='plate'?dark:frame
 const bar=(b:Bar,j:number)=>{
   const {start,end,radius:r}=b
   const q=xy(start),v=sub(xy(end),q),len=dist(q,xy(end)),id=uid+'-'+j
   const body=b.class==='body'
   const c=body?b.code==='ROD'?'#b79c65':'#354459':tubeColor(b)
   const rim=ink?edge:shade(c,-.32),fill=ink?'white':diagram?c:`url(#${id})`
   return <g key={id} transform={`translate(${q.x} ${q.y}) rotate(${angle(v)})`}>
    {!ink&&!diagram&&<defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{[-.4,-.14,.2,.03,-.22].map((m,i)=><stop key={i} offset={i/4} stopColor={shade(c,m)}/>)}</linearGradient></defs>}
    {body?<><rect x={0} y={-r} width={len} height={r*2} rx={Math.min(4,len/3)} stroke={rim} fill={fill} strokeWidth={1.3}/>
      {b.code==='CAN'&&len>14&&[3,len-8].map(x=><rect key={x} x={x} y={-r-1.3} width={5} height={r*2+2.6} fill={ink?'white':x===3?'#131e2d':'#dd8029'} stroke={edge} strokeWidth={1}/>)}
    </>:<rect x={-r} y={-r} width={len+2*r} height={r*2} rx={r} fill={fill} stroke={rim} strokeWidth={ink?1.4:1.2}/>}
   </g>
 }
 const e=xyz(p.E),t=xyz(p.F),r=h.bearingOd/2
 const disks=[...new Set([...f.pivots,'E','F','R',...(p.I?['I']:[]),...(p.M?['M','N']:[])])]
 return <g data-motion={a.layout} strokeLinejoin="round">
   <g data-symbolic="grounded joints" fill={ink?'white':diagram?'#b5c2d1':shade(frame,-.15)} stroke={ink?edge:diagram?'#95a2b0':shade(frame,-.34)} strokeWidth={1.35}>
     {supports(scene,f).map(m=><g key={m.id}>
       {m.d>.01&&<path d={linePath(m.outline,true)}/>}
       <circle cx={m.eye.x} cy={m.eye.y} r={m.width+.5}/>
     </g>)}
   </g>
   {f.bars.filter(k=>k.side!=='Non-drive'||k.part.startsWith('Brake')).map(bar)}
   <line x1={e.x} y1={e.y} x2={t.x} y2={t.y} stroke={ink?edge:dark} strokeWidth={ink?2:Math.min(15,h.shaftDia)}/>
   {h.piggy&&f.shock[2]&&<line x1={f.shock[0].start.x} y1={f.shock[0].start.y} x2={f.shock[2].start.x} y2={f.shock[2].start.y} stroke={ink?edge:dark} strokeWidth={ink?2:13}/>}
   {f.shock.map((b,i)=>bar(b,i+80))}
   {disks.map(id=>{
      const eye=id==='E'||id==='F',rad=eye?10.5:id==='R'?16:id==='I'?a.idlerTeeth*doc.design.g.chainPitch/Math.PI*.5:r+2
      const hole=eye?(id==='E'?h.boltE:h.boltF)/2:id==='R'?doc.design.g.rearAxle/2:h.bearingId/2
      return <g key={id} transform={`translate(${p[id].join(' ')})`} stroke={edge} strokeWidth={1.3} fill={ink?'white':dark}>
       <circle r={rad}/><circle r={Math.max(hole,rad-3.3)} fill={ink?'white':metal}/>
       <circle r={hole} fill={ink?'white':edge}/>{!ink&&<circle r={hole*.57} fill="#a4afba"/>}
      </g>
   })}
 </g>
}
