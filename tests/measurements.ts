import {execFileSync} from 'node:child_process'
import {checkStage} from './rehearsal'
import {Schedule,Design,Doc} from '../ui/types'
import assert from 'node:assert/strict'
const call=(cmd:string,args:Record<string,unknown>)=>{
 const k=JSON.parse(execFileSync('target/debug/engine.exe',[],{
   windowsHide:true,input:JSON.stringify({cmd,args})+'\n',maxBuffer:20e6,encoding:'utf8'
 }))
 if(k.error)throw Error(k.error)
 return k.value
}
let trials=0,checks=0,max=0
function rehearse(design:Design){
 const s=call('solve',{design})
 for(const reverse of [false,true]){
   const tables:Record<string,Schedule>=call('schedules',{design,options:{reverse,lead:35,extra:24}})
   for(const sc of Object.values(tables)){
     if(!sc.rows?.length)continue
     for(const die of [0,90,180,270]){
       const {n,err}=checkStage(sc,s.tubes[sc.id],die)
       checks+=n;max=Math.max(max,err);trials++
     }
   }
 }
}
const doc:Doc=call('new',{name:'Test bike',bike:'trail'})
rehearse(doc.design)
const cs=doc.design.tubes.cs
cs.mode='feed'
cs.bends[0]={...cs.bends[0],straight:70,roll:18,angle:8}
cs.bends[1]={...cs.bends[1],straight:105,roll:230,angle:15}
cs.bends.push({...cs.bends[0],straight:80,roll:324,angle:6})
rehearse(doc.design)
assert.ok(trials>=48)
console.log('PASS',trials,'forward, reverse and mirrored bender rehearsals /',checks,'checks / max residual',max)


import {divideBlank} from '../ui/print/strips'
const schedule=call('schedules',{design:doc.design,options:{}}).cs
for(let total=50;total<1400;total+=3.57){
 for(const width of [219.4,243.4,253,373.8,396.8]){
   const strips=divideBlank({...schedule,total},width)
   assert.equal(strips[0].from,0)
   assert.equal(strips.at(-1)!.to,total)
   strips.forEach(({from,to},i)=>{
     assert.ok(to-from<=width+1e-6&&to>from)
     if(i)assert.ok(Math.abs(strips[i-1].to-from-16)<1e-7)
   })
 }
}
console.log('PASS marking strip joins and full developed lengths')

