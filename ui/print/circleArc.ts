import type {V} from '../types'
import {off} from '../math'
export const tau=Math.PI*2
const coord=({x,y}:V)=>Number(x.toFixed(7))+' '+Number(y.toFixed(7))
// Write tangent arcs as short cubic segments. At the largest allowed
// corner radius the deviation is below 0.001 mm. SVG and PDF both
// understand the same M/L/C/Z commands, including printer calibration.
export function arc(c:V,r:number,start:number,sweep:number,first=true){
 const count=Math.max(1,Math.ceil(sweep*8/tau)),step=sweep/count
 const k=4*Math.tan(step/4)/3
 const at=(u:number,h=0)=>off(c,r*(Math.cos(u)-h*Math.sin(u)),-r*(Math.sin(u)+h*Math.cos(u)))
 let d=(first?'M':' L')+coord(at(start))
 for(let i=0;i<count;i++){
   const u=start+i*step,t=u+step
   d+=' C'+coord(at(u,k))+' '+coord(at(t,-k))+' '+coord(at(t))
 }
 return d
}
