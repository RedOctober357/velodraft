// Use the same desktop solver and sheet descriptions as the live editor.
// A dashed hardware preview must not become a wrap, STL or cutter setup.
import assert from 'node:assert/strict'
import type {Doc,Pattern,MeshFile} from '../ui/types'
import {Batch,Layout,Job,produce} from '../ui/print/book'
import type {Sheet} from '../ui/print/draft'
import {wrapDrawing,wrapPanel} from '../ui/print/wraps'
import {fixtureProfile} from '../ui/print/slayer'
import {defaults,slayerReadout} from '../ui/slayer'
import {includedGuides} from '../ui/print/guides'
import {makePacket,guideJob} from '../ui/print/packet'
import {patternDxf} from '../ui/output/dxf'

type Engine=(cmd:string,args:Record<string,unknown>)=>any
const pages=(ctx:Batch,kind:Job,id:string,end?:'A'|'B')=>
  produce(ctx,{kind,id,end:end||'A',both:!end,mode:'both',record:true,notch:false,onlyRecord:false})
const labels=(page:Sheet):string=>page.items.map(i=>i.type==='text'?i.value:i.type==='group'?labels(i.drawing):'').join(' ')

// Decode the actual binary solids. Recover the tracing lip on both halves,
// allowing only STL float32 rounding. B reverses the view along the axis.
function verifyLip(p:Pattern,files:MeshFile[],grip:number,clearance:number){
 const buckets=new Map<number,number[][]>()
 for(const [index,file] of files.entries()){
   assert.equal(file.name,p.id+'-'+p.end+'-tracing-guide-'+(index?'reverse':'datum'))
   const b=Buffer.from(file.base64,'base64'),count=b.readUInt32LE(80)
   assert.equal(b.length,84+50*count)
   for(let n=0;n<count;n++)for(let v=0;v<3;v++){
     const pos=84+n*50+12+v*12,z=b.readFloatLE(pos+8)
     if(z<grip-.00001)continue
     const key=Math.floor(z*10),group=buckets.get(key)??[]
     group.push([b.readFloatLE(pos),b.readFloatLE(pos+4),z])
     buckets.set(key,group)
   }
 }
 p.points.forEach(([,d],i)=>{
   const a=i*2*Math.PI/(p.points.length-1)
   const w=p.breadth/2+p.stock.widthRate*d,h=p.height/2+p.stock.heightRate*d
   const x=(p.end==='A'?1:-1)*Math.sin(a),y=Math.cos(a)
   const k=clearance/Math.hypot(x/w,y/h)
   const X=x*(w+k/w),Y=y*(h+k/h),Z=grip+p.hi-d
   const at=Math.floor(Z*10)
   const exists=[at,at-1,at+1].some(b=>buckets.get(b)?.some(([u,v,z])=>Math.hypot(u-X,v-Y,z-Z)<.00001))
   assert.ok(exists,p.id+' '+p.end+' STL lip misses sample '+i)
 })
}

export function checkHoodPages(call:Engine,load:(d:Doc)=>Batch){
 const base=call('new',{bike:'trail',choices:{gearing:'eagle'}})
 const draft:Doc=call('update',{doc:base,patch:{framePart:{slot:'dropout',id:'dso22',insert:'DR4137/DR4027'}}})
 const legacy=structuredClone(draft)
 legacy.design.hoods=[]
 delete legacy.hardware.choices!.dropout
 const measured=structuredClone(draft)
 for(const h of measured.design.hoods!)h.draft=false
 const narrow=structuredClone(measured)
 narrow.design.hoods!.find(h=>h.id==='cs')!.width=15
 const gap=structuredClone(measured)
 Object.assign(gap.design.hoods!.find(h=>h.id==='cs')!,{x:10,y:-19})
 const captured=load(measured)
 const options={...captured.shop.guide,split:true}
 const guide=(ctx:Batch,id:string,end:string)=>call('guide',{design:ctx.doc.design,id,end,options})
 for(const [label,c] of Object.entries({legacy:load(legacy),draft:load(draft),narrow:load(narrow),gap:load(gap)})){
   const id='cs'
   const a=c.pats.find(p=>p.id===id&&p.end==='A')
   if(label==='legacy')assert.equal(a,undefined)
   else{
     assert.ok(a?.issue)
     assert.match(labels(pages(c,'Notching',id)[0]),/HOLD|held end/i)
     assert.match(labels(pages(c,'Contacts',id)[0]),/HOLD/)
     assert.throws(()=>wrapPanel(a))
   }
   assert.throws(()=>pages(c,'Wrap',id,'A'),label+' must never substitute B for A')
   assert.throws(()=>patternDxf(c,c.pats,id,'A'))
   assert.throws(()=>guide(c,id,'A'),label+' must not generate STL')
   const preview=wrapDrawing(c.pats.filter(p=>p.id===id),c.s.tubes[id])
   assert.doesNotMatch(labels(preview),/Changing oval/,'a held A must not put its approximation warning on B')
   const card=pages(c,'Guides',id)
   assert.match(labels(card[0]),/NO STL/)
   assert.deepEqual(includedGuides(card).map(g=>'p' in g?g.p.end:'arm'),['B'])
   const packet=makePacket(c,{kind:'Pack',pack:guideJob} as Layout)
   assert.ok(!includedGuides(packet).some(g=>'p' in g&&g.p.id===id&&g.p.end==='A'))
   for(const paper of ['Letter','A4'] as const){
      const ctx={...c,print:{...c.print,paper}}
      for(const end of [undefined,'B'] as const){
        const wraps=pages(ctx,'Wrap',id,end)
        assert.ok(wraps.length&&wraps.every(w=>w.name.includes('B to BB shell')&&!w.name.includes('A to')))
        assert.match(labels(wraps[0]),/End B only/)
        assert.doesNotMatch(labels(wraps[0]),/Hole saw\s+A|Changing oval/)
      }
      const many=pages(ctx,'Wrap','all','A')
      assert.ok(many.length&&many.every(w=>w.name.includes('A to')&&!w.name.includes('B to')))
      assert.ok(!many.some(w=>w.name.includes('Chainstay · Drive')))
   }
 }
 for(const kind of ['Contacts','Notching','Wrap','Sleeve','Guides'] as const)
   assert.throws(()=>pages(captured,kind,'missing'),/No modeled notch/)
 // Preview, printed setup, and saw label all follow the same fixture
 // coordinates. Check B left/right, pair flip and both drive positions.
 let profiles=0
 for(let bits=0;bits<8;bits++){
   const slayer={...defaults,left:!!(bits&1),flip:!!(bits&2),driveDown:!!(bits&4)}
   const cuts=call('shop_miters',{design:measured.design,slayer})
   const c:Batch={...captured,...cuts,shop:{...captured.shop,slayer}}
   const set=pages(c,'Slayer','all')
   assert.equal(set.length,4)
   assert.doesNotMatch(JSON.stringify(set),/NaN|Infinity/)
   for(const p of c.slayer!){
     for(const tips of [true,false]){
       const setup=slayerReadout(c.shop,p,tips)
       assert.ok(!setup.held)
       if(tips)assert.equal(setup.saw,'34.925 mm · 1 3/8″')
       const sheet=set.find(q=>q.name.endsWith((p.pair==='cs'?'Chainstays':'Seatstays')+' · '+(tips?'A':'B')))
       assert.ok(sheet&&labels(sheet).includes(setup.saw))
       for(const side of p.sides){
         const skin=fixtureProfile(c,side,setup.tilted)
         const edge=tips?skin?.cutA:skin?.cutB
         assert.ok(edge?.length)
         const axis=tips?(slayer.left?1:-1)*side.tip!.fromB:0
         const radius=(tips?side.tip!.od:side.saw!)/2
         assert.ok(edge.every(q=>Math.abs(q.x-axis)<=radius+.0001),'fixture face outside saw travel')
         profiles++
       }
     }
   }
 }
 const incomplete=load(narrow)
 const check=pages(incomplete,'Slayer','all').find(p=>p.name.endsWith('Chainstays · A'))!
 assert.match(labels(check),/PAIR ON HOLD/)
 assert.doesNotMatch(labels(check),/SHADED SAW TRAVEL|34\.925 mm/)
 console.log('PASS Stay Slayer ·',profiles,'projected cuts, exact saw labels and withheld incomplete setups')
 let checks=0
 for(const id of ['cs','csL','ss','ssL']){
   const guides=pages(captured,'Guides',id)
   assert.equal(includedGuides(guides).length,2)
   for(const end of ['A','B'] as const){
     const p=captured.pats.find(p=>p.id===id&&p.end===end)!
     assert.ok(p&&!p.issue)
     const printed=pages(captured,'Wrap',id,end)
     assert.ok(printed.length&&printed.every(w=>w.name.includes(end+' to')))
     if(p.approximation)assert.match(labels(printed[0]),/Changing oval/)
     const files=guide(captured,id,end)
     assert.equal(files.length,2)
     verifyLip(p,files,options.body,options.clearance)
     const line=patternDxf(captured,captured.pats,id,end).entities.find(e=>e.layer==='CUT_'+end)
     assert.ok(line?.kind==='poly')
     assert.equal(line.points.length,p.points.length)
     const panel=wrapPanel(p)
     const ink=panel.items.find(i=>i.type==='path'&&i.layer==='CUT')
     assert.ok(ink?.type==='path')
     const path=Array.from(ink.d.matchAll(/([\d.-]+),([\d.-]+)/g))
     assert.equal(path.length,p.points.length)
     const tube=captured.s.tubes[id]
     p.points.forEach(([u,d],i)=>{
       if(p.cone){
         // Compare relative coordinates, removing the arbitrary origin of
         // the sheet. The flattened cone has a common apex and slant length.
         assert.equal(end,'A')
         const k=p.cone,r0=p.height/2,slant=Math.hypot(1,k)
         const radius=(r0+k*d)*slant/k,angle=(u/p.width-.5)*2*Math.PI*k/slant
         const rStart=(r0+k*p.points[0][1])*slant/k,aStart=-Math.PI*k/slant
         const dx=radius*Math.cos(angle)-rStart*Math.cos(aStart)
         const dy=radius*Math.sin(angle)-rStart*Math.sin(aStart)
         assert.ok(Math.abs(Number(path[i][1])-Number(path[0][1])-dx)<.00101)
         assert.ok(Math.abs(Number(path[i][2])-Number(path[0][2])-dy)<.00101)
         assert.ok(Math.abs(line.points[i].x-line.points[0].x-dx)<1e-7)
         assert.ok(Math.abs(line.points[i].y-line.points[0].y+dy)<1e-7)
       }else{
         const x=end==='A'?Number(path[i][1]):panel.w-Number(path[i][1])
         assert.ok(Math.abs(x+p.lo-d)<.00051&&Math.abs(Number(path[i][2])-12-u)<.00051)
         assert.ok(Math.abs(line.points[i].x-(end==='A'?d:tube.length-d))<1e-7)
         assert.ok(Math.abs(line.points[i].y+u)<1e-7)
       }
       checks++
     })
   }
 }
 console.log('PASS hooded stay outputs · 4 held or missing cases, 8 split guides and',checks,'paper, DXF and STL lip checks')
}
