import assert from 'node:assert/strict'
import {Batch,Layout,produce} from '../ui/print/book'
import {firstPrefs,Doc} from '../ui/types'
import {Sheet} from '../ui/print/draft'
import {packetSummary} from '../ui/print/packetChecks'
import {makePacket,rockerJob} from '../ui/print/packet'
import {directionsFor} from '../ui/printers'
import {pastePins,readAt,readPin,references,Ref} from '../ui/linkage/boardChecks'
import {csv} from '../ui/output/csv'
import {layoutList} from '../ui/linkage/model'
import {paperCard,paperGauge,frameBoard} from '../ui/linkage/boardArt'
import {boardTable,paperWarnings,readingTable,span,pinHull} from '../ui/linkage/board'
import {boardTemplates,boardSheets,boardInstructions} from '../ui/linkage/boardPrint'
import {Pair} from '../ui/linkage/model'
const near=(a:number,b:number,d=1e-6)=>assert.ok(Math.abs(a-b)<d,JSON.stringify({a,b,d}))
function walk(q:Sheet){
 for(const t of q.items){
   if(t.type==='text'){
     assert.ok(t.x>=0&&t.x<=q.w&&t.y>=0&&t.y<=q.h,JSON.stringify([q.name,t]))
   }else if(t.type==='group'){
     assert.equal(t.scale,1)
     walk(t.drawing)
   }else assert.doesNotMatch(t.d,/NaN|Infinity|undefined/)
 }
}
// Compare the center points of the actual cubic circles. Y in a PDF
// display list grows down whereas board coordinates increase upward.
function centers(q:Sheet,d:number,layer:string){
 const result:Pair[]=[]
 for(const item of q.items){
   if(item.type!=='path'||!item.d.startsWith('M')||!item.d.endsWith(' Z')||!item.layer.startsWith(layer))continue
   const parts=item.d.split(' C')
   if(parts.length!==5)continue
   const last=(s:string)=>s.split(' ').slice(-2).map(Number)
   const [x,y]=last(parts[0].slice(1)),[u,v]=last(parts[2])
   if(Math.abs(x-u-d)<1e-6){
     near(y,v)
     result.push([(x+u)/2,-y])
   }
 }
 return result
}
const delta=(p:Pair,q:Pair):Pair=>[q[0]-p[0],q[1]-p[1]]
type Call=(cmd:string,args:unknown)=>any
export function checkBoard(call:Call){
 let n=0,sets=0,tiles=0,centersRead=0
 for(const [layout] of layoutList){
   const doc:Doc=call('new',{bike:'trail',name:'Private example',layout})
   const design=doc.design
   const s=call('solve',{design}),r:Batch['motion']=call('suspension',{design,samples:51,gears:false})
   assert.ok(r)
   const base:Batch={doc,s,motion:r,shop:firstPrefs.shop,print:firstPrefs.print,pats:[],runs:{}}
   const table=boardTable(r)
   assert.equal(table.rows[0][2],'BB')
   assert.ok(table.rows.every(row=>row.length===table.columns.length))
   const b=frameBoard(r)
   const bb=centers(b,8.8,'BB')[0]
   const fixed=centers(b,8.2,'PIN_')
   const framePins=r.board.fixed.filter(k=>k!=='I')
   assert.equal(fixed.length,framePins.length)
   framePins.forEach((k,i)=>near(span(delta(bb,fixed[i]),r.setup.points[k]),0))
   const stops=[r.rows[0],r.sag,r.rows.at(-1)!]
   const axle=centers(b,7,'REFERENCE_')
   const gauge=paperGauge(r),eyes=centers(gauge,3.2,'EYE_')
   const zero=centers(gauge,4.8,'PIN_E')[0]
   stops.forEach((row,i)=>{
     near(span(delta(bb,axle[i]),row.points.R),0)
     near(span(zero,eyes[i]),row.eye)
   })
   const data=call('pivot_board',{design,readings:[{axis:'eye',at:r.sag.eye,point:'R',measured:r.sag.points.R}]})
   near(data.checks[0].distance,0)
   assert.deepEqual(data.board,r.board)
   const file=readingTable(data.checks)
   assert.equal(file.rows[0].length,file.columns.length)
   const [roundtrip]=pastePins(r,csv(file,9))
   assert.equal(roundtrip.point,'R')
   for(const axis of Object.keys(references) as Ref[])for(const row of stops){
     const val=readAt(axis,r,row)
     const trial=readPin(r,'R',axis,String(val),'-450.00','−3,25')
     assert.deepEqual(trial.measured,[-450,-3.25])
   }
   const german='Point;Axis;At;X;Y\nr;shockPercent;1,5;−455,1;13,3'
   assert.deepEqual(pastePins(r,german)[0],{point:'R',axis:'shockPercent',at:1.5,measured:[-455.1,13.3]})
   const header='Point,Axis,At,X,Y\n'
   for(const bad of ['W,shock,3,1,2','A,shock,777,1,2','R,eye,1000,1,2','R,travel,-0.01,12,3','A,shock,1,,3','x','A,shock,1,1,2,3','A,travel,1,NULL,1','A,shockPercent,100,1,1\n'.repeat(65)])assert.throws(()=>pastePins(r,header+bad))
   assert.throws(()=>pastePins(r,'Point,Axis,At,X,Measured X,Y\nR,shock,0,1,1,2'))
   assert.throws(()=>pastePins(r,csv(table)))
   for(const [i,c] of r.board.cards.entries()){
     const q=paperCard(c,i),pins=centers(q,4.8,'PIN_')
     assert.equal(pins.length,c.pins.length)
     for(const [i,k] of c.pins.entries()){
       near(span(delta(pins[0],pins[i]),c.centers[k]),0)
       centersRead++
     }
   }
   for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const)for(const margin of [5,10,22]){
     const print={...base.print,paper,margin,overlap:margin===22?30:10},ctx={...base,print}
     const all=boardSheets(ctx,r),guide=boardInstructions(ctx,r)
     const list=produce(ctx,{kind:'Board',boardSet:'list'} as Layout)
     assert.equal(list.length,guide.length)
     const board=boardTemplates(ctx,r,'frame'),parts=boardTemplates(ctx,r,'cards')
     assert.equal(all.length,guide.length+board.length+parts.length)
     if(layout==='horst'&&paper==='Letter'&&margin===10){
       assert.ok(board.length<=8&&parts.length<=4)
       const pkt=makePacket(ctx,{kind:'Pack',pack:{...rockerJob,pivotBoard:true}} as Layout)
       const preview=packetSummary({pages:pkt,scope:'all',print,skip:new Set<number>()})
       assert.doesNotMatch(JSON.stringify(preview),/Private example/)
       assert.ok(preview.blocks.some(b=>b.section==='boardSheets'&&b.scale==='actual'))
       assert.equal(pkt.filter(p=>p.section==='Pivot board · 1:1').length,board.length+parts.length)
       const tests=pkt.filter(p=>p.section==='Printer check')
       assert.deepEqual(directionsFor(tests),directionsFor(pkt.filter(p=>p.section!=='Printer check')))
     }
     if(paper==='Roll')assert.equal(board.length+parts.length,2)
     for(const list of [board,parts]){
       assert.ok(list.length)
       for(const q of list){
          const group=q.items.find(t=>t.type==='group')
          assert.ok(group&&group.clip&&q.tile&&q.scaleLabel.startsWith('1:1'))
          near(group.x,group.clip.x-q.tile.originX)
          near(group.y,group.clip.y-q.tile.originY)
          tiles++
       }
     }
     all.forEach(walk)
     n+=all.length;sets++
   }
   if(layout==='high'){
     const copy=structuredClone(r)
     copy.board.fixed.push('I')
     copy.setup.points.I=copy.setup.points.A
     assert.ok(paperWarnings(copy).length)
   }
 }
 assert.equal(pinHull([[3,0],[0,0],[2,0],[2,0],[3,0]]).length,2)
 assert.equal(pinHull([[1,0],[0,0],[2,0],[1.5,3],[1,1]]).length,3)
 console.log('PASS',sets,'pivot board layouts,',n,'pages and',tiles,'1:1 tiles.',centersRead,'card centers with independent eye and axle checks')
}
