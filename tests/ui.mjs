// Real compiled interface and Rust solver. Browser calls to native file
// dialogs use isolated in-memory documents and a local artifact directory.
import {renderer} from './renderer.mjs'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {PDFDocument,PDFName} from 'pdf-lib'
import {unzipSync,strFromU8} from 'fflate'
import {PNG} from 'pngjs'
const ui=await renderer({width:1366,height:850})
const {page:p,memory,call}=ui
const wait=(ms=140)=>p.waitForTimeout(ms)
const click=(name,parent=p)=>parent.getByRole('button',{name,exact:true}).click()
const value=(name,parent=p)=>parent.getByLabel(name,{exact:true})
const dialog=p.getByRole('dialog')
const choose=(name,id,parent=p)=>value(name,parent).selectOption(id)
const set=async(name,n,parent=p)=>{
 const el=value(name,parent)
 await el.fill(String(n));await el.press('Enter');await wait()
}
const poll=async(fn,title)=>{
 for(let n=0;n<120;n++){if(await fn())return;await wait(70)}
 throw Error('Timed out waiting for '+title)
}
const save=async()=>{
 memory.saved=null
 await p.keyboard.press('Control+s')
 await poll(()=>memory.saved,'save')
 return memory.saved
}
const run=async(name,test)=>{
 await p.goto('about:blank')
 for(const k of ['prefs','launch','open','saved','proposal','draft'])delete memory[k]
 await ui.load()
 try{
   await test()
   assert.deepEqual(ui.errors,[])
   console.log('PASS',name)
 }catch(e){
   await ui.shot('failure')
   throw e
 }
}
const output=async(name)=>{
 const count=memory.exports.length
 await click(name)
 await poll(()=>memory.exports.length>count,name)
 return readFile(memory.exports.at(-1))
}
const pdf=async(num)=>{
 const data=await output('Save PDF')
 const file=await PDFDocument.load(data)
 if(num!==undefined)assert.equal(file.getPageCount(),num)
 const {width,height}=file.getPage(0).getSize()
 assert.ok(Math.abs(Math.min(width,height)-612)<.001)
 assert.ok(Math.abs(Math.max(width,height)-792)<.001)
 if(file.getPageCount()>1)assert.ok(file.catalog.has(PDFName.of('Outlines')))
 return file
}
const category=async n=>{await click(n,p.getByRole('group',{name:'Export category'}));await wait()}
try{
 await run('standards, independent front constraint, reversible geometry, save and reopen',async()=>{
   await click('New')
   await dialog.getByLabel('Project name').fill('Synthetic test')
   await choose('Hub spacing','super',dialog)
   await wait(220)
   await choose('Hub spacing','boost',dialog)
   await click('Geometry',dialog)
   await choose('Start the editor with','front',dialog)
   await dialog.getByRole('button',{name:/Create (bike|for review)/}).click()
   await value('Front-center').waitFor()
   let d=await save()
   assert.equal(d.name,'Synthetic test');assert.equal(d.design.g.hubWidth,148)
   assert.equal(d.design.g.frontMode,'front')
   const before=await call('solve',{design:d.design})
   await choose('Front end method','stack');await value('Reach').waitFor()
   assert.ok(Math.abs(+await value('Reach').inputValue()-before.m.reach)<.06)
   memory.solveDelay=350
   await set('Reach',478)
   await p.keyboard.press('Control+z')
   d=await save()
   assert.ok(Math.abs(d.design.g.reach-before.m.reach)<.001)
   await poll(async()=>Math.abs(+await value('Reach').inputValue()-before.m.reach)<.06,'undo while solving')
   memory.solveDelay=0
   await p.keyboard.press('Control+y')
   d=await save()
   assert.equal(d.design.g.reach,478)
   memory.open={doc:await call('read',{text:JSON.stringify(d),name:'sample.velo'}),path:'sample.velo'}
   await p.getByTitle('Open design (Ctrl+O)').click();await wait(280)
   assert.equal(await value('Reach').inputValue(),'478')
   await value('Reach').fill('482.25')
   assert.equal((await save()).design.g.reach,482.25)
 })
 await run('bender table, stay PDF, scale and one-sheet reprint',async()=>{
   await click('Stays');await p.locator('.bendtable').waitFor()
   await click('Stay PDF');await p.locator('.bookleaf').waitFor()
   const f=await pdf(3)
   assert.ok(f.getPage(1).getContentStream())
   await click('Next sheet')
   await p.getByText(/^Only sheet 2/).click()
   await pdf(1)
 })
 await run('mill conventions, paper wrap and two solid guide halves',async()=>{
   await click('Notching');await click('Off square')
   await click('Included');await click('Paper wrap');await p.locator('.sheetArt').first().waitFor()
   await click('3D guide');await click('B · Head tube');await click('Split pair')
   await p.locator('canvas').first().waitFor()
   const parts=unzipSync(await output('Save both STLs'))
   const solids=Object.entries(parts).filter(([k])=>k.toLowerCase().endsWith('.stl'))
   assert.equal(solids.length,2)
   for(const [,b] of solids)assert.equal(84+50*Buffer.from(b).readUInt32LE(80),b.byteLength)
 })
 await run('orientation keeps the end, stripe clocks and renderer in sync',async()=>{
   await click('Notching');await click('Check orientation')
   const object=p.locator('.objectView canvas')
   await object.waitFor();await wait(400)
   const checkFrame=async()=>{
      const image=PNG.sync.read(await object.screenshot())
      assert.ok(image.width>400&&image.height>160)
      let count=0
      for(let i=0;i<image.data.length;i+=4)if(image.data[i+1]<155)count++
      assert.ok(count>1200,'nonempty 3D view')
   }
   await checkFrame()
   const first=await p.locator('.clockMetric.orange b').innerText()
   await click('Turn to B');await wait(350);await checkFrame()
   const second=await p.locator('.clockMetric.orange b').innerText()
   assert.equal(first,'3:00');assert.equal(second,'9:00')
   await click('Into end');await wait();await checkFrame()
   await click('Joint detail');await wait()
   const b=await object.boundingBox()
   await p.mouse.move(b.x+140,b.y+90);await p.mouse.down()
   await p.mouse.move(b.x+230,b.y+115,{steps:5});await p.mouse.up()
   await p.getByText('Free orbit',{exact:true}).waitFor()
   await p.getByTitle('Fit view',{exact:true}).click()
   await click('On bike');await wait();await checkFrame()
   await click('Mill setup')
   assert.ok((await p.locator('.faceCue.pair').allInnerTexts()).includes('Away from you'))
 })
 await run('OneUp bar width, post envelope, wheel offset and 32-inch preset',async()=>{
   await click('Parts');await click('Compare bars & cuts')
   await choose('Handlebar','v2-800-50',dialog)
   await set('Cut width',760,dialog)
   await click('Use this setup');await wait()
   assert.equal(await value('Cut width').inputValue(),'760')
   await choose('Component group','Seatpost')
   for(const [k,n] of [['Clamp to stop',304],['Routing space',15],['Finished bore',31.6],['Frame minimum',120]])await set(k,n)
   await click('Compare OneUp V3 sizes');await p.locator('.posttable').waitFor()
   await click('Use this post')
   await click('Wheels');await click('Wheel build')
   await dialog.getByText('Try offset').click()
   await poll(async()=>await value('Rim offset',dialog).inputValue()==='-6','rim offset')
   await click('Done')
   await click('Front',p.getByRole('group',{name:'Edit wheel'}))
   await choose('front','32')
   await poll(async()=>await value('Outside diameter').inputValue()==='808','wheel diameter')
   const d=await save()
   assert.equal(d.design.g.frontBsd,686)
   assert.equal(d.design.g.barWidth,760)
 })
 await run('independent stay bridges, radial and developed datums, one-piece wrap',async()=>{
   await click('Stays');await click('Bridge');await click('Seatstays')
   await click('Add bridge');await wait()
   await p.getByText('Center hole',{exact:true}).click();await wait()
   const a=await save()
   const x=await call('solve',{design:a.design})
   for(const key of ['run','hole','axle','gap']){
    await choose('Bridge reference',key);await wait()
    const d=await save();assert.equal(d.design.g.bridgeSSMode,key)
    const trial=await call('solve',{design:d.design})
    assert.ok(Math.abs(x.m.bridgeSSRun-trial.m.bridgeSSRun)<.0001)
   }
   await click('Bridge PDF');await p.locator('.bookleaf').waitFor()
   await pdf(1)
   await p.keyboard.press('Escape');await wait()
   await click('Notches & wrap');await click('Paper wrap')
   await p.getByText('One-piece template',{exact:true}).waitFor()
   await click('Wrap PDF');await p.locator('.bookleaf').waitFor();await pdf(1)
 })
 await run('fork swap, gearing and fit views',async()=>{
   await click('Parts');await choose('Component group','Fork')
   await click('Compare travel positions');await choose('Try a different fork','lyrik150',dialog)
   await choose('rear','mx25',dialog);await wait()
   await click('Bottom out');await click('Done')
   await choose('Component group','Drivetrain')
   await click('Gear chart & cadence')
   await dialog.getByText('52T',{exact:true}).first().click();await click('Apply gear')
   await click('Fit');await p.locator('.fittray').waitFor();await click('Max extension')
   assert.ok((await p.locator('.fittray').innerText()).length>15)
 })
 await run('clearance trials, ring measurements, report and unchanged baseline',async()=>{
   await click('Clearance');await p.locator('.gapCard').waitFor()
   await click('Rear tire · Chainstay · Drive')
   await click('Compare sizes');await p.locator('.rangeTable').waitFor()
   await choose('Tire presets','29-26')
   await wait()
   assert.ok((await p.locator('.rangeTable').innerText()).length>40)
   await click('Chainring');await wait()
   const results=(await output('Save CSV')).toString()
   assert.ok(results.length>120&&!/NaN|undefined/.test(results))
   await click('Done')
   await click('32T ring · Chainstay · Drive')
   await set('Measured OD',150)
   assert.equal((await save()).design.g.ringDia,150)
   await set('Teeth',34)
   assert.equal((await save()).design.g.ringDia,0)
   await click('Cranks');await click('Left crank · Chainstay · Non-drive')
   await click('Clearance PDF');await p.locator('.bookleaf').waitFor();await pdf(1)
 })
 await run('3D assembly, handed views and non-destructive motion',async()=>{
   const before=await save()
   await p.getByTitle('Inspect frame in 3D').click()
   await p.locator('.modelViewport canvas').waitFor()
   const bar=p.getByRole('group',{name:'Frame view'})
   for(const [pose,stamp] of [['Rear','drive side right'],['Front','drive side left'],['Top','drive side below']]){
     await click(pose,bar)
     await p.locator('.viewStamp').filter({hasText:stamp}).waitFor()
   }
   await value('Preview steering').fill('50')
   await value('Preview fork compression').fill('65')
   await value('Preview crank').fill('180')
   await p.locator('.viewStamp b').filter({hasText:'Preview'}).waitFor()
   const now=await save()
   assert.deepEqual(now.design,before.design)
   await choose('Assembly','frame')
   assert.equal(await value('Preview steering').count(),0)
   await click('2D drawing')
   await p.getByTitle('Inspect frame in 3D').waitFor()
 })
 await run('cargo fit range, reversed boss datum, placement sheets and DXF',async()=>{
   await click('Parts')
   await choose('Component group','Cargo')
   await click('Place bosses')
   await set('Boss count',3,dialog)
   await click('Add row',dialog)
   await click('Bottle',dialog)
   await set('Bottom to boss',15,dialog)
   await click('Placement',dialog)
   await click('Try 115 mm',dialog)
   await poll(async()=>await p.locator('.mountTable').innerText().then(t=>t.includes('115.00')),'trial offset')
   await set('First center',120,dialog)
   await poll(async()=>await p.locator('.mountTable').innerText().then(t=>t.includes('120.00')),'new station')
   await choose('Measure boss row from','B',dialog)
   await poll(async()=>await value('First center',dialog).inputValue()==='254','reversed datum')
   await click('Apply layout',dialog)
   const d=await save()
   const result=await call('solve',{design:d.design})
   assert.equal(result.m.bossCount,5)
   assert.ok(result.m.postMargin>6.9&&result.m.postMargin<7.1)
   assert.deepEqual(result.mounts[1].marks.map(m=>m.a),[184,120])
   await click('Boss placement sheet')
   await pdf(2)
   await category('CAD')
   const file=(await output('Save DXF')).toString()
   assert.ok(file.includes('BOSS_2_ST')&&file.includes('CARGO_1'))
 })
 await run('packet, selectable full-size map and printer check',async()=>{
   await click('Export');await p.locator('.bookleaf').waitFor()
   await choose('Drawing type','Pack')
   await p.getByText('Paper wraps · 1:1',{exact:true}).click()
   await p.getByText('All four stays · 1:1',{exact:true}).click()
   const all=await pdf()
   assert.ok(all.getPageCount()>25)
   await choose('Drawing type','Full');await p.locator('.mapBoard').waitFor()
   const count=await p.locator('.mapBoard button').count()
   await p.getByRole('button',{name:/Skip [0-9]+ empty/}).click()
   const selected=await p.locator('.mapBoard button[aria-pressed="true"]').count()
   assert.ok(selected>0&&selected<count)
   await pdf(selected)
   await choose('Drawing type','Scale');await pdf(1)
 })
 await run('image, CAD layers, data bundle and CSV quoting',async()=>{
   await click('Export');await category('Image')
   await choose('Background','transparent')
   await choose('Width','1600')
   const png=PNG.sync.read(await output('Save PNG'))
   assert.equal(png.width,1600);assert.equal(png.data[3],0)
   assert.ok(png.data.some((a,i)=>i%4===3&&a===255))
   await click('SVG');assert.match((await output('Save SVG')).toString(),/xmlns="http:\/\/www.w3.org\/2000\/svg"/)
   await category('CAD')
   for(const [view,layer] of [['frame','HT_SKIN'],['stay','SIDE_TANGENTS'],['pattern','CUT_B']]){
     await choose('CAD type',view)
     const dxf=(await output('Save DXF')).toString()
     assert.ok(dxf.includes(layer))
     assert.ok(dxf.includes('$INSUNITS\r\n70\r\n4'))
     assert.ok(!/NaN|Infinity/.test(dxf))
   }
   await category('Data');await choose('Table','mill')
   assert.ok((await output('Save CSV')).toString().includes('"Included deg"'))
   await p.getByText('Bundle all nine tables',{exact:true}).click()
   const tables=unzipSync(await output('Save ZIP'))
   assert.equal(Object.keys(tables).length,9)
   assert.match(strFromU8(tables['bends.csv']),/Turn stock/)
 })
}finally{await ui.close()}

