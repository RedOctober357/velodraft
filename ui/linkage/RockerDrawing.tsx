import React,{useId} from 'react'
import type {Pair} from './model'
import {val} from './model'
import {compact} from '../math'
import {Plate,Hole,Side,View,profileBounds,outerRim,windowRim,screenPath,oriented,plateHeight,plateWidth,sideName,inView,stackColors,stackParts,BlockKind} from './plates'

// The rendered SVG, the packet and the CAD file share face coordinates.
// SVG screen Y grows down, the part coordinates and DXF grow up.
export function FaceDrawing({plate:p,side,view,selected,select,corner}:{corner?:ReturnType<typeof windowRim>[number],plate:Plate,side:Side,view:View,selected:string,select:(s:string)=>void}){
 const id=useId().replaceAll(':','')
 const w=734,h=354,b=profileBounds(p,side,view)
 const k=Math.min((w-168)/plateWidth(p),(h-108)/plateHeight(p))
 const dx=w/2-k*(b.left+b.right)/2,dy=h/2+k*(b.top+b.bottom)/2
 const center=(h:Hole)=>oriented(h.local,side,view)
 const pos=(q:Pair):Pair=>[dx+k*q[0],dy-k*q[1]]
 const points=p.holes.map(v=>pos(center(v)))
 const viewName=sideName(side)+' '+view+' face'
 const data=(h:Hole)=>h.id+' · '+(h.bearing?'Bearing seat':'Eye bolt')+' Ø'+compact(h.diameter)+' mm'
 return <svg className="rpFace" viewBox={`0 0 ${w} ${h}`} data-side={side} data-face={view} role="group" aria-label={viewName+' · rocker face in mm'}>
  <defs>
   <pattern id={id+'grid'} patternUnits="userSpaceOnUse" width="18" height="18" x={dx} y={dy}><circle cx="9" cy="9" r=".85" fill="#c7d2dc"/></pattern>
   <linearGradient id={id+'fill'} x1="0" y1="0" x2=".35" y2="1"><stop stopColor="#d7e5ef"/><stop offset="1" stopColor="#eef4f9"/></linearGradient>
  </defs>
  <rect x="0" y="0" width={w} height={h} fill={`url(#${id}grid)`}/>
  <g transform={`translate(${dx} ${dy}) scale(${k})`}>
   <path data-part={p.key} data-window={p.window?'through':undefined} d={screenPath(outerRim(p,side,view))+screenPath(windowRim(p,side,view))} fillRule="evenodd" stroke="#2f485f" fill={`url(#${id}fill)`} strokeWidth={1.9/k}/>
   {corner&&<g data-corner={corner.id} stroke="#b6441e" strokeWidth={1.5/k} fill="none">
     <circle cx={corner.center[0]} cy={-corner.center[1]} r={corner.r} strokeDasharray={3/k+' '+3/k}/>
     <circle cx={corner.center[0]} cy={-corner.center[1]} r={2.4/k} fill="#b6441e"/>
     <path d={`M${corner.a[0]} ${-corner.a[1]} A${corner.r} ${corner.r} 0 0 0 ${corner.b[0]} ${-corner.b[1]}`} strokeWidth={3.8/k} strokeLinecap="round"/>
   </g>}
  </g>
  <polygon points={points.map(q=>q.join(',')).join(' ')} fill="none" stroke="#6182a0" strokeDasharray="8 3 1 3"/>
  {points.map(([x,y],i)=>{
     const [u,v]=points[(i+1)%3],[a,c]=points[(i+2)%3]
     const len=Math.hypot(u-x,v-y)
     if(len<56)return null
     const xx=(u-x)/len,yy=(v-y)/len,sgn=(xx*(c-y)-yy*(a-x))>0?-1:1
     const ang=Math.atan2(yy,xx)*180/Math.PI
     const turn=Math.abs(xx)<.33?-ang:ang>90||ang< -90?180:0
     const rad=p.radius*k,t=(rad+24)*sgn,d=sgn*(rad+4)
     const label=val(p.ties[i].length,2)
     return <g key={i} transform={`translate(${x} ${y}) rotate(${ang})`}>
      <path d={`M0 ${d} V${t+sgn*5} M${len} ${d} V${t+sgn*5} M0 ${t} H${len}`} stroke="#5884af"/>
      <g fill="#4375aa" transform={`translate(0 ${t})`}>
       <path d={`M0 0 l8 -3 v6 z M${len} 0 l-8 -3 v6 z`}/>
       <g transform={`translate(${len/2} 0) rotate(${turn})`}>
        <rect x="-29" y="-10" width="58" height="20" rx="5" fill="white"/>
        <text textAnchor="middle" y="4.5" fill="#244d76" fontSize="13" fontWeight="650">{label}</text>
       </g>
      </g>
     </g>
  })}
  {p.holes.map((q,i)=>{
    const [x,y]=points[i],r=q.diameter*k/2,on=q.id===selected
    const ink=on?'#ad441b':'#314960',paper=inView(q,view)
    // Place the key just outside the tangent arc so even a small bolt bore
    // stays visible. The bisector follows the same corner after a face flip.
    const bearing=(q:Pair)=>Math.atan2(y-q[1],x-q[0])
    const t1=bearing(points[(i+1)%3]),t2=bearing(points[(i+2)%3])
    const t=t1+Math.atan2(Math.sin(t2-t1),Math.cos(t2-t1))/2
    const cos=Math.cos(t),sin=Math.sin(t),tag=p.radius*k+18,lead=Math.max(4,r+2)
    return <g key={q.id} data-pivot={q.id} role="button" tabIndex={0} aria-label={data(q)} aria-pressed={on}
     onClick={()=>select(q.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(q.id)}}}
     transform={`translate(${x} ${y})`} className="rpTouch">
      <title>{data(q)}</title>
      <path d={`M0 0 L${tag*cos} ${tag*sin}`} stroke="transparent" strokeWidth="23" strokeLinecap="round"/>
      <circle r={Math.max(18,r+6)} fill="transparent"/>
      {on&&<circle r={Math.max(13,r+5)} fill="none" stroke="#f2aa88" strokeWidth="3"/>}
      {q.face!=='through'&&<circle r={r} fill={paper?(on?'#f7ba95':'#afc4d6'):'none'} strokeDasharray={paper?'':'4 3'} stroke={ink} strokeWidth={1.5}/>}
      <circle r={Math.max(0,q.through*k/2)} fill="white" stroke={ink} strokeWidth={1.45}/>
      <path stroke={ink} opacity=".7" d={`M${-r-5} 0 H${r+5} M0 ${-r-5} V${r+5}`}/>
      <path d={`M${lead*cos} ${lead*sin} L${tag*cos} ${tag*sin}`} stroke={ink} strokeWidth="1.15"/>
      <g transform={`translate(${tag*cos} ${tag*sin})`}>
       <circle r="11" fill={ink}/>
       <text x="0" y="4.6" fontSize="13" textAnchor="middle" fontWeight="700" fill="#fff">{q.id}</text>
      </g>
    </g>
  })}
  <g transform="translate(19 18)">
   <text fontSize="11" fontWeight="600" fill="#536981">{p.key[0]} → {p.key[1]} · {viewName}</text>
  </g>
  <g transform={`translate(${w-96} ${h-22})`}>
   <path stroke="#237767" fill="none" strokeWidth="1.35" d="M0 0 V-22 m-3 4 l3 -4 3 4 M0 0 H32 l-4 -3 m4 3 l-4 3"/>
   <text x="38" y="4" fontSize="12" fill="#237767" fontWeight="650">+X</text><text x="-8" y="-22" fontSize="12" fill="#237767" textAnchor="end" fontWeight="650">+Y</text>
  </g>
 </svg>
}

export function StackDrawing({plate:p,hole:h}:{plate:Plate,hole:Hole}){
 const {blocks,reach}=stackParts(p,h)
 const range=Math.max(...blocks.map(b=>b.r1),p.radius)
 const w=678,mid=339,cy=101,k=Math.min(596/(reach*2+3),118/(2*range))
 const x=(z:number)=>mid+z*k
 const label=(i:0|1)=>{
   if(h.stack)return h.stack.spacer[i]
   return p.eye?.boss??0
 }
 return <div className="rpCross">
  <svg viewBox="0 0 678 201" role="img" aria-label={h.id+' axial section seen from the rear. Non-drive on left, drive on right.'}>
   <g fill="#3a536d" fontWeight="650" fontSize="12.5">
    <text x="12" y="17">Non-drive</text><text x="666" y="17" textAnchor="end">Drive</text>
    <text x={mid} y="17" textAnchor="middle" fill="#698096" fontWeight="530">Bike center</text>
   </g>
   {blocks.map((b,i)=>{
    const width=(b.z1-b.z0)*k,height=(b.r1-b.r0)*k
    const box=(start:number,m=1)=><rect x={x(b.z0)} y={start} width={width} height={height*m} fill={stackColors[b.kind]} stroke="#405970" strokeWidth=".95"/>
    return <g key={i} data-stack={b.kind} data-z={b.z0.toFixed(3)}>
      <title>{b.kind} · {val(b.z1-b.z0,2)} mm</title>
      {b.r0===0?box(cy-b.r1*k,2):<>{box(cy-b.r1*k)}{box(cy+b.r0*k)}</>}
    </g>
   })}
   <path d={`M${mid} 24 V174 M16 ${cy} H662`} stroke="#75899a" strokeWidth="1" strokeDasharray="7 4 1 4" fill="none"/>
   {([1,0] as const).map(j=>{
    const dir=j===0?1:-1,q=h.stack
    const edge=q?(q.join==='inboard'?q.raceIn:q.raceOut):p.gap/2
    const d=label(j),t=x((edge+(q?.join==='outboard'?1:-1)*d/2)*dir)
    const pos=j===0?562:116,ink=d<0?'#b73015':'#96401c'
    return <g key={j}>
     <path d={`M${t} ${cy+((h.bearing?.bearing.id??h.through)/2+.7)*k} V163 L${pos} 177`} stroke={ink} fill="none" strokeWidth="1.1"/>
     <text x={pos} y="193" textAnchor="middle" fill={ink} fontWeight="640" fontSize="13">
      {d<0?'Overlap':q?'Spacer':'Stand-off'} {val(Math.abs(d),2)} mm</text>
    </g>
   })}
   <text x={mid} y="193" fill="#364b63" textAnchor="middle" fontSize="12" fontWeight="580">{compact(p.gap)} mm inside</text>
  </svg>
  <div className="rpLegend">{(['plate',h.stack?'bearing':'eye','spacer',...(h.bearing?.extension?['projection']:[]),...(h.stack?['support']:[]),...(['cap','head','receiver','shim'] as BlockKind[]).filter(k=>blocks.some(b=>b.kind===k))] as BlockKind[]).map(k=><span key={k}><i style={{backgroundColor:stackColors[k]}}/>{k==='support'?h.stack?.boss?'Boss':'Lug':k==='eye'?'Shock':k[0].toUpperCase()+k.slice(1)}</span>)}</div>
 </div>
}
