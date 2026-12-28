import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {OcctKernel} from 'occt-wasm'
import {renderer} from './renderer.mjs'

const ui=await renderer({kernel:true,width:1350,height:885,dir:'.test-output/solidcraft'})
const {page:p,memory,call}=ui
const box=p.getByRole('dialog',{name:'Print & export'})
const field=name=>box.getByLabel(name,{exact:true})
const button=name=>box.getByRole('button',{name,exact:true})
const change=async name=>box.getByRole('switch',{name:new RegExp(name)}).click()
const ready=async()=>{
 await box.locator('.scStats,.guideError').first().waitFor({timeout:125000})
 assert.equal(await box.locator('.guideError').count(),0,await box.innerText())
 assert.ok(await button('Save STEP').isEnabled())
}
const save=async()=>{
 const n=memory.exports.length
 await button('Save STEP').click()
 for(let i=0;i<100&&memory.exports.length===n;i++)await p.waitForTimeout(100)
 assert.equal(memory.exports.length,n+1)
 const file=memory.exports.at(-1)
 assert.ok(file.endsWith('.step'))
 const step=await readFile(file,'utf8')
 assert.match(step,/^ISO-10303-21;/)
 assert.match(step,/AP242_/)
 assert.match(step,/END-ISO-10303-21;\s*$/)
 return step
}
try{
 const doc=await call('new',{bike:'trail',name:'Private test label'})
 memory.launch={doc,path:''}
 await ui.load()
 await p.keyboard.press('Control+k')
 const input=p.getByLabel('Search tools and instructions',{exact:true})
 await input.fill('solidcraft')
 await p.locator('#found-solidcraft').click()
 await box.waitFor()
 assert.equal(await field('CAD type').inputValue(),'solidcraft')
 assert.ok(await button('Save STEP').isDisabled())
 await ready()
 assert.match(await box.locator('.scStats').innerText(),/9 solids/)
 await ui.shot('frame')
 const first=await save()
 assert.ok(!first.includes(doc.name))
 const k=await OcctKernel.init({wasm:await readFile('node_modules/occt-wasm/dist/occt-wasm.wasm')})
 const result=k.importXCAFFromSTEP(first)
 const names=result.getRoots().map(r=>result.getLabelInfo(r).name)
 assert.equal(names.length,9)
 assert.ok(names.includes('Head tube')&&names.includes('Seat tube')&&names.includes('Chainstay - Drive')&&names.includes('Chainstay - Non-drive'),names.join(' / '))
 const s=await call('solve',{design:doc.design})
 const labelShape=name=>result.getLabelInfo(result.getRoots().find(r=>result.getLabelInfo(r).name===name)).shapeHandle
 // Compare actual STEP material to the signed tangent-plane trim. A square
 // stop at B drops several mm of the long lip, yet still imports as a solid.
 for(const [id,name] of [['cs','Chainstay - Drive'],['csL','Chainstay - Non-drive'],['ss','Seatstay - Drive'],['ssL','Seatstay - Non-drive']]){
   const shape=labelShape(name),t=s.tubes[id],b=t.b,a=t.stations.at(-2).p
   const u=[b.x-a.x,a.z-b.z,b.y-a.y],norm=Math.hypot(...u)
   const mesh=k.meshShape(shape,{angularDeflection:.07,linearDeflection:.015})
   let furthest=-Infinity
   for(let i=0;i<mesh.positions.length;i+=3){
      const [x,y,z]=mesh.positions.subarray(i,i+3)
      furthest=Math.max(furthest,((x-b.x)*u[0]+(y+b.z)*u[1]+(z-b.y)*u[2])/norm)
   }
   assert.ok(-t.trim_b>3.5&&Math.abs(furthest+t.trim_b)<.13,id+' long tip '+furthest+' vs '+(-t.trim_b))
 }
 const supported=s.tubes.dt.rimA?.secondary||s.tubes.st.rimA?.secondary
 assert.ok(supported)
 const overlap=k.common(labelShape('Seat tube'),labelShape('Down tube'))
 assert.ok(Math.abs(k.getVolume(overlap))<.001,'BB relief must clear the other tube')
 result.close()
 assert.equal(k.getSubShapes(k.importStep(first),'solid').length,9)
 console.log('PASS SolidCraft search, hollow frame, separate STEP product names and body count')
 await field('Include').selectOption('cs')
 await change('Trim tube joints')
 await field('Include').selectOption('bb')
 assert.ok(await button('Save STEP').isDisabled(),'cannot save the previous model')
 await ready()
 const shape=k.importStep(await save())
 const vol=k.getVolume(shape)
 const t=doc.design.tubes.bb,r=t.h/2,h=doc.design.g.bbWidth
 assert.ok(Math.abs(vol-Math.PI*(r*r-(r-t.wall)**2)*h)<.01)
 const bounds=k.getBoundingBox(shape)
 // Millimeters, BB at origin, spindle on Y. A unit conversion or swapped
 // height and width would leave volume alone or lose the physical datum.
 for(const [key,expected] of Object.entries({xmin:-r,xmax:r,ymin:-h/2,ymax:h/2,zmin:-r,zmax:r}))
   assert.ok(Math.abs(bounds[key]-expected)<1e-4,key+' '+bounds[key]+' vs '+expected)
 await change('Hollow tubes')
 await ready()
 const exterior=k.importStep(await save())
 assert.ok(Math.abs(k.getVolume(exterior)-Math.PI*r*r*h)<.01)
 await field('CAD type').selectOption('frame')
 await button('Save DXF').waitFor()
 assert.deepEqual(ui.errors,[])
 console.log('PASS STEP isolation, cancellation, BB wall and overall volume, DXF retained')
 // Reverse the miter sequence and add a mid-tube. Check the imported material
 // at the BB and both new landings, including the actual body labels.
 const second=await call('update',{doc,patch:{g:{stFirst:!doc.design.g.stFirst},extraTubes:[{id:'x1',a:{tube:'st',at:260},b:{tube:'dt',at:416}}]}})
 memory.launch={doc:second,path:''}
 await p.goto('about:blank')
 await ui.load()
 await p.keyboard.press('Control+k')
 await input.fill('solidcraft')
 await p.locator('#found-solidcraft').click()
 await ready()
 assert.match(await box.locator('.scStats').innerText(),/10 solids/)
 const other=await call('solve',{design:second.design})
 assert.ok(other.tubes[second.design.g.stFirst?'dt':'st'].rimA?.secondary)
 const reread=k.importXCAFFromSTEP(await save())
 const shapes=Object.fromEntries(reread.getRoots().map(q=>reread.getLabelInfo(q)).map(r=>[r.name,r.shapeHandle]))
 for(const [a,b] of [['Seat tube','Down tube'],['Extra tube 1','Down tube'],['Extra tube 1','Seat tube']]){
   assert.ok(shapes[a]&&shapes[b])
   const excess=k.getVolume(k.common(shapes[a],shapes[b]))
   assert.ok(Math.abs(excess)<.001,a+' meets '+b+' · '+excess+' mm³ overlap')
 }
 assert.ok(k.getVolume(shapes['Extra tube 1'])>0)
 reread.close()
 assert.deepEqual(ui.errors,[])
 await ui.shot('mid-tube')
 console.log('PASS reverse BB relief order and both ends of an extra tube in reopened STEP')
}catch(e){
 await ui.shot('failure').catch(()=>{})
 console.log((await box.innerText({timeout:500}).catch(()=>'' )).slice(0,550))
 throw e
}finally{await ui.close()}
