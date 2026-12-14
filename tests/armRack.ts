import assert from 'node:assert/strict'
import {firstPrefs,Doc,shopName} from '../ui/types'
import {rackPlan,stockCSV,feedEdge,edgeNames,match,newLot,rackLength} from '../ui/rack'
import {armLengths} from '../ui/lengths'
import {rackSheets} from '../ui/print/rack'
import {cutList} from '../ui/print/stock'
import {tableData} from '../ui/output/tables'
import {makePacket,setupOnly} from '../ui/print/packet'
import {makeLines,initialEstimate,refresh} from '../ui/cost'
import type {Batch} from '../ui/print/book'
import practice from '../packaging/arm-practice.json'

export function checkArmRack(call:(s:string,args:Record<string,unknown>)=>any){
 const base:Doc=call('new',{bike:'trail',...practice})
 const ab={spec:'Practice 19'},bc={spec:'Practice 16'}
 const update=(doc:Doc,hardware:object)=>call('update',{doc,patch:{linkage:{hardware}}})
 const doc=update(base,{members:{AB:{drive:ab,left:ab},BC:{drive:bc}}})
 assert.equal(doc.version,8)
 const context=(doc:Doc):Batch=>{
    const {design}=doc,shop=firstPrefs.shop
    return {doc,s:call('solve',{design}),shop,print:firstPrefs.print,runs:call('schedules',{design,options:shop.schedule}),...call('shop_miters',{design})}
 }
 const ctx=context(doc),plain=rackPlan(ctx)
 const arms=plain.needs.filter(x=>x.arm)
 assert.equal(arms.length,4)
 const ids=['AB-D','AB-N','BC-D','BC-N']
 assert.deepEqual(arms.map(r=>r.id),ids)
 const lines=makeLines(ctx)
 assert.ok(!lines.some(l=>l.key==='linkStock'))
 assert.equal(lines.filter(l=>l.group==='Stock'&&ids.includes(l.key.slice(5))).length,4)
 assert.ok(!lines.some(l=>!Number.isFinite(l.qty)))
 const [drive,left,bcDrive,bcLeft]=arms
 const rough=[429.05,428.98,419.78,419.78]
 const lots=[drive,bcDrive].map((x,i)=>({...newLot(x.t),key:'lot'+i,length:1000,loss:10}))
 const rack={kerf:2.125,items:lots}
 assert.ok(!match({...drive.t,spec:'Unknown'},lots[0]))
 assert.ok(!match({...drive.t,customDensity:7.80},lots[0]))
 assert.ok(match({...drive.t,customDensity:7.85},lots[0]))
 const full={...ctx,rack},plan=rackPlan(full)
 assert.deepEqual(plan.bars.map(b=>b.parts.map(p=>p.item.id)),[ids.slice(0,2),ids.slice(2)])
 assert.deepEqual(plan.bars.map(b=>b.left),[127.71,146.18])
 assert.equal(plan.bars[0].waste,4.26)
 assert.equal(plan.bars[0].parts[1].at,431.18)
 assert.equal(plan.bars[1].parts[1].at,421.91)
 assert.ok(plan.needs.every(r=>!r.arm||!r.assigned&&!!r.group))
 const table=tableData(full,'stock'),overview=stockCSV(plan)
 assert.equal(table.rows.length,9)
 assert.ok(table.rows.every(row=>row.length===table.columns.length))
 for(const [i,r] of arms.entries()){
    const m=r.arm!,d=armLengths(m),name=shopName(r.id)
    const row=table.rows.find(r=>r[2]===name)!
    const get=(key:string)=>row[table.columns.indexOf(key)]
    assert.equal(m.roughCut,rough[i])
    assert.equal(m.roughCut,rackLength(r.length))
    assert.ok(m.roughCut!>=m.blank!-1e-8&&m.roughCut!<m.blank!+.010001)
    assert.equal(d.rough,get('Rough cut mm'))
    assert.equal(d.span,get('Miter to miter or root to end mm'))
    assert.equal(d.tips,get('Tip length mm'))
    assert.equal(d.a,get('A cut depth mm'))
    assert.equal(d.b,get('B cut depth mm'))
    assert.equal(m.spec,get('Stock ID'))
    assert.equal(edgeNames(r),m.code);assert.equal(feedEdge(r),m.code[0])
    assert.equal(m.code[0],get('Feed end'))
    assert.ok(overview.includes(name))
 }
 assert.ok(!overview.includes('undefined'))
 const est=refresh(initialEstimate(doc,'trial.velo'),full)
 const stock=est.rows.filter(l=>l.key.startsWith('bar.'))
 assert.ok(!est.rows.some(l=>/^tube\.(AB|BC)-|^linkStock$/.test(l.key)))
 assert.deepEqual(stock.map(r=>[r.length,r.allocated]),[[1000,873],[1000,854]])
 call('check_workshop',{format:'velodraft.workshop',version:1,shop:ctx.shop,print:ctx.print,rack,book:{version:1,scale:[],bends:[],calibrations:[],drafts:[est]}})
 const trial=(hardware:object)=>({...context(update(doc,hardware)),rack})
 const other=trial({members:{AB:{left:{spec:'Other'}}}})
 assert.deepEqual(rackPlan(other).bars[0].parts.map(p=>p.item.id),['AB-D'])
 assert.equal(rackPlan(other).needs.find(r=>r.id==='AB-N')!.message,'Need stock')
 assert.equal(rackPlan(full,['tt']).needs.length,1)
 assert.ok(!JSON.stringify(cutList(full,['tt'])).includes('AB-D'))
 assert.deepEqual(rackPlan(full,['BC-N']).needs.map(r=>r.id),['BC-N'])
 assert.equal(rackPlan({...ctx,rack:{...rack,kerf:0}}).bars.length,0)
 const noBC=trial({members:{BC:null},bridge:true})
 assert.match(makeLines(noBC).find(l=>l.key==='linkStock')!.ref,/BC pair.*Bridge/)
 assert.ok(!makeLines(noBC).some(l=>l.label.includes('BC ·')))
 const held=trial({members:{AB:{drive:{finish:{target:null}}}}})
 assert.ok(rackPlan(held).needs.find(r=>r.id==='AB-D')!.blocked)
 assert.deepEqual(rackPlan(held).bars[0].parts.map(p=>p.item.id),['AB-N'])
 const blocked=armLengths(held.s.motion!.armTubes![0])
 assert.ok(!blocked.valid&&blocked.rough==null&&blocked.tips==null&&blocked.span==null)
 assert.ok(makeLines(held).find(l=>l.key==='tube.AB-D')!.hold)
 const packet=makePacket(held,{kind:'Pack',pack:{...setupOnly,rack:true}})
 assert.match(JSON.stringify(packet),/Measure targets at B/)
 const unformed=trial({members:{AB:{drive:{bends:[{at:50,rise:100,radius:2500}]}}}})
 assert.equal(makeLines(unformed).find(l=>l.key==='tube.AB-D')!.qty,0)
 const unmarked=trial({members:{BC:{drive:{material:'Custom',spec:''}}}})
 assert.ok(rackPlan(unmarked).needs.filter(r=>r.arm?.code==='BC').every(r=>r.blocked))
 for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const){
    const local={...full,print:{...full.print,paper,margin:22}}
    const pages=rackSheets(local)
    const all=JSON.stringify(pages.slice(1))
    assert.match(all,/B 0.00.*C 419.78.*B 421.91.*C 841.69/)
    const cut=cutList(local)
    assert.match(JSON.stringify(cut),/AB-D.*429.05.*BC-N.*419.78/)
    for(const sheet of [...pages,cut])for(const t of sheet.items)if(t.type==='text'){
        assert.ok(t.x>=21&&t.x<=sheet.w-21&&t.y>=21&&t.y<=sheet.h-21)
    }
 }
 console.log('PASS 4 moving blanks, 2 bars, supplier matching, signed end names, 5 paper sizes, stock CSV, exact cost and held cuts')
}
