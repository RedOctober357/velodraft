// Actual editor, solver and clipboard-free local file inputs. All drawings here
// are synthetic. Read saved dimensions back through the engine independently.
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'
import {strict as assert} from 'node:assert'
const ui=await renderer({width:1430,height:925,dir:'.test-output/points'})
const {page:p,memory,call,shot}=ui
p.setDefaultTimeout(9500)
const wait=(ms=190)=>p.waitForTimeout(ms)
const el=(name,parent=p)=>parent.getByRole('button',{name,exact:true})
const click=(name,parent=p)=>el(name,parent).click()
const field=(name,parent=p)=>parent.getByLabel(name,{exact:true})
const dialog=p.getByRole('dialog')
const choice=async(name,id)=>{await field(name,dialog).selectOption(id);await wait()}
const set=async(name,n)=>{const q=field(name,dialog);await q.fill(String(n));await q.press('Enter');await wait()}
const toggle=async name=>{await dialog.getByRole('switch',{name}).click();await wait(180)}
const close=async()=>{await dialog.waitFor({state:'hidden'});await wait()}
const save=async()=>{memory.saved=null;await p.keyboard.press('Control+s');for(let i=0;i<80&&!memory.saved;++i)await wait(75);assert(memory.saved);return memory.saved}
const practice=async(g={},extra={})=>{
 const round={h:19,w:19,h2:19,w2:19,taper:0,taperStart:0,wall:.9,wa:.9,wb:.9,la:0,lb:0,bends:[]}
 const patch={g:{rearTire:34,rearDia:690,...g},tubes:{cs:round,ss:{...round,h:15.9,h2:15.9,w:15.9,w2:15.9}},...extra}
 const doc=await call('new',{bike:'trail',name:'Practice',patch})
 memory.launch={doc,path:'',source:'Practice.velo'};await ui.load();await wait(300)
 for(const b of ['Stays','Joints','Locate hardware points'])await click(b)
 return doc
}
const example=async g=>{
 const doc=await practice(g)
 await click('Try a round hood',dialog);await wait()
 await mark(19,43);await click('Trace a hood',dialog)
 return doc
}
const mark=async(x,y)=>{
 const at=await field('Hardware side drawing',dialog).evaluate((el,a)=>{
    const p=new DOMPoint(...a).matrixTransform(el.getScreenCTM());return [p.x,p.y]
 },[x,y])
 await p.mouse.click(...at);await wait(100)
}
const arc=async(sign=1)=>{
 await mark(80,43+10*sign)
 await mark(62+9*Math.SQRT2,43+sign*(10+9*Math.SQRT2))
 await mark(62,43+28*sign)
 await dialog.locator('.traceMajor').waitFor()
}
const assertNear=(a,b,tolerance=1e-5)=>assert(Math.abs(a-b)<=tolerance,a+' versus '+b)
const done=title=>{assert.deepEqual(ui.errors,[]);console.log('PASS',title)}
const landed=(role)=>dialog.locator('[data-result='+role+']')
const loadFile=async(name,data)=>{
 await field('Choose hardware drawing',dialog).setInputFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)})
 await wait(330)
}
const confirm=async()=>{
 await toggle(/I checked scale/)
 await dialog.getByRole('button',{name:/^Apply (as layout|points)$/}).click()
 await close();return save()
}

async function tracing(){
 // A 1 3/8 inch hood has three significant decimal places in millimeters.
 memory.prefs={digits:3}
 const original=await example()
 await arc()
 assert.match(await dialog.innerText(),/Ø36 mm\s+90° arc/)
 await shot('hood-trace')
 await mark(70,60)
 assert.match(await dialog.innerText(),/Last check/)
 await click('Back a point',dialog)
 await click('Use DSO-22 · 1 3/8″ saw, 22 wide, 2 wall',dialog);await wait()
 assert.equal(await field('Known hood OD',dialog).inputValue(),'34.925')
 assert.match(await dialog.innerText(),/Largest miss/)
 await set('Known hood OD',20)
 assert.match(await dialog.innerText(),/wider than/)
 assert(await el('Use traced hood',dialog).isDisabled())
 await click('Cancel trace',dialog)
 assert(await el('Apply points',dialog).isDisabled())
 await click('Trace a hood',dialog)
 await arc()
 await click('Use traced hood',dialog)
 await landed('cs').waitFor()
 assert.match(await landed('cs').innerText(),/7\.88 mm past edge/)
 await shot('hood-miss')
 await click('Place chainstay landing',dialog)
 await mark(20,43)
 assert.match(await dialog.innerText(),/Click the highlighted arc to place the centerline/)
 await mark(62+18*Math.cos(-34*Math.PI/180),53+18*Math.sin(34*Math.PI/180))
 await landed('cs').filter({hasText:/33\..*down|34\..*down/}).waitFor()
 assert.match(await landed('cs').innerText(),/11\.145 mm in/)
 await click('Center chainstay landing',dialog)
 await landed('cs').filter({hasText:'720 / 720'}).waitFor()
 await click('Trace a hood',dialog)
 await arc(-1)
 await click('Use traced hood',dialog)
 await landed('ss').waitFor()
 await click('Center seatstay landing',dialog)
 await landed('ss').filter({hasText:'44.91° up'}).waitFor()
 assert.match(await landed('cs').innerText(),/0\.61 mm to edge/)
 assert.match(await landed('ss').innerText(),/5\.90 mm to edge/)
 await shot('hood-lands')
 const doc=await confirm()
 assert.equal(doc.design.hoods.length,4)
 for(const h of doc.design.hoods){
   assert(h.draft);assertNear(h.x,43);assertNear(h.y,h.id.startsWith('cs')?-10:10)
   assertNear(h.od,36);assertNear(h.clock,h.id.startsWith('cs')?-45:45);assertNear(h.arc,90)
   assertNear(h.thickness,2);assertNear(h.width,28);assertNear(h.inner,-23)
 }
 const view=await call('hardware_fit',{design:{...doc.design,hoods:doc.design.hoods.map(h=>({...h,draft:false}))}})
 for(const [id,row] of Object.entries(view.rows)){
    assert.equal(row.hood.fit.coverage,720)
    assertNear(row.hood.landing.out,-9,.01)
    assertNear(row.hood.landing.angle,id.startsWith('cs')?-33.23:44.91,.01)
 }
 assert(!JSON.stringify(doc).includes('Practice hood.svg'))
 await p.keyboard.press('Control+z');await wait(400)
 const undo=await save()
 assert.deepEqual(undo.design,original.design)
 memory.launch={doc,path:'',source:'Reopened.velo'}
 await ui.load();await wait(355)
 for(const b of ['Stays','Joints','Hardware fit'])await click(b)
 await dialog.locator('.hfLengths').waitFor()
 assert.match(await dialog.innerText(),/0\.606\s*mm/)
 await click('Seatstay A',dialog)
 await dialog.getByText(/5\.902\s*mm/).first().waitFor()
 await click('Cancel',dialog);await close()
 assert.deepEqual((await save()).design,doc.design)
 done('Three-point hood, impossible diameter, check point, click and center both stays, mirrored draft, undo')
}
async function keep(){
 const g={csEndX:41.1234567891,csEndY:-8.6178942517,csInset:7.4167861,sliderModel:'custom',sliderPosition:6,sliderTravel:20,sliderLift:12,sliderAxis:15,dropoutType:'slider',asymmetric:true}
 const start=await example(g)
 await arc()
 await click('Keep points',dialog)
 await click('Use traced hood',dialog)
 await landed('cs').waitFor()
 await click('← Front',dialog)
 await landed('cs').waitFor()
 await click('Front →',dialog)
 await landed('cs').waitFor()
 const doc=await confirm()
 assert.deepEqual(doc.design.g,start.design.g)
 assert.equal(doc.design.hoods.length,1)
 const h=doc.design.hoods[0],rad=15*Math.PI/180
 assert.equal(h.id,'cs')
 assertNear(h.x,43*Math.cos(rad)-10*Math.sin(rad)-6)
 assertNear(h.y,-43*Math.sin(rad)-10*Math.cos(rad)-12)
 assertNear(h.clock,-60)
 assert(h.draft)
 done('Kept exact construction points, calculated at slider angle, position and lift, independent side')
}

async function drawing(){
 const bytes=await readFile('packaging/Round-hood-tracing.dxf')
 await practice()
 await loadFile('Round-hood-tracing.dxf',bytes)
 assert.equal(await field('DXF units').inputValue(),'4')
 await mark(19.64,36.64)
 await click('Trace a hood',dialog)
 await mark(62.64+9*Math.SQRT2,46.64+9*Math.SQRT2)
 assert.equal(await field('DXF arc').inputValue(),'1')
 await choice('DXF arc','3')
 assert.match(await dialog.locator('.traceMajor').innerText(),/Ø32 mm/)
 await choice('DXF arc','1')
 assert.match(await dialog.locator('.traceMajor').innerText(),/Ø36 mm/)
 assert(await el('Use traced hood').isDisabled())
 await set('Usable width',28);await set('Hood wall',2);await set('Inner edge out',-23)
 await click('Through center',dialog)
 await shot('trace-dxf')
 await click('Use traced hood',dialog)
 await landed('cs').waitFor()
 await click('Center chainstay landing',dialog)
 await landed('cs').filter({hasText:'720 / 720'}).waitFor()
 const d=await confirm()
 for(const pad of d.design.hoods){
   assertNear(pad.od,36,1e-9);assertNear(pad.arc,90,1e-9)
   assertNear(pad.x,43,1e-9);assertNear(pad.y,-10,1e-9)
 }
 assert.equal(d.design.hoods.length,2)
 done('DXF arc list and direct pick, bore and face, saved exact hood coordinates')
}
async function units(){
 await practice()
 await loadFile('binary.dxf','AutoCAD Binary DXF\0')
 assert.match(await dialog.innerText(),/ASCII DXF/)
 const data=[0,'SECTION',2,'ENTITIES',0,'CIRCLE',10,0,20,0,40,.25,0,'CIRCLE',10,1,20,0,40,.15,
    0,'INSERT',2,'Example',0,'ENDSEC',0,'EOF'].join('\n')
 await loadFile('No units.dxf',data)
 assert.equal(await field('DXF units').inputValue(),'')
 assert.match(await dialog.innerText(),/Skipped 1 INSERT/)
 assert(await el('Trace a hood',dialog).isDisabled())
 await choice('DXF units','1')
 const pad=.12*1.4
 await mark(.25+pad,.25+pad)
 await mark(1.25+pad,.25+pad)
 await dialog.locator('.mapOutput').waitFor()
 assertNear(Number(await field('Chainstay point forward').inputValue()),25.4)
 await choice('DXF units','')
 assert(!await dialog.locator('[data-pin]').count())
 await set('Known distance',23.625)
 for(let i=0;i<2;i++){
    await mark(.25+pad,.25+pad)
    await mark(1.25+pad,.25+pad)
 }
 await dialog.locator('.mapOutput').waitFor()
 const m=await confirm()
 assertNear(m.design.g.csEndX,23.625)
 assertNear(m.design.g.csEndY,0)
 done('Refuse binary files, report blocks, choose inch units and recalibrate manually without stale picks')
}
async function differentEnds(){
 await practice()
 // A custom dropout with an independent spigot and a seatstay socket.
 const pts=[[20,44],[42,48],[56,50],[43,29],[35,40],[47,40],[50,42],[46,56]]
 const drawing='<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80">'+
     pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r=".65"/>').join('')+'</svg>'
 await loadFile('Combination.svg',drawing)
 await mark(...pts[0])
 await click('Measure plug or socket')
 for(const i of [1,2])await mark(...pts[i])
 await set('Shoulder lateral position',6)
 await set('Shoulder forward','22.25')
 await set('Tip forward','36.25')
 await set('Tip up',-6.5)
 await choice('Tip relative to shoulder','in')
 await set('Tip lateral position',7.25)
 await set('End clearance',.15)
 await toggle(/Pick diameter on drawing/)
 for(const i of [5,6])await mark(...pts[i])
 assert.match(await dialog.innerText(),/opposite sides/)
 assert(await el('Use measured plug',dialog).isDisabled())
 await click('Back',dialog)
 await mark(...pts[7])
 await toggle(/Pick diameter on drawing/)
 await set('Plug OD',17)
 const len=Math.hypot(14,2.5,1.25)
 assertNear(Number(await dialog.locator('tr[data-cut] td').nth(1).innerText()),22.25+14*.15/len,.0006)
 await click('Swap',dialog)
 assertNear(Number(await field('Shoulder lateral position').inputValue()),7.25)
 assertNear(Number(await field('Tip lateral position').inputValue()),6)
 await click('Swap',dialog)
 await click('Use measured plug')
 await click('Measure plug or socket')
 await click('Seatstay',dialog)
 assert.equal(await dialog.locator('.jointCoordinates').count(),0)
 await click('Socket',dialog)
 await mark(...pts[3]);await mark(...pts[4])
 await set('Mouth lateral position',4.25)
 await choice('Bottom relative to mouth','out')
 await set('Bottom lateral position',3.75)
 await set('Socket ID',16.075)
 await set('Socket wall',2)
 await set('End clearance',.2)
 await click('Use measured socket',dialog)
 await dialog.locator('.mapOutput').waitFor()
 const doc=await confirm()
 const {g,stayJoints}=doc.design
 assert.equal(stayJoints.length,4)
 assertNear(g.csInset,6);assertNear(g.ssInset,4.25)
 for(const j of stayJoints){
    const cs=j.id.startsWith('cs')
    assert.equal(j.kind,cs?'plug':'socket')
    assert.equal(j.end,'A');assert(j.draft)
    assertNear(j.depth,cs?len:Math.hypot(8,11,.5))
    assertNear(j.diameter,cs?17:16.075)
    assertNear(j.gap,cs?.15:.2)
    assertNear(j.axis.elevation,Math.atan2(cs?-2.5:11,cs?14:8)*180/Math.PI)
    assert(j.axis.splay<0)
 }
 await click('Hardware fit')
 await dialog.locator('.hfLengths').waitFor()
 await click('1:1 check')
 for(let i=0;i<60&&!memory.exports.some(x=>x.endsWith('hardware check.pdf'));i++)await wait(100)
 assert(memory.exports.some(x=>x.endsWith('hardware check.pdf')))
 await click('Cancel',dialog);await close()
 assert.deepEqual((await save()).design,doc.design)
 done('Mixed plug and socket dropout, lateral coordinates, opposite edges, independent gaps and true-size draft print')
}

async function moveAcross(){
 const stayJoints=['cs','csL','ss','ssL'].map(id=>({id,end:'A',kind:id.startsWith('cs')?'plug':'socket',diameter:id.startsWith('cs')?17:16.3,depth:14,gap:.25,wall:id.startsWith('cs')?0:1.8,datum:'cut',draft:true,name:'Practice'}))
 const g={csEndX:24,csEndY:-7,csInset:4,ssEndX:23,ssEndY:-12,ssInset:4,sliderModel:'custom',sliderLift:4,sliderPosition:6,sliderAxis:11,asymmetric:false}
 const doc=await practice(g,{stayJoints})
 await click('Cancel',dialog);await close()
 await click('Hardware fit')
 await click('Position',dialog)
 await dialog.locator('[data-clash=walls]').waitFor()
 assert.equal(await dialog.locator('[data-interface]').count(),2)
 assert.match(await dialog.innerText(),/Tube walls overlap/)
 await click('Top',dialog)
 const drag=async(key,dy)=>{
    const q=dialog.locator('[data-top="'+key+'"] rect')
    const b=await q.boundingBox()
    const a=b.x+20,y=b.y+30
    await p.mouse.move(a,y);await p.mouse.down()
    await p.mouse.move(a+8,y+dy,{steps:6});await p.mouse.up()
    await wait(490)
 }
 await p.setViewportSize({width:1024,height:768})
 await wait()
 await shot('top-conflict')
 await drag('ss',-106)
 await dialog.locator('[data-pair=separate]').waitFor()
 assert.equal(await dialog.locator('[data-clash=walls]').count(),0)
 const value=()=>field('Sz · out from hub',dialog).inputValue().then(Number)
 const z=await value()
 assert(z<-18)
 await click('Non-drive',dialog);await wait()
 assertNear(await value(),z)
 await drag('ssL',22)
 const z2=await value()
 assert(z2<z)
 await shot('top-nondrive')
 await click('Apply layout',dialog);await close()
 await p.setViewportSize({width:1430,height:925})
 const after=await save()
 for(const name of ['csEndX','csEndY','csInset','ssEndX','ssEndY','sliderAxis','sliderPosition'])assertNear(after.design.g[name],doc.design.g[name],1e-8)
 assertNear(after.design.g.ssInset,-z2)
 await p.keyboard.press('Control+z');await wait(360)
 assert.deepEqual((await save()).design,doc.design)
 done('Top drag, drive and non-drive, one undo, fixed slot coordinates, 3D wall contact separated')
}

try{
 await moveAcross()
 await differentEnds()
 await tracing()
 await keep()
 await drawing()
 await units()
} catch(e){
 await shot('error')
 throw e
}finally{await ui.close()}
