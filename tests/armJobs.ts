import assert from 'node:assert/strict'
import practice from '../packaging/arm-practice.json'
import {armId,Doc,firstPrefs} from '../ui/types'
import {lastSetup,newJob,changeJob,prepareJob,standardMethod,recordWork,statuses,setupDiff,tag,jobSteps,Method} from '../ui/jobs'
import {movingMethod} from '../ui/linkage/memberJob'
import {kitSummary} from '../ui/print/guides'
import {revisionPlan} from '../ui/print/changes'
import {armPacket} from '../ui/print/armTraveler'
import {traveler} from '../ui/print/traveler'
import {Report} from '../ui/linkage/model'

export async function checkArmJobs(call:(s:string,args:Record<string,unknown>)=>any){
 const doc:Doc=call('new',{bike:'trail',...practice}),shop=firstPrefs.shop
 const context=(doc:Doc)=>{
   const design=doc.design
   return {doc,s:call('solve',{design}),print:firstPrefs.print,shop,motion:call('suspension',{design,gears:false}) as Report,
     ...call('shop_miters',{design}),runs:call('schedules',{design,options:shop.schedule})}
 }
 const c=context(doc),method:Method={orders:{},paired:false,armFirst:{'BC-N':'C','AB-D':'B'},armKit:true}
 const {setup,proof}=await prepareJob(c,method)
 const arm=(id:string)=>setup.ops.filter(o=>o.tube===id)
 assert.equal(setup.ops.filter(o=>armId(o.tube)).length,26)
 assert.ok(!setup.ops.filter(o=>armId(o.tube)).some(o=>o.hold))
 assert.deepEqual(arm('BC-N').map(o=>o.title),['Identify stock','Mark blank','Form bend 1','Mill C','Mill B','Dry fit'])
 assert.equal(arm('BC-D')[3].title,'Mill B')
 assert.match(arm('AB-D')[1].details.join(' '),/429.05.*110.76.*272.68.*73.98.*367.97/)
 assert.match(arm('BC-N')[1].details.join(' '),/raw B/)
 assert.match(arm('AB-D')[4].details.join(' '),/B at saw.*Ø32 mm.*Single You.*Double Top/)
 assert.deepEqual(movingMethod(method),standardMethod)
 const pages=proof.pages
 assert.equal(kitSummary(pages).count,8)
 const n=pages.find(p=>p.name.includes('BC')&&p.name.includes('Non-drive')&&p.name.includes('Axle carrier'))!
 const text=JSON.stringify(n)
 assert.match(text,/Mill C first.*Feed stays B to C.*1 · C at saw.*2 · B at saw/)
 assert.equal(pages.filter(p=>p.name.includes('End wraps')).length,4)
 let job=newJob(doc,'trial.velo','Test',setup)
 assert.equal(tag(job,'AB-N'),'Test-ABN')
 const work=(op:string)=>{job=recordWork(job,op,'done','42 mm','measured on scrap')}
 const state=(id:string)=>statuses(job).find(p=>p.op.id===id)!.state
 for(const o of setup.ops.filter(o=>armId(o.tube)))work(o.id)
 assert.equal(state('AB-N.fit'),'done')
 assert.equal(state('BC-N.fit'),'done')
 job=recordWork(job,'BC-N.joint.C','rework','','Check the actual lug')
 assert.equal(state('BC-N.joint.B'),'blocked')
 assert.equal(state('AB-N.fit'),'done')
 assert.equal(state('BC-D.fit'),'done')
 assert.equal(state('linkage.sweep'),'blocked')
 assert.throws(()=>work('BC-N.fit'))
 work('BC-N.joint.C')
 assert.equal(state('BC-N.joint.B'),'review')
 assert.equal(state('BC-N.fit'),'blocked')
 work('BC-N.joint.B')
 work('BC-N.fit')
 const next=await prepareJob(c,{...method,armFirst:{'AB-D':'B'}})
 const diff=setupDiff(setup,next.setup)
 assert.deepEqual(diff.changed.filter(o=>armId(o.tube)).map(o=>o.id),['BC-N.joint.B','BC-N.joint.C','BC-N.fit'])
 const updated=await revisionPlan(c,setup.record,next.proof)
 assert.ok(updated.updated)
 job=changeJob(job,next.setup)
 assert.equal(state('BC-N.bend.1'),'done')
 assert.equal(state('BC-N.joint.B'),'review')
 assert.equal(state('BC-D.joint.B'),'done')
 job=changeJob(job,{...setup,key:'back'})
 assert.equal(state('BC-N.joint.C'),'review')
 const backup=()=>structuredClone({format:'velodraft.workshop',version:1,print:c.print,shop,book:{version:1,jobs:[job],bends:[],scale:[],calibrations:[]}})
 call('check_workshop',backup())
 for(const error of ['wrong end','wrong arm','damaged log','out of order','flag']){
   const v=backup(),original=v.book.jobs[0].editions[0]
   if(error==='wrong end')original.armFirst!['BC-N']='A'
   if(error==='wrong arm')original.armFirst!['XX-D']='X'
   if(error==='flag')Object.assign(original,{armKit:'true'})
   if(error==='damaged log')original.ops=original.ops.filter(o=>o.id!=='AB-N.joint.B')
   if(error==='out of order')original.armFirst!['BC-N']='B'
   assert.throws(()=>call('check_workshop',v),/arm|joint|tube|bend|operation/i)
 }
 const copy=(drive:object)=>context(call('update',{doc,patch:{linkage:{hardware:{members:{AB:{drive}}}}}}))
 const issue=copy({finish:{target:null}})
 const held=jobSteps(issue,method).ops.filter(o=>o.hold)
 assert.ok(held.some(o=>o.id==='AB-D.joint.B'&&!o.details.length))
 assert.ok(!held.some(o=>o.tube==='AB-N'))
 const invalid=copy({bends:[{at:50,rise:80,radius:2300}]})
 const report=await prepareJob(invalid,method)
 assert.ok(report.setup.ops.some(o=>o.id==='AB-D.layout'&&o.hold))
 assert.ok(!report.setup.ops.some(o=>o.id.startsWith('AB-D.bend.')))
 const radius=copy({bends:[{at:25,outward:19,rise:4,radius:101.6},{at:65,outward:10,rise:10,radius:101.6}]})
 const changed=setupDiff(setup,{...setup,...jobSteps(radius,method)})
 const affected=changed.changed.map(o=>o.id)
 assert.ok(affected.includes('AB-D.layout')&&affected.includes('AB-D.fit')&&affected.includes('linkage.sweep'))
 assert.ok(!affected.some(k=>k.startsWith('AB-N.')||k.startsWith('BC-')||k==='linkage.pivots'))
 assert.equal(lastSetup(job).key,'back')
 const lines=traveler(c,job,'BC-N')
 assert.match(JSON.stringify(lines),/Test-BCN.*Mill C → B.*Raw B zero/)
 assert.equal(lines.length,1)
 for(const paper of ['A4','Letter'] as const){
   const page={...c,print:{...c.print,paper}}
   const fresh=newJob(doc,'trial.velo','Trial',setup)
   for(const id of ['AB-D','BC-N','AB-N','BC-D']){
     assert.equal(traveler(page,fresh,id).length,1)
     const bundle=traveler(page,fresh,id,true)
     assert.equal(bundle.length,8)
     assert.match(JSON.stringify(bundle[0]),new RegExp('Raw '+id[0]+' zero.*1 · '+(setup.armFirst?.[id]||id[0])+' at saw.*Dry fit'))
     assert.equal(bundle.filter(q=>q.name.startsWith('Scale check')).length,2)
     assert.ok(bundle.at(-1)!.name.includes('End wraps'))
     assert.equal(kitSummary(bundle).count,2)
   }
   const bad=traveler({...issue,print:page.print},newJob(doc,'trial.velo','Hold',(await prepareJob(issue,method)).setup),'AB-D',true)
   assert.ok(!bad.some(p=>p.name.includes('End wraps')))
   assert.match(JSON.stringify(bad[0]),/Measure target OD/)
   const full=armPacket(page,fresh)
   assert.equal(full.length,29)
   assert.equal(full.filter(q=>q.name.startsWith('Scale check')).length,2)
   assert.deepEqual(full[0].links.map(l=>l.index),[1,2,3,5,11,17,23])
   for(const sheet of full.slice(1))assert.equal(sheet.links.at(-1)!.index,0)
   const stopped=recordWork(fresh,'BC-N.joint.C','rework','','Review the hand')
   const parts=armPacket(page,stopped)
   for(const sheet of parts.slice(-6))assert.match(JSON.stringify(sheet),/STOP · REWORK.*Trial-BCN/)
   assert.ok(!JSON.stringify(parts.slice(5,-6)).includes('STOP · REWORK'))
   assert.throws(()=>traveler({...page,motion:radius.motion},job,'AB-D'),/Check the current setup/)
   assert.throws(()=>traveler({...page,motion:undefined},job,'AB-D'),/suspension study/)
 }
 assert.ok(traveler(c,job).filter(q=>q.name.startsWith('Test-')).length>=4)
 assert.ok(!JSON.stringify(lines).includes('Test-BCD'))
 console.log('PASS 26 independent moving tube operations, first joints, guide cards, revised plans, rework, traveler and validated backups')
}
