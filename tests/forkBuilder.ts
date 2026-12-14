import assert from 'node:assert/strict'
import {firstPrefs,Doc,activeIds,forkId,shopName,V} from '../ui/types'
import {Batch,produce,eligible} from '../ui/print/book'
import {Sheet} from '../ui/print/draft'
import {forkJob,makePacket,allRecords,packDefault} from '../ui/print/packet'
import {scopeIds} from '../ui/print/bench'
import {forkSheets,forkFull} from '../ui/fork/print'
import {forkReference,markingCard,carryLine} from '../ui/fork/marks'
import {bendProfile} from '../ui/fork/bends'
import {forkAxes,forkView,readings} from '../ui/fork/drawing'
import {forkDxf,frameDxf} from '../ui/output/dxf'
import {tableData,csvSet} from '../ui/output/tables'
import {unzipSync} from 'fflate'
import {targets} from '../ui/cables/anchors'
import {pt,dist,dot,sub,mid,len,xy,along,fmt} from '../ui/math'
import {assembly,frameMarks,Show} from '../ui/scene/assembly'
import {inspection} from '../ui/scene/check'
import {steer} from '../ui/scene/parts'
import {cutView} from '../ui/shop'

const near=(a:number,b:number,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const finite=(x:number)=>assert.ok(isFinite(x))
function inspect(q:Sheet,inside=false){
 for(const item of q.items){
   if(item.type==='path')assert.ok(!/NaN|Infinity|undefined/.test(item.d),q.name+' bad path')
   if(item.type==='group'){
      ;[item.x,item.y,item.scale].forEach(finite)
      if(item.clip)Object.values(item.clip).forEach(finite)
      inspect(item.drawing,!!item.clip)
   }
   if(item.type==='text'){
     assert.ok(!/NaN|Infinity|undefined/.test(item.value),q.name+' '+item.value)
     if(!inside)assert.ok(item.x>-.02&&item.x<=q.w+.02&&item.y>=-.02&&item.y<=q.h+.02,q.name+' / '+item.value+' at '+item.x+' x '+item.y+' on '+q.w+' x '+q.h)
   }
 }
}
function validateLinks(pages:Sheet[]){
 for(const q of pages){
   for(const l of q.links){
     assert.ok(l.index>=0&&l.index<pages.length,q.name+' '+l.title+' bad link')
     const {x,y,w,h}=l.rect
     assert.ok(x>=0&&y>=0&&x+w<=q.w+.01&&y+h<=q.h+.01&&w>0&&h>0,q.name+' '+l.title+' off sheet')
   }
 }
}
export function checkForkBuilder(call:(cmd:string,args:any)=>any){
 const fixture=(patch:any):Batch=>{
   const doc:Doc=call('new',{bike:'trail',patch}),{design}=doc
   const shop=firstPrefs.shop
   return {doc,shop,print:firstPrefs.print,s:call('solve',{design}),pats:call('patterns',{design}),runs:call('schedules',{design,options:shop.schedule})}
 }
 let sheets=0,inspections=0,tileCount=0,cuts=0
 for(const kind of ['unicrown','segmented','socket'])for(const dropout of ['barrel','socket']){
   const lower=dropout==='barrel'
   const ctx=fixture({forkBuild:{kind,dropout,lower}}),{doc,s,pats,runs}=ctx
   const {p,m,tubes}=s,{design}=doc,{g}=design
   const ids=scopeIds(ctx,'fork'),{side,front}=forkAxes(ctx)
   assert.equal(ids.length,kind==='segmented'?5:3)
   assert.ok(!scopeIds(ctx,'main').some(forkId))
   assert.ok(ids.every(id=>eligible(ctx,'Stock').includes(id)))
   assert.equal(eligible(ctx,'Bends').filter(forkId).length,2)
   near(side(p.front).x,g.rake);near(side(p.front).y,m.forkAxial)
   near(side(p.forkCut).y,-m.steererAboveRace);near(side(p.forkBase).y,design.forkBuild!.tail)
   near(front(tubes.fbL.a).x-front(tubes.fb.a).x,m.forkSeatSpan)
   assert.ok(front(tubes.fb.a).x<0)
   assert.equal(readings(ctx,ctx.shop).length,null)
   const job=call('fork_setup',{design})
   for(const reference of ['axial','direct'] as const){
     const jig={system:'cobra' as const,reference,checked:true,lengthZero:3.15,offsetZero:-2.25}
     const result=call('fork_setup',{design,jig}),shop={...ctx.shop,forkJig:jig}
     const js=readings(ctx,shop)
     near(js.length!,result.lengthReading);near(js.offset!,result.offsetReading)
     const data=tableData({...ctx,shop},'fork')
     near(data.rows.find(row=>row[3]==='Jig length reading')![4] as number,js.length!)
     assert.ok(data.rows.every(row=>row.length===data.columns.length))
   }
   const forkPats=pats.filter(p=>forkId(p.id))
   assert.equal(forkPats.length,(kind==='unicrown'?2:kind==='segmented'?4:0)+(lower?2:0))
   const rail=targets(ctx,p.front)
   assert.ok(rail.fork&&!rail.fb&&!rail.fbL&&!rail.fs)
   for(const u of [0,.01,.16,.62,.87,.99,1]){
     near(dist(rail.fork.position(u),xy(along(tubes.fbL,tubes.fbL.length*(1-u)))),0)
     assert.ok(rail.fork.radius(u)>0)
   }
   const wire=tableData(ctx,'bends'),mill=tableData(ctx,'mill')
   for(const id of ids){
     const t=tubes[id],leg=id.startsWith('fb')
     near(t.length,job.members[id].developed)
     assert.ok(t.pattern_ok&&t.form_ok,kind+' '+id)
     assert.equal(wire.rows.filter(r=>r[2]===shopName(id)).length,t.bends.length)
     if(leg){
       assert.equal(t.bends.length,(kind==='unicrown'?1:0)+(lower?1:0))
       for(const [i,b] of t.bends.entries()){
         const arc=bendProfile(t,i)
         near(dist(arc.start,arc.end),dist(b.start,b.end))
         for(const v of arc.arc)near(Math.hypot(v.x,v.y-b.radius),b.radius)
         near(arc.r*b.turn*Math.PI/180,b.arc)
       }
     }
     if(id==='fs')continue
     inspect(markingCard(ctx,id,runs[id]))
     for(const end of ['A','B'] as const){
       const r=forkReference(ctx,id,end),target=job.members[id][end==='A'?'aMarksXYZ':'bMarksXYZ']
       near(dist(r.single,target.single),0);near(dist(r.double,target.double),0)
       near(dot(r.single,r.double),0);near(dot(r.single,r.dir),0);near(len(r.double),1)
       const cut=cutView(ctx,pats,id,end)
       if(!cut||cut.selected.end!==end)continue
       const row=mill.rows.find(x=>x[2]===shopName(id)&&x[3]===end)!
       assert.equal(row[10],r.label)
       cuts++
       const setup=cut.selected.setups[0]
       for(const pose of ['bike','detail','mill','end'] as const){
         const a=inspection(ctx,cut,setup,pose,true)
         assert.ok(a.parts.length&&a.parts.every(p=>p.data.every(Number.isFinite)))
         if(cut.selected.into==='forkBoss'&&pose==='detail')assert.ok(a.parts.length>inspection(ctx,cut,setup,pose,false).parts.length)
         inspections++
       }
     }
   }
   for(const view of ['front','side'] as const)for(const focus of ['assembly','tip','crown'] as const)inspect(forkView(ctx,view,126,147,{focus,tire:true,wide:true}))
   const dx=forkDxf(ctx),file=dx.file()
   assert.match(file,/FRONT_FBL_SKIN/);assert.match(file,/SIDE_FB_AXIS/)
   assert.ok(!/NaN|Infinity/.test(file));inspect(dx.preview())
   const sideView=forkDxf(ctx,'side')
   const axle=sideView.entities.find(q=>q.layer==='SIDE_AXLE'&&q.kind==='circle')!
   assert.ok(axle.kind==='circle');near(axle.p.x,g.rake);near(axle.p.y,-m.forkAxial)
   const ref=frameDxf(ctx,{centers:true,triangle:true,wheels:false,contacts:false})
   assert.ok(!ref.entities.some(q=>q.layer.startsWith('FB_')))
   assert.ok(unzipSync(csvSet(ctx))['fork.csv'])
   const opts:Show={group:'front',travel:0,tires:true,spokes:false,drive:true,angle:90,active:'fbL',labels:true,crank:0}
   const scene=assembly(ctx,pats,opts)
   assert.ok(ids.every(k=>scene.ids.includes(k)))
   assert.ok(scene.parts.every(p=>p.data.every(Number.isFinite)))
   for(const q of frameMarks(ctx,opts))near(dist(q.at,steer(ctx,0,90).move(q.text==='A'?tubes.fbL.a:tubes.fbL.b)),0)
   near(dist(p.front,tubes.fbL.a),dist(steer(ctx,0,90).move(p.front),frameMarks(ctx,opts)[0].at))
   for(const paper of ['Letter','A4','A3','Tabloid','Roll'] as const)for(const margin of [5,22]){
     const batch={...ctx,print:{...ctx.print,paper,margin}}
     const setup=forkSheets(batch)
     assert.equal(setup[2].name,'Fork marking key')
     setup.forEach(page=>inspect(page))
     const tiles=forkFull(batch)
     assert.ok(tiles.length>=2)
     for(const q of tiles){
        inspect(q);if(q.tile)tileCount++
     }
     sheets+=tiles.length+setup.length
   }
   const all=makePacket(ctx,{kind:'Pack',pack:{...forkJob,stock:true,contacts:true,guides:true}} as any)
   validateLinks(all)
   const wrapSheets=all.filter(q=>q.operation==='wrap')
   for(const id of new Set(forkPats.map(p=>p.id)))assert.ok(wrapSheets.some(q=>q.tube===id),kind+' / '+dropout+' / '+id+' missing wrap')
   const wrapText=wrapSheets.map(q=>JSON.stringify(q.items)).join('')
   if(wrapText){
      assert.ok(!wrapText.includes('"NON-DRIVE"'),'Fork quarter mark labeled like a main tube')
      if(forkPats.some(p=>p.id==='fb'))assert.ok(wrapText.includes('JIG PAIR'))
   }
   assert.ok(!all.some(q=>q.tube&&!forkId(q.tube)))
   assert.equal(all.filter(q=>q.operation==='bend').length,tubes.fb.bends.length?2:0)
   const list=all.find(q=>q.name==='Bench checklist')!
   if(tubes.fb.bends.length)assert.ok(list.links.some(l=>all[l.index].operation==='bend'),'Missing bend crosslink')
   assert.ok(all.some(q=>q.name==='Fork jig setup'))
   assert.ok(all.some(q=>q.name==='Fork marking key'))
   assert.equal(all.filter(q=>q.operation==='mill').length,new Set(forkPats.map(p=>p.id)).size)
   sheets+=all.length
 }
 const held=fixture({forkBuild:{kind:'unicrown',radius:180}})
 assert.throws(()=>forkFull(held),/holds/)
 assert.throws(()=>forkDxf(held),/held/)
 const plain=fixture({})
 assert.deepEqual(forkSheets(plain),[])
 assert.deepEqual(forkFull(plain),[])
 assert.ok(!unzipSync(csvSet(plain))['fork.csv'])
 const many=fixture({forkBuild:{kind:'segmented',dropout:'barrel',lower:true},g:{enableCSBridge:true,enableSSBridge:true}})
 for(const byTube of [true,false]){
   const packet=makePacket({...many,print:{...many.print,paper:'Letter',margin:22}},{kind:'Pack',pack:{...allRecords,byTube}} as any)
   validateLinks(packet);sheets+=packet.length
   assert.ok(packet.some(q=>q.name==='Fork marking key'))
 }
 console.log('Fork builder · 6 assemblies, '+cuts+' cuts, '+inspections+' 3D inspections, '+sheets+' sheets including '+tileCount+' 1:1 tiles')
}
