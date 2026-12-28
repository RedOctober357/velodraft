import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Maximize2,Minus,Plus,Ruler} from 'lucide-react'
import {useV} from '../studio'
import {IconButton} from '../Controls'
import type {Scene,V,Unit} from '../types'
import {firstPrefs} from '../types'
import type {Bag,BagPoint} from '../bagModel'
import {drawnBag} from '../bagModel'
import {add,along,clamp,dist,dot,fmtU,linePath,mid,mul,off,perp,pt,sub,unit,vec,xy} from '../math'
import {useBox} from '../Stays'
import {Bike} from '../Bike'
import {BagArtwork,BagFace} from '../BagArtwork'
import {Front,frontLevels} from './Front'
import {after,coord,controls,curveAt,editPoint,limits,maxPoints,movePanel,outlinePath,panelAxes,skinEdges,snapTo,toV,
        type Face,type Tool,type Update} from './panelMath'
import type {PointEditor} from './points'
import {AttachmentHandles,type AttachmentEdit} from './AttachmentHandles'
import {SideProfileHandles,type SideProfileEdit} from './SideProfile'

type Props={sideEdit?:SideProfileEdit,straps?:AttachmentEdit,scene:Scene,index:number,q?:Bag,pose:Face,focus:boolean,ed?:PointEditor,
   tool:Tool,snap:boolean,units:Unit,shape:boolean,ready:boolean,issue:boolean,
   update:Update,pick:(i:number)=>void,setTool:(tool:Tool)=>void}
type Cursor={local:V,at:V,source?:V,guides?:V[],name?:string}
type Drag={type:'point'|'handle'|'body'|'pan'|'preset',id:number,start:V,origin:V,selected:number,tag:string,
   a:BagPoint[],handle:number,mirror:boolean,offset:number,zippers?:Bag['zippers']}
const layers={...firstPrefs.layers,bags:false}
const idle=()=>({zoom:1,pan:pt(0,0)})
const mouse=(event:React.PointerEvent)=>pt(event.clientX,event.clientY)
function baseline(scene:Scene,index:number,q:Bag|undefined,face:Face,focus:boolean){
 const {p}=scene.s,{g}=scene.doc.design,plan=scene.s.bags[index]
 const axes=panelAxes(scene,face)
 const pts:V[]=[]
 const editing=q&&drawnBag(q)&&q.points?.length
 if(focus&&editing&&(face!=='side'||q?.kind==='custom')){
    pts.push(...q!.points!.map(v=>axes.world(toV(v))))
 }else if(focus&&plan?.outline.length&&plan.spec.kind===q?.kind&&face==='side'){
    pts.push(...plan.outline,...plan.anchors)
    const datum=plan.poses?.[0]?.origin
    if(q?.kind==='handlebar'&&datum)pts.push(off(datum,-q.width/2,0),off(datum,q.width/2,0),p.bar)
 }
 if(!pts.length){
    if(face==='front'){
       const half=g.barWidth/2+20
       const {tire,crown}=frontLevels(scene)
       const low=Math.min(-220,-g.barDrop-70,crown-48,tire-(focus?18:70))
       pts.push(pt(-half,Math.max(85,p.barEnd.y-p.bar.y+45)),pt(half,low))
       if(q?.kind==='handlebar')pts.push(...(q.points??[]).map(toV))
       if(q?.kind==='bar')pts.push(pt(-q.width/2,-q.offset-q.depth/2),pt(q.width/2,-q.offset+q.depth/2))
    }else if(face==='fork'){
       pts.push(...[pt(-201,-45),pt(210,465),pt(210,-45),pt(-201,465)].map(axes.world))
       pts.push(...(q?.points??[]).map(v=>axes.world(toV(v))))
    }else if(focus&&q?.kind==='custom'){
       pts.push(p.stTop,p.htTop,p.htBottom,pt(0,0))
    }else{
       for(const [v,r] of [[p.front,g.frontDia/2],[p.rear,g.rearDia/2]] as const)pts.push(off(v,-r,-r),off(v,r,r))
       pts.push(p.saddle,p.bar,p.barEnd,...scene.s.bags.flatMap(k=>k.outline))
    }
 }
 const b=limits(pts),margin=focus?90:55
 return {w:Math.max(120,b.w)+margin,h:Math.max(110,b.h)+margin,c:b.c}
}
function presetAxis(scene:Scene,q:Bag){
 if(q.kind==='bar')return pt(0,-1)
 if(q.kind==='saddle')return vec(scene.doc.design.g.saddleTilt+180)
 const tt=scene.s.tubes.tt
 if(!tt)return pt(-1,0)
 const d=clamp(tt.length-q.offset,0,tt.length)
 return unit(xy(sub(along(tt,Math.max(0,d-2)),along(tt,Math.min(tt.length,d+2)))))
}
// Preserve the user's zoom and pan during every drag and while editing
// coordinates. A new fit is requested separately, never per solver frame.
export function BagCanvas(props:Props){
 const digits=useV().prefs.digits
 const {scene,index,q,pose,ed,focus,tool,snap,units:u,shape,ready,issue,update,pick,setTool,straps,sideEdit}=props
 const {el,w,h}=useBox()
 const canvas=useRef<SVGSVGElement>(null)
 const [{zoom,pan},camera]=useState(idle)
 const [refit,fit]=useState(0),[lengths,measure]=useState(true)
 const [cursor,hover]=useState<Cursor>()
 const [moving,setMoving]=useState<Drag['type']>()
 const drag=useRef<Drag|null>(null)
 const serial=useRef(0)
 const view=useMemo(()=>baseline(scene,index,q,pose,focus),[pose,index,q?.kind,focus,refit])
 const factor=Math.min(Math.max(40,w-46)/view.w,Math.max(40,h-45)/view.h)*zoom
 // View each fork panel from its outside. Local X still points forward
 // on both blades, so the left face reads in the other direction.
 const facing=pose==='fork'&&q?.side==='left'?-1:1
 const x=w/2+pan.x-view.c.x*factor*facing,y=h/2+pan.y+view.c.y*factor
 const screen=(v:V)=>pt(x+v.x*factor*facing,y-v.y*factor)
 const axes=panelAxes(scene,pose)
 const project=(v:V)=>screen(axes.world(v))
 const point=(e:React.PointerEvent)=>{
   const r=canvas.current!.getBoundingClientRect()
   return axes.local(pt((e.clientX-r.left-x)/factor*facing,(y-e.clientY+r.top)/factor))
 }
 const magnify=(scale:number,anchor=pt(0,0))=>camera(prev=>{
   const next=clamp(prev.zoom*scale,.2,35)
   return {zoom:next,pan:add(anchor,mul(sub(prev.pan,anchor),next/prev.zoom))}
 })
 useEffect(()=>{
   const svg=canvas.current!
   const scroll=(e:WheelEvent)=>{
     e.preventDefault()
     if(drag.current)return
     const r=svg.getBoundingClientRect()
     magnify(Math.exp(-clamp(e.deltaY,-240,240)*.0017),pt(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2))
   }
   svg.addEventListener('wheel',scroll,{passive:false})
   return ()=>svg.removeEventListener('wheel',scroll)
 },[])
 const plan=scene.s.bags[index]
 const editable=!!(q?.enabled&&ed&&shape&&(
   q.kind==='custom'&&pose==='side'||q.kind==='handlebar'&&pose==='front'||q.kind==='fork'&&pose==='fork'))
 const a=ed?.a??[],i=ed?.i??0,n=a.length,open=!!ed?.open
 const sketching=editable&&tool==='draw'&&open
 const skip=editable&&(!ready||open)||q?.kind==='fork'&&pose==='fork'
 const side=useMemo(()=>!skip?scene:{...scene,s:{...scene.s,bags:scene.s.bags.map((p,j)=>j===index?{...p,outline:[]}:p)}},[scene,index,skip])
 const edges=useMemo(()=>skinEdges(scene),[scene.s.tubes])
 const snapPoint=(v:V,free:boolean,index?:number):Cursor=>{
    if(snap&&!free&&q?.kind==='custom'){
       const hit=snapTo(v,edges,q.gap,11/factor)
       if(hit)return {local:hit.at,at:project(hit.at),source:project(hit.source),name:hit.name}
    }
    if(!free&&q?.kind==='handlebar'&&snap){
       const stem=Math.abs(v.x)*factor<7
       const nearby=index===undefined?[a[n-1],a[0]]:[a[index-1]??(!open?a[n-1]:undefined),a[index+1]??(!open?a[0]:undefined)]
       const refs=nearby.filter(p=>p&&dist(v,toV(p))*factor>9).map(toV)
       const close=(key:'x'|'y')=>refs.filter(p=>Math.abs(p[key]-v[key])*factor<=6)
          .sort((a,b)=>Math.abs(a[key]-v[key])-Math.abs(b[key]-v[key]))[0]
       const vertical=stem?undefined:close('x'),horizontal=close('y')
       if(stem||vertical||horizontal){
         const local=pt(stem?0:vertical?.x??v.x,horizontal?.y??v.y)
         const guides=[vertical,horizontal].filter(v=>v!==undefined).map(project)
         const name=[stem?'Stem axis':vertical?'Vertical':'',horizontal?'Horizontal':''].filter(Boolean).join(' + ')
         return {local,at:project(local),guides,name}
       }
    }
    return {local:v,at:project(v)}
 }
 const start=(e:React.PointerEvent<SVGSVGElement>)=>{
   if(!e.isPrimary||e.button>1||drag.current)return
   const target=e.target as Element
   const find=(name:string)=>target.closest('['+name+']')?.getAttribute(name)??''
   const node=find('data-bag-point'),handle=find('data-bag-handle'),edge=find('data-bag-edge'),bag=find('data-bag')
   const pos=point(e),panning=e.button===1||e.shiftKey
   const begin=(type:Drag['type'],selected=i,origin=pos)=>{
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={type,id:e.pointerId,start:type==='pan'?mouse(e):pos,origin,selected,tag:'drag:'+Date.now()+'-'+(++serial.current),
          a,handle:+handle,mirror:!!ed?.mirror,offset:q?.offset??0,zippers:q?.zippers}
      setMoving(type)
   }
   e.currentTarget.focus({preventScroll:true})
   if(panning){begin('pan',0,pan);return}
   if(editable&&ed){
      if(node!==''){
         if(sketching&&+node===0&&n>=3){ed.close();setTool('edit');hover(undefined);return}
         ed.pick(+node)
         begin('point',+node,toV(a[+node]))
         return
      }
      if(handle!==''&&a[i]?.curve){begin('handle',i,controls(a,i)[+handle]);return}
      if(sketching){
         if(n>=maxPoints)return
         const hit=snapPoint(pos,e.altKey)
         if(n&&dist(toV(a[n-1]),hit.local)*factor<2)return
         ed.append(coord(hit.local));hover(undefined);return
      }
      if(edge!==''&&tool!=='move'){ed.pick(+edge);return}
      if(find('data-bag-body')!==''||bag&&+bag===index+1){begin('body');return}
   }
   if(bag){
      const j=+bag-1
      if(j!==index){pick(j);return}
      if(!straps&&q&&!drawnBag(q)&&q.kind!=='full'){begin('preset');return}
   }
   if(editable&&tool==='move'&&n){begin('body');return}
   begin('pan',0,pan)
 }
 const move=(e:React.PointerEvent<SVGSVGElement>)=>{
    const d=drag.current,pos=point(e)
    if(!d){
       if(editable)hover(snapPoint(pos,!sketching||e.altKey))
       return
    }
    if(e.pointerId!==d.id)return
    if(d.type==='pan'){
       camera(state=>({...state,pan:add(d.origin,sub(mouse(e),d.start))}))
       return
    }
    if(!q)return
    const delta=sub(pos,d.start),j=d.selected
    if(d.type==='preset'){
       const dir=presetAxis(scene,q)
       const max=q.kind==='bar'?500:q.kind==='saddle'?2000:Math.max(0,(scene.s.tubes.tt?.length??2000)-q.length)
       const offset=clamp(d.offset+Math.round(dot(dir,delta)),q.kind==='bar'?-500:0,Math.min(2000,max))
       update({offset},undefined,d.tag)
       return
    }
    if(d.type==='body'){
       update(movePanel({points:d.a,zippers:d.zippers},d.mirror?pt(0,delta.y):delta),undefined,d.tag)
       hover(snapPoint(pos,true));return
    }
    const hit=snapPoint(add(d.origin,delta),d.type==='handle'||e.altKey,j)
    if(d.type==='point'){
       const points=editPoint(d.a,j,coord(hit.local),d.mirror)
       if(d.mirror&&points[j].x!==coord(hit.local).x){
          const local=toV(points[j])
          hover({local,at:project(local),name:d.a[j].x===0?'On stem axis':'Linked corners stay apart'})
       }else hover(hit)
       update({points},undefined,d.tag)
    }else hover(hit)
    if(d.type==='handle'){
       const k=d.handle,c=d.a[j].curve!.slice() as NonNullable<BagPoint['curve']>
       const v=coord(sub(hit.local,toV(d.a[k?after(d.a,j):j])))
       c[k*2]=v.x;c[k*2+1]=v.y
       update({points:editPoint(d.a,j,{curve:c},d.mirror)},undefined,d.tag)
    }
 }
 const release=(e:React.PointerEvent<SVGSVGElement>)=>{
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    if(e.type==='pointercancel'&&d.type!=='pan')update(d.type==='preset'?{offset:d.offset,zippers:d.zippers}:{points:d.a,zippers:d.zippers},undefined,d.tag)
    drag.current=null;setMoving(undefined);hover(undefined)
 }
 const keys=(e:React.KeyboardEvent)=>{
    if(e.ctrlKey||e.metaKey)return
    if(e.key==='+'||e.key==='=')magnify(1.25)
    else if(e.key==='-')magnify(.8)
    else if(e.key==='0'){camera(idle());fit(n=>n+1)}
    else if(!ed||!editable)return
    else if(e.key==='Enter'&&open&&n>=3){ed.close();setTool('edit')}
    else if(e.key==='Backspace'||e.key==='Delete')ed.remove()
    else if(n&&/^Arrow/.test(e.key)){
       const d=(e.shiftKey?10:e.altKey?.1:1)
       const dx=(e.key==='ArrowRight'?d:e.key==='ArrowLeft'?-d:0)*facing
       const dy=e.key==='ArrowUp'?d:e.key==='ArrowDown'?-d:0
       if(tool==='move'&&q)update(movePanel(q,pt(ed.mirror?0:dx,dy)),undefined,'nudge-body')
       else ed.set(coord(add(toV(a[i]),pt(dx,dy))),i,'nudge-point:'+i)
    }else return
    e.preventDefault();e.stopPropagation()
 }

 const valid=ready&&plan?.spec.kind===q?.kind&&plan?.profile?.length
 const contour=(valid&&!open)?linePath(plan.profile!,true):outlinePath(a,open)
 const visual=a.map(p=>project(toV(p)))
 const center=project(limits(a).c)
 const path=(j:number)=>{
   const k=after(a,j),start=visual[j],end=visual[k]
   if(!a[j].curve)return linePath([start,end])
   const [b,c]=controls(a,j).map(project)
   return 'M'+start.x+' '+start.y+'C'+b.x+' '+b.y+' '+c.x+' '+c.y+' '+end.x+' '+end.y
 }
 function segment(j:number){
    const k=after(a,j)
    if(n<2||open&&k===0)return null
    const measure=ready?plan?.path?.find(row=>row.kind!=='arc'&&row.i===j):undefined
    const straight=measure?.kind==='line'&&!open
    const d=straight?linePath([project(measure.a),project(measure.b)]):path(j)
    const length=measure?measure.length:!a[j].curve?dist(toV(a[j]),toV(a[k])):0
    const middle=project(straight?mid(measure.a,measure.b):curveAt(a,j))
    const normal=unit(perp(sub(visual[k],visual[j])))
    const label=fmtU(length,u,digits)+' '+u,span=label.length*6.5+10
    const offset=8+Math.abs(normal.x)*span/2+Math.abs(normal.y)*9
    const pos=add(middle,mul(normal,dot(normal,sub(middle,center))>=0?offset:-offset))
    const crowded=visual.some(p=>Math.abs(p.x-pos.x)<span/2+10&&Math.abs(p.y-pos.y)<19)
    const show=lengths&&!!length&&!crowded&&(j===i||n<=12&&dist(visual[j],visual[k])>span+14)
    return <g key={j}>
       {tool==='edit'&&<>
         <path d={d} data-bag-edge={j} fill="none" stroke="transparent" strokeWidth={10} style={{cursor:'pointer'}}
           onDoubleClick={e=>{e.stopPropagation();ed?.insert(j)}}/>
         {j===i&&<path d={d} fill="none" stroke="#e86526" strokeWidth={2.5} pointerEvents="none"/>}
       </>}
       {show&&<g transform={'translate('+pos.x+' '+pos.y+')'} pointerEvents="none" className="bagEdgeMeasure">
         <rect x={-span/2} y={-9} width={span} height={18} rx={5} fill="#ffffffef" stroke={j===i?'#fac4a6':'#d2dfec'}/>
         <text textAnchor="middle" y={3.6} fill={j===i?'#a23a0a':'#41566f'}>{label}</text>
       </g>}
    </g>
 }
 const flatFork=q?.kind==='fork'&&pose==='fork'&&plan?.spec.kind==='fork'&&plan.outline.length>0
 const overlay=(editable&&ed||flatFork)&&<>
    <g data-bag-coordinates="" transform={axes.transform}>
        {flatFork&&!open&&(!editable||valid)&&<BagFace scene={scene} plan={plan} ink={false}/>}
        {editable&&n>0&&<path d={contour} data-bag-body="active" fill={open?'none':!valid?(issue?'#c5332314':'#4b87ab2b'):'transparent'}
           stroke={issue?'#c23628':open?'#2464ae':'#e8722e'} strokeWidth={1.7} vectorEffect="non-scaling-stroke"
           strokeDasharray={open||issue?'5 3':undefined} style={{cursor:sketching?'crosshair':'grab'}}/>}
    </g>
 </>
 const hud=editable&&ed&&<>
   {pose==='front'&&<path d={linePath([pt(project(pt(0,0)).x,0),pt(project(pt(0,0)).x,h)])}
      stroke="#5c7f9b" strokeDasharray="3 5" pointerEvents="none"/>}
   {!!n&&sketching&&cursor&&!moving&&<path d={linePath([visual.at(-1)!,cursor.at])} stroke="#3a81c0" strokeWidth={1.5} strokeDasharray="4 4" fill="none" pointerEvents="none"/>}
   {a.map((_,j)=>segment(j))}
   {tool==='edit'&&a[i]?.curve&&controls(a,i).map((c,j)=>{
      const p=project(c)
      return <g key={j}>
         <path d={linePath([visual[j?after(a,i):i],p])} fill="none" stroke="#114f93" strokeDasharray="4 3" strokeWidth={1.6}/>
         <g className="bagGrip" data-bag-handle={j} transform={'translate('+p.x+' '+p.y+')'}>
           <circle r={11} fill="transparent"/>
           <rect x={-5} y={-5} width={10} height={10} fill="white" stroke="#1556a1" strokeWidth={2} transform="rotate(45)"/>
         </g>
      </g>
   })}
   {tool!=='move'&&visual.map((p,j)=>{
      const chosen=i===j,start=sketching&&j===0&&n>=3
      const tag=mul(unit(sub(p,center)),17)
      return <g className="bagGrip" data-bag-point={j} key={j} transform={'translate('+p.x+' '+p.y+')'}>
         <title>{start?'Close shape':'Point '+(j+1)}</title>
         <circle r={10} fill="transparent"/>
         {start&&<circle r={10} stroke="#1664b8" strokeWidth={1.5} fill="#ecf6ff"/>}
         <circle className="bagVertex" r={chosen?6:4.5} fill={chosen?'#df5a1a':'white'} stroke={chosen?'white':'#1f5480'} strokeWidth={2}/>
         {(chosen||n<=12)&&<text x={tag.x} y={tag.y+3.5} pointerEvents="none" stroke="white" strokeWidth={3.8} paintOrder="stroke"
            fill={chosen?'#a53c09':'#173d60'} fontSize={11} textAnchor="middle" fontWeight={690}>{j+1}</text>}
      </g>
   })}
   {cursor?.name&&<g stroke="#00806d" strokeWidth={1.5} fill="none" pointerEvents="none">
      {cursor.guides?.map((p,i)=><path key={i} data-alignment-guide="" d={linePath([p,cursor.at])} strokeDasharray="4 3"/>)}
      {cursor.source&&<path d={linePath([cursor.source,cursor.at])}/>}
      <circle r={8} cx={cursor.at.x} cy={cursor.at.y}/>
   </g>}
 </>
 const ghost=q&&plan?.outline.length&&moving==='preset'?mul(presetAxis(scene,q),q.offset-plan.spec.offset):undefined
 return <div className="bagStage" ref={el}>
    <svg ref={canvas} role="application" tabIndex={0} viewBox={'0 0 '+Math.max(w,1)+' '+Math.max(h,1)}
      aria-label={pose==='front'?'Front view of bag layout':pose==='fork'?'Fork bag panel':'Side view of bag layout'}
      className={moving?'dragging':sketching?'sketching':''}
      onPointerDown={start} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
      onPointerLeave={()=>{if(!drag.current)hover(undefined)}} onLostPointerCapture={release} onKeyDown={keys}>
      <g transform={'translate('+x+' '+y+') scale('+factor*facing+' '+(-factor)+')'}>
        {pose==='front'?<Front scene={scene} skip={skip} selected={index} scale={factor} pick={j=>{if(!sketching&&j!==index)pick(j)}}/>:<>
          <g opacity={pose==='fork'?.46:.55} pointerEvents="none"><Bike scene={scene} layers={layers} mode={pose==='fork'?'print':'bike'} uid="bag-layout"/></g>
          <BagArtwork scene={side} selected={index} ink={pose==='fork'}/>
          {ghost&&<path d={linePath(plan.outline,true)} transform={'translate('+ghost.x+' '+ghost.y+')'} pointerEvents="none"
             fill="#f1783933" stroke="#ec6425" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="5 3"/>}
        </>}
        {overlay}
      </g>
      {hud}
      {sideEdit&&q?.enabled&&q.kind==='handlebar'&&ready&&plan?.outline.length>0&&<SideProfileHandles
         edit={sideEdit} plan={plan} q={q} point={point} project={project} update={update}/>}
      {straps&&q?.enabled&&ready&&plan?.outline.length>0&&<AttachmentHandles
         edit={straps} scene={scene} plan={plan} q={q} face={pose} point={point} project={project} update={update} units={u} digits={digits}/>}
    </svg>
    <div className="bagZoom">
      <IconButton icon={Maximize2} title="Fit drawing" onClick={()=>{fit(n=>n+1);camera(idle())}}/>
      <IconButton icon={Plus} title="Zoom in" onClick={()=>magnify(1.25)}/>
      <IconButton icon={Minus} title="Zoom out" onClick={()=>magnify(.8)}/>
      {editable&&<IconButton icon={Ruler} title="Show edge lengths" active={lengths} aria-pressed={lengths} onClick={()=>measure(!lengths)}/>}
    </div>
    {editable?<div className="bagStatusHelp">
       {cursor?.name?<span className="snapped">{cursor.name}{cursor.source?' · '+fmtU(q!.gap,u,digits)+' '+u:''}</span>:
         <span>{sketching?'Click to place':tool==='move'?'Drag to move':'Drag a point'} · Shift + drag to pan</span>}
       {cursor&&<span>X {fmtU(cursor.local.x,u,digits)} · Y {fmtU(cursor.local.y,u,digits)} {u}</span>}
    </div>:!straps&&q?.enabled&&!drawnBag(q)&&q.kind!=='full'&&!!plan?.outline.length&&<div className="bagStatusHelp"><span>{q.kind==='bar'?'Drag up or down':'Drag along the '+(q.kind==='saddle'?'saddle':'top tube')+' to move'}</span></div>}
 </div>
}
