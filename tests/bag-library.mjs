// Reopen the real local bag store between sessions in an isolated data
// directory. No writes to the user's saved bags or project files.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readdir} from 'node:fs/promises'
import path from 'node:path'
import {renderer} from './renderer.mjs'

const dir='.test-output/bag-library'
await mkdir(dir,{recursive:true})
process.env.VELODRAFT_DATA_DIR=await mkdtemp(path.resolve(dir,'profile-'))
const title='Switchback • half frame'
const original={kind:'custom',width:68,name:'Demo panel',
 points:[[18,323],[340,472],[322,448],[190,324],[38,274]].map(([x,y])=>({x,y,r:5})),
 zippers:[
    {a:[236,400],b:[60,321],width:6,color:'#ffa440',face:'outer'},
    {a:[50,303],b:[182,343],width:6,color:'#ffd183',face:'outer'},
    {a:[80,320],b:[160,350],width:8,color:'#e9b444',face:'inner'}
 ]}
const button=(parent,name)=>parent.getByRole('button',{name,exact:true})
const field=(parent,name)=>parent.getByLabel(name,{exact:true})
const session=async()=>{
 const ui=await renderer({kernel:true,width:1440,height:920,dir})
 const {memory,call,page:p}=ui
 const box=p.getByRole('dialog',{name:'Bag layout'})
 const library=p.getByRole('dialog',{name:'My bags'})
 const zip=p.getByRole('dialog',{name:'Zipper layout'})
 const settle=async()=>{
    await box.locator('.bagDrawing[aria-busy=false]').waitFor()
    assert.equal(await box.locator('.bagWarnings[role=alert]').count(),0)
 }
 const open=async doc=>{
    await p.goto('about:blank')
    memory.launch={doc,path:''}
    await ui.load()
    await button(p.locator('.rail'),'Components').click()
    await field(p,'Component group').selectOption('Bags')
    await button(p,doc.design.bags?.length?'Edit bags':'Add a bag').click()
    await settle()
 }
 const saved=async()=>{
    await settle()
    await button(box,'Apply bags').click()
    await box.waitFor({state:'detached'})
    memory.saved=null
    await p.keyboard.press('Control+s')
    for(let n=0;n<150&&!memory.saved;n++)await p.waitForTimeout(40)
    assert.ok(memory.saved)
    return call('read',{text:JSON.stringify(memory.saved)})
 }
 const list=async()=>{
    await settle()
    await button(box,'My bags').click()
    await library.locator('.bagLibList[aria-busy=false]').waitFor()
 }
 const tab=name=>box.getByRole('tab',{name,exact:true}).click()
 return {...ui,open,saved,list,box,library,zip,settle,tab}
}
const first=await session()
let source,asset,picture
try{
 const {call,page:p,box,library,zip}=first
 assert.equal((await call('list_bags')).rows.length,0)
 const initial=await call('new',{bike:'trail',patch:{bags:[original]}})
 await first.open(initial)
 await first.tab('Appearance')
 await field(box,'Fabric material').selectOption('X-Pac VX21')
 await first.settle()
 // Synthetic artwork with a deliberately recognizable, non-public filename.
 const art=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=420;c.height=240
   const g=c.getContext('2d')
   g.fillStyle='#173e43';g.fillRect(0,0,420,240)
   g.fillStyle='#ffc073';g.beginPath();g.arc(247,83,42,0,2*Math.PI);g.fill()
   for(let i=0;i<5;i++){
     g.fillStyle=['#6aaba0','#498984','#316871','#22515d','#133544'][i]
     g.beginPath();g.moveTo(0,240)
     for(let j=0;j<=14;j++)g.lineTo(j*30,97+i*25+20*Math.cos(.65*j+i)+12*Math.cos(.4*j))
     g.lineTo(420,240);g.fill()
   }
   return c.toDataURL('image/png').split(',')[1]
 })
 await field(box,'Bag artwork').setInputFiles({name:'private-local-print.png',mimeType:'image/png',buffer:Buffer.from(art,'base64')})
 await box.getByAltText('Bag print').waitFor()
 await first.settle()
 await field(box,'Image width').fill('365')
 await field(box,'Image width').press('Enter')
 await first.settle()
 await button(box,'Edit zippers (3)').click()
 const input=field(zip,'Selected zipper')
 await input.selectOption('1')
 await button(zip,'Move to non-drive').click()
 await button(zip,'Reverse pull').click()
 await button(zip,'Set zippers').click()
 await first.settle()
 await button(box,'Edit zippers (3)').click()
 await input.selectOption('1')
 await button(zip,'Move to drive side').click()
 await first.shot('zippers')
 await button(zip,'Remove zipper').click()
 assert.equal(await input.locator('option').count(),2)
 await button(zip,'Cancel').click()
 await first.list()
 await field(library,'Saved bag name').fill(title)
 await button(library,'Save bag').click()
 await library.getByRole('status').waitFor()
 const index=await call('list_bags')
 assert.equal(index.rows.length,1)
 const row=index.rows[0]
 assert.equal(row.name,title)
 assert.equal(row.art,true)
 const snapshot=await call('load_bag',{id:row.id})
 assert.equal(snapshot.bag.finish.face.gsm,210)
 assert.equal(snapshot.bag.zippers.length,3)
 assert.deepEqual(snapshot.bag.zippers[1].b,original.zippers[1].a)
 assert.equal(snapshot.bag.zippers[1].face,'inner')
 asset=snapshot.bag.finish.print.asset
 picture=snapshot.assets[asset]
 assert.match(picture,/^data:image\/png;base64,/)
 assert.doesNotMatch(JSON.stringify(snapshot),/private-local-print/)
 await button(library,'Update saved bag').click()
 await p.keyboard.press('Escape')
 assert.equal(await library.isVisible(),true)
 assert.equal(await button(library,'Replace').count(),0)
 await button(library,'Update saved bag').click()
 await button(library,'Replace').click()
 await library.getByRole('status').waitFor()
 assert.equal((await call('list_bags')).rows.length,1)
 await first.shot('saved')
 await button(library,'Close My bags').click()
 source=await first.saved()
 assert.equal(source.drawing.bagAssets[asset],picture)
 assert.equal(source.design.bags[0].name,'Demo panel')
 assert.equal(source.design.bags[0].zippers[1].face,'inner')
 // Saved bike templates retain the print, while AI sees only its ID.
 await p.locator('button.project').click()
 await button(p,'Project details').click()
 await button(p,'Save as template').click()
 for(let n=0;n<120&&!first.memory.prefs?.templates?.length;n++)await p.waitForTimeout(40)
 const template=first.memory.prefs?.templates[0]
 assert.equal(template.drawing.bagAssets[asset],picture)
 const dialog=p.getByRole('dialog')
 await button(p.locator('.rail'),'Share with AI').click()
 await dialog.getByRole('switch',{name:/Share this design/}).click()
 for(let n=0;n<120&&!first.memory.shared;n++)await p.waitForTimeout(40)
 assert.ok(first.memory.shared)
 assert.equal(first.memory.shared.drawing.bagAssets,undefined)
 assert.ok(!JSON.stringify(first.memory.shared).includes(picture))
 await button(dialog,'Done').click()
 const next=await call('update',{doc:first.memory.shared,patch:{bags:[]}})
 first.memory.proposal={doc:next,id:'TestBag',token:'demo',window:'test',note:'Remove the pack for a weight comparison'}
 await button(p,'Review proposed changes').click()
 await button(dialog,'Apply changes').click()
 await dialog.waitFor({state:'hidden'})
 first.memory.saved=null
 await p.keyboard.press('Control+s')
 for(let n=0;n<120&&!first.memory.saved;n++)await p.waitForTimeout(40)
 assert.ok(first.memory.saved)
 assert.ok(!JSON.stringify(first.memory.saved).includes(picture))
 await p.keyboard.press('Control+z')
 first.memory.saved=null
 await p.keyboard.press('Control+s')
 for(let n=0;n<120&&!first.memory.saved;n++)await p.waitForTimeout(40)
 assert.equal(first.memory.saved.drawing.bagAssets[asset],picture)
 assert.deepEqual(first.errors,[])
 console.log('PASS archive-independent snapshot, artwork, zipper side, reversal and cancellation')
}finally{await first.close()}

const second=await session()
try{
 const {call,page:p,box,library}=second
 const fresh=await call('new',{bike:'trail'})
 await second.open(fresh)
 await second.list()
 await button(library,'Add '+title).click()
 await second.settle()
 const used=await second.saved()
 assert.equal(used.design.bags.length,1)
 assert.equal(used.design.bags[0].name,title)
 assert.deepEqual(used.design.mounts,fresh.design.mounts)
 assert.deepEqual(used.design.bags[0].zippers,source.design.bags[0].zippers)
 assert.deepEqual(used.drawing.bagAssets,{[asset]:picture})
 // A different bike may already use the same print ID, with different pixels.
 const other=await p.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=c.height=24
    const ctx=c.getContext('2d')
    ctx.fillStyle='#fdf38d';ctx.fillRect(0,0,24,24)
    return c.toDataURL('image/png')
 })
 const collision=structuredClone(source)
 collision.drawing.bagAssets[asset]=other
 await second.open(collision)
 for(let n=0;n<2;n++){
   await second.list()
   await button(library,'Add '+title).click()
   await second.settle()
 }
 const merged=await second.saved()
 const keys=merged.design.bags.map(b=>b.finish.print.asset)
 assert.equal(keys[0],asset)
 assert.equal(keys[1],keys[2])
 assert.notEqual(keys[1],keys[0])
 assert.deepEqual(merged.drawing.bagAssets,{[asset]:other,[keys[1]]:picture})
 await second.open(merged)
 await second.list()
 await button(library,'Archive '+title).click()
 await button(library,'Cancel').click()
 assert.equal(await library.locator('.bagLibRow').count(),1)
 await button(library,'Archive '+title).click()
 await button(library,'Archive').click()
 await library.getByRole('status').waitFor()
 assert.equal((await call('list_bags')).rows.length,0)
 assert.equal((await readdir(path.join(process.env.VELODRAFT_DATA_DIR,'Bag library','Archive'))).length,1)
 await button(library,'Close My bags').click()
 await second.tab('Appearance')
 await button(box,'Remove print').click()
 await second.settle()
 const reduced=await second.saved()
 assert.deepEqual(reduced.drawing.bagAssets,{[keys[1]]:picture})
 assert.equal(reduced.design.bags[2].name,title)
 assert.equal(reduced.design.bags[2].zippers.length,3)
 assert.deepEqual(second.errors,[])
 // Reuse an older AI-configured roll on a bike with different bar coordinates.
 const trail=await call('new',{bike:'trail',patch:{bags:[{kind:'bar'}]}})
 const solve=doc=>call('solve',{design:doc.design,choices:doc.hardware.choices})
 const roll=(await solve(trail)).bags[0]
 const [cx,cy]=roll.zipperBasis
 const manual={...roll.spec,zippers:[{face:'outer',a:[cx+24,cy],b:[cx-24,cy],width:5,color:'#cc4433'}]}
 const previous=await call('update',{doc:trail,patch:{bags:[manual]}})
 await second.open(previous);await second.list()
 await field(library,'Saved bag name').fill('Test roll')
 await button(library,'Save bag').click()
 await library.getByRole('status').waitFor()
 const road=await call('new',{bike:'road'})
 await second.open(road);await second.list()
 await button(library,'Add Test roll').click()
 const reuse=(await solve(await second.saved())).bags[0]
 assert.ok(Math.abs(reuse.zipperBasis[0]-cx)+Math.abs(reuse.zipperBasis[1]-cy)>1)
 assert.ok(Math.abs(reuse.zippers[0].a[0]-reuse.zipperBasis[0]-24)<1e-6)
 assert.ok(Math.abs(reuse.zippers[0].a[1]-reuse.zipperBasis[1])<1e-6)
 assert.deepEqual(second.errors,[])
 console.log('PASS new session, new bike, key collision, content deduplication, archive, detached projects and image cleanup')
}finally{await second.close()}
