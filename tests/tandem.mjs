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
 const {settings,tandem,rig,relative,defaultJig,fixtureOptions,tandemSheets}=await import('../'+dir+'/tools.mjs')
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
 await tap('Study files')
 await tap('Inches',p.locator('.td-inspector'))
 await enter('Rear center','285 mm')
 assert.equal(await btn('Layout PDF').isDisabled(),true)
 await tap('Tube spans')
 await ui.shot('small')
 for(const q of ['.td-body','.td-card','.td-row','.td-motion']){
   assert.equal(await p.locator(q).evaluateAll(els=>els.some(a=>a.scrollWidth>a.clientWidth+2)),false,q)
 }
 assert.deepEqual(ui.errors,[])
 console.log('Tandem · both shell origins · 9 fixtures · relative geometry · timing chains · phase sweep · saved master · CSV · PDF · held output')
}finally{await ui.close()}
