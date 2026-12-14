import assert from 'node:assert/strict'
import {firstPrefs,type Doc} from '../ui/types'
import {initialEstimate,refresh,emptyLine,freeze,publicQuote,type Estimate} from '../ui/cost'
import {newJob,prepareJob,lastSetup,standardMethod,statuses,changeJob,type WorkOrder} from '../ui/jobs'
import {recordUsage,pinEstimate,readQuantity,jobAmounts,compareJobs,costReport,usageHistory,comparisonReport,canCompare} from '../ui/jobCosts'

export async function checkJobCosts(call:(cmd:string,args:any)=>any){
 const doc:Doc=call('new',{bike:'trail'})
 const ctx={doc,s:call('solve',{design:doc.design,choices:doc.hardware.choices}),runs:call('schedules',{design:doc.design,options:firstPrefs.shop.schedule}),
  pats:call('patterns',{design:doc.design}),shop:firstPrefs.shop,print:firstPrefs.print}
 const {setup}=await prepareJob(ctx,standardMethod)
 const e:Estimate=refresh(initialEstimate(doc,'test.velo'),ctx)
 const tube={...e.rows.find(q=>q.key==='tube.dt')!,qty:1500,rate:5200}
 const labor={...e.rows.find(q=>q.key==='labor.Notching')!,qty:2000,rate:9600}
 const spare={...emptyLine('Services','Extra coating','A'),custom:true,rate:0,qty:1000}
 const component={...e.rows.find(q=>q.key==='fork')!,rate:96100}
 const bill:Estimate={...e,rows:[tube,labor,spare,component],waste:1000}
 const job=newJob(doc,'test.velo','Physical frame',setup)
 const k=setup.key
 const backup=(j:WorkOrder)=>({format:'velodraft.workshop',version:1,print:ctx.print,shop:ctx.shop,book:{version:1,jobs:[j],bends:[],scale:[],calibrations:[]}})
 const ok=(j:WorkOrder)=>call('check_workshop',backup(j))
 const bad=(j:WorkOrder,fn:(j:WorkOrder)=>void)=>{const t=structuredClone(j);fn(t);assert.throws(()=>ok(t))}
 const report=(j:WorkOrder)=>jobAmounts(j,lastSetup(j))
 const validateNumeric=[['1:01',1017],['0:00',0],['0:04',67],['1:45',1750],['2,50',2500],['',null],['0.001',1],['1000000:00',1000000000]] as const
 for(const [s,ans] of validateNumeric)assert.equal(readQuantity(s,true),ans)
 for(const s of ['1:6','1:60','-2','1:60:00','1.2567','amt','1 1','1e3','1000000:01'])assert.ok(Number.isNaN(readQuantity(s,true)),s)
 assert.ok(Number.isNaN(readQuantity('2:42',false)))
 assert.throws(()=>pinEstimate(job,bill,'wrong'))
 assert.throws(()=>pinEstimate(job,{...bill,project:'wrong'},k))
 assert.throws(()=>pinEstimate(job,{...bill,revision:'wrong'},k))
 const start=pinEstimate(job,bill,k)
 assert.throws(()=>pinEstimate(start,bill,k))
 assert.ok(!setup.estimate&&lastSetup(start).estimate!==bill)
 assert.equal(report(start).estimate,27780)
 assert.equal(report(start).rows.length,3)
 assert.equal(report(start).actual,null)
 assert.equal(report(start).unrecorded,3)
 ok(start)
 const input={qty:2000,rate:5800,source:'=Internal',note:'@paper'}
 const clear={qty:null,rate:null,source:'',note:'Reading was per pair'}
 for(const change of [{...input,qty:-1},{...input,rate:1e10},{...input,qty:1.1},{...input,rate:null},clear,{...input,planned:true}]){
   assert.throws(()=>recordUsage(start,k,tube,change))
 }
 assert.throws(()=>recordUsage(start,k,component,input))
 assert.throws(()=>recordUsage(start,k,{...tube,unit:'lot'},input))
 const partial=recordUsage(start,k,tube,input)
 assert.equal(report(partial).recorded,11600)
 assert.equal(report(partial).delta,null)
 assert.equal(report(partial).actualHours,0)
 assert.equal(report(partial).hours,null)
 assert.throws(()=>recordUsage(partial,k,tube,input))
 assert.throws(()=>recordUsage(partial,k,tube,{...clear,note:' '}))
 const wiped=recordUsage(partial,k,tube,clear)
 ok(wiped)
 assert.equal(report(wiped).unrecorded,3)
 const measured=recordUsage(wiped,k,tube,{...input,qty:1600})
 const paid=recordUsage(measured,k,labor,{...input,rate:9600,planned:true,qty:2250})
 const complete=recordUsage(paid,k,spare,{...input,qty:0,rate:null})
 ok(complete)
 const a=report(complete)
 assert.equal(a.hoursDelta,250)
 assert.equal(a.actual,30880)
 assert.equal(a.amountChange,2920)
 assert.equal(a.rateChange,960)
 assert.equal(a.waste,780)
 assert.equal(a.delta,3100)
 assert.equal(a.amountChange!+a.rateChange!-a.waste!,a.delta)
 assert.equal(a.byGroup.reduce((s,g)=>s+g.delta!,0),a.delta)
 assert.equal(a.journal.length,5)
 assert.deepEqual(statuses(complete),statuses(job))
 assert.deepEqual(a.e,bill)
 const quote=publicQuote(freeze(a.e))
 assert.ok(!JSON.stringify(quote).includes('Internal')&&!JSON.stringify(quote).includes('paper'))
 bad(complete,j=>j.usage![0].line=component.key)
 bad(complete,j=>j.usage![0].qty=null)
 bad(complete,j=>j.usage![0].rate=null)
 bad(complete,j=>j.usage![0].qty=4.2)
 bad(complete,j=>j.usage![0].at='2026-02-29T00:00:00Z')
 bad(complete,j=>j.usage![0].at='2026-05-02T00:60:00.000Z')
 bad(complete,j=>j.usage![0].unit='h')
 bad(complete,j=>j.usage![0].identity='forged')
 bad(complete,j=>j.usage![0].edition='wrong')
 bad(complete,j=>j.usage![0].key=j.usage![3].key)
 bad(complete,j=>j.usage![3].rate=5000)
 bad(complete,j=>j.usage![1].note='')
 bad(complete,j=>j.usage!.splice(0,1))
 bad(complete,j=>lastSetup(j).estimate!.revision='wrong')
 bad(complete,j=>delete lastSetup(j).estimate)
 bad(start,j=>lastSetup(j).pricedAt='today')
 const second=changeJob(complete,{...setup,key:'later',estimate:bill})
 assert.equal(report(second).unrecorded,3)
 ok(second)
 assert.throws(()=>recordUsage(second,k,tube,input))
 assert.equal(jobAmounts(second,second.editions[0]).actual,a.actual)
 const other=recordUsage(second,'later',labor,{...input,rate:8800,qty:3000})
 const b=report(other),pair=compareJobs(a,b)
 assert.equal(pair.cost,null)
 assert.equal(pair.time,-750)
 assert.equal(pair.rows.find(r=>r.l.key===labor.key)?.delta,-4800)
 assert.equal(pair.rows.find(r=>r.l.key===tube.key)?.delta,null)
 const varied=report(changeJob(complete,{...setup,key:'next',estimate:{...bill,rows:[{...tube,match:'a'.repeat(16)},labor,spare,{...spare,key:'other duplicate'}]}}))
 const diff=compareJobs(a,varied)
 assert.equal(diff.rows.filter(q=>q.status==='Matched').length,1)
 assert.equal(diff.rows.filter(q=>q.status==='Repeated item').length,3)
 for(const changes of [{money:'EUR'},{stock:'allocated' as const},{scope:'full' as const}]){
    const e={...b.e,...changes}
    assert.ok(canCompare(a.e,e))
    assert.throws(()=>compareJobs(a,{...b,e}))
 }
 for(const s of [costReport(a),usageHistory(a),comparisonReport(a,b)]){
    assert.ok(s.includes("'=Internal"))
    const rows=s.trim().split('\r\n')
    const count=(s:string)=>s.replace(/"(?:[^"]|"")*"/g,'').split(',').length
    for(const row of rows)assert.equal(count(row),count(rows[0]),row)
 }
 assert.ok(usageHistory(a).includes("'@paper"))
 assert.equal(report(changeJob(complete,{...setup,key:'free',estimate:{...bill,rows:[{...tube,rate:null}]}})).estimate,null)
 const huge=Array.from({length:10},(_,i)=>({...spare,key:'huge'+i,rate:1e9,qty:1e9}))
 assert.equal(report(changeJob(complete,{...setup,key:'big',estimate:{...bill,rows:huge}})).estimate,null)
 console.log('PASS Job costs · private setup, H:MM, actuals, corrections, stock allowance, unmatched parts, backup and CSV')
}
