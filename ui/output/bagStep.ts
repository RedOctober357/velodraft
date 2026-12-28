// Only geometry and a single swatch enter the isolated Open CASCADE worker.
import type {OcctKernel,Color3} from 'occt-wasm'
import type {V} from '../types'
import {mul,dist,pt} from '../math'
import {type BagShape,bagCad,panelWorld,sideLabel} from './bagShape'

function color(value:string):Color3{
 const linear=(offset:number)=>{
   const v=Number.parseInt(value.slice(offset,offset+2),16)/255
   return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
 }
 return [linear(1),linear(3),linear(5)]
}
export function bagStep(k:OcctKernel,body:BagShape){
 const doc=k.createXCAFDocument()
 const expected=body.volume??body.area*body.width
 const surface=body.surface??(2*body.area+body.perimeter*body.width)
 const matches=(volume:number)=>Math.abs(volume-expected)<.01+expected*.0005
 const centers:V[]=[]
 try{
   doc.setLengthUnit('mm')
   for(const pose of body.poses){
     // For a shaped bag intersect the analytic face extrusion with the
     // side silhouette. Overrun both ends so only the side tool sets depth.
     const extra=body.sideProfile?2:0
     const to=(v:V)=>bagCad(panelWorld(pose,v,-body.width/2-extra))
     const edges=body.path.map(s=>s.kind==='arc'?k.makeArcEdge(to(s.a),to(s.mid!),to(s.b)):
       s.kind==='curve'?k.makeBezierEdge([s.a,s.c1!,s.c2!,s.b].map(to)):k.makeLineEdge(to(s.a),to(s.b)))
     const face=k.makeFace(k.makeWire(edges))
     const w=bagCad(mul(pose.n,body.width+2*extra))
     let solid=k.extrude(face,w.x,w.y,w.z)
     if(body.sideProfile){
       const {bounds:b,sideProfile:s}=body
       const at=(level:number,d:number)=>bagCad(panelWorld(pose,pt(b.left-extra,b.bottom+b.h*level),body.width*(d-.5)))
       const outline=[...s.map(v=>at(v.level,v.front)),...s.slice().reverse().map(v=>at(v.level,v.back))]
       const wire=k.makeWire(outline.map((a,i)=>k.makeLineEdge(a,outline[(i+1)%outline.length])))
       const length=bagCad(mul(pose.u,b.w+2*extra))
       const tool=k.extrude(k.makeFace(wire),length.x,length.y,length.z)
       const shaped=k.common(solid,tool)
       const pieces=k.getSubShapes(shaped,'solid')
       if(pieces.length!==1)throw Error('Side profile split the solid')
       solid=pieces[0]
     }
     if(!k.isValid(solid)||!matches(k.getVolume(solid)))throw Error('Invalid bag extrusion')
     centers.push(k.getCenterOfMass(solid))
     const suffix=pose.side==='center'?'':' - '+sideLabel(pose.side)
     doc.addShape(solid,{name:body.name+suffix,color:color(body.color)})
   }
   const step=doc.exportSTEP({unit:'mm',schema:'AP242'})
   if(!step.startsWith('ISO-10303-21;')||!step.includes('AP242_')||!step.trimEnd().endsWith('END-ISO-10303-21;')||step.length>24000000)throw Error('STEP file header or size')
   const reopened=k.importStep(step),solids=k.getSubShapes(reopened,'solid')
   if(!k.isValid(reopened)||solids.length!==body.poses.length)throw Error('Reopened solid differs from the panel')
   for(const s of solids){
     if(!matches(k.getVolume(s))||Math.abs(k.getSurfaceArea(s)-surface)>.01+surface*.0005)throw Error('Incorrect panel dimensions')
     // STEP readers need not preserve the order of a left/right pair.
     const c=k.getCenterOfMass(s),i=centers.findIndex(p=>dist(c,p)<.01)
     if(i<0)throw Error('Solid placement changed')
     centers.splice(i,1)
   }
   return step
 }catch(cause){
   throw new Error('STEP could not verify the bag solid. Check tight curves and overlapping edges, or save the outline.',{cause})
 }finally{doc.close()}
}
