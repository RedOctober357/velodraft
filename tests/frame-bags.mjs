// Only a disposable project in the headless test renderer is edited here.
import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
const screen={width:1536,height:944}
const ui=await renderer({kernel:true,...screen,dir:'.test-output/frame-bags'})
const {page:p,memory,call}=ui
p.setDefaultTimeout(9000)
const rail=p.locator('.rail')
const box=p.getByRole('region',{name:'Frame Bags',exact:true})
const btn=(name,parent=box)=>parent.getByRole('button',{name,exact:true})
const input=name=>box.getByLabel(name,{exact:true})
const busy=()=>box.locator('.bagDrawing[aria-busy=false]').waitFor()
const tab=async name=>{await box.getByRole('tab',{name,exact:true}).click();await busy()}
const press=async name=>{await btn(name).click();await busy()}
const fill=async (name,value)=>{
 const b=input(name)
 await b.fill(String(value))
 await b.press('Enter')
 await busy()
}
const custom={kind:'handlebar',name:'Summit',width:110,gap:45,points:[
 {x:-156,y:32,r:17},{x:-140,y:-105,r:16},{x:140,y:-105,r:16},{x:156,y:32,r:17},
 {x:44,y:32,r:8},{x:30,y:16,r:7},{x:-30,y:16,r:7},{x:-44,y:32,r:8}
],finish:{face:{name:'Ripstop nylon',gsm:110,color:'#336864'},edge:{name:'Cordura',gsm:210,color:'#27444C'},
   reinforcement:{name:'Nylon',gsm:240,color:'#556877'},trim:'#19384B',zip:'#F0AC50',patchArea:80,
   piping:{diameter:5,color:'#DB8723'}}}
const load=async bags=>{
 await p.goto('about:blank')
 memory.prefs={compactRail:false,unit:'mm',digits:2}
 memory.launch={doc:await call('new',{bike:'trail',patch:{bags}}),path:''}
 await ui.load()
 await btn('Frame Bags',rail).click()
 await busy()
}
const point=loc=>loc.evaluate(el=>{
 const t=new DOMPoint().matrixTransform(el.getScreenCTM())
 return [t.x,t.y]
})
const drag=async(locator,dx,dy,cancel=false)=>{
 const [x,y]=await point(box.locator(locator))
 await p.mouse.move(x,y)
 await p.mouse.down()
 await p.mouse.move(x+dx,y+dy,{steps:6})
 if(cancel)await p.keyboard.press('Escape')
 await p.mouse.up()
 await busy()
}
const markers=()=>box.locator('[data-bag-tie]').evaluateAll(nodes=>nodes.map(n=>+n.getAttribute('data-station')))
const capture=async name=>{await p.mouse.move(5,3);await p.waitForTimeout(300);await ui.shot(name)}
const save=async()=>{
 memory.saved=undefined
 await p.keyboard.press('Control+s')
 await btn('Apply & save').click()
 for(let n=0;!memory.saved&&n<180;n++)await p.waitForTimeout(50)
 assert.ok(memory.saved)
 return call('read',{text:JSON.stringify(memory.saved)})
}
try {
 await load([custom,{kind:'partial',name:'Ridge'}])
 await tab('Side profile')
 await press('Sloped lid')
 await box.locator('[data-side-level="2"]').first().waitFor()
 await capture('side')
 const corner='[data-side-level="2"][data-side-edge="front"]'
 const initial=await point(box.locator(corner))
 await drag(corner,29,0,true)
 assert.deepEqual(await point(box.locator(corner)),initial)
 await drag(corner,28,0)
 const final=await point(box.locator(corner))
 assert.ok(Math.abs(final[0]-initial[0]-28)<1)
 await press('Undo bag edit')
 assert.deepEqual(await point(box.locator(corner)),initial)
 await press('Redo bag edit')
 await press('Add level')
 assert.equal(await box.locator('[data-side-level]').count(),8)
 await press('Remove level')
 await press('3D')
 await box.locator('canvas').first().waitFor()
 await capture('three-quarter')
 await tab('Shape')
 await capture('front')
 await btn('Export',p.locator('.topbar')).click()
 await busy()
 assert.equal(await box.getByRole('tab',{name:'Export',exact:true}).getAttribute('aria-selected'),'true')
 await press('Single file')
 await input('Bag file format').selectOption('dxf')
 await press('Side profile')
 assert.equal(await btn('Side profile').getAttribute('aria-pressed'),'true')
 await tab('Side profile')
 await fill('Rear inset',12)
 await input('Nominal depth').fill('125')
 const doc=await save()
 const q=doc.design.bags[0]
 assert.equal(q.width,125)
 assert.equal(doc.version,14)
 assert.equal(q.sideProfile.length,3)
 assert.ok(q.sideProfile.some(s=>Math.abs(s.back-12/110)<.0001))
 assert.equal(q.finish.piping.diameter,5)
 console.log('PASS shaped bar bag preview, undo, redo, side DXF, active-field Ctrl+S and round trip')
 const group={tube:'tt',at:125,pitch:106,count:3,width:16,kind:'wrap',below:true,color:'#444444'}
 await load([{kind:'partial',attachments:[group]}])
 await tab('Attachments')
 assert.deepEqual(await markers(),[125,231,337])
 const m='[data-bag-tie="1"][data-strap="2"]'
 await drag(m,-23,7,true)
 assert.deepEqual(await markers(),[125,231,337])
 await drag(m,-23,7)
 const split=await markers()
 assert.ok(split[1]<231)
 assert.deepEqual([split[0],split[2]],[125,337])
 assert.equal(await input('Attachment group').locator('option').count(),3)
 await press('Focus bag')
 await capture('individual-strap')
 await press('Whole bike')
 await press('Undo bag edit')
 await press('Whole group')
 await drag(m,26,-9)
 const together=await markers()
 assert.equal(together.length,3)
 for(const [i,v] of together.entries())assert.ok(Math.abs(v-together[0]-i*106)<1e-7)
 assert.ok(together[0]>125)
 await press('Use suggestions')
 const auto=await markers()
 assert.ok(auto.length>1)
 await drag('[data-bag-tie="1"][data-strap="1"]',-18,6)
 assert.notDeepEqual(await markers(),auto)
 assert.deepEqual((await markers()).slice(1),auto.slice(1))
 console.log('PASS direct positioning of a suggested strap, one from a group and grouped movement')
 // Click a nearly horizontal and nearly vertical edge on the bar panel.
 await load([])
 await press('Draw handlebar bag')
 const click=async(x,y,free=false)=>{
    const at=await box.locator('[data-bag-coordinates]').evaluate((el,[x,y])=>{
       const p=new DOMPoint(x,y).matrixTransform(el.getScreenCTM())
       return [p.x,p.y]
    },[x,y])
    if(free)await p.keyboard.down('Alt')
    await p.mouse.move(...at)
    await p.mouse.click(...at)
    if(free)await p.keyboard.up('Alt')
    await busy()
 }
 await click(-120,24)
 await click(100,26)
 await click(98,-80)
 await click(-110,-78,true)
 const handle=j=>box.locator('[data-bag-point="'+j+'"]')
 const pts=await Promise.all([0,1,2,3].map(i=>point(handle(i))))
 assert.equal(pts[0][1],pts[1][1])
 assert.equal(pts[1][0],pts[2][0])
 assert.ok(Math.abs(pts[2][1]-pts[3][1])>1)
 await handle(0).click()
 await busy()
 await box.locator('summary').filter({hasText:'Make symmetrical'}).click()
 await press('Copy left to right')
 await press('Undo bag edit')
 await btn('Geometry',rail).click()
 await btn('Keep editing').click()
 await busy()
 assert.equal(await box.locator('[data-bag-point]').count(),4)
 await btn('Geometry',rail).click()
 await btn('Apply & continue').click()
 await box.waitFor({state:'detached'})
 await btn('Frame Bags',rail).click()
 await busy()
 assert.equal(await box.locator('[data-bag-point]').count(),4)
 console.log('PASS horizontal and vertical snap, Alt bypass, symmetry copy and nonmodal navigation')
 // A mirrored pair must never collapse into a single point at the stem.
 await load([{kind:'handlebar',points:[{x:-100,y:-120},{x:100,y:-120},{x:100,y:30},{x:-100,y:30}]}])
 const [left,right]=await Promise.all([point(handle(0)),point(handle(1))])
 await drag('[data-bag-point="0"]',(right[0]-left[0])/2,0)
 assert.ok((await point(handle(1)))[0]>(await point(handle(0)))[0])
 assert.equal(await box.getByRole('switch',{name:/Keep symmetry/}).getAttribute('aria-checked'),'true')
 assert.ok(await btn('Apply bags').isEnabled())
 console.log('PASS stem snap leaves separate mirrored corners and a usable panel')
 await load([{kind:'bar',attachments:[{...group,tube:'bar',below:false,at:-153.125,pitch:50}]}])
 await tab('Attachments')
 const [x,y]=await point(box.locator(m))
 await p.mouse.move(x,y)
 await p.mouse.down()
 await p.mouse.move(x+20,y)
 await p.mouse.move(x,y)
 await p.mouse.up()
 await busy()
 assert.deepEqual(await markers(),[-153.125,-103.125,-53.125])
 assert.equal(await input('Attachment group').locator('option').count(),1)
 console.log('PASS returning to the original position preserves the exact group')
 await load([{kind:'bar'}])
 await tab('Attachments')
 assert.equal((await markers()).length,2)
 const positions=[]
 for(let j=0;j<6;j++){
    if(await btn('Add').isDisabled())break
    await press('Add')
    positions.push((await markers()).at(-1))
 }
 assert.ok(positions.length>=4)
 positions.slice(1).forEach((v,i)=>assert.ok(v*positions[i]<0,'alternating bar positions'))
 await press('Clear attachments')
 await input('New attachment').selectOption('lace')
 await fill('New loops',2.5)
 await press('Add')
 assert.equal((await markers()).length,3)
 await press('Clear attachments')
 await fill('New loops',5)
 await press('Add')
 await press('Add')
 const loops=await markers()
 assert.equal(loops.length,10)
 assert.ok(loops.every(s=>Math.abs(s)<=204))
 assert.ok(Math.abs(loops[0]+loops.at(-1))<1e-6)
 for(let i=0;i<12&&await btn('Add').isEnabled();i++)await press('Add')
 assert.equal((await markers()).length,10,'a third run must not weave through the first two')
 assert.equal(await box.locator('[data-roll-lacing]').count(),10)
 assert.ok(await btn('Add').isDisabled())
 assert.match(await box.locator('.bagFast').innerText(),/won’t fit|[Nn]o clear space/)
 await capture('lacing')
 await fill('New loops',2)
 await fill('First position',267)
 assert.match(await box.locator('.bagFast').innerText(),/controls|won’t fit|[Nn]o clear space/)
 await press('Undo bag edit')
 await p.goto('about:blank')
 memory.launch={doc:await call('new',{bike:'trail',patch:{bags:[{kind:'top',name:'Before'}]}}),path:''}
 await ui.load()
 memory.solveDelay=600
 await p.getByLabel('Reach',{exact:true}).fill('448.38')
 await btn('Frame Bags',rail).click()
 await input('Bag name').fill('After')
 memory.solveDelay=0
 await busy()
 await p.evaluate(()=>{
    const old=window.testBridge
    window.testBridge=(cmd,args)=>{
       if(cmd==='update'&&args.patch?.bags)return new Promise(ok=>{window.releaseBags=()=>ok(old(cmd,args))})
       return old(cmd,args)
    }
 })
 await btn('Apply bags').click()
 await p.waitForFunction(()=>!!window.releaseBags)
 assert.equal(await p.locator('.bagDialog[inert]').count(),1)
 await p.keyboard.press('Control+z')
 await p.evaluate(()=>window.releaseBags())
 await p.locator('.bagDialog').waitFor({state:'detached'})
 memory.saved=undefined
 await p.keyboard.press('Control+s')
 for(let n=0;!memory.saved&&n<180;n++)await p.waitForTimeout(50)
 assert.equal(memory.saved?.design.g.reach,448.38)
 assert.equal(memory.saved?.design.bags[0].name,'After')
 console.log('PASS pending Geometry field and bag edit both survive delayed apply and an undo shortcut')
 assert.deepEqual(ui.errors,[])
 console.log('PASS alternating bar attachments, full lacing pattern, automatic stop and manual control warnings')
} catch(e) {
 await ui.shot('error')
 throw e
} finally {await ui.close()}
