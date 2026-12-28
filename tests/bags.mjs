import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'

const ui=await renderer({width:1440,height:940,dir:'.test-output/bags',kernel:true})
const {page:p,call,memory}=ui
const editor=p.getByRole('region',{name:'Frame Bags',exact:true})
const output=p.getByRole('dialog',{name:'Print & export'})
const button=(name,parent=p)=>parent.getByRole('button',{name,exact:true})
const field=(name,parent=editor)=>parent.getByLabel(name,{exact:true})
const drawing=p.locator('#design-svg [data-bag]')
const ready=async()=>editor.locator('.bagDrawing[aria-busy=false]').waitFor()
const openBags=async()=>{
 await button('Frame Bags',p.locator('.rail')).click()
 await ready()
}
const backToBike=async()=>{
 await editor.waitFor({state:'detached'})
 await p.locator('#design-svg').waitFor()
}
const edit=async(label,value)=>{
 const box=field(label)
 await box.fill(String(value))
 await box.press('Enter')
 await ready()
}
const save=async()=>{
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<100&&!memory.saved;i++)await p.waitForTimeout(50)
 assert.ok(memory.saved)
 return memory.saved
}
const openExport=async()=>{
 await p.getByTitle('Export 3D view to SolidCraft').click()
 await output.locator('.scStats').waitFor()
}
const bagsOnly=async()=>{
 await openExport()
 const bags=output.getByRole('checkbox',{name:'Bags',exact:true})
 assert.ok(await bags.isChecked())
 await button('None',output).click()
 await bags.check()
 const count=memory.exports.length
 await button('Save GLB',output).click()
 for(let i=0;i<175&&count===memory.exports.length;i++)await p.waitForTimeout(100)
 assert.equal(memory.exports.length,count+1)
 const file=await readFile(memory.exports.at(-1))
 const start=file.readUInt32LE(12)+20
 const gltf=JSON.parse(file.subarray(20,start).toString('utf8'))
 const root=gltf.nodes[0]
 assert.equal(root.children.length,1)
 const group=gltf.nodes[root.children[0]]
 assert.equal(group.name,'Bags')
 const bounds=new Map()
 for(const id of group.children){
   const node=gltf.nodes[id],mesh=gltf.meshes[node.mesh]
   const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity)
   for(const primitive of mesh.primitives){
     const position=gltf.accessors[primitive.attributes.POSITION]
     assert.ok(position.count>0&&position.count%3===0)
     for(let k=0;k<3;k++){
       min[k]=Math.min(min[k],position.min[k]*1000)
       max[k]=Math.max(max[k],position.max[k]*1000)
     }
     const normal=gltf.accessors[primitive.attributes.NORMAL]
     const buf=gltf.bufferViews[normal.bufferView]
     const normals=new Float32Array(file.buffer,file.byteOffset+start+8+buf.byteOffset,normal.count*3)
     for(let j=0;j<normals.length;j+=3){
       const length=Math.hypot(normals[j],normals[j+1],normals[j+2])
       if(!(Math.abs(length-1)<1e-5))assert.fail('Invalid surface normal on '+node.name)
     }
   }
   for(let k=0;k<3;k++)assert.ok(max[k]>min[k])
   bounds.set(node.name,{min,max})
 }
 await button('Close',output).last().click()
 return bounds
}
try{
 const base=await call('new',{bike:'trail'})
 memory.launch={doc:base,path:''}
 await ui.load()
 await openBags()
 const add=async kind=>{
   await button('Add '+kind,editor).click()
   await ready()
 }
 await add('partial frame bag')
 await add('full triangle bag')
 await editor.locator('[data-bag-kind=full]').waitFor()
 await editor.locator('.bagWarnings').getByText(/Bag 1/).waitFor()
 await p.setViewportSize({width:1024,height:640})
 await ui.shot('compact')
 assert.ok(await editor.evaluate(e=>e.scrollWidth<=e.clientWidth))
 await p.setViewportSize({width:1440,height:940})
 await field('Selected bag').selectOption('0')
 await button('Remove bag',editor).click()
 await ready()
 assert.equal(await editor.locator('[data-bag-kind=full]').count(),1)
 await button('Focus bag',editor).click()
 await ui.shot('full')
 await button('3D',editor).click()
 await editor.locator('canvas').waitFor()
 await ui.shot('full-3d')
 await button('Cancel',editor).click()
 await button('Discard changes',editor).click()
 await backToBike()
 assert.equal(await drawing.count(),0)
 await openBags()
 await add('partial frame bag')
 await edit('Back from head tube',2000)
 assert.equal(await editor.locator('[data-bag]').count(),0)
 await editor.locator('.bagWarnings').waitFor()
 await edit('Back from head tube',35)
 await edit('Width across bike',63)
 await edit('Bag weight',285)
 await button('Focus bag',editor).click()
 const first=editor.locator('[data-bag-kind=partial]')
 const box=await first.boundingBox()
 const x=box.x+box.width*.53,y=box.y+box.height*.5
 await p.mouse.move(x,y)
 await p.mouse.down()
 await p.mouse.move(x-39,y+6,{steps:6})
 await p.mouse.up()
 await ready()
 const moved=Number(await field('Back from head tube').inputValue())
 assert.ok(moved>35,'Drag back from the head tube, got '+moved)
 await ui.shot('partial')
 await button('Whole bike',editor).click()
 await add('top tube bag')
 await add('handlebar roll')
 await edit('Across bars',385)
 await edit('Below bar center',-20)
 await add('saddle pack')
 await add('full triangle bag')
 await button('Remove bag',editor).click()
 await ready()
 assert.equal(await editor.locator('[data-bag]').count(),4)
 const status=p.locator('.status')
 assert.match(await status.innerText(),/Applied bike checks \(\d+\)/)
 assert.match(await status.innerText(),/Unapplied bag edits/)
 assert.doesNotMatch(await status.innerText(),/No conflicts found|Saved locally/)
 assert.match(await editor.innerText(),/Rear tire with post lowered/)
 await ui.shot('layout')
 await button('3D',editor).click()
 await editor.locator('canvas').waitFor()
 await ui.shot('orbit')
 await button('Top',editor).click()
 await editor.locator('canvas').waitFor()
 await button('Apply bags',editor).click()
 await drawing.nth(3).waitFor()
 await ui.shot('bike')
 // Layer visibility is a preference. Leaving the page without applying a
 // design edit must keep this choice and all four bags.
 const hide=editor.getByRole('switch',{name:/^Show bags/})
 await openBags()
 await hide.click()
 await button('Cancel',editor).click()
 await backToBike()
 await drawing.first().waitFor({state:'detached'})
 const saved=await save(),roundtrip=await call('read',{text:JSON.stringify(saved)})
 const {bags}=roundtrip.design
 assert.deepEqual(bags.map(b=>b.kind),['partial','top','bar','saddle'])
 assert.equal(bags[0].width,63)
 assert.equal(bags[0].grams,285)
 assert.equal(bags[0].offset,moved)
 assert.equal(bags[2].offset,-20)
 assert.deepEqual(roundtrip.design.mounts,base.design.mounts)
 assert.deepEqual(roundtrip.design.tubes,base.design.tubes)
 const solved=await call('solve',{design:roundtrip.design,choices:roundtrip.hardware.choices})
 assert.ok(solved.bags.every(r=>r.outline.length>2&&r.liters>0))
 assert.deepEqual(solved.bags.map(r=>r.anchors.length),[2,2,2,2])
 await openBags()
 assert.equal(await hide.getAttribute('aria-checked'),'false')
 await hide.click()
 await button('Cancel',editor).click()
 await backToBike()
 await drawing.nth(3).waitFor()
 await openBags()
 await field('Selected bag').selectOption('1')
 const use=editor.getByRole('switch',{name:/^Use this bag/})
 await use.click()
 await ready()
 await button('Apply bags',editor).click()
 await backToBike()
 await drawing.nth(2).waitFor()
 await p.locator('#design-svg [data-bag-kind=top]').waitFor({state:'detached'})
 assert.equal((await save()).design.bags[1].enabled,false)
 await p.keyboard.press('Control+z')
 await drawing.nth(3).waitFor()
 await p.locator('button.drop').filter({hasText:'Complete bike'}).click()
 await button('Line drawing',p.locator('.viewmenu')).click()
 const paths=p.locator('#design-svg [data-bike-view=print] [data-bag]')
 await paths.nth(3).waitFor()
 assert.ok(await p.locator('#design-svg [data-bag-supports] path').count()>=6)
 assert.deepEqual(await paths.evaluateAll(rows=>Array.from(new Set(rows.flatMap(r=>Array.from(r.querySelectorAll('[fill],[stroke]')).flatMap(n=>[n.getAttribute('stroke'),n.getAttribute('fill')]).filter(Boolean)))).sort()),['#38475a','white'])
 await ui.shot('line')
 await p.locator('button.drop').filter({hasText:'Line drawing'}).click()
 await button('Complete bike',p.locator('.viewmenu')).click()
 await openBags()
 await button('Bottles & cargo bosses',editor).click()
 const group=field('Component group',p)
 assert.equal(await group.inputValue(),'Cargo')
 assert.equal(await group.locator('option[value="Bags"]').count(),0)
 await button('Strap-mounted bags').click()
 await ready()
 assert.equal(await editor.locator('[data-bag]').count(),4)
 await button('Cancel',editor).click()
 await backToBike()
 assert.equal(await group.inputValue(),'Cargo')
 await p.getByTitle('Inspect frame in 3D').click()
 await p.locator('.modelViewport canvas').waitFor()
 const original=await bagsOnly()
 assert.deepEqual([...original.keys()].sort(),['Partial frame bag · 1','Top tube bag · 2','Handlebar roll · 3','Saddle pack · 4'].sort())
 const roll=original.get('Handlebar roll · 3')
 assert.ok(Math.abs(roll.max[2]-roll.min[2]-385)<2)
 await p.getByLabel('Preview steering').fill('45')
 const steered=await bagsOnly()
 for(const [name,part] of original){
   if(name.startsWith('Handlebar'))assert.notDeepEqual(steered.get(name),part)
   else assert.deepEqual(steered.get(name),part)
 }
 await p.getByTitle('Inspection settings').click()
 const popup=p.locator('.spatialPop')
 await popup.getByRole('switch',{name:/Bags/i}).click()
 await button('Done',popup).click()
 await openExport()
 assert.equal(await output.getByRole('checkbox',{name:'Bags',exact:true}).count(),0)
 assert.deepEqual(ui.errors,[])
 console.log('PASS five bag presets, placement, conflicts, visibility, persistence, line art, steering and filtered assembly export')
}finally{await ui.close()}
