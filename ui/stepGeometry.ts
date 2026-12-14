// Imported dimensions use the same units and triangulation in the worker and practice files.
import type {OcctKernel,ShapeHandle} from 'occt-wasm'
import type {HardwareMesh,Surface} from './hardwareMesh'
import type {V} from './types'
import {pt,add,sub,mul,len,unit,rad} from './math'
const fail=(message:string):never=>{throw new Error(message)}
const finite=(v:V)=>Number.isFinite(v.x+v.y+v.z)&&Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1e8
const point=(v:V)=>pt(v.x,v.y,v.z)
function cylinders(k:OcctKernel,shape:ShapeHandle){
 const faces=k.getSubShapes(shape,'face')
 const result:Surface[]=[]
 let skipped=false
 // Parameter limits describe the supporting cylinder. Neither a cutout
 // nor a fillet is evidence of a continuous joining surface.
 for(const face of faces){
   if(result.length>=384){skipped=true;break}
   try{
     if(k.surfaceType(face)!=='cylinder')continue
     const p=k.surfaceData(face)
     if(p.kind!=='cylinder')continue
     const uv=k.uvBounds(face),{uMin,uMax,vMin,vMax}=uv
     const a=add(p.location,mul(p.axis,vMin)),b=add(p.location,mul(p.axis,vMax))
     const arc=Math.min(360,Math.abs((uMax-uMin)/rad)),diameter=2*p.radius
     const center=mul(add(a,b),.5),at=k.pointOnSurface(face,(uMin+uMax)*.5,(vMin+vMax)*.5)
     const out=unit(sub(point(at),center))
     if(!finite(a)||!finite(b)||!finite(out)||len(out)<.99||!(diameter>0&&diameter<1e5&&arc>0&&vMax>vMin))continue
     let partial=false
     for(const x of [.02,.25,.5,.75,.98])for(const y of [.02,.5,.98]){
       if(k.classifyPointOnFace(face,uMin+(uMax-uMin)*x,vMin+(vMax-vMin)*y)==='out')partial=true
     }
     result.push({a,b,diameter,arc,out,inward:k.shapeOrientation(face)==='reversed',partial,count:1})
   }catch{skipped=true}
 }
 return {surfaces:result,skipped}
}
export function tessellate(k:OcctKernel,part:ShapeHandle):Omit<HardwareMesh,'name'>{
 let m=k.meshShape(part,{linearDeflection:.024,angularDeflection:.15})
 if(m.triangleCount>200000)m=k.meshShape(part,{linearDeflection:.10,angularDeflection:.32})
 if(!m.triangleCount||m.triangleCount>200000)fail('Use a simpler solid part with fewer than 200,000 triangles.')
 const xyz=new Float64Array(m.indices.length*3)
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<m.indices.length;i++){
   for(let j=0;j<3;j++){
      const v=m.positions[3*m.indices[i]+j]
      if(!Number.isFinite(v)||Math.abs(v)>1e8)fail('The model has invalid coordinates.')
      xyz[3*i+j]=v
      min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v)
   }
 }
 if(min.filter((v,i)=>max[i]-v>1e-6).length<2)fail('No measurable faces in this part.')
 return {xyz,min,max,...cylinders(k,part)}
}
