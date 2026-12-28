// Only a disposable project in the headless test renderer is edited here.
import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
const screen={width:1536,height:944}
const ui=await renderer({...screen,dir:'.test-output/attachment-editor'})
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

const panel={kind:'custom',name:'High trail',width:55,points:[{x:-55,y:364},{x:335,y:530},{x:332,y:493},{x:45,y:165}]}
const wrap=at=>({tube:'tt',at,pitch:80,count:1,width:16,kind:'wrap',below:true,color:'#415365'})
const show=async bag=>{await load([bag]);await tab('Attachments')}
const spacing=positions=>{
 const sorted=[...positions].sort((a,b)=>a-b)
 for(let i=1;i<sorted.length;i++)assert.ok(sorted[i]-sorted[i-1]>=16-1e-6,positions.join(', '))
}
const dragOnto=async (row,other)=>{
 const dot=i=>box.locator('[data-bag-tie="'+i+'"][data-strap="1"]')
 await p.mouse.move(...await point(dot(row)))
 await p.mouse.down()
 await p.mouse.move(...await point(dot(other)),{steps:7})
 await p.mouse.up()
 await busy()
}
try{
 await show(panel)
 const suggested=await markers()
 assert.equal(suggested.length,2)
 assert.equal(await input('Add to').inputValue(),'tt')
 let added=0
 while(await btn('Add').isEnabled()&&added<32){
   const before=await markers()
   await press('Add')
   const after=await markers()
   assert.deepEqual(after.slice(0,-1),before)
   assert.equal(after.length,before.length+1)
   spacing(after)
   if(++added===3)await capture('attachment-spacing')
 }
 assert.ok(added>=8&&added<31)
 assert.ok(await btn('Add').isDisabled())
 assert.match(await box.locator('.bagFast').innerText(),/No clear space on Top tube/)
 const full=await markers()
 await input('Add to').selectOption('dt')
 await press('Add')
 assert.equal(await input('Support').inputValue(),'dt')
 assert.deepEqual((await markers()).slice(0,-1),full)
 await press('Undo bag edit')
 assert.deepEqual(await markers(),full)
 console.log('PASS',added,'repeated Add actions, full top tube, switch to down tube and undo')

 await show({...panel,attachments:[wrap(140),wrap(260)]})
 await fill('First position',260)
 assert.match(await box.locator('.bagFast').innerText(),/Kept the previous values/)
 assert.equal(+await input('First position').inputValue(),140)
 assert.deepEqual(await markers(),[140,260])
 await dragOnto(1,2)
 const dragged=await markers()
 assert.equal(dragged[1],260)
 assert.ok(Math.abs(Math.abs(dragged[0]-260)-16)<1e-6,dragged.join(', '))
 await press('Undo bag edit')
 assert.deepEqual(await markers(),[140,260])
 await fill('Straps',2)
 assert.deepEqual(await markers(),[140,220,260])
 await fill('Spacing',12)
 assert.equal(+await input('Spacing').inputValue(),80)
 assert.deepEqual(await markers(),[140,220,260])
 await fill('Strap width',72)
 assert.equal(+await input('Strap width').inputValue(),16)
 assert.deepEqual(await markers(),[140,220,260])
 console.log('PASS occupied numeric destination, drag to nearest edge, repeated pitch and width checks')

 await show({...panel,attachments:[wrap(140),wrap(140)]})
 assert.deepEqual(await markers(),[140,140])
 await input('Attachment group').selectOption('1')
 const repair=box.getByRole('button',{name:/Move to open space/})
 await repair.waitFor()
 await capture('attachment-repair')
 await repair.click()
 await busy()
 const fixed=await markers()
 spacing(fixed)
 assert.equal(fixed[0],140)
 assert.ok(await repair.isHidden())
 await press('Undo bag edit')
 assert.deepEqual(await markers(),[140,140])
 await press('Redo bag edit')
 assert.deepEqual(await markers(),fixed)
 const saved=await save()
 await show(saved.design.bags[0])
 assert.deepEqual(await markers(),fixed)
 assert.ok(await repair.isHidden())
 console.log('PASS older stacked rows preserved until requested, repair, undo, redo, save and reopen')

 await show({...panel,attachments:[{...wrap(100),kind:'lace',count:6,pitch:44,width:3}]})
 await fill('First position',110)
 await press('Add')
 const laced=await markers()
 assert.deepEqual(laced.slice(0,6),[110,154,198,242,286,330])
 assert.ok(laced[6]>339||laced[6]<101)
 await fill('First position',220)
 assert.deepEqual(await markers(),laced)
 assert.ok(!ui.errors.length,JSON.stringify(ui.errors))
 console.log('PASS lacing reserves the full run between loops')

 // A second bag with a fixed row owns its strap, even on the opposite face.
 const board=async bags=>{await load(bags);await tab('Attachments')}
 const other={kind:'top',name:'Spare',attachments:[{...wrap(200),below:false,width:40}]}
 await board([{...panel,attachments:[wrap(120)]},other])
 await fill('First position',200)
 assert.deepEqual(await markers(),[120])
 await press('Add')
 const next=await markers()
 assert.ok(Math.abs(next[1]-200)>=28-1e-6)
 await input('Support').selectOption('dt')
 await busy()
 assert.equal(await input('Support').inputValue(),'dt')
 await fill('First position',200)
 assert.equal(+await input('First position').inputValue(),200)
 await board([{...panel,attachments:[wrap(120)]},{...other,enabled:false}])
 await fill('First position',200)
 assert.deepEqual(await markers(),[200])
 console.log('PASS other bag blocks both tube faces and releases the position when disabled')

 const blade={kind:'fork',name:'Tool bag',side:'both',angle:22,
   points:[{x:-66,y:88},{x:64,y:88},{x:64,y:328},{x:-66,y:328}],attachments:[]}
 const leg=(side,at)=>({...blade,side,name:'Spare '+side,attachments:[{...wrap(at),below:false,tube:'fork'}]})
 await board([blade,leg('right',171),leg('left',211)])
 await press('Add')
 const pair=await markers()
 assert.equal(pair.length,1)
 for(const at of [171,211]){
   assert.ok(Math.abs(pair[0]-at)>=16-1e-6)
   await fill('First position',at)
   assert.deepEqual(await markers(),pair)
 }
 await board([{...blade,side:'right'},leg('left',211)])
 await press('Add')
 await fill('First position',211)
 assert.deepEqual(await markers(),[211])
 console.log('PASS paired fork checks both blades, a single bag frees the other side')

 const rail={...wrap(245),kind:'cage',count:3,width:62,pitch:64,tube:'dt',below:false}
 await board([{...panel,attachments:[rail]},{kind:'partial',attachments:[{...wrap(277),tube:'dt'}]}])
 assert.ok(await btn('Insert Bottle Bosses').isDisabled())
 assert.ok(await box.getByRole('button',{name:/Move to open space/}).isHidden())
 await fill('First position',340)
 assert.ok(await btn('Insert Bottle Bosses').isEnabled())
 console.log('PASS existing plate interference blocks boss insertion until explicitly moved')
 assert.deepEqual(ui.errors,[])
}finally{await ui.close()}
