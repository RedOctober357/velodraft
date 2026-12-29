import assert from 'node:assert/strict'
import {renderer} from './renderer.mjs'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
const {outputFiles:[{contents}]}=await build({stdin:{contents:"export * from './ui/cables/motion';export * from './ui/cables/paths';export {steer} from './ui/scene/parts';export {motionScene} from './ui/linkage/model';export {assembly} from './ui/scene/assembly'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false,platform:'node'})
const {trace,buildRuns,steer,envelope,includePose,motionScene,assembly}=await import('data:text/javascript;base64,'+Buffer.from(contents).toString('base64'))
const ui=await renderer({width:1510,height:940,dir:'.test-output/cable-motion'})
const {page:p,call,memory}=ui
p.setDefaultTimeout(18000)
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
 const buildScene=async(patch={},layout)=>{
    const doc=await call('new',{bike:'trail',layout,patch})
    return {doc,s:await call('solve',{design:doc.design,choices:doc.hardware.choices})}
 }
 const routed=(scene,key,travel=0,angle=0)=>{
    const front=steer(scene,travel,angle),run=buildRuns(scene,front.front).find(r=>r.key===key)
    return {run,...trace(scene,front,run)}
 }
 const almost=(v,w,tolerance=.0001)=>assert.ok(Math.abs(v-w)<tolerance,v+' differs from '+w)
 // Independently reconstruct each cubic from four sampled positions
 // and integrate it at higher resolution than the display mesh.
 const reference=piece=>{
    const keys=[0,.25,.75,1],samples=keys.map(t=>piece.points[t*(piece.points.length-1)])
    let last=samples[0],sum=0
    for(let i=1;i<=512;i++){
       const t=i/512,point={x:0,y:0,z:0}
       for(let j=0;j<4;j++){
          let weight=1
          for(let k=0;k<4;k++)if(k!==j)weight*=(t-keys[k])/(keys[j]-keys[k])
          for(const axis of ['x','y','z'])point[axis]+=samples[j][axis]*weight
       }
       sum+=dist(last,point)
       last=point
    }
    return sum
 }
 const segmentDistance=(p,a,b)=>{
    const axes=['x','y','z']
    const t=Math.max(0,Math.min(1,axes.reduce((n,k)=>n+(p[k]-a[k])*(b[k]-a[k]),0)/dist(a,b)**2))
    return dist(p,Object.fromEntries(axes.map(k=>[k,a[k]+(b[k]-a[k])*t])))
 }
 for(const layout of ['horst','direct','driven','high','twin']){
    const bike=await buildScene({g:{shiftControl:'mechanical'}},layout)
    for(const pose of ['unloaded','sagged','bottomOut']){
       const sc=motionScene(bike,pose)
       for(const [key,side] of [['brake','Non-drive'],['shift','Drive']]){
          const h=routed(sc,key)
          assert.ok(h.valid,layout+' '+key+' '+pose)
          almost(h.total,h.pieces.reduce((sum,piece)=>sum+reference(piece),0),.01)
          const bars=sc.s.pose.bars.filter(b=>b.class==='tube'&&b.side===side)
          for(const n of h.nodes.slice(-3,-1)){
             assert.equal(Math.sign(n.at.z),side==='Drive'?1:-1)
             assert.ok(Math.min(...bars.map(b=>segmentDistance(n.at,b.start,b.end)))<.001,'Arm point detached from '+side)
          }
          for(const [i,piece] of h.pieces.entries()){
             almost(dist(piece.points[0],h.nodes[i].at),0)
             almost(dist(piece.points.at(-1),h.nodes[i+1].at),0)
          }
       }
    }
 }
 const stock=await buildScene()
 const g=stock.doc.design.g,points=stock.s.p
 const auto=routed(stock,'frontBrake'),bottom=routed(stock,'frontBrake',g.travel)
 assert.equal(auto.nodes.length,bottom.nodes.length)
 for(let i=1;i<auto.nodes.length;i++){
    almost(dist(auto.nodes[i].at,bottom.nodes[i].at),g.travel)
    almost(dist(auto.nodes[i].at,auto.nodes.at(-1).at),dist(bottom.nodes[i].at,bottom.nodes.at(-1).at))
 }
 const upper=await buildScene({cables:{frontBrake:{manual:true,pins:[{target:'fork',at:.2,offset:-7}]}}})
 almost(dist(routed(upper,'frontBrake').nodes[1].at,routed(upper,'frontBrake',g.travel).nodes[1].at),0)
 const post=routed(stock,'dropper').nodes[0].at
 almost(post.x,points.hands.x*2-points.barEnd.x+5)
 almost(post.y,points.hands.y*2-points.barEnd.y-25)
 almost(post.z,-g.barWidth/2+g.gripWidth)
 const rim=await buildScene({g:{barStyle:'drop',brakes:'rim'}})
 const mesh=assembly(rim,[],{group:'bike',tires:true,spokes:false,drive:true,angle:45,crank:0,active:'',travel:0,labels:false,cables:false},undefined,undefined,false,true).parts
 for(const [key,name] of [['brake','Rear'],['frontBrake','Front']]){
    const path=routed(rim,key,0,45)
    assert.ok(path.valid)
    for(const [point,part] of [[path.nodes[0].at,'Cockpit / Handlebar'],[path.nodes.at(-1).at,'Brakes / '+name+' caliper']]){
       const chunks=mesh.filter(c=>c.component===part)
       let distance=Infinity
       for(const {data} of chunks)for(let i=0;i<data.length;i+=6)distance=Math.min(distance,Math.hypot(data[i]-point.x,data[i+1]-point.y,data[i+2]-point.z))
       assert.ok(distance<14,'Disconnected endpoint at '+part)
    }
 }
 const bad=await buildScene({cables:{
    brake:{manual:true,pins:[{target:'dt',at:.65,port:true}]},
    dropper:{manual:true,pins:[{target:'dt',at:.7}]},
    power:{manual:true,pins:[{x:10,y:20,port:true},{x:30,y:50}],serviceLoop:10}
 }})
 for(const key of ['brake','dropper','power']){
    const h=routed(bad,key)
    assert.ok(!h.valid&&h.alerts.length,'Missing port or loop space must hold '+key)
    assert.equal(envelope(bad,key,70).needed,undefined)
 }
 const swept=await buildScene({cables:{brake:{manual:true,pins:[{x:450,y:640,z:-270}],serviceLoop:10}}})
 const grid=envelope(swept,'brake',70),live=routed(swept,'brake',17,10)
 const more=includePose(grid,{pose:'unloaded',travel:17,angle:10},live,10)
 assert.equal(more.samples.length,grid.samples.length+1)
 assert.ok(more.needed>grid.needed+2,'Live pose can exceed the regular grid')
 almost(more.needed,live.total)
 assert.equal(more.max.angle,10)
 console.log('Paired arms, moving guides, lever positions, blocked estimates and current-pose stock check passed')
 memory.prefs={compactRail:false}
 memory.launch={doc,path:''}
 await ui.load()
 await btn('Cable routing',p.locator('.rail')).click()
 await studio.locator('[data-service="frontBrake"]').click()
 await btn('3D travel',studio).click()
 await box.getByText(/short of the longest/).waitFor()
 assert.equal(await box.getByLabel('Cable fork compression').inputValue(),'0','Open at the drawing pose')
 await btn('Longest sample',box).click()
 await ui.shot('front-brake')
 // Delay the solve after the cable-only patch. A stale CSV must stay unavailable.
 await p.evaluate(()=>{
   const original=window.testBridge
   window.testBridge=async(cmd,args)=>{
      if(cmd==='solve'&&args.design.cables?.frontBrake?.available===2000){
         window.testBridge=original
         await new Promise(resolve=>window.releaseCableSolve=resolve)
      }
      return original(cmd,args)
   }
 })
 await edit('Available length',2000)
 await p.waitForFunction(()=>typeof window.releaseCableSolve==='function')
 assert.ok(await btn('CSV',box).isDisabled())
 await p.evaluate(()=>window.releaseCableSolve())
 await box.getByText(/short of the longest/).waitFor({state:'hidden'})
 assert.equal(await box.getByText(/short of the longest/).count(),0)
 await btn('CSV',box).click()
 await p.getByText('Saved the sampled lengths.',{exact:true}).waitFor()
 assert.equal((await readFile(memory.exports.at(-1),'utf8')).trim().split('\n').length,61)
 await box.locator('.cm-pin').first().click()
 await edit('Z from center',-80)
 assert.equal(await studio.getByLabel('Z from center',{exact:true}).inputValue(),'-80')
 await studio.locator('[data-service="brake"]').click()
 await box.getByLabel('Cable rear position').selectOption('bottomOut')
 await btn('Longest sample',box).click()
 await ui.shot('rear-brake')
 await p.setViewportSize({width:970,height:640})
 await p.waitForTimeout(240)
 const sizes=await box.locator('.cableView,.cm-preview,.cm-pose,.cm-pose .numeric').evaluateAll(elements=>elements.map(e=>({
   fits:e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1,height:e.clientHeight
 })))
 assert.ok(sizes.every(x=>x.fits)&&sizes[1].height>160,'Motion controls must fit smallest window '+JSON.stringify(sizes))
 await ui.shot('rear-compact')
 await btn('X-ray',box).click()
 assert.equal(await box.locator('.objectMarks polyline').count(),0)
 await btn('X-ray',box).click()
 assert.ok(await box.locator('.objectMarks polyline').count()>0)
 await box.getByLabel('Cable fork compression').fill('17')
 await box.getByText(/61 samples/).waitFor()
 await btn('Side sketch',studio).click()
 assert.ok(await studio.locator('.cableCanvas').isVisible())
 assert.deepEqual(ui.errors,[])
 console.log('3D travel controls, route CSV and housing stock check passed')
}catch(e){await ui.shot('failed');console.log((await p.locator('body').innerText()).slice(-600));throw e}finally{await ui.close()}
