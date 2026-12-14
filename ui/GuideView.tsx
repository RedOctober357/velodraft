import React,{useEffect,useMemo,useRef,useState} from 'react'
import {RotateCcw,Rotate3d,ZoomIn,ZoomOut,ScanLine,Tag} from 'lucide-react'
import {MeshFile,Pattern,V} from './types'
import {fromBase64} from './bridge'
import {clamp,cos,sin,pt,unit,mul,add,mid,len,sub} from './math'
import {Button,IconButton} from './Controls'
import {useBox} from './Stays'

import {glScene,software,Spin,Mesh} from './scene/render'
const initial:Spin={yaw:26,pitch:23,zoom:1}

type GuideSection=Pick<Pattern,'height'|'breadth'|'end'>
function geometry(files:MeshFile[],p:GuideSection){
 let maxZ=0,minZ=Infinity,r=0
 const parts=files.map((f,index)=>{
   const bytes=fromBase64(f.base64)
   const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
   const count=view.getUint32(80,true)
   const data=new Float32Array(count*18)
   for(let i=0;i<count;i++){
    let at=84+i*50
    for(let j=0;j<3;j++){
     let base=i*18+j*6
     for(let k=0;k<3;k++){data[base+k]=view.getFloat32(at+12+j*12+k*4,true);data[base+k+3]=view.getFloat32(at+k*4,true)}
     maxZ=Math.max(maxZ,data[base+2]);minZ=Math.min(minZ,data[base+2])
     r=Math.max(r,Math.hypot(data[base],data[base+1]))
    }
   }
   const shift=files.length>1?mul(unit(pt((p.end==='B'?-1:1)*p.height,p.breadth)),(index?-1:1)*Math.min(12,r*.35)):pt(0,0)
   return {data,shift,ink:index?[.28,.48,.68]:[.30,.59,.93]}
 })
 return {parts,center:pt(0,0,-(maxZ+minZ)/2),extent:Math.hypot(r,(maxZ-minZ)/2)}
}
export function GuideView({files,pattern,stamp}:{files:MeshFile[],pattern:GuideSection,stamp:string}){
 const [reading,read]=useState(false)
 const centerId=()=>{
    const yaw=files.length===2?(pattern.end==='B'?-45:45):36
    set({yaw,pitch:0,zoom:1.13})
    separate(false)
    read(true)
 }
 const {el,w,h}=useBox()
 const [spin,set]=useState(initial),[spread,separate]=useState(true),[failed,fail]=useState(false)
 const ref=useRef<HTMLCanvasElement>(null),current=useRef<ReturnType<typeof glScene>>(null)
 const drag=useRef<{x:number,y:number,spin:Spin}|null>(null)
 const mesh=useMemo(()=>geometry(files,pattern),[files,pattern])
 const dpi=Math.min(2,window.devicePixelRatio||1)
 useEffect(()=>{
   if(!ref.current)return
   try{current.current=glScene(ref.current,mesh)??software(ref.current,mesh);fail(false)}
   catch{fail(true)}
   return()=>{current.current?.clean();current.current=null}
 },[mesh])
 useEffect(()=>{
  // Lay the sleeve on its side with the print bed on the left. Keep the
  // same rotation basis as the STL viewer, then roll the view clockwise.
  const a=sin(spin.yaw),b=cos(spin.yaw),c=cos(spin.pitch),d=sin(spin.pitch)
  const view=reading?{...spin,basis:[a*d,-b,-a*c,b*d,a,-b*c,c,0,d]}:spin
  const id=requestAnimationFrame(()=>{try{current.current?.draw(view,spread)}catch{fail(true)}})
  return()=>cancelAnimationFrame(id)
 },[w,h,dpi,spin,mesh,spread,reading])
 const zoom=(factor:number)=>set(s=>({...s,zoom:clamp(s.zoom*factor,.3,3.5)}))
 return <div className="meshpreview" ref={el}>
  <canvas ref={ref} width={Math.max(1,w*dpi)} height={Math.max(1,h*dpi)} aria-label="Rotate STL preview"
   onWheel={e=>zoom(e.deltaY>0?.91:1.1)}
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,spin}}}
   onPointerMove={e=>{const d=drag.current;if(!d)return;set({...d.spin,yaw:d.spin.yaw+(e.clientX-d.x)*.56,pitch:clamp(d.spin.pitch+(e.clientY-d.y)*.52,-90,90)})}}
   onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onDoubleClick={()=>{set(initial);read(false)}}/>
  {failed&&<div className="previewUnavailable">This display cannot show the STL. The guide is ready to save.</div>}
  <div className="meshnav">
    <IconButton title="Reset guide view" icon={RotateCcw} onClick={()=>{set(initial);read(false)}}/>
    <IconButton title="Zoom in on guide" icon={ZoomIn} onClick={()=>zoom(1.18)}/>
    <IconButton title="Zoom out of guide" icon={ZoomOut} onClick={()=>zoom(.85)}/>
    <IconButton title="Look into shaped end" icon={ScanLine} onClick={()=>{set({yaw:0,pitch:90,zoom:1});read(false)}}/>
    {stamp&&<IconButton title="Read raised ID" icon={Tag} onClick={centerId}/>}
  </div>
  {files.length>1&&<Button className="spreadtoggle" icon={Rotate3d} onClick={()=>separate(!spread)}>{spread?'Join halves':'Separate halves'}</Button>}
  <div className="dragcaption"><Rotate3d size={16}/> {reading?'Flat back on the left · '+stamp:'Drag to rotate · scroll to zoom'}</div>
 </div>
}

