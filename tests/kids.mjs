// Exercise the real new-project path, solver, assembly, shop drawing and parts list.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {renderer} from './renderer.mjs'
import {readAssembly} from './read-assembly.mjs'
const mods={types:'firstPrefs,activeIds','output/tables':'tableData','print/spec':'buildSpec,buildSheet',
 'print/frame':'designReport,frameDefault,riderReport','fitMath':'legAt','print/svg':'sheetSvg','scene/assembly':'assembly','print/fixture':'fixtureSheet','print/tooling':'stackSheet','jig':'fixture'}
const contents=Object.entries(mods).map(([k,v])=>"export {"+v+"} from './ui/"+k+"'").join('\n')
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:'.test-output/kids.cjs'})
const lib=createRequire(import.meta.url)('../.test-output/kids.cjs')
const ui=await renderer({width:1390,height:880,dir:'.test-output/kids'})
const {memory,call,page:p}=ui
p.setDefaultTimeout(5500)
const button=name=>p.getByRole('button',{name,exact:true})
const pick=name=>p.getByRole('combobox',{name,exact:true})
const close=(a,b,t=.06)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
// Recover the printed scale from two joint leaders and check the actual label
// footprint against the solved down tube and front tire on every paper size.
function checkKneeLabel(ctx,paper){
 const {s,doc}=ctx
 const page=lib.riderReport({...ctx,print:{...ctx.print,paper}})
 function joint(value){
   const i=page.items.findIndex(t=>t.type==='text'&&t.font==='bold'&&t.value===value.toFixed(1)+'°')
   assert.ok(i>0,paper+' missing joint label')
   const line=page.items.slice(0,i).findLast(t=>t.type==='path'&&t.layer==='RIDER'&&/^M[-.0-9]+ [-.0-9]+ L[-.0-9]+ [-.0-9]+$/.test(t.d))
   const [x,y]=line.d.match(/-?[\d.]+/g).map(Number)
   return {x,y,label:page.items[i]}
 }
 const hip=joint(s.m.hipAngle),knee=joint(s.m.kneeAngle)
 const scale=(knee.x-hip.x)/(s.p.knee.x-s.p.hip.x)
 assert.ok(scale>0)
 const label=knee.label
 const gap=p=>{
   const x=knee.x+(p.x-s.p.knee.x)*scale,y=knee.y-(p.y-s.p.knee.y)*scale
   return Math.hypot(Math.max(0,label.x-x,x-label.x-label.max),Math.max(0,Math.abs(y-label.y+1)-1.5))
 }
 const outline=s.tubes.dt.outlines
 for(let i=0;i<outline.length;i++){
   const a=outline[i],b=outline[(i+1)%outline.length]
   for(let j=0;j<=32;j++){
     assert.ok(gap({x:a.x+(b.x-a.x)*j/32,y:a.y+(b.y-a.y)*j/32})>.5,paper+' knee label on down tube')
   }
 }
 assert.ok(gap(s.p.front)>doc.design.g.frontDia*scale/2+.5,paper+' knee label on front tire')
}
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
   const spec=lib.sheetSvg(lib.buildSheet(ctx))
   assert.doesNotMatch(spec,/NaN|Infinity|undefined|· 0 bolt|None · pitch/)
   const geom=JSON.stringify(lib.tableData(ctx,'geometry'))
   const coords=JSON.stringify(lib.tableData(ctx,'points'))
   for(const paper of ['Letter','A4','Tabloid','A3','Roll'])checkKneeLabel(ctx,paper)
   const rider=lib.sheetSvg(lib.riderReport(ctx))
   assert.doesNotMatch(rider+coords,/NaN|undefined|Infinity/)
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
     close(m.saddleAboveGround,325)
     assert.doesNotMatch(geom+coords,/pedal|Chainring gap|Crank gap|Toe gap/i)
     assert.match(coords,/footContact/)
     assert.match(rider,/Inseam less saddle/)
     assert.doesNotMatch(rider,/pedal|crank|spindle|from BB/i)
     const stationary=lib.legAt(ctx,0)
     assert.deepEqual(stationary,lib.legAt(ctx,230))
     close(stationary.pedal.y,-m.bbHeight,.001)
     close(stationary.ankle.y,g.ankleAbove-m.bbHeight,.001)
     close(stationary.ankle.x,s.p.hip.x,.001)
     close(stationary.kneeAngle,m.kneeAngle,.001)
     assert.equal(stationary.reachable,true)
     close(s.p.saddle.y+m.bbHeight,325)
     close(m.topLength,348,.2)
     assert.ok(!lib.activeIds(d,s).includes('bb'))
     assert.doesNotMatch(geom,/Chainline|BB width/)
     assert.match(geom,/Footrest width/)
     assert.doesNotMatch(JSON.stringify(rows),/BB shell|Cranks|Gearing|Pedals|F 0 Other/)
     assert.doesNotMatch(spec,/chainline|shell|cranks|pedals|gearing/i)
     assert.match(spec,/ground clearance/)
     assert.match(fig,/Footrest/)
     assert.doesNotMatch(fig,/BB shell|Chainline/)
     assert.match(doc.notes,/Dirt Hero/)
     await assert.rejects(call('update',{doc,patch:{g:{footrestWidth:-1}}}),/footrest/)
     close(m.footrestClearance,93)
     const custom={...ctx,shop:{...ctx.shop,jig:{...ctx.shop.jig,raw:13,adapter:9}}}
     const jig=lib.fixture(custom,custom.shop)
     assert.deepEqual(jig.warnings,['No BB shell. Verify a separate locator at the footrest top center.'])
     for(const sheet of [lib.fixtureSheet(custom),lib.stackSheet(custom)]){
       const svg=lib.sheetSvg(sheet)
       assert.match(svg,/Footrest top center/)
       assert.doesNotMatch(svg,/NaN|undefined|Infinity|BB zero|BB adapter|Bottom bracket|BB blank|BB finished|Spacer stack|Starting blank/)
     }
     assert.match(JSON.stringify(lib.tableData(ctx,'fixture')),/Footrest top center/)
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
     assert.equal(g.forkModel,'rstF1rst16')
     assert.deepEqual([g.stanchion,g.forkMinBrake,g.forkMaxBrake],[30,140,160])
     assert.match(geom,/Fork arch","rear/)
     assert.match(JSON.stringify(rows),/rear arch/)
     assert.match(spec,/rear arch/)
     assert.match(spec,/Chain pitch 12.7/)
     assert.match(rider,/Crank/)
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
   assert.equal(await pick('Fork arch').count(),small?0:1)
   if(!small){
     assert.equal(await p.locator('.newBike [data-fork-arch]').first().getAttribute('data-fork-arch'),'rear')
     await pick('Fork arch').selectOption('front')
     await p.locator('.newBike [data-fork-arch="front"]').first().waitFor()
     await pick('Fork arch').selectOption('auto')
     await p.locator('.newBike [data-fork-arch="rear"]').first().waitFor()
   }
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
   await button('3D').click()
   await pick('Assembly').waitFor()
   assert.equal(await p.getByRole('slider',{name:'Preview crank'}).count(),small?0:1)
   await p.locator('.spatial canvas').first().waitFor()
   const n=memory.exports.length
   await p.getByTitle('Export 3D view to SolidCraft').click()
   const output=p.getByRole('dialog',{name:'Print & export'})
   await output.locator('.scStats').waitFor()
   await output.getByRole('button',{name:'Save GLB',exact:true}).click()
   for(let i=0;i<210&&memory.exports.length===n;i++)await p.waitForTimeout(100)
   assert.equal(memory.exports.length,n+1)
   const glb=await readAssembly(memory.exports.at(-1))
   for(const [part,show] of [['Brakes / Rear rotor',true],['Brakes / Front rotor',!small],['Frame / Footrest envelope',small],['Fork / Arch',!small],['Frame / BB shell',!small],['Drivetrain / Chain',!small]])assert.equal(glb.has(part),show,part)
   const tire=glb.get('Front wheel / Tire')
   close(tire.high[0]-tire.low[0],g.frontDia,.005)
   if(small){
     assert.ok(![...glb.keys()].some(k=>k.startsWith('Drivetrain')))
     const pad=glb.get('Frame / Footrest envelope')
     for(const [i,size] of [g.footrestLength,g.footrestDepth,g.footrestWidth].entries())close(pad.high[i]-pad.low[i],size,.001)
     close(pad.high[1],0,.001)
   }
   console.log('PASS',bike,glb.size,'GLB parts, normals, scale and hardware')
   await p.keyboard.press('Escape')
   await output.waitFor({state:'detached'})
   await pick('Assembly').selectOption('frame')
   await button('View assumptions').click()
   if(small)assert.match(await p.locator('.spatialAbout').innerText(),/footrest/)
   await button('2D drawing').click()
   if(small){
     await button('Fixture').click()
     await p.getByText('Footrest top center',{exact:true}).first().waitFor()
     await button('Tooling').first().click()
     await p.getByText('Depth below datum',{exact:true}).first().waitFor()
     assert.equal(await p.getByRole('textbox',{name:'Named width'}).count(),0)
     await ui.shot('footrest-jig')
     await button('Fit').click()
     await p.locator('.fittray').waitFor()
     assert.equal(await p.getByRole('slider',{name:'Crank position'}).count(),0)
     const adjust=p.getByLabel('Saddle above ground',{exact:true}).first()
     await adjust.waitFor()
     await p.locator('.toast').waitFor({state:'detached'})
     await ui.shot('balance-fit')
     await adjust.fill('337');await adjust.press('Enter')
     await p.waitForFunction(()=>document.querySelector('.fittray')?.textContent?.includes('337'))
     const fitted=await save()
     const fit=await call('solve',{design:fitted.design})
     close(fit.m.saddleAboveGround,337,.01)
     close(fit.m.seatAngle,65)
     close(fit.m.postInsertion,m.postInsertion-(337-m.saddleAboveGround)/Math.sin(65*Math.PI/180),.02)
     assert.notDeepEqual(fit.p.knee,s.p.knee)
     console.log('PASS balance fit, rider sheet, direct saddle adjustment and post insertion')
   }
   console.log('PASS',bike,'starter, print, 3D, parts, geometry, save/reopen')
 }
 for(const [search,id] of [['Kids Ride Shotgun','balance12'],['Early Rider Charger','charger16'],['12 inch','balance12'],['16 inch','charger16'],['Cross country','xc']]){
   await p.keyboard.press('Control+k')
   const finder=p.getByLabel('Search tools and instructions',{exact:true})
   await finder.fill(search);await finder.press('Enter')
   await p.locator('.newBike button.primary:enabled').waitFor()
   assert.equal(await pick('Frame type').inputValue(),id)
   await p.keyboard.press('Escape')
   await p.locator('.newBike').waitFor({state:'detached'})
 }
 await button('New').click()
 assert.equal(await pick('Frame type').inputValue(),'trail')
 console.log('PASS direct starter searches and default on next New')
 assert.deepEqual(ui.errors,[])
} catch(err){await ui.shot('failure');throw err}
finally{await ui.close()}
