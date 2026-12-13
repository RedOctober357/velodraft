// Real compiled interface and Rust solver. Browser calls to native file
// dialogs use isolated in-memory documents and a local artifact directory.
import {renderer} from './renderer.mjs'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {PDFDocument,PDFName} from 'pdf-lib'
const ui=await renderer({width:1366,height:850,dir:'.test-output/build'})
const {page:p,memory,call}=ui
const wait=(ms=140)=>p.waitForTimeout(ms)
const click=(name,parent=p)=>parent.getByRole('button',{name,exact:true}).click()
const value=(name,parent=p)=>parent.getByLabel(name,{exact:true})
const dialog=p.getByRole('dialog')
const open=async(patch={},name='Trail practice',over={})=>{
 memory.open={doc:{...await call('new',{bike:'trail',name,patch}),...over},path:'',source:name+'.velo'}
 await p.keyboard.press('Control+o');await wait(525)
}
const fits=async el=>assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+2),await el.getAttribute('class')+' has horizontal overflow')
const choose=(name,id,parent=p)=>value(name,parent).selectOption(id)
const set=async(name,n,parent=p)=>{
 const el=value(name,parent)
 await el.fill(String(n));await el.press('Enter');await wait()
}
const poll=async(fn,title)=>{
 for(let n=0;n<120;n++){if(await fn())return;await wait(70)}
 throw Error('Timed out waiting for '+title)
}
const save=async()=>{
 memory.saved=null
 await p.keyboard.press('Control+s')
 await poll(()=>memory.saved,'save')
 return memory.saved
}
const run=async(name,test)=>{
 if(process.argv[2]&&!name.includes(process.argv[2]))return
 await p.goto('about:blank')
 for(const k of ['prefs','launch','open','saved','history','lastSave','proposal','draft','projects','cards','workshop','previousShop','guide','example','slider','exercises','openedGuide'])delete memory[k]
 await ui.load()
 try{
   await test()
   assert.deepEqual(ui.errors,[])
   console.log('PASS',name)
 }catch(e){
   await ui.shot('failure')
   throw e
 }
}
const output=async(name)=>{
 const count=memory.exports.length
 await click(name)
 await poll(()=>memory.exports.length>count,name)
 return readFile(memory.exports.at(-1))
}
try{
 await run('Pairs · independent inspection, full-frame trial, print, cancel and undo',async()=>{
   await open({g:{csRoot:34,ssRoot:15}},'Joint practice')
   await click('Notching');await choose('Notch tube','cs')
   await click('Review pair',p.locator('.heldEnd'))
   const pair=dialog.locator('.pairInspect')
   await pair.locator('svg').waitFor()
   const info=await pair.innerText()
   assert.match(info,/Past receiver face/);assert.match(info,/Closed/)
   assert.match(info,/Dropout datum/);assert.match(info,/BB shell/)
   assert.equal(await pair.locator('.pairEnd').count(),4)
   await fits(pair);await wait(1900);await ui.shot('review-pair')
   const pdf=await PDFDocument.load(await output('Pair PDF'))
   assert.ok(pdf.getPageCount()>=1)
   await click('Inspect B →',pair.locator('.jointTable').nth(1))
   await dialog.locator('.jointMaps').waitFor()
   await click('Review pair',dialog);await click('Cancel',dialog)
   assert.equal((await save()).design.g.csRoot,34)
   await click('Stays');await click('Joints');await click('Review pair')
   await pair.locator('svg').waitFor()
   await click('Apply to both stays',dialog)
   assert.equal((await save()).design.g.csRoot,22.5)
   await p.keyboard.press('Control+z');assert.equal((await save()).design.g.csRoot,34)
 })
 await run('Pairs · bridge hold and no guessed dropout contour',async()=>{
   await open({g:{enableCSBridge:true,bridgeCSMode:'run',bridgeCS:800}},'Bridge practice')
   await click('Stays');await click('Joints');await click('Review pair')
   const pair=dialog.locator('.pairInspect')
   await pair.getByText(/Bridge on hold/).first().waitFor()
   assert.equal(await pair.getByText('No cut modeled').count(),2)
   assert.equal(await pair.getByText(/Seatstay bridge/).count(),0)
   await click('Custom',dialog);await set('From center plane',22,dialog)
   await pair.locator('svg').waitFor()
   assert.ok(await dialog.getByRole('button',{name:/Apply to/}).isDisabled())
   await output('Pair PDF')
   await click('Cancel',dialog)
 })
}finally{await ui.close()}
