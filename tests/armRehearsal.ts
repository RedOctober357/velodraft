import assert from 'node:assert/strict'
import type {Arm} from '../ui/linkage/members'
import {feedPlace} from '../ui/shop'
import {armPlan} from '../ui/linkage/memberForm'
import {stockSection} from '../ui/scene/moving'
import {forming,bendCamera,bendMesh} from '../ui/scene/forming'
import {X,transform,cross,Basis} from '../ui/scene/model'
import type {V} from '../ui/types'
import {sub,unit,dist,delta,cos,sin,dot,pt} from '../ui/math'
import practice from '../packaging/arm-practice.json'

export function checkArmReplay(call:(s:string,a:object)=>any){
 assert.deepEqual([0,90,180,270,269.07,45,-20,720].map(feedPlace),['Up','Right','Down','Left','Left · 0.93° down','Right · 45° up','Up · 20° left','Up'])
 const {design}=call('new',{bike:'trail',...practice})
 const study=call('suspension',{design,samples:5,gears:false})
 let total=0,err=0
 const near=(n:number)=>{total++;err=Math.max(Math.abs(n),err);assert.ok(Math.abs(n)<.000002,'Residual '+n)}
 const same=(p:V,q:V)=>near(dist(p,q))
 const exercise=(m:Arm,all=false)=>{
   if(m.developed==null||!m.bends.length)return
   const plan=armPlan(m),die=m.dieClock
   const i=plan.rows.length-1,row=plan.rows[i],done=forming(plan,i,die,2)
   const tangent=unit(sub(row.corner,row.start)),normal=unit(sub(row.center,row.start))
   const body:Basis=[tangent,normal,cross(tangent,normal)]
   for(let k=0;k<m.path.length;k++){
     const q=stockSection(m,k)
     const pose=done.at(m.lead+m.path[k].run)
     same(transform(done.machine,pose.center),transform(body,sub(q.point,row.start)))
     same(transform(done.machine,pose.axis),transform(body,q.tangent))
     same(transform(done.machine,pose.single),transform(body,q.single))
     same(transform(done.machine,pose.edge),transform(body,q.double))
   }
   let previous=0
   for(const [i,b] of m.bends.entries()){
     const init=forming(plan,i,die,0),index=forming(plan,i,die,1)
     near(index.roll-b.stockTurn)
     near(delta(init.stripe-previous))
     near(delta(index.stripe-b.stripeClock))
     near(delta(index.clockDouble-b.stripeClock-90))
     previous=b.stripeClock
     for(const t of [0,.23,.7,1,1.18,1.55,2]){
       const pose=forming(plan,i,die,t)
       same(pose.at(b.mark).axis,X)
       near(delta(pose.stripe-(b.stripeClock-(1-Math.min(t,1))*b.stockTurn)))
       const end=pose.at(b.endMark)
       near(dot(end.axis,X)-cos(pose.theta))
       near(dot(end.axis,pose.N)-sin(pose.theta))
       near(dist(end.center,pose.at(m.blank!).center)-(m.blank!-b.endMark))
       if(i)same(pose.at(b.mark-.000001).single,pose.at(b.mark).single)
     }
     if(all)for(const view of ['angle','flat','from'] as const){
       const camera=bendCamera(m,plan,i,die,view)
       for(const t of [0,.5,1,1.5,2]){
         const mesh=bendMesh(m,plan,i,die,t)
         assert.ok(mesh.parts.length>2)
         for(const chunk of mesh.parts){
            const data=chunk.data
            for(let j=0;j<data.length;j+=6){
               const q=transform(camera.basis,sub(pt(data[j],data[j+1],data[j+2]),camera.origin))
               assert.ok(Math.abs(q.x)<camera.width/2&&Math.abs(q.y)<camera.height/2)
            }
         }
       }
     }
   }
 }
 for(const m of study.armTubes)exercise(m,true)
 for(const radius of [1300,4500]){
   const drive={dieClock:90,bends:[{at:47,rise:1.5,outward:1.3,radius}]}
   const {design:d}=call('new',{bike:'trail',layout:'horst',patch:{linkage:{hardware:{members:{AB:{drive}}}}}})
   const check=call('suspension',{design:d,samples:3,gears:false})
   for(const m of check.armTubes){
      assert.ok(m.blank>0)
      const plan=armPlan(m),camera=bendCamera(m,plan,0,90,'flat')
      assert.ok(camera.width<m.blank*1.3)
      exercise(m,true)
   }
 }
 for(const dieClock of [0,90,135,180,233,315,360]){
   const drive={dieClock,bends:[{at:14,rise:-2,outward:3,radius:64},{at:29,rise:3,outward:8,radius:90},
     {at:45,rise:4,outward:7,radius:102},{at:66,outward:9,radius:65},
     {at:80,rise:2,outward:7,radius:76.2},{at:91,rise:3,outward:2,radius:70}]}
   const {design:d}=call('new',{bike:'trail',layout:'horst',patch:{linkage:{hardware:{members:{AB:{drive}}}}}})
   const report=call('suspension',{design:d,samples:3,gears:false})
   for(const a of report.armTubes){
     assert.equal(a.bends.length,6);exercise(a)
   }
 }
 console.log('PASS '+total+' moving bender checks, axes, raw marks, both stripes, three views and six bends per hand. Max error '+err)
}
