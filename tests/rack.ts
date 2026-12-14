import assert from 'node:assert/strict'
import {Doc,firstPrefs,profile,Schedule,ScheduleOpt} from '../ui/types'
import {cutGroups} from '../ui/rackSearch'
import {Lot,Requirement,packUniform,rackPlan,stockCSV,positionLot,takeLot,match,newLot,validateLot} from '../ui/rack'
import {commonCrop,cropRange} from '../ui/stockFit'
import {rackSheets} from '../ui/print/rack'
import {Batch} from '../ui/print/book'
import {makePacket,setupOnly} from '../ui/print/packet'
const almost=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
export function checkRack(call:(cmd:string,args:Record<string,unknown>)=>any){
 const doc:Doc=call('new',{bike:'trail'})
 const {design}=doc,{tubes}=design
 for(const id of ['cs','ss'])Object.assign(tubes[id],{la:0,lb:0,ta:0,tb:0,h:19.05,w:19.05,h2:19.05,w2:19.05,wall:.9,wa:.9,wb:.9,spec:'CR-19'})
 const bar:Lot={...newLot(tubes.cs),key:'bar',name:'Bar',length:2000,loss:5}
 const blank:Lot={...newLot(tubes.tt),key:'tt',name:'TT',length:700,loss:3,la:108,lb:116}
 assert.equal(validateLot(blank),'')
 assert.ok(validateLot({...bar,qty:.5}));assert.ok(validateLot({...bar,qty:1000}))
 assert.ok(validateLot({...bar,name:'\t'}));assert.ok(validateLot({...bar,length:bar.loss}))
 assert.ok(validateLot({...blank,la:700}))
 assert.ok(!match({...tubes.cs,spec:'Other'},bar))
 assert.ok(!match({...tubes.cs,wall:.89},bar))
 assert.ok(!match({...tubes.cs,customDensity:7.4},bar))
 assert.ok(!match({...tubes.cs,h2:19.051},bar))
 assert.ok(!match({...tubes.cs,material:'Ti'},bar))
 assert.ok(!match(tubes.cs,{...bar,la:1}))
 const shop={...firstPrefs.shop,schedule:{...firstPrefs.shop.schedule,reserve:10}}
 const stock:Batch={doc,s:call('solve',{design}),pats:call('patterns',{design}),shop,print:firstPrefs.print,
    runs:call('schedules',{design,options:shop.schedule}),rack:{items:[bar,blank],kerf:2.1}}
 const plan=rackPlan(stock),tt=plan.needs[0]
 assert.equal(tt.message,'Try blank')
 assert.equal(plan.bars.length,1);assert.equal(plan.bars[0].parts.length,4)
 almost(plan.offcut,239.16);almost(plan.used,1747.44)
 assert.equal(rackPlan({...stock,rack:{items:[bar],kerf:0}}).bars.length,0)
 assert.equal(rackPlan(stock,['ss','ssL']).bars[0].parts.length,2)
 const blocked=rackPlan({...stock,runs:{...stock.runs,ss:{...stock.runs.ss,provisional:true}}})
 assert.equal(blocked.held,1);assert.equal(blocked.bars[0].parts.length,3)
 assert.ok(!stockCSV(blocked).includes('undefined'))
 const bad=rackPlan({...stock,rack:{items:[{...bar,name:'=danger'}],kerf:2.1}})
 assert.ok(stockCSV(bad).includes("'=danger"))
 const pages=rackSheets(stock)
 assert.deepEqual(pages.map(p=>p.name),['Tube stock planner','Bar layout · 1'])
 for(const paper of ['A3','A4','Letter','Tabloid','Roll'] as const){
    const all=rackSheets({...stock,print:{...stock.print,paper,margin:22},rack:{items:[{...bar,qty:4,length:500}],kerf:2.1}})
    for(const p of all)for(const t of p.items)if(t.type==='text')assert.ok(t.x>=21&&t.x<=p.w-21&&t.y>=21&&t.y<=p.h-21)
 }
 const packet=makePacket(stock,{kind:'Pack',pack:{...setupOnly,rack:true,scope:'csPair'}} as any)
 assert.equal(packet.filter(p=>p.name==='Tube stock planner').length,1)
 const scoped=packet.find(p=>p.name.startsWith('Bar layout'))!
 assert.ok(!JSON.stringify(scoped).includes('Seatstay'))
 assert.ok(!positionLot(stock,tt,{...blank,la:9}))
 assert.ok(!positionLot(stock,tt,{...blank,length:560}))
 const placed=positionLot(stock,tt,blank)!
 almost(placed.a!,placed.b!)
 assert.equal(cropRange(placed),'22.10 – 84.98')
 const onto=structuredClone(doc)
 Object.assign(onto.design.tubes.tt,takeLot(blank),{crop:placed.crop})
 const run=call('schedules',{design:onto.design,options:shop.schedule})
 const used=rackPlan({...stock,runs:run,doc:onto,s:call('solve',{design:onto.design})})
 assert.equal(used.needs[0].message,'Fits')
 assert.equal(used.sourceCount,2)
 assert.equal(used.needs[0].source?.proposal,false)
 assert.equal(rackPlan({...stock,runs:run,doc:onto,rack:{items:[{...blank,qty:0}],kerf:2}}).needs[0].message,'Check quantity')

 // Use the native engine as the independent oracle for the proposal,
 // including full-wall reserves on both members and reversed feeds.
 const linked:Doc=call('new',{bike:'trail'})
 const solved=call('solve',{design:linked.design})
 let checked=0
 for(const opt of [{reverse:false,lead:0,extra:0,fromTips:false},{reverse:true,lead:8,extra:20,fromTips:true}]){
    const options:ScheduleOpt={...opt,reserve:10}
    const source={...stock,doc:linked,s:solved,runs:call('schedules',{design:linked.design,options})}
    for(const item of rackPlan(source).needs.filter(r=>!r.id.endsWith('L'))){
       const lot:Lot={...newLot(item.t),length:Math.ceil(item.length)+37,loss:2,la:100,lb:item.t.lb?112:0,qty:2}
       const result=positionLot(source,item,lot)!
       if(item.id==='ss'||item.id==='cs'){
         const empty=rackPlan({...source,rack:{items:[{...lot,qty:1}],kerf:2}})
         assert.ok(empty.needs.filter(x=>x.id.startsWith(item.id)).every(x=>!x.source))
         const both=rackPlan({...source,rack:{items:[lot],kerf:2}})
         assert.deepEqual(both.needs.filter(x=>x.id.startsWith(item.id)).map(x=>x.source?.number),[1,2])
       }
       const copy=structuredClone(linked)
       Object.assign(profile(copy.design,item.id),takeLot(lot),{crop:result.crop})
       const schedules:Record<string,Schedule>=call('schedules',{design:copy.design,options})
       const real=commonCrop(schedules,item.id,copy.design.g.asymmetric)!
       almost(result.lo,real.lo);almost(result.hi,real.hi);almost(result.crop,real.balance)
       assert.ok(['ready','taper'].includes(schedules[item.id].placement!.status))
       checked++
    }
 }

 // Exhaustive enumeration places each job on a bar or sets it aside.
 // Compare optimum coverage, covered length, bar count and material.
 let seed=3497
 const rand=(m:number)=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%m}
 const choose=(x:number[],y:number[])=>{for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]>y[i]?x:y;return x}
 for(let trial=0;trial<120;trial++){
   const parts=Array.from({length:1+rand(6)},(_,i)=>({...tt,id:String(i),length:(100+rand(121))/10}))
   const lengths=Array.from({length:1+rand(4)},(_,i)=>({...bar,key:'L'+i,length:(150+rand(400))/10,loss:rand(7)/10}))
   const slots=lengths.map(l=>Math.round((l.length-l.loss)*10))
   const kerf=1+rand(15)
   const used=slots.map(()=>0)
   let best=[0,0,0,0]
   const test=(i:number,n:number,covered:number)=>{
     if(i===parts.length){
       best=choose(best,[n,covered,-used.filter(Boolean).length,slots.reduce((a,v,j)=>a-(used[j]?v:0),0)])
       return
     }
     test(i+1,n,covered)
     const v=Math.round(parts[i].length*10)
     for(let j=0;j<slots.length;j++){
       const old=used[j],next=old+(old?kerf:0)+v
       if(next<=slots[j]){used[j]=next;test(i+1,n+1,covered+v);used[j]=old}
     }
   }
   test(0,0,0)
   const result=cutGroups(parts.map(p=>Math.round(p.length*10)),slots,kerf)
   assert.ok(result.complete)
   const singles=result.groups.flatMap(q=>q.parts)
   assert.equal(new Set(singles).size,singles.length)
   const optimum=[singles.length,singles.reduce((s,i)=>s+Math.round(parts[i].length*10),0),
     -result.groups.length,-result.groups.reduce((s,r)=>s+slots[r.bar],0)]
   assert.ok(optimum.every((n,i)=>n===best[i]),'group packing '+optimum+' vs '+best)
   const bars=packUniform(parts,lengths,kerf/10)
   const actual=[bars.flatMap(b=>b.parts).length,Math.round(bars.reduce((a,b)=>a+b.used,0)*10),-bars.length,-Math.round(10*bars.reduce((a,b)=>a+b.lot.length-b.lot.loss,0))]
   assert.ok(actual.every((n,i)=>n===best[i]),'packing '+actual+' vs '+best)
   for(const b of bars){
      almost(b.left+b.waste+b.used,b.lot.length-b.lot.loss)
      let x=0
      for(const piece of b.parts){
         almost(piece.at,x);almost(piece.end-x,piece.item.length)
         x=piece.end+kerf/10
      }
   }
 }
 const combined=Array.from({length:15},(_,i)=>({...tt,id:String(i),length:250}))
 const shared=packUniform(combined,[{...bar,length:1260,loss:0,qty:3}],2)
 assert.equal(shared.length,3)
 assert.equal(new Set(shared.flatMap(b=>b.parts.map(p=>p.item.id))).size,15)
 assert.equal(packUniform(combined,[],2).length,0)
 const engine=Array.from({length:19},(_,i)=>({...tt,id:'P'+i,length:328+i*2}))
 const long=packUniform(engine,[{...bar,length:8200,loss:10,qty:1}],2.125)
 assert.equal(long.length,1)
 assert.equal(long[0].parts.length,19)
 assert.ok(!long[0].trial)
 const whole={...plan,bars:long,needs:engine}
 for(const paper of ['Letter','A4'] as const){
   const pages=rackSheets({...stock,print:{...stock.print,paper,margin:22}},undefined,whole)
   assert.ok(pages.length>2)
   for(const sheet of pages)for(const t of sheet.items)if(t.type==='text')assert.ok(t.y>21&&t.y<sheet.h-21)
 }
 const shortage=Array.from({length:17},(_,i)=>({...tt,id:'p'+i,length:i%2?310:260}))
 const three=packUniform(shortage,[{...bar,length:1170,loss:0,qty:3}],1)
 assert.equal(three.length,3)
 assert.equal(three.flatMap(p=>p.parts).length,12)
 assert.equal(three.reduce((s,b)=>s+b.used,0),6*310+6*260)
 assert.equal(new Set(three.map(p=>p.number)).size,3)
 const trial=cutGroups([1,2,3,4,5],[4,7,3],1,3)
 assert.ok(!trial.complete&&trial.groups.length)
 for(const g of trial.groups)assert.ok(g.parts.reduce((s,i)=>s+i+2,-1)<=[4,7,3][g.bar])

 const exact=[{...tt,length:10.0001},{...tt,length:12.001}]
 assert.equal(packUniform(exact,[{...bar,length:27.02999}],.001)[0].parts.length,1)
 assert.equal(packUniform(exact,[{...bar,length:27.03}],.001)[0].parts.length,2)
 console.log('PASS 120 exhaustive bar comparisons /',checked,'native positions / stock quantities, conservative rounding, held tubes and scoped reports')
}
