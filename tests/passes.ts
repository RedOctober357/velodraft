import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {Doc,firstPrefs,activeIds} from '../ui/types'
import {End,passes,clockPair,fromClock,clockMinutes,assess,emptyObservation} from '../ui/passPlan'
import {delta,clock} from '../ui/math'
import {Sheet} from '../ui/print/draft'
import {passSheet,passDrawing} from '../ui/print/passes'
import {millCard} from '../ui/print/mill'
import {tableData} from '../ui/output/tables'
import {pdfFile,readPacketRecord} from '../ui/print/pdf'
import {makePacket,packDefault,sectionDefaults,allRecords} from '../ui/print/packet'
import {copyLayout,packetLayout,packetProof,revisionPlan} from '../ui/print/changes'
import {Batch,Layout} from '../ui/print/book'

type Engine=(cmd:string,args:Record<string,unknown>)=>any
export async function checkPasses(call:Engine){
 const doc:Doc=call('new',{bike:'trail'})
 const build=(doc:Doc,saws:unknown=firstPrefs.shop.saws):Batch=>{
   const design=doc.design
   return {doc,s:call('solve',{design}),...call('shop_miters',{design,saws}),
     runs:call('schedules',{design,options:{}}),print:firstPrefs.print,shop:firstPrefs.shop}
 }
 const ctx=build(doc),data=JSON.stringify(ctx.pats)
 const plan=(id:string,from:End='A',b=ctx)=>passes(b.s.tubes[id],b.pats,b.s.tubes[id].bends.length>0,from)
 const down=plan('dt'),back=plan('dt','B')
 assert.deepEqual(down.rows.map(t=>[t.code,t.move,t.rollText,t.tilt,t.flip]),[
   ['A1','start','Align stripes','Level',false],['A2','same','90.00° CW','Up',false],['B','swap','No extra roll','Down',true]
 ])
 assert.deepEqual(back.rows.map(t=>[t.code,t.roll]),[['B',null],['A1',-90],['A2',90]])
 assert.equal(clockPair(down.rows[1]),'12:00 / 3:00')
 assert.equal(fromClock(down.rows[2]),'12:00 / 9:00')
 assert.equal(fromClock(back.rows[1]),'12:00 / 3:00')
 const top=plan('tt'),b=top.rows[1]
 assert.equal(b.s.angle.toFixed(2),'88.03');assert.equal(b.flip,true)
 assert.equal(assess(b,emptyObservation).state,'unset')
 const right={end:'B' as const,single:'12:00',double:'9:00',tilt:'Down' as const}
 assert.equal(assess(b,right).state,'match')
 assert.equal(assess(b,{...right,end:'A'}).state,'end')
 assert.equal(assess(b,{...right,double:''}).state,'incomplete')
 assert.equal(assess(b,{...right,single:'11:60'}).state,'invalid')
 assert.equal(assess(b,{...right,single:'6',double:'03'}).state,'upside')
 assert.equal(assess(b,{...right,single:'6'}).state,'stripes')
 assert.match(assess(b,{...right,single:'3',double:'12'}).note,/90.0° CCW/)
 assert.match(assess(b,{...right,single:'11:59',double:'8:59'}).note,/0.5° CW/)
 assert.equal(assess(b,{...right,tilt:'Up'}).state,'tilt')
 assert.equal(assess(b,{...right,tilt:undefined}).state,'incomplete')
 for(const a of ['0','-4','12:99','12:3','13','1.5','12::30','A'])assert.equal(clockMinutes(a),null)
 for(let i=0;i<720;i++){
   const angle=i/2
   assert.equal(clockMinutes(clock(angle)),i)
   // An arbitrary initial roll becomes the mirror clock, then the new
   // target. Test both marked lines, including the 12 o'clock seam.
   const pair=structuredClone(top.rows.map(t=>t.p))
   const a=pair[0].setups[0],b=pair[1].setups[0]
   a.stripe=angle;a.drive=(angle+90)%360
   b.stripe=angle*1.5%360;b.drive=(b.stripe+270)%360
   const next=passes(ctx.s.tubes.tt,pair,false).rows[1]
   assert.ok(next.roll!=null)
   assert.ok(Math.abs(delta(-a.stripe+next.roll-b.stripe))<1e-6)
   assert.ok(Math.abs(delta(-a.drive+next.roll-b.drive))<1e-6)
   const input={...right,single:clock(b.stripe),double:clock(b.drive)}
   assert.equal(assess(next,input).state,'match')
   assert.equal(assess(next,{...input,single:clock(b.stripe+180),double:clock(b.drive+180)}).state,'upside')
 }
 const marks=structuredClone(top.rows.map(t=>t.p))
 marks[1].setups[0].drive+=5
 const inconsistent=passes(ctx.s.tubes.tt,marks,false)
 assert.ok(inconsistent.alerts.length&&inconsistent.rows[1].roll==null)
 assert.equal(passes(ctx.s.tubes.tt,marks,true).rows[1].roll,null)
 assert.equal(passes(ctx.s.tubes.dt,ctx.pats,true).rows[1].roll,90)
 assert.equal(passes(ctx.s.tubes.dt,ctx.pats,true).rows[2].roll,null)
 assert.equal(passes(ctx.s.tubes.tt,[],false).rows.length,0)
 const held=structuredClone(ctx.pats)
 held.find(p=>p.id==='dt'&&p.end==='B')!.issue='Resolve B'
 assert.equal(passes(ctx.s.tubes.dt,held,false).rows.length,0)
 const text=(q:Sheet)=>q.items.flatMap(t=>t.type==='text'?[t.value]:[]).join(' ')
 const hold=text(passSheet(ctx,held,'dt','B'))
 assert.match(hold,/HOLD/);assert.doesNotMatch(hold,/incl\.|mm beyond|\d+°|Saw \d|roll into/)
 const manual=build(doc,{mode:'rack',rack:[21]})
 const hand=plan('tt','B',manual)
 assert.ok(hand.rows[0].manual&&hand.rows[1].roll==null)
 assert.equal(assess(hand.rows[0],right).state,'manual')
 assert.match(text(passSheet(manual,manual.pats,'tt')),/Use the finished contour/)
 const card=text(millCard(manual,manual.pats,'tt'))
 assert.match(card,/Profile cut only/)
 assert.match(card,/Min .*Max .*mm/)
 assert.doesNotMatch(card,/Selected axes|No extra roll|88.03°/)
 const table=tableData(manual,'mill')
 const col=(name:string)=>{
    const i=table.columns.indexOf(name)
    assert.ok(i>=0,name)
    return i
 }
 const topRow=(end:string)=>table.rows.find(r=>r[col('Tube')]==='Top tube'&&r[col('Cut end on left')]===end)!
 const row=topRow('B')
 assert.equal(row.length,table.columns.length)
 assert.equal(row[col('Review')],'Profile cut only')
 assert.ok(row.slice(col('Receiver OD mm'),col('Contact min mm')).every(v=>v===null))
 for(const name of ['Contact min mm','Contact max mm','Edge midpoint mm','Notes'])assert.ok(row[col(name)])
 assert.ok(topRow('A')[col('Included deg')])
 const ids=activeIds(doc.design,ctx.s).filter(id=>ctx.pats.some(p=>p.id===id))
 let count=0
 const templates:Sheet[]=[]
 for(const from of ['A','B'] as const)for(const id of ids){
   const ui=plan(id,from)
   const api=call('miter_setups',{design:doc.design,tube:id,saws:ctx.shop.saws,firstEnd:from}).passOrder
   assert.equal(api.firstEnd,ui.from)
   assert.deepEqual(api.holds,ui.holds)
   assert.equal(api.steps.length,ui.rows.length)
   for(const [j,t] of ui.rows.entries()){
      const step=api.steps[j]
      assert.deepEqual([step.code,step.move,step.tiltReverses,step.manual],[t.code,t.move,t.flip,t.manual])
      if(t.manual)continue
      assert.deepEqual([step.single,step.double,step.tilt],[clock(t.s.stripe),clock(t.s.drive),t.tilt.toLowerCase()])
      assert.equal(step.roll?.degrees??null,t.roll==null?null:Math.abs(t.roll))
      assert.ok(Math.abs(step.included+step.offSquare-90)<1e-6)
      assert.doesNotMatch(text(passDrawing(t)),/undefined|NaN|Infinity/)
      count++
   }
   for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const)for(const margin of [5,22]){
      const q=passSheet({...ctx,print:{...ctx.print,paper,margin}},ctx.pats,id,from)
      const lines=text(q)
      assert.doesNotMatch(lines,/NaN|undefined|Infinity/)
      assert.ok(ui.holds.length||lines.includes('Start at '+ui.from))
      for(const t of q.items)if(t.type==='text'){
        assert.ok(t.x>=margin&&t.x<=q.w-margin&&t.y>=margin&&t.y<=q.h-margin)
      }
      templates.push(q)
   }
 }
 const printed=await PDFDocument.load(await pdfFile(templates,doc,'Practice'))
 assert.equal(printed.getPageCount(),templates.length)
 assert.equal(JSON.stringify(ctx.pats),data)
 const pack={...Object.fromEntries(Object.keys(sectionDefaults).map(k=>[k,false])),tracker:true,passes:true,byTube:true,scope:'dt'}
 assert.ok(!packDefault.passes&&allRecords.passes)
 const layout=packetLayout(pack,ctx.print)
 const options={kind:'Pack',pack} as Layout
 const book=makePacket(ctx,options)
 const at=book.findIndex(q=>q.operation==='passes'&&q.tube==='dt')
 assert.ok(at>0)
 assert.equal(book.filter(q=>q.operation==='passes').length,1)
 assert.ok(!book.some(q=>q.operation==='mill'))
 assert.equal(book.find(q=>q.name==='Bench checklist')!.links.filter(l=>l.index===at&&l.title.includes('End ')).length,2)
 const first=await packetProof(book,doc,'Down tube',layout)
 const pdf=await pdfFile(first.pages,doc,'Pass order packet',first.record)
 const ref=await readPacketRecord(pdf)
 assert.equal(copyLayout(ref.layout!).pack.passes,true)
 assert.equal((await revisionPlan(ctx,ref,first)).updated,false)
 const newer=build(call('update',{doc,patch:{g:{reach:495}}}))
 const replacement=await packetProof(makePacket(newer,options),newer.doc,'Down tube',layout)
 assert.equal((await revisionPlan(newer,ref,replacement)).actions[at],'Replace')
 console.log('PASS',count,'mill steps in both orders / 720 clock readings /',templates.length,'orientation pages / linked packet replacements')
}
