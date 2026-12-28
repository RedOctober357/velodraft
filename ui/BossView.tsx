import React from 'react'
import {MountPlan,Scene,V} from './types'
import {add,sub,mul,pt,angle,mid,clamp,dist,linePath,off,cos,sin,unit} from './math'
import {BagArtwork} from './BagArtwork'
import {mountRisk,loadProfile,apparatus} from './mountModel'

export function MountDrawing({plan:p,index=0,edit=false,active=true,conflict=false,cargo=true,ink=false}:{plan:MountPlan,ink?:boolean,index?:number,edit?:boolean,active?:boolean,conflict?:boolean,cargo?:boolean}){
 const q=p.spec,e=p.envelope
 const tone=edit?conflict?'#CF581F':active?'#1266F3':'#607991':'#536D80'
 const dark=edit?tone:'#33465c'
 const {body,cap,straps,bodyColor}=loadProfile(q)
 const form=(stations:number[][])=>linePath([...stations.map(([x,r])=>pt(x*q.length,r*q.width*.5)),...stations.slice().reverse().map(([x,r])=>pt(x*q.length,-r*q.width*.5))],true)
 const a=q.width*.5,l=q.length
 const {isPump,brad,center,span,railStart,railEnd}=apparatus(q)
 const marks=edit?(p.proposed??p.marks):p.marks
 return <g opacity={q.enabled?1:.38} data-row={index+1}>
   {marks.map((b,j)=>{
      const depth=cargo&&e?Math.max(q.lift,q.height):q.height
      if(ink){
        const half=mul(b.axis,q.diameter/2),step=mul(b.normal,depth)
        const l=sub(b.skin,half),r=add(b.skin,half)
        return <path key={j} d={linePath([l,add(l,step),add(r,step),r],true)} fill="white" stroke="#38475a" strokeWidth={1.3}/>
      }
      return <g key={j}>
       <line strokeDasharray={q.mockup?'2 2':undefined} opacity={q.mockup?.55:1} x1={b.skin.x} y1={b.skin.y} x2={b.skin.x+b.normal.x*depth} y2={b.skin.y+b.normal.y*depth} stroke={dark} strokeWidth={q.diameter} strokeLinecap="butt"/>
       {edit&&<><circle r={active?5:4} cx={b.skin.x} cy={b.skin.y} fill={tone} stroke="white" strokeWidth={1.5}/>
        <circle r={1.6} cx={b.skin.x} cy={b.skin.y} fill="white"/></>}
      </g>
   })}
   {e&&cargo&&<g data-bottle={index+1} transform={`translate(${e.start.x} ${e.start.y}) rotate(${angle(e.axis)}) scale(1 ${e.axis.x*e.normal.y-e.axis.y*e.normal.x>0?1:-1})`}>
      {edit&&<rect x="0" y={-e.width/2} width={q.length+q.extract} height={e.width} rx="1" fill={tone} fillOpacity={.04} stroke={tone} strokeWidth={1.5} strokeDasharray="6 3"/>}
      {!!q.rail&&<rect x={railStart} width={railEnd-railStart} y={-a-q.lift-6+q.height} height={6} rx={2} fill={ink?'white':dark} stroke={tone}/>}
      <path d={form(body)} fill={ink||edit?'#fff':bodyColor} stroke={tone} strokeWidth={1.45} strokeLinejoin="round"/>
      {!ink&&<path d={form(body)} fill={tone} opacity=".08"/>}
      <path d={form(cap)} fill={ink?'white':dark} stroke={tone} strokeWidth="1" strokeLinejoin="round"/>
      {!straps.length&&<path d={`M${l*.1} ${a*.67}h${l*.41}`} stroke="#fff" strokeWidth={a*.095} opacity=".5" strokeLinecap="round"/>}
      {straps.map(([x,w],key)=><rect key={key} x={x} y={-a-1} width={w} height={2*a+2} fill={ink?'white':dark} stroke={tone} rx={1.5}/>)}
      {brad||isPump?<rect x={center-span/2} y={-a-q.lift+q.height} width={span} height={Math.max(2,q.lift-q.height)} rx={2} fill={ink?'white':dark} stroke={tone}/>:
      <path d={`M0 ${a*.16} V${-a} H${Math.max(l*.63,q.base+(q.count-1)*q.pitch)}`+(straps.length?'':` M${l*.08} ${-a} C${l*.27} ${-a} ${l*.31} ${a*.85} ${l*.56} ${a*.92} l${l*.065} ${-a*.1}`)} stroke={dark} strokeWidth={edit?3:4} fill="none" strokeLinejoin="round" strokeLinecap="round"/>}
      {edit&&q.extract>1&&<path d={`M${q.length} 0h${q.extract}l-6 -4m6 4l-6 4`} stroke={tone} strokeWidth={1.9} fill="none"/>}
   </g>}
 </g>
}

export function MountFrame({scene,selected,pick,move,close}:{scene:Scene,selected:number,pick:(i:number)=>void,move:(i:number,offset:number)=>void,close:boolean}){
 const {s,doc}=scene,{p,m,tubes,mounts}=s,g=doc.design.g
 const list=['st','dt','tt','ht','brace',...(doc.design.extraTubes??[]).map(t=>t.id)].filter(id=>tubes[id]&&(id!=='dt'||g.downPresent)&&(id!=='tt'||g.topPresent))
 const vertices=list.flatMap(id=>[tubes[id].a,tubes[id].b])
 const points=mounts.flatMap((r,i)=>r.envelope&&(r.spec.enabled||i===selected)?[r.envelope.start,add(r.envelope.end,mul(r.envelope.axis,r.spec.extract))]:[])
 const view=mounts[selected]
 const focus=view?[...(view.proposed??view.marks).map(b=>b.skin),...view.envelope?[view.envelope.start,add(view.envelope.end,mul(view.envelope.axis,view.spec.extract))]:[]]:[]
 const ext=close&&focus.length?focus:[...vertices,...points]
 const minX=Math.min(...ext.map(v=>v.x))-70,maxX=Math.max(...ext.map(v=>v.x))+70
 const minY=Math.min(...ext.map(v=>v.y))-70,maxY=Math.max(...ext.map(v=>v.y))+70
 const w=maxX-minX,h=maxY-minY,midY=(minY+maxY)/2
 const span=Math.max(w,h*1.7,close?485:200),midX=(minX+maxX)/2
 const top=g.forkType==='suspension'?off(p.front,-cos(g.headAngle)*(g.travel-g.sag),sin(g.headAngle)*(g.travel-g.sag)):p.front
 const tags=mounts.map((r,i)=>{
   const first=(r.proposed??r.marks)[0]
   if(!first||(!r.spec.enabled&&i!==selected))return null
   const at=r.envelope?mid(r.envelope.start,r.envelope.end,.34):add(first.skin,mul(first.normal,32))
   return {at,i,k:mountRisk(r,s,g.minGap)?'#C04A12':i===selected?'#1266F3':'#487197'}
 })
 const post=add(p.stTop,mul(unit(sub(p.post,p.stTop)),-Math.max(0,m.postInsertion+g.postAllowance)))
 // Use the original SVG mapping throughout the drag, even if the preview
 // zooms to include the moving bottle. Project onto the formed centerline.
 const drag=React.useRef<{k:number,down:DOMPoint,inverse:DOMMatrix,base:V,delta:number,max:number,fromB:boolean,tube:Scene['s']['tubes'][string]}|undefined>(undefined)
 const start=(ev:React.PointerEvent<SVGGElement>,k:number)=>{
   if(ev.button!==0)return
   const svg=ev.currentTarget.ownerSVGElement,inverse=svg?.getScreenCTM()?.inverse()
   const row=mounts[k],q=row.spec,tube=tubes[q.tube]
   if(!tube||!(row.proposed??row.marks).length||!svg||!inverse)return pick(k)
   const base=(row.proposed??row.marks)[0],raw=q.fromB?tube.length-q.offset:q.offset
   drag.current={k,inverse,down:new DOMPoint(ev.clientX,ev.clientY).matrixTransform(inverse),base:sub(base.skin,mul(base.normal,tube.stations.reduce((best,r)=>Math.abs(r.d-base.a)<Math.abs(best.d-base.a)?r:best).h/2)),delta:raw-base.a,max:Math.max(0,tube.length-q.pitch*(q.count-1)),fromB:q.fromB,tube}
   svg.setPointerCapture(ev.pointerId)
   if(k!==selected)pick(k)
 }
 const slide=(ev:React.PointerEvent<SVGSVGElement>)=>{
   const d=drag.current
   if(!d)return
   const cursor=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(d.inverse)
   const x=d.base.x+cursor.x-d.down.x,y=d.base.y-cursor.y+d.down.y
   const list=d.tube.stations
   let error=Infinity,at=0
   for(let i=1;i<list.length;i++){
     const a=list[i-1],b=list[i],u=b.p.x-a.p.x,v=b.p.y-a.p.y
     const f=clamp(((x-a.p.x)*u+(y-a.p.y)*v)/Math.max(.0001,u*u+v*v),0,1)
     const gap=(a.p.x+u*f-x)**2+(a.p.y+v*f-y)**2
     if(gap<error){at=a.d+f*(b.d-a.d);error=gap}
   }
   const position=at+d.delta
   move(d.k,clamp(Math.round(d.fromB?d.tube.length-position:position),0,Math.floor(d.max)))
 }
 return <svg aria-label="Mount placement" style={{touchAction:'none'}} onPointerMove={slide} onLostPointerCapture={()=>{drag.current=undefined}} onPointerUp={()=>{drag.current=undefined}} onPointerCancel={()=>{drag.current=undefined}} viewBox={`${midX-span/2} ${-midY-span/3.4} ${span} ${span/1.7}`}>
  <g transform="scale(1 -1)">
   {[p.rear,p.front,top].map((v,i)=><circle key={i} cx={v.x} cy={v.y} r={i?g.frontDia/2:g.rearDia/2} fill={i===2?'none':'#edf1f6'} stroke="#B9C5D5" strokeWidth="2.2" strokeDasharray={i===2?'9 6':''}/>)}
   {list.map(id=><path key={id} d={linePath(tubes[id].outlines,true)} fill="#E2EAF3" stroke="#7892AC" strokeWidth={2}/>)}
   {g.bbPresent&&<circle r={doc.design.tubes.bb.h/2} stroke="#65829C" strokeWidth="2" fill="white"/>}
   <line x1={p.stTop.x} y1={p.stTop.y} x2={post.x} y2={post.y} stroke={m.postMargin<0?'#D8632A':'#557793'} strokeWidth={Math.max(3,g.postDia-4)} opacity=".65"/>
   <g opacity=".48" pointerEvents="none"><BagArtwork scene={scene} ink={false}/></g>
   {mounts.map((r,i)=>(r.spec.enabled||i===selected)&&<g key={i} onPointerDown={ev=>start(ev,i)} style={{cursor:'grab'}}><MountDrawing plan={r} index={i} edit active={i===selected} conflict={mountRisk(r,s,g.minGap)}/></g>)}
  </g>
  {tags.map(t=>t&&<g key={t.i} transform={`translate(${t.at.x} ${-t.at.y})`} style={{cursor:'grab'}} onPointerDown={ev=>start(ev,t.i)}>
    <circle r={span*.018} fill={t.k} stroke="#fff" strokeWidth="3"/><text textAnchor="middle" y={span*.006} fontWeight="700" fontSize={span*.019} fill="white">{t.i+1}</text>
  </g>)}
 </svg>
}
