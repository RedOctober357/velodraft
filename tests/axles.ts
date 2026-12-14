import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import fixture from '../packaging/hardware-practice.json'
import {firstPrefs,Doc,Print} from '../ui/types'
import {Batch} from '../ui/print/book'
import {packetProof,packetLayout,revisionPlan} from '../ui/print/changes'
import {makePacket,rockerJob} from '../ui/print/packet'
import {rockerSheets} from '../ui/linkage/platePrint'
import {rockerDxf,axleTable} from '../ui/linkage/plateExchange'
import {csvSet} from '../ui/output/tables'
import {stackParts} from '../ui/linkage/plates'
import {visibleJoint} from '../ui/linkage/shapes'
import {partKey} from '../ui/cost'

export async function checkAxles(call:(cmd:string,args:any)=>any){
  const doc:Doc=call('new',{bike:'trail',...fixture})
  const setup=(update?:any):Batch=>{
    const trial=update?call('update',{doc,patch:{linkage:{hardware:{plates:{axles:update}}}}}):doc
    const design=trial.design,s=call('solve',{design})
    const motion=call('suspension',{design,samples:7,gears:false})
    const shop=firstPrefs.shop
    return {doc:trial,s,shop,print:firstPrefs.print,motion,pats:call('patterns',{design}),runs:call('schedules',{design,options:shop.schedule})}
  }
  const original=setup()
  const changed=setup({D:{drive:{shims:[.05,.25]},grams:39.5}})
  const held=setup({D:{drive:{spacer:3.4}}})
  assert.equal(doc.version,6)
  assert.notEqual(partKey(original.doc,'pivotHardware').identity,partKey(changed.doc,'pivotHardware').identity)
  for(const k of ['rockers','shock','linkStock'])assert.equal(partKey(original.doc,k).identity,partKey(changed.doc,k).identity)
  assert.equal(rockerDxf(original.motion!).file(),rockerDxf(changed.motion!).file())
  assert.throws(()=>rockerDxf(held.motion!),/short/)
  let count=0
  for(const ctx of [original,changed,held]){
    const r=ctx.motion!,plan=r.hardware.rockers[0]
    const file=axleTable(ctx,r)
    assert.equal(file.rows.length,6)
    const row=(i:number,title:string)=>file.rows[i][file.columns.indexOf(title)]
    assert.ok(file.rows.every(line=>line.length===file.columns.length))
    assert.equal(row(0,'Grip mm'),94)
    assert.equal(row(0,'Overlap mm'),7)
    assert.ok(row(1,'Grip mm')==null)
    assert.equal(row(1,'Path'),'Shared through bolt')
    assert.equal(row(2,'Grip mm'),34.5)
    assert.equal(row(3,'Head Z mm'),-36)
    assert.equal(row(4,'Spacer or stand-off'),'Stand-off')
    assert.equal(row(5,'Side'),'Non-drive')
    assert.equal(row(1,'Set weight g (once)'),null)
    if(ctx===held){
        assert.equal(row(0,'Pair status'),'HOLD')
        assert.equal(row(0,'Measured grip mm'),93.2)
        assert.match(String(row(0,'Fit holds')),/blind floor/)
    }
    const packed=unzipSync(csvSet(ctx))
    assert.ok(packed['axles.csv'])
    for(const hole of plan.holes){
       const {blocks}=stackParts(plan,hole)
       const n=hole.id==='C'?2:1
       for(const part of ['head','receiver','axle'])assert.equal(blocks.filter(b=>b.kind===part).length,n)
       assert.equal(blocks.filter(b=>b.kind==='cap').length,2)
       const plugs=blocks.filter(b=>b.kind==='floor')
       assert.equal(plugs.length,n)
       assert.ok(plugs.every(b=>b.z1-b.z0===.5))
       const visible=visibleJoint(ctx.doc.design.linkage!.hardware,hole.id,[plan])
       assert.equal(visible.hardware?.open,false)
       assert.equal(visible.hardware?.head,hole.id!=='C')
       assert.equal(visible.hardware?.radius,hole.id==='F'?7:hole.id==='D'?11:10.5)
       assert.ok(blocks.every(b=>b.z0<b.z1&&b.r0>=0&&b.r0<b.r1))
       if(hole.id==='D'&&ctx!==held){
          const length=blocks.filter(b=>b.kind==='shim').reduce((sum,b)=>sum+b.z1-b.z0,0)
          assert.ok(Math.abs(length-.55)<1e-6)
       }
    }
    for(const paper of ['Letter','A4','Tabloid','A3','Roll'] as const)for(const margin of [5,10,22]){
       const print:Print={...ctx.print,paper,margin}
       const pages=rockerSheets({...ctx,print},r)
       assert.equal(pages.some(q=>q.tile),ctx!==held)
       const axial=pages.filter(q=>q.name.includes(' · axle '))
       assert.equal(axial.length,3)
       for(const page of axial){
          assert.doesNotMatch(JSON.stringify(page),/NaN|Infinity|undefined/)
          for(const v of page.items){
             if(v.type==='text')assert.ok(v.x>=margin&&v.x<=page.w-margin+.001&&v.y>=margin&&v.y<=page.h-margin,JSON.stringify(v))
          }
       }
       count+=axial.length
    }
  }
  const proof=(ctx:Batch)=>packetProof(makePacket(ctx,{kind:'Pack',pack:rockerJob} as any),ctx.doc,'All tubes',packetLayout(rockerJob,ctx.print))
  const prev=await proof(original),after=await proof(changed)
  const diff=await revisionPlan(changed,prev.record,after)
  let faces=0
  for(const [i,page] of after.pages.entries()){
     if(page.section?.startsWith('Rocker templates')){assert.equal(diff.actions[i],'Keep');faces++}
     if(page.name.includes(' · axle D'))assert.equal(diff.actions[i],'Replace')
     if(/ · axle [CF]/.test(page.name))assert.equal(diff.actions[i],'Keep')
  }
  assert.equal(faces,2)
  assert.equal(after.pages.filter(s=>s.name.includes(' · axle ')).length,3)
  console.log('PASS',count,'axle study sheets, shim changes, mirrored grips, individual reprints, weights, holds, packet and exported CSV')
}
