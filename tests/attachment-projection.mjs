// Check the visual drag path against real solver hubs, independently of
// bag-side offsets, normal directions and the nearest point on the panel.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {build} from 'esbuild'

const bundle=await build({entryPoints:['ui/bags/attachmentProjection.ts'],bundle:true,write:false,format:'esm',platform:'node'})
const {attachmentProjection}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const engine=resolve(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe')
function call(cmd,args){
 const {value,error}=JSON.parse(execFileSync(engine,[],{input:JSON.stringify({cmd,args})+'\n',windowsHide:true,maxBuffer:64*1024*1024}))
 if(error)throw Error(error)
 return value
}
const points=[{x:-88,y:88},{x:84,y:88},{x:84,y:328},{x:-88,y:328}]
const soft=(tube,at)=>({kind:'webbing',tube,width:18,at,count:1,pitch:64,offset:7,color:'#4B5D80'})
const solve=(doc,bags)=>{
 const design={...doc.design,bags}
 return {doc:{...doc,design},s:call('solve',{design})}
}
const bike=patch=>call('new',{bike:'trail',patch})
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-5,label+' · '+a+' vs '+b)
const axis=(p,pose,u)=>['x','y','z'].reduce((n,k)=>n+(p[k]-pose.origin[k])*u[k],0)
let checks=0
function verify(scene,plan,face){
 const ties=plan.ties
 assert.ok(ties.length>0)
 for(const tie of ties){
   const pose=plan.poses.find(p=>p.side===tie.side)
   const proj=attachmentProjection(scene,tie,face,pose)
   const {station:d,hub:p}=tie
   const label=[face,tie.spec.tube,tie.side,d].join(' ')
   assert.ok(proj,label)
   const x=face==='front'?-p.z:face==='fork'?axis(p,pose,pose.u):p.x
   const y=face==='front'?p.y-scene.s.p.bar.y:face==='fork'?axis(p,pose,pose.v):p.y
   near(proj.point(d).x,x,label)
   near(proj.point(d).y,y,label)
   // A different prior station exercises inversion instead of just
   // accepting the existing value on pointer-down.
   const prior=d>proj.min+.1?d-.1:d+.1
   near(proj.station({x,y,z:0},prior),d,label)
   near(proj.station(proj.project(p)),d,label)
   assert.deepEqual(proj.point(proj.min-200),proj.point(proj.min))
   assert.deepEqual(proj.point(proj.max+200),proj.point(proj.max))
   checks++
 }
}
const bent=(rise,side,radius)=>({mode:'points',bends:[{at:42,rise,side,radius}]})
const doc=bike({g:{brace:true,saddleTilt:7,saddleRailAngle:8},
 extraTubes:[{id:'x1',a:{tube:'st',at:260},b:{tube:'dt',at:416}}],
 tubes:{tt:bent(65,0,112),dt:bent(-55,28,85),x1:bent(30,40,65)}})
const base=solve(doc,[])
function marks(member){
 assert.ok(member.form_ok)
 return [0,member.length*.22,member.length,...member.bends.flatMap(b=>[b.run,b.run+.373*b.arc,b.run+b.arc])]
}
const rows=['tt','dt','st','brace','x1'].flatMap(id=>marks(base.s.tubes[id]).map(d=>soft(id,d)))
const frame=solve(doc,[{kind:'custom',points,attachments:rows},
 {kind:'saddle',attachments:[soft('post',35),soft('saddle',12),soft('saddle',73)]}])
assert.equal(frame.s.bags[0].ties.length,rows.length)
assert.equal(frame.s.bags[1].ties.length,3)
for(const plan of frame.s.bags)verify(frame,plan,'side')
const selected=frame.s.bags[0].ties[0]
for(const kind of ['bolts','cage'])assert.equal(attachmentProjection(frame,{...selected,spec:{...selected.spec,kind}},'side'),undefined)
// Dragging off the centerline must still recover the normal foot on the
// projected curve. A chord approximation fails here on compound bends.
for(const id of ['tt','dt','x1']){
 const tie=frame.s.bags[0].ties.find(t=>t.spec.tube===id)
 const host=attachmentProjection(frame,tie,'side')
 const bend=frame.s.tubes[id].bends[0],d=bend.run+.37*bend.arc
 const a=host.point(d-.001),b=host.point(d+.001),center=host.point(d)
 const length=Math.hypot(b.x-a.x,b.y-a.y)
 for(const off of [-28,16]){
   const pointer={x:center.x+off*(b.y-a.y)/length,y:center.y-off*(b.x-a.x)/length,z:0}
   near(host.station(pointer),d,id+' normal')
 }
 for(const end of [host.min,host.max]){
   const tip=host.point(end),inside=host.point(end===host.min?end+2:end-2)
   near(host.station({x:tip.x+20*(tip.x-inside.x),y:tip.y+20*(tip.y-inside.y),z:0}),end,id+' end')
 }
}
for(const patch of [{forkBuild:{lower:true,bendOffset:22,bendHeight:115,bendOut:12}},{g:{forkType:'rigid'}},
 {g:{forkModel:'fox40'}},{g:{forkModel:'foxpodium'}},{g:{forkModel:'fox32tc'}},{}]){
 const doc=bike(patch)
 const stations=patch.forkBuild?marks(solve(doc,[]).s.tubes.fb):[0,1.7,4,24,85.5,202,320]
 const bags=[-90,31,90].map(angle=>({kind:'fork',points,side:'both',angle,attachments:stations.map(n=>soft('fork',n))}))
 const scene=solve(doc,bags)
 const leg=attachmentProjection(scene,scene.s.bags[0].ties[0],'front')
 if(doc.design.g.forkType==='suspension'){
   // The offset lug folds over itself in front view. Both solutions
   // have the same screen position, but only one is near the last drag.
   const ankle=leg.point(0)
   near(leg.station(ankle,0),0,'front lug start')
   const other=leg.station(ankle,20)
   assert.ok(other>4)
   near(leg.point(other).y,ankle.y,'front lug return')
 }
 if(!patch.forkBuild){
   const top=solve(doc,[{...bags[1],attachments:[soft('fork',leg.max),soft('fork',leg.max+.01)]}])
   assert.equal(top.s.bags[0].ties.length,2)
   assert.ok(top.s.bags[0].ties.every(t=>t.row===1))
   verify(top,top.s.bags[0],'fork')
 }
 for(const plan of scene.s.bags){
   assert.equal(plan.ties.length,2*stations.length)
   for(const face of ['side','front','fork'])verify(scene,plan,face)
   const left=plan.ties.find(t=>t.side==='left')
   assert.equal(attachmentProjection(scene,left,'fork',plan.poses[0]),undefined)
 }
}
for(const barStyle of ['flat','bmx','drop']){
 const doc=bike({g:{barStyle,barAngle:13,barRise:62,barSweep:18,barWidth:610}})
 const half=doc.design.g.barWidth/2
 const scene=solve(doc,[{kind:'bar',attachments:[-half,-248,-99,-30,0,61,155,251,half].map(d=>soft('bar',d))}])
 const plan=scene.s.bags[0]
 assert.equal(plan.ties.length,9)
 verify(scene,plan,'front')
 assert.equal(attachmentProjection(scene,plan.ties[0],'side'),undefined)
 const bar=attachmentProjection(scene,plan.ties[0],'front')
 near(bar.station({x:1e4,y:0,z:0}),-half,'rider left')
 near(bar.station({x:-1e4,y:0,z:0}),half,'rider right')
}
console.log('PASS '+checks+' attachment projections on frame tubes, seatpost, rails, fork legs and handlebars')
