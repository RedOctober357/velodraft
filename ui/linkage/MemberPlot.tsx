import React,{useLayoutEffect,useMemo,useRef,useState} from 'react'
import {clamp,compact,linePath,pt,fmt} from '../math'
import type {V} from '../types'
import {Arm,Control,mm} from './members'
import {arrange,axisTitle,guideTicks,inputAt,Plane,sharedRange,tickSpacing} from './memberProfile'

type Move={view:Plane,i:number,point:V,edit:Control}
type Props={m:Arm,other?:Arm,controls:Control[],selected:number,select:(i:number)=>void,change:(i:number,c:Control)=>void}
export function MemberPlot({m,other,controls,selected,select,change}:Props){
 const ref=useRef<SVGSVGElement>(null)
 const [w,resize]=useState(880)
 const [move,drag]=useState<Move>()
 const moving=useRef<Move|undefined>(undefined)
 const {plots,x0,x1}=useMemo(()=>arrange(m),[m])
 const alt=useMemo(()=>other&&arrange(other),[other])
 useLayoutEffect(()=>{
   if(!ref.current)return
   const observer=new ResizeObserver(e=>{const s=e[0]?.contentRect.width;if(s)resize(Math.max(415,Math.round(s)))})
   observer.observe(ref.current)
   return ()=>observer.disconnect()
 },[])
 const l=Math.min(x0,alt?.x0??x0),r=Math.max(x1,alt?.x1??x1)
 const area=plots.map((p,i)=>{
   const a=sharedRange(p,false),b=sharedRange(alt?.plots[i]??p,false)
   const low=Math.min(a.low,b.low),high=Math.max(a.high,b.high)
   return {low,high,h:high-low}
 })
 const scale=Math.min((w-95)/(r-l),185/Math.max(...area.map(a=>a.h)),4)
 const X=(x:number)=>w/2+(x-(l+r)/2)*scale
 const xStep=tickSpacing(66/scale)
 const rowH=area.map(v=>Math.max(91,v.h*scale+38))
 const h=rowH[0]+rowH[1]+77
 const tick=tickSpacing(25/scale)
 const cancel=()=>{moving.current=undefined;drag(undefined)}
 const done=()=>{
   const curr=moving.current
   cancel()
   if(curr)change(curr.i,curr.edit)
 }
 const position=(e:React.PointerEvent)=>{
   const root=ref.current!,matrix=root.getScreenCTM()!
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
   return pt(p.x,p.y)
 }
 const marks=(start:number,end:number,gap:number)=>{
   const low=Math.ceil(start/gap)*gap
   return Array.from({length:Math.min(120,Math.max(0,Math.floor((end-low+.001)/gap)+1))},(_,i)=>low+i*gap)
 }
 const theme=m.side==='Drive'?'#145ca9':'#08776f'
 const color=m.developed==null?'#a63027':theme
 const guides=other?'#a26a96':'#91a8bf'
 const center=(j:number)=>j===0?0:rowH[0]+30
 const start=X(0),end=X(m.projected)
 return <svg className="maPlot" data-testid="arm-plot" aria-label={m.code+' '+m.side+' in side and outward views'}
   ref={ref} viewBox={`0 0 ${w} ${h}`} onPointerUp={done} onPointerCancel={cancel} onLostPointerCapture={cancel}
   onKeyDown={e=>{if(e.key==='Escape')cancel()}} onPointerMove={e=>{
      const curr=moving.current
      if(!curr)return
      const j=Number(curr.view==='Outward'),mid=area[j],point=position(e)
      const y0=center(j)+28+rowH[j]/2
      const q=pt((point.x-X(0))/scale,(y0-point.y)/scale+(mid.high+mid.low)/2)
      const edit=inputAt(m,controls,curr.i,curr.view,q)
      moving.current={...curr,point,edit}
      drag(moving.current)
   }}>
   {plots.map((p,j)=>{
     const t=center(j),top=t+28,bottom=top+rowH[j],y0=(top+bottom)/2
     const Y=(y:number)=>y0-(y-(area[j].low+area[j].high)/2)*scale
     const plot=(q:V)=>pt(X(q.x),Y(q.y))
     const axis=plot(p.ends[0]),last=plot(p.ends[1])
     const all=[axis,...p.controls.map(plot),last]
     const dy=rowH[j]/(2*scale),cy=(area[j].low+area[j].high)/2
     const shown=alt?.plots[j]
     return <g key={p.view} data-plane={p.view} strokeLinecap="round" strokeLinejoin="round">
       <text x={4} y={t+16} fill="#213651" fontWeight="640" fontSize={13}>{axisTitle(p.view)}</text>
       <text x={w-5} y={t+16} textAnchor="end" fill="#51637a" fontSize={11.5}>{j===0?'Rise + up':'Out + away from frame'}</text>
       <rect x={40} width={w-49} y={top} height={rowH[j]} rx={6} fill="#f7f9fc" stroke="#e0e6ed"/>
       {marks(cy-dy,cy+dy,tick).map(n=><g key={'y'+n}>
         <line x1={40} x2={w-9} y1={Y(n)} y2={Y(n)} stroke={n?'#e2e8f0':'#a6b7ca'} strokeDasharray={n?undefined:'4 4'}/>
         <text x={33} y={Y(n)+4} textAnchor="end" fill="#56677f" fontSize={11}>{compact(n,1)}</text>
       </g>)}
       {marks(0,m.projected,xStep).map(n=><g key={'x'+n}>
         <line x1={X(n)} x2={X(n)} y1={top} y2={bottom} stroke="#e2e8f0"/>
         {j===1&&(X(n)<end-46||n===0)&&<text x={X(n)} y={bottom+15} textAnchor="middle" fill="#526980" fontSize={11}>{compact(n,1)}</text>}
       </g>)}
       {j===1&&<text x={Math.min(end,w-31)} y={bottom+15} fontSize={11} textAnchor="middle" fontWeight="650" fill="#274563">{fmt(m.projected,2)}</text>}
       {[start,end].map((v,i)=><path key={i} d={`M${v} ${top}V${bottom}`} fill="none" stroke="#90a4c1" strokeDasharray="3 3"/>)}
       {p.targets.map((a,i)=>a&&<g key={i} stroke="#647d92" fill="#e0e9f1" strokeWidth={1.3}>
         {j?<path d={linePath(a.corners.map(plot),true)}/>:<circle cx={X(a.axis)} cy={Y(a.y)} r={a.rad*scale}/>}
       </g>)}
       {p.edges.length===2&&<path d={linePath([...p.edges[0],...p.edges[1].slice().reverse()].map(plot),true)} fill={color} opacity={.12}/>}
       {p.edges.map((a,i)=><path key={i} d={linePath(a.map(plot))} fill="none" stroke={color} strokeWidth={1.55}/>)}
       <path d={linePath(p.chain.map(plot))} stroke={color} strokeWidth={1.25} strokeDasharray="5 3" fill="none"/>
       {p.strips.map((band,i)=><path key={i} d={linePath(band.map(plot))} fill="none" stroke="#315679" strokeWidth={1.25}/>)}
       {shown&&<g stroke={guides} fill="none" strokeWidth={1.3} strokeDasharray="5 3">
          {shown.edges.map((a,i)=><path key={i} d={linePath(a.map(plot))}/>)}
          <path d={linePath(shown.chain.map(plot))}/>
       </g>}
       {p.tangents.map(([a,b],i)=>{
          const k=p.controls[i]
          return <g key={i} stroke={i===selected?'#c14314':'#7c675e'} fill="none" strokeWidth={1.45}>
            <path d={linePath([plot(a),plot(k),plot(b)])} strokeDasharray="3 3"/>
            {[a,b].map((q,h)=><path key={h} d={linePath(guideTicks(plot(q),plot(k),m.od*scale+5))}/>)}
          </g>
       })}
       {p.ends.map((v,i)=>{
         const q=plot(v)
         return <g key={i} transform={`translate(${q.x} ${q.y})`}>
           <circle r={9.2} fill="#253c55" stroke="white" strokeWidth={1.5}/>
           <text y={4} textAnchor="middle" fill="white" fontSize={11.2} fontWeight="660">{m.code[i]}</text>
         </g>
       })}
       {p.controls.map((v,i)=>{
          const point=plot(v),active=selected===i
          const forward=move?.i===i&&move?.view===p.view?move:undefined
          const target=forward?.point??point
          return <g key={i} className="maControl" tabIndex={0} role="button" aria-label={p.view+' bend '+(i+1)}
             onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i)}}}
             onPointerDown={e=>{
               if(e.button!==0||!e.isPrimary)return
               select(i)
               const value={i,view:p.view,point,edit:controls[i]}
               moving.current=value;drag(value)
               e.currentTarget.setPointerCapture(e.pointerId)
             }}>
             {forward&&<path d={linePath([all[i],target,all[i+2]])} stroke="#c45021" strokeWidth={1.4} strokeDasharray="4 3" fill="none"/>}
             <circle cx={target.x} cy={target.y} r={active?10:8.5} stroke={active?'white':'#b74419'} strokeWidth={1.7} fill={active?'#b74419':'white'}/>
             <text x={target.x} y={target.y+3.75} fill={active?'white':'#b74419'} textAnchor="middle" fontSize={11} fontWeight="700">{i+1}</text>
             <title>Bend {i+1} · {mm(v.x)} along · {mm(v.y)} {j?'from center':'rise'}</title>
          </g>
       })}
     </g>
   })}
   {move&&<g pointerEvents="none" transform={`translate(${clamp(move.point.x-97,0,w-198)} ${clamp(move.point.y-44,1,h-27)})`}>
     <rect width={198} height={25} rx={6} fill="#182d45"/>
     <text x={99} y={17} textAnchor="middle" fill="white" fontSize={12}>
      {compact(move.edit.at,2)}% · {move.view==='Side'?mm(move.edit.rise)+' rise':mm(move.edit.outward)+' out'}
     </text>
   </g>}
 </svg>
}
