import React,{useState,useEffect,useRef} from 'react'
import {Image,RotateCcw,SlidersHorizontal,Check,Trash2,ScanLine,Camera,ZoomIn,ZoomOut,ArrowRight} from 'lucide-react'
import {pt,off,angle,clamp,compact,dist,fmt,len,mid,rot,mul,sub,xy} from './math'
import {Button,IconButton,ModalBox,Segment,NumberBox,Select,Section,Hint,Stat,Switch} from './Controls'
import {useV} from './studio'
import {Overlay,V} from './types'
import {rpc,errorText} from './bridge'
import {alignImage,anchors,pointNames} from './marks'
export function PhotoPane(){
 const v=useV(),{data,prefs,doc,m,p,draw}=v
 const photo=doc.drawing.overlay
 const [remove,ask]=useState(false)
 const load=async()=>{
  try{
   const src=await rpc<string|null>('photo')
   if(!src)return
   const image=new window.Image()
   image.src=src
   await image.decode()
   const width=(m.wheelbase+(v.g.frontDia+v.g.rearDia)/2)*1.08
   const center=mid(p.front,p.rear)
   const overlay:Overlay={src,width,height:width*image.naturalHeight/image.naturalWidth,x:center.x,y:center.y+194,angle:0,visible:true,opacity:.44}
   draw({overlay});ask(false);v.setModal('photo')
  }catch(e){v.problem(e)}
 }
 const change=(n:Partial<Overlay>)=>{if(photo)draw({overlay:{...photo,...n}})}
 return <>
  <Section name="Photo reference">
   <Button icon={Image} kind="primary" onClick={load}>{photo?'Replace image…':'Open image…'}</Button>
   {photo&&<>
    <Switch label="Visible" value={photo.visible} set={visible=>change({visible})}/>
    <Button icon={ScanLine} onClick={()=>v.setModal('photo')}>Calibrate with two points</Button>
    <NumberBox label="Opacity" v={100*photo.opacity} unit="%" min={0} max={100} set={q=>change({opacity:q/100})}/>
    <NumberBox label="Center X" v={photo.x} convert={prefs.unit} set={x=>change({x})}/>
    <NumberBox label="Center Y" v={photo.y} convert={prefs.unit} set={y=>change({y})}/>
    <NumberBox label="Photo width" v={photo.width} convert={prefs.unit} min={1} max={50000} set={width=>change({width,height:photo.height*width/photo.width})}/>
    <NumberBox label="Rotation" v={photo.angle} min={-360} max={360} step={.1} unit="°" set={angle=>change({angle})}/>
    <Button icon={Trash2} kind="quiet" onClick={()=>remove?draw({overlay:null}):ask(true)}>{remove?'Confirm removal':'Remove photo'}</Button>
   </>}
   <Hint>Choose a side-on PNG, JPEG or WebP up to 12 MB. Calibration corrects scale and rotation. Perspective, lens distortion and out-of-plane parts can change apparent dimensions.</Hint>
   <Hint>The image is embedded in this .velo file. Embedded images are omitted from live AI sharing and shop drawings.</Hint>
  </Section>
 </>
}
export function PhotoDialog(){
 const v=useV(),orig=v.doc.drawing.overlay
 const [a,start]=useState<V>(),[b,stop]=useState<V>(),[cursor,move]=useState<V>()
 const [slot,select]=useState('a'),[method,mode]=useState('points')
 const [first,refA]=useState('rear'),[second,refB]=useState('front')
 const [length,setLength]=useState(100),[turn,rotate]=useState(0),[zoom,mag]=useState(1)
 const ref=useRef<HTMLDivElement>(null),mount=useRef<HTMLDivElement>(null)
 const [box,measure]=useState({w:600,h:435})
 useEffect(()=>{
   const el=ref.current
   if(!el)return
   const update=()=>measure({w:el.clientWidth-24,h:el.clientHeight-24})
   const listener=new ResizeObserver(update);listener.observe(el);update()
   return()=>listener.disconnect()
 },[])
 if(!orig)return null
 const input=(e:React.PointerEvent<HTMLDivElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect()
    return pt(clamp((e.clientX-rect.left)/rect.width,0,1),clamp((e.clientY-rect.top)/rect.height,0,1))
 }
 const place=(n:V)=>{
    if(slot==='a'){start(n);select('b')}
    else {stop(n);if(!a)select('a')}
 }
 const points=anchors(v.data).map(n=>[n,pointNames[n]] as const)
 const targetA=xy(v.p[first]),targetB=method==='points'?xy(v.p[second]):off(targetA,Math.cos(turn*Math.PI/180)*length,Math.sin(turn*Math.PI/180)*length)
 const result=a&&b&&dist(a,b)>.002&&dist(targetA,targetB)>.01?alignImage(orig,a,b,targetA,targetB):undefined
 const valid=result&&result.width>=1&&Math.max(result.height,result.width)<50000
 const k=zoom*Math.min(box.w/orig.width,box.h/orig.height)
 const w=orig.width*k,h=orig.height*k
 const marker=(n:V,name:string,c:string)=><div className="photopin" style={{left:n.x*w,top:n.y*h,color:c}}><span>{name}</span></div>
 const plus=(factor:number)=>{
   const old=zoom,next=clamp(old*factor,1,8),view=ref.current
   mag(next)
   if(view)requestAnimationFrame(()=>{view.scrollLeft=(view.scrollLeft+view.clientWidth/2)*next/old-view.clientWidth/2;view.scrollTop=(view.scrollTop+view.clientHeight/2)*next/old-view.clientHeight/2})
 }
 return <ModalBox units title="Align a reference photo" tag="Two-point calibration" wide extra="photoDialog" foot={<>
  <span className="minor">Scroll to pan when enlarged. Pick A or B to replace a point.</span><span className="grow"/>
  <Button onClick={v.dismiss}>Cancel</Button><Button disabled={!valid} icon={Check} kind="primary" onClick={()=>{if(result&&valid){v.draw({overlay:{...result,visible:true}});v.dismiss()}}}>Align image</Button>
 </>}>
  <div className="photolayout">
   <div className="photoarea dotgrid">
    <div className="phototool">
     <Segment label="Choose point" value={slot} onChange={select} options={[['a','Pick A'],['b','Pick B']]}/>
     <div className="grow"/>
     <IconButton title="Zoom photo out" icon={ZoomOut} disabled={zoom<=1} onClick={()=>plus(.5)}/>
     <b>{zoom}×</b><IconButton title="Zoom photo in" icon={ZoomIn} disabled={zoom>=8} onClick={()=>plus(2)}/>
     <IconButton title="Reset photo points" icon={RotateCcw} onClick={()=>{start(undefined);stop(undefined);select('a');mag(1)}}/>
    </div>
    <div className="photoport" ref={ref}>
     <div style={{width:Math.max(w+20,box.w+20),height:Math.max(h+20,box.h+20)}}>
      <div className="photopick" ref={mount} role="img" aria-label="Photo control points" style={{width:w,height:h}} onPointerMove={e=>move(input(e))} onPointerLeave={()=>move(undefined)} onPointerDown={e=>{if(e.button===0)place(input(e))}}>
       <img draggable={false} src={orig.src}/>
       {a&&b&&<svg viewBox={`0 0 ${w} ${h}`}><line x1={a.x*w} x2={b.x*w} y1={a.y*h} y2={b.y*h} stroke="#e28936" strokeWidth="2" strokeDasharray="6 4"/></svg>}
       {a&&marker(a,'A','#0a64db')}{b&&marker(b,'B','#d36313')}
       {cursor&&<div className="crosshairphoto" style={{left:cursor.x*w,top:cursor.y*h}}/>}
      </div>
     </div>
    </div>
   </div>
   <div className="photoconfig">
    <Segment value={method} label="Calibration" options={[['points','Frame points'],['length','Known length']]} onChange={mode}/>
    <Select value={first} label="A maps to" options={points} set={refA}/>
    {method==='points'?<Select value={second} label="B maps to" options={points} set={refB}/>:<>
     <NumberBox label="A to B" min={.1} v={length} convert={v.prefs.unit} set={setLength}/>
     <NumberBox label="Direction" v={turn} min={-180} max={180} unit="°" set={rotate}/>
    </>}
    <Stat label="Reference length" n={dist(targetA,targetB)}/>
    {result&&<><Stat label="Photo width" n={result.width}/><Stat label="Rotation" n={result.angle} u="°" d={2}/></>}
    <Hint warning={!!(a&&b&&!valid)}>{a&&b&&!valid?'Separate the two points and verify the reference distance.':method==='points'?'Pick the same two locations on the image as the chosen frame points. Axle centers work well.':'Pick point A, then a known distance to B. Zero degrees points right and 90° points up.'}</Hint>
    <Hint>Once aligned, the image stays fixed as you edit the bike.</Hint>
   </div>
  </div>
 </ModalBox>
}
