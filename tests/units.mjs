// A display preference may never alter the model or full-scale manufacturing data.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {renderer} from './renderer.mjs'

const out=await build({entryPoints:['ui/math.ts'],bundle:true,format:'esm',write:false,platform:'node'})
const {parseLength,fmtU,compactU,displayDigits}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const near=(a,b,epsilon=1e-6)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<epsilon,a+' versus '+b)
for(const val of [undefined,null,NaN,1.3,-1,5,'4'])assert.equal(displayDigits(val),2)
for(const u of ['mm','in']){
  for(let d=0;d<=4;d++){
    assert.equal(displayDigits(d),d)
    assert.equal(fmtU(88.1381,u,d),(88.1381/(u==='in'?25.4:1)).toFixed(d))
  }
  assert.equal(compactU(25.4,u,4),u==='in'?'1':'25.4')
  for(const text of ['1 1/8"','1.125 in','1.125 inches','1 1/8″','1,125IN','9/8 inch'])near(parseLength(text,u),28.575)
  for(const text of ['35 mm','35MM','35 millimeters','35 millimetres','70/2 mm'])near(parseLength(text,u),35)
  near(parseLength('−0 1/4"',u),-6.35)
  near(parseLength('1/4',u),u==='mm'?.25:6.35)
  near(parseLength('1.25+1',u),u==='mm'?2.25:57.15)
  for(const bad of ['1 mm in','"','2°','32px','3/0 mm','1 2', '2mm + 1in'])assert.ok(!Number.isFinite(parseLength(bad,u)),bad)
}

const ui=await renderer({kernel:true,width:1360,height:850,dir:'.test-output/units'})
const {page:p,memory,call}=ui
const rail=p.locator('.rail'),inspector=p.locator('.inspector')
const field=(el,name)=>el.getByLabel(name,{exact:true})
const button=(el,name)=>el.getByRole('button',{name,exact:true})
const dialog=name=>p.getByRole('dialog',{name,exact:true})
const unit=(el,name)=>button(el.getByRole('group',{name:'Length units'}),name)
const flip=async(el,name)=>{
   await unit(el,name).click()
   assert.equal(await unit(el,name).getAttribute('aria-pressed'),'true')
}
const save=async()=>{
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<160&&!memory.saved;i++)await p.waitForTimeout(50)
 assert.ok(memory.saved)
 return memory.saved
}
const wait=async()=>p.locator('.bagDrawing[aria-busy=false]').waitFor()
const enter=async(el,name,v)=>{await field(el,name).fill(v);await field(el,name).press('Enter');await wait()}
const fits=async el=>assert.ok(await el.evaluate(n=>n.scrollWidth<=n.clientWidth+1),await el.evaluate(n=>n.className))
try{
 const bag={kind:'custom',width:65.375,grams:225,points:[[20,321],[263,437],[178,335],[31,269]].map(([x,y])=>({x,y})),
    zippers:[{a:[58,321],b:[189,386],face:'outer',width:6.35,color:'#ffab22'}]}
 const initial=await call('new',{bike:'trail',patch:{bags:[bag]}})
 memory.launch={doc:initial,path:''}
 await ui.load()
 await button(rail,'Frame').click()
 await field(inspector,'Tube to edit').selectOption('dt')
 const before=await save()
 await button(inspector,'Tube lengths').click()
 const tube=dialog('Tube lengths')
 await tube.getByText('Along a single line').waitFor()
 const data=async()=>{
   // Rough stock arrives with the async bend schedule, after the initial row.
   const row=tube.locator('[data-length="dt"] td')
   await row.nth(5).filter({hasText:/^\d/}).waitFor()
   return row.allTextContents()
 }
 const metric=await data()
 await flip(tube,'Inches')
 const inches=await data()
 for(const k of [1,2,3,4,5]){
    assert.match(inches[k],/^\d+\.\d{2}$/)
    near(+metric[k],+inches[k]*25.4,.133)
 }
 await fits(tube)
 await ui.shot('tube-lengths-in')
 await button(tube,'Done').click()
 assert.equal(await unit(inspector,'Inches').getAttribute('aria-pressed'),'true')
 for(let k=0;k<4;k++){await flip(inspector,'Millimeters');await flip(inspector,'Inches')}
 assert.deepEqual((await save()).design,before.design)
 await p.keyboard.press('Control+,')
 const prefs=dialog('Settings')
 assert.equal(await unit(prefs,'Inches').getAttribute('aria-pressed'),'true')
 const places=field(prefs,'Decimal places')
 assert.equal(await places.inputValue(),'2')
 await p.locator('.toast').first().waitFor({state:'detached'})
 await p.mouse.move(1,1)
 await ui.shot('decimals')
 await button(prefs,'Done').click()
 for(const d of [0,1,3,4,2]){
    await p.keyboard.press('Control+,')
    await places.selectOption(String(d))
    await button(prefs,'Done').click()
    await button(inspector,'Tube lengths').click()
    const changed=await data()
    for(const k of [1,2,3,4,5]){
       assert.equal(changed[k].split('.')[1]?.length??0,d)
       near(+metric[k],+changed[k]*25.4,.006+12.7*10**-d)
    }
    await button(tube,'Done').click()
 }
 assert.deepEqual((await save()).design,before.design)
 await p.waitForTimeout(550)
 assert.equal(memory.prefs.unit,'in')
 assert.equal(memory.prefs.digits,2)
 await p.goto('about:blank')
 await ui.load()
 await button(rail,'Frame Bags').click();await wait()
 const box=p.getByRole('region',{name:'Frame Bags',exact:true})
 assert.equal(await unit(box,'Inches').getAttribute('aria-pressed'),'true')
 const tab=name=>box.getByRole('tab',{name,exact:true}).click()
 await tab('Dimensions')
 assert.equal(await field(box,'Thickness').inputValue(),'2.57')
 assert.equal(await field(box,'Bag weight').inputValue(),'225')
 const thickness=field(box,'Thickness')
 await thickness.focus();await thickness.blur()
 await flip(box,'Millimeters')
 assert.equal(await thickness.inputValue(),'65.38') // kept the original 65.375
 await flip(box,'Inches')
 await thickness.fill('7');await thickness.press('Escape')
 await flip(box,'Millimeters')
 assert.equal(await thickness.inputValue(),'65.38')
 await flip(box,'Inches')
 await thickness.focus()
 await thickness.pressSequentially('2.57')
 await thickness.press('Enter');await wait()
 await flip(box,'Millimeters')
 assert.equal(await thickness.inputValue(),'65.28') // intentional 2.57 in is 65.278 mm
 await flip(box,'Inches')
 await enter(box,'Thickness','35 mm')
 assert.equal(await field(box,'Thickness').inputValue(),'1.38')
 await flip(box,'Millimeters')
 assert.equal(await field(box,'Thickness').inputValue(),'35')
 await enter(box,'Thickness','2 1/2"')
 assert.equal(await field(box,'Thickness').inputValue(),'63.5')
 await flip(box,'Inches')
 assert.equal(await field(box,'Thickness').inputValue(),'2.5')
 await fits(box);await ui.shot('bag-in')
 await tab('Appearance')
 await button(box,'Edit zippers (1)').click()
 const z=dialog('Zipper layout')
 assert.equal(await field(z,'Tape width').inputValue(),'0.25')
 await field(z,'Tape width').fill('3/8')
 await flip(z,'Millimeters')
 near(+await field(z,'Tape width').inputValue(),9.525,.006)
 await flip(z,'Inches')
 await fits(z)
 await ui.shot('zipper-in')
 await button(z,'Set zippers').click();await wait()
 await tab('Dimensions')
 await field(box,'Thickness').fill('2 3/4')
 // Clicking Apply blurs the number input. Use the newly solved revision once.
 memory.solveDelay=150
 await button(box,'Apply bags').click()
 await box.waitFor({state:'hidden'})
 const edited=(await save()).design.bags[0]
 near(edited.width,69.85)
 near(edited.zippers[0].width,9.525)
 assert.equal(edited.grams,225)
 assert.deepEqual(edited.points,before.design.bags[0].points)
 await button(rail,'Stays').click()
 await flip(p.locator('.desk'),'Millimeters')
 await fits(p.locator('.status'))
 await flip(p.locator('.desk'),'Inches')
 await p.locator('.bendtable').waitFor()
 assert.equal(await p.locator('.bendtable tbody tr').first().locator('td').nth(2).innerText(),'3.15')
 await ui.shot('stays-in')

 // Both entry points share a single precision. Preserve an existing preference
 // on upgrade. Ignore stale or malformed values before any number is drawn.
 memory.solveDelay=0
 memory.launch={doc:await call('new',{bike:'trail',patch:{g:{reach:445.1346732}}}),path:''}
 const drawingDigits=field(inspector,'Decimal places')
 for(const [saved,expected] of [[1,1],[3,3],[4,4],['4',2],[null,2],[-1,2],[7,2]]){
   // Let the outgoing drawing finish writing its preferences before simulating the next upgrade.
   await p.goto('about:blank')
   memory.prefs={digits:saved,unit:'in'}
   await ui.load()
   await button(rail,'Drawing').click()
   assert.equal(await drawingDigits.inputValue(),String(expected))
 }
 const raw=await save()
 const solved=await call('solve',{design:raw.design})
 for(const name of ['Millimeters','Inches']){
   await flip(inspector,name)
   for(let d=0;d<=4;d++){
     await drawingDigits.selectOption(String(d))
     const labels=await p.locator('#design-svg text').allTextContents()
     const reach=(solved.m.reach/(name==='Inches'?25.4:1)).toFixed(d)
     assert.ok(labels.includes(reach),reach+' missing from '+labels.join(' '))
     await fits(inspector)
     await p.keyboard.press('Control+,')
     assert.equal(await places.inputValue(),String(d))
     await button(prefs,'Done').click()
   }
 }
 assert.deepEqual((await save()).design,raw.design)
 assert.deepEqual(ui.errors,[])
 console.log('PASS 0–4 decimals, remembered length units, suffixes, fractions, precise non-mutating toggles on tubes, presets, custom bags and zippers')
}finally{await ui.close()}
