import type {V} from '../types'
import {add,dist,dot,mul,perp,sub,unit} from '../math'

// Both the outside contour and its inset are counterclockwise in the
// solved panel plane. Check the strips between them as well as the inset.
function folded(points:V[],cap:V[]){
 const segments=points.flatMap((p,i)=>{
   const j=(i+1)%points.length
   return [[p,points[j]],[cap[i],cap[j]],[p,cap[i]]]
 }).map(([a,b])=>({
   a,b,left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),
   low:Math.min(a.y,b.y),high:Math.max(a.y,b.y)
 })).sort((a,b)=>a.left-b.left)
 const side=(a:V,b:V,p:V)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)
 for(let i=0;i<segments.length;i++){
    const u=segments[i],{a,b}=u
    for(let j=i+1;j<segments.length&&segments[j].left<=u.right;j++){
       const v=segments[j],{a:c,b:d}=v
       if(v.low>u.high||v.high<u.low||a===c||a===d||b===c||b===d)continue
       if(side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0)return true
    }
 }
 return false
}

// A miter moves the two adjacent edges inward by the same distance.
// Ease the bead at sharp tips and short arcs so a tiny corner cannot
// invert an edge. A narrow waist can also bring distant edges together.
export function pipingInset(points:V[],diameter:number){
 const n=points.length
 const tangent=points.map((p,i)=>unit(sub(points[(i+1)%n],p)))
 const offsets=tangent.map((t,i)=>{
   const normal=unit(perp(add(t,tangent[(i+n-1)%n])))
   return mul(normal,diameter/Math.max(.25,dot(normal,perp(t))))
 })
 const scale=points.map(()=>1)
 for(let i=0;i<n;i++){
    const j=(i+1)%n
    const shorten=Math.max(0,dot(offsets[i],tangent[i]))+Math.max(0,-dot(offsets[j],tangent[i]))
    if(shorten>0){
       const limit=.9*dist(points[i],points[j])/shorten
       scale[i]=Math.min(scale[i],limit)
       scale[j]=Math.min(scale[j],limit)
    }
 }
 const inset=(factor:number)=>points.map((p,i)=>add(p,mul(offsets[i],scale[i]*factor)))
 let cap=inset(1)
 for(let k=1;k<=12&&folded(points,cap);k++)cap=inset(2**-k)
 return cap
}
