import type {SideStation} from '../bagModel'
import type {V} from '../types'

type Vertex=V&{uv?:[number,number]}
type Emit=(a:Vertex,b:Vertex,c:Vertex)=>void

// Both sides of a shared edge must compute exactly the same cut, even
// when they visit the edge in opposite directions. UV seams may differ.
function crossing(low:Vertex,high:Vertex,y:number):Vertex{
 const t=(y-low.y)/(high.y-low.y)
 const mix=(a:number,b:number)=>a+(b-a)*t
 const p:Vertex={x:mix(low.x,high.x),y,z:mix(low.z,high.z)}
 if(low.uv&&high.uv)p.uv=[mix(low.uv[0],high.uv[0]),mix(low.uv[1],high.uv[1])]
 return p
}

// Work entirely in the solved panel plane. Only depth changes. Sampling
// the extrema of each individual triangle would warp tall, narrow panels.
export function profileMesh(width:number,bottom:number,top:number,stations:readonly SideStation[],seam=0){
 // In the sewn preview, taper the gusset between the beads so that
 // narrowing the body does not flatten a cord that still fits.
 const half=width/2-seam
 const levels=stations.map(s=>({
    y:bottom+(top-bottom)*s.level,back:(s.back-.5)*width+seam,front:(s.front-.5)*width-seam
 }))
 const cuts=levels.slice(1,-1).map(s=>s.y)
 function map(p:Vertex):Vertex{
   let i=1
   while(i<levels.length-1&&p.y>levels[i].y)i++
   const a=levels[i-1],b=levels[i],t=Math.max(0,Math.min(1,(p.y-a.y)/(b.y-a.y)))
   const back=a.back+(b.back-a.back)*t,front=a.front+(b.front-a.front)*t
   // Keep raised zipper hardware at its original stand-off from the face.
   const z=p.z>=half?front+(p.z-half):p.z<=-half?back+(p.z+half):back+(front-back)*((p.z+half)/(2*half))
   return {...p,z}
 }
 function triangle(a:Vertex,b:Vertex,c:Vertex,emit:Emit){
    const lo=Math.min(a.y,b.y,c.y),hi=Math.max(a.y,b.y,c.y)
    // Most facets, particularly those around a sewn edge, are wholly
    // in one band. Keep these off the polygon-clipping path.
    if(!cuts.some(y=>y>=lo-1e-8&&y<=hi+1e-8))return emit(map(a),map(b),map(c))
    const fan=(polygon:Vertex[])=>{
      const points=polygon.map(map)
      for(let i=2;i<points.length;i++)emit(points[0],points[i-1],points[i])
    }
    let pending=[a,b,c]
    for(const cut of cuts){
      if(cut<lo-1e-8)continue
      if(cut>hi+1e-8)break
      // A station can fall on a previously sampled corner. Do not emit
      // two vertices or a zero-area sliver at a numerically equal level.
      for(let i=0;i<pending.length;i++){
        const p=pending[i]
        if(p.y!==cut&&Math.abs(p.y-cut)<1e-8)pending[i]={...p,y:cut}
      }
      if(pending.every(p=>p.y>=cut))continue
      if(pending.every(p=>p.y<=cut))break
      const below:Vertex[]=[],above:Vertex[]=[]
      for(let i=0;i<pending.length;i++){
         const p=pending[i],q=pending[(i+1)%pending.length]
         if(p.y<=cut)below.push(p)
         if(p.y>=cut)above.push(p)
         if(p.y<cut&&q.y>cut||q.y<cut&&p.y>cut){
            const hit=p.y<q.y?crossing(p,q,cut):crossing(q,p,cut)
            below.push(hit);above.push(hit)
         }
      }
      fan(below)
      pending=above
    }
    fan(pending)
 }
 return {map,triangle}
}
