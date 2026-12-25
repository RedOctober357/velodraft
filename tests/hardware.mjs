// Exercise original STEP fixtures in an isolated renderer and on the real solver.
// No supplier data, test-only import shortcuts or installed profile are used.
import {makePracticeParts} from '../packaging/hardware-models.mjs'
import {PDFDocument} from 'pdf-lib'
import {renderer} from './renderer.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const dir='.test-output/hardware'
const fixtures=await makePracticeParts(dir,true)
const ui=await renderer({kernel:true,width:1430,height:925,dir})
const {page:p,memory,call,shot}=ui
p.setDefaultTimeout(18000)
const wait=(ms=185)=>p.waitForTimeout(ms)
const el=(name,parent=p)=>parent.getByRole('button',{name,exact:true})
const click=(name,parent=p)=>el(name,parent).click()
const field=(name,parent=p)=>parent.getByLabel(name,{exact:true})
const dialog=p.getByRole('dialog')
const choose=async(name,id,parent=p)=>{await field(name,parent).selectOption(id);await wait(275)}
const set=async(name,n,parent=p)=>{const q=field(name,parent);await q.fill(String(n));await q.press("Enter");await wait()}
const practice=async(patch={},name='Workshop sample')=>{const doc=await call('new',{bike:'trail',name,patch});memory.launch={doc,path:'',source:name+'.velo'};await ui.load();await wait(300);return doc}
const round={h:19,w:19,h2:19,w2:19,taper:0,taperStart:0,wall:.9,wa:.9,wb:.9,la:0,lb:0,bends:[]}
const design={tubes:{cs:round,ss:{...round,h:15.9,h2:15.9,w:15.9,w2:15.9}}}
const open=async()=>{for(const a of ['Stays','Joints','Hardware fit'])await click(a);await dialog.locator('.hfLengths').waitFor();await wait()}
const savedDrawing=async()=>{
 for(let i=0;i<60&&!memory.saved;++i)await wait(75)
 assert(memory.saved?.design,'Save must reach the desktop before reopening')
 return memory.saved
}
const save=async()=>{memory.saved=null;await p.keyboard.press('Control+s');return savedDrawing()}

const near=(a,b,tolerance=1e-5)=>assert(Math.abs(a-b)<=tolerance,a+' versus '+b)
const toggle=async name=>{await dialog.getByRole('switch',{name}).click();await wait(240)}
const confirm=()=>toggle(/Confirm measured/)
const upload=async(name,ext='step',body)=>field('Choose hardware drawing',dialog).setInputFiles({
 name:name+'.'+ext,mimeType:'application/octet-stream',buffer:body||await readFile(fixtures[name])})
const pick=async text=>{
 const rows=field('STEP cylinder',dialog)
 await rows.waitFor({timeout:35000})
 const list=await rows.locator('option').allTextContents()
 const n=list.findIndex(s=>s.includes(text))-1
 assert(n>=0,'Missing '+text+' in '+list)
 await choose('STEP cylinder',String(n),dialog)
}
const pdf=async n=>{
 const index=memory.exports.length
 await click('Trial PDF',dialog)
 for(let i=0;i<200&&memory.exports.length===index;i++)await wait(75)
 const file=memory.exports[index]
 assert.match(file,/stay hardware[.]pdf$/)
 assert.equal((await PDFDocument.load(await readFile(file))).getPageCount(),n)
}
const verify=async title=>{
 console.log('PASS',title)
 assert.deepEqual(ui.errors,[])
}
const hardware=async(name='Practice')=>{
 await practice({...design,g:{rearTire:34,rearDia:690}},name)
 for(const b of ['Stays','Joints','Locate hardware points'])await click(b)
}
const apply=async(preview=false)=>{
 await toggle(/Keep 3D model/)
 if(preview)await click('Preview in 3D',dialog)
 await toggle(/I checked scale/)
 await click('Apply & review fit',dialog)
 await dialog.locator('.hfLengths').waitFor()
 await wait(360)
}
const hood=async (name='Practice hood',datum=0)=>{
 await upload(name)
 await pick('Bore Ø12')
 await click('Set axle center',dialog)
 await pick('Outer Ø36 × 25')
 await click('Use as chainstay hood',dialog)
 await click('Use as seatstay hood',dialog)
 if(datum)await set('Datum from hub',datum,dialog)
 await apply()
}
const yoke=async type=>{
 const plug=type==='plug'
 await hardware('Practice '+type+' fit')
 await click('Chainstay yoke',dialog)
 await upload('Practice '+type+' yoke','stp')
 await field('STEP cylinder',dialog).waitFor({timeout:35000})
 await choose('Projection','XY',dialog)
 await pick('Bore Ø40')
 await click('Set BB center',dialog)
 await pick(plug?'Z 48.74':'Z 47.42')
 // Test the wrong shoulder first, then correct it without losing the file.
 if(plug)await click('Shoulder at 2',dialog)
 else {
    await click('Mouth at 2',dialog)
    await set('Socket wall',1.9,dialog)
 }
 await click('Use as chainstay '+type,dialog)
 if(plug){await click('Reverse shoulder end',dialog);await wait(370)}
 await apply(true)
 await confirm()
 await click('Apply changes',dialog)
 await dialog.waitFor({state:'hidden'})
 const doc=await save()
 const res=await call('hardware_fit',{design:doc.design})
 assert.equal(res.fits.length,2)
 assert(doc.design.g.yokeFixed)
 near(doc.design.g.yokeLength,96)
 near(doc.design.g.yokeWidth,48)
 for(const f of res.fits){
    assert.equal(f.spec.kind,type)
    assert.equal(f.spec.end,'B')
    assert.equal(f.spec.datum,'part')
    near(f.spec.diameter,plug?17.04:19.2)
    near(f.spec.depth,plug?18:14)
    near(f.clearance,plug?.16:.2)
    near(f.face.x,-96)
    near(f.face.y,12)
    near(Math.abs(f.face.z),48)
 }
 return doc
}
const compare=async n=>{
 const label=dialog.locator('.meshSample')
 await label.filter({hasText:'Reference matches '+n+' samples'}).waitFor()
 assert(!await dialog.locator('.meshSample.mismatch').count())
}
const combo=async type=>{
 const draft=await yoke(type)
 await click('Locate hardware points')
 await hood('Practice hood',-14)
 await click('3D landing')
 await shot(type+'-before-match')
 await click('Match yoke axis')
 await wait(610)
 await shot(type+'-after-match')
 await click('Seatstay A')
 await click('Find a centered landing')
 await wait(460)
 await compare(720)
 await confirm()
 await click('Chainstay A')
 await compare(720)
 await confirm()
 await click('3D model')
 await shot(type+'-pair')
 await click('Yoke B')
 await compare(480)
 // A pattern from the previous view must not stretch the short B-end
 // display back to the dropout, nor leave its marker on the rear axle.
 const labels=dialog.locator('.modelViewport .objectMarks')
 await labels.getByText('Non-drive',{exact:true}).waitFor()
 const local=await labels.evaluate(svg=>Array.from(svg.querySelectorAll('circle'),el=>
    Number(el.getAttribute('cx'))/svg.viewBox.baseVal.width))
 assert(local.length===2&&local.every(x=>x>.25&&x<.75),String(local))
 await shot(type+'-joint')
 await click('Drive',dialog.locator('.partViewer'))
 await wait(240)
 const y=await labels.evaluate(svg=>Array.from(svg.querySelectorAll('text'),t=>Number(t.getAttribute('y'))))
 assert.equal(y.length,2)
 assert(Math.abs(y[0]-y[1])>20)
 await click('Orbit',dialog.locator('.partViewer'))
 await pdf(6)
 await click('Apply changes')
 await dialog.waitFor({state:'hidden'})
 const finished=await save()
 assert(finished)
 assert.equal(finished.version,9)
 assert.deepEqual(finished.design.stayJoints,draft.design.stayJoints)
 assert.equal(finished.design.hoods.length,4)
 assert(finished.design.hoods.every(h=>!h.draft&&h.od===36&&h.arc===180&&h.width===25&&h.inner===-14))
 assert.equal(finished.drawing.models.length,2)
 const restored=await call('read',{text:JSON.stringify(finished),name:'Example.velo'})
 assert.deepEqual(restored.drawing.models,finished.drawing.models)
 const res=await call('hardware_fit',{design:restored.design})
 for(const fit of res.fits){
    near(fit.deviation,0)
    assert.deepEqual(fit.holds,[])
 }
 for(const row of Object.values(res.rows)){
    assert(row.hood.fit.complete)
    assert(!row.hood.fit.neighbor.overlap)
    assert(row.hood.fit.neighbor.gap>0)
 }
 await writeFile(dir+'/'+type+'-pair.velo',JSON.stringify(restored))
 await verify('STEP '+type+', mirrored shoulders, matching two hoods, model check, six sheets, save and reopen')
 return restored
}

async function checkFinder(){
 await practice(design)
 for(const [term,key] of [['hardware fit','hardwareFit'],['step import','hardwarePoints'],['plug','hardwareEnds']]){
    await p.keyboard.press('Control+k')
    await field('Search tools and instructions').fill(term)
    await dialog.locator('#found-'+key+'[aria-selected=true]').waitFor()
    await p.keyboard.press('Enter')
    if(key==='hardwarePoints')await field('Choose hardware drawing',dialog).waitFor({state:'attached'})
    else await dialog.locator('.hfLengths').waitFor()
    await p.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
 }
 await verify('Exact tool, STEP import and plug find the right hardtail workspace')
}
async function checkSharedHood(){
 const pads=['cs','csL','ss','ssL'].map(id=>({id,x:36,y:0,od:36,inner:0,width:28,clock:0,arc:180,thickness:2,draft:true}))
await practice({...design,g:{rearTire:34,rearDia:690,csEndX:36,ssEndX:36,csEndY:0,ssEndY:0,csInset:-15,ssInset:-15},hoods:pads},'Shared hood practice')
await open();await wait(400);await shot('overlap20')

 assert.match(await dialog.locator('.padUse').innerText(),/Overlaps/)
 await click('Find a centered landing')
 await dialog.locator('.padUse').filter({hasText:/mm to /}).waitFor()
 await shot('separated')
 await verify('Footprints share one hood, overlap is detected and a centered alternative found')
}

async function checkHoodDetail(){
 await hardware('Incomplete surface')
 await upload('Broken','step',Buffer.from('ISO-10303-21;\nHEADER;'))
 await dialog.getByText(/Choose a complete plain-text STEP/).waitFor()
 await hood('Interrupted hood')
 await click('3D landing',dialog)
 await click('Find a centered landing')
 await dialog.locator('.meshSample.mismatch').filter({hasText:/[1-9][0-9]* of 720 samples/}).waitFor()
 await shot('cutout')
 await pdf(4)
 await verify('Incomplete files refused and a cutout in a hood detected against retained triangles')
}
async function checkClicks(){
 await hardware('Landing movement')
 await hood()
 await click('3D landing',dialog)
 await click('Face on',dialog)
 await wait(270)
 const map=field('Place stay on hood',dialog)
 const box=await map.boundingBox()
 const move=async (x,y)=>{
    await p.mouse.click(box.x+box.width/2+x,box.y+box.height/2+y)
    await wait(575)
    return [Number(await field('Angle on hood').inputValue()),Number(await field('Landing out from hub').inputValue())]
 }
 const a=await move(0,0)
 const b=await move(0,41)
 assert(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])>1)
 await click('Find a centered landing')
 await wait(560)
 await compare(720)
 await click('Seatstay A',dialog)
 await click('Find a centered landing',dialog)
 await compare(720)
 await click('Non-drive',dialog)
 await compare(720)
 await p.setViewportSize({width:970,height:640})
 await wait()
 assert(await dialog.evaluate(e=>e.clientWidth>=e.scrollWidth-1))
 await shot('compact-landing')
 await p.setViewportSize({width:1430,height:925})
 await verify('Physical 3D landing pick, recenter, both hands and small-screen layout')
}
async function checkSaved(pair){
 memory.launch={doc:pair,path:'',source:'Example.velo'}
 await ui.load()
 await wait(450)
 await click('Complete bike')
 await click('Line drawing')
 for(const key of ['dropout','yoke']){
    const shape=p.locator('#design-svg [data-placed-part='+key+']').first()
    await shape.waitFor()
    assert((await shape.getAttribute('d')).split('M').length>2)
 }
 await open()
 await compare(720)
 await click('Non-drive')
 await compare(720)
 await click('Yoke B')
 await compare(480)
 await click('Drive')
 await compare(480)
 await click('Seatstay A')
 await compare(720)
 await click('Cancel',dialog)
 await click('Share with AI')
 await toggle(/Share this design/)
 assert(memory.shared)
 assert(!memory.shared.drawing?.models)
 assert(!JSON.stringify(memory.shared).includes('tri1'))
 await toggle(/Share this design/)
 await click('Done',dialog)
 await click('Placed hardware')
 await field('X shift',dialog).waitFor()
 await set('X shift',3,dialog)
 await click('Apply models')
 const edited=await save()
 assert.equal(edited.drawing.models[0].x,3)
 assert.deepEqual(edited.design,pair.design)
 await verify('Saved reference masks, matching on both sides, private model data and independent shifts')
}
async function checkLibrary(partSource){
 memory.launch={doc:partSource,path:'',source:'Practice.velo'}
 await ui.load()
 await click('Library')
 const preset=async(category,name)=>{
  await choose('Save current',category);await field('Preset name').fill(name)
  await p.getByRole('switch',{name:/Store model with preset/}).click()
  await click('Save preset');await wait(685)
  assert(memory.prefs.parts.find(row=>row.name===name)?.reference)
  assert(!JSON.stringify(memory.prefs.parts).includes('tri1'))
 }
 await preset('Chainstay yoke','Practice BB')
 await preset('Dropout pair','Practice axle')
 await preset('Stay set','Practice combo')
 await practice(design)
 const browse=async(t,model=true)=>{
  await click('Library');await click('Browse library')
  await choose('Library source','custom',dialog);await field('Search parts').fill(t);await wait(575)
  const toggle=dialog.getByRole('switch',{name:/Include saved model/})
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  if(model)await toggle.click()
  await wait(480)
 }
 const use=async(t,model)=>{
  await browse(t,model)
  await shot('library-'+t.replaceAll(' ',''))
  await click('Apply part',dialog);await dialog.waitFor({state:'hidden'})
  const doc=await save()
  return doc
 }
 const first=await use('Practice axle',false)
 assert(!first.drawing.models?.length)
 const second=await use('Practice BB',true)
 assert.equal(second.drawing.models?.[0].mount,'yoke')
 assert.equal(second.design.stayJoints?.length,2)
 assert.equal(second.design.hoods.length,4)
 const last=await use('Practice combo',true)
 assert.equal(last.drawing.models.length,2)
 assert(last.design.stayJoints.every(j=>j.draft))
 assert(last.design.hoods.every(j=>j.draft))
 await p.keyboard.press('Control+z');await wait(400)
 assert.equal((await save()).drawing.models.length,1)
 await browse('Practice combo',false)
 await click('Remove',dialog);await click('Confirm removal',dialog);await wait(620)
 assert.equal(memory.references.size,2)
 assert(!memory.prefs.parts.some(p=>p.name==='Practice combo'))
 await verify('Mechanic presets, opt-in library models, selective transfer, undo and removal')
}
async function checkSquare(){
 const mk=(id,end,plug)=>({id,end,kind:plug?'plug':'socket',datum:'part',diameter:plug?17.1:19.15,depth:14,gap:.35,wall:1.5,draft:false,name:'Practice'})
const patch={...design,g:{yoke:true,yokeLength:115,yokeWidth:47,csEndX:42,csEndY:-10,ssEndX:35,ssEndY:18},stayJoints:['cs','csL'].flatMap(id=>[mk(id,'A',false),mk(id,'B',true)])}
await practice(patch);await click('Notching');await choose('Notch tube','cs');await wait(400);assert.equal(await p.locator('.squareEnd').count(),2)
 assert.equal(await p.getByText('Square cut · no hole saw',{exact:true}).count(),2)
 await shot('square')
await el('3D cutaway').last().click();await wait(600);await shot('plug-cut-new20')
 await verify('Square cuts at both ends, no saw or false notching pattern')
}
// Compare the same independent yoke inputs through the flat-drawing
// workflow and actual STEP import. Check the physical tube end as well
// as the saved dimensions and both hands on the solved bike.
async function flatYoke(type,reference){
 const plug=type==='plug'
 await hardware('Flat '+type)
 for(const name of ['Chainstay yoke','Try a '+type])await click(name,dialog)
 await wait(300)
 const mark=async(x,y)=>{
    const coords=await field('Hardware side drawing',dialog).evaluate((el,q)=>{
      const m=new DOMPoint(...q).matrixTransform(el.getScreenCTM());return [m.x,m.y]
    },[x,y])
    await p.mouse.click(...coords);await wait(100)
 }
 const x=-Math.sqrt(450**2-58**2)+112,y=44,z=28
 const k=(plug?18:-14)/Math.hypot(x,y,z)
 await mark(136,46)
 await click('Measure plug or socket')
 await mark(40,34)
 await mark(40+k*x,34-k*y)
 await click('Swap',dialog)
 assert.match(await dialog.innerText(),/points away/)
 await click('Swap',dialog)
 await toggle(/Pick diameter on drawing/)
 for(const sign of [-1,1]){
    const r=(plug?8.52:9.6)/Math.hypot(x,y)
    await mark(40+k*x*.55+sign*r*y,34-k*y*.55+sign*r*x)
 }
 await shot('measure-'+type)
 await set('End clearance',plug?19:14)
 assert(await el('Use measured '+type,dialog).isDisabled())
 await set('End clearance',0)
 await click('Use measured '+type,dialog)
 await dialog.locator('.stepReading').waitFor()
 await toggle(/I checked scale/)
 // Send exactly one save as soon as Apply removes the dialog. A
 // passive effect would still see the previous modal at this point.
 memory.saved=null
 await dialog.evaluate(node=>{
    const observer=new MutationObserver(()=>{
       if(node.isConnected)return
       observer.disconnect()
       const key=new KeyboardEvent('keydown',{key:'s',ctrlKey:true,bubbles:true,cancelable:true})
       document.body.dispatchEvent(key)
       window.immediateSaveHandled=key.defaultPrevented
    })
    observer.observe(document.body,{subtree:true,childList:true})
 })
 await dialog.getByRole('button',{name:/^Apply (as layout|points)$/}).click()
 await dialog.waitFor({state:'hidden'})
 assert.equal(await p.evaluate(()=>window.immediateSaveHandled),true,'Ctrl+S immediately after Apply')
 const editable=await savedDrawing(),doc=await call('read',{text:JSON.stringify(editable),name:'Saved.velo'})
 const {g,stayJoints}=doc.design
 assert(g.yokeFixed)
 assert.equal(stayJoints.length,2)
 for(const key of ['yokeLength','yokeWidth','yokeRise','yokeOffset'])near(g[key],reference.design.g[key])
 for(const j of stayJoints){
    const old=reference.design.stayJoints.find(k=>k.id===j.id)
    assert(j.draft)
    assert.equal(j.kind,type);assert.equal(j.end,'B');assert.equal(j.datum,'part')
    for(const key of ['diameter','depth','gap','wall'])near(j[key],old[key])
    near(j.axis.elevation,old.axis.elevation)
    near(j.axis.splay,old.axis.splay)
 }
 const trial=await call('hardware_fit',{design:{...reference.design,stayJoints:stayJoints.map(j=>({...j,draft:false}))}})
 const expected=await call('hardware_fit',{design:reference.design})
 for(const f of trial.fits){
    const other=expected.fits.find(r=>r.spec.id===f.spec.id)
    for(const key of ['face','cut','tip','stop'])for(const coord of ['x','y','z'])near(f[key][coord],other[key][coord])
    for(const key of ['clearance','engagement','deviation'])near(f[key],other[key])
    assert.deepEqual(f.holds,[])
 }
 await verify('Side drawing and STEP '+type+' have the same direction, length, diameter, face and physical cuts')
}
try{
 await checkFinder()
 const pair=await combo('plug')
 const socket=await combo('socket')
 await flatYoke('plug',pair)
 await flatYoke('socket',socket)
 await checkSharedHood()
 await checkHoodDetail()
 await checkClicks()
 await checkSaved(pair)
 await checkLibrary(pair)
 await checkSquare()
} catch(e){
 await shot('error')
 throw e
} finally {await ui.close()}
