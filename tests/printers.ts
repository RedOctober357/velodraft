import assert from 'node:assert/strict'
import {firstPrefs,Doc} from '../ui/types'
import {scaleTest} from '../ui/print/packet'
import {directionsFor,drift,fieldsFor,newPrinter,parseReading,printerState,readingIssue,Printers} from '../ui/printers'

export function checkPrinters(call:(cmd:string,args:Record<string,unknown>)=>any){
 const doc:Doc=call('new',{bike:'trail'})
 const ctx={doc,s:call('solve',{design:doc.design}),shop:firstPrefs.shop,print:firstPrefs.print}
 const p={...newPrinter(ctx.print),name:'Test laser'}
 const blank=fieldsFor()
 assert.deepEqual(parseReading(blank),{})
 for(const x of ['1e2','-5','0','1005','100.0051','X',' ']){
    assert.ok(parseReading({...blank,x,y:'100'}).problem)
 }
 assert.ok(parseReading({...blank,x:'100',y:'100',d1:'141'}).problem)
 const entry=parseReading({x:'99,4',y:'100.15',d1:'141.42',d2:'140.00'}).reading!
 assert.equal(entry.x,99.4)
 assert.ok(readingIssue(entry))
 const exact={day:'2025-07-03',x:100,y:100,d1:141.42,d2:141.42}
 assert.equal(parseReading(fieldsFor(exact),exact).reading!.day,exact.day)
 assert.ok(!readingIssue(exact))
 assert.ok(Math.abs(drift(entry.x,500)-3)<.000001)
 assert.ok(Math.abs(drift(entry.y,500)-.75)<.000001)
 const shelf:Printers={items:[{...p,portrait:exact,landscape:entry}],active:p.key}
 assert.equal(printerState(ctx.print,shelf,['portrait']).warn,false)
 assert.equal(printerState(ctx.print,shelf,['landscape']).warn,true)
 assert.equal(printerState({...ctx.print,overlap:9},shelf,['portrait']).warn,true)
 assert.ok(printerState(ctx.print,{items:[p],active:p.key},['landscape']).warn)
 let total=0
 for(const paper of ['A3','A4','Tabloid','Letter','Roll'] as const)for(const margin of [5,10,22]){
    const pages=[false,true].map(wide=>scaleTest({...ctx,print:{...ctx.print,paper,margin}},wide,p.name))
    assert.deepEqual(directionsFor(pages),['portrait','landscape'])
    for(const q of pages){
       assert.ok(q.items.some(i=>i.type==='text'&&i.value==='100 × 100 mm'))
       const words=q.items.filter(i=>i.type==='text')
       assert.ok(words.length>30)
       for(const t of words)assert.ok(t.type==='text'&&t.x>=margin-1&&t.y>=margin-1&&t.y<=q.h-margin+1&&t.x<=q.w-margin+1)
       total++
    }
 }
 console.log('PASS',total,'scale sheets, per-axis drift, prior measurements and orientation changes')
}
