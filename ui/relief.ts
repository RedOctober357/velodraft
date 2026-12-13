import {Relief,ReliefLayout,ReliefEdges,Scene,V} from './types'
import {add,angle,clamp,dist,dot,mid,mul,polar,pt,sub,unit,xy} from './math'
export const reliefFace=(spec:Relief)=>spec.outside?'Outside':'Inside'
export const edgeFor=(p:ReliefEdges,outside:boolean)=>outside?p.outside:p.inside
export const projected=(scene:Scene,id:string,v:V)=>{
 const {a,b}=scene.s.tubes[id]
 return pt(dot(sub(v,a),unit(xy(sub(b,a)))),v.z)
}
export const enabledReliefs=(scene:Scene,id?:string)=>scene.s.reliefs.map((r,i)=>({r,i})).filter(({r})=>r.spec.enabled&&(!id||r.spec.tube===id))
export const outlinedStays=(scene:Scene)=>[...new Set(enabledReliefs(scene).map(({r})=>r.spec.tube))]
export const readyStay=(scene:Scene,id:string)=>enabledReliefs(scene,id).every(({r})=>r.mark&&!r.holds.length)
export const readyStays=(scene:Scene)=>outlinedStays(scene).filter(id=>readyStay(scene,id))

// Keep projected and tape distances separate even on a curved edge.
// Return the nearest point on a finite segment, never extrapolate.
export function nearestEdge(path:V[],target:V){
 let best=Infinity,offset=0,length=0
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],v=sub(b,a),n=dist(a,b)
   const t=clamp(dot(sub(target,a),v)/Math.max(n*n,1e-12),0,1)
   const error=dist(target,mid(a,b,t))
   if(error<best){offset=length+t*n;best=error}
   length+=n
 }
 return {offset,length,error:best}
}
export function edgeSection(path:V[],first:number,last:number){
 const points:V[]=[]
 let length=0
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],n=dist(a,b)
   if(n<1e-10)continue
   const end=length+n
   if(end>=first&&length<=last){
      if(!points.length)points.push(mid(a,b,clamp((first-length)/n,0,1)))
      points.push(mid(a,b,clamp((last-length)/n,0,1)))
   }
   length=end
 }
 return points
}
// Pick the part of the circle passing through the specified depth.
// Each chord misses the reference circle by at most 0.003 mm.
export function reliefArc(edges:ReliefEdges,r:ReliefLayout){
 const m=r.mark
 if(!m||m.first===null||m.last===null)return {arc:[],edge:[]}
 const edge=edgeSection(edgeFor(edges,r.spec.outside),m.first,m.last)
 if(edge.length<2)return {arc:[],edge}
 const radius=r.diameter/2,begin=angle(sub(edge[0],m.center)),end=angle(sub(edge.at(-1)!,m.center))
 const deep=angle(mul(m.normal,-1))
 const positive=(end-begin+360)%360
 const sweep=(deep-begin+360)%360<=positive+1e-6?positive:positive-360
 const n=Math.max(12,Math.ceil(Math.abs(sweep)*Math.PI/360/Math.acos(1-.003/radius)))
 const arc=Array.from({length:n+1},(_,i)=>polar(m.center,begin+sweep*i/n,radius))
 return {arc,edge}
}
