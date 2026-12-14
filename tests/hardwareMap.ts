import assert from 'node:assert/strict'
import {mapHardware,verifyHardware,type HardwareInput} from '../ui/hardwareMap'
import {bestPlane,meshProjection,parseHardwareMesh,planeOptions} from '../ui/hardwareMesh'
import {pt} from '../ui/math'
import type {Doc,Scene} from '../ui/types'
export function checkHardwareMap(call:(cmd:string,args:Record<string,unknown>)=>any){
 const bytes=(s:string)=>new TextEncoder().encode(s).buffer
 const raw='solid part\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 8e1 0 0\nvertex 0 60.0 0\nendloop\nendfacet\nendsolid part'
 const mesh=parseHardwareMesh('part.stl',bytes(raw))
 assert.equal(bestPlane(mesh),'XY')
 const mask=meshProjection(mesh,'XY')
 const alpha=(u:number,v:number)=>mask.pixels[(Math.floor(v*mask.height)*mask.width+Math.floor(u*mask.width))*4+3]
 assert.equal(alpha(.15,.8),255);assert.equal(alpha(.8,.15),0)
 assert.throws(()=>meshProjection(mesh,'XZ'),/edge-on/)
 assert.throws(()=>parseHardwareMesh('part.stl',bytes(raw.replace('8e1','nan'))))
 assert.throws(()=>parseHardwareMesh('part.stl',bytes(raw.replace('endfacet',''))))
 assert.throws(()=>parseHardwareMesh('part.obj',bytes('v 0 0 0\nf 1 2 3')))
 assert.throws(()=>parseHardwareMesh('part.stl',new ArrayBuffer(16*1024*1024+1)))
 const binary=new ArrayBuffer(134),dv=new DataView(binary)
 dv.setUint32(80,1,true)
 mesh.xyz.forEach((v,k)=>dv.setFloat32(96+k*4,v,true))
 assert.deepEqual(parseHardwareMesh('part.stl',binary).xyz,mesh.xyz)
 dv.setFloat32(108,Infinity,true)
 assert.throws(()=>parseHardwareMesh('bad.stl',binary))
 const obj=parseHardwareMesh('private.obj',bytes('mtllib unused.mtl\nv 2 0 0\nv 52 0 0\nv 2 30 0\nv 2 0 12\nf -4 -3 -2\nf 1/2 2/3 4/4\nf 1 3 4\nf 2 3 4'))
 for(const [axes] of planeOptions){
    const {w,h}=meshProjection(obj,axes)
    const span={X:50,Y:30,Z:12}
    assert.equal(w,span[axes[0] as keyof typeof span]);assert.equal(h,span[axes[1] as keyof typeof span])
 }
 const scene=(doc:Doc):Scene=>({doc,s:call('solve',{design:doc.design})})
 let cases=0
 for(const csShift of [-9,0,12]){
   const base=scene(call('new',{name:'Hardware',bike:'trail',patch:{g:{csShift,asymmetric:true,leftCsX:23,leftCsY:7}}}))
   for(const yoke of [false,true])for(const left of [false,true])for(const reverse of [false,true]){
      const d=reverse?-4:4
      const marks={zero:pt(250,250),cs:yoke?pt(250-d*112.5,200):pt(250+d*26,261),ss:pt(250+d*14.5,169)}
      const args:HardwareInput={yoke,left,reverse,csInset:-3,ssInset:7,width:44.5,scale:.25,driveOnly:false,marks}
      const plan=mapHardware(base,args)!
      const changed=scene(call('update',{doc:base.doc,patch:plan.patch}))
      verifyHardware(changed,plan.points,yoke)
      const g=changed.doc.design.g
      if(yoke){
         const p=changed.s.tubes[left?'csL':'cs'].b
         assert.ok(Math.abs(p.x+112.5)<.001&&Math.abs(p.y-12.5)<.001&&p.z===(left?-44.5:44.5))
      }else{
         assert.equal(left?g.leftCsX:g.csEndX,26)
         assert.equal(left?g.leftCsY:g.csEndY,-2.75)
         assert.equal(left?g.leftSsX:g.ssEndX,14.5)
         assert.equal(left?g.leftSsY:g.ssEndY,20.25)
         assert.equal(left?g.csEndX:g.leftCsX,left?base.doc.design.g.csEndX:base.doc.design.g.leftCsX)
         assert.throws(()=>mapHardware(base,{...args,csInset:g.hubWidth/2}))
         const flange=(id:string)=>({id,x:0,y:1,od:35,width:16,inner:0,clock:60,arc:90,thickness:2})
         const trial=structuredClone(base)
         trial.doc.design.hoods=['cs','csL','ss','ssL'].map(flange)
         const single=mapHardware(trial,{...args,marks:{...marks,ss:undefined}})!
         assert.deepEqual(single.patch.hoods!.filter(h=>h.draft).map(h=>h.id),[left?'csL':'cs'])
         assert.ok(trial.doc.design.hoods.every(h=>!h.draft))
      }
      cases++
   }
 }
 console.log('PASS Hardware drawings, 6 mesh views, binary and ASCII STL, OBJ, held flanges and',cases,'independent point solutions')
}
