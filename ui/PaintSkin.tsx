import React from 'react'
import {along,clamp,linePath,mid,xy} from './math'
import {colorEnd,maskRows,placement,seatBands} from './paintPlan'
import type {Style,TubeModel} from './types'

// Trace both outside rails between the two developed stations. A band
// crossing a stay bend turns with its centerline. A chord projection
// would move the shop mark whenever the stay bows out of the side view.
function rail(t:TubeModel,lo:number,hi:number,top:boolean){
 const rows=t.stations,points=t.outlines
 const vertex=(i:number)=>points[top?i:points.length-1-i]
 const at=(d:number)=>{
   const i=rows.findIndex(p=>p.d>=d)
   if(i<1)return vertex(i===0?0:rows.length-1)
   return mid(vertex(i-1),vertex(i),clamp((d-rows[i-1].d)/Math.max(1e-9,rows[i].d-rows[i-1].d),0,1))
 }
 return [at(lo),...rows.flatMap((s,i)=>s.d>lo&&s.d<hi?[vertex(i)]:[]),at(hi)]
}
export function PaintSkin({t,mark,id,outline,bands=false}:{t:TubeModel,mark:Style,id:string,outline:string,bands?:boolean}){
 const masks=maskRows(mark).filter(m=>m.tube===t.id&&placement(t,m).fits)
 // The stock stripes also follow developed length, including stripe two
 // when a bend lies between the pair.
 if(bands)masks.push(...seatBands(t,mark))
 if(!masks.length||t.outlines.length!==2*t.stations.length)return null
 return <g clipPath={'url(#'+id+'-paint-limit)'} data-paint={t.id}>
   <defs><clipPath id={id+'-paint-limit'}><path d={outline}/></clipPath></defs>
   {masks.map((m,i)=>{
     const {lo,hi}=placement(t,m)
     const forward=colorEnd(m)==='B'
     const a=m.kind==='band'||forward?lo:0
     const b=m.kind==='band'||!forward?hi:t.length
     const fade=m.kind==='fade',key=id+'-break-'+i
     const start=xy(along(t,forward?lo:hi)),end=xy(along(t,forward?hi:lo))
     const shape=linePath([...rail(t,a,b,true),...rail(t,a,b,false).reverse()],true)
     return <g key={i} data-coat={m.kind}>
       {fade&&<defs><linearGradient id={key} gradientUnits="userSpaceOnUse" x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
        <stop offset={0} stopColor={m.color} stopOpacity={0}/><stop offset={1} stopColor={m.color}/>
       </linearGradient></defs>}
       <path d={shape} fill={fade?'url(#'+key+')':m.color}/>
     </g>
   })}
 </g>
}
