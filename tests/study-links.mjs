import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'

const ui=await renderer({width:1180,height:760,dir:'.test-output/study-links'})
const {page:p,memory,call}=ui
const btn=(name,where=p)=>where.getByRole('button',{name,exact:true})
const lookup=p.getByLabel('Search tools and instructions',{exact:true})
const pages={
 jigReadings:()=>p.locator('.ab-controls'),shopInspection:()=>p.locator('.ab-controls'),
 trialBending:()=>btn('Recover bends').first(),partInspection:()=>p.getByRole('region',{name:'Model inspection'}),
 hoseTravel:()=>p.getByTestId('cable-motion'),gradeFrames:()=>p.locator('.sr-tabs'),
 twoRiders:()=>p.getByRole('region',{name:'Tandem layout',exact:true}),tubeColors:()=>btn('Add paint layer'),
 packingCheck:()=>btn('Edit layout'),deskPrefs:()=>p.getByRole('group',{name:'Appearance',exact:true})
}
try{
 const lessons=JSON.parse(await readFile('ui/lessons.json','utf8')).flatMap(([,items])=>items)
 const doc=await call('new',{bike:'trail',name:'Reference',patch:{mounts:[{tube:'dt',offset:210}]}})
 memory.launch={doc,path:'Test.velo'}
 for(const [key,destination] of Object.entries(pages)){
   const item=lessons.find(row=>row[0]===key)
   assert.ok(item,key)
   await ui.load()
   await p.keyboard.press('Control+k')
   await btn('Guides & examples').click()
   await lookup.fill(item[1])
   await p.locator('#found-'+key).click()
   assert.equal(await p.locator('.finderPane h2').innerText(),item[1])
   await lookup.press('Enter')
   await lookup.waitFor({state:'hidden'})
   await destination().waitFor()
   console.log('PASS guide',key)
 }
 for(const [query,id,opened] of [['3D travel','routeMotion',pages.hoseTravel],['dark mode','appearance',pages.deskPrefs],['As built','as-built',pages.jigReadings]]){
   await ui.load()
   await p.keyboard.press('Control+k')
   await lookup.fill(query)
   assert.equal(await lookup.getAttribute('aria-activedescendant'),'found-page-'+id,query)
   await lookup.press('Enter');await opened().waitFor()
 }
 assert.deepEqual(ui.errors,[])
 assert.equal(memory.saved,undefined)
 console.log('PASS all 1.4 guide links, page destinations and master protection')
}catch(e){await ui.shot('failed');console.error((await p.locator('body').innerText()).slice(0,480));throw e}
finally{await ui.close()}
