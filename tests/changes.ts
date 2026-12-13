import assert from 'node:assert/strict'
import {Doc,firstPrefs} from '../ui/types'
import {Batch,Layout} from '../ui/print/book'
import {makePacket,setupOnly,stayJob,millJob,packDefault,allRecords,guideJob,PackOptions} from '../ui/print/packet'
import {scopeName} from '../ui/print/bench'
import {copyLayout,packetLayout,packetProof,revisionPlan,verifyRecord,validRecord,sheetCode} from '../ui/print/changes'
import {readPacketRecord,pdfFile} from '../ui/print/pdf'
type Engine=(cmd:string,args:Record<string,unknown>)=>any
export async function checkReprints(call:Engine){
 const doc:Doc=call('new',{bike:'trail',name:'Packet test'})
 const design=doc.design
 const cuts=call('shop_miters',{design})
 const data:Batch={doc,s:call('solve',{design}),...cuts,print:firstPrefs.print,shop:firstPrefs.shop,runs:call('schedules',{design,options:firstPrefs.shop.schedule})}
 const other=(c:Batch,op:Partial<Batch['shop']['schedule']>)=>{
   const schedule={...c.shop.schedule,...op}
   return {...c,runs:call('schedules',{design:c.doc.design,options:schedule}),shop:{...c.shop,schedule}}
 }
 const fromB=other(data,{reverse:true,lead:15,extra:25})
 const book=(c:Batch,pack:PackOptions)=>makePacket(c,{kind:'Pack',pack} as Layout)
 const proof=(c:Batch,pack:PackOptions)=>packetProof(book(c,pack),c.doc,scopeName(pack.scope),packetLayout(pack,c.print))
 let checked=0,links=0
 for(const pack of [setupOnly,stayJob,millJob,packDefault,{...allRecords,byTube:true},guideJob]){
    const a=await proof(data,pack),b=await proof(fromB,pack)
    const saved=await readPacketRecord(await pdfFile(a.pages,data.doc,'Frame',a.record))
    assert.deepEqual(saved,a.record)
    assert.deepEqual(copyLayout(saved.layout!).pack,pack)
    assert.equal(validRecord({...saved,layout:{...saved.layout,scope:'constructor'}}),false)
    assert.equal(validRecord({...saved,layout:{...saved.layout,margin:0}}),false)
    assert.equal(validRecord({...saved,layout:{...saved.layout,lead:12}}),false)
    await assert.rejects(verifyRecord({...saved,sheets:saved.sheets.map((s,i)=>i?'0'.repeat(64):s)}))
    await assert.rejects(verifyRecord(saved,saved.pages+1))
    const same=await revisionPlan(data,saved,await proof(data,pack))
    assert.equal(same.updated,false);assert.equal(same.reprint,0)
    const result=await revisionPlan(fromB,saved,b)
    const {proof:update,kept,reprint,indexes,actions}=result
    assert.equal(kept+reprint,b.pages.length)
    assert.equal(update.pages.length,reprint+indexes)
    assert.equal(update.record.pages,update.pages.length)
    assert.equal(update.record.mode,'update')
    const after=await readPacketRecord(await pdfFile(update.pages,doc,'Changes',update.record))
    assert.equal((await revisionPlan(fromB,after,b)).updated,false)
    assert.equal(after.id,b.record.id)
    for(const [i,p] of update.pages.entries()){
      for(const l of p.links){
         assert.ok(l.index>=0&&l.index<update.pages.length&&l.index!==i)
         if(l.title==='Replacement list')assert.ok(l.index<indexes)
         if(i<indexes){
           const k=Number(l.title.match(/^Insert p\. (\d+)/)![1])-1
           const page=update.pages[l.index]
           assert.equal(page.binderPage,k+1)
           assert.equal(page.name,b.pages[k].name)
           assert.deepEqual(page.items,b.pages[k].items)
           assert.ok(page.items.some(a=>a.type==='text'&&a.value===sheetCode(k?b.record.sheets[k]:b.record.id)))
         }
         links++
      }
    }
    const drawings=actions.filter((action,i)=>action!=='Keep'&&b.pages[i].operation==='art')
    if(pack===stayJob){
       assert.equal(drawings.length,8)
       assert.equal(actions.filter((a,i)=>a!=='Keep'&&b.pages[i].operation==='mill').length,0)
       assert.ok(kept>=10)
       const fixed=await proof({...data,doc:{...doc,revision:'C'}},pack)
       const labelOnly=await revisionPlan(data,saved,fixed)
       assert.ok(labelOnly.updated&&labelOnly.reprint<5)
       const oneTile=book(data,pack),art=oneTile.findIndex(p=>p.operation==='art')
       oneTile[art].text(8,28,'Test changed print')
       const result=await revisionPlan(data,saved,await packetProof(oneTile,doc,scopeName(pack.scope),saved.layout))
       assert.equal(result.actions[art+1],'Set')
       assert.equal(result.actions[art],'Replace')
    }
    if(pack===guideJob){
       const sameNumbers=book(data,pack)
       const i=sameNumbers.findIndex(q=>q.guides?.length)
       const g=sameNumbers[i].guides![0]
       const points=g.p.points.map(([x,y])=>[x,y+.00001] as [number,number])
       g.p={...g.p,points}
       const result=await revisionPlan(data,saved,await packetProof(sameNumbers,doc,scopeName(pack.scope),saved.layout))
       assert.equal(result.actions[i],'Replace','different tracer with identical rounded card')
    }
    checked++
 }
 const large=await proof(data,allRecords),small=await proof(data,setupOnly)
 const fewer=await revisionPlan(data,large.record,small)
 assert.equal(fewer.removed,large.pages.length-small.pages.length)
 const more=await revisionPlan(data,small.record,large)
 assert.equal(more.actions.filter(a=>a==='New').length,fewer.removed)
 const different=await proof({...data,doc:{...doc,name:'Another design'}},setupOnly)
 assert.equal((await revisionPlan(data,small.record,different)).kept,0)
 const otherPaper=await proof({...data,print:{...data.print,paper:'A4'}},setupOnly)
 assert.equal((await revisionPlan(data,small.record,otherPaper)).kept,0)
 await assert.rejects(readPacketRecord(await pdfFile(small.pages,doc,'No index')))
 console.log('PASS',checked,'full PDFs and updates /',links,'remapped links / feed order, template sets, tracer geometry, layout validation and mixed revisions')
}