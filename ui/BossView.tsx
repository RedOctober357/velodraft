import React from 'react'
import {MountPlan,Scene,V} from './types'
import {add,sub,mul,pt,angle,mid,clamp,dist,linePath,off,cos,sin,unit} from './math'
import {mountRisk} from './mountModel'

export function MountDrawing({plan:p,index=0,edit=false,active=true,conflict=false,cargo=true,ink=false}:{plan:MountPlan,ink?:boolean,index?:number,edit?:boolean,active?:boolean,conflict?:boolean,cargo?:boolean}){
 const q=p.spec,e=p.envelope
 const tone=edit?conflict?'#CF581F':active?'#1266F3':'#607991':'#536D80'
 const dark=edit?tone:'#33465c'
 return <g opacity={q.enabled?1:.38} data-row={index+1}>
   {p.marks.map((b,j)=>{
      const depth=cargo&&e?Math.max(q.lift,q.height):q.height
      if(ink){
        const half=mul(b.axis,q.diameter/2),step=mul(b.normal,depth)
        const l=sub(b.skin,half),r=add(b.skin,half)
        return <path key={j} d={linePath([l,add(l,step),add(r,step),r],true)} fill="white" stroke="#38475a" strokeWidth={1.3}/>
      }
      return <g key={j}>
       <line x1={b.skin.x} y1={b.skin.y} x2={b.skin.x+b.normal.x*depth} y2={b.skin.y+b.normal.y*depth} stroke={dark} strokeWidth={q.diameter} strokeLinecap="butt"/>
       {edit&&<><circle r={active?5:4} cx={b.skin.x} cy={b.skin.y} fill={tone} stroke="white" strokeWidth={1.5}/>
        <circle r={1.6} cx={b.skin.x} cy={b.skin.y} fill="white"/></>}
      </g>
   })}
   {e&&cargo&&<g transform={`translate(${e.start.x} ${e.start.y}) rotate(${angle(e.axis)}) scale(1 ${e.axis.x*e.normal.y-e.axis.y*e.normal.x>0?1:-1})`}>
      {edit&&<rect x="0" y={-e.width/2} width={q.length+q.extract} height={e.width} rx="1" fill={tone} fillOpacity={.04} stroke={tone} strokeWidth={1.5} strokeDasharray="6 3"/>}
      <rect x="1" y={-e.width/2} width={Math.max(1,q.length*.86-1)} height={e.width} rx={Math.min(e.width*.24,15)} fill={edit?'#fff':'#D6E2EC'} stroke={tone} strokeWidth={1.7}/>
      <rect x="2" y={-e.width/2+1} width={Math.max(1,q.length*.86-3)} height={Math.max(1,e.width-2)} rx={Math.min(e.width*.24,15)} fill={tone} opacity=".13"/>
      <rect x={q.length*.84} y={-e.width*.4} width={q.length*.108} height={e.width*.8} rx="3" fill={dark}/>
      <rect x={q.length*.948} y={-e.width*.12} width={q.length*.052} height={e.width*.24} rx="2.5" fill={dark}/>
      <path d={`M${q.length*.56} ${.5*e.width} v-${e.width} M${q.length*.64} ${.47*e.width} v-${.94*e.width}`} fill="none" stroke={tone} strokeWidth="3" opacity=".3"/>
      <path d={`M0 ${e.width*.35} v-${e.width*.85} h${q.length*.63} M5 ${e.width*.47} h${q.length*.25} q${q.length*.18} 0 ${q.length*.24} ${-e.width*.97}`} stroke={dark} strokeWidth={edit?3:4} fill="none" strokeLinejoin="round" strokeLinecap="round"/>
      {edit&&q.extract>1&&<path d={`M${q.length} 0h${q.extract}l-6 -4m6 4l-6 4`} stroke={tone} strokeWidth={1.9} fill="none"/>}
   </g>}
 </g>
}

export function MountFrame({scene,selected,pick,close}:{scene:Scene,selected:number,pick:(i:number)=>void,close:boolean}){
 const {s,doc}=scene,{p,m,tubes,mounts}=s,g=doc.design.g
 const list=['st','dt','tt','ht','brace'].filter(id=>tubes[id]&&(id!=='dt'||g.downPresent)&&(id!=='tt'||g.topPresent))
 const vertices=list.flatMap(id=>[tubes[id].a,tubes[id].b])
 const points=mounts.flatMap((r,i)=>r.envelope&&(r.spec.enabled||i===selected)?[r.envelope.start,add(r.envelope.end,mul(r.envelope.axis,r.spec.extract))]:[])
 const view=mounts[selected]
 const focus=view?[...view.marks.map(b=>b.skin),...view.envelope?[view.envelope.start,add(view.envelope.end,mul(view.envelope.axis,view.spec.extract))]:[]]:[]
 const ext=close&&focus.length?focus:[...vertices,...points]
 const minX=Math.min(...ext.map(v=>v.x))-70,maxX=Math.max(...ext.map(v=>v.x))+70
 const minY=Math.min(...ext.map(v=>v.y))-70,maxY=Math.max(...ext.map(v=>v.y))+70
 const w=maxX-minX,h=maxY-minY,midY=(minY+maxY)/2
 const span=Math.max(w,h*1.7,close?485:200),midX=(minX+maxX)/2
 const top=g.forkType==='suspension'?off(p.front,-cos(g.headAngle)*(g.travel-g.sag),sin(g.headAngle)*(g.travel-g.sag)):p.front
 const tags=mounts.map((r,i)=>{
   const first=r.marks[0]
   if(!first||(!r.spec.enabled&&i!==selected))return null
   const at=r.envelope?mid(r.envelope.start,r.envelope.end,.34):add(first.skin,mul(first.normal,32))
   return {at,i,k:mountRisk(r,s)?'#C04A12':i===selected?'#1266F3':'#487197'}
 })
 const post=add(p.stTop,mul(unit(sub(p.post,p.stTop)),-Math.max(0,m.postInsertion+g.postAllowance)))
 return <svg aria-label="Mount placement" viewBox={`${midX-span/2} ${-midY-span/3.4} ${span} ${span/1.7}`}>
  <g transform="scale(1 -1)">
   {[p.rear,p.front,top].map((v,i)=><circle key={i} cx={v.x} cy={v.y} r={i?g.frontDia/2:g.rearDia/2} fill={i===2?'none':'#edf1f6'} stroke="#B9C5D5" strokeWidth="2.2" strokeDasharray={i===2?'9 6':''}/>)}
   {list.map(id=><path key={id} d={linePath(tubes[id].outlines,true)} fill="#E2EAF3" stroke="#7892AC" strokeWidth={2}/>)}
   {g.bbPresent&&<circle r={doc.design.tubes.bb.h/2} stroke="#65829C" strokeWidth="2" fill="white"/>}
   <line x1={p.stTop.x} y1={p.stTop.y} x2={post.x} y2={post.y} stroke={m.postMargin<0?'#D8632A':'#557793'} strokeWidth={Math.max(3,g.postDia-4)} opacity=".65"/>
   {mounts.map((r,i)=>(r.spec.enabled||i===selected)&&<g key={i} onClick={()=>pick(i)} style={{cursor:'pointer'}}><MountDrawing plan={r} index={i} edit active={i===selected} conflict={mountRisk(r,s)}/></g>)}
  </g>
  {tags.map(t=>t&&<g key={t.i} transform={`translate(${t.at.x} ${-t.at.y})`} style={{cursor:'pointer'}} onClick={()=>pick(t.i)}>
    <circle r={span*.018} fill={t.k} stroke="#fff" strokeWidth="3"/><text textAnchor="middle" y={span*.006} fontWeight="700" fontSize={span*.019} fill="white">{t.i+1}</text>
  </g>)}
 </svg>
}
