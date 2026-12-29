// Cut comparisons run the same production solves as the workshop and the export dialog.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'
await build({stdin:{contents:[
 'export {firstPrefs} from "./ui/types"',
 'export {sheetSvg} from "./ui/print/svg"',
 'export {defaultJig,fixture} from "./ui/jig"',
 'export {revisionData} from "./ui/revisions"',
 'export * from "./ui/cutReview"',
 'export * from "./ui/print/cutReview"'
].join('\n'),resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:'.test-output/cut-review.cjs'})
const f=createRequire(import.meta.url)('../.test-output/cut-review.cjs')
const ui=await renderer({width:1350,height:870,dir:'.test-output/cut-changes'})
const {memory,call,page:p}=ui
p.setDefaultTimeout(7000)
const edit=(doc,patch)=>call('update',{doc,patch})
async function batch(doc){
 const design=doc.design,{print,shop}=f.firstPrefs
 const motion=design.linkage?await call('suspension',{design,gears:false}):undefined
 const s=await call('solve',{design,choices:doc.hardware.choices})
 const runs=await call('schedules',{design,options:shop.schedule})
 const cuts=await call('shop_miters',{design,saws:shop.saws,slayer:shop.slayer})
 return {s,doc,shop,print,runs,motion,...cuts}
}
const compare=(a,b)=>f.cutReview(f.revisionData(a,b))
const member=(run,id)=>run.tubes.find(t=>t.id===id)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const launch=async doc=>{memory.launch={doc,path:''};await p.goto('about:blank');await ui.load()}
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const tap=async (name,root=p)=>button(name,root).click()
const input=(name,root=p)=>root.getByRole('textbox',{name,exact:true})
const set=async(field,value)=>{await field.fill(value+'');await field.press('Enter')}
const dialog=p.locator('.modal.compare')
const search=async term=>{
 await p.keyboard.press('Control+k')
 const finder=p.getByLabel('Search tools and instructions',{exact:true})
 await finder.fill(term);await finder.press('Enter')
}
const ready=async()=>dialog.locator('.cutChangeBar').waitFor()
const output=async name=>{
 const count=memory.exports.length
 await tap(name,dialog)
 for(let i=0;i<160&&memory.exports.length===count;i++)await p.waitForTimeout(40)
 assert.ok(memory.exports.length>count,await dialog.locator('.revisionExports').innerText())
 return readFile(memory.exports.at(-1))
}
try{
 const base=await call('new',{bike:'trail'}),a=await batch(base)
 const b=await batch(await edit(base,{g:{chainstay:448,reach:442,headAngle:66.25}}))
 const run=compare(a,b)
 assert.equal(run.changed.length,7)
 assert.equal(run.held,0)
 assert.ok(run.tools.length>=2)
 const alter=await batch(await edit(base,{g:{chainstay:448}}))
 const stays=compare(a,alter)
 assert.deepEqual(stays.changed.map(t=>t.id),['cs','csL','ss','ssL'])
 for(const t of stays.changed){
   const id=t.id,model=alter.s.tubes[id],old=a.s.tubes[id]
   close(f.change(t,'tips'),model.blank-old.blank)
   const span=m=>m.length-m.stock_plan.deep_a-m.stock_plan.deep_b
   close(f.change(t,'span'),span(model)-span(old))
   assert.ok(f.change(t,'rough')<0)
   assert.ok(t.tags.includes('Bends'))
 }
 const paint=await batch(await edit(base,{style:{frame:'#408179'}}))
 assert.deepEqual(compare(a,paint).changed,[])
 assert.deepEqual(compare(a,paint).jig.settings,[])
 const stripe=structuredClone(a)
 const pat=stripe.pats.find(p=>p.id==='tt'&&p.end==='B')
 pat.setups[0].stripe+=180
 const sameBlank=compare(a,stripe)
 assert.equal(sameBlank.changed.length,1)
 assert.equal(f.change(member(sameBlank,'tt'),'tips'),0)
 assert.deepEqual(member(sameBlank,'tt').turns,[1])
 const shape=structuredClone(a)
 shape.pats.find(p=>p.id==='dt'&&p.end==='A').points[8][1]+=.03
 const contour=compare(a,shape)
 assert.deepEqual(member(contour,'dt').ends,[0])
 assert.equal(f.change(member(contour,'dt'),'rough'),0)
 const flip=compare(a,await batch(await edit(base,{g:{seatLength:425}})))
 assert.ok(flip.turned)
 assert.deepEqual(member(flip,'tt').turns,[1])
 const asym=compare(a,await batch(await edit(base,{g:{asymmetric:true},tubes:{csL:{bends:[]}}})))
 assert.equal(member(asym,'cs').action,'Same')
 assert.ok(member(asym,'csL').tags.includes('Bends'))
 const brace=await batch(await edit(base,{g:{brace:true},forkBuild:{}}))
 for(const key of ['brace','fs','fb','fbL']){
   assert.equal(member(compare(a,brace),key).action,'Added')
   assert.equal(member(compare(brace,a),key).action,'Removed')
 }
 const invalid=structuredClone(a)
 invalid.runs.tt.provisional=true
 const unsafe=member(compare(a,invalid),'tt')
 assert.ok(unsafe.b.held)
 for(const d of ['rough','span','tips'])assert.equal(f.value(unsafe.b,d),null)
 const horst=await edit(base,{linkage:{layout:'horst'}})
 const mockup=await edit(horst,{linkage:{hardware:{members:{AB:{drive:{spec:'Test Ø19'}}}}}})
 const arms=compare(await batch(horst),await batch(mockup))
 for(const key of ['AB-D','AB-N'])assert.equal(member(arms,key).action,'Added')
 console.log('PASS matching and changed blanks, one-sided bends, full contours, end flips, holds, fork, brace and suspension tubes')
 const angle=await batch(await edit(base,{g:{headAngle:65.5}}))
 for(const system of ['creator','level','anvil','anvil2','arctos','pithy','sputnik','engin','benchmark']){
   const setup=d=>({...d,shop:{...d.shop,jig:{...f.defaultJig(system),htx:-3,hty:4,dax:8.2,day:-2}}})
   const old=setup(a),now=setup(angle)
   const jig=f.jigReview(old,now),rear=jig.settings.some(t=>t.code==='R1')
   assert.equal(rear,system==='creator','head rotation and rear coupling for '+system)
   assert.equal(jig.settings.some(t=>t.code==='H3'),system!=='creator')
   for(const s of jig.settings.filter(s=>s.code)){
     const scale=d=>f.fixture(d,d.shop).rows.find(r=>r.code===s.code).read
     close(s.before,scale(old));close(s.after,scale(now))
     close(f.scaleLabels(s).diff,scale(now)-scale(old))
     assert.match(f.scaleLabels(s,'in').move,s.unit==='°'?/°$/:/ in$/)
   }
 }
 assert.equal(f.amount(.03,'in',2,true),'+<0.01')
 assert.equal(f.amount(-.03,'in',2,true),'−<0.01')
 const raw=await edit(base,{g:{csShift:0},tubes:{cs:{h:19,h2:19,w:19,w2:19,wa:.9,wb:.9,wall:.9,bends:[]},bb:{h:38.1,w:38.1,h2:38.1,w2:38.1}}})
 const strato=await edit(raw,{framePart:{slot:'yoke',id:'strato-mtb-bsa'}})
 const larger=await edit(strato,{choices:{shell:'t4773'}})
 const ba=await batch(strato),bb=await batch(larger),switched=compare(ba,bb)
 for(const key of ['cs','csL']){
   const row=member(switched,key)
   assert.equal(row.action,'Changed')
   assert.ok(row.b.held)
   assert.ok(row.ends.includes(1))
   assert.ok(f.change(row,'developed')< -6)
   assert.equal(f.value(row.b,'tips'),null)
 }
 close(larger.design.g.yokeOffset,6.35)
 console.log('PASS nine fixture conventions and Strato BSA to T47 on both held stays')
 for(const d of [a,brace,bb,await batch(mockup)]){
   for(const paper of ['Letter','A4','A3','Tabloid','Roll']){
     const info=f.revisionData({...d,doc:{...d.doc,name:'=unsafe'}},{...b,print:{...b.print,paper,margin:22}})
     const result=f.cutReview(info)
     const sheets=f.cutSheets(info,result,paper==='A4')
     for(const q of sheets){
       const svg=f.sheetSvg(q)
       assert.doesNotMatch(svg,/NaN|Infinity|undefined/)
       for(const item of q.items.filter(x=>x.type==='text'))assert.ok(item.y>=22&&item.y<=q.h-22,[paper,item.value,item.y].join(' / '))
     }
     const text=f.cutCsv(info,result)
     assert.ok(text.includes("'=unsafe")&&!text.includes('"=unsafe"'))
   }
 }
 console.log('PASS cut PDF boundaries on five paper choices and safe CSV cells')
 await launch(base)
 await set(input('Chainstay'),448)
 await search('Cut list changes')
 await ready()
 const count=()=>dialog.locator('.cutChangeItem').count()
 assert.equal(await count(),4)
 assert.match(await dialog.locator('.revisionOrigin').innerText(),/Before last edit/)
 assert.equal(await button('Restore snapshot',dialog).count(),0)
 await ui.shot('last-edit')
 await tap('Inches',dialog);await ready()
 assert.match(await dialog.locator('.cutChangeHead').innerText(),/Member · in/)
 await tap('Millimeters',dialog);await ready()
 await tap('Done',dialog)
 await tap('Compare');await tap('Capture current',dialog);await tap('Done',dialog)
 await set(input('Head angle'),66.25)
 await set(input('Reach'),442)
 await set(input('Center to center'),425)
 await tap('Compare')
 await tap('Cut list',dialog)
 await ready()
 assert.equal(await button('Snapshot',dialog).getAttribute('aria-pressed'),'true')
 const total=await count()
 assert.ok(total>=5)
 await p.locator('.toast').waitFor({state:'hidden'})
 await ui.shot('changes')
 await dialog.locator('[data-cut-id=tt] summary').click()
 await ui.shot('ends')
 const pdf=await output('Cut changes PDF'),csv=await output('All members CSV')
 assert.match(pdf.toString('ascii',0,10),/^%PDF/)
 assert.match(csv.toString(),/Miter to miter delta mm/)
 assert.match(csv.toString(),/Seat angle/)
 await tap('Workshop details',dialog)
 assert.equal(await dialog.getByLabel('Filter by tube',{exact:true}).inputValue(),'tt')
 await tap('Cut list',dialog);await ready()
 await tap('Before last edit',dialog);await ready()
 assert.ok(await count()<total)
 assert.equal(await button('Restore snapshot',dialog).count(),0)
 await tap('Snapshot',dialog);await ready()
 assert.equal(await count(),total)
 await dialog.getByRole('switch',{name:'Show all'}).click()
 assert.equal(await count(),9)
 await p.setViewportSize({width:1030,height:680})
 await p.locator('.toast').waitFor({state:'hidden'})
 await ui.shot('compact')
 await tap('Done',dialog)
 await search('Tube lengths')
 await tap('Cut changes',p.locator('.lengthDialog'));await ready()
 memory.open={doc:base,source:'Before.velo',path:''}
 await tap('Open reference',dialog);await ready()
 await dialog.locator('.revisionOrigin').filter({hasText:'Before.velo'}).waitFor()
 await tap('Done',dialog)
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<100&&!memory.saved;i++)await p.waitForTimeout(45)
 assert.equal(memory.saved.design.g.reach,442)
 assert.equal(memory.saved.design.g.chainstay,448)
 assert.equal(memory.saved.design.g.seatLength,425)
 assert.deepEqual(ui.errors,[])
 console.log('PASS prior edit, pinned comparison, filters, inches, miter details, search, PDF, CSV and reference isolation')
}catch(e){await ui.shot('failure');throw e}
finally{await ui.close()}
