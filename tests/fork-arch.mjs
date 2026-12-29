// Check the physical orientation in fork coordinates, separately from UI labels.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {renderer} from './renderer.mjs'
import {readAssembly} from './read-assembly.mjs'
const out='.test-output/fork-arch.cjs'
await build({stdin:{resolveDir:process.cwd(),contents:"export * from './ui/forkParts';export {assembly} from './ui/scene/assembly'"},platform:'node',bundle:true,format:'cjs',outfile:out})
const {forkLeg,forkBridge,forkBridgeSide,forkArchSide,assembly}=createRequire(import.meta.url)('../'+out)
const list=JSON.parse(await readFile('src/catalog.json','utf8')).fork
const ui=await renderer({width:1400,height:900,dir:'.test-output/fork-arch'})
const {page:p,call,memory}=ui
p.setDefaultTimeout(8000)
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const select=(name,root=p)=>root.getByRole('combobox',{name,exact:true})
const side=(dir,root=p)=>root.locator('[data-fork-arch="'+dir+'"]').first()
const close=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,a+' != '+b)
const solve=doc=>call('solve',{design:doc.design,choices:doc.hardware.choices})
const front=(doc,s,travel=0,angle=0)=>assembly({doc,s},[],{group:'front',tires:true,drive:true,spokes:false,travel,angle,crank:0,active:'',labels:false},undefined,undefined,false,true).parts
const chunk=(parts,component)=>parts.filter(p=>p.component===component)
async function save(){
 memory.saved=null;await p.keyboard.press('Control+s')
 for(let i=0;i<100&&!memory.saved;i++)await p.waitForTimeout(45)
 assert.ok(memory.saved)
 return memory.saved
}
async function exportFork(){
 await p.getByTitle('Inspect frame in 3D').click()
 await select('Assembly').selectOption('front')
 await p.locator('.modelViewport canvas').waitFor()
 await p.getByTitle('Export 3D view to SolidCraft').click()
 const output=p.getByRole('dialog',{name:'Print & export'})
 const count=memory.exports.length
 await button('Save GLB',output).click()
 for(let i=0;i<220&&memory.exports.length===count;i++)await p.waitForTimeout(90)
 assert.equal(memory.exports.length,count+1)
 const glb=await readAssembly(memory.exports.at(-1))
 await p.keyboard.press('Escape')
 await output.waitFor({state:'detached'})
 await button('2D drawing').click()
 return glb
}
try{
 const charger=await call('new',{bike:'charger16'})
 const base=charger.design.g
 const fixed=await solve(charger)
 const normal=await call('update',{doc:charger,patch:{g:{forkArch:'front'}}})
 const changed=await solve(normal)
 for(const key of ['wheelbase','trail','forkAC','forkAxial','headAngle','headLength','reach','stack','crownGap','frontGap'])close(fixed.m[key],changed.m[key])
 assert.deepEqual(fixed.p,changed.p)
 const legacy=structuredClone(charger);delete legacy.design.g.forkArch
 const migrated=await call('read',{text:JSON.stringify(legacy)})
 assert.equal(forkArchSide(migrated.design.g),'rear')
 await assert.rejects(call('update',{doc:charger,patch:{g:{forkArch:'up'}}}),/fork arch/i)
 const trial=await call('update',{doc:normal,patch:{choices:{fork:'kids16'}}})
 assert.equal(trial.design.g.forkArch,'auto')
 assert.equal(forkArchSide(trial.design.g),'rear')
 const found=new Set()
 let cases=0
 for(const part of list){
   const doc=await call('new',{bike:part.g.forkBsd===305?'charger16':'trail',choices:{fork:part.id}})
   const g=doc.design.g
   const kind=g.forkType==='rigid'||['foxpodium','wren'].includes(g.forkModel)?'none':
     ['fox32sc','fox32tc','rstF1rst16','mezzerExpert'].includes(g.forkModel)?'rear':'front'
   assert.equal(forkArchSide(g),kind,part.id)
   if(g.forkModel)found.add(g.forkModel)
   const axial=g.forkMode==='axial'?g.forkLength:Math.sqrt(g.forkLength**2-g.rake**2)
   const uncompressed=forkBridge(g,axial)
   for(const travel of [0,g.sag,g.travel]){
     const l=axial-travel,leg=forkLeg(g,l),a=forkBridge(g,l)
     if(kind==='none'){
       assert.deepEqual(a,[])
       assert.deepEqual(forkBridgeSide({...g,forkArch:'rear'},l),[])
       continue
     }
     const opposite={...g,forkArch:kind==='rear'?'front':'rear'}
     const b=forkBridge(opposite,l),sign=kind==='rear'?-1:1
     assert.equal(leg.line,forkLeg(opposite,l).line)
     assert.equal(a.length,25)
     close(a[0].y,leg.line)
     close(a[12].z,0)
     assert.ok((a[12].y-leg.line)*sign>32)
     for(let i=0;i<a.length;i++){
       close(a[i].x,b[i].x)
       close(a[i].y+b[i].y,2*leg.line)
       close(a[i].z,b[i].z)
       close(a[i].x,uncompressed[i].x-travel)
       close(a[i].y,uncompressed[i].y)
     }
     const outline=forkBridgeSide(g,l)
     assert.ok(outline.every(p=>Number.isFinite(p.x+p.y)))
     assert.ok(outline.reduce((total,p)=>total+sign*(p.y-leg.line),0)>0)
     cases++
   }
 }
 for(const id of ['rstF1rst16','mezzerExpert','fox32tc','fox32sc','foxpodium','wren','pike'])assert.ok(found.has(id),id)
 console.log('PASS',list.length,'catalog forks,',cases,'suspension poses, saved files, automatic change and invalid input')
 for(const travel of [0,18,60]){
   for(const angle of [0,24]){
     const r=front(charger,fixed,travel,angle),f=front(normal,changed,travel,angle)
     const key='Fork / Arch'
     const a=chunk(r,key),b=chunk(f,key)
     assert.ok(a.length&&b.length&&a.every(p=>p.data.every(Number.isFinite)))
     assert.ok(a[0].data.some((x,i)=>Math.abs(x-b[0].data[i])>1))
     for(const name of ['Fork / Leg · Drive','Fork / Leg · Non-drive','Fork / Steerer','Brakes / Front rotor']){
       const rest=chunk(r,name)
       assert.ok(rest.length,name)
       assert.deepEqual(rest,chunk(f,name),name)
     }
     if(!angle){
       const rad=base.headAngle*Math.PI/180,{x,y}=fixed.p.crown
       const line=forkLeg(base,fixed.m.forkAxial-travel).line
       for(const [set,sign] of [[a,-1],[b,1]]){
         let count=0
         for(const {data} of set)for(let i=0;i<data.length;i+=6){
           if(Math.abs(data[i+2])>4)continue
           const forward=(data[i]-x)*Math.sin(rad)+(data[i+1]-y)*Math.cos(rad)-line
           assert.ok(forward*sign>30)
           count++
         }
         assert.ok(count>12)
       }
     }
   }
 }
 console.log('PASS 3D travel, steering, projected side at tire center and identical lower, steerer and brake meshes')
 memory.launch={doc:charger,path:''}
 await ui.load()
 const view=p.locator('#design-svg')
 await side('rear',view).waitFor()
 await button('Components').click()
 await select('Component group').selectOption('Fork')
 const arch=select('Fork arch')
 assert.equal(await arch.inputValue(),'auto')
 await arch.selectOption('front');await side('front',view).waitFor()
 const file=await save()
 assert.equal(file.design.g.forkArch,'front')
 assert.equal((await call('read',{text:JSON.stringify(file)})).design.g.forkArch,'front')
 await button('Complete bike').click();await button('Line drawing').click()
 await side('front',view).waitFor()
 await arch.selectOption('rear');await side('rear',view).waitFor()
 assert.equal(await side('rear',view).locator('path').first().getAttribute('fill'),'white')
 await button('Line drawing').click();await button('Complete bike').click()
 await side('rear',view).waitFor()
 await ui.shot('charger-rear')
 const rear=await exportFork()
 await arch.selectOption('front');await side('front',view).waitFor()
 const forward=await exportFork()
 assert.ok(rear.get('Fork / Arch').low[0]+25<forward.get('Fork / Arch').low[0])
 for(const name of ['Fork / Leg · Drive','Fork / Leg · Non-drive','Brakes / Front rotor'])assert.deepEqual(rear.get(name),forward.get(name))
 console.log('PASS painted and line drawings, direction, GLB axis, brake position and saved arch setting')
 await button('Compare suspension forks').click()
 const dialog=p.getByRole('dialog',{name:'Compare suspension forks'})
 const art=dialog.locator('.showFork')
 await side('front',art).waitFor()
 await button('Manitou',dialog).click()
 await button('Manitou Mezzer Expert',dialog).click()
 await select('Wheel, travel and offset',dialog).selectOption('mezzer-expert-29-160-44')
 await side('rear',art).waitFor()
 assert.equal(await select('Fork arch',dialog).inputValue(),'auto')
 await button('Bottom-out',dialog).click()
 await side('rear',art).waitFor()
 await button('RST',dialog).click()
 await button('RST F1RST 16',dialog).click()
 await select('Wheel, travel and offset',dialog).selectOption('kids16')
 await select('Fork arch',dialog).selectOption('rear')
 await button('Bottom-out',dialog).click()
 const preview=dialog.locator('.forkCompare tr').filter({hasText:'Axle to crown'}).locator('td').last()
 await button('Inches',dialog).click()
 assert.equal(await dialog.locator('.forkCompare th').first().innerText(),'Inches')
 assert.equal(await preview.innerText(),'12.80')
 assert.match(await dialog.innerText(),/Rear arch · 2\.36 in compression/)
 assert.equal(await select('Fork arch',dialog).inputValue(),'rear')
 await side('rear',art).waitFor()
 await button('Millimeters',dialog).click()
 assert.equal(await preview.innerText(),'325.00')
 assert.match(await dialog.innerText(),/Rear arch · 60 mm compression/)
 await button('Extended',dialog).click()
 await side('rear',art).waitFor()
 await dialog.locator('button.primary:enabled').waitFor()
 await p.locator('.toast').waitFor({state:'detached'})
 await ui.shot('rst-arch')
 await button('FOX',dialog).click();await button('FOX Podium · MY26–27',dialog).click()
 assert.equal(await select('Fork arch',dialog).count(),0)
 assert.equal(await art.locator('[data-fork-arch]').count(),0)
 await button('RST',dialog).click();await button('RST F1RST 16',dialog).click()
 await select('Wheel, travel and offset',dialog).selectOption('rst16-50')
 await select('Fork arch',dialog).selectOption('rear')
 await button('Apply fork',dialog).click()
 await side('rear',view).waitFor()
 const applied=await save()
 assert.equal(applied.design.g.forkArch,'rear')
 assert.equal(applied.design.g.travel,50)
 assert.equal(applied.design.g.forkLength,315)
 assert.equal(applied.design.g.forkModel,'rstF1rst16')
 assert.deepEqual(ui.errors,[])
 console.log('PASS gallery filters, inch and mm compression, inverse forks, preset resets and applied override')
} catch(e){await ui.shot('failure');throw e}
finally{await ui.close()}
