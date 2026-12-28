// All geometry is synthetic. The test bundle, SVG and GLB stay in memory.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {Resvg} from '@resvg/resvg-js'

const out=await build({stdin:{contents:[
 'export {createElement} from "react"',
 'export {renderToStaticMarkup} from "react-dom/server"',
 'export {BagFace,BagArtwork} from "./ui/BagArtwork"',
 'export {fittedBag} from "./ui/bags/mesh"',
 'export {visiblePiping,defaultFinish} from "./ui/bags/finish"',
 'export {Shell} from "./ui/scene/model"',
 'export {bikeGlb} from "./ui/output/bikeGlb"'
].join('\n'),resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'esm',platform:'node',
banner:{js:'import {createRequire} from "node:module"; const require=createRequire('+JSON.stringify(import.meta.url)+');'}})
const {createElement:h,renderToStaticMarkup,Shell,fittedBag,visiblePiping,defaultFinish,bikeGlb,BagFace,BagArtwork}=
  await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
const pt=(x,y,z=0)=>({x,y,z})
const profile=[[0,0],[200,0],[200,120],[0,120]].map(([x,y])=>pt(x,y))
const pose={side:'center',origin:pt(0,0),u:pt(1,0),v:pt(0,1),n:pt(0,0,1)}
const piping={diameter:4,color:'#ed4616'}
const spec={kind:'custom',enabled:true,width:60,finish:{...defaultFinish({kind:'custom'}),piping}}
const plan={spec,outline:profile,profile,anchors:[],poses:[pose]}
const scene={doc:{design:{g:{}}},s:{bags:[plan]}}
function model(p){
  const shell=new Shell(true)
  fittedBag(shell,scene,p,0,v=>v,{art:false,attachments:false})
  return shell.parts()
}
const svg=(p,opts={})=>renderToStaticMarkup(h('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'-10 -10 220 140',width:440,height:280},
  h(BagFace,{scene,plan:p,ink:false,...opts})))
const glb=chunks=>{
  const {bytes}=bikeGlb(chunks,pose.origin,true)
  const data=new DataView(bytes.buffer)
  assert.equal(data.getUint32(0,true),0x46546c67)
  assert.equal(data.getUint32(8,true),bytes.length)
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+data.getUint32(12,true))))
}
function verify(p){
  const original=structuredClone(p)
  const chunks=model(p),doc=glb(chunks)
  assert.deepEqual(p,original)
  assert.ok(doc.materials.some(m=>m.name===piping.color))
  // Check closed edges and consistent winding across the body, both
  // bindings and both beads. No seam may extend past the fitted surfaces.
  const edges=new Map(),xs=[],ys=[],zs=[],bead=[]
  for(const {data,ink} of chunks){
    const color='#'+ink.map(n=>Math.round(255*n).toString(16).padStart(2,'0')).join('')
    for(let i=0;i<data.length;i+=18){
      const tri=[i,i+6,i+12].map(j=>{
        const [x,y,z,nx,ny,nz]=data.subarray(j,j+6)
        assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-5)
        xs.push(x);ys.push(y);zs.push(z)
        if(color===piping.color)bead.push(z)
        return [x,y,z].join(',')
      })
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3],key=a<b?a+' / '+b:b+' / '+a
        const v=edges.get(key)??[0,0]
        v[0]++;v[1]+=a<b?1:-1
        edges.set(key,v)
      }
    }
  }
  for(const [key,v] of edges)assert.deepEqual(v,[2,0],key)
  const range=values=>[Math.min(...values),Math.max(...values)]
  assert.deepEqual(range(xs),range(p.profile.map(p=>p.x)))
  assert.deepEqual(range(ys),range(p.profile.map(p=>p.y)))
  assert.deepEqual(range(zs),[-p.spec.width/2,p.spec.width/2])
  assert.deepEqual(range(bead),range(zs))
  assert.ok(new Set(bead).size>=12)
  return chunks
}
verify(plan)
for(const d of [1,6.35,12])verify({...plan,spec:{...spec,finish:{...spec.finish,piping:{...piping,diameter:d}}}})
for(const side of ['left','right'])verify({...plan,spec:{...spec,kind:'fork',side},
  poses:[{...pose,side,n:pt(0,0,side==='left'?-1:1)}]})
const narrow={...spec,width:10,finish:{...spec.finish,piping:{...piping,diameter:12}}}
assert.equal(visiblePiping(narrow).reduced,true)
assert.equal(visiblePiping(narrow).diameter,4.5)
verify({...plan,spec:narrow})
assert.equal(narrow.finish.piping.diameter,12)
const waist=[[0,0],[40,0],[40,46],[60,46],[60,0],[100,0],[100,100],[60,100],[60,54],[40,54],[40,100],[0,100]]
verify({...plan,profile:waist.map(([x,y])=>pt(x,y))})
verify({...plan,profile:Array.from({length:80},(_,i)=>pt(100+100*Math.cos(i*Math.PI/40),60+60*Math.sin(i*Math.PI/40)))})
for(const face of ['outer','inner']){
  const text=svg(plan,{face})
  assert.match(text,/data-bag-piping/)
  assert.ok(text.includes(piping.color))
  const {pixels,width}=new Resvg(text).render()
  const pixel=(x,y)=>[...pixels.subarray((y*width+x)*4,(y*width+x)*4+4)]
  assert.equal(pixel(18,140)[3],0)
  assert.ok(pixel(23,140)[0]>180)
  assert.deepEqual(pixel(30,140),pixel(60,140))
}
assert.doesNotMatch(svg(plan,{ink:true}),/data-bag-piping/)
const bar={...plan,spec:{...spec,kind:'handlebar'},poses:[{...pose,u:pt(0,0,-1),n:pt(1,0)}]}
const sideView=renderToStaticMarkup(h('svg',null,h(BagArtwork,{scene:{...scene,s:{bags:[bar]}},ink:false})))
assert.equal(sideView.match(/data-bag-piping/g)?.length,2)
for(const q of [{...spec,kind:'bar'},{...spec,finish:defaultFinish(spec)}]){
  assert.equal(visiblePiping(q),undefined)
  assert.doesNotMatch(svg({...plan,spec:q}),/data-bag-piping/)
  assert.ok(!glb(model({...plan,spec:q})).materials.some(m=>m.name===piping.color))
}
console.log('Bag piping passed for clipped SVG, GLB materials, closed seams, fork mirrors, fit dimensions and narrow panels.')

// Optional headless control check without the desktop app or solver.
if(process.argv.includes('--ui')){
  const {chromium}=await import('playwright-core')
  const {existsSync}=await import('node:fs')
  const ui=await build({stdin:{contents:[
    'import React from "react"',
    'import {createRoot} from "react-dom/client"',
    'import {Appearance} from "./ui/bags/Appearance"',
    'import {Ctx} from "./ui/studio"',
    'function Sample(){',
    '  const [q,change]=React.useState({kind:"custom",width:10,enabled:true})',
    '  return <Ctx.Provider value={{prefs:{unit:"mm",digits:2},say:()=>{}}}>',
    '    <Appearance q={q} scene={{doc:{}}} update={p=>change({...q,...p})} assets={{}} setAssets={()=>{}}/>',
    '    <output>{JSON.stringify(q)}</output>',
    '  </Ctx.Provider>',
    '}',
    'createRoot(document.querySelector("main")).render(<Sample/>)'
  ].join('\n'),resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',loader:{'.css':'empty'}})
  const locations=[process.env.BROWSER_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe']
  const browser=await chromium.launch({headless:true,executablePath:locations.find(f=>f&&existsSync(f))})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(4000)
    await page.setContent('<div class="app"><main></main></div>')
    await page.addScriptTag({content:ui.outputFiles[0].text})
    const button=page.getByRole('switch',{name:'Sewn piping'})
    const diameter=page.getByLabel('Piping diameter',{exact:true})
    const read=async()=>JSON.parse(await page.locator('output').innerText()).finish
    await button.click()
    assert.deepEqual((await read()).piping,{diameter:4,color:(await read()).trim})
    await diameter.fill('0.25 in')
    await diameter.press('Enter')
    await page.getByText(/Reduce the piping diameter/).waitFor()
    await page.getByLabel('Piping color',{exact:true}).fill('#774411')
    const expected={diameter:6.35,color:'#774411'}
    assert.deepEqual((await read()).piping,expected)
    await button.click()
    assert.equal((await read()).piping,undefined)
    await button.click()
    assert.deepEqual((await read()).piping,expected)
    await diameter.fill('3')
    await diameter.press('Enter')
    assert.equal(await page.getByText(/Reduce the piping diameter/).count(),0)
    assert.deepEqual(errors,[])
    console.log('Sewn piping controls passed for default color, inch input, reduced preview and restoring settings.')
  } finally{await browser.close()}
}
