import React,{useState,useRef,useLayoutEffect,useMemo} from 'react'
import {Crop,MoveUpRight,Square,RectangleHorizontal,Undo2,Scan,ImageOff,Inbox,X,Camera,ImagePlus} from 'lucide-react'
import {fromBase64,rpc} from '../bridge'
import {loadRaster} from '../linkage/traceImage'
import {spec} from './model'
export type ImagePlane=HTMLCanvasElement
type Point={x:number,y:number}
type Tool='Crop'|'Box'|'Arrow'|'Cover'
type Mark={a:Point,b:Point,type:Tool}
type Rect={x:number,y:number,w:number,h:number}
type Layer={rect:Rect,marks:Mark[]}
export type Picture={source:ImagePlane,history:Layer[]}
const all=(source:ImagePlane):Rect=>({x:0,y:0,w:source.width,h:source.height})
export const fresh=(source:ImagePlane):Picture=>({source,history:[{rect:all(source),marks:[]}]})
const rect=({a,b}:Mark)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)})
function plane(w:number,h:number){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)throw Error('Could not prepare an image. Try a smaller snip.')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
 return {canvas,ctx}
}
export async function decode(data:string){
 const source=await createImageBitmap(new Blob([fromBase64(data)],{type:'image/png'}))
 try{
  if(source.width*source.height>32000000||!source.width||!source.height)throw Error('Paste a smaller snip.')
  const {canvas,ctx}=plane(source.width,source.height)
  ctx.drawImage(source,0,0)
  return canvas
 }finally{source.close()}
}
export async function pasteImage(file:File){
 try{return fresh(await loadRaster(file))}
 catch{throw Error('Paste a PNG or JPEG snip at least 64 × 64 pixels and under 16 MB.')}
}
export async function capture(){
 let timeout:number|undefined
 try{
  const timeoutPromise=new Promise<never>((_,reject)=>{timeout=window.setTimeout(()=>reject(Error('Capture timed out. Paste a snip or write a note.')),5500)})
  const source=await decode(await Promise.race([rpc<string>('feedbackCapture'),timeoutPromise]))
  const thumb=plane(64,40)
  thumb.ctx.drawImage(source,0,0,64,40)
  const pixels=new Uint32Array(thumb.ctx.getImageData(0,0,64,40).data.buffer)
  if(pixels.every(x=>x===pixels[0]))throw Error('Blank window capture.')
  return source
 }finally{clearTimeout(timeout)}
}
function mark(ctx:CanvasRenderingContext2D,m:Mark,u:number){
 const {a,b}=m,{x,y,w,h}=rect(m)
 if(m.type==='Cover'){
   ctx.fillStyle='#161d29'
   ctx.fillRect(x,y,w,h);return
 }
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round'
 ctx.beginPath()
 if(m.type==='Arrow'){
   const t=Math.atan2(b.y-a.y,b.x-a.x),r=Math.min(13*u,Math.hypot(b.x-a.x,b.y-a.y)*.52)
   ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
   for(const d of [-.5,.5]){ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-r*Math.cos(t+d),b.y-r*Math.sin(t+d))}
 }else ctx.roundRect(x,y,w,h,Math.min(6*u,w/2,h/2))
 ctx.strokeStyle='white';ctx.lineWidth=5*u;ctx.stroke()
 ctx.strokeStyle='#e04a14';ctx.lineWidth=3*u;ctx.stroke();ctx.restore()
}
function paint(canvas:ImagePlane,source:ImagePlane,layer:Layer,temp?:Mark,selection=false){
 const {x,y,w,h}=layer.rect
 if(canvas.width!==w)canvas.width=w
 if(canvas.height!==h)canvas.height=h
 const ctx=canvas.getContext('2d',{alpha:false})!
 ctx.save();ctx.drawImage(source,x,y,w,h,0,0,w,h);ctx.translate(-x,-y)
 const u=Math.max(1,Math.max(w,h)/700)
 const marks=temp&&temp.type!=='Crop'?[...layer.marks,temp]:layer.marks
 for(const m of marks)if(m.type!=='Cover')mark(ctx,m,u)
 // Redaction always comes last. No layer or source coordinates enter the saved image.
 for(const m of marks)if(m.type==='Cover')mark(ctx,m,u)
 if(selection||temp?.type==='Crop'){
  ctx.fillStyle='#111c3080';ctx.beginPath();ctx.rect(x,y,w,h)
  if(temp){const r=rect(temp);ctx.rect(r.x,r.y,r.w,r.h)}
  ctx.fill('evenodd')
  if(temp){
   const r=rect(temp)
   ctx.strokeStyle='#fff';ctx.lineWidth=2*u;ctx.strokeRect(r.x,r.y,r.w,r.h)
   ctx.strokeStyle='#de541c';ctx.lineWidth=u;ctx.strokeRect(r.x,r.y,r.w,r.h)
  }
 }
 ctx.restore()
}
export function flatten(picture:Picture):string{
 const layer=picture.history.at(-1)!,{w,h}=layer.rect
 const {canvas}=plane(w,h)
 paint(canvas,picture.source,layer)
 let scale=Math.min(1,2600/Math.max(w,h),Math.sqrt(spec.maxPixels/(w*h)))
 for(let i=0;i<9;i++,scale*=.8){
  const out=plane(Math.max(8,Math.floor(w*scale)),Math.max(8,Math.floor(h*scale)))
  out.ctx.imageSmoothingQuality='high'
  out.ctx.drawImage(canvas,0,0,out.canvas.width,out.canvas.height)
  const url=out.canvas.toDataURL('image/png')
  if(!url.startsWith('data:image/png;base64,'))break
  const png=url.slice(url.indexOf(',')+1)
  if(png.length<=spec.maxBytes*1.25)return png
 }
 throw Error('Crop a smaller area or choose Text only.')
}
function Draw({source,layer,tool,select,apply,alert}:{source:ImagePlane,layer:Layer,tool:Tool,select?:boolean,apply:(m:Mark)=>void,alert:(s:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),drag=useRef<(Mark&{pointer:number})|null>(null)
 useLayoutEffect(()=>{drag.current=null;paint(canvas.current!,source,layer,undefined,select)},[source,layer,tool,select])
 const point=(e:React.PointerEvent<HTMLCanvasElement>)=>{
  const box=e.currentTarget.getBoundingClientRect(),c=layer.rect
  const ratio=(t:number)=>Math.max(0,Math.min(1,t))
  return {x:Math.round(c.x+ratio((e.clientX-box.left)/box.width)*c.w),y:Math.round(c.y+ratio((e.clientY-box.top)/box.height)*c.h)}
 }
 const finish=(e:React.PointerEvent<HTMLCanvasElement>,cancel=false)=>{
  const m=drag.current
  if(!m||m.pointer!==e.pointerId)return
  m.b=point(e);drag.current=null
  const {w,h}=rect(m)
  if(cancel||(tool==='Crop'?(w<12||h<12):tool==='Arrow'?w+h<6:w<2||h<2)){
   paint(e.currentTarget,source,layer,undefined,select)
   if(!cancel)alert(tool==='Crop'?'Drag a larger area or use the whole view.':'Drag across the picture to add a mark.')
   return
  }
  alert('');apply(m)
 }
 return <canvas className="fbCanvas" ref={canvas} aria-label={select?'Capture an area of Velodraft':tool+' on screenshot'}
  onPointerDown={e=>{if(e.button!==0||drag.current)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const p=point(e);drag.current={type:tool,a:p,b:p,pointer:e.pointerId}}}
  onPointerMove={e=>{const d=drag.current;if(d?.pointer===e.pointerId){d.b=point(e);paint(e.currentTarget,source,layer,d,select)}}}
  onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)}/>
}
export function Snip({source,apply,close,openList,newNote,onError}:{source:ImagePlane,apply:(p:Picture|undefined,clip?:DOMRect)=>void,close:()=>void,openList:()=>void,newNote:boolean,onError:(s:string)=>void}){
 const [warn,setWarn]=useState('')
 const layer=useMemo(()=>({rect:all(source),marks:[]}),[source])
 const [active,setActive]=useState(false)
 const cut=(m:Mark)=>{
  try{
   const {x,y,w,h}=rect(m)
   const {canvas,ctx}=plane(w,h)
   ctx.drawImage(source,x,y,w,h,0,0,w,h)
   apply(fresh(canvas),new DOMRect(x/source.width*innerWidth,y/source.height*innerHeight,w/source.width*innerWidth,h/source.height*innerHeight))
  }catch{onError('Paste a smaller area or leave a text note.')}
 }
 return <div className="fbSnip" onPointerDownCapture={e=>{if((e.target as Element).tagName==='CANVAS')setActive(true)}}
  onPointerUpCapture={()=>setActive(false)} onPointerCancelCapture={()=>setActive(false)}>
   <Draw source={source} layer={layer} tool="Crop" apply={cut} select alert={setWarn}/>
   {!active&&<div className="fbSnipBar">
    <strong><Scan size={18}/>Drag to capture</strong>
    <button onClick={()=>apply(fresh(source))}>Whole view</button>
    <button onClick={()=>apply(undefined)}><ImageOff size={15}/>Text only</button>
    {newNote&&<button onClick={openList}><Inbox size={15}/>My feedback</button>}
    <button onClick={close}><X size={15}/>Cancel</button>
    {warn&&<span className="fbWarn">{warn}</span>}
   </div>}
 </div>
}
const tools=[['Crop',Crop],['Box',Square],['Arrow',MoveUpRight],['Cover',RectangleHorizontal]] as const
export function Markup({photo,change,retake,file}:{photo?:Picture,change:(v?:Picture)=>void,retake:()=>void,file:(f:File)=>void}){
 const [tool,setTool]=useState<Tool>('Box'),[warn,setWarn]=useState('')
 const layer=photo?.history.at(-1)
 const input=useRef<HTMLInputElement>(null)
 const apply=(m:Mark)=>{
   if(!photo||!layer)return
   if(photo.history.length>=80){setWarn('Up to 79 marks. Undo a mark or capture a new area.');return}
   const next=m.type==='Crop'?{...layer,rect:rect(m)}:{...layer,marks:[...layer.marks,m]}
   change({...photo,history:[...photo.history,next]})
   if(m.type==='Crop')setTool('Box')
 }
 return <div className="fbMedia">
  <div className="fbRow fbMediaTop"><b>{photo?'Selected area':'No screenshot'}</b><span className="grow"/>
   <input hidden type="file" accept="image/png,image/jpeg,image/bmp" ref={input} onChange={e=>{const f=e.target.files?.[0];if(f)file(f);e.target.value=''}}/>
   <button type="button" onClick={()=>input.current?.click()}><ImagePlus size={14}/>Attach</button>
   <button type="button" onClick={retake}><Camera size={14}/>{photo?'Retake':'Capture'}</button>
   {photo&&<button onClick={()=>{setWarn('');change()}}><ImageOff size={14}/>Text only</button>}
  </div>
  {!photo?<div className="fbPaste">Paste a snip with <b>Ctrl+V</b> or leave a text note.</div>:layer&&<>
   <div className="fbPicRow">
    <div className="fbCanvasBox"><Draw source={photo.source} layer={layer} tool={tool} apply={apply} alert={setWarn}/></div>
    <div className="fbToolbox">
     {tools.map(([k,Icon])=><button key={k} type="button" aria-pressed={k===tool} onClick={()=>{setTool(k);setWarn('')}}><Icon size={15}/>{k}</button>)}
     <button disabled={photo.history.length<2} onClick={()=>{setWarn('');change({...photo,history:photo.history.slice(0,-1)})}}><Undo2 size={15}/>Undo</button>
    </div>
   </div>
   <div className="fbHint">{warn||({Cover:'Drag a solid block over anything private. Covered pixels stay hidden in the final image.',Box:'Drag around the problem. Cover any names or dimensions you want to keep private.',Crop:'Drag to keep a smaller area. Undo restores your previous crop.',Arrow:'Drag toward the detail. The arrow points where you release.'})[tool]}</div>
  </>}
 </div>
}
