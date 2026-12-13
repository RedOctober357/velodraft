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
 await run('Measurements · repeated offcuts, check sample, setup limits, retirement and backup',async()=>{
   await open({tubes:{cs:{h:16,w:16,h2:16,w2:16,wa:.8,wb:.8,wall:.8}}},'Calibration practice')
   await click('Build tools')
   await poll(async()=>await value('Bend plane on blank').inputValue()==='90','first bend clock')
   await set('Pointer mark',101);await set('Measured lead',100)
   const read=async(load,release)=>{
     await set('Loaded angle',load);await set('Released angle',release);await set('Released CLR',115)
     await click('Record offcut');await wait()
   }
   await read(3.2,2);await read(5.4,4)
   await dialog.getByText(/Set angle = released angle/).waitFor()
   const use=dialog.getByRole('button',{name:'Save and link bend',exact:true})
   assert.ok(await use.isDisabled())
   await set('Wall',.9);assert.equal(await dialog.getByText(/Set angle = released angle/).count(),0)
   await set('Wall',.8);await click('Fresh check',dialog);await read(4.3,3)
   await dialog.getByText(/held out of fit/).waitFor()
   await dialog.getByLabel(/I compared/).check()
   assert.ok(await use.isEnabled(),await dialog.locator('.deskMain').innerText())
   await fits(dialog.locator('.deskMain'));await ui.shot('calibration')
   await use.click();await wait(850)
   const die=memory.prefs.shop.dies[0]
   assert.equal(die.percent,10);assert.equal(die.adjust,1);assert.equal(die.comp,1)
   assert.equal(die.window.plane,90)
   assert.equal(memory.prefs.book.calibrations[0].samples.length,3)
   await click('Done',dialog)
   const changed=await save()
   assert.equal(changed.design.tubes.cs.bends[0].die,die.id)
   assert.ok(!changed.book&&!changed.design.book)
   await click('Build tools');await click('Shop backups',dialog)
   assert.ok(!JSON.parse(await output('Save backup')).book)
   await dialog.getByLabel(/Include private shop records/).check()
   const backup=JSON.parse(await output('Save backup'))
   assert.equal(backup.book.bends.length,3)
   await call('check_workshop',backup)
   const bad=structuredClone(backup)
   bad.book.bends[0].loaded=-1
   await assert.rejects(call('check_workshop',bad))
   await p.keyboard.press('Escape');await wait()
   if(await dialog.isVisible())await p.keyboard.press('Escape')
   await click('Build tools');await dialog.getByLabel('All setups').check()
   await click('Retire offcut 3.2°',dialog);await click('Confirm retirement',dialog);await wait(720)
   assert.ok(memory.prefs.shop.dies.find(d=>d.id===die.id).window.retired)
   assert.ok(memory.prefs.book.bends.at(-1).retired)
   memory.workshop=backup
   await click('Shop backups',dialog);await click('Open backup',dialog);await click('Restore this backup',dialog);await wait(820)
   assert.ok(!memory.prefs.book.bends.at(-1).retired)
   assert.equal(memory.prefs.book.calibrations[0].profile.id,die.id)
 })
 await run('Measurements · matched finish, mismatched hardware, manual subtotal and undo',async()=>{
   await open()
   await click('Build tools');await click('Scale log')
   await set('Scale reading',2100);await click('Record weight')
   await value('Hanger',dialog).check();await set('Scale reading',2180);await click('Record weight')
   assert.equal(await dialog.getByRole('button',{name:'Apply finish allowance'}).count(),0)
   await value('Hanger',dialog).uncheck();await set('Scale reading',2170);await click('Record weight')
   await dialog.getByLabel(/I confirmed the same/).check()
   await click('Apply finish allowance');await wait(450);await ui.shot('scale-log');await click('Done',dialog)
   const written=await save()
   assert.equal(written.design.weights.finish,70)
   await click('Build tools');await click('Scale log')
   await dialog.getByLabel(/I confirmed the same/).check();await click('Use finished total')
   await dialog.getByText('Frame on scale',{exact:true}).waitFor();await click('Done',dialog)
   const weighed=await save()
   assert.equal(weighed.design.weights.frame,2170)
   assert.equal((await call('solve',{design:weighed.design})).weights.frame,2170)
   await p.keyboard.press('Control+z');assert.equal((await save()).design.weights.frame,undefined)
 })
}finally{await ui.close()}
