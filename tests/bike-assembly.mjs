import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {readAssembly} from './read-assembly.mjs'
import {renderer} from './renderer.mjs'

const ui=await renderer({kernel:true,width:1440,height:944,dir:'.test-output/bike-assembly'})
const {page:p,memory,call}=ui
const box=p.getByRole('dialog',{name:'Print & export'})
const button=name=>box.getByRole('button',{name,exact:true})
const field=name=>box.getByLabel(name,{exact:true})
const check=name=>box.getByRole('checkbox',{name,exact:true})
async function save(){
 const n=memory.exports.length
 await button('Save GLB').click()
 for(let i=0;i<210&&memory.exports.length===n;i++)await p.waitForTimeout(100)
 assert.equal(memory.exports.length,n+1)
 const file=memory.exports.at(-1)
 assert.ok(file.endsWith('.glb'))
 return readAssembly(file)
}
const open=async()=>{
 await p.getByTitle('Inspect frame in 3D').click()
 await p.locator('.modelViewport canvas').waitFor()
}
const exportView=async()=>{
 await p.getByTitle('Export 3D view to SolidCraft').click()
 await box.locator('.scStats').waitFor()
 assert.equal(await field('Start with').inputValue(),'view')
}
const mount={tube:'dt',enabled:true,fromB:false,below:false,offset:215,pitch:64,count:2,diameter:9,height:2,flush:false,cargo:true,length:215,width:74,base:45,lift:14,reverse:false,extract:0}
try{
 let doc=await call('new',{bike:'trail',name:'Private test label',choices:{gearing:'eagle'}})
 for(const patch of [{framePart:{slot:'dropout',id:'ds1001',insert:'DR4137/DR4027'}},{framePart:{slot:'yoke',id:'strato-mtb-bsa'}},{mounts:[mount]}])
   doc=await call('update',{doc,patch})
 memory.launch={doc,path:''}
 await ui.load()
 const version=JSON.parse(await readFile('package.json','utf8')).version
 assert.equal(await p.locator('.statusVersion').textContent(),'v'+version)
 await p.locator('.statusVersion').click()
 await p.getByRole('dialog',{name:'App updates'}).waitFor()
 await p.keyboard.press('Escape')
 await p.locator('#design-svg [data-bottle]').first().waitFor()
 await open()
 // Hardtails can switch the drawing pose from the status bar too.
 const compression=p.getByLabel('Preview fork compression'),phase=p.getByLabel('Fork position',{exact:true})
 for(const [pose,travel] of [['unloaded',0],['bottomOut',doc.design.g.travel],['sagged',doc.design.g.sag]]){
    await compression.fill('17')
    await phase.selectOption(pose)
    assert.equal(Number(await compression.inputValue()),travel)
 }
 await p.getByLabel('Preview crank').fill('135')
 await exportView()
 const all=await save()
 const g=doc.design.g
 for(const name of ['Front wheel / Tire','Rear wheel / Tire','Frame / Seat tube','Fork / Leg · Drive','Rear hardware / Yoke','Rear hardware / Insert · Drive','Rear hardware / Insert · Non-drive','Seating / Saddle and rails','Cockpit / Stem','Brakes / Rear rotor','Water bottles / Down tube · Row 1','Drivetrain / Chain'])
   assert.ok(all.has(name),name)
 const tire=all.get('Front wheel / Tire'),bb=all.get('Frame / BB shell')
 assert.ok(Math.abs(tire.high[0]-tire.low[0]-g.frontDia)<.005)
 assert.ok(Math.abs(bb.low[2]+g.bbWidth/2)<.001&&Math.abs(bb.high[2]-g.bbWidth/2)<.001)
 for(const side of ['Drive','Non-drive']){
   const piece=all.get('Rear hardware / Insert · '+side)
   assert.ok(side==='Drive'?piece.low[2]>0:piece.high[2]<0)
 }
 assert.ok(![...all.keys()].some(k=>k.startsWith('Cables')))
 console.log('PASS '+all.size+' parts, GLB limits, scale, normals, sides, BB origin, bottle and installed build label')
 await check('Drivetrain').uncheck()
 await check('Water bottles').uncheck()
 await button('Expand Rear hardware').click()
 await check('Adjuster · Non-drive').uncheck()
 assert.ok(await check('Rear hardware').evaluate(e=>e.indeterminate))
 await p.locator('.toast').waitFor({state:'detached'})
 await ui.shot('parts')
 const subset=await save()
 assert.ok(![...subset.keys()].some(k=>k.startsWith('Drivetrain')))
 assert.ok(!subset.has('Rear hardware / Adjuster · Non-drive'))
 assert.ok(subset.has('Rear hardware / Adjuster · Drive')&&subset.has('Brakes / Front rotor'))
 await button('None').click()
 assert.ok(await button('Save GLB').isDisabled())
 await check('Frame').check()
 assert.equal((await save()).size,9)
 await button('All').click()
 await button('Close').last().click()
 await p.getByTitle('Inspection settings').click()
 const pop=p.locator('.spatialPop')
 for(const key of ['Water bottles','Cable routing','Spokes'])await pop.getByRole('switch',{name:new RegExp(key)}).click()
 await pop.getByRole('button',{name:'Done'}).click()
 await p.getByLabel('Preview steering').fill('45')
 await p.getByLabel('Preview fork compression').fill('63')
 await exportView()
 const hidden=await save()
 assert.ok(!hidden.has('Rear wheel / Spokes')&&!hidden.has('Water bottles / Down tube · Row 1')&&hidden.has('Mounts / Down tube · Row 1'))
 // Omitting the carrier from a populated mesh leaves only the same
 // bosses as an export that started with the bottle layer off.
 assert.deepEqual(subset.get('Mounts / Down tube · Row 1'),hidden.get('Mounts / Down tube · Row 1'))
 assert.ok(hidden.has('Cables / Front brake')&&hidden.has('Cables / Rear brake'))
 assert.ok(hidden.get('Front wheel / Tire').high[2]>tire.high[2]+90)
 assert.ok(hidden.get('Front wheel / Tire').low[1]>tire.low[1]+25)
 assert.ok(!hidden.has('Cables / Shifter')||g.shiftControl!=='wireless')
 console.log('PASS component omission, mixed checkbox, empty selection, saved 3D visibility and position')
 await button('Close').last().click()
 const frame=await call('new',{bike:'trail'})
 const cargo=await call('update',{doc:frame,patch:{mounts:[
   {...mount,load:'brad',width:65,length:164,base:50,rail:3,slide:24},
   {...mount,load:'pockethv',width:30,length:145,below:true,offset:180,base:40.5,mockup:true},
   {...mount,tube:'tt',load:'pump',width:28,length:300,offset:235,base:118}
 ]}})
 memory.launch={doc:cargo,path:''}
 await p.goto('about:blank')
 await ui.load()
 await open()
 await exportView()
 // The preceding view hid bottles. Persist that choice, then explicitly
 // include the cargo in the export without changing the live layers.
 await button('Include hidden bottles & cargo').click()
 const loaded=await save()
 assert.ok(loaded.has('Cargo / Down tube · Row 1')&&loaded.has('Cargo / Down tube · Row 2')&&loaded.has('Cargo / Top tube · Row 3'))
 assert.ok(loaded.has('Mounts / Down tube · Row 1')&&!loaded.has('Mounts / Down tube · Row 2'))
 await check('Cargo').uncheck()
 const hardwareOnly=await save()
 assert.ok(![...hardwareOnly.keys()].some(k=>k.startsWith('Cargo / '))&&hardwareOnly.has('Mounts / Down tube · Row 1'))
 console.log('PASS B-RAD, two pumps, provisional row without bosses and independent cargo filter')
 const horst=await call('update',{doc:frame,patch:{linkage:{layout:'horst'}}})
 memory.launch={doc:horst,path:''}
 await p.goto('about:blank')
 await ui.load()
 await open()
 await p.getByLabel('Rear position').selectOption('bottomOut')
 await exportView()
 const moved=await save()
 assert.ok([...moved.keys()].some(k=>k.startsWith('Suspension / Plate')))
 assert.ok(moved.has('Suspension / Shock shaft'))
 assert.ok(!moved.has('Frame / Chainstay · Drive'))
 const artwork=(name,fill)=>({name,view:[0,0,2,1],root:{tag:'g',attrs:{},children:[{tag:'rect',attrs:{width:'2',height:'1',fill},children:[]}]}})
 const marked={...frame,style:{...frame.style,decalMode:'original',badgeMode:'original',badgeFace:'front',badgeHeight:45,badgeAt:50,badgeAngle:10,
    decalHeight:24,decalAngle:4,decalOffset:50,decalArt:artwork('private-source.svg','#ffff31'),badgeArt:artwork('private-source.svg','#fe237d')}}
 memory.launch={doc:marked,path:''}
 await p.goto('about:blank')
 await ui.load()
 await p.keyboard.press('Control+k')
 await p.getByLabel('Search tools and instructions').fill('glb')
 await p.locator('#found-bike-glb').click()
 await box.locator('.scStats').waitFor()
 const logos=await save()
 assert.ok(logos.get('Frame / Down tube').inks.has('#ffff31'))
 assert.ok(logos.get('Frame / Head tube').inks.has('#fe237d'))
 await box.getByRole('switch',{name:/Decals/}).click()
 const plain=await save()
 assert.ok(!plain.get('Frame / Down tube').inks.has('#ffff31'))
 assert.ok(!plain.get('Frame / Head tube').inks.has('#fe237d'))
 await field('Start with').selectOption('frame')
 await field('Start with').selectOption('bike')
 assert.equal(await box.getByRole('switch',{name:/Decals/}).getAttribute('aria-checked'),'false')
 const off=await save()
 assert.ok(!off.get('Frame / Head tube').inks.has('#fe237d'))
 console.log('PASS nested colour artwork on head and down tubes, no embedded files, artwork visibility')
 const bike=await call('update',{doc:frame,patch:{
   loadout:'bike',mounts:[mount],routes:[{tube:'tt',offset:125,kind:'port',length:24,width:8}],
   bags:[{kind:'bar',name:'Divide',width:400,grams:230,contentsGrams:500}]
 }})
 memory.launch={doc:bike,path:''}
 memory.prefs={layers:{bags:true,bottles:true,cables:false,extras:true}}
 await p.goto('about:blank')
 await p.setViewportSize({width:1024,height:660})
 await ui.load()
 await open()
 await p.getByTitle('Inspection settings').click()
 for(const key of ['Bags','Water bottles'])assert.ok(await pop.getByRole('switch',{name:key}).isDisabled())
 await pop.getByRole('switch',{name:'Mounts & fittings'}).click()
 await pop.getByRole('switch',{name:'Cable routing'}).click()
 await pop.getByRole('button',{name:'Done'}).scrollIntoViewIfNeeded()
 assert.ok(await pop.evaluate(node=>node.scrollWidth<=node.clientWidth+1&&node.getBoundingClientRect().bottom<=node.parentElement.getBoundingClientRect().bottom))
 await ui.shot('compact-layers')
 await pop.getByRole('button',{name:'Done'}).click()
 await exportView()
 for(const scope of ['view','frame','bike']){
   await field('Start with').selectOption(scope)
   await box.locator('.scStats').waitFor()
   for(const key of ['Bags','Water bottles','Mounts'])assert.equal(await check(key).count(),0,key+' in '+scope)
   assert.equal(await check('Cables').count(),Number(scope!=='frame'))
 }
 const baseOnly=await save()
 assert.ok([...baseOnly.keys()].some(k=>k.startsWith('Cables / ')))
 assert.ok(![...baseOnly.keys()].some(k=>/^(?:Mounts|Bags|Water bottles) /.test(k)))
 await button('Include hidden mounts & fittings').click()
 await check('Mounts').waitFor()
 assert.equal(await check('Water bottles').count(),0)
 await button('Include hidden bags').click()
 await button('Include hidden bottles & cargo').click()
 await check('Mounts').uncheck()
 const gearOnly=await save()
 assert.ok(gearOnly.has('Water bottles / Down tube · Row 1')&&[...gearOnly.keys()].some(k=>k.startsWith('Bags / ')))
 assert.ok(![...gearOnly.keys()].some(k=>k.startsWith('Mounts / ')))
 await button('Reset to current 3D view').click()
 await button('Include hidden mounts & fittings').waitFor()
 for(const key of ['Bags','Water bottles','Mounts'])assert.equal(await check(key).count(),0)
 await button('Close').last().click()
 await p.getByRole('button',{name:'2D drawing'}).click()
 const canvas=p.locator('#design-svg [data-drawing-main]')
 assert.equal(await canvas.locator('[data-row],[data-fitting],[data-bottle],[data-bag]').count(),0)
 await canvas.locator('[data-run]').first().waitFor()
 console.log('PASS compact inspection, Bike only scopes, independent hidden mount and cargo overrides, unchanged live layers')
 assert.deepEqual(ui.errors,[])
 console.log('PASS Horst assembly, rocker, shock and bottom-out pose')
}finally{await ui.close()}
