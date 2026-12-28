import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
const {outputFiles:[{contents}]}=await build({stdin:{contents:"export * from './ui/cables/motion';export * from './ui/cables/paths';export {steer} from './ui/scene/parts'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false,platform:'node'})
const {trace,buildRuns,steer,envelope}=await import('data:text/javascript;base64,'+Buffer.from(contents).toString('base64'))
const ui=await renderer({width:1510,height:940,dir:'.test-output/cable-motion'})
const {page:p,call,memory}=ui
p.setDefaultTimeout(9000)
const studio=p.getByTestId('cable-studio'),box=p.getByTestId('cable-motion')
const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
const edit=async(name,n)=>{
 const i=studio.getByLabel(name,{exact:true})
 await i.fill(String(n));await i.press('Enter');await p.waitForTimeout(270)
}
try{
 const doc=await call('new',{bike:'trail',layout:'horst',patch:{cables:{
    frontBrake:{pins:[{target:'fork',at:.65,offset:-8,z:-72,lower:true}],manual:true,serviceLoop:35,available:50}
 }}})
 const scene={doc,s:await call('solve',{design:doc.design,choices:doc.hardware.choices})}
 const hose=(travel,angle,loop=true)=>{
    const front=steer(scene,travel,angle)
    return trace(scene,front,buildRuns(scene,front.front).find(r=>r.key==='frontBrake'),loop)
 }
 const a=hose(0,0),b=hose(0,75),c=hose(85,0)
 const dist=(v,w)=>Math.hypot(v.x-w.x,v.y-w.y,v.z-w.z)
 assert(a.valid)
 assert.ok(Math.abs(a.total-b.total)<.01,'length invariant when the entire front run steers')
 assert.ok(Math.abs((a.total-hose(0,0,false).total)-35)<.01,'loop adds requested developed allowance once')
 assert.ok(Math.abs(dist(a.nodes[1].at,c.nodes[1].at)-85)<.001,'lower leg follows full compression')
 assert.equal(a.nodes[1].at.z,-72)
 assert.ok(Math.abs(dist(a.nodes[0].at,c.nodes[0].at))<.001)
 const front=envelope(scene,'frontBrake',70),rear=envelope(scene,'brake',70)
 assert.equal(front.samples.length,60)
 assert.ok(rear.valid)
 assert.ok(front.needed>front.max.length)
 assert.ok(new Set(rear.samples.filter(x=>!x.angle&&!x.travel).map(s=>s.length.toFixed(3))).size>1)
 console.log('Front, rear, steering, 3D depth and service loop checked',front.needed.toFixed(1),rear.needed.toFixed(1))
 memory.launch={doc,path:''}
 await ui.load()
 await btn('Cable routing',p.locator('.rail')).click()
 await studio.locator('[data-service="frontBrake"]').click()
 await btn('3D travel',studio).click()
 await box.getByText(/short of the longest/).waitFor()
 await btn('Longest sample',box).click()
 await ui.shot('front-brake')
 await edit('Available length',2000)
 assert.equal(await box.getByText(/short of the longest/).count(),0)
 await btn('CSV',box).click()
 await p.waitForTimeout(350)
 assert.equal((await readFile(memory.exports.at(-1),'utf8')).trim().split('\n').length,61)
 await box.locator('.cm-pin').first().click()
 await edit('Z from center',-80)
 assert.equal(await studio.getByLabel('Z from center',{exact:true}).inputValue(),'-80')
 await studio.locator('[data-service="brake"]').click()
 await box.getByLabel('Cable rear position').selectOption('bottomOut')
 await btn('Longest sample',box).click()
 await ui.shot('rear-brake')
 await btn('Side sketch',studio).click()
 assert.ok(await studio.locator('.cableCanvas').isVisible())
 assert.deepEqual(ui.errors,[])
 console.log('3D travel controls, route CSV and housing stock check passed')
}catch(e){await ui.shot('failed');console.log((await p.locator('body').innerText()).slice(-600));throw e}finally{await ui.close()}
