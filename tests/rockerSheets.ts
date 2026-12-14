import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {Doc,firstPrefs,Print} from '../ui/types'
import {Batch,Layout,produce} from '../ui/print/book'
import {Path,Sheet} from '../ui/print/draft'
import {makePacket,rockerJob} from '../ui/print/packet'
import {packetLayout,packetProof,revisionPlan,verifyRecord} from '../ui/print/changes'
import {rockerSheets} from '../ui/linkage/platePrint'
import {frameDxf} from '../ui/output/dxf'
import {partKey} from '../ui/cost'
import {rockerTable,bearingTable,windowTable,rockerDxf} from '../ui/linkage/plateExchange'
import {layoutList} from '../ui/linkage/model'
import {sides,usedFaces,sideName} from '../ui/linkage/plates'
import {csvSet} from '../ui/output/tables'

const near=(a:number,b:number,d=1e-5)=>assert.ok(Math.abs(a-b)<d,JSON.stringify({a,b,d}))
function checkPage(q:Sheet){
 assert.doesNotMatch(JSON.stringify(q),/NaN|Infinity|undefined/)
 for(const item of q.items){
   if(item.type==='text'){
     assert.ok(item.x>0&&item.x<q.w&&item.y>0&&item.y<q.h,JSON.stringify([q.name,item]))
   }
   if(item.type==='group'){
     assert.equal(item.scale,1)
     checkPage(item.drawing)
   }
 }
}
// Extract the 0° and 180° end points from the actual Béziers sent to
// the PDF writer. This test does not reuse the face mapping in the app.
function center(path:Path){
 const terms=path.d.split(' C')
 assert.equal(terms.length,9)
 const xy=(s:string)=>s.split(' ').slice(-2).map(Number)
 const [r,cy]=xy(terms[0].slice(1)),[l,y]=xy(terms[4])
 near(cy,y)
 return {x:(l+r)/2,y,diameter:r-l}
}
type Call=(cmd:string,args:any)=>any
export async function checkRockerSheets(call:Call){
 const build=(layout:string,hardware:Record<string,unknown>={plates:{}}):Batch=>{
   const doc:Doc=call('new',{bike:'trail',layout,patch:{linkage:{hardware}}}),design=doc.design
   const s=call('solve',{design}),motion=call('suspension',{design,samples:19,gears:false})
   return {doc,s,motion,shop:firstPrefs.shop,print:firstPrefs.print,runs:{},pats:[]}
 }
 const six={plates:{secondGap:64,seats:{H:{join:'outboard'},J:{join:'outboard'}}},offsets:{H:[62,62],J:[62,62]}}
 let total=0,templates=0,profiles=0
 for(const [layout] of layoutList){
   if(layout==='direct')continue
   for(const flip of [true,false])for(const cut of [false,true]){
     const openings=cut?(layout==='six'?{window:{},secondWindow:{}}:{window:{}}):{}
     const seats=layout==='six'?six.plates.seats:{}
     const base=build(layout,{...layout==='six'?six:{},rocker:9,plates:{...openings,secondGap:64,seats:{...seats,...flip?{D:{face:'outside',land:1,recess:.25,shift:-2}}:{}}}})
     const r=base.motion!,items=r.hardware.rockers
     assert.deepEqual(items.flatMap(p=>p.cutHolds.concat(p.fitHolds)),[])
     const csv=rockerTable(base,r),bearings=bearingTable(base)
     assert.equal(csv.rows.length,6*items.length)
     const windowRows=windowTable(base,r)
     assert.equal(windowRows.rows.length,items.reduce((n,p)=>n+2*(p.window?.centers.length??0),0))
     for(const t of [csv,bearings,windowRows])assert.ok(t.rows.every(row=>row.length===t.columns.length))
     for(const row of csv.rows){
       near(Number(row[8]),Number(row[10]))
       near(Number(row[9]),-Number(row[11]))
     }
     assert.equal(bearings.rows.reduce((t,v)=>t+Number(v[4]),0),r.hardware.bearings)
     const d=rockerDxf(r),raw=d.file()
     assert.equal(raw.match(/LWPOLYLINE/g)?.length,items.length*(cut?4:2))
     const view=frameDxf(base,{wheels:false,centers:true,contacts:false,triangle:false})
     for(const p of items){
       assert.equal(!!p.window,cut)
       assert.equal(!!view.entities.find(e=>e.layer==='LAYOUT_'+p.key+'_WINDOW'),cut)
       if(!p.window)continue
       for(const side of sides){
         const rows=windowRows.rows.filter(row=>row[2]===p.key&&row[3]===sideName(side))
         assert.equal(rows.length,p.window.centers.length)
         let length=0
         for(const [i,row] of rows.entries()){
           const t=Number(row[14])*Math.PI/180
           const next=rows[(i+1)%rows.length]
           near(Number(row[11]),p.window.radius)
           near(Math.hypot(Number(row[9])-Number(row[12]),Number(row[10])-Number(row[13])),p.window.radius)
           near(Number(row[18]),Math.hypot(Number(row[15])-Number(next[12]),Number(row[16])-Number(next[13])))
           assert.equal(row[17],next[8])
           assert.ok(t>0&&t<=Math.PI)
           length+=t*p.window.radius+Number(row[18])
         }
         near(length,p.window.perimeter)
       }
     }
     assert.equal(raw.match(/CIRCLE/g)?.length,items.reduce((n,p)=>n+2*p.holes.reduce((j,h)=>j+(h.depth?2:1),0),0))
     assert.equal(raw.includes('_BACK_D_OUTSIDE_DEPTH_7P25MM'),flip)
     for(const v of d.entities){
       if(v.kind!=='poly'||!v.arcs)continue
       profiles++
       assert.ok(v.closed)
       const p=items.find(p=>v.layer.startsWith(p.key))!
       const shape=v.layer.endsWith('_WINDOW_THROUGH')?p.window!:p
       let length=0
       for(let j=0;j<v.arcs.length;j++){
         const {p:a,bulge}=v.arcs[j],b=v.arcs[(j+1)%v.arcs.length].p
         const chord=Math.hypot(a.x-b.x,a.y-b.y)
         if(bulge){
           const sweep=4*Math.atan(bulge)
           near(chord/(2*Math.sin(sweep/2)),shape.radius)
           length+=shape.radius*sweep
         }else length+=chord
       }
       near(length,shape.perimeter)
     }
     for(const paper of ['Letter','A4','Tabloid','A3','Roll'] as const)for(const margin of [5,10,22]){
       const print:Print={...base.print,paper,margin}
       const q=rockerSheets({...base,print},r)
       q.forEach(checkPage)
       assert.equal(q.filter(s=>s.name.includes('through opening')).length,cut?items.length:0)
       total+=q.length
       for(const p of items)for(const side of sides)for(const view of usedFaces(p)){
         const pages=q.filter(v=>v.tile&&v.name.startsWith(p.key+'  /  '+sideName(side)+'  /  '+view+' face up'))
         assert.ok(pages.length)
         const grid=pages[0].tile!
         assert.equal(pages.length,grid.down*grid.across)
         if(paper==='Roll')assert.equal(pages.length,1)
         templates+=pages.length
         const group=pages[0].items.find(v=>v.type==='group')!
         assert.equal(group.type,'group')
         const windows=group.drawing.items.filter(v=>v.type==='path'&&v.layer==='WINDOW_THROUGH')
         assert.equal(windows.length,cut?1:0)
         if(cut)assert.equal((windows[0] as Path).d.match(/ L/g)?.length,p.window!.centers.length-1)
         const rows=group.drawing.items.filter(v=>v.type==='path'&&v.layer==='THROUGH').map(v=>center(v as Path))
         assert.equal(rows.length,3)
         for(const [i,t] of rows.entries()){
           const hole=p.holes[i]
           near(t.diameter,hole.through)
           near(t.x-rows[0].x,hole.local[0])
           near(rows[0].y-t.y,hole.local[1]*(side==='drive'&&view==='inside'||side==='non-drive'&&view==='outside'?-1:1))
         }
       }
     }
   }
 }
 const make=(hardware:Record<string,unknown>)=>{
   const base=build('horst',hardware),design=base.doc.design
   base.pats=call('patterns',{design});base.runs=call('schedules',{design,options:base.shop.schedule})
   return base
 }
 const ctx=make({plates:{}})
 assert.deepEqual(produce(ctx,{kind:'Rockers',rockerFull:false} as Layout).length,2)
 const zip=unzipSync(csvSet(ctx))
 assert.ok(zip['rockers.csv']&&zip['bearings.csv'])
 const proof=(b:Batch)=>packetProof(makePacket(b,{kind:'Pack',pack:rockerJob} as Layout),b.doc,'All tubes',packetLayout(rockerJob,b.print))
 const ref=await proof(ctx)
 await verifyRecord(ref.record)
 const tiles=ref.pages.filter(v=>v.section?.startsWith('Rocker templates'))
 assert.equal(tiles.length,2)
 const edit=make({plates:{seats:{D:{shift:2}}}})
 const changes=await revisionPlan(edit,ref.record,await proof(edit))
 for(const t of tiles)assert.equal(changes.actions[ref.pages.indexOf(t)],'Keep')
 const sections=ref.pages.findIndex(q=>q.name.includes('sections')&&q.name.includes('DCF'))
 assert.equal(changes.actions[sections],'Replace')
 const open=make({plates:{window:{}}})
 const openProof=await proof(open)
 assert.ok(unzipSync(csvSet(open))['openings.csv'])
 assert.ok(!zip['openings.csv'])
 assert.equal(openProof.pages.filter(q=>q.name.includes('through opening')).length,1)
 const opened=await revisionPlan(open,ref.record,openProof)
 for(const t of openProof.pages.filter(q=>q.section?.startsWith('Rocker templates')))assert.notEqual(opened.actions[openProof.pages.indexOf(t)],'Keep')
 assert.notEqual(partKey(open.doc,'rockers').identity,partKey(ctx.doc,'rockers').identity)
 for(const slot of ['shock','pivotHardware','linkStock'])assert.equal(partKey(open.doc,slot).identity,partKey(ctx.doc,slot).identity)
 for(const hardware of [{plates:{window:{rim:100}}},{plates:{window:{seatWeb:2}}},{rocker:4,plates:{}},{plates:{gap:44}},{plates:{seats:{C:{land:15}}}}]){
    const b=make(hardware),h=b.motion!
    assert.throws(()=>rockerDxf(h),/Hold/)
    assert.ok(rockerSheets(b,h).every(q=>!q.tile))
    const q=makePacket(b,{kind:'Pack',pack:rockerJob} as Layout)
    assert.ok(q[0].review!.holds)
    assert.equal(q.filter(q=>q.section?.startsWith('Rocker templates')).length,0)
 }
 console.log('PASS',total,'rocker pages,',templates,'actual-size tiles,',profiles,'closed profiles, CSV, holds and change-only reprints')
}
