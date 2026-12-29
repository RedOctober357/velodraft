import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
import {waitForSave} from './fit-actions.mjs'
const ui=await renderer({width:1160,height:810,dir:'.test-output/fit-log'})
const {memory,page:p,call}=ui
const btn=name=>p.getByRole('button',{name,exact:true})
const pick=label=>p.getByLabel(label,{exact:true})
const field=k=>p.locator('[data-field="'+k+'"] input')
const enter=async(k,n)=>{const f=field(k);await f.fill(String(n));await f.press('Enter')}
const header=p.locator('.ab-disclose')
const recall=btn('Recall set'),save=btn('Save readings')
const active=policy=>p.locator('.ab-options button[aria-pressed="true"]').filter({hasText:policy})
const show=async()=>{
 await ui.load()
 await btn('As built').click()
 await header.click()
}
try{
 const doc=await call('new',{bike:'trail',name:'Shop example'})
 const original=structuredClone(doc)
 const path='sample.velo'
 memory.launch={doc,path}
 memory.prefs={compactRail:false,unit:'mm',digits:2}
 await show()
 assert.ok(await save.isDisabled())
 await enter('H1',663.28507)
 await save.click()
 await waitForSave(()=>memory.prefs.fitEntries?.length===1)
 const set=memory.prefs.fitEntries[0]
 assert.equal(set.session.readings.H1,663.28507)
 for(const s of [path,doc.name])assert(!JSON.stringify(set).includes(s),'Contains file or project name')
 assert.ok(await save.isDisabled())
 await enter('H2',260.982)
 await enter('S1',9.8)
 await p.locator('.ab-options button').filter({hasText:'Keep BB drop'}).click()
 await save.click()
 await waitForSave(()=>memory.prefs.fitEntries?.length===2)
 const prefs=structuredClone(memory.prefs)
 await p.setViewportSize({width:970,height:640})
 memory.prefs={...prefs,unit:'in'}
 await show()
 assert.equal(await field('H1').inputValue(),'','Never apply old readings on open')
 await recall.click()
 await active('Keep BB drop').waitFor()
 assert.equal(await field('H1').inputValue(),'26.11')
 assert.ok(await save.isDisabled())
 assert.ok(await p.locator('.ab-log').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=el.closest('aside').getBoundingClientRect().right))
 await ui.shot('saved-sets')
 await pick('Saved measurement set').selectOption(set.id)
 await enter('H2','10 in')
 await recall.click()
 await btn('Cancel').click()
 assert.equal(await field('H2').inputValue(),'10')
 await recall.click()
 await btn('Replace readings').click()
 assert.equal(await field('H2').inputValue(),'')
 assert.equal(await field('H1').inputValue(),'26.11')
 await enter('H1','bad')
 assert.ok(await save.isDisabled())
 await recall.click()
 await btn('Replace readings').click()
 assert.equal(await field('H1').inputValue(),'26.11')
 await p.goto('about:blank')
 // Protect against a changed master, another file and a different calibration.
 for(const change of ['frame','jig','revision','path','badData']){
   const other=structuredClone(doc)
   memory.prefs=structuredClone(prefs)
   if(change==='frame')other.design.g.reach+=2
   if(change==='jig')memory.prefs.shop.jig.system='anvil'
   if(change==='revision')other.revision='B'
   if(change==='badData')for(const e of memory.prefs.fitEntries)e.session.readings.H1=null
   memory.launch={doc:other,path:change==='path'?'second.velo':path}
   await show()
   assert.equal(await recall.count(),0,change)
   assert.equal(await field('H1').inputValue(),'')
   if(change==='path')assert.equal(await header.innerText(),'Saved sets (0)')
   else await p.locator('.ab-log [role=status]').waitFor()
   await p.goto('about:blank')
 }
 memory.prefs=structuredClone(prefs)
 memory.launch={doc,path}
 await show()
 await recall.click()
 await active('Keep BB drop').waitFor()
 await btn('Remove saved set').click()
 await btn('Remove set').click()
 await waitForSave(()=>memory.prefs.fitEntries.length===1)
 assert.equal(await field('H1').inputValue(),'663.29')
 const restored=memory.prefs.fitEntries[0]
 assert.equal(restored.id,set.id)
 assert.deepEqual(doc,original)
 assert.equal(memory.saved,undefined)
 assert.deepEqual(ui.errors,[])
 console.log('Saved shop readings · partial, comparison, units, invalid inputs, mismatches, reload, deletion and master protection')
}catch(error){await ui.shot('failure');console.log((await p.locator('body').innerText()).slice(0,700));throw error}finally{await ui.close()}
