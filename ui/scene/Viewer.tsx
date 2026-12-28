import React,{useState,useRef,useLayoutEffect,useEffect,useMemo} from 'react'
import {ZoomIn,ZoomOut,Maximize2,Rotate3d} from 'lucide-react'
import {IconButton} from '../Controls'
import {V} from '../types'
import {O,add,sub,pt,mul,clamp} from '../math'
import {useBox} from '../Stays'
import {Chunk,glScene,software} from './render'
import {Basis,transform,turn,matrix,fromBasis} from './model'

export type Camera={origin:V,basis:Basis,width:number,height:number,depth?:number}
export type Marker={at:V,text:string,ink?:string,dx?:number,dy?:number}
export type Project=(v:V)=>V
export function useProject(camera:Camera,w:number,h:number){
 const [spin,set]=useState({yaw:0,pitch:0,zoom:1,pan:O})
 const drag=useRef<{x:number,y:number,state:typeof spin,pan:boolean}|null>(null)
 const reset=()=>set({yaw:0,pitch:0,zoom:1,pan:O})
 const zoom=(factor:number)=>set(q=>({...q,zoom:clamp(q.zoom*factor,.16,25)}))
 const basis=turn(camera.basis,spin.yaw,spin.pitch)
 const scale=spin.zoom*Math.min(Math.max(20,w-100)/camera.width,Math.max(20,h-85)/camera.height)
 const move=add(mul(basis[0],spin.pan.x/scale),mul(basis[1],-spin.pan.y/scale))
 const center=sub(move,camera.origin)
 const project:Project=(p:V)=>{
   const a=transform(basis,add(p,center))
   return pt(w/2+a.x*scale,h/2-a.y*scale,a.z)
 }
 const handlers={
  onPointerDown:(e:React.PointerEvent<HTMLElement>)=>{
   e.currentTarget.setPointerCapture(e.pointerId)
   drag.current={x:e.clientX,y:e.clientY,state:spin,pan:e.shiftKey||e.button===1||e.button===2}
  },
  onPointerMove:(e:React.PointerEvent<HTMLElement>)=>{
   const d=drag.current
   if(!d)return
   const dx=e.clientX-d.x,dy=e.clientY-d.y,s=d.state
   if(d.pan)set({...s,pan:add(s.pan,pt(dx,dy))})
   else set({...s,yaw:s.yaw+dx*.43,pitch:s.pitch+dy*.43})
  },
  onPointerUp:()=>drag.current=null,
  onLostPointerCapture:()=>drag.current=null,
  onContextMenu:(e:React.MouseEvent)=>e.preventDefault(),
  onDoubleClick:reset
 }
 return {basis,scale,center,project,zoom,reset,handlers,spin,changed:Math.abs(spin.yaw)+Math.abs(spin.pitch)>.03}
}

export function Viewer({gestureCaption,cut,highlight,camera,parts,markers=[],label,overlay,onRotate,orientation,ground=true,onSurface,sync=false}:
 {gestureCaption?:string,cut?:import('./inspection').Cut,highlight?:string,camera:Camera,parts:Chunk[],markers?:Marker[],label:string,sync?:boolean,
  overlay?:(p:Project,w:number,h:number,scale:number,basis:Basis)=>React.ReactNode,onRotate?:(changed:boolean)=>void,orientation:string,ground?:boolean,onSurface?:(origin:V,toward:V)=>void}){
 const {el,w,h}=useBox(),ref=useRef<HTMLCanvasElement>(null)
 const api=useRef<ReturnType<typeof glScene>>(null)
 const [error,setError]=useState(false)
 const [fallback,softwareUsed]=useState(false)
 const view=useProject(camera,w,h)
 const pick=useRef<V|null>(null)
 const gestures=onSurface?{
   onPointerDown:(e:React.PointerEvent<HTMLCanvasElement>)=>{
      pick.current=e.isPrimary&&e.button===0&&!e.shiftKey?pt(e.clientX,e.clientY):null
      view.handlers.onPointerDown(e)
   },
   onPointerMove:(e:React.PointerEvent<HTMLCanvasElement>)=>{
      const first=pick.current
      if(first&&Math.hypot(first.x-e.clientX,first.y-e.clientY)<4)return
      pick.current=null
      view.handlers.onPointerMove(e)
   },
   onPointerUp:(e:React.PointerEvent<HTMLCanvasElement>)=>{
      view.handlers.onPointerUp()
      const first=pick.current
      pick.current=null
      if(!first||Math.hypot(first.x-e.clientX,first.y-e.clientY)>=4)return
      const rect=e.currentTarget.getBoundingClientRect()
      const x=(e.clientX-rect.left)*w/rect.width-w/2,y=h/2-(e.clientY-rect.top)*h/rect.height
      const origin=sub(fromBasis(view.basis,pt(x/view.scale,y/view.scale)),view.center)
      onSurface(origin,view.basis[2])
   },
   onDoubleClick:undefined,
   onLostPointerCapture:()=>{pick.current=null;view.handlers.onLostPointerCapture()}
 }:undefined
 const {project,scale,basis}=view
 const dpi=Math.min(fallback?1:1.85,window.devicePixelRatio||1)
 const mesh=useMemo(()=>({center:O,parts,extent:1}),[parts])
 useEffect(()=>{onRotate?.(view.changed)},[view.changed])
 useLayoutEffect(()=>{view.reset()},[orientation])
 useLayoutEffect(()=>{
   const node=ref.current
   if(!node||!parts.length)return
   try{
     let active=glScene(node,mesh)
     if(!active){active=software(node,mesh);softwareUsed(true)}
     api.current=active;setError(false)
   }catch{setError(true)}
   return ()=>{api.current?.clean();api.current=null}
 },[mesh])
 useLayoutEffect(()=>{
   if(!ref.current||!api.current)return
   const draw=()=>{
    mesh.center=view.center
    try{
     api.current?.draw({cut,highlight,yaw:0,pitch:0,zoom:1,basis:matrix(basis),width:scale*dpi,depth:camera.depth||2000},false)
    }catch{setError(true)}
   }
   if(sync){draw();return}
   const id=requestAnimationFrame(draw)
   return()=>cancelAnimationFrame(id)
 })
 useEffect(()=>{
    const node=ref.current
    if(!node)return
    const wheel=(e:WheelEvent)=>{e.preventDefault();view.zoom(e.deltaY>0?.89:1.12)}
    node.addEventListener('wheel',wheel,{passive:false})
    return()=>node.removeEventListener('wheel',wheel)
 },[])
 return <div className="objectView" ref={el}>
   {ground&&<div className="objectGrid"/>}
   <canvas ref={ref} width={Math.max(1,w*dpi)} height={Math.max(1,h*dpi)} aria-label={label} {...view.handlers} {...gestures}/>
   {!error&&<svg role="presentation" className="objectMarks" viewBox={`0 0 ${Math.max(w,1)} ${Math.max(h,1)}`}>
    {overlay?.(project,w,h,scale,basis)}
    {markers.map((m,k)=>{
       const at=project(m.at),tx=at.x+(m.dx||0),ty=at.y+(m.dy||0)
       const width=15+m.text.length*7.1
       if(tx-width/2<1||ty<9||tx+width/2>=w-1||ty>=h-8)return null
       return <g key={k}>
        <line x1={at.x} y1={at.y} x2={tx} y2={ty} stroke={m.ink||'#1D3F66'} strokeWidth="1"/>
        <circle cx={at.x} cy={at.y} r="3" fill={m.ink||'#1D3F66'} stroke="white"/>
        <rect x={tx-width/2} y={ty-10} width={width} height={21} rx={5} fill={m.ink||'#1D3F66'}/>
        <text x={tx} y={ty+4.3} textAnchor="middle" fontSize="11.75" fontWeight={640} fill="white">{m.text}</text>
       </g>
     })}
   </svg>}
   {error&&<div className="previewUnavailable">Preview unavailable. The measured drawings are available in Export.</div>}
   <div className="orbitButtons">
    <IconButton title="Fit view" icon={Maximize2} onClick={view.reset}/>
    <IconButton title="Enlarge view" icon={ZoomIn} onClick={()=>view.zoom(1.22)}/>
    <IconButton title="Reduce view" icon={ZoomOut} onClick={()=>view.zoom(.82)}/>
   </div>
   <div className="objectCaption"><Rotate3d size={15}/>{onSurface?gestureCaption||'Click to place · drag to orbit · wheel zoom':view.changed?'Rotated · double-click to reset':'Drag to orbit · wheel zoom · Shift + drag to pan'}</div>
 </div>
}

