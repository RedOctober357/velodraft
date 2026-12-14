import type {V} from '../types'
import {add,mul,sub,pt,unit,perp,dot,xy,clamp,compact} from '../math'
import {Arm,EndCut,armAxes,borders,Control} from './members'

export type Plane='Side'|'Outward'
export type Profile=ReturnType<typeof profile>
export const planes:Plane[]=['Side','Outward']
export function hoop(c:EndCut,r:number){
 return (c.contact?.wrap??[]).map(([run,trim])=>{
   const t=run/r
   const offset=add(mul(c.single,r*Math.cos(t)),mul(c.double,r*Math.sin(t)))
   return add(add(c.pivot,mul(c.direction,trim)),offset)
 })
}
export function profile(m:Arm,view:Plane){
 const local=armAxes(m)
 const map=(v:V)=>{
    const p=local(v)
    return view==='Side'?xy(p):pt(p.x,p.z)
 }
 const chain=m.path.map(s=>map(s.point))
 const ends=m.cuts.map(c=>map(c.pivot))
 const controls=m.controls.map(map)
 const tangents=m.bends.map(b=>[map(b.geometry.start),map(b.geometry.end)])
 const radius=m.od/2
 const strips=m.cuts.map(c=>hoop(c,radius).map(map))
 const targets=m.cuts.map((c,i)=>{
    const d=c.contact
    if(!d)return null
    const axis=ends[i].x,rad=d.diameter/2
    const y=view==='Side'?0:d.center,h=view==='Side'?rad:d.width/2
    const corners=[pt(axis-rad,y-h),pt(axis+rad,y-h),pt(axis+rad,y+h),pt(axis-rad,y+h)]
    return {axis,y,rad,h,corners}
 })
 const edges=borders(chain,radius)
 // End each outline at its own surface contact. Looking across the pipe,
 // the two silhouette generators are the extremes along the projected
 // normal. Their two contact points can be at different axial positions.
 for(let i=0;i<2;i++){
   const band=strips[i],n=edges[0]?.length
   if(!band.length||!n)continue
   const end=i?n-1:0
   const first=edges[0][end],last=edges[1][end],normal=unit(sub(last,first))
   for(const index of [0,1]){
     const dotAt=(p:V)=>(index?1:-1)*dot(sub(p,ends[i]),normal)
     const v=band.reduce((q,p)=>dotAt(p)>dotAt(q)?p:q)
     edges[index][end]=v
   }
 }
 const pts=[...chain,...controls,...strips.flat(),...targets.flatMap(t=>t?.corners??[]),...edges.flat()]
 const bound=(k:'x'|'y',sign:number)=>Math.max(...pts.map(v=>sign*v[k]),...chain.map(v=>sign*v[k]+radius))
 const x0=-bound('x',-1),x1=bound('x',1),y0=-bound('y',-1),y1=bound('y',1)
 return {view,controls,chain,ends,tangents,targets,edges,strips,x0,x1,y0,y1,map}
}
export type Project=ReturnType<typeof arrange>
// Both profiles have the same origin, horizontal scale and vertical scale.
// The outward view is reflected for the other hand to show distances from CL.
export function arrange(m:Arm){
 const plots=planes.map(s=>profile(m,s))
 const x0=Math.min(...plots.map(p=>p.x0)),x1=Math.max(...plots.map(p=>p.x1))
 return {plots,x0,x1,w:x1-x0}
}
export function inputAt(m:Arm,stock:Control[],i:number,view:Plane,q:V){
 const at=clamp(Math.round(10000*q.x/m.projected)/100,Math.max(.01,(stock[i-1]?.at??0)+.01),Math.min(99.99,(stock[i+1]?.at??100)-.01))
 const [start,end]=m.cuts.map(c=>Math.abs(c.pivot.z))
 const delta=view==='Side'?q.y:q.y-(start+(end-start)*at/100)
 const name=view==='Side'?'rise':'outward'
 return {...stock[i],at,[name]:clamp(Math.round(delta*10)/10,-300,300)}
}

export function guideTicks(a:V,b:V,run:number){
 const v=sub(b,a),n=mul(perp(unit(v)),run/2)
 return [sub(a,n),add(a,n)]
}
export function sharedRange(p:Profile,includeZero:boolean){
 const low=includeZero?Math.min(0,p.y0):p.y0,high=includeZero?Math.max(0,p.y1):p.y1
 return {low,high,h:Math.max(1,high-low)}
}
export const crosshair=(v:V,n:number)=>[[pt(v.x-n,v.y),pt(v.x+n,v.y)],[pt(v.x,v.y-n),pt(v.x,v.y+n)]]
export const axisTitle=(p:Plane)=>p==='Side'?'Side · drive facing you':'Outward · from bike center'
export const tickLabel=(n:number)=>compact(n,1)
export const tickSpacing=(u:number)=>[1,2,5,10,20,25,50,100,150,200,500,1000].find(x=>x>=u)??1000
