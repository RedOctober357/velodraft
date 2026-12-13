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
