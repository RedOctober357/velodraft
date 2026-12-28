import type {BagPlan,BagSegment,Zipper} from '../bagModel'
import type {V} from '../types'
import {pt,compact,add,mul,sub,perp} from '../math'
import {Drawing} from './dxf'
import {alongEdge,edgeLimits,type BagShape} from './bagShape'

const n=(x:number)=>compact(x,7)
export function zipperRows(plan:BagPlan){
 return (plan.zippers??plan.spec.zippers??[]).map(({a,b,face,color,width}:Zipper,i:number)=>{
   if(![...a,...b,width].every(Number.isFinite)||!/^#[0-9a-f]{6}$/i.test(color)||!['outer','inner'].includes(face))
      throw Error('Check the position and color of zipper '+(i+1)+'.')
   return {a:pt(a[0],a[1]),b:pt(b[0],b[1]),face,color,width,id:i+1,length:Math.hypot(b[0]-a[0],b[1]-a[1])}
 })
}
// Map local Y-up into paper/SVG Y-down. Both circular arc sweep and
// cubic control points follow this reflection exactly.
export function panelPath(shape:BagShape,at:(p:V)=>V,medium:'svg'|'paper'='paper'){
 const pos=(p:V)=>{const q=at(p);return n(q.x)+' '+n(q.y)}
 const edge=shape.path.map(s=>{
   const end=pos(s.b)
   if(s.kind==='curve')return 'C'+pos(s.c1!)+' '+pos(s.c2!)+' '+end
   if(s.kind==='arc'){
     const r=n(s.radius!)
     if(medium==='svg')return 'A'+r+' '+r+' 0 '+(Math.abs(s.sweep!)>Math.PI?1:0)+' '+(s.sweep!>0?0:1)+' '+end
     // PDF only supports cubics. A single 90° cubic can drift more than
     // 0.5 mm on a large radius. Use tangent arcs of at most 22.5° here.
     const count=Math.ceil(Math.abs(s.sweep!)*8/Math.PI)
     const factor=4/3*Math.tan(s.sweep!/(4*count))
     const tangent=(p:V,k:number)=>add(p,mul(perp(sub(p,s.center!)),k*factor))
     return Array.from({length:count},(_,j)=>{
       const a=j===0?s.a:alongEdge(s,j/count),b=j+1===count?s.b:alongEdge(s,(j+1)/count)
       return 'C'+pos(tangent(a,1))+' '+pos(tangent(b,-1))+' '+pos(b)
     }).join(' ')
   }
   return 'L'+end
 })
 return 'M'+pos(shape.path[0].a)+' '+edge.join(' ')+' Z'
}
export function bagSvg(shape:BagShape){
 return svgHeader(shape)+
   '<title>Bag finished outline in mm</title><desc>1:1 panel perimeter. Add construction allowances separately.</desc>'+
   '<path id="FINISHED_OUTLINE" d="'+panelPath(shape,v=>pt(v.x,-v.y),'svg')+'" stroke="#111111" stroke-width="0.2" fill="none" stroke-linejoin="round"/></svg>'
}
function svgHeader(shape:BagShape){
 const b=shape.bounds
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+n(b.w)+'mm" height="'+n(b.h)+'mm" viewBox="'+[b.left,-b.top,b.w,b.h].map(n).join(' ')+'" overflow="visible">'
}
// Keep placement graphics out of all finished outlines. Separate companion
// files use the very same panel origin and never include the perimeter.
export function zipperLayers(shape:BagShape,plan:BagPlan,ext:'svg'|'dxf'){
 const files:Record<string,string>={}
 const zips=zipperRows(plan)
 for(const face of ['outer','inner'] as const){
   const rows=zips.filter(r=>r.face===face)
   if(!rows.length)continue
   const name=face==='outer'?'Outer':'Inner'
   const filename='Reference only/'+name+' zippers - do not cut.'+ext
   const title=name+' face / Zipper positions in mm. Reference only. Do not cut.'
   const id='REFERENCE_NO_CUT_'+face.toUpperCase()+'_ZIP_'
   if(ext==='dxf'){
     const drawing=new Drawing('Zipper positions',title)
     for(const {a,b,id:i} of rows){
       drawing.line(id+i,a,b,5)
       drawing.ring(id+i+'_PULL',a,2,5)
       drawing.cross(id+i+'_STOP',b,2,5)
     }
     files[filename]=drawing.file()
   }else{
     const place=(x:number,y:number)=>n(x)+' '+n(-y)
     files[filename]=svgHeader(shape)+'<title>'+title+'</title><desc>Panel coordinates. The circle marks the pull and the cross marks the stop.</desc>'+
       rows.map(({a,b,width,id:i})=>'<g id="'+id+i+'" fill="none" stroke="#1b5ec5" stroke-width="0.3"><title>Zipper '+i+' / '+n(width)+' mm</title>'+
         '<path d="M'+place(a.x,a.y)+' L'+place(b.x,b.y)+'" stroke-dasharray="4 2"/>'+
         '<circle cx="'+n(a.x)+'" cy="'+n(-a.y)+'" r="2"/>'+
         '<path d="M'+place(b.x-2,b.y)+' L'+place(b.x+2,b.y)+' M'+place(b.x,b.y-2)+' L'+place(b.x,b.y+2)+'"/></g>').join('')+'</svg>'
   }
 }
 return files
}
export function bagDxf(shape:BagShape){
 const out=new Drawing('Bag panel','Finished outline in mm. Add construction allowances separately.')
 const layer='FINISHED_OUTLINE',edges=shape.path
 const arc=(s:BagSegment)=>({p:s.a,bulge:s.kind==='arc'?Math.tan(s.sweep!/4):0})
 const samples=(s:BagSegment)=>{
   const ts=new Set(edgeLimits(s))
   if(s.kind!=='line')for(let k=1;k<40;k++)ts.add(k/40)
   return [...ts].sort((a,b)=>a-b).map(t=>alongEdge(s,t))
 }
 if(!edges.some(s=>s.kind==='curve')){
   out.rounded(layer,edges.map(arc),edges.flatMap(s=>samples(s).slice(0,-1)))
 }else for(const s of edges){
   if(s.kind==='curve')out.spline(layer,[s.a,s.c1!,s.c2!,s.b],samples(s))
   else if(s.kind==='arc')out.rounded(layer,[arc(s),{p:s.b,bulge:0}],samples(s),7,false)
   else out.line(layer,s.a,s.b)
 }
 return out
}
