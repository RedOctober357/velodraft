// Synthetic shop trials for the guide. Do not read the active drawing or any
// installed preferences. Keep names and dates independent of the build machine.
import {renderer} from '../tests/renderer.mjs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export async function studyPictures(engine){
 const r=await renderer({dir:'.test-output/manual',width:1440,height:920,kernel:true,engine})
 const {page:p,memory,call}=r
 p.setDefaultTimeout(30000)
 const rail=p.locator('.rail'),dlg=p.getByRole('dialog')
 const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
 const tap=(name,scope=p)=>btn(name,scope).click()
 const field=async(name,n,scope=p)=>{
   const input=scope.getByLabel(name,{exact:true})
   await input.fill(String(n));await input.press('Enter')
 }
 const measure=async(k,n)=>{
   const input=p.locator('[data-field="'+k+'"] input')
   await input.fill(String(n));await input.press('Enter')
 }
 const trial=async(opts={})=>{
   await p.goto('about:blank')
   const doc=await call('new',{bike:'trail',name:'Shop example',...opts})
   memory.launch={doc,path:'Example.velo'}
   memory.prefs={unit:'mm',digits:2,compactRail:false}
   await r.load()
 }
 const shot=async key=>{
   await p.mouse.move(1,1)
   await p.locator('.toast').first().waitFor({state:'detached'})
   await p.waitForTimeout(420)
   await r.shot(key)
 }
 try{
   await trial()
   await tap('As built',rail)
   for(const [k,n] of Object.entries({H1:663.28507,H2:260.982,S1:9.8}))await measure(k,n)
   await p.locator('.ab-options button').filter({hasText:'Keep head angle'}).waitFor()
   await shot('jigReadings')
   await p.getByLabel('Build stage').selectOption('complete')
   await measure('R1',383.0207);await measure('R2',236.21)
   await p.locator('.ab-panel').waitFor()
   await shot('shopInspection')

   await trial()
   await tap('Stays',rail);await btn('Recover bends').first().click()
   await dlg.locator('.br-cards').waitFor()
   await field('Blank length',456,dlg);await field('Start 1',80.84,dlg);await field('Finished angle 1',3.7,dlg)
   await dlg.locator('.br-cards').waitFor()
   await dlg.getByRole('switch',{name:/Both ends are still uncut/}).click()
   await shot('trialBending')

   await trial()
   await p.getByTitle('Inspect frame in 3D').click()
   await tap('Inspect')
   const inspection=p.getByRole('region',{name:'Model inspection'})
   await inspection.getByLabel('Selected part').selectOption('Frame / BB shell')
   await tap('Isolate',inspection);await tap('Section',inspection)
   await shot('partInspection')

   await trial({layout:'horst',patch:{cables:{frontBrake:{pins:[{target:'fork',at:.65,offset:-8,z:-72,lower:true}],manual:true,serviceLoop:35}}}})
   await tap('Cable routing',rail)
   const cables=p.getByTestId('cable-studio')
   await cables.locator('[data-service="frontBrake"]').click()
   await tap('3D travel',cables)
   await tap('Longest sample',p.getByTestId('cable-motion'))
   await shot('hoseTravel')

   await trial()
   await tap('Frame family');await p.locator('.sr-tabs button').nth(3).click()
   await p.locator('.sr-tabs').waitFor()
   await shot('gradeFrames')
   await trial()
   await tap('Tandem layout');await p.locator('.td-plot svg').waitFor()
   const show=p.getByRole('switch',{name:'Riders',exact:true})
   if(!await show.isChecked())await show.click()
   await shot('twoRiders')

   await trial()
   await tap('Finish',rail);await tap('Add paint layer')
   await field('Mask center',230);await field('Mask width',44);await field('Mask color hex','#183957')
   await p.locator('#design-svg [data-paint="dt"] [data-coat="band"]').waitFor()
   await tap('Print masks & decals')
   await shot('tubeColors')

   await trial({patch:{mounts:[{tube:'dt',offset:210,base:18,grams:120,contentsGrams:700}]}})
   await p.keyboard.press('Control+k')
   await p.getByLabel('Search tools and instructions',{exact:true}).fill('waterbottles')
   await p.keyboard.press('Enter')
   await tap('Edit layout');await tap('Check removal',dlg)
   await field('Test distance',260,dlg);await tap('Go to limit',dlg)
   await shot('packingCheck')

   await trial()
   await tap('Settings')
   await tap('Dark',dlg.getByRole('group',{name:'Appearance',exact:true}))
   await shot('deskPrefs')
   if(r.errors.length)throw Error(r.errors.join('\n'))
 }catch(e){
   await r.shot('study-failure')
   throw e
 }finally{await r.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await studyPictures()
