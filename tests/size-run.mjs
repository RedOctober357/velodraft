import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unzipSync,strFromU8} from 'fflate'
import {renderer} from './renderer.mjs'
const ui=await renderer({width:1510,height:945,dir:'.test-output/size-run'})
const {page:p,call,memory}=ui
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const ready=async()=>{await p.locator('.sr-tabs').waitFor();await p.locator('.sr-tabs').getByText('Solving…').first().waitFor({state:'hidden'})}
const field=(name,root='.sr-edit')=>p.locator(root).getByLabel(name,{exact:true})
const enter=async(name,val,root)=>{const box=field(name,root);await box.fill(String(val));await box.press('Enter');await ready()}
const select=async i=>{await p.locator('.sr-tabs button').nth(i).click()}
const open=async doc=>{
 await p.goto('about:blank')
 memory.launch={doc,path:''}
 await ui.load()
 await button('Frame family').click()
 await ready()
}
const save=async act=>{
 memory.saved=null;await act()
 for(let i=0;i<130&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.ok(memory.saved);return memory.saved
}
let chart=''
const dump=async()=>{
 const last=memory.exports.length
 await p.locator('.sr-title button').last().click()
 for(let i=0;i<130&&memory.exports.length===last;i++)await p.waitForTimeout(40)
 assert.ok(memory.exports.length>last)
 const files=unzipSync(await readFile(memory.exports.at(-1)))
 chart=strFromU8(files['Dimensions.csv'])
 assert.match(chart,/Drive chainstay blank/)
 return Object.entries(files).filter(([key])=>key.endsWith('.velo')).map(([,b])=>JSON.parse(strFromU8(b)))
}
try{
 const doc=await call('new',{bike:'trail',name:'Pine Ridge'})
 await open(doc)
 console.log((await p.locator('.sr-tabs').innerText()).replaceAll('\n',' '))
 await select(3)
 await ui.shot('size-chart')
 const bikes=await dump()
 assert.equal(bikes.length,5)
 const m=(await call('solve',{design:doc.design})).m
 for(const [i,bike] of bikes.entries()){
   assert.ok(!bike.setups&&!bike.drawing.family)
   const reloaded=await call('update',{doc:bike,patch:{name:bike.name}})
   const cut=await call('solve',{design:reloaded.design})
   assert.ok(Math.abs(cut.m.reach-m.reach-(i-2)*20)<1e-4)
   assert.ok(Math.abs(cut.m.seatCT-m.seatCT-(i-2)*25)<1e-4)
   assert.ok(cut.tubes.dt.blank>0)
 }
 await enter('Reach',473)
 await enter('Reach',17,'.sr-controls')
 assert.equal(await field('Reach').inputValue(),'473')
 const bike=await save(()=>button('Save size as new bike').click())
 assert.equal(bike.design.g.reach,473)
 const edited=await save(()=>p.keyboard.press('Control+s'))
 assert.deepEqual(edited.design,doc.design)
 assert.equal(edited.drawing.family.step.reach,17)
 const roundtrip=await call('update',{doc:edited,patch:{name:'Reopened'}})
 await open(roundtrip)
 await select(3)
 assert.equal(await field('Reach').inputValue(),'473')
 await button('Use growth for Reach').click();await ready()
 assert.equal(await field('Reach').inputValue(),String(m.reach+17))
 await enter('Stack',-100)
 assert.ok(await button('Save size as new bike').isDisabled())
 const rest=await dump()
 assert.equal(rest.length,4)
 assert.ok(!rest.find(b=>b.name.endsWith(' · L')))
 await p.setViewportSize({width:1060,height:750})
 await ui.shot('small-size-held')
 for(const q of ['.sr-main','.sr-layout','.sr-card','.sr-tabs']){
   assert.equal(await p.locator(q).evaluateAll(els=>els.some(a=>a.scrollWidth>a.clientWidth+2)),false,q)
 }
 const source=await call('update',{doc,patch:{g:{frontMode:'front',saddleMode:'xy',rearMode:'horizontal',bbMode:'height',extMode:'edge'}}})
 const nonstandard=await call('ride_setup',{doc:source,action:'lock'})
 await open(nonstandard)
 const run=await dump()
 assert.equal(run.length,5)
 assert.equal(run[2].design.g.frontMode,'front')
 assert.equal(run[1].design.g.frontMode,'stack')
 await p.locator('.sr-controls select').selectOption('3');await ready()
 assert.equal(await field('Reach').inputValue(),String(m.reach))
 await select(4)
 await button('Inches',p.locator('.sr-controls')).click()
 await enter('Reach','19 in')
 assert.ok(Math.abs((await save(()=>button('Save size as new bike').click())).design.g.reach-482.6)<.001)
 await p.setViewportSize({width:1400,height:875})
 await open(await call('new',{bike:'trail',layout:'horst',name:'Trail 145'}))
 assert.ok(await p.locator('.sr-plot polyline').count()>40,'Draw the moving arms and shock')
 await ui.shot('linkage-sizes')
 // The solver keeps hidden tubes available as construction references.
 // Their solved endpoints and blanks must never become physical outputs.
 const step=await call('new',{bike:'trail',name:'Step through',patch:{g:{
   topPresent:false,frontDia:755,rearDia:695,rearBsd:584,seatMode:'cc',seatLength:405,
   extMode:'edge',bbMode:'height',bbHeight:305,saddleRails:true,saddleRailX:26,postSetback:14,saddleShift:18
 }}})
 step.drawing.tandem={span:731.5,rise:17,phase:32}
 await open(step)
 assert.equal(await p.locator('.sr-plot [data-member="tt"]').count(),0)
 assert.ok(await p.locator('.sr-plot [data-member="dt"]').count()>0)
 const projected=await dump()
 assert.ok(projected.length>=3)
 const base=await call('solve',{design:step.design})
 for(const doc of projected){
   const s=await call('solve',{design:doc.design})
   const n=['XS','S','M','L','XL'].indexOf(doc.name.split(' · ').at(-1))-2
   assert.ok(Math.abs(s.m.seatCT-base.m.seatCT-25*n)<1e-5)
   assert.ok(Math.abs(s.m.bbHeight-305)<1e-6)
   assert.ok(Math.abs(s.m.wheelbase-(s.p.front.x-s.p.rear.x))<1e-5)
   assert.deepEqual(doc.drawing.tandem,step.drawing.tandem)
   assert.ok(!doc.drawing.family)
 }
 const [header,...rows]=chart.trim().split(/\r?\n/).map(line=>line.split(','))
 const at=label=>header.indexOf('"'+label+'"')
 for(const label of ['Top tube blank (mm)','Effective top (mm)','Standover (mm)']){
   assert.ok(at(label)>=0)
   assert.ok(rows.every(r=>r[at(label)]===''),label)
 }
 assert.ok(rows.some(r=>+r[at('Down tube blank (mm)')]>0))
 const chartTable=p.getByRole('table',{name:'Size chart'})
 assert.ok(await chartTable.getByText('—',{exact:true}).count()>=10)
 await ui.shot('step-through')
 await p.locator('.sr-tabs button').nth(3).press('Space')
 assert.equal(await p.locator('.sr-tabs button').nth(3).getAttribute('aria-pressed'),'true')
 assert.equal(await p.locator('.sr-main').getByRole('button',{name:'',exact:true}).count(),0)
 const name=field('Size name')
 await name.fill('Cruiser');await name.press('Escape')
 assert.equal(await name.inputValue(),'L')
 await name.fill('M');await name.press('Enter');await ready()
 assert.ok(await button('Save size as new bike').isDisabled())
 const valid=await dump()
 assert.ok(!valid.some(b=>b.name.endsWith(' · M')))
 assert.match(chart,/"M","Held"/)
 // An independent family and tandem study can coexist through all saves.
 await button('Geometry',p.locator('.sr-controls')).click()
 await button('Tandem layout').click()
 const rise=p.getByLabel('Stoker BB rise',{exact:true})
 await rise.fill('25 mm');await rise.press('Enter')
 const both=await save(()=>p.keyboard.press('Control+s'))
 assert.equal(both.drawing.tandem.rise,25)
 assert.equal(both.drawing.family.rows[3].label,'M')
 assert.deepEqual(both.design,step.design)
 await open(await call('new',{bike:'trail',patch:{g:{downPresent:false}}}))
 assert.equal(await p.locator('.sr-plot [data-member="dt"]').count(),0)
 await open(await call('new',{bike:'trail',patch:{forkBuild:{kind:'unicrown'}}}))
 assert.ok(await p.locator('.sr-plot [data-member="fb"]').first().evaluate(el=>el.points.length>2))
 assert.equal(await p.locator('.sr-plot [data-member="fbL"]').count(),0)
 assert.deepEqual(ui.errors,[])
 console.log('Size run · alternate front, rear, BB and saddle datums · override and reset · held size · ZIP round trip · inch edit')
}finally{await ui.close()}
