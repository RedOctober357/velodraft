import assert from 'node:assert/strict'
import {Doc,firstPrefs} from '../ui/types'
import {Batch} from '../ui/print/book'
import {stayJob,packDefault,millJob} from '../ui/print/packet'
import {revisionData,changesCSV,nextRevision,sheetChanges} from '../ui/revisions'
import {revisionSheets,orientations,turnDrawing} from '../ui/print/revision'
import {pdfFile} from '../ui/print/pdf'
import {PDFDocument,PDFName} from 'pdf-lib'
type Engine=(cmd:string,args:Record<string,unknown>)=>any
export async function checkRevisions(call:Engine){
 const doc:Doc=call('new',{bike:'trail'})
 function make(doc:Doc,shop=firstPrefs.shop):Batch{
    const design=doc.design
    const cuts=call('shop_miters',{design,slayer:shop.slayer,saws:shop.saws})
    return {doc,s:call('solve',{design}),shop,print:firstPrefs.print,...cuts,runs:call('schedules',{design,options:shop.schedule})}
 }
 const before=make(doc)
 const change=(patch:unknown)=>make(call('update',{doc,patch}))
 const stable=JSON.stringify(before)
 const repeated=revisionData(before,make(structuredClone(doc)))
 assert.deepEqual(repeated.rows,[])
 const same=await sheetChanges(repeated,stayJob)
 assert.ok(!same.reprint&&same.kept===same.total)
 assert.equal(revisionSheets(repeated).length,1)
 const named=change({revision:'B'})
 assert.equal(revisionData(before,named).rows.length,0)
 const different=change({name:'Other bike'})
 assert.equal((await sheetChanges(revisionData(before,different),stayJob)).kept,0)
 for(const [raw,next] of [['A','B'],['AA','AB'],['Z','AA'],['99','100'],['Trail 09','Trail 10'],['Steel',''],['Steel 2b','']])assert.equal(nextRevision(raw),next)
 const after=change({g:{seatLength:425},revision:'B'})
 const info=revisionData(before,after)
 const turns=orientations(info)
 assert.equal(turns.length,1)
 const t=turns[0]
 assert.equal(t.id,'tt');assert.equal(t.end,'B')
 const diagram=turnDrawing(t)
 const strings=diagram.items.flatMap(i=>i.type==='text'?[i.value]:[])
 assert.ok(strings.some(s=>s.includes('88.03° included')&&s.includes('1.97° off square')))
 assert.ok(strings.some(s=>s.includes('88.17° included')&&s.includes('1.83° off square')))
 assert.ok(strings.includes('FREE END DOWN')&&strings.includes('FREE END UP'))
 const off={...before.shop,angle:'off' as const}
 const offRows=revisionData({...before,shop:off},{...after,shop:off})
 const offAngle=offRows.rows.find(r=>r.id==='tt'&&r.group==='End B'&&r.label==='Angle · off square')
 assert.equal(offAngle?.before,'1.97°')
 assert.equal(offAngle?.after,'1.83°')
 const held=change({g:{csRoot:34}})
 const trial=revisionData(before,held)
 const stop=trial.rows.filter(r=>r.id==='cs'&&r.area==='Miters'&&r.group==='End B')
 assert.ok(stop.some(r=>r.label==='Joint'&&r.attention&&String(r.after).startsWith('Hold')))
 assert.ok(stop.some(r=>r.label==='Rim outside'&&Math.abs(Number(r.after)-38.3)<.1))
 assert.ok(stop.filter(r=>r.label.startsWith('Angle')||r.label==='Hole saw').every(r=>r.after===undefined))
 assert.ok(trial.rows.filter(r=>r.id==='cs'&&r.area==='Bends'&&r.group).every(r=>r.after===undefined))
 const adjust=structuredClone(doc)
 adjust.design.tubes.cs.bends[0].straight+=7
 adjust.design.tubes.cs.bends[1].roll+=7
 const updated=make(adjust)
 const delta=revisionData(before,updated)
 const byTube=delta.rows.filter(r=>r.area==='Bends'&&r.label==='Start mark')
 assert.ok(byTube.length>=2&&byTube.some(i=>i.id==='csL'))
 assert.equal(byTube.find(r=>r.id==='cs')?.change,7)
 assert.ok(delta.rows.some(r=>r.label==='Rotate stock'))
 const inverse=revisionData(updated,before)
 assert.ok(inverse.rows.some(r=>r.id==='cs'&&r.label==='Start mark'&&r.change===-7))
 const unsafe={...info,a:{...before,doc:{...doc,name:'=Formula()'}}}
 assert.ok(changesCSV(unsafe,info.rows).includes("'=Formula()"))
 let count=0,targets=0
 for(const source of [info,trial,delta]){
   const plan=await sheetChanges(source,source===info?millJob:source===trial?packDefault:stayJob)
   assert.equal(plan.kept+plan.reprint,plan.total)
   assert.ok(plan.reprint>0)
   for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const){
     const state={...source,b:{...source.b,print:{...source.b.print,paper,margin:22}}}
     const pages=revisionSheets(state,state.rows,'All changes',plan)
     for(const [i,p] of pages.entries()){
       for(const t of p.items){
          if(t.type==='text'){
             assert.ok(!/NaN|undefined|Infinity/.test(t.value))
             assert.ok(t.x>=0&&t.x<=p.w&&t.y>0&&t.y<=p.h)
          }else if(t.type==='group')assert.ok(t.y+t.drawing.h<=p.h-22)
       }
       assert.ok(p.links.length)
       for(const link of p.links){
          assert.ok(pages[link.index]&&link.index!==i)
          assert.ok(link.rect.h>4&&link.rect.y+link.rect.h<=p.h)
          targets++
       }
     }
     count+=pages.length
     if(paper==='Letter'){
       const pdf=await PDFDocument.load(await pdfFile(pages,state.b.doc,'Design changes'))
       assert.equal(pdf.getPageCount(),pages.length)
       assert.ok(!pdf.catalog.has(PDFName.of('VelodraftPacket')))
       assert.ok(pdf.catalog.has(PDFName.of('Outlines')))
     }
   }
 }
 assert.equal(JSON.stringify(before),stable)
 console.log('PASS Revision holds, feed marks, stripe checks, tilt reversals and distinct packet estimates',count,'pages',targets,'links')
}
