// Local, baked pictures only. Cache the source while an edit is open and
// share one millimetre mapping between the preview, mesh and print proof.
import {useEffect,useState} from 'react'
import type {Scene,V} from '../types'
import type {Bag,BagFinish,BagPlan,BagAssets} from '../bagModel'
import type {Texture} from '../scene/render'
import {dist,rad} from '../math'

export type Face='outer'|'inner'|'edge'
// Both seams must fit inside the finished gusset. Leave the requested
// size intact when a narrow bag needs a smaller visual approximation.
export function visiblePiping(q:Bag){
 const pipe=q.finish?.piping
 if(q.kind==='bar'||!pipe)return
 const depth=q.kind==='handlebar'&&q.sideProfile?.length?q.width*Math.min(...q.sideProfile.map(s=>s.front-s.back)):q.width
 const reduced=pipe.diameter*2>=depth-1e-9
 return {...pipe,diameter:reduced?depth*.45:pipe.diameter,reduced}
}
export const defaultFinish=(q:Bag):BagFinish=>({
 face:{name:'Ripstop nylon',gsm:110,color:({top:'#43536a',saddle:'#4b5568',fork:'#446965',handlebar:'#3e6569'} as Record<string,string>)[q.kind]||'#45635f'},
 edge:{name:'Cordura 500D',gsm:220,color:'#344354'},
 reinforcement:{name:'Cordura 1000D',gsm:300,color:'#253345'},
 patchArea:0,trim:'#263443',zip:'#ed8f32'
})
export const freshKey=()=>'cloth-'+[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')
export const wanted=(q:Bag,face:Face)=>{
 const p=q.finish?.print
 return p&&(p.face==='all'||p.face===face||(face!=='edge'&&p.face==='both'))?p:undefined
}
type Decoded={src:string,image:HTMLImageElement,ready:boolean,wait:Promise<void>}
const sources=new Map<string,Decoded>()
const baked=new WeakMap<HTMLImageElement,Map<string,Surface>>()
function read(assets:BagAssets|undefined,id:string){
 const src=assets?.[id]
 if(!src||!/^cloth-[a-f0-9]{32}$/.test(id)||!src.startsWith('data:image/png;base64,iVBORw0KGgo'))return
 const old=sources.get(id)
 if(old?.src===src)return old
 if(sources.size>=24)sources.delete(sources.keys().next().value!)
 const image=new Image()
 const item:Decoded={src,image,ready:false,wait:Promise.resolve()}
 image.src=src
 item.wait=image.decode().then(()=>{item.ready=true},()=>{item.ready=false})
 sources.set(id,item)
 return item
}
export async function warmBagAssets(scene:Scene,plans=scene.s.bags??[]){
 const all=new Set(plans.map(p=>p.spec.finish?.print?.asset).filter((v):v is string=>!!v))
 const entries=[...all].map(id=>read(scene.doc.drawing?.bagAssets,id))
 await Promise.all(entries.map(e=>e?.wait))
 return entries.every(e=>e?.ready)
}
export function useBagTextures(scene:Scene){
 const [count,refresh]=useState(0)
 const assets=scene.doc.drawing?.bagAssets
 useEffect(()=>{
   if(!assets)return
   let alive=true
   const pending=Object.keys(assets).map(key=>read(assets,key)).filter((e):e is Decoded=>!!e&&!e.ready)
   if(pending.length)Promise.all(pending.map(e=>e.wait)).then(()=>{if(alive&&pending.some(e=>e.ready))refresh(c=>c+1)})
   return ()=>{alive=false}
 },[assets])
 return count
}
export function bounds(path:V[]){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
 for(const p of path){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)}
 return {x0,y0,x1,y1,w:x1-x0,h:y1-y0}
}
type Surface={canvas:HTMLCanvasElement,pixels?:Texture,href?:string}
export function pixels(s:Surface){
 if(s.pixels)return s.pixels
 const {width,height}=s.canvas
 const data=s.canvas.getContext('2d')!.getImageData(0,0,width,height).data
 return s.pixels={width,height,pixels:new Uint8Array(data.buffer)}
}
export const dataUrl=(s:Surface)=>s.href??=s.canvas.toDataURL('image/png')
export function surfaceSize(plan:BagPlan,face:Face){
 const path=plan.profile??plan.outline
 if(face==='edge')return {w:path.reduce((s,p,i)=>s+dist(p,path[(i+1)%path.length]),0),h:plan.spec.width}
 return bounds(path)
}
// One continuous print across the gusset. Viewer-facing text stays
// readable on the far panel and on the mirrored left fork copy.
export function surface(scene:Scene,plan:BagPlan,face:Face,reverse=face==='inner'){
 const q=plan.spec,p=wanted(q,face)
 if(!p)return
 const source=read(scene.doc.drawing?.bagAssets,p.asset)
 if(!source?.ready)return
 const {image}=source,{w,h}=surfaceSize(plan,face)
 if(!(w>0&&h>0&&Number.isFinite(w+h)))return
 const key=JSON.stringify([p,w,h,reverse])
 let cache=baked.get(image)
 if(!cache){cache=new Map();baked.set(image,cache)}
 const old=cache.get(key)
 if(old)return old
 const canvas=document.createElement('canvas')
 const resolution=(v:number)=>Math.max(4,2**Math.ceil(Math.log2(Math.min(1024,v/Math.max(w,h)*1024))))
 canvas.width=resolution(w);canvas.height=resolution(h)
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 ctx.translate(canvas.width/2,canvas.height/2)
 ctx.scale((reverse?-1:1)*canvas.width/w,canvas.height/h)
 ctx.translate(p.x,-p.y);ctx.rotate(-p.rotation*rad)
 const scale=p.size/image.naturalWidth
 ctx.scale(scale,scale)
 ctx.translate(-image.naturalWidth/2,-image.naturalHeight/2)
 ctx.imageSmoothingQuality='high'
 if(p.mode==='repeat'){
    const pattern=ctx.createPattern(image,'repeat')
    if(!pattern)return
    ctx.fillStyle=pattern
    const r=(Math.hypot(w,h)+Math.abs(p.x)+Math.abs(p.y))/scale+Math.max(image.naturalWidth,image.naturalHeight)
    ctx.fillRect(-r,-r,2*r,2*r)
 }else ctx.drawImage(image,0,0)
 const result={canvas}
 // Numeric edits may change this on every frame. Keep the cache bounded.
 if(cache.size>=6)cache.delete(cache.keys().next().value!)
 cache.set(key,result)
 return result
}
export async function panelProof(scene:Scene,plan:BagPlan,face:Face,side?:'left'|'right'|'both'):Promise<string>{
 const show=wanted(plan.spec,face)
 if(show&&!await warmBagAssets(scene,[plan]))throw Error('This bag’s print could not be read. Replace the image or turn off artwork.')
 const path=plan.profile??plan.outline
 const {x0,y1}=bounds(path),{w,h}=surfaceSize(plan,face)
 if(!path.length||!(w>0&&h>0))throw Error('Finish the panel outline to preview this bag.')
 const canvas=document.createElement('canvas')
 const k=1440/Math.max(w,h)
 canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k))
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error('Could not prepare the print proof.')
 const finish=plan.spec.finish??defaultFinish(plan.spec)
 // In the proof, view the fabric from outside the bag.
 if(face!=='edge'){
    ctx.beginPath()
    const mirror=(face==='inner')!==((side??plan.spec.side)==='left')
    for(const p of path)ctx.lineTo((mirror?w-p.x+x0:p.x-x0)*canvas.width/w,(y1-p.y)*canvas.height/h)
    ctx.closePath();ctx.clip()
 }
 ctx.fillStyle=face==='edge'?finish.edge.color:finish.face.color
 ctx.fillRect(0,0,canvas.width,canvas.height)
 const src=surface(scene,plan,face,false)
 if(src)ctx.drawImage(src.canvas,0,0,canvas.width,canvas.height)
 return canvas.toDataURL('image/png')
}
