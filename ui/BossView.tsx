import React from 'react'
import {Boss,Mount,MountPlan,Scene,V} from './types'
import {add,sub,mul,pt,angle,mid,clamp,linePath,off,cos,sin,unit,along} from './math'
import {BagArtwork} from './BagArtwork'
import {mountRisk,loadProfile,apparatus,bladeMount,face} from './mountModel'

// Orthographic side projection of a round boss and its optional spacer.
// A hole facing straight out of the blade has a circular end face even
// when its projected depth is zero.
function BladeBoss({b,q,ink,dark,edit,active}:{b:Boss,q:Mount,ink:boolean,dark:string,edit:boolean,active:boolean}){
 const r=q.diameter/2,n=b.normal,projection=Math.hypot(n.x,n.y)
 const height=q.height*projection,shim=(b.shim??0)*projection
 const end=height+shim,rx=r*Math.abs(n.z),edge=ink?'#38475a':dark
 return <g data-blade-boss={b.number} transform={'translate('+b.skin.x+' '+b.skin.y+') rotate('+angle(n)+')'} stroke={edge} strokeWidth={1}>
   {height>0&&<rect x={0} y={-r} width={height} height={r*2} fill={ink?'white':'#8397ae'}/>}
   {shim>0&&<rect x={height} y={-r} width={shim} height={r*2} fill={ink?'white':'#e7af58'}/>}
   <ellipse cx={end} rx={rx} ry={r} fill={ink?'white':edit?dark:'#b7c5d2'}/>
   <ellipse cx={end} rx={rx*.48} ry={r*.48} stroke={ink?edge:'none'} fill={ink||edit?'white':'#34495f'}/>
   {edit&&<><circle r={Math.max(18,r+3)} fill="transparent" stroke="none"/>
      <circle r={r+2} fill="none" strokeWidth={active?1.7:1} opacity={active?1:.6}/></>}
 </g>
}

// View down from the crown. The two handed blades share the same angle
// convention: zero faces away from the wheel, positive points forward.
function Azimuth({q,x,y,scale}:{q:Mount,x:number,y:number,scale:number}){
 const d=q.tube==='fb'?1:-1,theta=q.azimuth??0
 const dx=cos(theta)*d,dy=-sin(theta)
 return <g data-blade-angle={q.tube} transform={'translate('+x+' '+y+') scale('+scale+')'} pointerEvents="none">
   <rect x={-62} y={-82} width={124} height={164} rx={11} fill="#fffffff0" stroke="#cfdae7"/>
   <g textAnchor="middle" fontSize={11.5} fill="#4c617a">
      <text y={-63}>Top view</text>
      <text y={-45} fontWeight={600}>↑ Forward</text>
      <text y={54}>Rearward</text>
      <text y={70} fontWeight={660} fill="#165cb7">{face(q)}</text>
   </g>
   <circle cy={4} r={27} fill="#deebf6" stroke="#7992ad" strokeWidth={2}/>
   <path d={'M0 -30V38 M0 4h'+(d*46)} stroke="#71869f" strokeDasharray="3 3" fill="none"/>
   <path d={'M0 4L'+dx*39+' '+(4+dy*39)} stroke="#1566cc" strokeWidth={3} fill="none"/>
   <circle cy={4} r={3.2} fill="#163d68"/>
   <circle cx={dx*34} cy={4+dy*34} r={5} fill="#1566cc" stroke="#fff" strokeWidth={1.5}/>
 </g>
}

type Pull=Pick<ReturnType<typeof import('./Removal').useRemoval>,'point'|'travel'|'selected'|'touch'|'tight'>
export function MountDrawing({plan:p,index=0,edit=false,active=true,conflict=false,fittings=true,cargo=true,ink=false,pull}:{fittings?:boolean,pull?:Pull,plan:MountPlan,ink?:boolean,index?:number,edit?:boolean,active?:boolean,conflict?:boolean,cargo?:boolean}){
 const q=p.spec,e=p.envelope
 const motion=!!pull?.selected,slide=motion?pull.travel:q.extract,shift=motion?pull.point:0
 const tone=motion?pull.touch?'#c1441b':pull.tight?'#b1790c':'#107568':edit?conflict?'#CF581F':active?'#1266F3':'#607991':'#536D80'
 const dark=edit?tone:'#33465c'
 const {body,cap,straps,bodyColor}=loadProfile(q)
 const form=(stations:number[][])=>linePath([...stations.map(([x,r])=>pt(x*q.length,r*q.width*.5)),...stations.slice().reverse().map(([x,r])=>pt(x*q.length,-r*q.width*.5))],true)
 const a=q.width*.5,l=q.length
 const {isPump,brad,center,span,railStart,railEnd}=apparatus(q)
 const marks=edit?(p.proposed??p.marks):p.marks
 return <g opacity={q.enabled?1:.38} data-row={fittings&&marks.length?index+1:undefined}>
   {fittings&&marks.map((b,j)=>{
      if(bladeMount(q.tube))return <BladeBoss key={j} b={b} q={q} ink={ink} dark={dark} edit={edit} active={active}/>
      const depth=q.height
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
   {e&&cargo&&<g data-bottle={index+1}>
      {marks.map((b,j)=>{
        const start=add(b.skin,mul(b.normal,q.height)),stop=add(b.skin,mul(b.normal,q.lift+2))
        return <line key={j} x1={start.x} y1={start.y} x2={stop.x} y2={stop.y} stroke={dark} strokeWidth={q.diameter*.74} strokeDasharray={q.mockup?'2 2':undefined} opacity={q.mockup?.55:1}/>
      })}
      <g transform={`translate(${e.start.x} ${e.start.y}) rotate(${angle(e.axis)}) scale(1 ${e.axis.x*e.normal.y-e.axis.y*e.normal.x>0?1:-1})`}>
      {edit&&<rect x="0" y={-e.width/2} width={q.length+slide} height={e.width} rx="1" fill={tone} fillOpacity={.04} stroke={tone} strokeWidth={1.5} strokeDasharray="6 3"/>}
      {!!q.rail&&<rect x={railStart} width={railEnd-railStart} y={-a-q.lift-6+q.height} height={6} rx={2} fill={ink?'white':dark} stroke={tone}/>}
      {motion&&<path d={form(body)} fill="none" stroke="#6b7d92" strokeDasharray="3 4" opacity=".65"/>}
      <g transform={'translate('+shift+' 0)'} data-pull={motion?shift:undefined}>
      <path d={form(body)} fill={motion&&pull.touch?'#ffe2d9':ink||edit?'#fff':bodyColor} stroke={tone} strokeWidth={1.45} strokeLinejoin="round"/>
      {!ink&&<path d={form(body)} fill={tone} opacity=".08"/>}
      <path d={form(cap)} fill={ink?'white':dark} stroke={tone} strokeWidth="1" strokeLinejoin="round"/>
      {!straps.length&&<path d={`M${l*.1} ${a*.67}h${l*.41}`} stroke="#fff" strokeWidth={a*.095} opacity=".5" strokeLinecap="round"/>}
      </g>
      {straps.map(([x,w],key)=><rect key={key} x={x} y={-a-1} width={w} height={2*a+2} fill={ink?'white':dark} stroke={tone} rx={1.5}/>)}
      {brad||isPump?<rect x={center-span/2} y={-a-q.lift+q.height} width={span} height={Math.max(2,q.lift-q.height)} rx={2} fill={ink?'white':dark} stroke={tone}/>:
      <path d={`M0 ${a*.16} V${-a} H${Math.max(l*.63,q.base+(q.count-1)*q.pitch)}`+(straps.length?'':` M${l*.08} ${-a} C${l*.27} ${-a} ${l*.31} ${a*.85} ${l*.56} ${a*.92} l${l*.065} ${-a*.1}`)} stroke={dark} strokeWidth={edit?3:4} fill="none" strokeLinejoin="round" strokeLinecap="round"/>}
      {edit&&slide>1&&!motion&&<path d={`M${q.length} 0h${q.extract}l-6 -4m6 4l-6 4`} stroke={tone} strokeWidth={1.9} fill="none"/>}
      </g>
   </g>}
 </g>
}

export function MountFrame({scene,selected,pick,move,close,pull}:{pull?:Pull,scene:Scene,selected:number,pick:(i:number)=>void,move:(i:number,offset:number)=>void,close:boolean}){
 const {s,doc}=scene,{p,m,tubes,mounts}=s,g=doc.design.g
 const view=mounts[selected],id=view?.spec.tube
 const spanOf=(r:MountPlan)=>r===view&&pull?.selected?pull.travel:r.spec.extract
 const blade=!!id&&bladeMount(id)&&!!tubes[id]
 const hand=blade&&id==='fbL'?-1:1
 const list=(blade?[id,id==='fb'?'fc':'fcL','fs']:['st','dt','tt','ht','brace',...(doc.design.extraTubes??[]).map(t=>t.id)]).filter(id=>tubes[id]&&(id!=='dt'||g.downPresent)&&(id!=='tt'||g.topPresent))
 const vertices=list.flatMap(id=>[tubes[id].a,tubes[id].b])
 const points=mounts.flatMap((r,i)=>r.envelope&&(r.spec.enabled||i===selected)?[r.envelope.start,add(r.envelope.end,mul(r.envelope.axis,spanOf(r)))]:[])
 const focus=view?[...(view.proposed??view.marks).map(b=>b.skin),...view.envelope?[view.envelope.start,add(view.envelope.end,mul(view.envelope.axis,spanOf(view)))]:[]]:[]
 const ext=close&&focus.length?focus:blade?[p.front,p.crown,...tubes[id].outlines]:[...vertices,...points]
 const minX=Math.min(...ext.map(v=>v.x))-70,maxX=Math.max(...ext.map(v=>v.x))+70
 const minY=Math.min(...ext.map(v=>v.y))-70,maxY=Math.max(...ext.map(v=>v.y))+70
 const w=maxX-minX,h=maxY-minY,midY=(minY+maxY)/2
 const span=Math.max(w,h*1.7,close?485:200),midX=(minX+maxX)/2
 const project=(v:V)=>pt(midX+hand*(v.x-midX),-v.y)
 const visible=(r:MountPlan,i:number)=>(r.spec.enabled||i===selected)&&(blade?r.spec.tube===id:!bladeMount(r.spec.tube))
 const compression=g.travel-(doc.design.linkage?0:g.sag)
 const top=g.forkType==='suspension'?off(p.front,-cos(g.headAngle)*compression,sin(g.headAngle)*compression):p.front
 const tags=mounts.map((r,i)=>{
   const first=(r.proposed??r.marks)[0]
   if(!first||!visible(r,i))return null
   const at=project(blade?off(first.skin,span*.044,span*.019):r.envelope?add(mid(r.envelope.start,r.envelope.end,.34),mul(r.envelope.axis,i===selected&&pull?.selected?pull.point:0)):add(first.skin,mul(first.normal,32)))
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
   drag.current={k,inverse,down:new DOMPoint(ev.clientX,ev.clientY).matrixTransform(inverse),base:along(tube,base.a),delta:raw-base.a,max:Math.max(0,tube.length-q.pitch*(q.count-1)),fromB:q.fromB,tube}
   svg.setPointerCapture(ev.pointerId)
   if(k!==selected)pick(k)
 }
 const slide=(ev:React.PointerEvent<SVGSVGElement>)=>{
   const d=drag.current
   if(!d)return
   const cursor=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(d.inverse)
   const x=d.base.x+hand*(cursor.x-d.down.x),y=d.base.y-cursor.y+d.down.y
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
  <g transform={'translate('+(hand===-1?2*midX:0)+' 0) scale('+hand+' -1)'}>
   {blade?<><circle cx={p.front.x} cy={p.front.y} r={g.frontDia/2} fill="#edf1f6" stroke="#B9C5D5" strokeWidth={2.2}/>
     <circle cx={p.front.x} cy={p.front.y} r={g.frontAxle/2} fill="white" stroke="#7892ac" strokeWidth={1.8}/></>:
     [p.rear,p.front,top].map((v,i)=><circle key={i} cx={v.x} cy={v.y} r={i?g.frontDia/2:g.rearDia/2} fill={i===2?'none':'#edf1f6'} stroke="#B9C5D5" strokeWidth="2.2" strokeDasharray={i===2?'9 6':''}/>)}
   {list.map(id=><path key={id} d={linePath(tubes[id].outlines,true)} fill="#E2EAF3" stroke="#7892AC" strokeWidth={2}/>)}
   {!blade&&<>
     {g.bbPresent&&<circle r={doc.design.tubes.bb.h/2} stroke="#65829C" strokeWidth="2" fill="white"/>}
     <line x1={p.stTop.x} y1={p.stTop.y} x2={post.x} y2={post.y} stroke={m.postMargin<0?'#D8632A':'#557793'} strokeWidth={Math.max(3,g.postDia-4)} opacity=".65"/>
     <g opacity=".48" pointerEvents="none"><BagArtwork scene={scene} ink={false}/></g>
   </>}
   {mounts.map((r,i)=>visible(r,i)&&<g key={i} onPointerDown={ev=>start(ev,i)} style={{cursor:'grab'}}><MountDrawing plan={r} index={i} pull={i===selected?pull:undefined} edit active={i===selected} conflict={mountRisk(r,s,g.minGap)}/></g>)}
  </g>
  {blade&&<>
    {!close&&[tubes[id].a,tubes[id].b].map((v,j)=>{
      const at=project(v)
      return <text key={j} x={at.x+span*.029*hand} y={at.y+span*.009} fontSize={span*.024} fontWeight={620}
        textAnchor={hand===1?'start':'end'} fill="#425b77">{j?'B · Crown':'A · Tip'}</text>
    })}
    <Azimuth q={view.spec} x={midX-span*.39} y={-midY+span*.009} scale={span/440}/>
  </>}
  {tags.map(t=>t&&<g key={t.i} transform={`translate(${t.at.x} ${t.at.y})`} style={{cursor:'grab'}} onPointerDown={ev=>start(ev,t.i)}>
    <circle r={span*.034} fill="transparent"/>
    <circle r={span*.018} fill={t.k} stroke="#fff" strokeWidth="3"/><text textAnchor="middle" y={span*.006} fontWeight="700" fontSize={span*.019} fill="white">{t.i+1}</text>
  </g>)}
 </svg>
}
