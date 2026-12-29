import {execFileSync} from 'node:child_process'
import {checkDxf} from './hardwareDxf'
import {checkStep} from './stepFaces'
import {checkHardwareMap} from './hardwareMap'
import {checkFittedSide} from './fittedSide'
import {checkDrawing} from './drawing'
import {checkSeatCollars} from './seatCollar'
import {checkPrinters} from './printers'
import {checkRack} from './rack'
import {checkPasses} from './passes'
import {checkRevisions} from './revisions'
import {checkReprints} from './changes'
import {checkPackets} from './packets'
import {checkStage} from './rehearsal'
import {checkReliefs} from './reliefGeometry'
import {checkRegistration} from './continuous'
import {Schedule,Design,Doc} from '../ui/types'
import assert from 'node:assert/strict'
const call=(cmd:string,args:Record<string,unknown>)=>{
 const k=JSON.parse(execFileSync(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe',[],{
   windowsHide:true,input:JSON.stringify({cmd,args})+'\n',maxBuffer:20e6,encoding:'utf8'
 }))
 if(k.error)throw Error(k.error)
 return k.value
}
import {Scene,series} from '../ui/types'
import {transmission,loopLength,pitchRadius} from '../ui/chain'
import {Shell} from '../ui/scene/model'
import {crankset} from '../ui/scene/parts'

import {checkRockerSolid} from './rockerSolid'
import {checkSawProjection} from './sawProjection'
import {checkSections} from './sectionProfiles'
import {checkForkBuilder} from './forkBuilder'
checkForkBuilder(call)
checkSections(call)
checkSawProjection(call)
checkRockerSolid(call)
checkDrawing(call)
checkFittedSide(call)
checkHardwareMap(call)
checkStep(call)
checkDxf()
checkSeatCollars(call)
checkPrinters(call)
checkRack(call)
function checkDrives(){
 const doc:Doc=call('new',{bike:'trail'})
 const s=call('solve',{design:doc.design})
 let cogs=0,drives=0,worst=0
 for(const item of series('gearing')){
   if(item.g!.drive!=='derailleur')continue
   const g={...doc.design.g,...item.g}
   const lengths:number[]=[]
   let previous=-Math.PI
   for(const tooth of g.cassette.split(',').map(Number)){
      const t=transmission({...g,sprocket:tooth},{...s,m:{...s.m,cogRadius:pitchRadius(tooth,g.chainPitch)}})
      const a=Math.atan2(t.c2.y-t.c1.y,t.c2.x-t.c1.x)
      assert.ok(a>previous,item.id+' cage angle at '+tooth+'T')
      previous=a
      lengths.push(loopLength(t.wheels))
      const u=t.route.flat()
      const cross=(a:typeof u[number],b:typeof a,c:typeof a)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
      for(let i=0;i<u.length;i++){
        const a=u[i],b=u[(i+1)%u.length]
        for(let j=i+2;j<u.length;j++){
          if(i===0&&j===u.length-1)continue
          const c=u[j],d=u[(j+1)%u.length]
          assert.ok(cross(a,b,c)*cross(a,b,d)>=0||cross(c,d,a)*cross(c,d,b)>=0,item.id+' chain crosses at '+tooth+'T')
        }
      }
      cogs++
   }
   const err=Math.max(...lengths)-Math.min(...lengths)
   assert.ok(err<.015,item.id+' loop length changed by '+err)
   worst=Math.max(worst,err);drives++
 }
 let sets=0
 for(const item of series('crank')){
    const d=call('update',{doc,patch:{choices:{crank:item.id}}})
    const scene:Scene={doc:d,s:call('solve',{design:d.design})}
    const model=new Shell()
    crankset(model,scene,37)
    const parts=model.parts()
    assert.ok(parts.length>0&&parts.every(c=>c.data.length>0&&c.data.every(Number.isFinite)),item.id)
    sets++
 }
 assert.ok(drives>=21&&cogs>=248&&sets>=23)
 console.log('PASS',drives,'cassette ranges /',cogs,'non-crossing chain paths / max loop delta',worst,'mm /',sets,'crank assemblies')
}
checkDrives()

checkRegistration(call)
checkPackets(call)
await checkReprints(call)
await checkPasses(call)
await checkRevisions(call)
checkReliefs(call)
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



import {radiusFromArc,fitCalibration,cobra,grooves,cobraDie,toolCheck} from '../ui/tooling'
import {makerDie} from '../ui/types'
for(const r of [95,100,114.3,115,170,230,290]){
  for(const od of [12.7,22.2,31.8]){
    for(const [side,offset] of [['inside',-od*.5],['outside',od*.5],['center',0]] as const){
      const surface=r+offset,c=80
      const rise=surface-Math.sqrt(surface*surface-c*c/4)
      assert.ok(Math.abs(radiusFromArc(c,rise,side,od)!-r)<.000001)
    }
  }
}
assert.equal(radiusFromArc(20,12,'center',0),null)
assert.equal(cobraDie(1,3,true).diameter,19.05)
assert.equal(cobraDie(2,0,false).radius,230)
assert.equal(cobraDie(0,1,true).diameter,14.2875)
assert.equal(cobraDie(2,13,true).diameter,31.6)
for(const gain of [.96,1,1.2])for(const comp of [-1,0,2,3.56]){
 const p=fitCalibration({set:6*gain+comp,measured:6},{set:20*gain+comp,measured:20},{set:85,measured:87.5})
 assert.ok(!p.error)
 assert.ok(Math.abs(p.comp-comp)<1e-7)
 assert.ok(Math.abs(1+p.percent/100-gain)<1e-7)
 assert.equal(p.adjust,-2.5)
}
assert.ok(fitCalibration({set:12,measured:10},{set:12,measured:10}).error)
const model=call('solve',{design:doc.design}).tubes.cs
const row=schedule.rows[0]
const die=makerDie('Test',row.radius)
assert.equal(toolCheck(die,cs,row,model,schedule),'')
assert.match(toolCheck({...die,before:row.feed+3},cs,row,model,schedule),/3 mm before/)
assert.match(toolCheck({...die,after:schedule.rows[1].feed+2},cs,row,model,schedule),/2 mm after/)
assert.match(toolCheck({...die,diameter:200},cs,row,model,schedule),/OD/)
assert.match(toolCheck({...die,wall:12},cs,row,model,schedule),/wall/)
console.log('PASS die sizes, centerline radius, scale fit and stock limits')



import {firstPrefs} from '../ui/types'
import {fixture} from '../ui/jig'
const current={doc,s:call('solve',{design:doc.design})}
const rig={...firstPrefs.shop,jig:{...firstPrefs.shop.jig,raw:73.5,adapter:74,shim:.25,right:7,bare:true}}
const shop=fixture(current,rig),mirror=fixture(current,{...rig,jig:{...rig.jig,mirror:true}})
assert.deepEqual(shop.rows,mirror.rows)
assert.equal(shop.center,0)
assert.equal(shop.span,148)
assert.equal(shop.opening,155)
assert.equal(shop.nds,74);assert.equal(shop.ds,74)
assert.equal(shop.allowance,.25)
assert.equal(shop.spacer,.25)
assert.equal(shop.shim,.25)
assert.equal(shop.count,1)
assert.equal(shop.balance,0)
assert.deepEqual(shop.warnings,[])
const out=fixture(current,{...rig,jig:{...rig.jig,adapter:73,measured:159,range:{htx:{hi:100}}}})
assert.equal(out.warnings.length,3)
assert.equal(out.span,152)
assert.equal(out.center,2)
assert.equal(out.rows[0].warning,'Above scale')
console.log('PASS Creator-style dummy axle, spacers, scale limits and mirrored readings')

