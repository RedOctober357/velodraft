import assert from 'node:assert/strict'
import {firstPrefs,Doc,Print} from '../ui/types'
import {Batch,Layout} from '../ui/print/book'
import {allRecords,millJob,stayJob,rockerJob,forkJob,makePacket} from '../ui/print/packet'
import {packetSummary} from '../ui/print/packetChecks'
import {directionsFor,newPrinter} from '../ui/printers'
type Call=(cmd:string,args:unknown)=>any
export function checkPacketPrivacy(call:Call){
 const secret='Confidential Customer 9724'
 const build=(patch:object={}):Batch=>{
   const doc:Doc=call('new',{bike:'trail',name:secret,patch})
   doc.sourceWarnings=[secret,...Array.from({length:36},(_,i)=>'Imported comment '+i+(' '+secret).repeat(7))]
   const {design}=doc,shop=firstPrefs.shop
   const s=call('solve',{design}),motion=design.linkage?call('suspension',{design,samples:25,gears:false}):undefined
   const {pats,slayer}=call('shop_miters',{design,saws:shop.saws,slayer:shop.slayer})
   const runs=call('schedules',{design,options:shop.schedule})
   return {doc,s,motion,pats,runs,slayer,shop,print:{...firstPrefs.print,stamp:secret}}
 }
 const base=build(),rigid=build({forkBuild:{kind:'unicrown'}})
 const pair=build({linkage:{layout:'horst',hardware:{plates:{}}}})
 const conflict=build({linkage:{layout:'horst',hardware:{plates:{},rocker:4,widthF:41}}})
 const six=build({linkage:{layout:'six',hardware:{plates:{}}}})
 const minimal=makePacket(six,{kind:'Pack',pack:{...rockerJob,gaps:false,rockers:false,rockerFull:false}} as Layout)
 assert.ok(minimal[0].checks!.some(c=>c.topic==='overlap'&&c.status==='HOLD'))
 let total=0,sets=0,skipped=0,mixed=0
 for(const [ctx,pack] of [[base,stayJob],[base,millJob],[base,allRecords],[rigid,forkJob],[pair,rockerJob],[conflict,rockerJob],[six,rockerJob]] as const){
   const layout={kind:'Pack',pack} as Layout
   for(const paper of ['A4','Letter','Tabloid','Roll','A3'] as const){
     const print:Print={...ctx.print,paper}
     const b={...ctx,print}
     const pages=makePacket(b,layout)
     const dirs=directionsFor(pages.filter(p=>p.section!=='Printer check'))
     const testPages=pages.filter(p=>p.section==='Printer check')
     assert.deepEqual(directionsFor(testPages),dirs)
     assert.equal(testPages.length,dirs.length)
     if(dirs.length===2)mixed++
     const args={pages,scope:pack.scope,print,skip:new Set<number>()}
     const m=packetSummary(args)
     total+=pages.length;sets++
     assert.equal(m.checks.length,pages[0].review!.count)
     assert.equal(m.checks.filter(c=>c.status==='HOLD').length,pages[0].review!.holds)
     assert.equal(m.checks.filter(c=>c.status==='Omitted').length,pages[0].review!.omitted)
     assert.ok(m.checks.some(c=>c.page>2&&c.status==='Import'))
     for(const c of m.checks)assert.equal(pages[c.page-1].section,'Review before use')
     assert.doesNotMatch(JSON.stringify(m),/Customer|9724|comment|Confidential|price|name|notes|rawText|stamp|title|\.velo/i)
     assert.equal(m.blocks[0].section,'contents')
     assert.equal(m.blocks.at(-1)!.last,pages.length)
     assert.ok(!m.blocks.some(block=>block.section==='other'),JSON.stringify(pages.filter(page=>m.blocks.some(a=>a.first===pages.indexOf(page)+1&&a.section==='other')).map(p=>[p.section,p.operation])))
     assert.deepEqual(m.blocks.map(b=>b.first),[1,...m.blocks.slice(0,-1).map(b=>b.last+1)])
     if(ctx===conflict){
       assert.ok(m.checks.some(c=>c.topic==='shock'&&c.status==='HOLD'))
       assert.ok(m.checks.some(c=>c.topic==='plateTemplates'&&c.status==='Omitted'&&c.part==='DCF'))
       assert.ok(!m.blocks.some(c=>c.section==='plateTemplates'))
     }
     if(ctx===six)assert.ok(m.checks.some(c=>c.topic==='overlap'&&c.status==='HOLD'))
     if(ctx===pair)assert.ok(m.blocks.some(c=>c.section==='plateTemplates'&&c.scale==='actual'))
     const candidates=pages.flatMap((p,i)=>p.tile?[i]:[])
     if(candidates.length){
         const drop=new Set(candidates.filter((_,i)=>i%3===0))
         const selection=packetSummary({...args,skip:drop})
         assert.equal(selection.mode,'partial')
         const actual=makePacket(b,layout,drop)
         const included=selection.blocks.filter(b=>b.included).flatMap(b=>pages.slice(b.first-1,b.last))
         assert.deepEqual(included.map(p=>[p.name,p.section]),actual.map(p=>[p.name,p.section]))
         assert.deepEqual(actual[0].checks,selection.checks)
         const one=packetSummary({...args,one:candidates[0]})
         assert.equal(one.mode,'one')
         assert.equal(one.blocks.filter(b=>b.included).length,1)
         assert.equal(one.blocks.find(b=>b.included)!.last,candidates[0]+1)
         skipped+=drop.size
     }
     const record={day:'2026-11-28',x:100,y:100}
     const printer={...newPrinter(print),name:secret,note:secret,portrait:record,landscape:{...record,y:99.5}}
     const printers={active:printer.key,items:[printer]}
     const checked=packetSummary({...args,printers})
     assert.equal(checked.portrait,dirs.includes('portrait')?'recorded':'unused')
     assert.equal(checked.landscape,dirs.includes('landscape')?'different':'unused')
     assert.doesNotMatch(JSON.stringify(checked),/Customer|9724|2026-|99\.5/)
   }
 }
 assert.ok(mixed&&skipped)
 console.log('PASS',sets,'packet reviews,',total,'sheets,',mixed,'dual orientation checks,',skipped,'excluded tiles and private field tests')
}
