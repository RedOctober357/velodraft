// In-memory check of the actual SVG paths and the unprojected cylinder
// endpoints used by live 3D and GLB. No bike, solver or local files needed.
import assert from 'node:assert/strict'
import {build} from 'esbuild'

const out=await build({stdin:{contents:[
  'export {createElement} from "react"',
  'export {renderToStaticMarkup} from "react-dom/server"',
  'export {BagFace,BagRollFront} from "./ui/BagArtwork"',
  'export {fittedBag} from "./ui/bags/mesh"',
  'export {Shell} from "./ui/scene/model"',
  'export {dragStation,placedRows} from "./ui/bags/AttachmentHandles"',
  'export {laceRoute} from "./ui/bags/lacing"',
  'export {linePath} from "./ui/math"'
].join('\n'),resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',
banner:{js:'import {createRequire} from "node:module"; const require=createRequire('+JSON.stringify(import.meta.url)+');'}})
const {createElement:h,renderToStaticMarkup,BagFace,BagRollFront,fittedBag,Shell,dragStation,placedRows,laceRoute,linePath}=
  await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const pt=(x,y,z=0)=>({x,y,z})
const X=pt(1,0),Y=pt(0,1),Z=pt(0,0,1),origin=pt(0,0)
const wrap={kind:'wrap',at:-153.125,tube:'bar',width:16,count:3,pitch:50,color:'#bd6543'}
const station=wrap.at+wrap.pitch
assert.equal(dragStation(station,station,-380,380),station)
assert.equal(dragStation(station,station+1e-9,-380,380),station)
assert.equal(dragStation(station,-101.92,-380,380),-101.9)
assert.equal(dragStation(station,-400,-380,380),-380)
const moved=placedRows([wrap],0,1,-115,false)
assert.deepEqual(moved.attachments.map(a=>a.at),[-153.125,-115,-53.125])
assert.equal(moved.row,1)
assert.deepEqual(placedRows([wrap],0,1,-115,true).attachments,[{...wrap,at:-165}])

const profile=[pt(-200,-150),pt(200,-150),pt(200,50),pt(-200,50)]
const scene={doc:{},s:{p:{bar:pt(0,30)}}}
const color='#c4370a'
for(const kind of ['bar','handlebar','custom','fork','saddle']){
  const bar=kind==='bar'||kind==='handlebar',side=kind==='fork'?'right':'center'
  const pose=kind==='handlebar'?{origin:pt(95,30),u:pt(0,0,-1),v:Y,n:X,side}:{origin,u:X,v:Y,n:Z,side}
  const a={...wrap,kind:'lace',tube:bar?'bar':kind==='fork'?'fork':kind==='saddle'?'post':'tt',
    width:3,count:3,pitch:41,at:bar?-160:60,offset:18,color}
  const spec={kind,width:kind==='bar'?410:110,depth:155,offset:90,enabled:true,attachments:[a]}
  const ties=Array.from({length:a.count},(_,i)=>{
    const station=a.at+a.pitch*i
    return {spec:a,row:1,number:i+1,station,side,span:24,radius:12,
      axis:bar?Z:X,normal:bar?X:Y,hub:bar?pt(0,30,station):pt(station,0),
      skin:bar?pt(12,30,station):pt(station,12),
      at:bar?pt(40,-37,station+a.offset):pt(station+a.offset,52)}
  })
  const plan={spec,profile,outline:profile,poses:[pose],ties}
  const routes=ties.map((t,i)=>laceRoute(t,ties[i+1]))
  for(const [i,route] of routes.entries()){
    assert.deepEqual(route[0],ties[i].at)
    assert.deepEqual(route.at(-1),ties[i+1]?.at??ties[i].at)
    assert.ok(route.some(p=>bar?p.x===-13:p.y===-13))
  }
  for(const other of [{...ties[1],row:2},{...ties[1],side:'left'},ties[2]]){
    assert.deepEqual(laceRoute(ties[0],other).at(-1),ties[0].at)
  }
  const segments=[]
  class Capture extends Shell{
    cylinder(a,b,r,tint){if(tint===color)segments.push([a,b])}
  }
  fittedBag(new Capture(),scene,plan,0,p=>p)
  assert.deepEqual(segments,routes.flatMap(r=>r.slice(1).map((v,i)=>[r[i],v])))
  const view=kind==='bar'?BagRollFront:BagFace
  const svg=renderToStaticMarkup(h('svg',null,h(view,{scene,plan,ink:false})))
  const paths=[...svg.matchAll(/<path d="([^"]+)" stroke-width="3"/g)].map(m=>m[1])
  const project=p=>bar?pt(-p.z,p.y-30+(kind==='bar'?spec.offset:0)):pt(p.x,p.y)
  assert.deepEqual(paths,routes.map(r=>linePath(r.map(project))))
}
console.log('Exact drag returns and lacing projections passed for rolls, handlebar panels, frame, fork and saddle bags.')
