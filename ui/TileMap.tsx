import React,{useMemo} from 'react'
import {Check,ScanLine} from 'lucide-react'
import {Sheet,Drawing} from './print/draft'
import {SheetPreview} from './print/svg'
import {tileLabel} from './print/tile'
import {times} from './math'
import {Button} from './Controls'

type TileView={w:number,h:number,originX:number,originY:number,tiles:NonNullable<Sheet['tile']>,raw:Sheet,overlap:number,base:number}
export function mapOf(q:Sheet|undefined,index:number):TileView|null{
 const t=q?.tile
 const g=q?.items.find((x):x is Drawing=>x.type==='group'&&!!x.clip)
 if(!g?.clip||!t||t.across*t.down<2)return null
 const {across,down,stepX,stepY,col,row}=t
 const overlap=g.clip.w-stepX
 const w=stepX*across+overlap,h=stepY*down+overlap
 return {w,h,originX:t.originX-col*stepX,originY:t.originY-row*stepY,tiles:t,raw:g.drawing,overlap,base:index-col-row*across}
}
// A conservative ink mask of just the artwork, without page furniture.
// Slightly thicken marks and include the complete overlap on both sides.
export function emptyTiles(v:TileView){
 const {tiles:t,raw,w,h,originX,originY,overlap,base}=v
 try{
   const k=Math.min(2,4095/Math.max(w,h))
   const canvas=document.createElement('canvas')
   canvas.width=Math.ceil(w*k);canvas.height=Math.ceil(h*k)
   const c=canvas.getContext('2d',{willReadFrequently:true})
   if(!c||!window.Path2D)return []
   c.scale(k,k);c.translate(-originX,-originY)
   const paint=(s:Sheet)=>{
    for(const a of s.items){
     if(a.type==='path'){
      const path=new Path2D(a.d)
      if(a.fill)c.fill(path)
      c.lineWidth=Math.max(a.weight,2/k);c.stroke(path)
     }else if(a.type==='text'){
      c.save();c.translate(a.x,a.y);c.rotate(a.angle*Math.PI/180)
      const b=a.value.length*a.size*1.6
      c.fillRect(a.align==='middle'?-b/2:a.align==='end'?-b:0,-a.size*1.3,b,a.size*2);c.restore()
     }else{
      c.save();c.translate(a.x,a.y);c.scale(a.scale,a.scale);paint(a.drawing);c.restore()
     }
    }
   }
   paint(raw)
   const result:number[]=[]
   for(let i=0;i<t.across*t.down;i++){
    const row=Math.floor(i/t.across),col=i%t.across
    const buf=c.getImageData(Math.floor(k*col*t.stepX)-1,Math.floor(k*row*t.stepY)-1,Math.ceil(k*(t.stepX+overlap))+3,Math.ceil(k*(t.stepY+overlap))+3).data
    if(!buf.some(n=>n!==0))result.push(base+i)
   }
   return result.length<t.across*t.down?result:[]
 }catch{return []}
}
export type MapSelection={skip:Set<number>,setSkip:(val:Set<number>)=>void}
export function TileMap({view:v,skip,setSkip,width,height,move}:{view:TileView,width:number,height:number,move:(n:number)=>void}&MapSelection){
 const {w,h,originX,originY,base,tiles:t,overlap,raw}=v
 const k=Math.min((width-44)/w,(height-108)/h)
 const ids=times(t.across*t.down).map(i=>i+base)
 const blanks=useMemo(()=>emptyTiles(v),[v])
 const choose=(selection:number[],on:boolean)=>{
   const next=new Set(skip)
   for(const ix of selection)on?next.delete(ix):next.add(ix)
   setSkip(next)
 }
 const pages=ids.filter(n=>!skip.has(n))
 return <div className="tileChooser">
   <div className="tileOptions"><span><b>{pages.length} of {ids.length}</b> tiles selected</span>
    <Button onClick={()=>choose(ids,true)}>All</Button>
    <Button onClick={()=>choose(ids,false)}>None</Button>
    {!!blanks.length&&<Button icon={ScanLine} onClick={()=>choose(blanks,false)}>Skip {blanks.length} empty</Button>}
   </div>
   <div className="mapBoard" style={{width:w*k,height:h*k}}>
    <div className="mapFrame" style={{width:raw.w*k,height:raw.h*k,top:-originY*k,left:-originX*k}}><SheetPreview sheet={raw}/></div>
    {ids.map((n,i)=>{
      const r=Math.floor(i/t.across),c=i%t.across,label=tileLabel(r,c)
      const x=c?t.stepX*c+overlap/2:0,y=r?t.stepY*r+overlap/2:0
      const x2=c+1===t.across?w:t.stepX*(c+1)+overlap/2,y2=r+1===t.down?h:t.stepY*(r+1)+overlap/2
      return <button key={n} aria-pressed={!skip.has(n)} aria-label={'Include tile '+label} className={skip.has(n)?'omitted':''} title={label+' · Click to include or skip. Right-click to inspect.'}
       onClick={()=>choose([n],skip.has(n))} onContextMenu={e=>{e.preventDefault();move(n)}}
       style={{left:x*k,top:y*k,width:(x2-x)*k,height:(y2-y)*k}}>
        <span>{!skip.has(n)&&<Check size={12} strokeWidth={3}/>} {label}</span>
      </button>
    })}
   </div>
   <p>Click tiles to include or skip them. Right-click a tile to see its sheet. The map shows the joint line through each overlap.</p>
 </div>
}

