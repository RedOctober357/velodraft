import assert from 'node:assert/strict'
import {races,raceByCode,surveyedFamily} from '../research/pivots'
import {Doc,firstPrefs} from '../ui/types'
import {Batch} from '../ui/print/book'
import {rockerSheets} from '../ui/linkage/platePrint'
import {rockerDxf,bearingTable,rockerTable} from '../ui/linkage/plateExchange'
import {stackParts,bearingGroups,ringSpan,bearingAt} from '../ui/linkage/plates'
import {partKey} from '../ui/cost'
import {layoutList} from '../ui/linkage/model'
type Call=(cmd:string,args:any)=>any
const eq=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-6,JSON.stringify([x,y]))
export function raceCase(call:Call,layout='horst',bearing='6902-E-BO',inside=3,diameter?:number|null,reverse=false):Batch{
 const part=raceByCode.get(bearing)!
 const outside=part.span-part.width-inside
 const width=Math.max(8,part.width+1)
 const plates={gap:76,secondGap:64,seats:{D:{face:reverse?'outside':'inside',shift:1.5},
    ...layout==='six'?{H:{join:'outboard'},J:{join:'outboard'}}:{}}}
 const hardware={plates,rocker:width,banks:{D:{bearing,count:2,extension:{inside,outside,diameter}}},
  ...layout==='six'?{offsets:{H:[62,62],J:[62,62]}}:{}}
 const doc:Doc=call('new',{bike:'trail',name:'Inner ring practice',layout,patch:{linkage:{hardware}}})
 const design=doc.design
 const s=call('solve',{design}),motion=call('suspension',{design,samples:19,gears:false})
 return {doc,s,motion,shop:firstPrefs.shop,print:firstPrefs.print,runs:{},pats:[]}
}
export function racePages(ctx:Batch){return rockerSheets(ctx,ctx.motion!)}
export async function checkRaces(call:Call){
 assert.equal(races.length,13)
 assert.equal(raceByCode.size,races.length)
 const old=raceCase(call,'horst','6902-E-BO',0,18)
 const inward=raceCase(call,'horst','6902-E-BO',3,18)
 assert.notEqual(partKey(old.doc,'pivotHardware').identity,partKey(inward.doc,'pivotHardware').identity)
 assert.equal(partKey(old.doc,'rockers').identity,partKey(inward.doc,'rockers').identity)
 assert.deepEqual(rockerDxf(old.motion!).entities,rockerDxf(inward.motion!).entities)
 const rows=races.map((b,i)=>({layout:'horst',b,reverse:i%2===0}))
 for(const [layout] of layoutList)if(layout!=='direct')rows.push({layout,b:races[0],reverse:false})
 let sheets=0
 for(const {layout,b,reverse} of rows)for(const f of [0,.25,1]){
   const inside=(b.span-b.width)*f,outside=b.span-b.width-inside
   const ctx=raceCase(call,layout,b.code,inside,b.id+1.5,reverse)
   assert.equal(ctx.doc.version,6)
   const r=ctx.motion!,p=r.hardware.rockers[0],h=p.holes[0],j=h.bearing!
   const d=ctx.doc.design.linkage!.hardware
   assert.equal(j.code,b.code)
   assert.equal(surveyedFamily(j.code),b.code.split('-')[0].replace(/^DR/,''))
   assert.equal(bearingAt(d,j.id).width,b.width)
   assert.equal(j.massSource,'Enduro')
   eq(j.gramsEach,b.gramsEach)
   eq(ringSpan(j),b.span)
   eq(h.depth,b.width)
   const z=p.gap/2+(reverse?p.thickness-b.width:0)
   eq(j.outer,2*(z+b.width+outside))
   eq(j.inner,2*(z-inside))
   const {blocks}=stackParts(p,h)
   for(const side of [-1,1]){
     const parts=blocks.filter(q=>q.side===side)
     const shell=parts.find(q=>q.kind==='bearing')!
     eq(shell.z1-shell.z0,b.width)
     eq(Math.min(Math.abs(shell.z1),Math.abs(shell.z0)),z)
     const rings=parts.filter(q=>q.kind==='projection')
     const span=rings.reduce((n,t)=>n+t.z1-t.z0,b.width)
     eq(span,b.span)
     for(const v of rings){eq(2*v.r1,b.id+1.5);eq(2*v.r0,b.id)}
     const spacer=parts.find(q=>q.kind==='spacer')!
     eq(spacer.z1-spacer.z0,z-inside-29-side*1.5)
     eq(side===1?spacer.z1:-spacer.z0,z-inside)
   }
   const csv=rockerTable(ctx,r),parts=bearingTable(ctx)
   for(const t of [csv,parts])assert.ok(t.rows.every(a=>a.length===t.columns.length))
   const expected=[b.span,inside,outside,b.id+1.5]
   for(const row of csv.rows.filter(a=>a[4]==='D'))assert.deepEqual(row.slice(-4),expected)
   const row=parts.rows.find(a=>a[2]==='D')!
   assert.deepEqual(row.slice(-4),expected)
   assert.equal(row[19],b.source)
   for(const paper of ['Letter','A4','Tabloid','A3','Roll'] as const){
     const pages=racePages({...ctx,print:{...ctx.print,paper,margin:22}})
     const pdf=JSON.stringify(pages)
     assert.doesNotMatch(pdf,/NaN|Infinity|undefined/)
     assert.match(pdf,/inward/)
     for(const page of pages)for(const item of page.items)if(item.type==='text'){
       assert.ok(item.x>0&&item.x<page.w&&item.y>0&&item.y<page.h,JSON.stringify([page.name,item]))
     }
     sheets+=pages.length
   }
   if(!b.innerConfirmed)assert.throws(()=>rockerDxf(r),/Hold/)
   assert.equal(bearingGroups([j,{...j,extension:{...j.extension!,inside:outside,outside:inside}}]).length,1)
 }
 const unknown=raceCase(call,'horst','6902-E-BO',0)
 assert.throws(()=>rockerDxf(unknown.motion!),/Measure/)
 assert.ok(!racePages(unknown).some(p=>p.tile))
 console.log('PASS',rows.length*3,'ring assemblies,',sheets,'pages, mirrored contact planes, price identity, seat DXF, CSV and unknown shoulder holds')
}
