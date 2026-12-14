import assert from 'node:assert/strict'
import {mergeCylinders,projectCylinders,seatPick} from '../ui/stepFaces'
import {axes,parseHardwareMesh,planeOptions,type Surface} from '../ui/hardwareMesh'
import {packModel,placeModel,placement,meshPoints,type Register} from '../ui/partModels'
import {fromDrawing,bodyPoint,setBody} from '../ui/hardwareFit'
import {pt,vec,cos,sin,delta} from '../ui/math'
import type {Doc,Scene} from '../ui/types'

const near=(a:number,b:number,tolerance=1e-5)=>assert(Math.abs(a-b)<=tolerance,a+' versus '+b)
export function checkStep(call:(cmd:string,args:Record<string,unknown>)=>any){
 const pad=(angle:number,start=0,end=22,arc=45):Surface=>({
    a:pt(15,0,start),b:pt(15,0,end),arc,diameter:34.925,out:vec(angle),
    inward:false,partial:false,count:1
 })
 const half=mergeCylinders([pad(22.5,0,7),pad(-22.5),pad(22.5,22,7)])
 assert.equal(half.length,1)
 near(half[0].out.x,1)
 near(half[0].out.y,0)
 near(half[0].arc,90)
 assert.equal(half[0].count,3)
 // The STEP exporter can split across the angular seam or reverse an axis.
 const across=mergeCylinders([pad(-157.5),pad(157.5,22,0)])
 assert.equal(across.length,1)
 near(across[0].out.x,-1)
 for(const p of [pad(-24),pad(12),pad(-22.5,.1),pad(22.5,22.1,23),
     {...pad(-22.5),inward:true},{...pad(-22.5),diameter:33}])
   assert.equal(mergeCylinders([pad(22.5),p]).length,2)
 const doc:Doc=call('new',{bike:'trail',name:'Portable references',patch:{g:{
   sliderModel:'dso22',sliderLift:22.28,sliderAxis:12,sliderPosition:3,yoke:true,yokeLength:94.5,yokeOffset:1
 }}})
 const scene:Scene={doc,s:call('solve',{design:doc.design})}
 const mesh=parseHardwareMesh('local.obj',new TextEncoder().encode(
   'v 2 0 0\nv 52 0 0\nv 2 30 0\nv 2 0 12\nf 1 2 3\nf 1 2 4\nf 2 3 4\nf 1 3 4').buffer)
 const bore={...pad(0,2,22,100),inward:true,diameter:30.925}
 const standard={plane:'XY',invert:false,reverse:false,flip:false,scale:1,depth:'inner' as const,out:0,leftWhole:false}
 const projected=(more:Surface[])=>projectCylinders(mesh,[...half,...more],standard)[0]
 assert.equal(projected([bore]).wall,2)
 assert.equal(projected([{...bore,out:vec(85)}]).wall,0)
 assert.equal(projected([bore,{...bore,diameter:31}]).wall,0)
 assert.equal(projected([]).wall,0)
 assert.equal(projected([bore]).od,34.925)
 const axis={...pad(0,0,12,360),a:pt(2,0,0),b:pt(8,4,3)}
 let total=0
 for(const [plane] of planeOptions)for(const invert of [true,false])for(const reverse of [true,false])
 for(const flip of [true,false])for(const scale of [1,2.54]){
    const {x,y,z,sign}=axes(mesh,plane)
    const q={plane,invert,reverse,flip,scale,depth:'inner' as const,out:-3,leftWhole:false}
    const cylinder=projectCylinders(mesh,[axis],q)[0]
    const plug={kind:'plug' as const,n:0,wall:0,useB:false}
    const info=seatPick(cylinder,plug,reverse,false)
    const socket=seatPick(cylinder,{...plug,kind:'socket',useB:true},reverse,false)
    const reversed=seatPick(cylinder,{...plug,useB:true},reverse,false)
    const components=[6,4,3],len=Math.sqrt(61)
    near(info.width,len*scale)
    near(cos(info.elevation)*cos(info.splay),components[x]*(reverse?-1:1)/len)
    near(sin(info.elevation)*cos(info.splay),components[y]*(invert?-1:1)/len)
    near(sin(info.splay),components[z]*(invert?-1:1)*(flip?-1:1)*sign/len)
    near(info.elevation,socket.elevation)
    near(info.splay,socket.splay)
    near(Math.abs(delta(reversed.elevation-info.elevation)),180)
    near(reversed.splay,-info.splay)
    const register:Register={...q,mount:'dropout',side:'pair',zero:info.pin}
    const part=packModel(scene,mesh,register)
    assert.equal(part.vertices,4)
    assert.equal(part.faces,4)
    const right=meshPoints(placement(scene,part,false)),left=meshPoints(placement(scene,part,true))
    near(right.xyz[0],scene.s.p.rear.x,.0001)
    near(right.xyz[1],scene.s.p.rear.y,.0001)
    near(right.xyz[2],doc.design.g.hubWidth/2+info.pin.z,.0001)
    for(let i=0;i<right.xyz.length;i++)near(right.xyz[i],i%3===2?-left.xyz[i]:left.xyz[i])
    assert.equal(placeModel([{...part,side:'drive'},{...part,side:'left'}],part).length,1)
    total++
 }
 const g=doc.design.g
 const q=pt(44,-13,19)
 const pos=bodyPoint(setBody(g,'cs',q),'cs')
 near(pos.x,q.x);near(pos.y,q.y);near(pos.z,q.z)
 doc.hardware={...doc.hardware,dropout:'STRATO_DSO-22',yoke:'STRATO_MTB'}
 const {next}=fromDrawing(doc,doc.design)
 assert.deepEqual(next.g,doc.design.g)
 assert.equal(next.hoods?.length,4)
 assert(next.hoods?.every(h=>h.draft&&h.od===34.925&&h.width===22&&h.arc===90))
 assert.equal(next.stayJoints?.length,2)
 assert(next.stayJoints?.every(j=>j.draft&&j.diameter===0&&j.depth===0&&j.datum==='cut'))
 assert(!fromDrawing(doc,next).label)
 console.log('PASS STEP cylinders, seam, gaps, axes, handedness, DSO-22 and yoke references,',total,'registrations')
}
