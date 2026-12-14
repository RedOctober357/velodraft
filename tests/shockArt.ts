import assert from 'node:assert/strict'
import {frameAt} from '../ui/linkage/Art'
import {layoutList,Report,Frame} from '../ui/linkage/model'
import {drawings,reservoirParts,winding} from '../ui/linkage/fit'
import {dist,dot,unit,sub} from '../ui/math'
type Call=(cmd:string,args:any)=>any
export function checkShockArt(call:Call){
 let cases=0,samples=0,max=0
 for(const [layout] of layoutList)for(const bodyAtF of [false,true])for(const ref of [undefined,...drawings.filter((_,i)=>layout==='horst'||i===(cases%10))]){
  const shockFit=ref?{reference:ref.id,flipped:bodyAtF!==(cases%2===0),measures:{drive:37,other:27}}:undefined
  const hardware={bodyAtF,shockFit,piggy:true,canOffset:-47.5,canSide:8,canLen:60.5}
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
   if(ref){
     const box=live.reservoir!,expected=solver.reservoir!
     assert.ok(box&&expected)
     for(let i=0;i<4;i++){
       const delta=dist(box.corners[i],expected.corners[i])
       max=Math.max(max,delta)
       assert.ok(delta<1e-6)
     }
     const [a,b,,e]=box.corners
     for(const o of reservoirParts(box))for(const q of [o.a,o.b]){
       for(const [v,size] of [[unit(sub(b,a)),dist(a,b)],[unit(sub(e,a)),dist(a,e)],[{x:0,y:0,z:1},box.hi-box.lo]] as const){
         const x=dot(sub(q,a),v)-(v.z?box.lo:0)
         const radius=o.r*Math.sqrt(Math.max(0,1-dot(unit(sub(o.b,o.a)),v)**2))
         assert.ok(x-radius>=-1e-6&&x+radius<=size+1e-6,JSON.stringify({ref:ref.id,v,x,radius,size}))
       }
     }
     const coil=live.shock.find(q=>q.code==='COIL')
     if(coil){
       const {points,wire}=winding(coil)
       const u=unit(sub(coil.end,coil.start))
       for(const q of points){
         const station=dot(sub(q,coil.start),u)
         assert.ok(station-wire>=-1e-6&&station+wire<=coil.length+1e-6)
       }
     }
   }
   samples++
  }
 }
 console.log('PASS',cases,'mount trials and',samples,'animated poses vs native geometry. Largest deviation',max,'mm')
}
