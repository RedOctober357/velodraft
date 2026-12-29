import React,{useState,useRef} from 'react'
import {Design,G,V,type StayFit} from './types'
import {add,mul,sub,rot,unit,vec,pt,polar,linePath,clamp,compact,fmt,off,xy} from './math'
import {padColor} from './print/flange'
import {builtin,type RearPart} from './rearPartsData'
import {yokeShape,yokeWeb} from './scene/yokeBody'
import {HardwareTrial,HoodView,Goal,bodyPoint,landingText,depthText,landingAngle,contactMargin,landingGoal,outboard,yokeHere} from './hardwareFit'
const steel='#41566d',blue='#2362c3',warm='#bf5924',muted='#64748b',orange='#d96821',paper='#f6f9fc',green='#0c7a64'
const color=(id:string)=>id.startsWith('cs')?blue:warm
const W=664,H=253
const region=(x:number,y:number,width:number,height:number,x0:number,x1:number,y0:number,y1:number)=>{
 const k=Math.min(width/Math.max(1,x1-x0),height/Math.max(1,y1-y0))
 const u=x+width/2-(x1+x0)/2*k,v=y+height/2+(y1+y0)/2*k
 return {k,to:(p:V)=>pt(u+p.x*k,v-p.y*k),from:(p:V)=>pt((p.x-u)/k,(v-p.y)/k)}
}
function arc(center:V,r:number,mid:number,span:number){
 return Array.from({length:121},(_,i)=>polar(center,-mid-span*(i/120-.5),r))
}
function Mark({p,label,fill,selected}: {p:V,label:string,fill:string,selected:boolean}){
 return <g transform={`translate(${p.x} ${p.y})`}>
  {selected&&<circle r={15} fill={fill} opacity=".17"/>}
  <circle r={10.2} stroke="white" strokeWidth="2" fill={fill}/>
  <text y="4" textAnchor="middle" fontWeight="700" fill="white">{label}</text>
 </g>
}
// Draw the projected shoulder, tip and mouth at their actual positions.
// The cap width shrinks with the component of the axis normal to the side.
function JointBody({fit:f,near,k,top=false,ink=color(f.spec.id)}:{fit:StayFit,near:(p:V)=>V,k:number,top?:boolean,ink?:string}){
 const a=near(f.stop),b=near(f.tip)
 if(!f.spec.diameter||!f.spec.depth)return null
 const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
 const length=Math.hypot(b.x-a.x,b.y-a.y)
 const socket=f.spec.kind==='socket',r=f.spec.diameter*k/2
 const cylinder=(r:number,bore=false)=>{
    const side=r*Math.abs(top?f.axis.y:f.axis.z)
    return <g stroke={ink} strokeWidth={1.25} strokeDasharray={bore?'3 2':''} fill="none">
       <path d={`M0 ${-r}h${length}M0 ${r}h${length}`}/>
       {[0,length].map((x,i)=>side<.45?<path key={i} d={`M${x} ${-r}v${2*r}`}/>:<ellipse key={i} cx={x} rx={side} ry={r}/>)}
    </g>
 }
 return <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`} pointerEvents="none" data-interface={f.spec.kind}>
    {socket&&f.spec.wall>0&&cylinder(r+f.spec.wall*k)}
    {cylinder(r,socket)}
 </g>
}
type Props={d:Design,part?:RearPart,trial:HardwareTrial,id:string,yoke:boolean,onPick:(id:string)=>void,onPoint:(id:string,p:V)=>void,onLand:(p:Goal)=>void}
type Drag={id:string,kind:'surface'|'body'|'chart',start:V}
export function HardwareDiagram({top,...props}:Props&{top?:boolean}){
 if(top&&!props.yoke)return <DropoutTop {...props}/>
 return <SideView {...props}/>
}
function SideView({d,part,trial,id,yoke,onPick,onPoint,onLand}:Props){
 const g=d.g,left=id.endsWith('L'),row=trial.rows[id],h=row.hood,pad=h?.fit.spec
 const [ghost,move]=useState<V>(),drag=useRef<Drag|undefined>(undefined)
 const ids=['cs','ss'].map(k=>k+(left?'L':''))
 const joints=trial.fits.filter(f=>ids.includes(f.spec.id)&&f.spec.end==='A')
 const clash=joints[0]?.pair?.point
 const local=(p:V)=>rot(sub(p,trial.origin),-trial.angle)
 const slide=g.sliderModel!=='fixed',axle=slide?pt(-g.sliderPosition-(g.sliderOffset||0),-g.sliderLift):pt(0,0)
 const x0=slide?-g.sliderTravel:0
 const width=h?W*.505:W
 const bounds=[pt(x0-13,axle.y-13),pt(14,axle.y+13),pt(-2,-3)]
 for(const k of ids){
   const m=trial.rows[k],v=bodyPoint(g,k),dir=rot(unit(xy(m.tangent)),-trial.angle)
   const p=m.hood?.fit.spec
   bounds.push(v,add(v,mul(dir,25)))
   if(p)bounds.push(pt(p.x-p.od/2,p.y-p.od/2),pt(p.x+p.od/2,p.y+p.od/2))
 }
 for(const f of joints)for(const end of [f.stop,f.tip]){
    const p=local(end),r=f.spec.diameter/2+(f.spec.kind==='socket'?f.spec.wall:0)
    bounds.push(pt(p.x-r,p.y-r),pt(p.x+r,p.y+r))
 }
 if(clash)bounds.push(local(clash))
 const screen=region(18,36,width-39,H-73,Math.min(...bounds.map(p=>p.x)),Math.max(...bounds.map(p=>p.x)),Math.min(...bounds.map(p=>p.y)),Math.max(...bounds.map(p=>p.y)))
 const {to,k}=screen,ax=to(axle),zero=to(pt(0,0))
 const near=(p:V)=>to(local(p))
 const chart={x:width+47,y:48,w:h?W-width-73:1,h:H-115}
 const box=h?.fit,a=pad?.clock||0,span=pad?.arc||90,inner=pad?.inner||0,w=pad?.width||24
 const minZ=Math.min(inner,box?.count?box.minZ-g.hubWidth/2:inner),maxZ=Math.max(inner+w,box?.count?box.maxZ-g.hubWidth/2:inner+w)
 const lo=Math.min(a-span/2,box?.count?box.minAngle:Infinity),hi=Math.max(a+span/2,box?.count?box.maxAngle:-Infinity)
 const x=(v:number)=>chart.x+(v-minZ)/(maxZ-minZ)*chart.w,y=(t:number)=>chart.y+(hi-t)/(hi-lo)*chart.h
 const zAt=(v:V)=>clamp(minZ+(v.x-chart.x)/chart.w*(maxZ-minZ),inner,inner+w)
 const aAt=(v:V)=>clamp(hi-(v.y-chart.y)/chart.h*(hi-lo),a-span/2,a+span/2)
 const activeAngle=(p:V)=>drag.current?.kind==='chart'?aAt(p):landingAngle(screen.from(p),h!)
 const activeOut=(p:V)=>drag.current?.kind==='chart'?zAt(p):h?.landing?.out??inner+w/2
 const loc=(e:React.PointerEvent<SVGElement>)=>{
    const s=e.currentTarget.ownerSVGElement||e.currentTarget as SVGSVGElement
    const matrix=s.getScreenCTM()!
    const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
    return pt(v.x,v.y)
 }
 const start=(e:React.PointerEvent<SVGElement>,kind:Drag['kind'],name=id)=>{
    if(e.button!==0)return
    e.stopPropagation()
    const p=loc(e)
    const s=e.currentTarget.ownerSVGElement!
    s.setPointerCapture(e.pointerId)
    drag.current={kind,id:name,start:p};move(p)
 }
 const cancel=()=>{drag.current=undefined;move(undefined)}
 const release=(e:React.PointerEvent<SVGSVGElement>)=>{
    const mode=drag.current
    if(!mode)return
    const p=loc(e),v=screen.from(p)
    if(mode.kind==='body'){
        onPick(mode.id)
        if(Math.hypot(p.x-mode.start.x,p.y-mode.start.y)>2){
          const q=bodyPoint(g,mode.id),delta=screen.from(mode.start)
          onPoint(mode.id,pt(Math.round((q.x+v.x-delta.x)*10)/10,Math.round((q.y+v.y-delta.y)*10)/10,q.z))
        }
    }else if(h)onLand({id,angle:activeAngle(p),out:activeOut(p)})
    cancel()
 }
 if(yoke)return <YokePlan d={d} part={part} trial={trial} id={id} pick={onPick}/>
 const pending=ghost&&drag.current?.kind!=='body'&&h
 const aa=pending?activeAngle(ghost):h?.landing?.angle
 const zz=pending?activeOut(ghost):h?.landing?.out
 const gridColor='#cfdbe8'
 const r=pad?.reserve||0,da=pad&&span<360?r*360/Math.PI/pad.od:0
 return <svg className="jointSketch" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Dropout body and stay landing" onPointerMove={e=>{if(drag.current)move(loc(e))}} onPointerUp={release} onPointerCancel={cancel} onLostPointerCapture={cancel}>
  <defs>
    {h&&<clipPath id="hfChart"><rect x={chart.x} y={chart.y} width={chart.w} height={chart.h}/></clipPath>}
    <clipPath id="hfSide"><rect x="1" y="26" width={width-4} height={H-56}/></clipPath>
    <pattern id="hfGrid" width={Math.max(k*5,10)} height={Math.max(k*5,10)} x={zero.x} y={zero.y} patternUnits="userSpaceOnUse">
     <circle cx="1" cy="1" r=".76" fill="#cbd6e0"/>
    </pattern>
  </defs>
  <rect width={W} height={H} rx="10" fill={paper}/>
  <text x="14" y="20" fill={steel} fontWeight="650">{slide?'Fixed body · slot axis':'Side view · axle origin'}</text>
  <text x={width-14} y="20" textAnchor="end" fill={muted}>{slide?'X →':'Front →'}</text>
  <g clipPath="url(#hfSide)">
    <rect x={4} y={27} width={width-8} height={H-53} fill="url(#hfGrid)"/>
    <path d={`M4 ${zero.y}H${width} M${zero.x} 32V${H-30}`} stroke={gridColor} strokeDasharray="4 3"/>
    {ids.map(key=>{
      const m=trial.rows[key],p=m.hood?.fit.spec
      const attach=p?to(polar(pt(p.x,p.y),p.clock,p.od/2-p.thickness)):near(m.referenceA)
      const axleRoot=slide?to(pt(-g.sliderTravel*.2,axle.y)):ax
      return <path d={linePath([axleRoot,attach])} fill="none" stroke="#bcc9da" strokeWidth={Math.min(44,k*13)} opacity=".43" strokeLinecap="round" key={key}/>
    })}
    {slide&&[0,1].map(i=><path key={i} d={linePath([to(pt(x0,axle.y)),to(pt(0,axle.y))])} fill="none" strokeLinecap="round" strokeWidth={k*(i?g.rearAxle:g.rearAxle+5)} stroke={i?'white':'#a9b8c7'}/>)}
    <circle cx={ax.x} cy={ax.y} r={Math.max(5,k*g.rearAxle/2)} stroke={steel} strokeWidth="2.4" fill="white"/>
    <path d={`M${ax.x-4} ${ax.y}h8 M${ax.x} ${ax.y-4}v8`} stroke={steel}/>
    {slide&&<><path d={`M${zero.x-6} ${zero.y}h12 M${zero.x} ${zero.y-6}v12`} stroke={steel} strokeWidth={1.5}/><text x={zero.x-8} y={zero.y-7} fill={muted} textAnchor="end">0</text></>}
    {ids.map(key=>{
      const m=trial.rows[key],col=color(key),v=near(m.a)
      const dir=rot(unit(xy(m.tangent)),-trial.angle)
      const g=pt(v.x+dir.x*width,v.y-dir.y*width),p=m.hood?.fit.spec
      const c=p?to(pt(p.x,p.y)):v
      const landing=m.hood?.landing
      const first=landing?near(landing.point):v
      return <g key={key}>
       <path stroke={col} strokeWidth={m.odA[0]*k} opacity={id===key?.17:.085} d={linePath([first,g])}/>
       <path stroke={col} strokeWidth="1.3" strokeDasharray="6 3" d={linePath([v,g])}/>
       {p&&<>
        <circle cx={c.x} cy={c.y} r={p.od/2*k} fill="none" stroke={gridColor} strokeDasharray="4 3"/>
        <path fill={id===key?steel:'#96a6b8'} d={linePath([...arc(c,k*p.od/2,p.clock,p.arc),...arc(c,k*(p.od/2-p.thickness),p.clock,p.arc).reverse()],true)}/>
        <path d={linePath(arc(c,k*p.od/2,p.clock,p.arc))} stroke="transparent" strokeWidth={15} fill="none" style={{cursor:'pointer'}}
         onPointerDown={e=>key===id?start(e,'surface'):onPick(key)}/>
        {id===key&&box&&box.contacts.filter(([i])=>i%3===0).map(([i,z,t])=>{
          const p1=polar(c,-t,p.od/2*k)
          return <circle key={i} cx={p1.x} cy={p1.y} r={1.5} fill={padColor(box,z,t)} pointerEvents="none"/>
        })}
       </>}
      </g>
    })}
    {joints.map(f=><JointBody key={f.spec.id} fit={f} near={near} k={k}/>)}
    {ids.map(key=>{
       const center=to(bodyPoint(g,key)),dragging=ghost&&drag.current?.id===key&&drag.current.kind==='body'
       return <g key={key} data-point={key} style={{cursor:'grab'}} onPointerDown={e=>start(e,'body',key)}>
          <Mark p={dragging?add(center,sub(ghost,drag.current!.start)):center} label={key.startsWith('cs')?'C':'S'} fill={color(key)} selected={id===key}/>
       </g>
    })}
    {clash&&<Collision p={near(clash)}/>}
    {pad&&aa!=null&&<g onPointerDown={e=>start(e,'surface')} style={{cursor:'grab'}} data-point="surface">
      <circle cx={to(pt(pad.x,pad.y)).x+k*vec(aa,pad.od/2).x} cy={to(pt(pad.x,pad.y)).y-k*vec(aa,pad.od/2).y} r="5.3" fill="#fff" stroke={green} strokeWidth={2.6}/>
    </g>}
  </g>
  <text x="13" y={H-12} fill={muted}>Drag C or S to move its reference</text>
  {pad&&h&&box&&<>
   <path d={`M${width} 12V${H-12}`} stroke={gridColor}/>
   <text x={width+13} y="20" fontWeight="650" fill={steel}>Hood surface</text>
   <text x={W-14} y="20" textAnchor="end" fill={box.complete?green:warm}>{box.coverage} / 720</text>
   <text x={chart.x} y={39} fill={muted}>Inside</text><text x={chart.x+chart.w} y={39} fill={muted} textAnchor="end">Outside</text>
   <rect x={x(inner)} y={y(a+span/2)} width={x(inner+w)-x(inner)} height={y(a-span/2)-y(a+span/2)} stroke={steel} strokeWidth={1.3} fill={r?'#fae7cf':'white'}/>
   {!!r&&r<w/2&&da<span/2&&<rect x={x(inner+r)} y={y(a+span/2-da)} width={x(inner+w-r)-x(inner+r)} height={y(a-span/2+da)-y(a+span/2-da)} fill="#fff" stroke="#e4ab65" strokeDasharray="3 2"/>}
   <path d={`M${x(inner+w/2)} ${y(a+span/2)} V${y(a-span/2)} M${x(inner)} ${y(a)}H${x(inner+w)}`} fill="none" stroke={gridColor} strokeDasharray="4 3"/>
   {[-1,1].map(sign=><text key={sign} x={chart.x-5} y={y(a+span/2*sign)+4} textAnchor="end" fill={muted}>{compact(a+span/2*sign,1)}°</text>)}
   {box.neighbor?.outline&&<g data-other={box.neighbor.id} clipPath="url(#hfChart)">
      {box.neighbor.outline.map(([z,t],i)=>(i%9<5)&&<circle key={i} cx={x(z-g.hubWidth/2)} cy={y(t)} r={1.3} fill={box.neighbor?.overlap?'#cf4228':blue}/>)}
   </g>}
   {box.contacts.map(([i,z,t])=><circle key={i} cx={x(z-g.hubWidth/2)} cy={y(t)} r={1.5} fill={padColor(box,z,t)}/>)}
   {aa!=null&&zz!=null&&aa>=lo&&aa<=hi&&zz>=minZ&&zz<=maxZ&&<g transform={`translate(${x(zz)} ${y(aa)})`}><circle r="7" fill="#fff" stroke={green} strokeWidth={2}/><path d="M-4 0h8 M0 -4v8" stroke={green} strokeWidth={1.5}/></g>}
   <rect data-point="chart" onPointerDown={e=>start(e,'chart')} x={chart.x} y={chart.y} width={chart.w} height={chart.h} fill="transparent" style={{cursor:'crosshair'}}/>
   <text x={chart.x} y={H-49} fill={muted}>{depthText(inner)}</text>
   <text x={chart.x+chart.w} y={H-49} textAnchor="end" fill={muted}>{depthText(inner+w)}</text>
   <text x={width+13} y={H-29} fontWeight="630" fill={steel}>{aa!=null&&zz!=null?landingText(aa,zz):'Aim the stay at the hood'}</text>
   <text x={width+13} y={H-12} fill={muted}>{box.neighbor?(box.neighbor.overlap?'Overlap':'Gap '+fmt(box.neighbor.gap,2)+' mm')+' · dashed '+(box.neighbor.id.startsWith('cs')?'chainstay':'seatstay'):'Click the surface to place the stay'}</text>
  </>}
 </svg>
}


// The two movable references are projected relative to the assembled hub
// face. This view changes only inset. It preserves both coordinates in the
// dropout body even for sloping slots, and the front is always to the right.
function DropoutTop({d,trial,id,onPick,onPoint}:Props){
 const {g}=d,hand=outboard(id),hub=g.hubWidth/2
 const keys=['cs','ss'].map(role=>role+(hand<0?'L':''))
 const fits=trial.fits.filter(f=>f.spec.end==='A'&&keys.includes(f.spec.id))
 const footprint=fits.find(f=>f.pair?.point)?.pair?.point
 const [ghost,move]=useState<{id:string,at:number,z:number}>()
 const local=(p:V)=>pt(p.x-trial.rear.x,hand*hub-p.z)
 const bounds=[pt(-18,-12),pt(18,12)]
 const ring=(p:V,r:number)=>{
    const a=local(p)
    bounds.push(pt(a.x-r,a.y-r),pt(a.x+r,a.y+r))
 }
 for(const f of fits)for(const p of [f.stop,f.tip])ring(p,f.spec.diameter/2+(f.spec.kind==='socket'?f.spec.wall:0))
 if(footprint)ring(footprint,2)
 const edge=(h:HoodView,z:number)=>{
    const {fit}=h,{od,clock,arc}=fit.spec
    return Array.from({length:181},(_,i)=>pt(fit.center.x+vec(fit.axis+clock+arc*(i/180-.5),od/2).x,0,hand*z))
 }
 for(const k of keys){
    const m=trial.rows[k],r=m.odA[1]/2
    ring(m.a,r);ring(m.referenceA,3)
    ring(add(m.a,mul(m.tangent,23)),r)
    if(m.hood)for(const z of [m.hood.fit.from,m.hood.fit.to])bounds.push(...edge(m.hood,z).map(local))
 }
 const screen=region(32,40,W-217,H-87,Math.min(...bounds.map(p=>p.x)),Math.max(...bounds.map(p=>p.x)),Math.min(...bounds.map(p=>p.y)),Math.max(...bounds.map(p=>p.y)))
 const {k,to}=screen,at=to(pt(0,0)),near=(p:V)=>to(local(p))
 const yAt=(e:React.PointerEvent<SVGElement>)=>{
    const svg=e.currentTarget.ownerSVGElement||e.currentTarget as SVGSVGElement
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()).y
 }
 const begin=(e:React.PointerEvent<SVGGElement>,key:string)=>{
    if(e.button!==0)return
    e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId)
    move({id:key,at:yAt(e),z:bodyPoint(g,key).z})
 }
 const adjust=(y:number)=>Math.max(.01-hub,Math.min(500,Math.round((bodyPoint(g,ghost!.id).z+(y-ghost!.at)*hand/k)*10)/10))
 const release=(e:React.PointerEvent<SVGSVGElement>)=>{
    if(!ghost)return
    const y=yAt(e)
    onPick(ghost.id)
    if(Math.abs(y-ghost.at)>1.5)onPoint(ghost.id,{...bodyPoint(g,ghost.id),z:adjust(y)})
    move(undefined)
 }
 const mark=(key:string)=>{
    const p=near(trial.rows[key].referenceA)
    return ghost?.id===key?pt(p.x,p.y+hand*(ghost.z-bodyPoint(g,key).z)*k):p
 }
 const rack=W-165
 return <svg className="jointSketch" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Dropout from above"
    onPointerUp={release} onPointerMove={e=>{if(ghost)move({...ghost,z:adjust(yAt(e))})}} onPointerCancel={()=>move(undefined)} onLostPointerCapture={()=>move(undefined)}>
    <rect width={W} height={H} rx="10" fill={paper}/>
    <defs><clipPath id="dropoutPlan"><rect x="4" y="28" width={rack-8} height={H-57}/></clipPath></defs>
    <text x={14} y={19} fontWeight={650} fill={steel}>Top view · {hand>0?'drive':'non-drive'}</text>
    <text x={rack-16} y={19} textAnchor="end" fill={muted}>Front →</text>
    <g clipPath="url(#dropoutPlan)">
      <rect x={at.x-k*g.rearAxle/2} y={hand>0?25:at.y} height={hand>0?at.y-25:H-22-at.y} width={k*g.rearAxle} fill="#dce6ef" stroke="#9eb0bc"/>
      <path d={`M8 ${at.y}H${rack}M${at.x} 22V${H-24}`} stroke={muted} strokeDasharray="4 3"/>
      <text x="11" y={at.y-5} fill={steel}>Hub face</text>
      <text x="11" y={hand>0?41:H-38} fill={muted}>Wheel</text>
      {keys.map(key=>{
        const m=trial.rows[key],h=m.hood,ink=color(key),r=h?.fit,from=h?.landing?.point||m.a
        const a=near(from),end=near(add(from,mul(m.tangent,Math.min(66,fits.find(f=>f.spec.id===key)?.pair?.span||45))))
        const edges=r?[...edge(h!,r.from),...edge(h!,r.to)]:[]
        const xs=edges.map(p=>near(p).x)
        return <g key={key}>
           {r&&<rect x={Math.min(...xs)} width={Math.max(...xs)-Math.min(...xs)} y={at.y+Math.min((r.from-hub)*hand,(r.to-hub)*hand)*k} height={r.spec.width*k} stroke={steel} fill={steel} fillOpacity={.06}/>}
           <path d={linePath([a,end])} stroke={ink} strokeWidth={m.odA[1]*k} opacity={id===key?.17:.10}/>
           <path d={linePath([near(m.referenceA),a,end])} stroke={ink} strokeWidth={1.1} fill="none" strokeDasharray="4 3"/>
           {r&&r.contacts.filter(([n])=>n%3===0).map(([n,z,angle])=>
             <circle key={n} cx={near(r.center).x+vec(angle+r.axis,r.spec.od*k/2).x} cy={at.y+(z-hub)*hand*k} r={1.36} fill={padColor(r,z,angle)}/>)}
           {h?.landing&&<circle cx={a.x} cy={a.y} r="3.5" fill={ink} stroke="white"/>}
        </g>
      })}
      {fits.map(f=><JointBody key={f.spec.id} fit={f} k={k} near={near} top/>)}

    </g>
    <path d={`M${rack} 12V${H-12}`} stroke="#d8e2ec"/>
    <text x={rack+14} y={26} fontWeight="650" fill={steel}>From hub face</text>
    {keys.map((key,i)=>{
       const y=53+i*77,p=mark(key),q=near(trial.rows[key].referenceA)
       const z=ghost?.id===key?ghost.z:bodyPoint(g,key).z
       const m=trial.rows[key],landing=m.hood?.landing
       const actual=landing?.out??(hand*m.a.z-hub)
       const detail=ghost?.id===key?'Release to update':m.hood&&!landing?'No landing':(landing?'Land':'Cut')+' · '+depthText(actual)
       return <g key={key} style={{cursor:'ns-resize'}} onPointerDown={e=>begin(e,key)} data-top={key}>
        <path d={linePath([q,p])} stroke={color(key)} strokeDasharray="3 3" pointerEvents="none"/>
        <Mark p={p} label={i?'S':'C'} fill={color(key)} selected={key===id}/>
        <rect x={rack+9} y={y-19} width={W-rack-18} height="67" fill="#fff" stroke={key===id?color(key):'#dbe4ed'} rx={7}/>
        <text x={rack+19} y={y} fontWeight={650} fill={color(key)}>{i?'S · Seatstay':'C · Chainstay'}</text>
        <text x={rack+19} y={y+19} fill={steel} fontSize={11.4}>Ref · {depthText(z)}</text>
        <text x={rack+19} y={y+36} fill={steel} fontSize={11.4}>{detail}</text>
        <text x={W-30} y={y+12} fontSize={16} fill={color(key)}>↕</text>
       </g>
    })}
    {footprint&&<Collision p={near(footprint)}/>}
    <text x={rack+13} y={H-42} fill={muted}>In · toward the wheel</text>
    <text x={rack+13} y={H-24} fill={muted}>Out · {hand<0?'up ↑':'down ↓'}</text>
    <text x={14} y={H-11} fill={muted}>Drag C or S to move the reference. X and Y stay fixed.</text>
 </svg>
}

function Collision({p}:{p:V}){
 return <g transform={`translate(${p.x} ${p.y})`} data-clash="walls" pointerEvents="none">
    <circle r={7} stroke="white" strokeWidth="1.3" fill="#bf2f23"/><path d="M-3 -3 L3 3 M-3 3 L3 -3" stroke="#fff" strokeWidth={2}/>
 </g>
}

function YokePlan({d,part,trial,id,pick}:{d:Design,part?:RearPart,trial:HardwareTrial,id:string,pick:(s:string)=>void}){
 const g=d.g
 const colors=[blue,warm],ids=['cs','csL'].filter(k=>yokeHere(g,k))
 const half=W*.5
 const radius=d.tubes.bb.h/2
 const seats=trial.fits.filter(f=>f.spec.end==='B'&&ids.includes(f.spec.id))
 const stock=builtin.yoke.find(p=>p.sidewinder&&p.id===d.yokeModel)??(part?.id.startsWith('strato-')?part:undefined)
 const arms=ids.map(k=>{
   const j=seats.find(f=>f.spec.id===k)
   if(!stock||j?.spec.kind==='socket'&&stock.sidewinder)return
   return yokeShape(d,stock,k==='csL',pt(0,0),j?.stop||trial.rows[k].referenceB,j,trial.rows[k].form)
 })
 const web=arms[0]&&arms[1]&&!stock?.sidewinder?yokeWeb(arms[0],arms[1]):undefined
 const points=[...ids.map(k=>trial.rows[k].referenceB),...seats.flatMap(f=>[f.stop,f.tip])]
 const side=Math.max(g.bbWidth/2+16,...points.map(p=>Math.abs(p.z)+20))
 const end=Math.min(-60,...points.map(p=>p.x-24))
 const top=region(17,38,half-36,H-75,end,radius+9,-side,side)
 const sideView=region(half+13,38,half-26,H-75,end,radius+9,Math.min(-radius-12,...points.map(p=>p.y-20)),Math.max(radius+12,...points.map(p=>p.y+20)))
 const t=top.to(pt(0,0)),a=sideView.to(pt(0,0))
 return <svg className="jointSketch" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Yoke in plan and side view">
  <rect width={W} height={H} rx="10" fill={paper}/>
  <text x={14} y={20} fill={steel} fontWeight="650">Plan · drive side below</text>
  <text x={half+14} y={20} fill={steel} fontWeight="650">Side · {id==='cs'?'drive':'non-drive'}</text>
  <text x={W-14} y={20} textAnchor="end" fill={muted}>Front →</text>
  <path d={`M${half} 12V${H-12} M14 ${t.y}H${half-14}M${half+12} ${a.y}H${W-14}`} stroke="#c0ccda" strokeDasharray="5 4"/>
  <rect x={t.x-top.k*radius} y={t.y-g.bbWidth*top.k/2} width={2*radius*top.k} height={g.bbWidth*top.k} rx="2" fill="#dde5ed" stroke={steel}/>
  <circle cx={a.x} cy={a.y} r={radius*sideView.k} fill="#e2e8f0" stroke={steel} strokeWidth="2"/>
  {web&&<path d={linePath(web.plan.map(p=>top.to(pt(p.x,-p.z))),true)} fill="#dce6ee" stroke={steel} strokeWidth="1.2"/>}
  {[top,sideView].map((view,i)=>ids.filter(k=>!i||id===k).map(key=>{
    const m=trial.rows[key],drive=key==='cs'
    const map=(p:V)=>view.to(pt(p.x,i?p.y:-p.z))
    const q=map(m.referenceB),cut=map(m.b)
    const dir=unit(sub(map(sub(m.b,m.last)),cut))
    const end=add(cut,mul(dir,Math.min(37,Math.max(5,cut.x-(half*i+7)))))
    const start=map(pt(-radius*.9,0,(drive?1:-1)*g.bbWidth*.32))
    const col=colors[+!drive],seat=seats.find(f=>f.spec.id===key),arm=arms[ids.indexOf(key)]
    // Keep the label off the plug so the stay and hardware angles remain visible.
    const towardCenter=i?(q.y>H/2?-1:1):(drive?-1:1)
    const label=arm?pt(q.x+7,clamp(q.y+towardCenter*Math.max(30,arm.R*view.k+19),43,H-37)):q
    const face=seat&&map(seat.stop)
    const along=seat&&face&&unit(sub(map(add(seat.stop,seat.axis)),face))
    return <g key={key+i} onClick={()=>pick(key)} style={{cursor:'pointer'}}>
      {arm?<path d={linePath((i?arm.profile:arm.plan).map(map),true)} fill="#dce6ee" stroke={steel} strokeWidth="1.2" data-yoke-projection={i?'side':'top'}/>
       :<path d={linePath([start,q])} stroke={steel} opacity=".21" strokeWidth={15*view.k} fill="none"/>}
      <path d={linePath([cut,end])} stroke={col} opacity=".3" strokeWidth={m.odB[i?0:1]*view.k}/>
      <path d={linePath(arm?[q,cut,end]:[start,q,cut,end])} fill="none" stroke={col} strokeDasharray="4 2"/>
      {seat&&<JointBody fit={seat} k={view.k} near={map} top={!i} ink={col}/>}
      {arm&&face&&along&&(seat?.yokeAxis||seat?.spec.axis)&&<path d={linePath([add(face,mul(along,-18)),add(face,mul(along,33))])} fill="none" stroke={green} strokeWidth="1.6" strokeDasharray="6 2" data-plug-axis={key}/>}
      {arm&&<><path d={linePath([q,label])} stroke={col} fill="none"/><circle cx={q.x} cy={q.y} r="2.6" fill={col} stroke="white"/></>}
      <Mark p={label} label={drive?'D':'L'} fill={col} selected={key===id}/>
    </g>
  }))}
  {[t,a].map((p,i)=><text key={i} x={p.x} y={p.y+4} textAnchor="middle" fontWeight={700} fill={steel}>BB</text>)}
  <text x="14" y={H-12} fill={muted}>D drive · L non-drive · {arms.some(Boolean)?'yoke profile':'body schematic'}</text>
  {stock&&seats.some(f=>f.yokeAxis||f.spec.axis)?<g fill={green}>
   <path d={`M${half+14} ${H-16}h25`} stroke={green} strokeDasharray="6 2" strokeWidth="1.6"/>
   <text x={half+45} y={H-12}>Plug axis</text>
   <text x={half+123} y={H-12} fill={muted}>Tinted tube · stay</text>
  </g>:<text x={half+14} y={H-12} fill={muted}>{g.yoke?'Joint position from the BB center':'Enable a yoke to set the joint'}</text>}
 </svg>
}
