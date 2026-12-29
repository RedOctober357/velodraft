// Synthetic yoke checks use the production solver and sheet generators.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {renderer} from './renderer.mjs'

const mods={types:'firstPrefs','print/svg':'sheetSvg','print/frame':'frameDefault,fullArt',
 'print/fixture':'fixtureDrawing','print/rear':'pairPlot','print/partChecks':'partChecks',
 'print/hardware':'hardwareSheets','scene/yokeBody':'yokeArm,yokeMesh,yokeWeb','scene/model':'Shell',
 'hardwareFit':'yokeDims,setYoke,changeSet,stratoYoke','rearPartsData':'identity,installedPart','print/yoke':'printedYoke'}
const contents=Object.entries(mods).map(([k,v])=>"export {"+v+"} from './ui/"+k+"'").join('\n')
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:'.test-output/yoke-offset.cjs'})
const f=createRequire(import.meta.url)('../.test-output/yoke-offset.cjs')
const ui=await renderer({width:1220,height:750})
const {memory,call,page:p}=ui
p.setDefaultTimeout(6500)
const update=(doc,patch)=>call('update',{doc,patch})
const scene=async doc=>({doc,s:await call('solve',{design:doc.design}),shop:f.firstPrefs.shop,print:f.firstPrefs.print})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const tap=async(name,root=p)=>button(name,root).click()
const input=(name,root=p)=>root.getByRole('textbox',{name,exact:true})
const set=async (field,value)=>{await field.fill(value);await field.press('Enter')}
const save=async()=>{
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<90&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.ok(memory.saved)
 return memory.saved
}
const apply=(doc,id)=>update(doc,{framePart:{slot:'yoke',id}})
const check=async(doc,offset,base,left=false)=>{
 const ctx=await scene(doc)
 const {x,f:actual,length}=f.yokeDims(doc.design.g,left?'csL':'cs')
 close(actual,offset);close(x,base);close(length,base+offset)
 const a=f.yokeArm(ctx,left)
 close(Math.hypot(a.stop.x,a.stop.y),base+offset)
 assert.ok(a.rows[0].ring.every(q=>Math.abs(Math.hypot(q.x,q.y)-doc.design.tubes.bb.h/2)<1e-6),'web seats on shell')
 close(f.printedYoke(ctx,left).stop.x,a.stop.x)
 return ctx
}

try{
 const newBike=await call('new',{bike:'trail',choices:{shell:'t4773'}})
 const start=await update(newBike,{g:{csShift:0},tubes:{cs:{h:19,h2:19,w:19,w2:19,wa:.9,wb:.9,wall:.9,bends:[]}}})
 for(const [family,base] of [['mtb',95.583],['gravel',107.88]]){
   const t47=await apply(start,'strato-'+family+'-t47')
   const standard=await update(start,{choices:{shell:'bsa73'},tubes:{bb:{h:38.1,w:38.1,h2:38.1,w2:38.1}}})
   const bsa=await apply(standard,'strato-'+family+'-bsa')
   const zero=await check(bsa,0,base)
   const nominal=await check(t47,6.35,base)
   // A 1.5 in stock seat and a 2 in shell differ by 1/4 in radially.
   // Compare both sides against the outer tangent, not just the BB center.
   const stock=await update(await update(bsa,{choices:{shell:'bsa73'}}),
     {tubes:{bb:{h:38.1,w:38.1,h2:38.1,w2:38.1}}})
   const small=await check(stock,0,base)
   for(const left of [false,true]){
     const before=f.yokeArm(small,left),after=f.yokeArm(nominal,left)
     close(before.r,19.05);close(after.r,25.4)
     close(before.length-before.r,after.length-after.r)
     close(after.stop.z,before.stop.z)
     for(const i of [1,3,5,7]){
       const ab=before.rows[i].center,cd=after.rows[i].center
       close(Math.hypot(cd.x,cd.y)-Math.hypot(ab.x,ab.y),6.35)
       close(ab.z,cd.z)
     }
   }
   const saved=structuredClone(t47)
   for(const [value,doc] of [[0,bsa],[6.35,t47],[-3,await update(t47,{g:{yokeOffset:-3}})]]){
     const ctx=await check(doc,value,base,true)
     const mesh=new f.Shell()
     const pair=f.yokeMesh(mesh,ctx,()=>true,true)
     assert.ok(mesh.parts().length&&mesh.parts().every(p=>p.data.every(Number.isFinite)))
     close(pair.left.stop.x,pair.drive.stop.x)
     close(pair.left.stop.z,-pair.drive.stop.z)
     const plan=f.pairPlot(ctx,'cs',120,true)
     const frame=f.fullArt(ctx,{...f.frameDefault,dimensions:false,view:'frame'}).raw
     const jig=f.fixtureDrawing(ctx)
     const patterns=await call('patterns',{design:doc.design})
     const setup=f.hardwareSheets(ctx,patterns),checks=f.partChecks(ctx,patterns)
     assert.equal(setup.length,2);assert.equal(checks.length,2)
     assert.equal(plan.items.filter(t=>t.layer==='STAY_HARDWARE'&&t.d?.length>600).length,3)
     assert.ok(frame.items.some(t=>t.layer==='STAY_HARDWARE'&&t.d?.length>600))
     for(const q of [plan,frame,jig,...setup,...checks])assert.doesNotMatch(f.sheetSvg(q),/NaN|Infinity|undefined/)
     for(const q of [...setup,...checks]){
       const svg=f.sheetSvg(q)
       assert.ok(svg.includes(String(+(value+base).toFixed(3))),'actual shoulder run')
       assert.ok(svg.includes('HOLD'),'unknown plug retains hold')
       if (value!==0)assert.ok(svg.includes((value>0?'+':'')+value),'signed BB offset')
     }
     for(const q of checks)assert.ok(q.items.some(a=>a.drawing?.items.some(v=>v.layer==='PART_CONTEXT'&&v.dash?.length)),'dashed illustration')
     const placed=structuredClone(ctx)
     placed.doc.drawing.models=[{mount:'yoke',side:'drive',visible:true}]
     assert.equal(f.printedYoke(placed,false),undefined)
   }
   for(const id of ['cs','csL']){
      close(zero.s.tubes[id].a.x,nominal.s.tubes[id].a.x)
      assert.ok(zero.s.tubes[id].length>nominal.s.tubes[id].length+6)
   }
   const d=t47.design
   const edited={...d,g:f.setYoke(d.g,'cs',{f:0,x:d.g.yokeLength})}
   const kept=await update(t47,f.changeSet(d,edited))
   close(kept.design.g.yokeLength,d.g.yokeLength)
   close(f.stratoYoke(start,start.design,family==='mtb').g.yokeLength,base+6.35)
   assert.deepEqual(saved,t47)
 }
 console.log('PASS signed yoke placements, both shoulders and the BB seat in 3D, both hands on frame, fixture, plan and check sheets')
 const older=await update(await apply(start,'strato-mtb-t47'),{g:{yokeOffset:0}})
 const imported=structuredClone(older)
 delete imported.hardware.choices.yoke
 imported.hardware.yoke='STRATO_MTB'
 imported.design.g.bbStandard='Check shell'
 assert.equal(f.identity(imported,'yoke'),'strato-mtb-imported')
 assert.equal(f.installedPart(imported,'yoke').shell,undefined)
 memory.launch={doc:older,path:''}
 await ui.load()
 await tap('Frame',p.locator('.rail'))
 await tap('Yokes')
 const offset='BB offset (F)'
 const box=input(offset)
 const total=p.locator('[data-offset-side=both] .yoDistance b')
 const waitTotal=text=>total.filter({hasText:text}).waitFor()
 await waitTotal('95.58 mm')
 await tap('Use +6.35 mm')
 await waitTotal('101.93 mm')
 close(+(await box.inputValue()),6.35)
 const applied=await save()
 close(applied.design.g.yokeLength,101.933)
 assert.equal(applied.hardware.choices.yoke,'strato-mtb-t47')
 await p.keyboard.press('Control+z');await waitTotal('95.58 mm')
 await set(box,'-3.5')
 await waitTotal('92.08 mm')
 await tap('Zero offset');await waitTotal('95.58 mm')
 await tap('Inches',p.locator('.lengthUnits').first())
 await set(box,'0.25')
 await waitTotal('4.01 in')
 await tap('Inspect in 3D')
 const dlg=p.getByRole('dialog',{name:'Inspect hardware'})
 await tap('Top',dlg)
 await dlg.getByRole('switch',{name:'Show BB'}).click()
 assert.match(await dlg.locator('.brHint').innerText(),/6\.35.+101\.933.+50\.8/)
 await tap('Close preview',dlg)
 await tap('Fit yoke to stays')
 const fit=p.locator('.hfDialog')
 await tap('Millimeters',fit)
 await tap('Position',fit)
 const arms=fit.locator('[data-yoke-projection=top]')
 await arms.first().waitFor()
 assert.equal(await arms.count(),2)
 const original=await arms.first().getAttribute('d')
 await set(input(offset,fit),'-2')
 await p.waitForFunction(s=>document.querySelector('[data-yoke-projection=top]')?.getAttribute('d')!==s,original)
 await tap('Cancel',fit)
 await waitTotal('101.93 mm')
 await tap('Fit yoke to stays')
 await fit.getByRole('switch',{name:'Independent yoke points'}).click()
 await tap('Non-drive',fit)
 await set(input(offset,fit),'2')
 await tap('Apply layout',fit)
 await fit.waitFor({state:'hidden'})
 await p.locator('[data-offset-side=left]').waitFor()
 const both=await save()
 close(both.design.g.leftYokeLength,97.583);close(both.design.g.yokeLength,101.933)
 await p.goto('about:blank')
 memory.launch={doc:both,path:''}
 await ui.load()
 await tap('Frame',p.locator('.rail'));await tap('Yokes')
 assert.equal(await input('Drive BB offset (F)').inputValue(),'6.35')
 assert.equal(await input('Non-drive BB offset (F)').inputValue(),'2')
 await tap('Yoke model')
 await p.locator('.hnFlyout button[data-id="strato-gravel-t47"]').click()
 await button('Use yoke').waitFor();await waitTotal('114.23 mm')
 await tap('Use yoke')
 await button('Fit yoke to stays').waitFor()
 assert.equal(await box.inputValue(),'6.35')
 await tap('Yoke placement & sides')
 await input(offset).waitFor()
 await set(input(offset),'0')
 await p.waitForFunction(()=>document.querySelector('input[aria-label="Length from BB"]')?.value==='107.88')
 // Pick the shell the same way a builder does. An OD edit should
 // not require revisiting the yoke or pressing Use on either hand.
 await tap('Frame',p.locator('.rail'))
 await p.getByRole('combobox',{name:'Tube to edit'}).selectOption('bb')
 const shell=p.getByRole('combobox',{name:'Shell standard'})
 const follow=p.getByRole('switch',{name:'Follow BB OD'})
 const shown=p.locator('.yoTrack .yoDistance b')
 const expectF=async value=>{await shown.filter({hasText:value+' mm'}).waitFor()}
 await shell.selectOption('bsa73')
 await expectF('+0.95')
 let a=await save()
 assert.equal(a.hardware.choices.yoke,'strato-gravel-bsa')
 close(a.design.g.yokeLength,108.83)
 await set(input('Outside diameter'),'38.1')
 await expectF('0')
 await shell.selectOption('t4773')
 await expectF('+6.35')
 await p.keyboard.press('Control+z')
 await expectF('0')
 await follow.click()
 await p.locator('.yoTrack[data-auto=false]').waitFor()
 await shell.selectOption('t4773')
 await p.waitForFunction(()=>document.querySelector('input[aria-label="Outside diameter"]')?.value==='50.8')
 close((await save()).design.g.yokeOffset,0)
 await follow.click()
 await expectF('+6.35')
 a=await save()
 close(a.design.g.yokeLength,114.23)
 assert.equal(a.hardware.choices.yoke,'strato-gravel-t47')
 console.log('PASS Follow BB OD at shell, 40 and 38.1, T47, undo, hold and re-enable')
 assert.deepEqual(ui.errors,[])
 console.log('PASS signed offset, inches, old zero, reset, undo, fit trial, cancel, independent hands, save, reload, gravel and Stays')
}finally{await ui.close()}
