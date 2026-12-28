import {renderer} from './renderer.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const ui=await renderer({width:1500,height:950,dir:'.test-output/bend-recovery'})
const {page:p,memory,call}=ui
p.setDefaultTimeout(7000)
const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
const dialog=p.getByRole('dialog',{name:'Bend recovery'})
const fill=async(name,n)=>{const i=dialog.getByLabel(name,{exact:true});await i.fill(String(n));await i.press('Enter')}
try{
 const doc=await call('new',{bike:'trail'})
 memory.launch={doc,path:''}
 await ui.load()
 await btn('Stays',p.locator('.rail')).click()
 await btn('Recover bends').first().click()
 await dialog.locator('.br-cards').waitFor()
 await fill('Blank length',456)
 await fill('Start 1',80.84)
 await fill('Finished angle 1',3.7)
 await dialog.locator('.br-cards').waitFor()
 assert.match(await dialog.locator('.br-cards').innerText(),/3.91 mm/)
 assert.equal(await btn('Save as new bike').isDisabled(),true)
 await dialog.getByRole('switch',{name:/Both ends are still uncut/}).click()
 await ui.shot('chainstay-recovery')
 assert.ok(await btn('Trial CSV').isEnabled())
 await btn('Trial CSV').click()
 await p.waitForTimeout(250)
 assert.match(await readFile(memory.exports[0],'utf8'),/Measured.*80.84/)
 await btn('Save as new bike').click()
 await p.waitForTimeout(450)
 assert.equal(memory.saved.design.g.asymmetric,true)
 assert.equal(doc.design.g.asymmetric,false)
 await fill('Blank length',315)
 await dialog.getByText(/blank does not cover/).waitFor()
 assert.equal(await btn('Save as new bike').isDisabled(),true)
 assert.equal(await btn('Trial CSV').isDisabled(),true)
 assert.deepEqual(ui.errors,[])
 console.log('Bender UI, measured segment, stock hold, CSV and separate copy passed')
} catch(e){await ui.shot('failed');console.log((await p.locator('body').innerText()).slice(-800));throw e}finally{await ui.close()}
