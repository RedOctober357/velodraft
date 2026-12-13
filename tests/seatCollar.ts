import assert from 'node:assert/strict'
import {seatCollar} from '../ui/seatCollar'
import {sub,dot,dist,pt} from '../ui/math'
import {Shell,RGB} from '../ui/scene/model'
import {seatHardware} from '../ui/scene/parts'
import {Sheet} from '../ui/print/draft'
import {frameArt,frameDefault} from '../ui/print/frame'
import {buildSpec} from '../ui/print/spec'
import {Doc,Scene,series} from '../ui/types'

export function checkSeatCollars(call:(command:string,params:Record<string,unknown>)=>any){
 const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-4,`${a} != ${b}`)
 let count=0
 for(const bike of series('bikes')){
   const doc:Doc=call('new',{bike:bike.id})
   const s=call('solve',{design:doc.design})
   const scene:Scene={s,doc},g=doc.design.g
   const c=seatCollar(scene)
   assert.equal(g.seatCollarDia,0)
   assert.ok(c.diameter>Math.max(doc.design.tubes.st.h2,doc.design.tubes.st.w2))
   close(dist(c.at(0),s.p.stTop),0)
   if(c.seal)close(dot(sub(c.seal.base,c.at(c.lip)),c.up),s.m.dropperExtension)
   assert.equal(!!c.seal,g.postType==='dropper')
   const hardware=new Shell()
   seatHardware(hardware,scene)
   const pieces=hardware.parts()
   for(const item of pieces)assert.ok(item.data.every(Number.isFinite))
   const body=pieces.find(q=>q.ink.every((a,i)=>a===RGB('#283341')[i]))!
   const x:number[]=[]
   for(let i=0;i<body.data.length;i+=6){
      const d=sub(pt(body.data[i],body.data[i+1],body.data[i+2]),s.p.stTop)
      x.push(dot(d,c.up))
   }
   close(Math.min(...x),-c.depth)
   close(Math.max(...x),c.lip)
   count++
 }
 const doc:Doc=call('new',{bike:'trail'})
 const scene:Scene={doc,s:call('solve',{design:doc.design})}
 const g=doc.design.g
 const draw=(view:'bike'|'frame'|'rider')=>{
   const q=new Sheet(300,200,view)
   frameArt(q,scene,{...frameDefault,view,dimensions:false},pt(114,148),.11,{x:0,y:0,w:300,h:200})
   return JSON.stringify(q.items)
 }
 const bare=draw('frame'),complete=draw('bike'),rider=draw('rider')
 const original=seatCollar(scene)
 g.collarDia=47
 close(seatCollar(scene).diameter,original.diameter)
 g.seatCollarDia=44
 close(seatCollar(scene).diameter,44)
 assert.equal(draw('frame'),bare)
 assert.notEqual(draw('bike'),complete)
 assert.notEqual(draw('rider'),rider)
 assert.ok(buildSpec(scene).some(p=>p.part==='Seat collar'&&p.detail.includes('44')))
 g.seatCollarDia=14
 assert.ok(seatCollar(scene).undersized)
 close(seatCollar(scene).diameter,original.diameter)
 g.seatCollarDia=0
 g.seatCollarLip+=scene.s.m.dropperExtension
 const flush=seatCollar(scene)
 close(dist(flush.at(flush.lip),flush.seal!.base),0)
 g.seatCollarLip=0
 assert.ok(seatCollar(scene).h>0)
 g.seatClamp=0
 assert.equal(seatCollar(scene).h,0)
 console.log('PASS seat collars in '+count+' assembled bikes, zero gap, frame and rider drawings')
}
