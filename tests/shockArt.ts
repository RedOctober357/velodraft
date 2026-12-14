import assert from 'node:assert/strict'
import {frameAt} from '../ui/linkage/Art'
import {layoutList,Report,Frame} from '../ui/linkage/model'
import {dist} from '../ui/math'
type Call=(cmd:string,args:any)=>any
export function checkShockArt(call:Call){
 let cases=0,samples=0,max=0
 for(const [layout] of layoutList)for(const bodyAtF of [false,true]){
  const hardware={bodyAtF,piggy:true,canOffset:-47.5,canSide:8,canLen:60.5}
  const {design}=call('new',{bike:'trail',layout,patch:{linkage:{hardware}}})
  const readings=Array.from({length:101},(_,at)=>({axis:'shockPercent',at}))
  const report:Report=call('suspension',{design,frames:true,readings,clearance:false,samples:15,gears:false,rows:false})
  assert.equal(report.readings.length,101)
  const base=report.readings[0].frame!
  cases++
  for(const row of report.readings){
   const solver:Frame=row.frame!,live=frameAt(base,row.points,design.linkage.hardware)
   const actual=[...live.bars,...live.shock],expected=[...solver.bars,...solver.shock]
   assert.equal(actual.length,expected.length)
   for(let i=0;i<actual.length;i++){
     const a=actual[i],b=expected[i]
     assert.equal(a.code,b.code)
     const d=Math.max(dist(a.start,b.start),dist(a.end,b.end),Math.abs(a.radius-b.radius),Math.abs(a.length-b.length))
     max=Math.max(max,d)
     assert.ok(d<1e-6,JSON.stringify([layout,bodyAtF,row.s,d,a.code,a.start,a.end,b.start,b.end,a.length,b.length]))
   }
   samples++
  }
 }
 console.log('PASS',cases,'mount trials and',samples,'animated poses vs native geometry. Largest deviation',max,'mm')
}
