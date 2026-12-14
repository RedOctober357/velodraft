import React,{useEffect,useMemo,useRef,useState} from 'react'
import {LocateFixed,Maximize2,Minus,Plus,Scan} from 'lucide-react'
import {useSize} from '../Canvas'
import {Bike} from '../Bike'
import {IconButton,Segment} from '../Controls'
import {firstPrefs,Scene,V} from '../types'
import {add,clamp,dist,fmt,mid,mul,pt,sub} from '../math'
import {useV} from '../studio'
import {Rails} from './anchors'
import {pathData,previewRun,Run} from './paths'
import {Edit,plan,Position,Tool} from './edit'

const back={...firstPrefs.layers,grid:false,center:false,ground:false,annotations:false,cables:false}
type Config={scene:Scene,front:V,rails:Rails,run:Run,runs:Run[],tool:Tool,setTool:(tool:Tool)=>void,lock:string,
 selected:number,select:(n:number)=>void,position:Position,save:(edit:Edit)=>void,all:boolean,interior:boolean,
 busy:boolean,focus?:{p:V},setFocus:(v:{p:V}|undefined)=>void}
type Grab={id:number,index:number,mouse:V,base:V,pan:boolean}
export function Board({scene,front,rails,run,runs,tool,setTool,lock,selected,select,position,save,all,interior,busy,focus,setFocus}:Config){
 const v=useV(),{s,doc}=scene,g=doc.design.g,p=s.p
 const [ref,{w,h}]=useSize<HTMLDivElement>()
 const [pan,move]=useState(pt(0,0)),[z,zoom]=useState(1)
 const drag=useRef<Grab|null>(null)
 const [preview,setPreview]=useState<Edit|null>(null),[grabbing,grab]=useState(false)
 const [over,hover]=useState(-1)
 const left=p.rear.x-g.rearDia/2-27,right=front.x+g.frontDia/2+27
 const top=Math.max(p.hands.y+80,p.saddle.y+45,p.bar.y+60),bottom=Math.min(p.rear.y-g.rearDia/2,front.y-g.frontDia/2)-35
 const home=pt((left+right)/2,(top+bottom)/2)
 const scale=Math.max(.01,Math.min(w/(right-left),Math.max(40,h-84)/(top-bottom)))
 const u=1/(scale*z)
 const center=add(home,pan)
 const screen=(q:V)=>pt(w/2+(q.x-center.x)/u,h/2-(q.y-center.y)/u)
 const world=(q:V)=>pt(center.x+(q.x-w/2)*u,center.y-(q.y-h/2)*u)
 const local=(e:React.PointerEvent<SVGSVGElement>|React.WheelEvent<SVGSVGElement>)=>{
    const r=e.currentTarget.getBoundingClientRect()
    return pt(e.clientX-r.left,e.clientY-r.top)
 }
 const around=(target:number,point?:V)=>{
   const next=clamp(target,.42,16)
   if(point)move(add(pan,mul(sub(world(point),center),1-z/next)))
   zoom(next);setPreview(null)
 }
 const fit=()=>{zoom(1);move(pt(0,0));setPreview(null)}
 const expose=(q:V,span:number)=>{move(sub(q,home));zoom(clamp(Math.min(w,h)/span/scale,1,12));setPreview(null)}
 const cancel=()=>{drag.current=null;grab(false);setPreview(null);hover(-1)}
 useEffect(()=>{fit()},[v.zoomReset])
 useEffect(()=>{cancel()},[scene,tool,run.key,lock,busy,v.modal])
 useEffect(()=>{if(focus){expose(focus.p,300);setFocus(undefined)}},[focus])
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     if(e.key==='Escape'&&!v.modal){cancel();setTool('select')}
   }
   window.addEventListener('keydown',key)
   window.addEventListener('blur',cancel)
   return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('blur',cancel)}
 },[v.modal])
 const pick=(e:React.PointerEvent<SVGSVGElement>)=>{
   const tag=(e.target as Element).closest('[data-handle]')
   return tag?Number(tag.getAttribute('data-handle')):-1
 }
 const down=(e:React.PointerEvent<SVGSVGElement>)=>{
    if(busy||e.button>1||drag.current)return
    const m=local(e),index=pick(e)
    const panOnly=tool==='pan'||e.button===1||tool==='select'&&index<0
    if(index>=0&&!panOnly)select(index)
    if(!panOnly&&run.reason)return
    drag.current={id:e.pointerId,index,mouse:m,base:pan,pan:panOnly}
    grab(panOnly)
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
 }
 const propose=(e:React.PointerEvent<SVGSVGElement>,m:V,index:number)=>plan(scene,run,rails,world(m),tool,Math.min(22,u*12),index>=0?'':lock,e.altKey,index,position,selected)
 const update=(e:React.PointerEvent<SVGSVGElement>)=>{
    const m=local(e),a=drag.current
    if(a?.pan&&a.id===e.pointerId){
      const d=sub(m,a.mouse)
      move(add(a.base,pt(-d.x*u,d.y*u)));setPreview(null);return
    }
    if(a&&a.id!==e.pointerId||busy||run.reason)return
    const k=a?a.index:pick(e)
    hover(k)
    if(!a&&(k>=0||tool==='select'||tool==='pan')||a&&k>=0&&dist(m,a.mouse)<3){setPreview(null);return}
    setPreview(propose(e,m,k))
 }
 const up=(e:React.PointerEvent<SVGSVGElement>)=>{
    const a=drag.current
    if(!a||a.id!==e.pointerId)return
    const m=local(e)
    cancel()
    if(a.pan||a.index>=0&&dist(a.mouse,m)<3||busy||run.reason||m.x<0||m.y<0||m.x>w||m.y>h)return
    const result=propose(e,m,a.index)
    if(result)save(result)
    else if(tool!=='select'||a.index>=0)v.say('Choose a point on an available tube or change the snap target.')
 }
 const drawing=useMemo(()=>preview?previewRun(scene,front,run.key,rails,preview.stops):run,[scene,front,run,rails,preview])
 const tag=preview?.stops[preview.index]?.p
 const centerOn=tag?screen(tag):null
 const other=all?runs.filter(a=>a.key!==run.key&&!a.reason&&!a.line.hidden):[]
 const path=(item:Run,active:boolean)=>[false,true].map(hidden=>{
    if(hidden&&!interior)return null
    const data=item.spans.filter(a=>a.inside===hidden).map(pathData).join(' ')
    if(!data)return null
    return <g key={String(hidden)} data-route-path={item.key} data-inside={hidden} stroke={item.color} strokeLinecap="round" fill="none" opacity={active?1:.52}>
      {active&&<path d={data} stroke="white" strokeWidth={5.7*u} opacity={.86}/>}
      <path d={data} strokeWidth={(active?hidden?2.3:3.1:1.9)*u} strokeDasharray={hidden?`${u*5} ${u*5}`:undefined}/>
    </g>
 })
 const number=(q:V,k:number,problem:string)=>{
   const pos=screen(q),here=k===selected||k===over,r=here?11:9.5
   const color=problem?'#b85425':run.color
   return <g key={k} transform={`translate(${pos.x} ${pos.y})`} data-handle={k} aria-label={'Attachment '+(k+1)} style={{cursor:tool==='pan'?'grab':'move'}}>
     <circle r={14} fill="transparent"/>
     {here&&<circle r={14} fill="white" stroke={color} strokeWidth={1.2}/>}
     <circle r={r} fill={here?color:'white'} stroke={color} strokeWidth={1.8}/>
     <text y={.5} fontSize={k<9?11:9.5} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill={here?'white':color}>{k+1}</text>
   </g>
 }
 const endpoint=(q:V,k:number)=>{
    const pos=screen(q)
    return <g key={k} data-terminal={k} transform={`translate(${pos.x} ${pos.y})`} pointerEvents="none">
      <circle r={6} fill={run.color} stroke="white" strokeWidth={2}/><circle r={1.6} fill="#fff"/>
    </g>
 }
 const help=run.reason?'Choose another run or change the part.':tool==='pan'?'Drag to pan. Scroll to zoom.':tool==='select'?'Drag a numbered point to move it. Scroll to zoom.':
    tool==='point'?'Click to add a sketch point. Hold Alt for a free point.':'Click a tube to add a physical '+tool+'. Check its clock and offset.'
 const canTravel=!!s.motion||g.forkType==='suspension'&&g.travel>0
 return <div className="cableBoard" ref={ref} data-testid="cable-board">
   <svg width={w} height={h} className="cableCanvas" data-tool={tool} aria-label="Cable path editor"
     style={{cursor:grabbing?'grabbing':tool==='pan'||tool==='select'?'grab':'crosshair',touchAction:'none'}}
     onWheel={e=>{if(!drag.current)around(z*Math.exp(-clamp(e.deltaY,-280,280)*.0019),local(e))}}
     onPointerDown={down} onPointerMove={update} onPointerUp={up} onPointerCancel={cancel}
     onPointerLeave={()=>{if(!drag.current){setPreview(null);hover(-1)}}}
     onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)cancel()}}>
    <g transform={`translate(${w/2} ${h/2}) scale(${1/u} ${-1/u}) translate(${-center.x} ${-center.y})`} pointerEvents="none">
      <g opacity={.53}><Bike scene={scene} layers={back} mode="bike" uid="route-base" front={front}/></g>
      {other.map(item=><g key={item.key}>{path(item,false)}</g>)}
      {!run.reason&&path(drawing,true)}
    </g>
    {!run.reason&&drawing.nodes.filter(n=>!n.stop).map((n,i)=>endpoint(n.p,i))}
    {run.stops.map(({p,problem},i)=>p&&problem!=='Disabled'&&!(preview&&i===drag.current?.index)?number(p,i,problem):null)}
    {centerOn&&<g transform={`translate(${centerOn.x} ${centerOn.y})`} pointerEvents="none">
      <circle r={8} stroke={run.color} fill="white" strokeWidth={2.3}/>
      <path d="M-4 0H4M0 -4V4" stroke={run.color} strokeWidth={1.8}/>
    </g>}
   </svg>
   <div className="cableCamera">
     <IconButton icon={Scan} title="Zoom to cockpit" onClick={()=>expose(mid(p.hands,p.dtB,.68),495)}/>
     <IconButton icon={LocateFixed} title="Zoom to rear end" onClick={()=>expose(add(p.rear,pt(95,50)),496)}/>
     <i/>
     <IconButton icon={Minus} title="Zoom out" onClick={()=>around(z/1.27)}/><span>{fmt(z*100,0)}%</span>
     <IconButton icon={Plus} title="Zoom in" onClick={()=>around(z*1.27)}/>
     <IconButton icon={Maximize2} title="Fit bike (F)" onClick={fit}/>
   </div>
   <div className="cableHint">{preview?.note||help}</div>
   {canTravel&&<div className="cableTravel"><Segment label="Preview travel" options={[['unloaded','Extended'],['sagged','Sag'],['bottomOut','Bottom-out']]} value={v.sim} onChange={v.setSim}/></div>}
 </div>
}
