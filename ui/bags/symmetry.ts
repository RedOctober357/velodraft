import type {BagPoint,BagSegment} from '../bagModel'
import {mid} from '../math'
import {after,controls,curveAt,limits,maxPoints,mirrorHalf,symmetric,toV} from './panelMath'

export type Axis='x'|'y'
export type Half='left'|'right'|'top'|'bottom'
type Result={points:BagPoint[],issue?:never}|{issue:string,points?:never}
const epsilon=1e-7
const ambiguous='Choose another axis or adjust the outline so the centerline cuts it exactly twice.'
const swap=({x,y,curve:c,...rest}:BagPoint):BagPoint=>({...rest,x:y,y:x,curve:c&&[c[1],c[0],c[3],c[2]]})

// Between horizontal extrema the cubic is monotone in X. Reject an extra
// crossing or a tangent contact instead of clipping off a loop or an island.
function cleanCurve(a:BagPoint[],i:number){
 const p=a[i].x,q=a[after(a,i)].x,[u,v]=controls(a,i)
 const A=q-3*v.x+3*u.x-p,B=2*(p-2*u.x+v.x),C=u.x-p
 const D=B*B-4*A*C
 const roots=Math.abs(A)<1e-12?(Math.abs(B)<1e-12?[]:[-C/B]):D<0?[]:[(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)]
 const extrema=roots.filter(t=>t>1e-10&&t<1-1e-10).sort((x,y)=>x-y).map(t=>curveAt(a,i,t).x)
 if(extrema.some(x=>Math.abs(x)<epsilon))return false
 const xs=[p,...extrema,q].filter(x=>x!==0)
 return xs.filter((x,j)=>j&&x*xs[j-1]<0).length===(p*q<0?1:0)
}

// Split at the actual centerline intersection. The two sets of relative
// handles reproduce the exact retained subcurve, even on a closing edge.
function cutCurve(a:BagPoint[],i:number):[BagPoint,BagPoint]{
 const p=a[i],q=a[after(a,i)],[u,v]=controls(a,i)
 let lo=0,hi=1
 for(let k=0;k<54;k++){
   const t=(lo+hi)/2
   if(curveAt(a,i,t).x*p.x>0)lo=t
   else hi=t
 }
 const t=(lo+hi)/2,b=mid(toV(p),u,t),c=mid(u,v,t),d=mid(v,toV(q),t)
 const e=mid(b,c,t),f=mid(c,d,t),y=mid(e,f,t).y
 return [{...p,curve:[b.x-p.x,b.y-p.y,e.x,e.y-y]},{x:0,y,curve:[f.x,f.y-y,d.x-q.x,d.y-q.y]}]
}

// Work in the same corner bounds as Center X / Y. Normalize either axis
// to X=0 so the linked stem mirror and a one-time copy reverse handles alike.
export function copyHalf(points:BagPoint[],axis:Axis,keep:Half,path:BagSegment[],leftFork=false):Result{
 const center=limits(points).c[axis]
 const sign=axis==='x'?(keep==='left'?-1:1)*(leftFork?-1:1):keep==='top'?1:-1
 const a=points.map(p=>{
   const q=axis==='x'?p:swap(p),x=q.x-center
   return {...q,x:Math.abs(x)<epsilon?0:x}
 })
 if(a.length<3)return {issue:'Close the outline first.'}
 if(symmetric(a))return {issue:'The outline is already symmetrical on this axis.'}
 const clipped:BagPoint[]=[],straight=new Set<BagPoint>()
 for(const [i,p] of a.entries()){
   const q=a[after(a,i)]
   if(!p.x&&!q.x||p.curve&&!cleanCurve(a,i))return {issue:ambiguous}
   if(p.x*q.x>=0){clipped.push(p);continue}
   if(p.curve){clipped.push(...cutCurve(a,i));continue}
   if(p.r||q.r){
     const edge=path.find(s=>s.kind==='line'&&s.i===i)
     if(!edge||(edge.a[axis]-center)*(edge.b[axis]-center)>epsilon)
       return {issue:'The centerline cuts a rounded corner. Reduce its radius or choose another axis.'}
   }
   const seam={x:0,y:p.y+(q.y-p.y)*p.x/(p.x-q.x)}
   clipped.push(p,seam)
   if(Math.abs(p.y-q.y)<epsilon)straight.add(seam)
 }
 const cuts=clipped.filter(p=>!p.x)
 if(cuts.length!==2)return {issue:ambiguous}
 const start=clipped.findIndex((p,i)=>!p.x&&clipped[after(clipped,i)].x*sign>0)
 if(start<0)return {issue:ambiguous}
 const ordered=[...clipped.slice(start),...clipped.slice(0,start)]
 const end=ordered.findIndex((p,i)=>i>0&&!p.x)
 if(ordered.slice(end+1).some(p=>p.x*sign>=0))return {issue:ambiguous}
 // A straight perpendicular edge needs no extra center point.
 const side=ordered.slice(0,end+1).filter(p=>!straight.has(p))
 const count=side.length+side.filter(p=>p.x!==0).length
 if(count>maxPoints)return {issue:'Copying this half needs '+count+' points. Remove points to stay within '+maxPoints+'.'}
 const result=mirrorHalf(side,sign)
 if(!result)return {issue:ambiguous}
 return {points:result.map(p=>{
    const restored={...p,x:p.x+center}
    return axis==='x'?restored:swap(restored)
 })}
}
