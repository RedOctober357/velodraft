// Worker only. Create separate named boundary-representation solids and
// verify the resulting STEP file by reading it back before enabling Save.
import type {OcctKernel,ShapeHandle,Color3} from 'occt-wasm'
import type {V} from '../types'
import type {FrameStep,StepResult,StepSection} from './frameStep'
import {pt,mul,add,sub,dist,unit} from '../math'

const tau=2*Math.PI
function solid(k:OcctKernel,rows:StepSection[]){
 const start=rows[0],end=rows.at(-1)!
 if(rows.every(r=>!r.fh&&!r.fw&&Math.abs(r.h-r.b)<1e-7&&dist(r.axis,start.axis)<1e-7)){
    // A revolved section preserves actual cylinders, cones, taper lengths
    // and abrupt butt shoulders as analytic features, including the bore.
    const path=[start.p,...rows.map(r=>add(r.p,mul(start.n,r.h))),end.p]
    const wire=k.makeWire(path.map((p,i)=>k.makeLineEdge(p,path[(i+1)%path.length])))
    return k.revolve(k.makeFace(wire),{point:start.p,direction:start.axis},tau)
 }
 const wire=(r:StepSection)=>{
   const {p,axis,n,w,h,b,fh,fw}=r
   const at=(u:number,v:number)=>add(p,add(mul(n,u),mul(w,v)))
   const edge=(o:V,a:number,b:number,t0:number,t1:number)=>a>=b?
      k.makeEllipseArc(o,axis,a,b,t0,t1,n):k.makeEllipseArc(o,axis,b,a,t0-tau/4,t1-tau/4,w)
   const edges:ShapeHandle[]=[]
   if(!fh&&!fw)edges.push(edge(p,h,b,0,tau))
   else if(Math.min(h-fh,b-fw)<.0001){
      const corners=[at(h,b),at(-h,b),at(-h,-b),at(h,-b)]
      corners.forEach((q,i)=>edges.push(k.makeLineEdge(q,corners[(i+1)%4])))
   }else{
      const a=h-fh,c=b-fw
      if(fw)edges.push(k.makeLineEdge(at(h,-fw),at(h,fw)))
      edges.push(edge(at(fh,fw),a,c,0,tau/4))
      if(fh)edges.push(k.makeLineEdge(at(fh,b),at(-fh,b)))
      edges.push(edge(at(-fh,fw),a,c,tau/4,tau/2))
      if(fw)edges.push(k.makeLineEdge(at(-h,fw),at(-h,-fw)))
      edges.push(edge(at(-fh,-fw),a,c,tau/2,3*tau/4))
      if(fh)edges.push(k.makeLineEdge(at(-fh,-b),at(fh,-b)))
      edges.push(edge(at(fh,-fw),a,c,3*tau/4,tau))
   }
   return k.makeWire(edges)
 }
 return k.loft(rows.map(wire),true,true)
}
function mesh(k:OcctKernel,shape:ShapeHandle){
 const m=k.meshShape(shape,{linearDeflection:.10,angularDeflection:.22})
 if(!m.triangleCount||m.triangleCount>240000)throw Error('Preview triangle limit')
 const data=new Float32Array(m.indices.length*6)
 // Turn the CAD axes back to Velodraft's side-view frame.
 const point=(i:number)=>{const a=m.indices[i]*3;return pt(m.positions[a],m.positions[a+2],-m.positions[a+1])}
 for(let i=0;i<m.indices.length;i+=3){
   const a=point(i),b=point(i+1),c=point(i+2),u=sub(b,a),v=sub(c,a)
   const n=unit(pt(u.y*v.z-u.z*v.y,u.z*v.x-u.x*v.z,u.x*v.y-u.y*v.x))
   for(const [j,p] of [a,b,c].entries())data.set([p.x,p.y,p.z,n.x,n.y,n.z],(i+j)*6)
 }
 if(!data.every(Number.isFinite))throw Error('Invalid preview')
 return data
}
function linearRGB(col:string):Color3{
 const rgb=parseInt(col.slice(1),16)
 const convert=(n:number)=>{const v=(n&255)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
 return [convert(rgb>>16),convert(rgb>>8),convert(rgb)]
}
export function writeStep(k:OcctKernel,job:FrameStep,progress?:(what:string)=>void):StepResult{
 let context='',cuts=0,square=0
 const doc=k.createXCAFDocument()
 const pieces=new Map<string,ShapeHandle>(),meshes:StepResult['meshes']=[]
 const check=(shape:ShapeHandle)=>{
   const solids=k.getSubShapes(shape,'solid')
   if(solids.length!==1||!k.isValid(shape)||!(k.getVolume(shape)>1e-6))throw Error('Invalid solid')
   return solids[0]
 }
 try{
   doc.setLengthUnit('mm')
   const tools=new Map<string,ShapeHandle>()
   for(const q of job.bodies){
     context=q.name+' profile'
     progress?.(context)
     pieces.set(q.id,check(solid(k,q.outside)))
   }
   for(const q of job.tools){
     context=q.name+' cutter'
     tools.set(q.id,check(solid(k,q.outside)))
   }
   for(const q of job.bodies){
     let part=pieces.get(q.id)!
     progress?.(q.name)
     if(q.bore.length){
       context=q.name+' bore'
       part=check(k.cut(part,check(solid(k,q.bore))))
     }
     for(const id of q.targets){
       context=q.name+' joint with '+id.toUpperCase()
       const was=k.getVolume(part)
       part=check(k.cut(part,tools.get(id)??pieces.get(id)!))
       if(!(k.getVolume(part)<was-1e-5))throw Error('No intersection')
       cuts++
     }
     square+=q.square
     context=q.name+' solid'
     doc.addShape(part,{name:q.name,color:linearRGB(job.color)})
     meshes.push({id:q.id,data:mesh(k,part),volume:k.getVolume(part)})
   }
   context='STEP verification'
   progress?.('Checking the finished file')
   const step=doc.exportSTEP({unit:'mm',schema:'AP242'})
   if(!step.startsWith('ISO-10303-21;')||!step.trimEnd().endsWith('END-ISO-10303-21;')||step.length>24000000)throw Error('File size or header')
   const imported=k.importStep(step)
   const solids=k.getSubShapes(imported,'solid')
   if(solids.length!==meshes.length||!k.isValid(imported))throw Error('Reopened solid mismatch')
   const expected=meshes.map(m=>m.volume).sort((a,b)=>a-b)
   const measured=solids.map(s=>k.getVolume(s)).sort((a,b)=>a-b)
   if(measured.some((v,i)=>!(Math.abs(v-expected[i])<=.01+expected[i]*.0001)))throw Error('Reopened volume mismatch')
   return {step,meshes,cuts,square}
 }catch(e){
   const hint=context.includes('joint')?'Switch off joint trimming or review the intersection.':
       context.includes('bore')?'Check wall thickness or choose outside solids.':'Check the tube shapes or export a smaller group.'
   throw new Error('STEP could not verify '+context+'. '+hint,{cause:e})
 }finally{doc.close()}
}
