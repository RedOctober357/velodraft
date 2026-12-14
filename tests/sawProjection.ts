import assert from 'node:assert/strict'
import {sawProjection,finishedTips,stripePosition} from '../ui/sawProjection'
import {spindleDrawing} from '../ui/print/spindle'
import {Pattern,Setup} from '../ui/types'
import {hasCutter} from '../ui/shop'

export function checkSawProjection(call:(cmd:string,args:any)=>any){
 const make=(patch={},bike='trail')=>{
    const {design}=call('new',{bike,patch})
    return call('patterns',{design,saws:{mode:'inch'}}) as Pattern[]
 }
 const near=(a:number,b:number,d=1e-6)=>assert.ok(Math.abs(a-b)<d,JSON.stringify({a,b,d}))
 const standard=make({g:{stFirst:false,headAngle:62.533}})
 const a=standard.find(k=>k.id==='dt'&&k.end==='A')!,b=standard.find(k=>k.id==='dt'&&k.end==='B')!
 const av=sawProjection(a,a.setups[0])!,bv=sawProjection(b,b.setups[0])!
 near(av.radius,20)
 near(av.top.d,av.bottom.d)
 assert.equal(finishedTips(a,a.setups[0]).length,2)
 assert.equal(finishedTips(b,b.setups[0]).length,2)
 near(bv.radius,57.15/2)
 near(bv.angle,-21.02,.001)
 near(bv.bottom.d-bv.top.d,b.height*Math.tan(21.01951435279*Math.PI/180))
 assert.equal(stripePosition(0),'On top')
 assert.equal(stripePosition(270),'Away from you')
 const mock=(diameter:number)=>sawProjection(a,{...a.setups[0],diameter,holeSaw:{kind:'exact',diameter}})!
 for(const diameter of [40,50,63.5]){
   const k=mock(diameter),R=diameter/2
   near(k.top.x-Math.min(...k.near.map(m=>m.x)),R-Math.sqrt(R*R-a.height**2/4))
 }
 const reverse=sawProjection(b,{...b.setups[0],rise:!b.setups[0].rise})!
 near(bv.top.d,reverse.bottom.d)
 let checked=0,variable=0,offset=0
 for(const pats of [standard,make(),make({},'road'),make({tubes:{tt:{h:31,w:24,h2:28,w2:22}}}),make({g:{downOffset:7}})]){
   for(const p of pats)for(const [i,s] of p.setups.entries()){
     if(!hasCutter(p,s)){assert.equal(sawProjection(p,s),undefined);continue}
     const v=sawProjection(p,s)!
     assert.ok(v,p.id+p.end)
     assert.ok(v.near.length>=3&&v.far.length>=3)
     assert.ok(v.near[Math.floor(v.near.length/2)].z>=v.far[Math.floor(v.far.length/2)].z)
     if(s.offset)offset++
     if(p.stock.heightRate||p.stock.widthRate)variable++
     let maxFile=0
     for(const point of v.outline){
       if(!point.cut)continue
       near(Math.hypot(point.x,point.z-s.offset),v.radius,1e-5)
       if(p.source[point.index]!==i)continue
       const diff=p.points[point.index][1]-point.d
       if(s.holeSaw?.kind==='exact')near(diff,0,.0001)
       else{assert.ok(diff>-.00001);maxFile=Math.max(maxFile,diff)}
     }
     if(p.trial?.diameter)near(maxFile,p.trial.maxFile,.0001)
     for(const clear of [true,false]){
       const drawing=spindleDrawing(p,s,true,clear)
       assert.doesNotMatch(JSON.stringify(drawing.items),/NaN|Infinity/)
       assert.ok(drawing.items.some(x=>x.type==='path'&&x.layer==='SAW_CONTACT'))
     }
     checked++
   }
 }
 assert.ok(checked>20&&offset&&variable,JSON.stringify({checked,variable,offset}))
 console.log('PASS projected cutter vs sampled contour · '+checked+' saw passes · '+variable+' changing sections · '+offset+' offsets')
}
