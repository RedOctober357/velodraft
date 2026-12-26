import {add,mul,clamp,cos,sin,dist,dot,rad} from '../math'
import {millBasis,type Basis} from '../scene/model'
import type {Pass} from '../passPlan'

// Each row takes a dot product with the stock in its as-built coordinates.
// The mill has X right, Y up and Z facing the operator. A positive roll
// takes the upper stripe toward the operator when sighting down +X.
export function orient([x,y,z]:Basis,axis:'x'|'y'|'z',angle:number):Basis{
 const c=cos(angle),s=sin(angle)
 switch(axis){
  case 'x':return [x,add(mul(y,c),mul(z,-s)),add(mul(y,s),mul(z,c))]
  case 'y':return [add(mul(x,c),mul(z,s)),y,add(mul(x,-s),mul(z,c))]
  case 'z':return [add(mul(x,c),mul(y,-s)),add(mul(x,s),mul(y,c)),z]
 }
}
const pitch=({s}:Pass)=>Math.atan2(dot(s.direction,s.axis),dot(s.direction,millBasis(s)[0]))/rad
const smooth=(f:number)=>{const t=clamp(f,0,1);return t*t*(3-2*t)}
export function swing(prior:Pass,pass:Pass){
 if(pass.manual||prior.manual||pass.bent||prior.bent||pass.move==='start'||pass.roll==null||
    pass.p.id!==prior.p.id||prior.code!==pass.from)return
 const start=millBasis(prior.s),target=millBasis(pass.s)
 const a=pitch(prior),b=pitch(pass),roll=pass.roll,swap=pass.move==='swap'
 const stages:{label:string,axis:'x'|'y'|'z',deg:number}[]=[]
 if(Math.abs(a)>1e-6)stages.push({label:'Level the tube',axis:'z',deg:-a})
 if(swap)stages.push({label:'Swap ends',axis:'y',deg:180})
 if(Math.abs(roll)>1e-6)stages.push({label:'Roll '+pass.rollText,axis:'x',deg:roll})
 if(Math.abs(b)>1e-6)stages.push({label:'Set the tilt',axis:'z',deg:b})
 if(!stages.length)return
 const n=stages.length
 const at=(t:number)=>stages.reduce((v,m,i)=>orient(v,m.axis,m.deg*smooth(n*t-i)),start)
 // Do not animate if either clock convention or a local tangent disagrees
 // with the independently computed target frame, even a little.
 const result=at(1)
 if(target.some((r,i)=>!(dist(r,result[i])<.00001)))return
 return {at,stages,swap,roll,n}
}
