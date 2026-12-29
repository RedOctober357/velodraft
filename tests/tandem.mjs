import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {PDFDocument} from 'pdf-lib'
import {renderer} from './renderer.mjs'
import assert from 'node:assert/strict'
const dir='.test-output/tandem'
const ui=await renderer({width:1520,height:970,dir})
const {page:p,memory,call}=ui
const btn=(name,parent=p)=>parent.getByRole('button',{name,exact:true})
const tap=(name,parent=p)=>btn(name,parent).click()
const enter=async(k,v)=>{const box=p.getByLabel(k,{exact:true});await box.fill(String(v));await box.press('Enter')}
const near=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y)
const file=async name=>{
 const previous=memory.exports.length
 await tap(name)
 for(let i=0;i<170&&memory.exports.length===previous;i++)await p.waitForTimeout(40)
 assert.ok(memory.exports.length>previous)
 return readFile(memory.exports.at(-1))
}
try{
 await build({stdin:{contents:"export * from './ui/tandem/geometry';export * from './ui/tandem/drawing';export * from './ui/jig'",resolveDir:process.cwd()},platform:'node',target:'node22',bundle:true,format:'esm',outfile:dir+'/tools.mjs'})
 const {settings,tandem,rig,relative,defaultJig,fixtureOptions,tandemSheets,tandemCsv}=await import('../'+dir+'/tools.mjs')
 const doc=await call('new',{name:'Ridge Tandem',bike:'trail'})
 const s=await call('solve',{design:doc.design}),scene={doc,s}
 const o=settings(scene)
 const alt=settings(scene,{backSeat:69,span:710.125,rise:27,phase:55,layout:'lateral',rear:478})
 const original=structuredClone(scene)
 for(const item of [o,alt,{...o,rise:-57,rear:495,phase:180},{...o,rise:49,span:650,frontCrank:180,backCrank:154,phase:-90}]){
   const d=tandem(scene,item)
   assert.equal(d.problems.length,0,d.problems.join(' '))
   near(Math.hypot(d.rear.x-d.back.x,d.rear.y-d.back.y),item.rear)
   near(d.rear.y,s.p.rear.y)
   near(d.chain.links%2,0)
   near(2*Math.hypot(item.span+d.chain.dx,item.rise)+item.teeth*12.7,d.chain.links*12.7)
   let closest=1e6
   for(let a=0;a<360;a+=.1){
     closest=Math.min(closest,item.span+item.frontCrank*Math.cos(a*Math.PI/180)-item.backCrank*Math.cos((a+item.phase)*Math.PI/180)-item.backToe-item.frontHeel)
   }
   near(closest,d.footGap,.001)
   for(const [system] of fixtureOptions){
     const jig={...defaultJig(system),htx:2.3,hty:-1.25,day:-3.2,dax:4.1,normal:1.1,extension:3.3,face:'middle'}
     const base=rig(scene,d,'captain',{jig}),other=rig(scene,d,'stoker',{jig})
     const θ=(system==='creator'?s.m.headAngle-90:0)*Math.PI/180
     const dx=-item.span*Math.cos(θ)-item.rise*Math.sin(θ),dy=-item.span*Math.sin(θ)+item.rise*Math.cos(θ)
     near(base.second.x,dx);near(base.second.y,dy)
     near(other.second.x,-dx);near(other.second.y,-dy)
     near(base.head.x-other.head.x,dx);near(base.head.y-other.head.y,dy)
     near(base.axle.x-other.axle.x,dx);near(base.axle.y-other.axle.y,dy)
     near(base.read('htx').read,base.head.x+2.3)
     near(other.read('hty').read,other.head.y-1.25)
     if(system==='anvil2')near(other.read('arm').ref,item.rear)
     else near(other.read('dax').read,-other.axle.x+4.1)
     near(relative(d,'stoker',d.rear).y,s.p.rear.y-item.rise)
     for(const paper of ['A4','Letter','Tabloid','A3']){
       const pages=tandemSheets(scene,d,'captain',base,{paper,margin:22},'in',2)
       for(const q of pages){
         assert.ok(!/NaN|Infinity/.test(JSON.stringify(q)))
         for(const part of q.items.filter(t=>t.type==='text'))assert.ok(part.y>=0&&part.y<=q.h,part.value)
       }
     }
   }
 }
 assert.deepEqual(scene,original)
 const main=tandem(scene,o)
 near(main.drive.length,s.m.chainLength)
 near(main.riders.captain.legReserve,s.m.legReserve)
 near(main.postRoom,s.m.postShown-o.stemStation)
 near(o.backToe,doc.design.g.cleat)
 const lowStoker=tandem(scene,{...o,backSeat:60,backHeight:o.backTube+doc.design.g.saddleDepth+.5})
 assert.ok(lowStoker.problems.some(t=>t.includes('seat tube reaches')))
 const strike=tandem(scene,{...o,stemStation:s.m.postShown+.25})
 near(strike.postRoom,-.25)
 assert.ok(strike.problems.some(t=>t.includes('stem clamp')))
 // Profile dimensions, seatpost and saddle references must reproduce the
 // native one-rider solve, including setback, tilted rails and shell offset.
 for(const [bike,height,g] of [
   ['road',805,{saddleRails:true,saddleRailX:36,postSetback:24,saddleShift:30,saddleRefY:11,saddleTilt:8,saddleRailAngle:-3,seatOffset:3,cleat:110}],
   ['gravel',660,{saddleRails:true,saddleRailX:-40,postSetback:23,seatOffset:-3,saddleRefY:-15,saddleShift:-27,saddleTilt:6,saddleRailAngle:5,cleat:112}],
   ['trail',750,{saddleRails:false,saddleShift:25,seatOffset:2,rearDia:695,rearBsd:584,frontDia:755,cleat:103}]
 ]){
   const original=await call('new',{bike,patch:{g}})
   const basis={doc:original,s:await call('solve',{design:original.design})}
   const trial=settings(basis,{frontHeight:height,rise:27.4,rear:485})
   const result=tandem(basis,trial)
   const expected=await call('update',{doc:original,patch:{g:{saddleHeight:height}}})
   const reference=await call('solve',{design:expected.design})
   for(const k of ['x','y']){
     near(result.cSeat[k],reference.p.saddle[k])
     near(result.cPost[k],reference.p.post[k])
   }
   near(result.postRoom,reference.m.postShown-trial.stemStation)
   near(result.rear.y-original.design.g.rearDia/2,-reference.m.bbHeight)
   near(result.front.y-original.design.g.frontDia/2,-reference.m.bbHeight)
   near(trial.backToe,g.cleat)
   near(trial.frontHeel,original.design.g.shoeLength-g.cleat)
   if(g.saddleRails)near(Math.hypot(result.cSeat.x,result.cSeat.y),height)
   const set=rig(basis,result,'captain',{jig:defaultJig('creator')})
   const exported=tandemCsv(result,'captain',set)
   const value=name=>Number(exported.split('\n').find(r=>r.includes('"'+name+'"')).split(',')[7])
   near(value('Actual BB centers'),Math.hypot(trial.span,trial.rise),.00051)
   near(value('Nominal centers'),(result.chain.links-trial.teeth)*12.7/2,.00051)
   near(value('Stoker stem to rail area'),reference.m.postShown-trial.stemStation,.00051)
   assert.match(exported,/Positive back, negative forward/)
 }
 const shifted=settings(scene,{...o,stoker:{...o.stoker,femur:380}})
 const smaller=tandem(scene,shifted)
 near(smaller.riders.captain.legReserve,main.riders.captain.legReserve)
 near(smaller.riders.stoker.legReserve,main.riders.stoker.legReserve+380-o.stoker.femur)
 for(let a=0;a<360;a+=5)for(const [k,r] of Object.entries(main.riders)){
   const step=r.leg(a)
   if(!step.knee)continue
   const leg=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
   near(leg(step.knee,r.hip),o[k].femur)
   near(leg(step.knee,step.ankle),o[k].tibia)
 }
 const held=tandem(scene,{...o,rear:285})
 assert.ok(held.problems.some(s=>s.includes('tire')))
 const limit=rig(scene,tandem(scene,{...o,headTravel:700}),'stoker',{jig:defaultJig('creator')})
 assert.ok(limit.warnings.some(w=>w.includes('Head support')))
 memory.launch={doc,path:''}
 memory.prefs={riders:[{name:'Synthetic stoker',fields:{femur:433,tibia:412,torso:530,arm:617}}]}
 await ui.load()
 await tap('Tandem layout')
 await p.locator('.td-plot svg').waitFor()
 // A percentage-height SVG can hide the entire crank row while the
 // horizontal overflow checks still pass. Test the clip edge in both axes.
 const visibleControls=()=>p.locator('.td-motion').evaluate(controls=>{
    const parent=controls.closest('.td-card'),bounds=parent.getBoundingClientRect(),r=controls.getBoundingClientRect()
    return r.top>=bounds.top&&r.bottom<=bounds.bottom+1&&r.right<=bounds.right+1&&r.left>=bounds.left&&parent.scrollHeight<=parent.clientHeight+1
 })
 assert.ok(await visibleControls())
 await ui.shot('stations')
 await p.getByRole('switch',{name:'Riders',exact:true}).click()
 await tap('Stoker measurements')
 await p.getByLabel('Rider profile',{exact:true}).selectOption('0')
 await ui.shot('riders')
 await p.getByRole('switch',{name:'Riders',exact:true}).click()
 await enter('BB spacing X',730)
 await enter('Stoker BB rise',24)
 await p.getByLabel('Layout',{exact:true}).selectOption('lateral')
 await tap('Play cranks')
 await p.waitForTimeout(300)
 await tap('Pause cranks')
 assert.notEqual(await p.getByLabel('Captain crank angle').inputValue(),'315')
 await tap('Stoker BB')
 await tap('Fixture',p.locator('.td-row'))
 await p.locator('table[aria-label="Tandem jig"]').scrollIntoViewIfNeeded()
 await ui.shot('second-shell')
 await p.keyboard.press('Control+p')
 await p.locator('.td-output:focus').waitFor()
 const pdf=await PDFDocument.load(await file('Layout PDF'))
 assert.equal(pdf.getPageCount(),3)
 const csv=String(await file('Station CSV'))
 assert.match(csv,/Stoker BB origin/)
 assert.match(csv,/"Captain BB",730,-24/)
 await p.keyboard.press('Control+s')
 for(let i=0;i<160&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.deepEqual(memory.saved?.design,doc.design)
 assert.equal(memory.saved?.drawing.tandem.rise,24)
 assert.equal(memory.saved.drawing.tandem.stoker.femur,433)
 assert.ok(!JSON.stringify(memory.saved).includes('Synthetic stoker'))
 const saved=await call('update',{doc:memory.saved,patch:{name:'Round-trip'}})
 await p.goto('about:blank');memory.launch={doc:saved,path:''}
 await p.setViewportSize({width:1024,height:700})
 await ui.load();await tap('Tandem layout')
 assert.equal(await p.getByLabel('BB spacing X',{exact:true}).inputValue(),'730')
 await p.getByRole('region',{name:'Tandem layout',exact:true}).waitFor()
 for(const [width,height] of [[1360,850],[910,695],[1024,700]]){
   await p.setViewportSize({width,height})
   await p.waitForFunction(()=>document.fonts.status==='loaded')
   assert.ok(await visibleControls(),'Controls clipped at '+width)
 }
 await ui.shot('compact-controls')
 assert.equal(await p.locator('.td-main').getByRole('button',{name:'',exact:true}).count(),0)
 await p.getByRole('switch',{name:'Riders',exact:true}).press('Space')
 assert.equal(await p.getByRole('switch',{name:'Riders',exact:true}).getAttribute('aria-checked'),'true')
 await p.getByRole('switch',{name:'Riders',exact:true}).press('Space')
 await tap('Study files')
 await tap('Inches',p.locator('.td-inspector'))
 await enter('Rear center','285 mm')
 assert.equal(await btn('Layout PDF').isDisabled(),true)
 assert.equal(await btn('Station CSV').isDisabled(),true)
 assert.match(await p.locator('.td-output [role=status]').innerText(),/rear tire/i)
 await tap('Review checks')
 assert.ok(await p.locator('.td-notes').evaluate(e=>e===document.activeElement))
 await tap('Tube spans')
 await ui.shot('small')
 for(const q of ['.td-body','.td-card','.td-row','.td-motion']){
   assert.equal(await p.locator(q).evaluateAll(els=>els.some(a=>a.scrollWidth>a.clientWidth+2)),false,q)
 }
 assert.deepEqual(ui.errors,[])
 console.log('Tandem · both shell origins · 9 fixtures · relative geometry · timing chains · phase sweep · saved master · CSV · PDF · held output')
}finally{await ui.close()}
