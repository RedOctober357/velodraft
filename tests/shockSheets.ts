import assert from 'node:assert/strict'
import {unzipSync,strFromU8} from 'fflate'
import {Doc,firstPrefs} from '../ui/types'
import {Batch} from '../ui/print/book'
import {Sheet,papers} from '../ui/print/draft'
import {Report as Book} from '../ui/print/report'
import {shockPage,shockTable} from '../ui/linkage/shockPrint'
import {memberRows,motionSheets} from '../ui/linkage/print'
import {drawings} from '../ui/linkage/fit'
import {csvSet} from '../ui/output/tables'

type Call=(cmd:string,args:any)=>any
function edges(q:Sheet){
 assert.doesNotMatch(JSON.stringify(q),/NaN|Infinity|undefined/)
 for(const t of q.items){
   if(t.type==='text')assert.ok(t.x>=0&&t.x<=q.w&&t.y>=0&&t.y<=q.h,JSON.stringify(t))
   if(t.type==='group'){
     assert.ok(t.x>=0&&t.y>=0&&t.drawing.w*t.scale+t.x<=q.w&&t.drawing.h*t.scale+t.y<=q.h)
     edges(t.drawing)
   }
 }
}
export function checkShockSheets(call:Call){
 let n=0,lines=0,min=1
 for(const [i,ref] of drawings.entries()){
   const layout=i%2?'six':'horst'
   const hardware={plates:{},shockFit:{reference:ref.id,flipped:i%3===0,measures:{drive:31.8,other:34.5}},bodyAtF:!!(i%2)}
   const doc:Doc=call('new',{bike:'trail',layout,patch:{linkage:{hardware}}}),design=doc.design
   const s=call('solve',{design}),motion=call('suspension',{design,samples:21,gears:false})
   const ctx:Batch={doc,s,motion,shop:firstPrefs.shop,print:firstPrefs.print,runs:{},pats:[]}
   const r=ctx.motion!,a=doc.design.linkage!,all=r.hardware.bars
   const stock=memberRows(all)
   assert.equal(stock.reduce((total,m)=>total+(m[1]==='Pair'?2:1),0),all.length)
   const changed=structuredClone(all)
   changed[0].end.z+=.001
   assert.equal(memberRows(changed).length,stock.length+1)
   for(const paper of Object.keys(papers) as (keyof typeof papers)[])for(const margin of [5,10,22]){
     const test={...ctx,print:{...ctx.print,paper,margin}}
     const book=new Book(test,'Suspension study','Tests','Checklist','Checks')
     shockPage(book,a,r)
     assert.equal(book.pages.length,2,JSON.stringify([ref.id,paper,margin,book.pages.at(-1)?.items.slice(-1)]))
     const page=book.pages[1]
     assert.ok(book.remaining()>=0)
     for(const q of page.items)if(q.type==='group')min=Math.min(min,q.scale)
     edges(page)
     const l=page.items.flatMap(t=>t.type==='group'?t.drawing.items:[t]).filter(t=>t.type==='text').map(t=>t.value)
     assert.ok(l.includes('66.3 total')&&l.includes('31.8')&&l.includes('34.5'))
     assert.ok(l.some(t=>t.includes('Trial'))&&l.includes('Entered')&&l.includes('Drawing'))
     assert.ok(l.includes('Installed width    /    mm'))
     const sheets=motionSheets(test,r)
     for(const q of sheets)edges(q)
     if(paper==='Letter'&&margin===10&&layout==='horst')assert.equal(sheets.length,7)
     n++
   }
   const data=shockTable(ctx,r)
   assert.ok(data.rows.every(q=>q.length===data.columns.length&&q[2]===ref.id&&q.at(-1)===ref.sheet))
   assert.equal(data.rows.find(q=>q[8]==='Installed drive reach')![9],hardware.shockFit.flipped?34.5:31.8)
   const files=unzipSync(csvSet(ctx))
   assert.equal(data.rows.length+1,strFromU8(files['shock.csv']).trimEnd().split('\r\n').length)
   lines+=data.rows.length
 }
 assert.ok(min>=.7)
 console.log('PASS',n,'shock worksheets, air and coil prototypes, minimum scale',min,lines,'CSV rows')
}
