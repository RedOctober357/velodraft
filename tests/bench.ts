import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {Doc,firstPrefs} from '../ui/types'
import {partKey} from '../ui/cost'
import {buildSpec} from '../ui/print/spec'
import {checkWeights} from './finishStudy'
import {checkRepeatability} from './repeats'
import {checkJobCosts} from './jobCosts'
import {checkRates} from './rates'
import {newLot} from '../ui/rack'
import {costSummary,charge,numeric,initialEstimate,refresh,estimateCsv,freeze,publicQuote,lineCost,stockMode,emptyLine} from '../ui/cost'
const call=(cmd:string,args:Record<string,unknown>)=>{
 const r=JSON.parse(execFileSync(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe',[],{windowsHide:true,input:JSON.stringify({cmd,args})+'\n',maxBuffer:32e6,encoding:'utf8'}))
 if(r.error)throw Error(r.error)
 return r.value
}
const scene=(doc:Doc,shop=firstPrefs.shop)=>({doc,s:call('solve',{design:doc.design,choices:doc.hardware.choices}),
 runs:call('schedules',{design:doc.design,options:shop.schedule}),pats:call('patterns',{design:doc.design}),shop,print:firstPrefs.print})
import {checkFitPages} from './fitSheets'
checkFitPages(call('new',{bike:'trail'}))
import {checkCargo} from './cargoStudy'
checkCargo(call,scene)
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
checkRates(call)
await checkJobCosts(call)
checkRepeatability(call)
checkWeights(call)
import {newJob,prepareJob,lastSetup,standardMethod,recordWork,statuses,setupDiff,tag,changeJob,jobSteps} from '../ui/jobs'
import {revisionPlan} from '../ui/print/changes'
import {traveler} from '../ui/print/traveler'
async function jobs(){
 const d:Doc=call('new',{bike:'trail'})
 const ctx=scene(d)
 const {setup:original}=await prepareJob(ctx,standardMethod)
 let job=newJob(d,'bike.velo','Demo',original)
 assert.equal(job.entries.length,0)
 assert.equal(tag(job,'dt'),'Demo-DT');assert.equal(tag(job,'ssL'),'Demo-SS-L')
 assert.ok(statuses(job).every(o=>!o.block&&o.state==='todo'),JSON.stringify(statuses(job).filter(o=>o.block)))
 const row=(id:string)=>statuses(job).find(r=>r.op.id===id)!
 const log=(id:string)=>{job=recordWork(job,id,'done','20.9 mm','verified')}
 for(const op of original.ops)log(op.id)
 const n=original.ops.length
 assert.equal(statuses(job).filter(l=>l.state==='done').length,n)
 const restored=JSON.parse(JSON.stringify(job))
 assert.deepEqual(statuses(restored),statuses(job))
 assert.equal(setupDiff(original,(await prepareJob(scene({...d,name:'Title only'}),standardMethod)).setup).changed.length,0)
 const method={orders:{dt:'B' as const},paired:false}
 const next=await prepareJob(ctx,method)
 assert.deepEqual(next.setup.ops.filter(o=>o.tube==='dt'&&o.title.startsWith('Mill')).map(o=>o.id),['dt.B','dt.A1','dt.A2'])
 const plan=await revisionPlan(ctx,original.record,next.proof)
 assert.ok(plan.reprint>=2&&plan.kept>10)
 assert.deepEqual(next.proof.pages.filter((q,i)=>q.tube==='dt'&&plan.actions[i]!=='Keep').map(q=>q.operation),['passes','mill'])
 job=changeJob(job,next.setup)
 assert.equal(row('dt.B').state,'review')
 assert.equal(row('dt.layout').state,'done')
 assert.equal(row('tt.join').state,'done')
 assert.equal(row('dt.join').state,'blocked')
 assert.throws(()=>log('dt.join'))
 job=changeJob(job,(await prepareJob(ctx,standardMethod)).setup)
 assert.equal(row('dt.A1').state,'review')
 assert.throws(()=>recordWork(job,'cs.bend1','hold','',''))
 job=recordWork(job,'cs.bend1','rework','','Wrong bender')
 assert.equal(row('cs.bend1').state,'rework')
 assert.equal(row('cs.fit').state,'blocked');assert.equal(row('csL.fit').state,'done')
 log('cs.bend1')
 assert.equal(row('cs.bend2').state,'review')
 assert.ok(statuses(job,original).every(r=>r.state==='done'))
 assert.equal(lastSetup(job).ops.length,n)
 const fixture=structuredClone(ctx)
 fixture.shop.jig={...fixture.shop.jig,name:'Test jig'}
 const changed=setupDiff(original,{...original,...jobSteps(fixture,standardMethod)})
 assert.ok(changed.changed.length>0)
 assert.ok(changed.changed.every(r=>/\.(fit|tack|join|inspect)$/.test(r.id)))
 const b=call('update',{doc:d,patch:{g:{asymmetric:true}}})
 b.design.tubes.cs.bends[0].angle+=1
 const after=jobSteps(scene(b),standardMethod)
 const impact=setupDiff(original,{...original,ops:after.ops})
 assert.ok(impact.changed.some(o=>o.id==='cs.bend1')&&impact.changed.some(o=>o.id==='cs.inspect'))
 assert.ok(!impact.changed.some(o=>o.tube==='csL'))
 assert.ok(traveler(ctx,job,'dt').length)
 const slayer=call('shop_miters',{design:d.design})
 const pair=await prepareJob({...ctx,...slayer},{orders:{},paired:true})
 assert.ok(pair.setup.ops.some(o=>o.id==='cs.B'&&o.hold&&!o.details.length))
 assert.ok(!pair.proof.pages.some(q=>q.tube==='cs'&&q.operation==='mill'))
 const backup={format:'velodraft.workshop',version:1,print:ctx.print,shop:ctx.shop,book:{version:1,jobs:[job],bends:[],scale:[],calibrations:[]}}
 call('check_workshop',backup)
 const bad=structuredClone(backup);bad.book.jobs[0].entries[0].op='bogus'
 assert.throws(()=>call('check_workshop',bad))
 console.log('PASS Travelers · independent parts, held work, setup history, reversed relief order, jig and bend changes, paired fixture and backup')
}
await jobs()

async function forkJob(){
 const d:Doc=call('new',{bike:'trail',patch:{forkBuild:{kind:'segmented',lower:true},g:{asymmetric:true}}})
 const ctx=scene(d),method={orders:{fb:'B' as const,fcL:'B' as const},paired:false}
 const {setup}=await prepareJob(ctx,method)
 const job=newJob(d,'fork.velo','Example',setup)
 const which=(id:string)=>setup.ops.find(o=>o.id===id)!
 for(const id of ['fs','fb','fbL','fc','fcL'])assert.ok(which(id+'.fit'))
 for(const id of ['fb','fbL'])assert.ok(which(id+'.bend1'))
 assert.equal(tag(job,'fbL'),'Example-FB-L')
 assert.equal(tag(job,'fc'),'Example-FC-R')
 const estimate=refresh(initialEstimate(d,'fork.velo'),ctx)
 assert.equal(estimate.rows.filter(l=>l.key==='fork'&&l.label==='Fork hardware').length,1)
 const hardware=estimate.rows.find(l=>l.key==='fork')!
 assert.match(hardware.ref,/15 × 110 mm/)
 const swapped=call('update',{doc:d,patch:{g:{frontAxle:20}}})
 const newAxle=scene(swapped)
 const next=refresh(estimate,newAxle).rows.find(l=>l.key==='fork')!
 assert.match(next.ref,/20 × 110 mm/)
 assert.notEqual(hardware.identity,next.identity)
 assert.notEqual(which('fs.fit').hash,jobSteps(newAxle,method).ops.find(o=>o.id==='fs.fit')!.hash)
 assert.equal(estimate.rows.filter(l=>l.key.startsWith('tube.f')).length,5)
 const backup={format:'velodraft.workshop',version:1,print:ctx.print,shop:ctx.shop,book:{version:1,jobs:[job],bends:[],scale:[],calibrations:[]}}
 assert.ok(setup.record.layout!.sections.includes('fork'))
 call('check_workshop',backup)
 setup.record.layout!.sections.push('cables','forkFull')
 call('check_workshop',backup)
 const bad=structuredClone(backup)
 bad.book.jobs[0].editions[0].record.layout!.sections.push('unknown' as never)
 assert.throws(()=>call('check_workshop',bad),/packet layout/)
 const forkJig={system:'cobra' as const,reference:'axial' as const,checked:true,lengthZero:2,offsetZero:-1}
 const changed=jobSteps({...ctx,shop:{...ctx.shop,forkJig}},method)
 const diffs=setupDiff(setup,{...setup,ops:changed.ops}).changed.map(o=>o.id)
 assert.ok(diffs.includes('fbL.fit')&&diffs.includes('fs.fit')&&diffs.includes('fc.fit'))
 assert.ok(diffs.every(id=>/^f.*\.(fit|tack|join|inspect)$/.test(id)),diffs.join(','))
 const frame=jobSteps({...ctx,shop:{...ctx.shop,jig:{...ctx.shop.jig,diff:7}}},method)
 const frameDiff=setupDiff(setup,{...setup,ops:frame.ops}).changed.map(o=>o.id)
 assert.ok(frameDiff.includes('tt.fit')&&!frameDiff.includes('fb.fit'))
 console.log('PASS Fork travelers · mirrored stock, pricing, job restoration, independent frame and fork jig changes')
}
await forkJob()

import {checkRockerSheets} from './rockerSheets'
import {checkRaces} from './races'
import {checkShims} from './shims'
import {checkAxles} from './axles'
import {checkPacketPrivacy} from './packetPrivacy'
import {checkShockSheets} from './shockSheets'
import {checkShockArt} from './shockArt'
import {frameDxf} from '../ui/output/dxf'
import {unzipSync,strFromU8} from 'fflate'
import {tableData,csvSet} from '../ui/output/tables'
import {parseReadings,differences,motionCsv} from '../ui/linkage/compare'
import {coordinateEdit,coordinateTable} from '../ui/linkage/pointTable'
import {Report,layoutList} from '../ui/linkage/model'
import {motionSheets} from '../ui/linkage/print'
import {fixture as jig} from '../ui/jig'
import {readFileSync} from 'node:fs'
const suspended=(doc:Doc)=>({...scene(doc),motion:call('suspension',{design:doc.design}) as Report})
async function linkage(){
 let pages=0
 for(const [layout] of layoutList){
   const d:Doc=call('new',{bike:'trail',layout})
   assert.equal(d.version,2)
   const ctx=suspended(d),r=ctx.motion
   const parsed=coordinateEdit(r,coordinateTable(r))
   assert.deepEqual(parsed,{patch:{},changed:[]})
   assert.deepEqual(coordinateEdit(r,'E;1,5;40,6\nStroke;43,1').patch,{linkage:{points:{E:[1.5,40.6]},stroke:43.1}})
   for(const x of ['B,10','E,1,10\nE,2,10','A,4,','R,0,10','A,10in,2','Q,2,3','Stroke,0.1,2'])assert.throws(()=>coordinateEdit(r,x))
   assert.equal(ctx.s.m.rearTravel,r.travel)
   assert.equal(r.rows.length,401)
   const points=tableData(ctx,'points'),gaps=tableData(ctx,'clearance')
   assert.equal(gaps.rows.length,r.gaps.length)
   assert.equal(tableData(ctx,'rear').rows.length,r.hardware.bars.length)
   const cad=frameDxf(ctx,{wheels:true,centers:true,contacts:true,triangle:false})
   assert.match(cad.file(),/SHOCK_EF/)
   const zip=unzipSync(csvSet(ctx))
   assert.equal(Object.keys(zip).length,18)
   assert.match(strFromU8(zip['board.csv']),/Rigid card/)
   assert.doesNotMatch(strFromU8(zip['board.csv']),/Measured Y/)
   assert.match(strFromU8(zip['bearings.csv']),/Bank center drive Z mm/)
   const curves=strFromU8(zip['curves.csv'])
   assert.equal(curves.replace(/^\uFEFF/,''),motionCsv({r,a:d.design.linkage!,scene:ctx}).replace(/^\uFEFF/,''))
   const pivots=strFromU8(zip['pivots.csv']).split(/\r?\n/)
   const j=jig(ctx,ctx.shop)
   assert.ok(Math.abs(j.axle.x-j.proj(ctx.s.p.rear).x)<1e-6)
   assert.ok(Math.abs(j.axle.y-j.proj(ctx.s.p.rear).y)<1e-6)
   for(const {id} of r.nodes){
     const raw=r.setup.points[id],p=ctx.s.p['link'+id]
     assert.deepEqual([p.x,p.y],raw)
     const row=points.rows.find(q=>q[2]==='Pivot '+id+' at extension')!
     assert.deepEqual(row.slice(3),[...raw,0])
     const marks=cad.entities.filter(e=>e.layer==='PIVOT_'+id)
     assert.equal(marks.length,2)
     for(const e of marks){
        assert.ok(e.kind==='poly')
        assert.ok(Math.abs(e.points[0].x+e.points[1].x-2*p.x)<1e-7)
        assert.ok(Math.abs(e.points[0].y+e.points[1].y-2*p.y)<1e-7)
     }
     const bar=pivots.find(q=>q.split(',')[2]==='"'+id+'"')!.split(',').slice(5,9).map(Number)
     const to=j.proj(p)
     assert.ok(bar.every((n,i)=>Math.abs(n-[p.x,p.y,to.x,to.y][i])<1e-7))
   }
   for(const paper of ['A4','Letter'] as const)for(const margin of [5,22]){
     const sheets=motionSheets({...ctx,print:{...ctx.print,paper,margin}},r)
     assert.ok(sheets.length>=5)
     const labels=sheets.flatMap(q=>q.items.filter(k=>k.type==='text').map(k=>k.value))
     assert.ok(labels.includes('Jig X')&&labels.includes('Bike Y'))
     for(const q of sheets){
       pages++
       assert.doesNotMatch(JSON.stringify(q),/NaN|Infinity|undefined/)
       for(const t of q.items)if(t.type==='text'){
         assert.ok(t.y>0&&t.y<q.h&&t.x>0&&t.x<q.w,JSON.stringify({paper,margin,layout,t}))
       }
     }
   }
   if(layout!=='horst')continue
   const prepared=await prepareJob(ctx,standardMethod)
   const before=prepared.setup
   const job=newJob(d,'horst.velo','Study',before)
   assert.equal(before.ops.filter(o=>o.tube==='linkage').length,4)
   assert.ok(!before.ops.some(o=>/^(cs|ss|sbr|cbr)/.test(o.tube)))
   const backup={format:'velodraft.workshop',version:1,print:ctx.print,shop:ctx.shop,book:{version:1,jobs:[job],bends:[],scale:[],calibrations:[]}}
   call('check_workshop',backup)
   const renamed=await prepareJob(suspended({...d,name:'Updated title'}),standardMethod)
   assert.equal(setupDiff(before,renamed.setup).changed.length,0)
   const revise=async(patch:object)=>{
     const after=suspended(call('update',{doc:d,patch})),next=await prepareJob(after,standardMethod)
     return setupDiff(before,next.setup).changed.filter(o=>o.tube==='linkage').map(o=>o.id)
   }
   assert.equal((await revise({linkage:{points:{B:[-422,-8]}}})).length,4)
   assert.deepEqual(await revise({linkage:{cgHeight:1125}}),['linkage.review'])
   const exportReport=parseReadings(curves,'shock')
   assert.equal(exportReport.readings.length,401)
   assert.ok(differences(exportReport.readings,r.rows).every(q=>!q.outside))
 }
 console.log('PASS Suspension · 7 layouts / '+pages+' paper layouts, jig datums, DXF centers, data bundle, review dependencies and workshop backup')
}
await linkage()

async function rockerJobs(){
 const doc:Doc=call('new',{bike:'trail',layout:'horst',patch:{linkage:{hardware:{plates:{}}}}})
 const ctx=suspended(doc)
 const {setup}=await prepareJob(ctx,standardMethod)
 const row=buildSpec(ctx).find(v=>v.part==='Pivots')!
 assert.ok(row.name.includes('8 bearings'))
 assert.match(row.detail,/3802.*6902/)
 const find=(code:string)=>setup.ops.find(o=>o.id==='linkage.'+code)!
 assert.ok(find('plate.DCF').details.some(t=>t.includes('164.15')))
 assert.match(find('stack').details.join(' '),/2 × 3802 \(C\)/)
 const backup={format:'velodraft.workshop',version:1,print:ctx.print,shop:ctx.shop,book:{version:1,jobs:[newJob(doc,'mock.velo','Mock',setup)],bends:[],scale:[],calibrations:[]}}
 call('check_workshop',backup)
 for(const id of ['C','A']){
   const change=call('update',{doc,patch:{linkage:{hardware:{banks:{[id]:{bearing:'6802'}}}}}})
   const next=suspended(change)
   const ops=jobSteps(next,standardMethod).ops.filter(o=>o.tube==='linkage')
   assert.deepEqual(ops.filter(o=>o.hash!==setup.ops.find(x=>x.id===o.id)?.hash).map(o=>o.id),
     [...id==='C'?['linkage.plate.DCF']:[],'linkage.stack','linkage.sweep','linkage.review'])
   for(const [slot,expected] of [['rockers',id==='C'],['pivotHardware',true],['shock',false],['linkStock',false]] as const){
     assert.equal(partKey(doc,slot).identity!==partKey(change,slot).identity,expected,slot+' / '+id)
   }
 }
 console.log('PASS Individual bearing sizes in BOM, matched-plate cost dependencies, inspection records and backup')
}
await rockerJobs()
await checkRockerSheets(call)
await checkRaces(call)
checkShims()
await checkAxles(call)
import {checkMovingArms} from './movingArms'
await checkMovingArms(call)
import {checkArmRack} from './armRack'
checkArmRack(call)
import {checkArmJobs} from './armJobs'
await checkArmJobs(call)
import {checkArmReplay} from './armRehearsal'
checkArmReplay(call)
import {checkBoard} from './pivotBoard'
checkBoard(call)
import {checkTrace} from './trace'
checkTrace(call)
checkPacketPrivacy(call)
checkShockArt(call)
checkShockSheets(call)

// Independent public example through the exact same coordinate and data entry as the app.
function referenceCase(){
 const base:Doc=call('new',{bike:'trail',layout:'horst'})
 const r=call('suspension',{design:base.design,samples:3})
 const {patch}=coordinateEdit(r,'ID,X,Y\nA,-31,56\nB,-410,-20\nC,-229,307\nD,-110,290\nE,58.6,221.6\nF,-106,352\nR,-437,-5\nStroke,55')
 const doc=call('update',{doc:base,patch:{...patch,g:{...patch.g,frontMode:'horizontal',frontX:793,frontDia:740,rearDia:740,headAngle:65},linkage:{...patch.linkage,reference:'fixed',cgHeight:1150}}})
 const input=readFileSync('research/horst/reference/motion.csv','utf8')
 const {readings,unknown}=parseReadings(input,'shock',true)
 assert.equal(readings.length,201)
 assert.deepEqual(unknown,[])
 const match=call('suspension',{design:doc.design,samples:2,rows:false,clearance:false,gears:false,readings:readings.map(q=>q.probe)})
 const result=differences(readings,match.readings)
 const issues=result.filter(m=>m.outside)
 assert.equal(result.length,1608)
 assert.equal(issues.length,0,JSON.stringify(issues.slice(0,3)))
 const worst=(id:string)=>Math.max(...result.filter(q=>q.id===id).map(q=>Math.abs(q.delta!)))
 assert.ok(worst('squat')<.002&&worst('travel')<.002&&worst('lr')<.001&&worst('center')<.001)
 for(const bad of ['shock [in],travel [mm]\n1,2','at,lr\n1,%','at,lr\n40%,1','at,lr\n-1,1','at,lr\n2,1°','at,travel [cm]\n1,12','at,lr,lr\n1,2,2'])assert.throws(()=>parseReadings(bad,'shock'),bad)
 assert.equal(parseReadings('at;lr;travel\n37,2;;8,5','shockPercent').readings[0].source.travel,8.5)
 console.log('PASS Matched 201 independent shock positions and 1,608 readings through desktop point entry, project solver and comparison parser')
}
referenceCase()
