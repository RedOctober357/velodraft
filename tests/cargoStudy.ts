import assert from 'node:assert/strict'
import {Doc} from '../ui/types'
import {bossSheets} from '../ui/print/mounts'
import {buildSpec} from '../ui/print/spec'
import {frameDxf} from '../ui/output/dxf'
import {tableData} from '../ui/output/tables'
import {Batch} from '../ui/print/book'
import {develop} from '../ui/fullWrap'
import {cutSheets} from '../ui/print/stock'
import type {Sheet} from '../ui/print/draft'
import {revisionData} from '../ui/revisions'
import {jobSteps,standardMethod} from '../ui/jobs'
import {face} from '../ui/mountModel'
import {partKey,makeLines,inventoryItems} from '../ui/cost'

export function checkCargo(call:(a:string,b:Record<string,unknown>)=>any,scene:(doc:Doc)=>Batch){
 const doc=call('new',{bike:'trail'})
 const sample=(mounts:any[],patch={})=>call('update',{doc,patch:{mounts,...patch}})
 const insert=(d:Doc,row?:number)=>call('insert_bottle_bosses',{design:d.design,row})
 const row={tube:'dt',offset:208,count:2,pitch:64,cargo:true,mockup:true,load:'brad',rail:2,slide:24,width:65,length:158,base:47,grams:114}
 const mock=sample([row])
 assert.equal(mock.version,12)
 const initial=scene(doc),draft=scene(call('read',{text:JSON.stringify(mock)}))
 assert.equal(draft.s.m.bossCount,0)
 assert.equal(draft.s.weights.complete,initial.s.weights.complete)
 assert.ok(draft.s.mounts[0].envelope)
 assert.equal(draft.s.mounts[0].proposed?.length,2)
 assert.equal(draft.s.mounts[0].marks.length,0)
 const records=(batch:Batch)=>{
   const dxf=frameDxf(batch,{wheels:false,centers:true,contacts:false,triangle:false}).file()
   return [bossSheets(batch).length,tableData(batch,'mounts').rows.length,+dxf.includes('BOSS_1_DT'),
     +dxf.includes('CARGO_1'),+buildSpec(batch).some(q=>q.part==='Bottle bosses')]
 }
 assert.deepEqual(records(draft),[0,0,0,0,0])
 const next=insert(mock)
 assert.equal(next.added,2)
 assert.equal(next.reused,0)
 const installed=scene(call('update',{doc:mock,patch:next.patch}))
 assert.deepEqual(records(installed),[1,2,1,1,1])
 assert.equal(installed.s.m.bossCount,2)
 assert.equal(installed.s.weights.items.find(i=>i.key==='cargo')?.grams,42+27+114)
 assert.deepEqual(draft.s.mounts[0].envelope,installed.s.mounts[0].envelope)
 const moved=scene(sample([{...row,slide:-24}]))
 const env=moved.s.mounts[0].envelope!,from=draft.s.mounts[0].envelope!
 assert.ok(Math.abs(Math.hypot(env.start.x-from.start.x,env.start.y-from.start.y)-48)<1e-6)
 assert.deepEqual(moved.s.mounts[0].proposed,draft.s.mounts[0].proposed)
 assert.throws(()=>insert(installed.doc),/mock-up/)
 const reversed={tube:'dt',offset:initial.s.tubes.dt.length-row.offset-row.pitch,diameter:10.25,fromB:true,cargo:false}
 const reuse=insert(sample([reversed,row]),2)
 assert.equal(reuse.added,0)
 assert.equal(reuse.reused,1)
 const [saved]=reuse.patch.mounts
 assert.equal(saved.fromB,true)
 assert.equal(saved.diameter,10.25)
 assert.equal(reuse.patch.mounts.length,1)
 assert.throws(()=>insert(sample([row,row])),/overlaps/)
 assert.throws(()=>insert(sample([row,{...row,offset:row.offset+3}])),/overlaps/)
 assert.throws(()=>insert(sample([row,{...reversed,cargo:true}])),/already has/)
 const one=insert(sample([row,{...row,below:true}]),2)
 assert.equal(one.added,2)
 assert.equal(one.patch.mounts[0].mockup,true)
 assert.equal(one.patch.mounts[1].mockup,undefined)
 const st=sample([{...row,tube:'st',below:true,offset:245}])
 const post=scene(st)
 assert.equal(post.s.m.postMargin,initial.s.m.postMargin)
 assert.equal(post.s.mounts[0].stop,null)
 assert.throws(()=>insert(st),/seatpost/)
 const bagged=sample([{...row,load:'pockethv',width:30,length:145,grams:0,rail:0,slide:0,mockup:false}],{bags:[{kind:'bar',grams:163}]})
 const b=scene(bagged)
 assert.equal(b.s.weights.items.find(i=>i.key==='cargo')?.grams,93)
 assert.equal(b.s.weights.items.find(i=>i.key==='bags')?.grams,163)
 assert.ok(buildSpec(b).some(q=>q.part==='Bags'))
 // Changing the ride load cannot discard prices, alter the installed hardware
 // list or turn the water in a bottle into a billable part.
 for(const loadout of ['bike','empty','packed']){
   const mount=bagged.design.mounts![0],bag=bagged.design.bags![0]
   const mode=scene(sample([{...mount,contentsGrams:200}],{bags:[{...bag,contentsGrams:350}],loadout}))
   assert.deepEqual(inventoryItems(mode.s),inventoryItems(b.s))
   assert.deepEqual(makeLines(mode),makeLines(b))
   const csv=tableData(mode,'mounts')
   assert.deepEqual(csv.rows.map(r=>r[csv.columns.indexOf('Load incl. mount g per row')]),[93,null])
   assert.deepEqual(csv.rows.map(r=>r[csv.columns.indexOf('Packed contents g per row')]),[200,null])
 }
 const square=sample([],{extraTubes:[{id:'x1',a:{tube:'st',at:234},b:{tube:'free',angle:0,at:185}}]})
 const free=scene(square)
 const wrap=develop(free,free.pats,'x1')
 assert.ok(wrap.finish.points.every(t=>Math.abs(t.x-wrap.span)<.0001))
 assert.equal(wrap.finish.name,'Square end')
 const text=(sheet:Sheet)=>sheet.items.flatMap(item=>item.type==='text'?[item.value]:[]).join(' ')
 assert.match(text(bossSheets(installed)[0]),/B-RAD 2 · 24 to B/)
 assert.match(text(bossSheets(installed)[0]),/183 g/)
 const weights=tableData(installed,'mounts')
 assert.deepEqual(weights.rows.map(r=>r[weights.columns.indexOf('Load incl. mount g per row')]),[183,null])
 assert.deepEqual(weights.rows.map(r=>r[weights.columns.indexOf('Packed contents g per row')]),[0,null])
 const editing=(changes:Record<string,unknown>)=>scene(sample([{...row,mockup:false,...changes}]))
 const loadOnly=editing({grams:222,slide:19}),shifted=editing({offset:220})
 const work=(ctx:Batch)=>jobSteps(ctx,standardMethod).ops.filter(r=>r.tube==='dt').map(r=>r.hash)
 const line=(ctx:Batch,key:string)=>makeLines(ctx).find(r=>r.key===key)!
 assert.ok(work(installed).length>0)
 assert.deepEqual(work(loadOnly),work(installed))
 assert.notDeepEqual(work(shifted),work(installed))
 assert.ok(line(installed,'fittings').match)
 assert.equal(line(installed,'fittings').match,line(loadOnly,'fittings').match)
 assert.notEqual(line(installed,'fittings').match,line(shifted,'fittings').match)
 assert.equal(partKey(loadOnly.doc,'cargo').identity,partKey(installed.doc,'cargo').identity)
 assert.notEqual(partKey(bagged,'cargo').identity,partKey(installed.doc,'cargo').identity)
 const twoBags=sample([],{bags:[{kind:'bar'},{kind:'saddle'}]})
 assert.notEqual(partKey(bagged,'bags').identity,partKey(twoBags,'bags').identity)
 const unweighed=scene(sample([{tube:'dt',offset:208,cargo:true}]))
 assert.equal(unweighed.s.weights.items.find(i=>i.key==='cargo')?.grams,0)
 assert.equal(line(unweighed,'cargo').unit,'lot')
 assert.equal(line(unweighed,'cargo').qty,1000)
 assert.equal(line(draft,'cargo'),undefined)
 const freeEnd=(at:number)=>scene(sample([],{extraTubes:[{id:'x1',a:{tube:'st',at},b:{tube:'free',angle:14.5,at:80}}]}))
 const orig=freeEnd(150),now=freeEnd(175)
 assert.ok(revisionData(orig,now).rows.some(r=>r.id==='x1'&&r.label==='A station'))
 const pages=cutSheets(now)
 assert.equal(pages.length,2)
 assert.match(text(pages[1]),/175.00 mm from Seat tube A/)
 assert.match(text(pages[1]),/80.00 mm · 14.50° counterclockwise/)
 assert.equal(cutSheets(now,['tt']).length,1)
 for(const below of [true,false]){
   const ctx=scene(sample([{tube:'x1',below,offset:150,cargo:false}],{extraTubes:[{id:'x1',a:{tube:'dt',at:415},b:{tube:'st',at:234}}]}))
   const plan=ctx.s.mounts[0],name=below?'Top':'Underside'
   assert.equal(plan.marks[0].normal.y>0,below)
   assert.equal(face(plan.spec,plan),name)
   const csv=tableData(ctx,'mounts')
   assert.equal(csv.rows[0][csv.columns.indexOf('Face')],name)
 }
 const held=scene(sample([{tube:'x2',offset:70,count:2,pitch:64,cargo:false}],{extraTubes:[
   {id:'x1',a:{tube:'st',at:260},b:{tube:'dt',at:416}},
   {id:'x2',a:{tube:'x1',at:176.1},b:{tube:'tt',at:300.8}}
 ],tubes:{x1:{h:22.225,h2:22.225,w:22.225,w2:22.225}}}))
 assert.equal(held.s.tubes.x2.pattern_ok,false)
 assert.ok(held.s.mounts[0].holds.some(w=>w.includes('unresolved')))
 assert.ok(!frameDxf(held,{wheels:false,centers:true,contacts:false,triangle:false}).file().includes('BOSS_1_X2'))
 const blocked=text(bossSheets(held)[0])
 assert.doesNotMatch(blocked,/PITCH STRIP/)
 assert.match(blocked,/HOLD/)
 assert.match(text(cutSheets(held)[1]),/HOLD · check cuts/)
 const postHit=scene(sample([{tube:'st',offset:245,below:true,cargo:false}]))
 const wide=scene(sample([{tube:'dt',offset:285,count:2,pitch:64,diameter:55,cargo:false}]))
 const postOk=scene(sample([{tube:'st',offset:245,below:true,cargo:false,flush:true}]))
 assert.ok(postHit.s.m.postMargin<0)
 assert.ok(postHit.s.mounts[0].holds.some(w=>w.includes('seatpost')))
 assert.ok(wide.s.mounts[0].holds.some(w=>w.includes('local tube section')))
 assert.match(text(bossSheets(postOk)[0]),/PITCH STRIP/)
 for(const ctx of [postHit,wide]){
    const id=ctx.s.mounts[0].spec.tube
    assert.doesNotMatch(text(bossSheets(ctx)[0]),/PITCH STRIP/)
    assert.match(text(bossSheets(ctx)[0]),/HOLD/)
    assert.ok(!frameDxf(ctx,{wheels:false,centers:true,contacts:false,triangle:false}).file().includes('BOSS_1_'+id.toUpperCase()))
    assert.ok(develop(ctx,ctx.pats,id).omitted.some(x=>x.includes('M1.')))
 }
 const reverse=editing({reverse:true})
 assert.match(text(bossSheets(reverse)[0]),/Top \/ base to boss A \/ 47/)
 assert.ok(revisionData(installed,reverse).rows.some(r=>r.label==='Top toward'))
 const sameShape=editing({base:57,slide:34})
 const changes=revisionData(installed,sameShape).rows.map(r=>r.label)
 assert.ok(changes.includes('Bottom to boss')&&changes.includes('Shift toward B'))
 const left=scene(sample([],{extraTubes:[115,180,245].map((at,i)=>({id:'x'+(i+1),a:{tube:'st',at},b:{tube:'free',angle:180,at:78+i*6}}))}))
 const labels=cutSheets({...left,print:{...left.print,paper:'A4',margin:22}})[1].items.filter(q=>q.type==='text'&&q.col==='#FFFFFF'&&['A','B'].includes(q.value))
 assert.equal(labels.length,6)
 for(let k=0;k<6;k+=2){
    const a=labels[k],b=labels[k+1]
    assert.ok(a.type==='text'&&b.type==='text'&&a.x-b.x>6.99,'Reversed short members keep end labels separate')
 }
 const many=scene(sample([],{extraTubes:Array.from({length:8},(_,i)=>({id:'x'+(i+1),a:{tube:'st',at:65+i*43},b:{tube:'free',angle:14.5,at:80}}))}))
 for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const){
   const sheets=cutSheets({...many,print:{...many.print,paper,margin:22}})
   assert.equal(sheets.filter(p=>p.name.startsWith('Extra tube joints')).length,3)
   for(const q of sheets)for(const item of q.items)if(item.type==='text'){
     assert.ok(item.y>=0&&item.y<=q.h&&item.x>=0&&item.x<=q.w,[q.name,paper,item.value].join(' · '))
   }
 }
 console.log('PASS joint stations in print and compare, reversed faces, blocked gauges and work order / price identities')
 console.log('PASS preview-only cargo, boss reuse, bore stop, B-RAD slide, installed weight, boss sheets, DXF, CSV and square end wrap')
}
