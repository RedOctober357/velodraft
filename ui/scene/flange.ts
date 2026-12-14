import type {HoodReport,V} from '../types'
import type {Shell} from './model'
import {pt,cos,sin} from '../math'

// Both sides use the same drive-side elevation. Reverse the order of the
// width stations on the left to preserve outward-facing surface normals.
export function flangeMesh(mesh:Shell,h:Pick<HoodReport,'spec'|'center'|'axis'|'to'|'from'>,tone:string){
 const d=h.spec,a=h.axis+d.clock-d.arc/2
 const upper=d.id.endsWith('L')?-h.from:h.to
 const lower=d.id.endsWith('L')?-h.to:h.from
 const steps=Math.max(12,Math.ceil(d.arc/3))
 const edge=(i:number)=>{
   const theta=a+d.arc*(i/steps)
   const at=(r:number,z:number)=>pt(h.center.x+r*cos(theta),h.center.y+r*sin(theta),z)
   const r=d.od/2
   return [at(r,lower),at(r,upper),at(r-d.thickness,upper),at(r-d.thickness,lower)]
 }
 let last=edge(0)
 if(d.arc<360)mesh.quad(tone,last[0],last[1],last[2],last[3])
 for(let i=1;i<=steps;i++){
   const next=edge(i)
   for(let j=0;j<4;j++){
     const v=(j+1)%4
     mesh.quad(tone,last[j],next[j],next[v],last[v])
   }
   last=next
 }
 if(d.arc<360)mesh.quad(tone,last[3],last[2],last[1],last[0])
}