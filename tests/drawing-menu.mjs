// Headless renderer, synthetic projects and the stdio solver only.
import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
import {feedbackDesk} from './feedback-desk.mjs'

const ui=await renderer({width:1440,height:940,dir:'.test-output/drawing-menu'})
const {page:p,memory,call}=ui
const drawing=p.locator('#design-svg')
const main=drawing.locator('[data-drawing-main]')
const menu=p.locator('.drawingMenu[role=menu]')
const command=name=>menu.getByRole('menuitem',{name,exact:typeof name==='string'})
const field=name=>p.getByLabel(name,{exact:true})
const key=k=>p.keyboard.press(k)
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const load=async (doc,layers={})=>{
 await p.goto('about:blank')
 memory.launch={doc,path:''}
 memory.prefs={layers}
 await ui.load()
 await p.evaluate(()=>document.fonts.ready)
}
// Find a point actually painted by a part. A wheel's bounding-box center
// usually hits the hub, a dropout or the fork instead of the wheel.
const point=selector=>main.evaluate(async(root,selector)=>{
 // A new inspector can resize the drawing. Wait for the SVG transform to settle.
 const pose=()=>root.getScreenCTM().toString()
 let stable=0,previous=pose()
 for(let i=0;i<30&&stable<3;i++){
   await new Promise(requestAnimationFrame)
   const next=pose()
   stable=next===previous?stable+1:0
   previous=next
 }
 for(const el of root.querySelectorAll(selector)){
   const r=el.getBoundingClientRect()
   for(let i=1;i<40;i++)for(let j=1;j<40;j++){
     const x=Math.floor(r.left+(i*19%40)*r.width/40)
     const y=Math.floor(r.top+(j*19%40)*r.height/40)
     const node=document.elementFromPoint(x,y)
     if(node&&el.contains(node)&&node.closest('[data-part],[data-drawing-part],[data-caliper],[data-bag],[data-bottle],[data-row],[data-fitting],[data-control],[data-interface],[data-drawing-extra],[data-hood],[data-yoke-model]')===el)return {x,y}
   }
 }
 throw Error('No painted point for '+selector)
},selector)
const right=async selector=>{
 const {x,y}=await point(selector)
 await p.mouse.click(x,y,{button:'right'})
 await menu.waitFor()
}
const inside=async()=>{
 const box=await drawing.boundingBox(),m=await menu.boundingBox()
 assert.ok(m.x>=box.x&&m.y>=box.y&&m.x+m.width<=box.x+box.width&&m.y+m.height<=box.y+box.height,'Keep the menu inside the drawing')
 assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
}
const keyboard=async()=>{
 await drawing.focus()
 await key('Shift+F10')
 await menu.waitFor()
 assert.equal(await menu.getAttribute('aria-label'),'Bike drawing')
}
const edit=async(selector,name)=>{
 await right(selector)
 await command('Edit '+name).click()
 await menu.waitFor({state:'hidden'})
}
const hide=async selector=>{
 await right(selector)
 await command('Hide only this part').click()
 await main.locator(selector).first().waitFor({state:'hidden'})
}
const blank=async()=>{
 const b=await drawing.boundingBox()
 await p.mouse.click(b.x+58,b.y+103,{button:'right'})
 await menu.waitFor()
 assert.equal(await menu.getAttribute('aria-label'),'Bike drawing')
}
const save=async()=>{
 memory.saved=null
 await key('Control+s')
 for(let i=0;i<100&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.ok(memory.saved)
 return memory.saved
}
try{
 const doc=await call('new',{bike:'trail',patch:{
   bags:[{kind:'saddle'},{kind:'partial'}],
   mounts:[{tube:'st',offset:125,pitch:64,count:2,cargo:false},{tube:'dt',offset:225,pitch:64,count:2,cargo:true,base:25,length:180}],
   routes:[{tube:'tt',offset:100,kind:'port',length:24,width:8},{tube:'dt',offset:135,clock:133,service:'dropper',kind:'port',length:24,width:8}]
 }})
 await load(doc)
 await right('[data-bag="2"]')
 await inside()
 await ui.shot('bag-menu')
 await command('Edit bag').click()
 assert.equal(await field('Selected bag').inputValue(),'1')
 await button('Cancel',p.locator('.bagDialog')).click()
 await edit('[data-bottle="2"]','mount row')
 assert.equal(await field('Boss row').inputValue(),'1')
 await key('Escape')
 await edit('[data-fitting="2"]','fitting')
 assert.equal(await p.locator('.fittingMenu .current .fittingId').innerText(),'2')
 await key('Escape')

 await hide('[data-bag="2"]')
 assert.ok(await main.locator('[data-bag="1"]').isVisible())
 await hide('[data-part=front]')
 assert.ok(await main.locator('[data-part=rear]').isVisible())
 await right('[data-bag="1"]')
 await command('Choose a part').click()
 assert.equal(await command('Front wheel').count(),0)
 await command('Top tube').click()
 await command('Hide only this part').click()
 assert.ok(!await main.locator('[data-part=tt]').isVisible())
 assert.ok(await main.locator('[data-part=dt]').isVisible())
 const saved=await save()
 assert.deepEqual(saved.design,doc.design)
 assert.deepEqual(saved.drawing,doc.drawing)
 await blank()
 await command('Show hidden parts (3)').click()
 await command('Show Front wheel').click()
 assert.ok(await main.locator('[data-part=front]').isVisible())
 assert.ok(!await main.locator('[data-bag="2"]').isVisible())
 await blank()
 await command('Restore all parts').click()
 assert.ok(await main.locator('[data-bag="2"]').isVisible())
 assert.ok(await main.locator('[data-part=tt]').isVisible())
 await hide('[data-part=rear]')
 await right('[data-part=front]')
 await command('Hide Wheels layer').click()
 await blank()
 await command('Show hidden parts (1)').click()
 assert.match(await menu.innerText(),/Its layer is still hidden/)
 await command('Restore all parts').click()
 assert.equal(await main.locator('[data-part=rear],[data-part=front]').count(),0)
 await blank()
 await command(/Show hidden layers/).click()
 await command('Show Wheels layer').click()
 assert.equal(await main.locator('[data-part=rear],[data-part=front]').count(),2)
 await hide('[data-drawing-part=saddle]')
 assert.ok(await main.locator('[data-drawing-only=post]').first().isVisible())
 await blank()
 await command('Show hidden parts (1)').click()
 await command('Show Saddle').click()
 await right('[data-part=post]')
 await command('Hide only this part').click()
 assert.ok(!await main.locator('[data-drawing-only=post]').first().isVisible())
 assert.ok(await main.locator('[data-drawing-part=saddle]').first().isVisible())
 await hide('[data-bag="2"]')
 // Reusing row 2 after a change must never inherit a stale visibility flag.
 await field('Reach').fill('447')
 await field('Reach').press('Enter')
 await main.locator('[data-bag="2"]').waitFor()
 assert.ok(await main.locator('[data-drawing-only=post]').first().isVisible())
 await hide('[data-bag="1"]')
 await load({...doc,design:{...doc.design,bags:doc.design.bags.slice().reverse()}})
 assert.ok(await main.locator('[data-bag="1"]').isVisible())
 await load(doc)

 await edit('[data-part=tt]','top tube')
 assert.equal(await field('Tube to edit').inputValue(),'tt')
 const dt=await point('[data-part=dt]')
 await p.mouse.click(dt.x,dt.y)
 assert.equal(await field('Tube to edit').inputValue(),'dt')
 for(const [selector,name,topic] of [
   ['[data-part=post]','seatpost','Seatpost'],['[data-drawing-part=saddle]','saddle','Saddle'],
   ['[data-part=bar]','cockpit','Cockpit'],['[data-drawing-part=headset]','headset','Headset'],
   ['[data-part=fork]','fork','Fork'],['[data-caliper=front]','brakes','Brakes'],
   ['[data-part=drive]','drivetrain','Drivetrain']
 ]){
   await edit(selector,name)
   assert.equal(await field('Component group').inputValue(),topic)
 }
 await right('[data-part=bar]')
 await command('Hide only this part').click()
 assert.ok(!await main.locator('[data-drawing-only=bar]').first().isVisible())
 assert.ok(await main.locator('[data-drawing-part=stem]').isVisible())
 await hide('[data-drawing-part=rear-gears]')
 assert.ok(await main.locator('[data-part=drive]').isVisible())
 await hide('[data-caliper=front]')
 await hide('[data-part=fork]')
 await blank()
 await command('Show hidden parts (4)').click()
 assert.match(await menu.innerText(),/Fork is still hidden/)
 await command('Restore all parts').click()
 assert.ok(await main.locator('[data-caliper=front]').isVisible())
 for(const end of ['front','rear']){
   await edit('[data-part='+end+']',end+' wheel')
   assert.equal(await field('Edit wheel').locator('[aria-pressed=true]').innerText(),end==='front'?'Front':'Rear')
 }
 await right('[data-part=front]')
 await command('Hide Wheels layer').click()
 assert.equal(await main.locator('[data-part=front],[data-part=rear]').count(),0)
 await keyboard()
 await key('End')
 await key('ArrowRight')
 await command('Show Wheels layer').click()
 assert.equal(await main.locator('[data-part=front],[data-part=rear]').count(),2)
 await keyboard()
 await key('ArrowRight')
 await command('Top tube').click()
 await key('ArrowDown')
 assert.ok(await command('Hide only this part').evaluate(el=>el===document.activeElement))
 await key('ArrowDown')
 assert.equal(await command('Hide Frame layer').evaluate(el=>el===document.activeElement),true)
 await key('Escape')
 assert.ok(await drawing.evaluate(el=>el===document.activeElement))
 assert.equal(await menu.count(),0)
 assert.deepEqual((await save()).design,doc.design)

 // Right-click and Escape must leave the first measurement anchor intact.
 const box=await drawing.boundingBox()
 await key('m')
 await p.mouse.click(box.x+72,box.y+110)
 await right('[data-part=tt]')
 await key('Escape')
 assert.match(await p.locator('.canvasnote').innerText(),/Pick the next point/)
 await p.mouse.click(box.x+161,box.y+150)
 await key('Escape')
 assert.equal(await drawing.locator('[data-mark]').count(),1)
 const before=await main.evaluate(el=>{const {e,f}=el.getScreenCTM();return {x:e,y:f}})
 await p.mouse.move(box.x+70,box.y+190)
 await p.mouse.down({button:'middle'})
 await p.mouse.move(box.x+110,box.y+222,{steps:6})
 await p.mouse.up({button:'middle'})
 await p.waitForFunction(({x,y})=>{
   const {e,f}=document.querySelector('#design-svg [data-drawing-main]').getScreenCTM()
   return Math.abs(e-x-40)<1&&Math.abs(f-y-32)<1
 },before)

 await p.setViewportSize({width:1024,height:640})
 await p.waitForTimeout(180)
 const small=await drawing.boundingBox()
 for(const x of [small.x+5,small.x+small.width-5])for(const y of [small.y+6,small.y+small.height-6]){
   await p.mouse.click(x,y,{button:'right'})
   await menu.waitFor()
   await inside()
   await command('Choose a part').click()
   await inside()
   await key('Escape')
 }
 await keyboard()
 await p.mouse.click(small.x+6,small.y+6)
 assert.equal(await menu.count(),0)
 await keyboard()
 await button('Geometry',p.locator('.rail')).click()
 assert.equal(await menu.count(),0)
 await p.setViewportSize({width:1440,height:940})
 await edit('[data-part=ss]','seatstay')
 assert.equal(await button('Seatstays').getAttribute('aria-pressed'),'true')
 const locked=await call('ride_setup',{doc,action:'lock'})
 await load(locked)
 await right('[data-part=tt]')
 assert.match(await menu.innerText(),/Frame locked/)
 await command('View top tube').click()
 assert.equal(await field('Tube to edit').inputValue(),'tt')
 await right('[data-part=tt]')
 await command('Hide Frame layer').click()
 assert.equal(await main.locator('[data-part=tt]').count(),0)
 await keyboard()
 await command(/Show hidden layers/).click()
 await command('Show Frame layer').click()
 assert.deepEqual((await save()).design,locked.design)
 assert.equal(memory.saved.setups.locked,true)

 await load(await call('new',{bike:'trail',patch:{linkage:{layout:'six'}}}))
 await edit('[data-part=linkage]','suspension linkage')
 await field('Suspension side view').first().waitFor()
 let hardware=await call('new',{bike:'trail',patch:{g:{enableSSBridge:true,fenders:true,rearRack:true},forkBuild:{}}})
 hardware=await call('update',{doc:hardware,patch:{framePart:{slot:'yoke',id:'strato-mtb-bsa'}}})
 hardware=await call('update',{doc:hardware,patch:{framePart:{slot:'dropout',id:'ds1001',insert:'DR4137/DR4027'}}})
 await load(hardware,{drive:false})
 await edit('[data-hood=joined]','dropouts')
 assert.equal(await button('Dropouts',field('Frame design')).getAttribute('aria-pressed'),'true')
 await edit('[data-yoke-model]','yoke')
 assert.equal(await button('Yokes',field('Frame design')).getAttribute('aria-pressed'),'true')
 await hide('[data-drawing-extra=rear-rack]')
 assert.ok(await main.locator('[data-drawing-extra=rear-fender]').isVisible())
 await edit('[data-drawing-extra=rear-fender]','cargo')
 assert.equal(await field('Component group').inputValue(),'Cargo')
 await edit('[data-drawing-part=sbr]','seatstay bridge')
 assert.equal(await field('Tube to edit').inputValue(),'sbr')
 await edit('[data-part=fb]','custom fork')
 await field('Crown construction').waitFor()

 // Cable paths pass ordinary input through to the geometry beneath them.
 await load(doc,{cables:true})
 const cable=await main.locator('[data-run=frontBrake] > path').first().evaluate(el=>{
   if(getComputedStyle(el).pointerEvents!=='none')throw Error('Cable intercepted pointer input')
   const point=el.getPointAtLength(el.getTotalLength()*.53).matrixTransform(el.getScreenCTM())
   return {x:Math.round(point.x),y:Math.round(point.y)}
 })
 await p.mouse.click(cable.x,cable.y,{button:'right'})
 await command('Choose a part').click()
 await command('Cable · Front brake').click()
 await command('Hide only this part').click()
 assert.ok(!await main.locator('[data-run=frontBrake]').isVisible())
 assert.ok(await main.locator('[data-run=brake]').isVisible())
 await blank()
 await command('Restore all parts').click()
 await p.mouse.click(cable.x,cable.y,{button:'right'})
 await command('Edit cable routing').click()
 await p.locator('.cableStudio').waitFor()
 assert.equal(await p.locator('.cableStudio [data-service=frontBrake]').getAttribute('aria-pressed'),'true')
 await load(doc,{dims:true})
 const tag=p.locator('.dimensions .dimtag').filter({has:p.locator('title',{hasText:/^Reach$/i})}).first()
 await tag.locator('text').click()
 const quick=p.locator('.quickfield input')
 await quick.fill('445.39')
 const bounds=await drawing.boundingBox()
 await p.mouse.click(bounds.x+55,bounds.y+117)
 await p.waitForFunction(()=>document.querySelector('.dimensions .dimtag text')?.textContent==='445.39')
 assert.equal(Number(await field('Reach').inputValue()),445.39)
 await field('Reach').fill('448.38')
 await right('[data-part=tt]')
 await p.waitForFunction(()=>document.querySelector('.dimensions .dimtag text')?.textContent==='448.38')
 assert.ok(await command('Edit top tube').isVisible())
 await key('Escape')
 const desk=feedbackDesk(ui),prior=memory.onFeedback
 let included=0
 memory.onFeedback=async (cmd,args)=>{
    if(cmd==='feedbackCapture'&&await menu.isVisible())included++
    return prior(cmd,args)
 }
 for(const source of ['hotkey','toolbar']){
    await right('[data-bag="2"]')
    if(source==='toolbar')await button('Feedback',p.locator('.status')).click()
    else await key('Control+Shift+k')
    await p.locator('.fbSnip canvas').waitFor()
    await key('Escape')
    await p.locator('.fbModal').waitFor({state:'detached'})
 }
 assert.equal(included,2)
 assert.equal(desk.local.size,0)
 assert.deepEqual(ui.errors,[])
 console.log('Drawing menu navigation, layer recovery, input and frame locks passed.')
}finally{await ui.close()}
