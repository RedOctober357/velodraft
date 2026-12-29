import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'
import {readAssembly} from './read-assembly.mjs'
import {waitForSave} from './fit-actions.mjs'

const modules={'yoke/placement':'attachment,onFrame,mounted,place,posedChunk,incompatible,canShowModels','yoke/moving':'movingOutlines',
 'yoke/sweep':'pathPosition,geometry','scene/assembly':'assembly','linkage/model':'motionScene','math':'pt,dist',
 'output/dxf':'frameDxf','print/frame':'fullArt','print/fixture':'fixtureDrawing',types:'firstPrefs'}
const contents=Object.entries(modules).map(([k,v])=>"export {"+v+"} from './ui/"+k+"'").join('\n')
const out='.test-output/moving-yoke.cjs'
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:out})
const f=createRequire(import.meta.url)('../'+out)
const {pt,dist}=f
const ui=await renderer({width:1490,height:920,dir:'.test-output/moving-yoke'})
const {page:p,memory,call}=ui
p.setDefaultTimeout(15000)
const tolerance=.00012
const close=(a,b,eps=tolerance)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b)
const edit=(doc,patch)=>call('update',{doc,patch})
const read=doc=>call('read',{text:JSON.stringify(doc),name:'Test.velo'})
const solve=doc=>call('solve',{design:doc.design,choices:doc.hardware.choices})
const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
const sel=(name,scope=p)=>scope.getByRole('combobox',{name,exact:true})
const dialog=p.locator('.yokeReview')
const table=dialog.locator('.ycRows')
const launch=async doc=>{memory.launch={doc,path:''};await p.goto('about:blank');await ui.load()}
const fill=async(name,n)=>{
 const field=dialog.getByLabel(name,{exact:true})
 await field.fill(String(n));await field.press('Enter')
}
const open=async()=>{
 await p.keyboard.press('Control+k')
 const search=p.getByLabel('Search tools and instructions',{exact:true})
 await search.fill('Yoke clearance');await search.press('Enter')
 await sel('Yoke surface',dialog).waitFor()
}
const save=async()=>{
 memory.saved=null;await p.keyboard.press('Control+s')
 await waitForSave(()=>!!memory.saved)
 return read(memory.saved)
}
const components=(scene,group='rear',reference=true)=>f.assembly(scene,[],{group,reference,tires:false,drive:false,spokes:false,travel:0,angle:0,crank:0,active:'',labels:false},undefined,undefined,false,true)
const pieces=mesh=>mesh.parts.filter(p=>p.component?.startsWith('Suspension / Yoke'))
const options={wheels:false,centers:true,contacts:false,triangle:false}
try{
 const hard=await call('new',{bike:'trail',name:'Moving yoke test'})
 const base=await edit(hard,{framePart:{slot:'yoke',id:'strato-mtb-bsa'}})
 const neutral={doc:base,s:await solve(base)}
 const geo=f.geometry(neutral)
 const part=geo.pieces.find(q=>q.key==='drive').parts[0]
 const anchor='strato-mtb-bsa'
 const a={on:'link',pair:'lower',atEnd:false,x:-14.3,y:6.7,turn:8}
 const names=['horst','direct','driven','high','twin','floating','six']
 for(const layout of names){
   const doc=await edit(hard,{linkage:{layout}})
   const s=await solve(doc)
   const scene={doc,s:{...s,suspensionYoke:{choice:anchor,base:neutral}}}
   assert.equal(pieces(components(scene)).length,0)
   const report=await call('suspension',{design:doc.design,samples:21,gears:false,clearance:false})
   for(const mount of [a,{...a,atEnd:true},{...a,on:'frame'},...layout==='direct'?[]:[{...a,pair:'coupler'},{...a,pair:'coupler',atEnd:true}]]){
     const saved=f.attachment(doc,anchor,mount)
     scene.doc=await read({...doc,drawing:{...doc.drawing,suspensionYoke:saved}})
     assert.deepEqual(scene.doc.drawing.suspensionYoke,saved)
     const poses=f.pathPosition(scene,mount,report)
     const [u,v]=mount.pair==='coupler'?['B','C']:['A',layout==='direct'?'R':'B']
     const pair=q=>Math.atan2(q[v][1]-q[u][1],q[v][0]-q[u][0])
     for(const [state,target] of [['unloaded',poses[0]],['sagged',poses.find(p=>p.tag==='Sag')],['bottomOut',poses.at(-1)]]){
       const view=f.motionScene(scene,state),{pose}=f.mounted(view)
       const row=s.motion[state].points
       const delta=mount.on==='frame'?0:pair(row)-pair(s.motion.unloaded.points)
       const point=mount.on==='frame'?[0,0]:row[mount.atEnd?v:u]
       const x=point[0]+mount.x*Math.cos(delta)-mount.y*Math.sin(delta)
       const y=point[1]+mount.y*Math.cos(delta)+mount.x*Math.sin(delta)
       close(pose.origin.x,x);close(pose.origin.y,y);close(dist(pose.origin,target.origin),0)
       close(Math.sin((pose.turn-mount.turn)*Math.PI/180),Math.sin(delta))
       close(pose.turn,target.turn)
       if(mount===a||layout==='horst'&&mount.atEnd){
         const mesh=components(view),parts=pieces(mesh)
         assert.ok(!mesh.invalid.some(n=>n.includes('yoke')))
         assert.ok(parts.length>=3)
         const drive=parts.find(p=>p.component.endsWith('Drive'))
         const turn=mount.turn*Math.PI/180+delta,c=Math.cos(turn),h=Math.sin(turn)
         const v=part.data
         for(let i=0;i<v.length;i+=6*197){
           close(drive.data[i],x+v[i]*c-v[i+1]*h)
           close(drive.data[i+1],y+v[i]*h+v[i+1]*c)
           close(drive.data[i+2],v[i+2])
           close(drive.data[i+3],v[i+3]*c-v[i+4]*h)
           close(drive.data[i+4],v[i+3]*h+v[i+4]*c)
         }
       }
     }
   }
   if(layout!=='horst')continue
   assert.equal(pieces(components(scene,'front')).length,0)
   assert.ok(pieces(components(scene,'frame')).length)
   assert.match(f.frameDxf(scene,options).file(),/LAYOUT_YOKE_D/)
   assert.doesNotMatch(f.frameDxf(scene,{...options,triangle:true}).file(),/LAYOUT_YOKE/)
   const ctx={...scene,shop:f.firstPrefs.shop,print:f.firstPrefs.print}
   const sketch=f.fixtureDrawing(ctx)
   const without={...ctx,doc}
   assert.ok(sketch.items.length>f.fixtureDrawing(without).items.length)
   const frame={view:'frame',measurements:false}
   const printed=f.fullArt(ctx,frame)
   assert.ok(printed.raw.items.length>f.fullArt(without,frame).raw.items.length)
   const prior=scene.doc.drawing.suspensionYoke
   for(const patch of [{x:445},{turn:-200},{atEnd:'abc'},{pair:'test'},{choice:'missing'},{layout:'direct',pair:'coupler'}]){
     await assert.rejects(read({...doc,drawing:{...doc.drawing,suspensionYoke:{...prior,...patch}}}),/yoke/i)
   }
 }
 console.log('PASS all seven layouts, rigid anchors, moving vertex normals, yoke elevation, fixture, DXF and invalid placements')
 // A registered part on the original hardtail follows the placement.
 // Hiding the reference during export restores the illustrated arms.
 const modeled=await edit(base,{linkage:{layout:'horst'}})
 const buffer=Buffer.alloc(42)
 ;[[-108,-40,3],[-15,-20,3],[-40,32,4]].flat().forEach((n,i)=>buffer.writeFloatLE(n,4*i))
 for(let i=0;i<3;i++)buffer.writeUInt16LE(i,36+2*i)
 const model={mount:'yoke',codec:'tri1',side:'whole',visible:true,vertices:3,faces:1,data:buffer.toString('base64'),x:0,y:0,z:0,turn:0,flip:false}
 modeled.drawing.models=[model]
 modeled.drawing.suspensionYoke=f.attachment(modeled,'installed',a)
 const ref={doc:await read(modeled),s:{...await solve(modeled),suspensionYoke:{choice:'installed',base:neutral}}}
 assert.ok(f.canShowModels(ref))
 assert.ok(pieces(components(ref)).every(p=>p.component.includes('Yoke model')))
 assert.equal(pieces(components(ref)).length,1)
 assert.ok(pieces(components(ref,'frame',false)).length>=3)
 assert.ok(f.movingOutlines(ref).length&&f.movingOutlines(ref).every(o=>o.model))
 assert.match(f.frameDxf(ref,options).file(),/LAYOUT_YOKE_D/)
 await launch(ref.doc)
 await btn('Geometry',p.locator('.rail')).click()
 await p.locator('#design-svg [data-moving-yoke] [data-placed-part="yoke"]').waitFor()
 await open()
 await btn('Attached to bike',dialog).waitFor()
 await dialog.getByText(/Whole model/, {exact:false}).first().waitFor()
 await btn('Done',dialog).click()
 const horst=await edit(hard,{linkage:{layout:'horst'}})
 await launch(horst)
 await open()
 await sel('Yoke surface',dialog).selectOption(anchor)
 await table.waitFor()
 await btn('Pivot A · moves',dialog).click()
 await fill('X offset',-14.3);await fill('Y offset',6.7);await fill('Rotation',8)
 await table.waitFor()
 await btn('Attach to bike',dialog).click()
 await btn('Attached to bike',dialog).waitFor()
 await ui.shot('attached')
 await btn('Link',dialog).click()
 await btn('3D',dialog).click()
 await dialog.locator('[data-yoke-anchor="A"]').waitFor()
 await dialog.locator('.ycStamps button').filter({hasText:'Sag'}).click()
 await p.waitForTimeout(400)
 await ui.shot('link-preview')
 await btn('All positions CSV',dialog).click()
 await waitForSave(()=>memory.exports.length===1)
 assert.match(await readFile(memory.exports[0],'utf8'),/On bike · Lower link A–B at A/)
 await btn('Done',dialog).click()
 const saved=await save()
 assert.equal(saved.hardware.choices?.yoke,horst.hardware.choices?.yoke)
 assert.deepEqual(saved.drawing.suspensionYoke,{layout:'horst',choice:anchor,...a})
 await launch(saved)
 await btn('Geometry',p.locator('.rail')).click()
 const art=p.locator('#design-svg [data-moving-yoke]').first()
 await art.waitFor()
 await ui.shot('bike')
 await btn('Complete bike').click();await btn('Line drawing').click()
 await art.waitFor()
 assert.equal(await art.locator('image,linearGradient').count(),0)
 assert.ok(await art.locator('[data-yoke-arm]').count()>=1)
 await btn('Line drawing').click();await btn('Complete bike').click()
 await p.getByTitle('Inspect frame in 3D').click()
 await sel('Assembly').selectOption('rear')
 await p.locator('.modelViewport canvas').waitFor()
 await p.waitForTimeout(560)
 await ui.shot('rear')
 await p.getByTitle('Export 3D view to SolidCraft').click()
 const output=p.getByRole('dialog',{name:'Print & export'})
 await btn('Save GLB',output).click()
 await waitForSave(()=>memory.exports.length===2)
 const glb=await readAssembly(memory.exports[1])
 assert.ok(glb.has('Suspension / Yoke · Drive')&&glb.has('Suspension / Yoke · Bridge'))
 await p.keyboard.press('Escape')
 await output.waitFor({state:'detached'})
 await btn('2D drawing').click()
 await open()
 await sel('Follow',dialog).selectOption('coupler')
 await sel('Anchor',dialog).selectOption('end')
 await fill('X offset',900)
 assert.ok(await btn('Update attachment',dialog).isDisabled())
 await fill('X offset',12)
 await btn('Update attachment',dialog).click()
 await btn('Attached to bike',dialog).waitFor()
 await btn('Done',dialog).click()
 const changed=await save()
 assert.equal(changed.drawing.suspensionYoke.pair,'coupler')
 assert.equal(changed.drawing.suspensionYoke.atEnd,true)
 const mismatched=await edit(changed,{linkage:{layout:'direct'}})
 await launch(mismatched)
 await btn('Geometry',p.locator('.rail')).click()
 assert.equal(await art.count(),0)
 await open()
 await dialog.getByText(/suspension layout changed/).waitFor()
 await btn('Update attachment',dialog).click()
 await btn('Attached to bike',dialog).waitFor()
 await btn('Remove attachment',dialog).click()
 await btn('Attach to bike',dialog).waitFor()
 await btn('Done',dialog).click()
 assert.equal((await save()).drawing.suspensionYoke,undefined)
 await p.keyboard.press('Control+z')
 await art.waitFor()
 await p.keyboard.press('Control+y')
 await art.waitFor({state:'detached'})
 assert.deepEqual(ui.errors,[])
 console.log('PASS independent saved placement, CSV, reopen, 2D color and line, 3D, parsed GLB, rebind, remove and undo')
}catch(e){await ui.shot('failed');console.log((await p.locator('body').innerText()).slice(-720));throw e}
finally{await ui.close()}
