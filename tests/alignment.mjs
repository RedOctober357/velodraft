import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {renderer} from './renderer.mjs'
import {waitForSave} from './fit-actions.mjs'
import {PDFDocument} from 'pdf-lib'
const {outputFiles:[{contents}]}=await build({stdin:{contents:"export * from './ui/alignment/model'; export * from './ui/alignment/report'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false,platform:'node'})
const {evaluateAlignment,initial,alignmentSheet,isCenter,validEntry}=await import('data:text/javascript;base64,'+Buffer.from(contents).toString('base64'))
const evaluate=(values,mode='center')=>evaluateAlignment({...initial(),mode,values},148)
const val=(report,k)=>report.findings.find(f=>f.id===k)?.value
const known={headBottom:-.25,headTop:.5,headSpan:150,seatBottom:0,seatTop:-1,seatSpan:400,left:-73,right:75,width:148,xStep:1.2,yStep:-.6}
const r=evaluate(known)
assert.equal(r.errors.length,0)
assert.equal(r.center,1)
assert.equal(val(r,'spacing'),148)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' differs from '+b)
const deg=rad=>rad*180/Math.PI
close(val(r,'yaw'),deg(Math.atan(1.2/148)))
close(val(r,'roll'),deg(Math.atan(-.6/148)))
close(val(r,'twist'),deg(Math.atan(.75/150)+Math.atan(1/400)))
for(const mode of ['driveUp','nonDriveUp']){
 const readings={zero:120}
 for(const [k,v] of Object.entries(known))readings[k]=isCenter(k)?120+v*(mode==='driveUp'?1:-1):v
 const inv=evaluate(readings,mode)
 for(const f of r.findings)close(val(inv,f.id),f.value)
 delete readings.zero
 const partial=evaluate(readings,mode)
 for(const key of ['spacing','yaw','roll','twist','seatLean','headLean'])close(val(partial,key),val(r,key))
 assert.equal(val(partial,'rear'),undefined)
 assert.equal(val(partial,'headTop'),undefined)
}
for(const key of ['headTop','headBottom','headSpan','seatBottom','seatTop','seatSpan']){
 const partial=evaluate({...known,[key]:undefined})
 assert.equal(val(partial,'twist'),undefined)
}
const symmetric=evaluate({left:-74,right:74,headBottom:0,headTop:0,headSpan:130,xStep:0,yStep:0})
for(const key of ['yaw','roll','rear','headLean'])assert.equal(val(symmetric,key),0)
assert.equal(val(symmetric,'seatLean'),undefined)
for(const p of [{left:74,right:-74},{width:149},{width:-1},{headSpan:0},{headBottom:Infinity}]){
 const result=evaluate({...known,...p})
 assert.ok(result.errors.length)
 if(p.width===149||p.left)assert.equal(val(result,'yaw'),undefined)
}
assert.ok(!validEntry(null))
assert.ok(!validEntry({base:'a',bike:'b',data:{...initial(),values:{width:NaN}},at:1,id:'demo',name:'As welded'}))
for(const paper of ['Letter','A4','A3','Tabloid','Roll']){
 const s=alignmentSheet({paper,margin:22},{name:'Trial',revision:'A'},{...initial(),values:known},r,'test','in',2)
 for(const t of s.items)if(t.type==='text')assert.ok(t.y>=22&&t.y<=s.h-22&&t.x>=22&&t.x<=s.w-22,JSON.stringify(t))
}
console.log('PASS alignment table axis inversion, missing data, projected angles, consistency gates and five sheet sizes')
const ui=await renderer({width:1490,height:938,dir:'.test-output/alignment'})
const {page:p,call,memory}=ui
const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
const enter=async(name,n)=>{
 const input=p.getByLabel(name,{exact:true})
 await input.fill(String(n));await input.press('Enter')
}
const result=k=>p.locator('[data-result="'+k+'"] td:nth-child(2)')
p.setDefaultTimeout(10000)
try{
 const doc=await call('new',{bike:'trail',name:'Alignment test'})
 memory.launch={doc,path:'sample.velo'}
 memory.prefs={compactRail:false,unit:'mm',digits:2}
 await ui.load()
 await btn('As built',p.locator('.rail')).click()
 await btn('Alignment table').click()
 assert.ok(await btn('Save inspection').isDisabled())
 for(const [k,n] of Object.entries({'Lower head center':-.25,'Upper head center':.5,'Head gauge span':150,'Lower seat center':0,'Upper seat center':-1,'Seat gauge span':400,'Non-drive hub face':-73,'Drive hub face':75,'Caliper spacing':148,'Drive end forward':1.2,'Drive end higher':-.6}))await enter(k,n)
 assert.equal(await result('rear').innerText(),'1')
 assert.equal(await result('twist').innerText(),'0.43')
 await btn('Save inspection').click()
 await ui.shot('frame-alignment')
 await btn('Inches',p.locator('.ab-controls')).click()
 assert.equal(await result('rear').innerText(),'0.04')
 assert.equal(await result('twist').innerText(),'0.43')
 await enter('Lower head center','-.25 mm')
 assert.equal(await result('twist').innerText(),'0.43')
 await btn('Millimeters',p.locator('.ab-controls')).click()
 await btn('Report PDF').click();await waitForSave(()=>memory.exports.length===1)
 assert.equal((await PDFDocument.load(await readFile(memory.exports[0]))).getPageCount(),1)
 await btn('CSV').click();await waitForSave(()=>memory.exports.length===2)
 const csv=await readFile(memory.exports[1],'utf8')
 assert.match(csv,/"Rear center offset","mm",1,0,1,0.25,"Review"/)
 await enter('Caliper spacing',151)
 await p.getByText(/Hub faces disagree/).waitFor()
 assert.equal(await result('yaw').innerText(),'—')
 await btn('Recall inspection').click()
 await btn('Replace readings').click()
 assert.equal(await result('yaw').innerText(),'0.46')
 await p.getByLabel('Gauge reference').selectOption('nonDriveUp')
 await btn('Clear heights and switch').click()
 assert.equal(await result('rear').innerText(),'—')
 await enter('BB plane height',120);await enter('Non-drive hub face',193);await enter('Drive hub face',45)
 assert.equal(await result('rear').innerText(),'1')
 await p.setViewportSize({width:1024,height:685})
 await p.waitForTimeout(200)
 assert.ok(await p.locator('.ab-main,.lateral,.ab-controls').evaluateAll(es=>es.every(e=>e.scrollWidth<=e.clientWidth+1)))
 await ui.shot('compact')
 await btn('Side view').click()
 await p.getByLabel('Build stage').waitFor()
 await btn('Alignment table').click()
 assert.equal(await result('rear').innerText(),'1')
 assert.deepEqual(ui.errors,[])
 console.log('PASS alignment readings, history, recall, table side, CSV, PDF and small window')
}catch(e){await ui.shot('failed');throw e}finally{await ui.close()}
