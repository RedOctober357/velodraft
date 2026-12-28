// Synthetic local panels only. No desktop, engine or external files.
import assert from 'node:assert/strict'
import {build} from 'esbuild'

const out=await build({stdin:{contents:[
 'export {profileMesh} from "./ui/bags/profileMesh"',
 'export {fittedBag} from "./ui/bags/mesh"',
 'export {defaultFinish,visiblePiping} from "./ui/bags/finish"',
 'export {Shell} from "./ui/scene/model"'
].join('\n'),resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'})
const {profileMesh,fittedBag,defaultFinish,visiblePiping,Shell}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const pt=(x,y,z=0)=>({x,y,z})
const stations=[
  {level:0,back:.1,front:.8},{level:.25,back:0,front:.9},{level:.5,back:.32,front:.65},
  {level:.75,back:.03,front:.76},{level:1,back:.2,front:.99}
]
const width=100,lo=-120,hi=80
const cuts=stations.slice(1,-1).map(s=>lo+s.level*(hi-lo))
const shape=profileMesh(width,lo,hi,stations)
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const edge=(y,key)=>{
  const pos=Math.min(4,Math.max(0,(y-lo)/50)),i=Math.min(3,Math.floor(pos))
  return (stations[i][key]*(1-(pos-i))+stations[i+1][key]*(pos-i)-.5)*width
}
const respectsCuts=(ys,levels=cuts)=>assert.ok(levels.every(y=>Math.min(...ys)>=y-1e-5||Math.max(...ys)<=y+1e-5),
  'A facet skipped a station '+ys.join(' / '))

// Each triangle crosses three interior stations. The UV map stays linear
// in the panel plane and the shared diagonal must split identically.
const vertex=(x,y)=>({...pt(x,y,50),uv:[(x+150)/300,(y-lo)/(hi-lo)]})
const [a,b,c,d]=[vertex(-150,lo),vertex(150,lo),vertex(150,hi),vertex(-150,hi)]
const tris=[]
for(const source of [[a,b,c],[c,d,a]])shape.triangle(...source,(...t)=>tris.push(t))
assert.equal(tris.length,14)
for(const t of tris){
  respectsCuts(t.map(p=>p.y))
  for(const p of t){
    close(p.uv[0],(p.x+150)/300)
    close(p.uv[1],(p.y-lo)/(hi-lo))
    close(p.z,edge(p.y,'front'))
  }
}
for(const y of [lo,...cuts,hi]){
  close(shape.map(pt(0,y,53.6)).z,edge(y,'front')+3.6)
  close(shape.map(pt(0,y,-53.6)).z,edge(y,'back')-3.6)
  close(shape.map(pt(0,y,0)).z,(edge(y,'back')+edge(y,'front'))/2)
}

const pose={origin:pt(700,300),side:'center',u:pt(0,0,-1),v:pt(0,1),n:pt(1,0)}
const rectangle=[pt(-150,lo),pt(150,lo),pt(150,hi),pt(-150,hi)]
const spec={kind:'handlebar',width,enabled:true,sideProfile:stations,finish:defaultFinish({kind:'handlebar'})}
const plan={profile:rectangle,spec,poses:[pose]}
const solve=p=>{
  const shell=new Shell()
  fittedBag(shell,{},p,0,v=>pt(v.x+8,v.y-5,v.z+2),{art:false,attachments:false})
  return shell.parts()
}
const color=chunk=>'#'+chunk.ink.map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('')
const triangles=part=>{
  const o=[]
  for(let i=0;i<part.data.length;i+=18){
    const t=[i,i+6,i+12].map(j=>{
      const [x,y,z,nx,ny,nz]=part.data.subarray(j,j+6)
      close(Math.hypot(nx,ny,nz),1,1e-5)
      return pt(2-z,y-295,x-708)
    })
    o.push(t)
  }
  return o
}
function closed(faces){
  const edges=new Map()
  let volume=0
  for(const t of faces){
    const [a,b,c]=t
    volume+=(a.x*(b.y*c.z-c.y*b.z)+a.y*(b.z*c.x-c.z*b.x)+a.z*(b.x*c.y-b.y*c.x))/6
    const key=t.map(p=>[p.x,p.y,p.z].join(','))
    for(let i=0;i<3;i++){
      const x=key[i],y=key[(i+1)%3],name=x<y?x+' / '+y:y+' / '+x
      const e=edges.get(name)??[0,0]
      e[0]++;e[1]+=x<y?1:-1
      edges.set(name,e)
    }
  }
  for(const [k,v] of edges)assert.deepEqual(v,[2,0],k)
  assert.ok(volume>0)
  return volume
}
const plain=solve(plan)
for(const t of plain.flatMap(triangles))respectsCuts(t.map(p=>p.y))
const body=plain.filter(part=>color(part)!==spec.finish.trim).flatMap(triangles)
const span=s=>s.front-s.back
const expected=stations.slice(1).reduce((v,s,i)=>v+300*50*width*(span(s)+span(stations[i]))/2,0)
close(closed(body),expected,1)
const piped={...spec,finish:{...spec.finish,piping:{diameter:5,color:'#ed4616'}}}
const withBead=profileMesh(width,lo,hi,stations,visiblePiping(piped).diameter)
for(const y of cuts){
  close(withBead.map(pt(0,y,45)).z,edge(y,'front')-5)
  close(withBead.map(pt(0,y,-45)).z,edge(y,'back')+5)
}
const sewn=solve({...plan,spec:piped}).flatMap(triangles)
closed(sewn)
for(const t of sewn){
  respectsCuts(t.map(p=>p.y))
  for(const p of t){
    assert.ok(p.z<=edge(p.y,'front')+.0001&&p.z>=edge(p.y,'back')-.0001)
    assert.ok(Math.abs(p.x)<=150&&p.y>=lo&&p.y<=hi)
  }
}
for(const face of ['inner','outer']){
  const z={face,a:[0,-107],b:[0,69],width:6,color:'#bd0787'}
  const zip=solve({...plan,zippers:[z]}).filter(p=>color(p)===z.color).flatMap(triangles)
  assert.ok(zip.length)
  for(const t of zip)respectsCuts(t.map(p=>p.y))
  for(const y of cuts){
    const section=zip.flat().filter(p=>p.y===y)
    assert.ok(section.length)
    for(const p of section){
      const lift=face==='outer'?p.z-edge(y,'front'):edge(y,'back')-p.z
      assert.ok(lift>=-.26&&lift<=1.76)
    }
  }
}
const tall=[pt(-3,-490),pt(3,-490),pt(3,510),pt(-3,510)]
const thin=solve({...plan,profile:tall}).filter(p=>color(p)!==spec.finish.trim).flatMap(triangles)
closed(thin)
for(const t of thin){
  respectsCuts(t.map(p=>p.y),[-240,10,260])
  for(const v of t)assert.ok(Math.abs(v.x)<=3&&v.y>=-490&&v.y<=510)
}
// At a decimal boundary, the nominal clearance left by two beads can
// be a few floating-point bits. Retain real space for the gusset.
for(const [depth,front] of [[100,.4],[10,.35]]){
  const shaped={...piped,width:depth,sideProfile:stations.map((s,i)=>i===2?{...s,back:.3,front}:s)}
  assert.equal(visiblePiping(shaped).reduced,true)
  close(visiblePiping(shaped).diameter,.45*(front-.3)*depth)
  closed(solve({...plan,spec:shaped}).flatMap(triangles))
}
const twelve={...piped,sideProfile:Array.from({length:12},(_,i)=>({level:i/11,back:.22*(i%2),front:1-.22*((i+1)%2)}))}
closed(solve({...plan,spec:twelve}).flatMap(triangles))
// No station field follows the unmodified rectangular path.
const old={...spec,sideProfile:undefined}
assert.deepEqual(solve({...plan,spec:old}),solve({...plan,spec:{...old,kind:'custom'}}))
console.log('Side profile passed for closed seams, exact station cuts, artwork coordinates, trim, zip paths and tall panels.')

// Optional headless check of the actual fabric UVs and embedded GLB images.
if(process.argv.includes('--art')){
  const {chromium}=await import('playwright-core')
  const {existsSync}=await import('node:fs')
  const ui=await build({stdin:{contents:[
    'export {createRoot} from "react-dom/client"',
    'export {createElement} from "react"',
    'export {flushSync} from "react-dom"',
    'export {BagArtwork} from "./ui/BagArtwork"',
    'export {warmBagAssets} from "./ui/bags/finish"',
    'export {Shell} from "./ui/scene/model"',
    'export {fittedBag} from "./ui/bags/mesh"',
    'export {bikeGlb} from "./ui/output/bikeGlb"'
  ].join('\n'),resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',globalName:'BagFixture'})
  const locations=[process.env.BROWSER_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe']
  const browser=await chromium.launch({headless:true,executablePath:locations.find(f=>f&&existsSync(f))})
  try{
    const page=await browser.newPage()
    await page.setContent('<main></main>')
    await page.addScriptTag({content:ui.outputFiles[0].text})
    const outline=[...stations.map(s=>pt(700+(s.front-.5)*width,300+lo+s.level*(hi-lo))),
      ...stations.map(s=>pt(700+(s.back-.5)*width,300+lo+s.level*(hi-lo))).reverse()]
    const checked=await page.evaluate(async p=>{
      const {createRoot,createElement:h,flushSync,BagArtwork,warmBagAssets,Shell,fittedBag,bikeGlb}=window.BagFixture
      const asset='cloth-'+'1'.repeat(32),canvas=document.createElement('canvas')
      canvas.width=canvas.height=10
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#d48465';ctx.fillRect(0,0,5,10)
      p.spec.finish.print={asset,mode:'repeat',face:'all',size:20,x:0,y:0,rotation:0}
      const scene={doc:{drawing:{bagAssets:{[asset]:canvas.toDataURL()}}},s:{bags:[p]}}
      if(!await warmBagAssets(scene))throw Error('Synthetic print failed to load')
      const shell=new Shell(true)
      fittedBag(shell,scene,p,0,v=>v,{art:true,attachments:false})
      const chunks=shell.parts()
      const {bytes}=bikeGlb(chunks,{x:0,y:0,z:0},true)
      const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+new DataView(bytes.buffer).getUint32(12,true))))
      const root=createRoot(document.querySelector('main'))
      flushSync(()=>root.render(h('svg',null,h(BagArtwork,{scene,ink:false}))))
      const paths=[...document.querySelectorAll('[data-bag-piping]')].map(g=>g.firstChild.getAttribute('d'))
      return {images:doc.images.length,paths,chunks:chunks.map(c=>({data:[...c.data],ink:c.ink,uv:c.art?[...c.art.uv]:null}))}
    },{...plan,spec:piped,outline,anchors:[]})
    assert.equal(checked.images,3)
    assert.ok(checked.paths.some(d=>d.includes('682.000,280.000')))
    assert.ok(checked.paths.some(d=>d.includes('715.000,280.000')))
    const textured=checked.chunks.map(c=>({...c,data:Float32Array.from(c.data)}))
    closed(textured.flatMap(triangles))
    for(const part of textured.filter(c=>c.uv&&color(c)===piped.finish.face.color)){
      for(let i=0;i<part.uv.length;i+=2){
        close(part.uv[i],(-part.data[3*i+2]+150)/300,1e-5)
        close(part.uv[i+1],(380-part.data[3*i+1])/200,1e-5)
      }
    }
    console.log('Side profile passed for printed GLB seams, fabric UVs, embedded images and the SVG side view.')
  }finally{await browser.close()}
}
