import assert from 'node:assert/strict'
import {Doc,firstPrefs,Print} from '../ui/types'
import {Sheet} from '../ui/print/draft'
import {Batch,Layout} from '../ui/print/book'
import {makePacket,setupOnly,stayJob,millJob,packDefault,allRecords} from '../ui/print/packet'
import {scopeContext} from '../ui/print/bench'
import {listed} from '../ui/fittings'
import {checkHoodPages} from './hood-pages'

type Engine=(cmd:string,args:Record<string,unknown>)=>any
export function checkPackets(call:Engine){
 const load=(doc:Doc)=>{
    const design=doc.design,s=call('solve',{design})
    const cuts=call('shop_miters',{design})
    const runs=call('schedules',{design,options:{}})
    return {doc,s,...cuts,runs,print:firstPrefs.print,shop:firstPrefs.shop,prefs:firstPrefs} as Batch
 }
 checkHoodPages(call,load)
 const source=call('new',{bike:'trail'})
 const data=load(source)
 let tested=0,links=0
 const read=(book:Sheet[])=>{
   assert.equal(book[0].name,'Workshop packet')
   book.forEach((page,i)=>{
      for(const l of page.links){
        const {x,y,w,h}=l.rect
        assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=page.w+.001&&y+h<=page.h+.001)
        assert.ok(l.index>=0&&l.index<book.length&&l.index!==i)
        const dest=book[l.index]
        if(l.title==='CS · L · Bend')assert.ok(dest.tube==='csL'&&dest.operation==='bend')
        if(l.title==='SS · R · End B')assert.ok(dest.tube==='ss'&&dest.operation==='mill')
        links++
      }
      if(i)assert.ok(page.links.some(l=>l.index===0))
   })
   tested++
 }
 const papers:Print['paper'][]=['Letter','A4','A3','Tabloid','Roll']
 for(const paper of papers)for(const margin of [5,22]){
    const ctx={...data,print:{...data.print,paper,margin}}
    for(const pack of [setupOnly,stayJob,millJob,packDefault,{...allRecords,byTube:true}]){
       const opt={kind:'Pack',pack} as Layout
       const book=makePacket(ctx,opt)
       read(book)
       if(pack===stayJob){
          assert.ok(book.some(p=>p.tube==='csL'&&p.operation==='bend'))
          assert.ok(book.every(p=>!p.tube||['cs','ss','csL','ssL'].includes(p.tube)))
       }
       if(pack.frame){
          const skip=new Set(book.flatMap((p,i)=>p.tile&&i%3===1?[i]:[]))
          const subset=makePacket(ctx,opt,skip)
          read(subset)
          assert.deepEqual(subset.map(q=>q.name),book.filter((_,i)=>!skip.has(i)).map(q=>q.name))
       }
    }
 }
 const tricky=structuredClone(source)
 tricky.design.tubes.ss.bends[0].radius=5500
 tricky.sourceWarnings=['An imported setup has an unusually long comment. '.repeat(20)]
 const issues=makePacket(load(tricky),{kind:'Pack',pack:stayJob} as Layout)
 read(issues)
 assert.ok(issues[0].review?.holds&&issues[0].review?.omitted)
 assert.ok(issues[0].review?.page===1)
 assert.equal(issues.some(p=>p.tube==='ss'&&p.operation==='bend'),false)
 assert.ok(issues.some(p=>p.tube==='cs'&&p.operation==='bend'))
 const d=call('update',{doc:source,patch:{routes:[{tube:'dt',offset:100},{tube:'cs',offset:130},{tube:'tt',offset:80}]}})
 const example=load(d),scoped=scopeContext(example,['cs'])
 assert.deepEqual(listed(scoped).map(r=>r.i),[1])
 assert.equal(listed(example).length,3)
 assert.throws(()=>makePacket(data,{kind:'Pack',pack:{...millJob,scope:'brace'}} as Layout),/unavailable/)
 console.log('PASS',tested,'workshop packets /',links,'links, tube references, holds and retained tiles')
}
