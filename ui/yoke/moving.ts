import {Shell} from '../scene/model'
import {placedModels,world} from '../partModels'
import {referenceChunk} from '../scene/reference'
import {modelRings} from '../scene/referenceOutline'
import {yokeArm,yokeMesh} from '../scene/yokeBody'
import type {Frame} from '../linkage/model'
import type {Scene,V} from '../types'
import {mounted,place,posedChunk} from './placement'

// Keep the arm meshes and imported parts in exactly the same coordinates as
// the clearance solver. Baking the transform works for orbit, GLB and picks.
export function movingSurfaces(shell:Shell,scene:Scene,frame:Frame,includeModels=true){
 const part=mounted(scene,frame)
 if(!part)return false
 const {neutral,pose}=part
 const models=includeModels?placedModels(neutral).filter(p=>p.model.mount==='yoke'):[]
 const show=(left:boolean)=>!models.some(p=>p.left===left||p.model.side==='whole')
 const reference=new Shell(true)
 const arms=yokeMesh(reference,neutral,show,false,key=>reference.part(key))
 const pieces=reference.parts()
 for(const mesh of pieces){
   const side=mesh.component==='drive'?'Drive':mesh.component==='left'?'Non-drive':'Bridge'
   shell.part('Suspension / Yoke · '+side)
   shell.surface(posedChunk(mesh,pose))
 }
 for(const [i,p] of models.entries()){
   shell.part('Suspension / Yoke model '+(i+1)+' · '+(p.model.side==='whole'?'Complete':p.left?'Non-drive':'Drive'))
   shell.surface(posedChunk(referenceChunk(p),pose))
 }
 return (!show(false)||!!arms.drive)&&(neutral.doc.design.g.yokeDs||!show(true)||!!arms.left)
}

export function movingOutlines(scene:Scene,frame?:Frame){
 const m=mounted(scene,frame)
 const outlines:{points:V[],left:boolean,model:boolean}[]=[]
 if(!m)return outlines
 const {neutral,pose}=m
 const models=placedModels(neutral).filter(p=>p.model.mount==='yoke')
 for(const left of [true,false]){
   if(left&&neutral.doc.design.g.yokeDs)continue
   const part=models.find(p=>p.left===left||p.model.side==='whole')
   if(part){
     if(part.model.side==='whole'&&left)continue
     for(const path of modelRings(part.model))outlines.push({points:path.map(v=>place(world(part,v),pose)),left,model:true})
   }else{
     const arm=yokeArm(neutral,left)
     if(arm){
       outlines.push({points:arm.profile.map(v=>place(v,pose)),left,model:false})
       const depth=arm.fit?.spec.depth??arm.part?.depth??0
       const wall=arm.fit?.spec.kind==='socket'?arm.fit.spec.wall||0:0
       const radius=(arm.fit?.spec.diameter??arm.part?.plug??0)/2+wall
       if(depth>0&&radius>0){
         const p=(x:number,h:number)=>place({
            x:arm.stop.x+arm.shoulderAxis.x*x+arm.endUp.x*h,
            y:arm.stop.y+arm.shoulderAxis.y*x+arm.endUp.y*h,
            z:arm.stop.z+arm.shoulderAxis.z*x+arm.endUp.z*h
         },pose)
         const d=arm.fit?.spec.kind==='socket'?-depth:depth
         outlines.push({points:[p(0,radius),p(d,radius),p(d,-radius),p(0,-radius)],left,model:false})
       }
     }
   }
 }
 return outlines
}
