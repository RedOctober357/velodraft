import assert from 'node:assert/strict'
import {type ScaleLog} from '../ui/bench'
import {finishComparison,finishLog,finishCsv,scalesCsv,pairsFrom} from '../ui/finishStudy'
import {firstPrefs} from '../ui/types'
export function checkWeights(call:(cmd:string,args:any)=>any){
 let n=0
 const reading=(stage:ScaleLog['stage'],grams:number,p:Partial<ScaleLog>={}):ScaleLog=>({
   key:'s'+(++n),date:'2026-12-14',bike:'Test',revision:'A',frame:'abc',serial:'one',scaleId:'Bench 1',note:'@private',items:['Dropouts','Hanger'],
   estimate:2200,stage,grams,...stage==='finished'?{process:'Clear powder',allowance:100}:{},...p})
 const bare=reading('metal',2100),finished=reading('finished',2180,{items:['Hanger','Dropouts']})
 const trial=(items:ScaleLog[])=>finishComparison(finishLog(items),{})
 assert.equal(trial([finished,bare]).median,80)
 assert.equal(trial([bare,finished]).unmatched,1)
 assert.equal(trial([finished,reading('metal',2200),bare]).unmatched,1)
 assert.equal(trial([finished,reading('metal',2120),bare]).median,60)
 assert.equal(trial([finished,reading('metal',2070,{retired:'2026-12-20'}),bare]).median,80)
 for(const patch of [{serial:'different'},{frame:'other'},{scaleId:'scale 2'},{scaleId:undefined},{items:['Hanger']},{date:'2026-12-15'}]){
    assert.equal(trial([finished,{...bare,...patch}]).unmatched,1)
 }
 const readings=[reading('complete',17110),
   reading('finished',2185,{serial:'second',process:'Colour',scaleId:'Scale 2'}),reading('metal',2090,{serial:'second',scaleId:'Scale 2'}),
   reading('finished',2510,{serial:'third',frame:'other'}),reading('metal',2400,{serial:'third',frame:'other'}),
   reading('finished',2190),finished,bare]
 const data=finishLog(readings)
 const summary=finishComparison(data,{})
 assert.equal(summary.median,95)
 assert.equal(summary.pairs.length,3)
 assert.equal(summary.repeated,1)
 assert.equal(summary.stats?.spread,20)
 assert.equal(pairsFrom(data).length,4)
 assert.equal(finishComparison(data,{scale:'Bench 1'}).median,100)
 assert.equal(finishComparison(data,{frame:'abc'}).median,92.5)
 assert.equal(finishComparison(data,{frame:'abc',process:'Clear powder'}).median,90)
 assert.equal(finishComparison(data,{frame:'abc',scale:'Scale 2'}).median,95)
 assert.ok(finishCsv(summary.latest).includes("'@private"))
 assert.ok(!finishCsv(summary.latest).includes('17110'))
 assert.ok(scalesCsv(readings).includes('17110'))
 const check=(scale:ScaleLog[])=>call('check_workshop',{format:'velodraft.workshop',version:1,print:firstPrefs.print,shop:firstPrefs.shop,book:{version:1,bends:[],scale,calibrations:[]}})
 check(readings)
 assert.throws(()=>check([{...bare,scaleId:'x'.repeat(101)}]))
 assert.throws(()=>check([{...finished,allowance:-1}]))
 assert.throws(()=>check([{...finished,process:'A\nB'}]))
 console.log('PASS Finish weight · scale and hardware matches, one per frame, same-day order, missing pairs and CSV')
}
