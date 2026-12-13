import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {Doc,firstPrefs} from '../ui/types'
import {newLot} from '../ui/rack'
import {costSummary,charge,numeric,initialEstimate,refresh,estimateCsv,freeze,publicQuote,lineCost,stockMode,emptyLine} from '../ui/cost'
const call=(cmd:string,args:Record<string,unknown>)=>{
 const r=JSON.parse(execFileSync('target/debug/engine.exe',[],{windowsHide:true,input:JSON.stringify({cmd,args})+'\n',maxBuffer:32e6,encoding:'utf8'}))
 if(r.error)throw Error(r.error)
 return r.value
}
const scene=(doc:Doc,shop=firstPrefs.shop)=>({doc,s:call('solve',{design:doc.design,choices:doc.hardware.choices}),
 runs:call('schedules',{design:doc.design,options:shop.schedule}),pats:call('patterns',{design:doc.design}),shop,print:firstPrefs.print})
function costs(){
 assert.equal(charge(80000,'markup',2500),100000)
 assert.equal(charge(80000,'margin',2500),106667)
 assert.equal(charge(0,'margin',10000),null)
 assert.equal(charge(400,'margin',12000),null)
 assert.equal(charge(1,'markup',5000),2)
 assert.equal(charge(1,'margin',9999),10000)
 assert.equal(numeric('22,04',2),2204)
 for(const v of ['1.001','-0.01','e','Infinity','NaN','1e5'])assert.ok(Number.isNaN(numeric(v,2)))
 const line=emptyLine('Labor','Prep','A')
 assert.equal(lineCost({...line,qty:500,rate:1}),1)
 assert.equal(lineCost({...line,qty:0}),null)
 assert.equal(lineCost({...line,qty:1000,rate:0}),0)
 assert.equal(lineCost({...line,actualQty:0},true),0)
 const d:Doc=call('new',{bike:'trail'})
 for(const id of ['cs','ss'])Object.assign(d.design.tubes[id],{la:0,lb:0,ta:0,tb:0,h:19.05,w:19.05,h2:19.05,w2:19.05,wall:.9,wa:.9,wb:.9,spec:'CR-19'})
 const rack={kerf:2.1,items:[{...newLot(d.design.tubes.ss),key:'lot',name:'One bar',length:2000,loss:5}]}
 const stock={...scene(d),rack}
 const initial=refresh(initialEstimate(d,'practice.velo'),stock)
 const bar=initial.rows.find(l=>l.key==='bar.lot.1')!
 assert.equal(bar.qty,2000)
 for(const id of ['cs','ss','csL','ssL'])assert.ok(!initial.rows.some(l=>l.key==='tube.'+id))
 const allocated=stockMode(initial,'allocated').rows.find(l=>l.key===bar.key)!
 assert.ok(allocated.qty<bar.qty&&allocated.qty>1700)
 assert.ok(initial.rows.some(l=>l.key==='tube.ht')&&initial.rows.some(l=>l.key==='tube.bb'))
 assert.equal(costSummary(initial).price,null)
 for(const l of initial.rows)l.rate=l===bar?40000:0
 const result=costSummary(initial)
 assert.equal(result.price,100000)
 assert.equal(result.cost,80000)
 const frozen=freeze({...initial,privateNote:'secret-token'})
 bar.rate=1500
 assert.equal(costSummary(initial).price,3750)
 assert.equal(frozen.price,100000)
 assert.equal(frozen.record.rows.find(r=>r.key===bar.key)?.rate,40000)
 assert.ok(!JSON.stringify(publicQuote(frozen)).includes('secret-token'))
 assert.ok(estimateCsv(frozen.record,frozen).includes('secret-token'))
 const changed=call('update',{doc:d,patch:{choices:{fork:'lyrik150'}}})
 const after=refresh(initial,{...scene(changed),rack})
 assert.equal(after.rows.find(l=>l.key==='fork')?.rate,null)
 assert.equal(after.rows.find(l=>l.key==='stem')?.rate,0)
 assert.equal(costSummary({...after,scope:'full'}).price,null)
 assert.match(estimateCsv({...after,scope:'full'}),/lyrik150/)
 assert.equal(initial.rows.find(l=>l.key==='fork')?.rate,0)
 console.log('PASS Integer costing · offcuts, allocated bars, frozen records, price math, replacement rates and privacy')
}
costs()
import {newJob,prepareJob,lastSetup,standardMethod,recordWork,statuses,setupDiff,tag,changeJob,jobSteps} from '../ui/jobs'
import {revisionPlan} from '../ui/print/changes'
import {traveler} from '../ui/print/traveler'
async function jobs(){
 const d:Doc=call('new',{bike:'trail'})
 const ctx=scene(d)
 const {setup:original}=await prepareJob(ctx,standardMethod)
 let job=newJob(d,'bike.velo','Demo',original)
 assert.equal(job.entries.length,0)
 assert.equal(tag(job,'dt'),'Demo-DT');assert.equal(tag(job,'ssL'),'Demo-SS-L')
 assert.ok(statuses(job).every(o=>!o.block&&o.state==='todo'),JSON.stringify(statuses(job).filter(o=>o.block)))
 const row=(id:string)=>statuses(job).find(r=>r.op.id===id)!
 const log=(id:string)=>{job=recordWork(job,id,'done','20.9 mm','verified')}
 for(const op of original.ops)log(op.id)
 const n=original.ops.length
 assert.equal(statuses(job).filter(l=>l.state==='done').length,n)
 const restored=JSON.parse(JSON.stringify(job))
 assert.deepEqual(statuses(restored),statuses(job))
 assert.equal(setupDiff(original,(await prepareJob(scene({...d,name:'Title only'}),standardMethod)).setup).changed.length,0)
 const method={orders:{dt:'B' as const},paired:false}
 const next=await prepareJob(ctx,method)
 assert.deepEqual(next.setup.ops.filter(o=>o.tube==='dt'&&o.title.startsWith('Mill')).map(o=>o.id),['dt.B','dt.A1','dt.A2'])
 const plan=await revisionPlan(ctx,original.record,next.proof)
 assert.ok(plan.reprint>=2&&plan.kept>10)
 assert.deepEqual(next.proof.pages.filter((q,i)=>q.tube==='dt'&&plan.actions[i]!=='Keep').map(q=>q.operation),['passes','mill'])
 job=changeJob(job,next.setup)
 assert.equal(row('dt.B').state,'review')
 assert.equal(row('dt.layout').state,'done')
 assert.equal(row('tt.join').state,'done')
 assert.equal(row('dt.join').state,'blocked')
 assert.throws(()=>log('dt.join'))
 job=changeJob(job,(await prepareJob(ctx,standardMethod)).setup)
 assert.equal(row('dt.A1').state,'review')
 assert.throws(()=>recordWork(job,'cs.bend1','hold','',''))
 job=recordWork(job,'cs.bend1','rework','','Wrong bender')
 assert.equal(row('cs.bend1').state,'rework')
 assert.equal(row('cs.fit').state,'blocked');assert.equal(row('csL.fit').state,'done')
 log('cs.bend1')
 assert.equal(row('cs.bend2').state,'review')
 assert.ok(statuses(job,original).every(r=>r.state==='done'))
 assert.equal(lastSetup(job).ops.length,n)
 const fixture=structuredClone(ctx)
 fixture.shop.jig={...fixture.shop.jig,name:'Test jig'}
 const changed=setupDiff(original,{...original,...jobSteps(fixture,standardMethod)})
 assert.ok(changed.changed.length>0)
 assert.ok(changed.changed.every(r=>/\.(fit|tack|join|inspect)$/.test(r.id)))
 const b=call('update',{doc:d,patch:{g:{asymmetric:true}}})
 b.design.tubes.cs.bends[0].angle+=1
 const after=jobSteps(scene(b),standardMethod)
 const impact=setupDiff(original,{...original,ops:after.ops})
 assert.ok(impact.changed.some(o=>o.id==='cs.bend1')&&impact.changed.some(o=>o.id==='cs.inspect'))
 assert.ok(!impact.changed.some(o=>o.tube==='csL'))
 assert.ok(traveler(ctx,job,'dt').length)
 const slayer=call('shop_miters',{design:d.design})
 const pair=await prepareJob({...ctx,...slayer},{orders:{},paired:true})
 assert.ok(pair.setup.ops.some(o=>o.id==='cs.B'&&o.hold&&!o.details.length))
 assert.ok(!pair.proof.pages.some(q=>q.tube==='cs'&&q.operation==='mill'))
 const backup={format:'velodraft.workshop',version:1,print:ctx.print,shop:ctx.shop,book:{version:1,jobs:[job],bends:[],scale:[],calibrations:[]}}
 call('check_workshop',backup)
 const bad=structuredClone(backup);bad.book.jobs[0].entries[0].op='bogus'
 assert.throws(()=>call('check_workshop',bad))
 console.log('PASS Travelers · independent parts, held work, setup history, reversed relief order, jig and bend changes, paired fixture and backup')
}
await jobs()
