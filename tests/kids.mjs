// Exercise the real new-project path, solver, assembly, shop drawing and parts list.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {renderer} from './renderer.mjs'
const mods={types:'firstPrefs,activeIds','output/tables':'tableData','print/spec':'buildSpec',
 'print/frame':'designReport,frameDefault','print/svg':'sheetSvg','scene/assembly':'assembly'}
const contents=Object.entries(mods).map(([k,v])=>"export {"+v+"} from './ui/"+k+"'").join('\n')
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:'.test-output/kids.cjs'})
const lib=createRequire(import.meta.url)('../.test-output/kids.cjs')
const ui=await renderer({width:1390,height:880,dir:'.test-output/kids'})
const {memory,call,page:p}=ui
p.setDefaultTimeout(5500)
const button=name=>p.getByRole('button',{name,exact:true})
const pick=name=>p.getByRole('combobox',{name,exact:true})
const close=(a,b,t=.06)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
async function save(){
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<80&&!memory.saved;i++)await p.waitForTimeout(45)
 assert.ok(memory.saved)
 return memory.saved
}
try{
 for(const small of [true,false]){
   const bike=small?'balance12':'charger16'
   const doc=await call('new',{bike})
   const {design:d}=doc,{g}=d
   const s=await call('solve',{design:d,choices:doc.hardware.choices})
   assert.deepEqual(s.issues,[])
   const {m}=s
   assert.equal(g.frontBsd,small?203:305)
   assert.equal(g.frontBsd,g.rearBsd)
   close(m.wheelbase,small?612:778.6)
   close(m.headLength,small?83:90)
   close(m.stack,small?312:396.6)
   close(m.seatCT,small?155:210)
   close(m.chainstay,small?267:287)
   close(m.headAngle,small?66:66.5)
   close(m.seatAngle,small?65:72)
   assert.equal(g.bbPresent,!small)
   assert.equal(g.frontRotor,small?0:140)
   assert.equal(g.rearRotor,140)
   const ctx={doc,s,shop:lib.firstPrefs.shop,print:lib.firstPrefs.print,pats:[],runs:{}}
   const rows=lib.buildSpec(ctx)
   const geom=JSON.stringify(lib.tableData(ctx,'geometry'))
   const fig=lib.sheetSvg(lib.designReport(ctx,lib.frameDefault))
   assert.doesNotMatch(fig,/NaN|Infinity|undefined/)
   const {parts}=lib.assembly(ctx,[],{group:'bike',tires:true,drive:true,spokes:true,travel:0,angle:0,crank:g.crankAngle,active:'',labels:false},undefined,undefined,false,true)
   const names=new Set(parts.map(p=>p.component))
   assert.ok(parts.every(p=>p.data.every(Number.isFinite)))
   assert.ok(names.has('Brakes / Rear rotor'))
   for(const part of ['Drivetrain / Spindle','Drivetrain / Chainring','Drivetrain / Chain','Brakes / Front rotor'])assert.equal(names.has(part),!small,part)
   assert.equal(names.has('Frame / Footrest envelope'),small)
   if(small){
     close(m.bbHeight,105)
     close(s.p.saddle.y+m.bbHeight,325)
     close(m.topLength,348,.2)
     assert.ok(!lib.activeIds(d,s).includes('bb'))
     assert.doesNotMatch(geom,/Chainline|BB width/)
     assert.match(geom,/Footrest width/)
     assert.doesNotMatch(JSON.stringify(rows),/BB shell|Cranks|Gearing|Pedals|F 0 Other/)
     assert.match(fig,/Footrest/)
     assert.doesNotMatch(fig,/BB shell|Chainline/)
     assert.match(doc.notes,/Dirt Hero/)
     await assert.rejects(call('update',{doc,patch:{g:{footrestWidth:-1}}}),/footrest/)
     close(m.footrestClearance,93)
     const tooLong=await call('update',{doc,patch:{g:{footrestLength:300}}})
     const interference=await call('solve',{design:tooLong.design})
     assert.ok(interference.m.rearFootrestGap<0)
     assert.ok(interference.issues.some(i=>i.text.includes('rear tire against the footrest')))
     const legacy=await call('new',{bike:'xc'})
     for(const key of ['footrestWidth','footrestDepth','footrestLength'])delete legacy.design.g[key]
     const read=await call('read',{text:JSON.stringify(legacy)})
     assert.equal(read.design.g.footrestWidth,0)
   }else{
     close(m.reach,285)
     close(m.standover,450,.2)
     close(m.forkAC,325)
     assert.deepEqual([g.travel,g.rake,g.crank,g.ring,g.sprocket,g.gearCount,g.barWidth,g.stem,g.hanger],[60,38,90,26,15,1,500,35,'sliding'])
     assert.ok(m.crankGap>5&&m.ringGap>5&&m.frontGap>5&&m.crownGap>5)
     assert.match(doc.notes,/140 mm rotor/)
     assert.match(JSON.stringify(rows),/Cranks/)
   }
   await ui.load()
   await button('New').click()
   if(small)await pick('Rear suspension').selectOption('horst')
   await pick('Frame type').selectOption(bike)
   await p.locator('.newChecks .starterNote').waitFor()
   await p.locator('.newBike button.primary:enabled').waitFor()
   await ui.shot(bike+'-starter')
   await p.locator('.newBike').getByRole('button',{name:'Drive',exact:true}).click()
   assert.equal(await pick('Arm length').count(),small?0:1)
   if(!small)assert.equal(await pick('Arm length').inputValue(),'90')
   await p.locator('.newBike').getByRole('button',{name:'Geometry',exact:true}).click()
   assert.equal(await p.locator('.newBike').getByText('Footrest width',{exact:true}).count(),small?1:0)
   await button('Create bike').click()
   await p.locator('.newBike').waitFor({state:'detached'})
   const saved=await save()
   assert.equal(saved.hardware.bike,bike)
   assert.ok(!saved.design.linkage)
   assert.equal(saved.design.g.bbPresent,!small)
   const opened=await call('read',{text:JSON.stringify(saved)})
   const actual=await call('solve',{design:opened.design})
   close(actual.m.wheelbase,m.wheelbase)
   assert.equal(await p.locator('#design-svg [data-drawing-part=footrest]').count(),small?1:0)
   assert.equal((await p.locator('#design-svg [data-drawing-part=drive]').count())>0,!small)
   await p.getByText(/^Saved Kids/).first().waitFor({state:'hidden'})
   await ui.shot(bike)
   console.log('PASS',bike,'starter, print, 3D, parts, geometry, save/reopen')
 }
 assert.deepEqual(ui.errors,[])
} catch(err){await ui.shot('failure');throw err}
finally{await ui.close()}
