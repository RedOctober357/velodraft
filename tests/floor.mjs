// Real solve → operation → handoff → local measurement history.
import {renderer} from './renderer.mjs'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import {execFileSync} from 'node:child_process'

const test=await renderer({width:1376,height:830})
const {page:p,call,memory}=test
p.setDefaultTimeout(8500)
const click=(name,parent=p)=>parent.getByRole('button',{name,exact:true}).click()
const label=s=>p.getByLabel(s,{exact:true})
const rail=()=>click('Shop floor',p.locator('.rail'))
async function waitFor(check){
 for(let i=0;i<160;i++){
  if(await check())return
  await p.waitForTimeout(35)
 }
 assert.fail('Timed out: '+check.toString())
}
const chunks=await build({stdin:{resolveDir:process.cwd(),contents:[
 'ui/floor/cards','ui/floor/wire','ui/floor/motion','ui/scene/model','ui/math','ui/print/cards','ui/passPlan'
].map(f=>"export * from './"+f+"'").join('\n')},platform:'node',format:'esm',bundle:true,write:false})
await writeFile('.test-output/floor.mjs',chunks.outputFiles[0].contents)
const f=await import('../.test-output/floor.mjs')
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const {shop,print}=JSON.parse(await readFile('src/workshop.json'))
const scene=async doc=>{
 const {design}=doc
 const s=await call('solve',{design}),cuts=await call('shop_miters',{design,saws:shop.saws}),runs=await call('schedules',{design,options:shop.schedule})
 return {doc,shop,print,s,...cuts,runs}
}
const verify=ctx=>{
 const cards=f.allCards(ctx)
 assert.ok(cards.length>10)
 assert.equal(new Set(cards.map(c=>c.key)).size,cards.length)
 let swapped=0,rolled=0
 for(const c of cards){
  if(c.held){assert.ok(!c.link&&!c.data);continue}
  const {id,data,link,pass,prior,code}=c
  const hash=new URL(link).hash
  assert.ok(link.startsWith(f.viewer+'#1.'))
  assert.deepEqual(f.readLink(hash),{id,code,data})
  assert.equal(f.readLink(hash+'1'),undefined)
  assert.equal(f.cardLink({id:'other',code,data}),'')
  assert.equal(f.cardLink({id,code,data:[...data,0]}),'')
  if(!pass)continue
  const tube=ctx.s.tubes[id],section=f.section(tube,pass.p.end==='A'?0:tube.length)
  const basis=f.millBasis(pass.s)
  const dir=f.transform(basis,pass.s.direction),z=f.unit(f.cross(dir,f.Y)),y=f.cross(z,dir)
  const clock=mark=>{const p=f.transform(basis,mark);return Math.atan2(f.dot(p,z),f.dot(p,y))/f.rad}
  near(f.delta(clock(section.n)-pass.s.stripe),0)
  near(f.delta(clock(section.w)-pass.s.drive),0)
  if(!prior)continue
  const move=f.swing(prior,pass)
  if(pass.bent||pass.roll==null){assert.equal(move,undefined);continue}
  assert.ok(move)
  if(pass.move==='swap')swapped++
  if(Math.abs(pass.roll)>1)rolled++
  for(let i=0;i<3;i++){
    near(f.dist(move.at(0)[i],f.millBasis(prior.s)[i]),0)
    near(f.dist(move.at(1)[i],basis[i]),0)
  }
  for(let i=0;i<=40;i++){
    const [x,y,z]=move.at(i/40)
    near(f.len(x),1);near(f.len(y),1);near(f.len(z),1)
    near(f.dot(x,y),0);near(f.dist(f.cross(x,y),z),0)
  }
  assert.equal(f.swing(prior,{...pass,roll:pass.roll+2}),undefined)
 }
 assert.ok(swapped>=2&&rolled>=1)
 const q=f.cardPages(ctx,cards)
 assert.deepEqual(q.flatMap(q=>q.cardRefs),cards.filter(c=>!c.held).map(({key,code})=>({key,code})))
 assert.ok(q.every(a=>a.operation==='cards'))
 const change=structuredClone(ctx)
 change.s.tubes.dt.stock_plan.stock_ok=false
 assert.ok(f.tubeCards(change,'dt').every(c=>c.held&&!c.data&&!c.link))
 assert.ok(f.tubeCards(ctx,'dt','B')[0].key.startsWith('dt.B'))
 const a=[...cards].find(r=>r.key==='dt.B')
 assert.ok(a&&!a.held)
 const alt=structuredClone(ctx)
 alt.doc.name='Customer';alt.doc.revision='Private';alt.doc.style.paint='#aa5522'
 assert.equal(a.link,f.tubeCards(alt,'dt').find(r=>r.key===a.key).link)
 assert.ok(!atob(a.link.split('#1.')[1].split('.')[0].replaceAll('-','+').replaceAll('_','/')).includes('Customer'))
 const b=structuredClone(ctx);b.doc.design.tubes.dt.h+=1
 assert.notEqual(a.code,f.tubeCards(b,'dt').find(r=>r.key===a.key).code)
 return cards
}
const decode=png=>{
 const {data,width,height}=PNG.sync.read(png)
 const scan=jsQR(new Uint8ClampedArray(data),width,height)
 assert.ok(scan,'QR scan must work')
 return scan.data
}
const pdfCodes=path=>{
 // Optional production verification with Poppler. Three cards on Letter.
 const raw=execFileSync('pdftoppm',['-singlefile','-r','180','-png',path],{maxBuffer:40e6,windowsHide:true})
 const {width:w,height:h,data}=PNG.sync.read(raw)
 return [0,1,2].map(i=>{
    const x=Math.floor(w*.717),y=Math.round(h*(.14+.27*i)),l=Math.floor(w*.243)
    const pixels=new Uint8ClampedArray(l*l*4)
    for(let j=0;j<l;j++)pixels.set(data.subarray(((j+y)*w+x)*4,((j+y)*w+x+l)*4),j*l*4)
    const scan=jsQR(pixels,l,l)
    assert.ok(scan,'Printed card '+(i+1))
    return scan.data
 })
}
try{
 const bike=await call('new',{bike:'trail'})
 const ctx=await scene(bike),cards=verify(ctx)
 verify(await scene(await call('new',{bike:'gravel'})))
 assert.equal(f.readLink('#1.'+'x'.repeat(774)),undefined)
 assert.equal(f.cardLink({id:'cs',code:'aaaa-bbbb',data:['S','A',1,12,18,0]}),'')
 assert.equal(f.cardLink({id:'cs',code:'AAAA-BBBB',data:['S','A',1,12,-1,0]}),'')
 const slot=f.cardLink({id:'cs',code:'AAAA-1111',data:['S','A',1,12,17,0]})
 const phone=await p.context().browser().newPage()
 const errors=[],requests=[]
 phone.on('pageerror',e=>errors.push(e))
 phone.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
 await phone.setViewportSize({width:320,height:760})
 for(const q of [slot,cards.find(c=>c.key==='dt.B').link,cards.find(c=>c.kind==='bend').link]){
   assert.ok(q)
   const hash=new URL(q).hash
   await phone.goto(pathToFileURL('.test-output/phone/index.html').href+hash)
   await phone.getByText(f.readLink(hash).code,{exact:true}).waitFor()
   assert.ok(await phone.evaluate(()=>document.body.scrollWidth<=innerWidth))
   const meter=phone.getByLabel('Actual measurement')
   await meter.fill('22,5')
   assert.match(await phone.locator('output').innerText(),/mm|°/)
   await meter.fill('-88')
   assert.equal(await phone.locator('output').innerText(),'Check entry')
   await phone.goto(pathToFileURL('.test-output/phone/index.html').href+hash+'0')
   await phone.getByText('Card unavailable',{exact:true}).waitFor()
   assert.equal(await phone.locator('output').count(),0)
 }
 await phone.close()
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
 memory.launch={doc:bike,path:'C:/bench/fixture.vdraft'}
 await test.load();await rail()
 const tube=label('Shop tube')
 await tube.selectOption('dt')
 const steps=p.locator('.flSequence button')
 await steps.last().click()
 const current=()=>p.locator('.flTop code').innerText()
 const code=await current()
 await click('Off square')
 assert.equal(await current(),code)
 await click('Move from A2')
 await click('Play')
 await waitFor(async()=>Number(await label('Tube movement').inputValue())>0)
 await click('Pause')
 await label('Tube movement').fill('1000')
 assert.equal(await p.locator('.flSight strong').innerText(),'View from B')
 assert.equal(await p.locator('.flSight .flDouble').innerText(),'9:00')
 await click('Mill setup')
 await click('Phone card')
 const link=await label('Phone card link').inputValue()
 const qr=await p.getByRole('img',{name:'Setup QR code'}).screenshot()
 assert.equal(decode(qr),link)
 assert.equal(f.readLink(new URL(link).hash).code,code)
 await click('Measurements')
 await label('Actual (°)').fill('63.48')
 const readings=p.locator('.flRecords')
 await readings.locator('form input').last().fill('=Local only')
 await click('Record measurement')
 await waitFor(()=>memory.prefs?.book?.floor?.length===1)
 assert.equal(memory.prefs.book.floor[0].actual,63.48)
 await click('Export all readings CSV')
 await waitFor(()=>memory.exports.length===1)
 assert.match(await readFile(memory.exports[0],'utf8'),/"'=Local only"/)
 await click('Close panel')
 await click('Tube cards PDF')
 await waitFor(()=>memory.prefs?.book?.issued?.length===3)
 const doc=memory.exports.at(-1)
 assert.match(doc,/\.pdf$/)
 if(process.env.VELODRAFT_CHECK_QR)assert.deepEqual(pdfCodes(doc),cards.filter(c=>c.id==='dt').map(c=>c.link))
 await click('B first')
 assert.match(await p.locator('.flCenter').innerText(),/Older card/)
 await click('Measurements')
 assert.match(await readings.innerText(),/Previous setup/)
 await click('Close panel')
 await click('A first')
 assert.equal(await p.locator('.flStale').count(),0)
 await tube.selectOption('cs')
 await steps.nth(1).click()
 const forward=await current()
 await click('From B')
 await waitFor(async()=>(await current())!==forward)
 assert.equal(await tube.inputValue(),'cs')
 assert.equal(await p.locator('.flTop h2').innerText(),'Bend 2')
 await click('Open full drawing')
 await waitFor(async()=>await p.locator('.floorModal').count()===0)
 await p.goto('about:blank')
 memory.launch={doc:await call('update',{doc:bike,patch:{g:{reach:bike.design.g.reach+16}}}),path:'C:/bench/fixture.vdraft'}
 await test.load();await rail();await tube.selectOption('dt')
 await steps.last().click()
 assert.notEqual(await current(),code)
 await p.locator('.flStale').waitFor()
 await click('Measurements')
 assert.match(await readings.innerText(),/Previous setup/)
 await p.goto('about:blank')
 memory.launch={doc:bike,path:'C:/different/fixture.vdraft'}
 await test.load();await rail();await tube.selectOption('dt')
 await steps.last().click()
 await click('Measurements')
 assert.equal(await p.locator('.flRecord,.flStale').count(),0)
 assert.deepEqual(test.errors,[])
 console.log('PASS Shop floor rigid motion, reindex, feed, QR, phone, holds, PDF, saved readings and stale sheets')
}finally{await test.close()}
