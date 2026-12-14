import React,{useEffect,useLayoutEffect,useId,useMemo,useRef,useState} from 'react'
import type {Pair,Report} from './model'
import {val} from './model'
import {clamp} from '../math'
import {compareFields} from './compare'
import {TraceSetup,Chart,pixelAt,valueAt,axisAt,tickNames} from './trace'

type Props={image:HTMLCanvasElement,chart?:Chart,setup:TraceSetup,step:number,report:Report,overlay:boolean,full:boolean,
  put:(p:Pair)=>void,undo:()=>void,selected?:number}
const pct=(value:number,max:number)=>value*100/max+'%'
function Magnifier({image,cursor:[x,y]}:{image:HTMLCanvasElement,cursor:Pair}){
 const at=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const g=at.current?.getContext('2d')
   if(!g)return
   g.imageSmoothingEnabled=false
   g.fillStyle='#eef1f5';g.fillRect(0,0,144,144)
   g.drawImage(image,x-12,y-12,24,24,0,0,144,144)
   for(const pen of [3,1.5]){
     g.lineWidth=pen;g.strokeStyle=pen===3?'#fff':'#b63c15'
     g.beginPath()
     for(const [a,b] of [[0,68],[76,144]]){
       g.moveTo(a,72);g.lineTo(b,72);g.moveTo(72,a);g.lineTo(72,b)
     }
     g.stroke()
   }
 },[image,x,y])
 return <canvas className="trLens" ref={at} width="144" height="144" style={x<image.width/2?{right:10}:{left:10}}/>
}

export function TracePlot({image,chart,setup,step,report:r,overlay,full,put,undo,selected}:Props){
 const host=useRef<HTMLDivElement>(null),pad=useRef<HTMLDivElement>(null)
 const clip=useId().replaceAll(':','')
 const [cursor,aim]=useState<Pair>()
 const {width:w,height:h}=image
 useLayoutEffect(()=>{
   const parent=host.current!
   parent.replaceChildren(image)
   return ()=>image.remove()
 },[image])
 useEffect(()=>{aim(undefined)},[image])
 const field=compareFields[setup.channel]
 const path=useMemo(()=>{
   if(!overlay||!chart)return ''
   let d='',pen=false
   for(const q of r.rows){
     const y=field.read(q)
     if(y==null||!Number.isFinite(y)){pen=false;continue}
     const x=axisAt(q,r,setup.axis)
     d+=(pen?'L':'M')+pixelAt(chart.x,x)+' '+pixelAt(chart.y,y)
     pen=true
   }
   return d
 },[r,setup.axis,field,overlay,chart])
 const move=(e:React.MouseEvent):Pair=>{
    const box=pad.current!.getBoundingClientRect()
    return [clamp((e.clientX-box.left)*w/box.width,0,w),clamp((e.clientY-box.top)*h/box.height,0,h)]
 }
 const key=(e:React.KeyboardEvent)=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
     e.preventDefault();e.stopPropagation();if(!e.shiftKey)undo();return
   }
   if(e.ctrlKey||e.metaKey||e.altKey)return
   const [x,y]=cursor||[w/2,h/2],n=e.shiftKey ? .1 : 1
   const arrows:Record<string,Pair>={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}
   if(Object.hasOwn(arrows,e.key)){
      const [dx,dy]=arrows[e.key]
      e.preventDefault();e.stopPropagation();aim([clamp(x+dx,0,w),clamp(y+dy,0,h)])
   }else if(e.key==='Enter'||e.key===' '){
      e.preventDefault();e.stopPropagation();put([x,y])
   }else if(e.key==='Escape'){aim(undefined)}
 }
 const tint=step===2||step===3?'#14618f':'#bc4b17'
 return <>
  <div className={'trFrame'+(full?' trFull':'')}>
    <div className="trPlot" data-testid="chart-image" tabIndex={0} ref={pad} role="group" aria-label="Chart, arrow keys to aim, Enter to mark"
      style={{width:full?w:`min(100%,${Math.min(1560,640*w/h)}px,${51*w/h}vh)`,aspectRatio:w+'/'+h}}
      onPointerMove={e=>aim(move(e))} onPointerLeave={()=>aim(undefined)} onBlur={()=>aim(undefined)}
      onFocus={e=>{if(e.target===pad.current)aim(p=>p||[w/2,h/2])}} onKeyDown={key}
      onClick={e=>{const p=move(e);aim(p);put(p)}}>
      <div className="trSource" ref={host}/>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        {chart&&<clipPath id={clip}><rect x={Math.min(chart.x.a,chart.x.b)} y={Math.min(chart.y.a,chart.y.b)}
           width={Math.abs(chart.x.b-chart.x.a)} height={Math.abs(chart.y.b-chart.y.a)}/></clipPath>}
        {path&&<g clipPath={`url(#${clip})`} data-model={setup.channel}>
            <path d={path} stroke="#fff" strokeWidth={4} fill="none" opacity=".76"/>
            <path d={path} stroke="#b6441e" strokeWidth={2.4} fill="none" strokeDasharray="8 3"/>
        </g>}
        {setup.ticks.map(({at},i)=>at==null?null:<path key={i} d={i<2?'M'+at+' 0 V'+h:'M0 '+at+' H'+w}
           stroke={i<2?'#bc4b17':'#14618f'} opacity={i===step?1:.76} strokeDasharray={i===step?'':'6 4'} strokeWidth={i===step?2:1.3}/>)}
        {cursor&&<g>
         <path d={'M0 '+cursor[1]+' H'+w+' M'+cursor[0]+' 0 V'+h} stroke="white" strokeWidth={2.6}/>
         <path d={'M0 '+cursor[1]+' H'+w+' M'+cursor[0]+' 0 V'+h} stroke={tint} strokeWidth={1.2}/>
        </g>}
      </svg>
      {setup.ticks.map(({at},i)=>at==null?null:<span key={i} className={'trTickTag '+(i<2?'xTag':'yTag')} style={i<2?{left:pct(at,w)}:{top:pct(at,h)}}>{tickNames[i]}</span>)}
      {setup.dots.map(([x,y],i)=><span key={i} data-dot={i} className={'trDot'+(selected===i?' trDotActive':'')}
         style={{left:pct(x,w),top:pct(y,h)}}/>)}
      {cursor&&!full&&<Magnifier image={image} cursor={cursor}/>}
    </div>
  </div>
  <div className="trCursor">
    <span>{cursor?chart?'X '+val(valueAt(chart.x,cursor[0]),3)+'    Y '+val(valueAt(chart.y,cursor[1]),3):'X '+val(cursor[0],1)+'    Y '+val(cursor[1],1)+' px':w+' × '+h+' px'}</span>
    <span>Arrows move 1 px · Shift for 0.1 px · Enter marks a point</span>
  </div>
 </>
}
