import {renderer} from './renderer.mjs'
import {waitForSave,deferCopy} from './fit-actions.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const ui=await renderer({width:1500,height:950,dir:'.test-output/bend-recovery'})
const {page:p,memory,call}=ui
p.setDefaultTimeout(15000)
const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
const dialog=p.getByRole('dialog',{name:'Bend recovery'})
const fill=async(name,n)=>{const i=dialog.getByLabel(name,{exact:true});await i.fill(String(n));await i.press('Enter')}
try{
 const doc=await call('new',{bike:'trail'})
 memory.launch={doc,path:''}
 await ui.load()
 await btn('Stays',p.locator('.rail')).click()
 await btn('Bender').click()
 await btn('Recover bends').first().click()
 await dialog.locator('.br-cards').waitFor()
 await fill('Blank length',456)
 await fill('Start 1',80.84)
 await fill('Finished angle 1',3.7)
 await dialog.locator('.br-cards').waitFor()
 assert.match(await dialog.locator('.br-cards').innerText(),/3.91 mm/)
 assert.equal(await btn('Save as new bike').isDisabled(),true)
 // The required confirmation must be reachable alongside both save actions,
 // even before scrolling through the review on the smallest desktop window.
 await p.setViewportSize({width:970,height:640})
 const footer=dialog.locator('.modalFoot')
 const ack=footer.getByRole('switch',{name:/Both ends are still uncut/})
 const body=dialog.locator('.modalBody')
 await ack.waitFor()
 const y=await ack.evaluate(el=>el.getBoundingClientRect().top)
 for(const fraction of [0,1,0]){
   await body.evaluate((el,f)=>el.scrollTop=f*el.scrollHeight,fraction)
   assert.equal(await ack.evaluate(el=>el.getBoundingClientRect().top),y)
   assert.ok(await footer.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('button')].every(button=>{
     const r=button.getBoundingClientRect()
     return r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
   })))
 }
 assert.ok(await btn('Trial CSV').isDisabled())
 await ui.shot('confirmation-compact')
 await ack.click()
 assert.ok(await btn('Save as new bike').isEnabled())
 await ack.click()
 assert.ok(await btn('Save as new bike').isDisabled())
 assert.ok(await btn('Trial CSV').isDisabled())
 await ack.click()
 await p.setViewportSize({width:1500,height:950})
 await ui.shot('chainstay-recovery')
 assert.ok(await btn('Trial CSV').isEnabled())
 const resume=await deferCopy(p,'recover_bends')
 await fill('Blank length',457)
 await resume()
 assert.equal(memory.saved,undefined)
 await dialog.locator('.br-cards').waitFor()
 await p.setViewportSize({width:1060,height:720})
 await ui.shot('small-bender')
 await fill('Start 1','oops')
 await dialog.getByText(/Check Start 1/).waitFor()
 assert(await btn('Save as new bike').isDisabled())
 assert(await btn('Trial CSV').isDisabled())
 await dialog.getByLabel('Start 1',{exact:true}).press('Enter')
 await dialog.locator('.br-cards').waitFor()
 await btn('Trial CSV').click()
 await waitForSave(()=>memory.exports.length)
 assert.match(await readFile(memory.exports[0],'utf8'),/Measured.*80.84/)
 await btn('Save as new bike').click()
 await waitForSave(()=>memory.saved)
 assert.equal(memory.saved.design.g.asymmetric,true)
 assert.equal(doc.design.g.asymmetric,false)
 await fill('Blank length',315)
 await dialog.getByText(/blank does not cover/).waitFor()
 assert.equal(await btn('Save as new bike').isDisabled(),true)
 assert.equal(await btn('Trial CSV').isDisabled(),true)
 assert.deepEqual(ui.errors,[])
 console.log('Bender UI, measured segment, stock hold, CSV and separate copy passed')
} catch(e){await ui.shot('failed');console.log((await p.locator('body').innerText()).slice(-800));throw e}finally{await ui.close()}
