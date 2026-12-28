import React,{useState,useEffect,useRef,useMemo} from 'react'
import {Focus,Minus,Plus,Layers,Maximize2,Move} from 'lucide-react'
import {IconButton,Segment} from '../Controls'
import {add,sub,mul,pt,mid,clamp,linePath,angle,xy,unit,dist,compact,fmt} from '../math'
import {Pair,Frame,Gap,Row,xyz,val} from './model'
import {useStudy} from './session'
import {frameAt,LinkageArt} from './Art'

type Mode='Detail'|'Bike'|'Forces'
type Drag={pan:Pair,down:Pair,id?:string,origin?:Pair}
const none:Pair=[0,0]
export function Diagram({editor=false,small=false,check=false,initial='Detail'}:{editor?:boolean,small?:boolean,check?:boolean,initial?:Mode}){
 const c=useStudy(),{r,a,scene,row,point,step,pick,pin}=c
 const {p,tubes}=scene.s
 const ref=useRef<SVGSVGElement>(null),drag=useRef<Drag|undefined>(undefined)
 const [size,resize]=useState<Pair>([580,460]),[mode,view]=useState<Mode>(initial)
 const [pan,setPan]=useState<Pair>(none),[zoom,scale]=useState(1),[hint,mark]=useState<{id:string,at:Pair}>()
 const [ghost,setGhost]=useState(true)
 const reset=()=>{setPan(none);scale(1)}
 useEffect(()=>{
   const el=ref.current!
   const obs=new ResizeObserver(([{contentRect:b}])=>{if(b.width&&b.height)resize([b.width,b.height])})
   obs.observe(el);return()=>obs.disconnect()
 },[])
 useEffect(()=>{reset()},[mode,a.layout])
 const [w,h]=size,full=mode!=='Detail',force=mode==='Forces'
 const base=scene.s.motion!.unloaded,top=r.setup.points
 const gg=check?c.gap:undefined,f=check&&c.witness?c.witness:frameAt(base,row.points,a.hardware)
 const pts=f.points,F=f.front||row.ground.front
 const gridX=Object.values(top).map(q=>q[0]),gridY=Object.values(top).map(q=>q[1])
 const l=full?top.R[0]-r.setup.rearRadius-36:Math.min(...gridX)-82
 const right=full?r.setup.front[0]+r.setup.frontRadius+36:Math.max(...gridX,80)+84
 const bot=full?-Math.max(r.setup.rearRadius,r.setup.frontRadius)-105:Math.min(-70,Math.min(...gridY)-62)
 const high=full?Math.max(p.htTop.y+220,force?a.cgHeight+100-r.setup.rearRadius:0):Math.max(...gridY,...Object.values(r.rows.at(-1)!.points).map(q=>q[1]))+67
 const k=zoom*Math.max(.05,Math.min(w/(right-l),(h-(small?8:35))/(high-bot)))
 const ox=w/2-k*(l+right)/2+pan[0],oy=h/2+k*(bot+high)/2+pan[1]+(small?0:9)
 const u=1/k
 const X=(x:number)=>ox+x*k,Y=(y:number)=>oy-y*k
 const cursor=(e:React.PointerEvent):Pair=>{const b=ref.current!.getBoundingClientRect();return [e.clientX-b.x,e.clientY-b.y]}
 const start=(e:React.PointerEvent,id?:string)=>{
   if(e.button!==0)return
   e.stopPropagation()
   if(id){
     // Labels and touch targets can overlap near a dropout. The closest
     // actual joint wins inside a handle, independent of SVG paint order.
     const [mx,my]=cursor(e)
     const nearest=r.nodes.map(({id})=>({id,d:Math.hypot(X(pts[id][0])-mx,Y(pts[id][1])-my)})).sort((a,b)=>a.d-b.d)
     if(nearest[0].d<=14)id=nearest[0].id
     pick(id)
     if(!editor||a.locks.includes(id)||row.s!==0||c.playing||c.busy)return
   }
   ref.current?.setPointerCapture(e.pointerId)
   drag.current={pan,down:cursor(e),id,origin:id?top[id]:undefined}
 }
 const track=(e:React.PointerEvent)=>{
   const d=drag.current
   if(!d)return
   const [x,y]=cursor(e),dx=x-d.down[0],dy=y-d.down[1]
   if(!d.id){setPan([d.pan[0]+dx,d.pan[1]+dy]);return}
   if(Math.hypot(dx,dy)<2&&!hint)return
   const n=e.shiftKey?.1:step,snap=(q:number)=>Math.round(q/n)*n
   mark({id:d.id,at:[snap(d.origin![0]+dx*u),snap(d.origin![1]-dy*u)]})
 }
 const end=()=>{
   if(hint&&drag.current?.id===hint.id)void c.move(hint.id,hint.at)
   mark(undefined);drag.current=undefined
 }
 const label=(q:Pair,t:string,shade:string,i=0)=><g transform={`translate(${X(q[0])} ${Y(q[1])+i})`} pointerEvents="none">
  <text x={7} y={-7} fill={shade} stroke="var(--base)" strokeWidth={3.5} paintOrder="stroke" fontSize={11} fontWeight={650}>{t}</text>
 </g>
 const {back,ahead,target,rise,drive,brakeCenter}=row.force
 const line=(from:Pair,to:Pair,c:string,dash?:string,b=1.3)=><line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={c} strokeWidth={b*u} strokeDasharray={dash} vectorEffect={undefined}/>
 const targetAt=(n:number)=>[ahead[0]+(target[0]-ahead[0])*n/100,ahead[1]+(target[1]-ahead[1])*n/100] as Pair
 const tire=(q:Pair,radius:number,w:number)=><g fill="none" transform={`translate(${q.join(' ')})`}>
    <circle r={radius-w/2} stroke="var(--soft)" strokeWidth={w}/><circle r={radius} stroke="var(--grid)" strokeWidth={1.15*u}/>
    <circle r={radius-w} stroke="var(--stroke)" strokeWidth={1.1*u}/>
    <circle r={radius-w-9} stroke="var(--stroke)" strokeWidth={14}/>
    {Array.from({length:16},(_,i)=><path d={`M0 0 L0 ${radius-w-14}`} key={i} transform={`rotate(${i*22.5})`} stroke="var(--soft)" strokeWidth={u}/>)}
 </g>
 const axlePath=useMemo(()=>linePath(r.rows.map(k=>xyz(k.points.R))),[r])
 const canDrag=editor&&!c.playing&&!row.s
 const grid=50*k>32?50:100
 const at=gg&&[(gg.start.x+gg.end.x)/2,(gg.start.y+gg.end.y)/2] as Pair|undefined
 const witnessFocus=()=>{if(!at)return;const ratio=clamp(4/k*zoom,1,12);scale(ratio);setPan([( (l+right)/2-at[0])*k*ratio/zoom,(at[1]-(bot+high)/2)*k*ratio/zoom])}
 useEffect(()=>{if(check&&gg){reset();if(gg.check.startsWith('Front'))view('Bike')}},[gg])
 return <div className={'motionDiagram'+(small?' isSmall':'')}>
  <svg ref={ref} aria-label="Suspension side view" onPointerDown={e=>start(e)} onPointerMove={track} onPointerUp={end} onPointerCancel={()=>{drag.current=undefined;mark(undefined)}} onWheel={e=>{if(!small){const f=clamp(zoom*Math.exp(-e.deltaY*.0015),.45,12),b=ref.current!.getBoundingClientRect(),x=e.clientX-b.x-w/2,y=e.clientY-b.y-h/2-9;scale(f);setPan([x-(x-pan[0])*f/zoom,y-(y-pan[1])*f/zoom])}}} onDoubleClick={reset}>
   <defs><pattern id="linkageGrid" x={ox} y={oy} width={grid*k} height={grid*k} patternUnits="userSpaceOnUse"><circle r={1.25} cx={1.25} cy={1.25} fill="var(--grid)"/></pattern></defs>
   <rect width="100%" height="100%" fill="url(#linkageGrid)"/>
   <g transform={`translate(${ox} ${oy}) scale(${k} ${-k})`}>
     {tire(pts.R,r.setup.rearRadius,scene.doc.design.g.rearTire)}
     {full&&tire(F,r.setup.frontRadius,scene.doc.design.g.frontTire)}
     {full&&<path d={linePath([p.htBottom,xyz(F)])} stroke="#a6b4c6" strokeWidth={34}/>}
     {['dt','tt','st','ht','brace',...(scene.doc.design.extraTubes??[]).map(t=>t.id)].map(id=>tubes[id]&&<path key={id} d={linePath(tubes[id].stations.map(q=>q.p))} stroke="var(--grid)" opacity={.75} fill="none" strokeWidth={scene.doc.design.tubes[id].h}/>)}
     {ghost&&<g opacity={.44} fill="none" stroke={pin?'#b8781d':'#6186a6'} strokeWidth={1.3*u} strokeDasharray={`${5*u} ${4*u}`}>
       {(pin?[pin.r.rows[Math.round(c.index/(r.rows.length-1)*(pin.r.rows.length-1))]]:[r.rows[0],r.rows.at(-1)!]).map((q,j)=><g key={j}>
        {(pin?.r||r).members.map(({id})=><path key={id} d={linePath([xyz(q.points[id[0]]),xyz(q.points[id[1]])])}/>)}
        <path d={linePath([xyz(q.points.E),xyz(q.points.F)])}/>
        <circle cx={q.points.R[0]} cy={q.points.R[1]} r={(pin?.r||r).setup.rearRadius}/>
       </g>)}
     </g>}
     <path d={axlePath} stroke="#8759ca" strokeWidth={3.4*u} fill="none"/>
     {pin&&<path d={linePath(pin.r.rows.map(q=>xyz(q.points.R)))} stroke="#d98930" strokeWidth={2*u} fill="none"/>}
     <g stroke="var(--muted)" strokeWidth={u} opacity=".55" strokeDasharray={`${4*u} ${5*u}`}><path d="M-3000 0H3000 M0 -3000V3000"/></g>
     <circle r={22} fill="var(--base)" stroke="var(--muted)" strokeWidth={4}/>
     <LinkageArt scene={scene} diagram at={f}/>
     {drive&&!check&&<g stroke="#687992" strokeWidth={u*1.55} fill="none">
       <circle r={drive.ringRadius}/><circle cx={pts.R[0]} cy={pts.R[1]} r={drive.cogRadius}/>
       {drive.spans.map(([a,b],i)=><path key={i} d={linePath([xyz(a),xyz(b)])}/>)}
     </g>}
     {force&&<>
       {line(back,ahead,'#8595a7')}{line(ahead,target,'#627289','10 6')}
       {line(back,target,'#627289','18 9')}
       {rise!=null&&line(back,targetAt(rise),'#9960ca',undefined,2.1)}
       {drive?.squat!=null&&line(back,targetAt(drive.squat),'#008776',undefined,2.2)}
       {row.ic&&line(pts.R,row.ic,'#596f8b','16 10')}
       {[[row.ic,'#33466a'],[brakeCenter,'#9960ca'],[drive?.drivePoint,'#008776']].map(([q,color],i)=>q&&Array.isArray(q)&&<circle key={i} cx={q[0]} cy={q[1]} r={4.5*u} stroke="#fff" strokeWidth={u} fill={color as string}/>)}
     </>}
     {hint&&<g stroke="#ec6e28" strokeWidth={2*u} fill="none" strokeDasharray={`${6*u} ${4*u}`}>
       {[...r.members.map(q=>q.id),'EF'].filter(q=>q.includes(hint.id)).map(id=><path key={id} d={linePath([xyz(hint.at),xyz(pts[id.replace(hint.id,'')])])}/>)}
       <circle cx={hint.at[0]} cy={hint.at[1]} r={11*u}/></g>}
     {gg&&<g fill="#e45629" stroke="var(--base)" strokeWidth={u*1.5}>
       {line([gg.start.x,gg.start.y],[gg.end.x,gg.end.y],'#d54b22',undefined,3)}
       {[gg.start,gg.end].map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={4*u}/>)}
     </g>}
   </g>
   {force&&<>
    {row.ic&&label(row.ic,'IC','#677ea6')}{label(target,'100%','#71849f')}
    {rise!=null&&label(targetAt(rise),'AR '+val(rise,1,'%'),'#9851bf',12)}
    {drive?.squat!=null&&label(targetAt(drive.squat),'AS '+val(drive.squat,1,'%'),'#008776',-4)}
   </>}
   {!force&&!small&&!check&&label([0,0],'BB','var(--muted)',29)}
   {hint&&label(hint.at,compact(hint.at[0])+' , '+compact(hint.at[1]),'#c65a22',-18)}
   {!force&&!check&&!small&&r.nodes.map(({id})=>{
     const [x,y]=pts[id],active=id===point,locked=a.locks.includes(id)
     const dx=['A','R','F','E','J','H'].includes(id)?-18:18,dy=['B','E','A','D','H'].includes(id)?22:-22
     const color=active?'#ed612b':locked?'#987024':'#243956'
     return <g key={id} transform={`translate(${X(x)} ${Y(y)})`} data-pivot={id} className={canDrag&&!locked?'adjust':'inspect'} onPointerDown={e=>start(e,id)}>
       <circle r={14} fill="transparent" stroke={active?'#fd8a50':'none'} strokeWidth={2}/>
       <path pointerEvents="none" d={`M0 0L${dx} ${dy}`} stroke={color} strokeWidth={1.25}/>
       <circle r={4.1} fill={color} stroke="#fff" strokeWidth={1.6}/>
       <circle cx={dx} cy={dy} r={10} fill={color} stroke="#fff" strokeWidth={1.5}/>
       <text x={dx} y={dy+3.7} fontWeight={700} fontSize={11} fill="white" textAnchor="middle">{id}</text>
     </g>
   })}
   {at&&label(at,val(gg!.value,2,' mm'),'#c35022',-12)}
  </svg>
  {!small&&<div className="motionViewSwitcher"><Segment label="Diagram view" value={mode} onChange={view} options={check?[['Detail','Links'],['Bike','Bike']]:[['Detail','Links'],['Bike','Bike'],['Forces','Forces']]}/></div>}
  {!small&&<div className="motionZoom">
    {check&&<IconButton icon={Focus} title="Zoom to closest points" onClick={witnessFocus}/>}
    <IconButton icon={Layers} title={pin?'Overlay pinned design':'Overlay endpoints'} active={ghost} onClick={()=>setGhost(!ghost)}/>
    <IconButton icon={Minus} title="Zoom out" onClick={()=>scale(Math.max(.45,zoom/1.3))}/>
    <IconButton icon={Plus} title="Zoom in" onClick={()=>scale(Math.min(12,zoom*1.3))}/>
    <IconButton icon={Maximize2} title="Fit linkage" onClick={reset}/>
  </div>}
  {!small&&<div className="motionCaption">{check?'Side projection · see lateral coordinates':force?'Force lines · 100% dashed · IC may lie outside the view':canDrag?'Drag a pivot · Shift for 0.1 mm · wheel to zoom':editor?'Return to Top to move pivots':'Drag to pan · wheel to zoom'}</div>}
 </div>
}
