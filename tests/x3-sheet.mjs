import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {unzipSync,strFromU8} from 'fflate'
import {renderer} from './renderer.mjs'

const dir='.test-output/x3-sheet'
const ui=await renderer({width:1560,height:1020,dir})
const {page:p,call,memory}=ui
const bench=p.getByTestId('suspension')
const btn=(label,root=bench)=>root.getByRole('button',{name:label,exact:true})
const tap=(label,root=bench)=>btn(label,root).click()
const field=(row,name)=>p.getByLabel('X3 row '+row+' '+name,{exact:true})
const fill=(i,k,n)=>field(i,k).fill(''+n)
const save=async()=>{
 const n=memory.exports.length
 await tap('Save check kit')
 for(let k=0;k<240&&memory.exports.length===n;k++)await p.waitForTimeout(40)
 assert.equal(memory.exports.length,n+1,(await bench.innerText()).slice(-650))
 return unzipSync(await readFile(memory.exports.at(-1)))
}
const open=async(layout,find=false,patch={})=>{
 const doc=await call('new',{bike:'trail',layout,patch,name:'Paper Birch'})
 doc.notes='Private test notes'
 memory.launch={doc,path:''}
 await p.goto('about:blank')
 await ui.load()
 if(find){
  await p.keyboard.press('Control+k')
  const search=p.getByLabel('Search tools and instructions',{exact:true})
  await search.fill('X3 worksheet');await search.press('Enter')
 }else{
  await tap('Suspension',p.locator('.rail'))
  await tap('Check data')
  await tap('X3 worksheet')
 }
 await p.locator('[data-testid=suspension][aria-busy=false]').waitFor()
 await p.getByTestId('x3-sheet').waitFor()
 return doc
}
const fits=async()=>assert.ok(await p.getByTestId('x3-sheet').evaluate(e=>e.scrollWidth-e.clientWidth<3))
const table=p.getByTestId('deltas').filter({visible:true})
try{
 const doc=await open('horst',true)
 await fits()
 await ui.shot('worksheet')
 assert.ok(await btn('Compare X3 readings').isDisabled())
 await tap('Full bike')
 await tap('Linkage')
 const files=await save()
 await writeFile(dir+'/Horst-practice-check.zip',await readFile(memory.exports.at(-1)))
 assert.deepEqual(Object.keys(files).sort(),['Read me.txt','blank.csv','pins.jpg','top-out.csv'])
 assert.equal(files['pins.jpg'][0],255)
 assert.equal(files['pins.jpg'][1],216)
 await writeFile(dir+'/pins.jpg',files['pins.jpg'])
 const setup=strFromU8(files['Read me.txt']),coords=strFromU8(files['top-out.csv'])
 assert.ok(setup.includes('Fixed pivots A D E')&&setup.includes('Axle carrier  B C R'))
 assert.ok(!setup.includes('Private')&&!coords.includes('Private')&&!setup.includes(doc.name))
 assert.match(coords,/"B","Horst pivot",-423,-9/)
 assert.match(coords,/"CG","Center of mass at top-out",30,740/)
 assert.ok(strFromU8(files['blank.csv']).split('\r\n').slice(1,-1).every(row=>row.split(',').slice(1).every(z=>z==='')))
 // Verify the scale in the JPEG against the measured centers independently.
 const pixels=await p.evaluate(async base64=>{
  const image=new Image()
  image.src='data:image/jpeg;base64,'+base64
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=image.width;canvas.height=image.height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0)
  return {width:image.width,height:image.height,pins:[[-455,12],[770.9866958867926,12],[-423,-9],[0,0]].map(([x,y])=>{
   const scale=3600/(770.9866958867926+455+744)
   const px=Math.round(104+(x+455+372)*scale),py=Math.round(104+(740-y)*scale)
   return [...ctx.getImageData(px,py,1,1).data].slice(0,3)
  })}
 },Buffer.from(files['pins.jpg']).toString('base64'))
 assert.ok(pixels.width>=3808&&pixels.height>2000)
 assert.ok(pixels.pins.every(([r,g,b])=>r<95&&g<130&&b<175),JSON.stringify(pixels))
 await p.getByLabel('Source or X3 version',{exact:false}).fill('Manual entry test')
 await fill(1,'Travel',0);await field(1,'Travel').press('Enter')
 assert.ok(await field(2,'Travel').evaluate(e=>e===document.activeElement))
 await fill(1,'Axle ΔX','0')
 await fill(4,'Leverage','3,15')
 await fill(4,'Fork',152);await tap('Compare X3 readings')
 await bench.getByText(/Row 4 .* fork compression/).waitFor()
 await fill(4,'Fork',0);await fill(4,'Shock',-2)
 await tap('Compare X3 readings')
 await bench.getByText(/Row 4 .*Position must/).waitFor()
 await fill(4,'Shock','16.5');await fill(4,'Anti-rise','5deg')
 await tap('Compare X3 readings');await bench.getByText(/Row 4 .*Enter a number/).waitFor()
 await fill(4,'Anti-rise','')
 await tap('Compare X3 readings')
 await table.waitFor()
 assert.equal(await table.locator('tbody tr').count(),3)
 await ui.shot('results')
 await tap('Vertical travel · mm')
 assert.equal(await table.count(),0)
 assert.equal(await field(1,'Shock').inputValue(),'')
 await fill(1,'Shock','0')
 await tap('Add position')
 await fill(8,'Travel','50');await fill(8,'Axle ΔX','−0.1')
 const travel=await save()
 assert.match(strFromU8(travel['readings.csv']),/50,,-0.1,/)
 assert.ok(!strFromU8(travel['readings.csv']).includes('3.15'))
 await tap('Shock · mm')
 assert.equal(await field(4,'Leverage').inputValue(),'3,15')
 const filled=await save()
 assert.equal(Object.keys(filled).length,6)
 assert.ok(strFromU8(filled['Read me.txt']).includes('Manual entry test'))
 assert.ok(strFromU8(filled['Read me.txt']).includes('Unrecorded channels  Anti-squat, Anti-rise, Kickback'))
 const rows=strFromU8(filled['readings.csv']).trim().split('\r\n')
 assert.deepEqual(rows.slice(1),['0,0,0,,,,,','16.5,,,3.15,,,,0'])
 const deltas=strFromU8(filled['differences.csv'])
 assert.match(deltas,/"Wheel travel","mm",0,0,0/)
 assert.equal(deltas.trim().split('\r\n').length,4)
 await tap('Paste a table')
 const text=p.getByLabel('Reference readings',{exact:true})
 await text.fill(rows.join('\n'));await tap('Compare readings')
 await table.waitFor()
 assert.equal(await table.locator('tbody tr:visible').count(),3)
 await tap('X3 worksheet')
 await fill(4,'Leverage','')
 assert.equal(await table.filter({visible:true}).count(),0)
 await tap('Compare X3 readings')
 await bench.getByText(/Row 4 .*Fork sets/).waitFor()
 await tap('Paste a table');assert.ok((await text.inputValue()).includes('3.15'))
 await tap('X3 worksheet')
 for(const layout of ['floating','driven','twin','high','direct','six']){
  await open(layout,false,{g:{rearDia:706,frontDia:744,drop:5}})
  await fits()
  const q=await save()
  const txt=strFromU8(q['Read me.txt'])
  assert.match(txt,/Wheel radii, front 372  \/  rear 353/)
  if(layout==='floating')assert.ok(txt.includes('Lower arm  A B E')&&!txt.includes('Fixed pivots A D E'))
  if(layout==='six')assert.match(txt,/Shock rocker/)
  if(layout==='direct')assert.match(txt,/Swingarm  A R F/)
  assert.ok(q['pins.jpg'].length>30000)
 }
 await p.setViewportSize({width:1100,height:760})
 await fits();await ui.shot('compact')
 assert.deepEqual(ui.errors,[])
 console.log('PASS X3 worksheet · seven layouts, calibrated JPEG, saved kit, observed zeros, axis and fork controls, search and CSV round trip')
}catch(e){await ui.shot('failed');console.log((await p.locator('body').innerText()).slice(-655));throw e}
finally{await ui.close()}
