import assert from 'node:assert/strict'
import {initialEstimate,refresh,emptyLine,freeze,publicQuote,lineCost,priceSpec,type CostLine} from '../ui/cost'
import {makeSample,addSamples,ageInDays,applyRates,matchesRate,ratesFor,initialValues,historyCsv,dateValid} from '../ui/rateHistory'
import {firstPrefs,type Doc} from '../ui/types'

export function checkRates(call:(cmd:string,args:any)=>any){
 const d:Doc=call('new',{bike:'trail',layout:'horst'})
 const scene=(doc:Doc)=>({doc,s:call('solve',{design:doc.design,choices:doc.hardware.choices}),
    runs:call('schedules',{design:doc.design,options:firstPrefs.shop.schedule})})
 const build=(doc:Doc)=>refresh(initialEstimate(doc,'example.velo'),scene(doc))
 const estimate={...build(d),scope:'full' as const}
 const all=estimate.rows
 const labor=all.find(l=>l.key==='labor.Notching')!
 const chainstay=all.find(l=>l.key==='tube.dt')!
 const rocker=all.find(l=>l.key==='rockers')!
 const fork=all.find(l=>l.key==='fork')!
 const price=(l:CostLine,date='2025-01-05',rate=14352,hours:number|null=null)=>makeSample(l,'USD',date,'manual',{source:'Test vendor',rate,hours},'@invoice')
 const when='2025-04-05'
 assert.equal(ageInDays(price(labor),when),90)
 assert.ok(dateValid('2024-02-29')&&!dateValid('2023-02-29')&&!dateValid('2016')&&!dateValid('2024-2-29'))
 const stock=price(chainstay),pivot=price(rocker)
 assert.ok(matchesRate({...chainstay,qty:12345,source:'Updated'},stock,'USD'))
 assert.ok(!matchesRate({...chainstay,unit:'each'},stock,'USD'))
 assert.ok(!matchesRate(chainstay,stock,'CAD'))
 assert.ok(!matchesRate(rocker,pivot,'EUR'))
 const tuned=call('update',{doc:d,patch:{linkage:{hardware:{plates:{window:{}}}}}})
 assert.ok(!matchesRate(build(tuned).rows.find(l=>l.key==='rockers')!,pivot,'USD'))
 const edited=structuredClone(d)
 edited.design.tubes.dt.ta+=.15
 const changed=refresh(estimate,{...scene(d),doc:edited})
 assert.ok(!matchesRate(changed.rows.find(l=>l.key==='tube.dt')!,stock,'USD'))
 assert.equal(priceSpec(d,'fork',fork.identity),priceSpec(edited,'fork',fork.identity))
 edited.design.g.forkHub+=1
 assert.notEqual(priceSpec(d,'fork',fork.identity),priceSpec(edited,'fork',fork.identity))
 const misc={...emptyLine('Services','Powder coating','A'),custom:true}
 assert.ok(matchesRate({...misc,label:'powder   COATING  '},price(misc),'USD'))
 assert.ok(!matchesRate({...misc,label:'Plating'},price(misc),'USD'))
 const zero=price(labor,'2025-01-03',0,0),open=price(labor,when,9050,2250)
 const retired={...open,key:'retired',retired:when}
 const future=price(labor,'2025-08-01',5060,500)
 const samples=[zero,open,retired,future,pivot,stock]
 assert.deepEqual(ratesFor(labor,samples,'USD',when),[open,zero])
 assert.deepEqual(ratesFor(labor,samples,'USD','2024-12-05'),[])
 assert.equal(addSamples(samples,[{...zero,key:'r'},open]).added,0)
 assert.equal(addSamples(samples,[{...open,key:'r',source:'Kit vendor'}]).added,1)
 assert.equal(initialValues({...labor,rate:null,qty:0},'estimate').hours,null)
 assert.equal(initialValues({...labor,rate:100},'actual').rate,null)
 assert.throws(()=>price(chainstay,when,700,1200))
 assert.throws(()=>price(labor,'2026-02-29'))
 assert.throws(()=>price(labor,when,-1))
 const l={...labor,qty:3000,rate:7500,actualQty:4100}
 const e={...estimate,rows:[l,{...fork,rate:2000}]}
 const q=freeze(e)
 const ask={line:l.key,sample:open.key,rate:true,time:true}
 const next=applyRates(e,samples,[ask],when)
 const row=next.rows[0]
 assert.equal(row.rate,9050)
 assert.equal(row.qty,2250)
 assert.equal(row.actualRate,7500)
 assert.equal(lineCost(row,true),lineCost(l,true))
 assert.equal(e.rows[0].qty,3000)
 assert.equal(q.record.rows[0].qty,3000)
 assert.equal(q.record.rows[0].rate,7500)
 assert.equal(q.price,30625)
 assert.ok(!JSON.stringify(publicQuote(q)).includes('vendor'))
 assert.equal(applyRates(e,samples,[{...ask,time:false}],when).rows[0].qty,3000)
 assert.equal(applyRates(e,samples,[{...ask,rate:false}],when).rows[0].rate,7500)
 assert.equal(applyRates(e,samples,[{...ask,sample:zero.key}],when).rows[0].qty,0)
 for(const sample of [retired.key,future.key,stock.key,'unknown'])assert.throws(()=>applyRates(e,samples,[{...ask,sample}],when))
 assert.throws(()=>applyRates(e,samples,[ask,ask],when))
 assert.throws(()=>applyRates({...e,money:'CAD'},samples,[ask],when))
 const f=price(fork)
 assert.throws(()=>applyRates({...e,scope:'frame'},[f],[{line:fork.key,sample:f.key,rate:true,time:false}],when))
 assert.ok(historyCsv(samples).includes("'@invoice"))
 const packet={format:'velodraft.workshop',version:1,print:firstPrefs.print,shop:firstPrefs.shop,
   book:{version:1,bends:[],calibrations:[],scale:[],quotes:[q],drafts:[next],rates:samples}}
 call('check_workshop',packet)
 for(const bad of [{money:'Q'},{hours:-4},{group:'Stock',hours:2},{match:'?'},{source:''},{note:null},{date:'2022-02-29'},{fork:1}]){
   assert.throws(()=>call('check_workshop',{...packet,book:{...packet.book,rates:[{...open,...bad}]}}))
 }
 console.log('PASS Rate history · effective dates, part edits, units, money, duplicates, actuals, frozen estimates, CSV and private backups')
}
