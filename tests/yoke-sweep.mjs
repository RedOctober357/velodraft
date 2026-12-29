import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {renderer} from './renderer.mjs'

const modules={'yoke/display':'display','yoke/distance':'nearest,meshTree,tolerance,clearanceAt','yoke/sweep':'pathPosition,geometry,sweep,fixed,place,local,status',
 'yoke/report':'sweepCsv,sweepSheet','print/svg':'sheetSvg',types:'firstPrefs','math':'pt,dist,vec,add,mul','rearPartsData':'builtin'}
const contents=Object.entries(modules).map(([k,v])=>"export {"+v+"} from './ui/"+k+"'").join('\n')
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:'.test-output/ys.cjs'})
const f=createRequire(import.meta.url)('../.test-output/ys.cjs')
const {pt,dist,fixed}=f
function close(a,b,t=1e-6){assert.ok(Math.abs(a-b)<t,a+' vs '+b)}
const tire={kind:'tire',low:90,high:110,side:1,face:0}
const origin=pt(0,0)
const face=z=>[pt(10,-40,z),pt(150,-80,z),pt(100,120,z)]
for(const z of [0,2,-3,10,14.82,-21]){
 const t=face(z),r=f.nearest(f.meshTree([t]),tire,origin)
 assert.ok(!r.limited)
 close(r.gap,Math.abs(z)-10,f.tolerance+1e-7)
 close(dist(r.surface,r.target),Math.abs(r.gap))
 assert.ok(t.every(a=>f.clearanceAt(tire,Math.hypot(a.x,a.y),z)>r.gap+1))
}
const ring={kind:'ring',low:40,high:54,side:1,face:48}
for(const [r,z,want] of [[35,48,5],[60,40,10],[47,53,-5],[47,32,16],[47,80,-7],[54,58,0]])close(f.clearanceAt(ring,r,z),want)
const boot={kind:'arm',side:-1,low:25,high:140,face:54,outline:[[25,60],[100,60],[100,55],[140,55]]}
for(const [r,z,want] of [[80,-61,-1],[97,-56,3],[101,-58,-1],[120,-57,-2],[120,20,75],[144,-52,5]])close(f.clearanceAt(boot,r,z),want)
assert.ok(f.nearest(f.meshTree([face(0)]),tire,origin,0).limited)
assert.equal(f.status(5.01,5),'At target')
assert.equal(f.status(7,5,true),'Unresolved')
console.log('PASS face-interior search, touch, overlap, annulus, boot steps and bounded search')
const ui=await renderer({width:1330,height:852,dir:'.test-output/yoke-sweep'})
const {call,page:p,memory}=ui
p.setDefaultTimeout(10000)
const solve=async doc=>({doc,s:await call('solve',{design:doc.design,choices:doc.hardware.choices})})
const edit=(doc,patch)=>call('update',{doc,patch})
const part=(doc,id,bothSides=undefined)=>edit(doc,{framePart:{slot:'yoke',id,bothSides}})
const choose=async (name,id)=>p.getByRole('combobox',{name,exact:true}).selectOption(id)
const click=(name,root=p)=>root.getByRole('button',{name,exact:true}).click()
const launch=async(doc)=>{memory.launch={doc,path:''};await p.goto('about:blank');await ui.load()}
const table=p.locator('.ycRows')
const dialog=p.locator('.yokeReview')
async function output(format){
 const count=memory.exports.length
 await click(format==='pdf'?'Summary PDF':'All positions CSV',dialog)
 for(let i=0;i<160&&memory.exports.length<=count;i++)await p.waitForTimeout(45)
 assert.ok(memory.exports.length>count,await dialog.locator('.modalFoot').innerText())
 return readFile(memory.exports.at(-1))
}
try{
 const base=await call('new',{bike:'trail'})
 const variations=[]
 for(const model of f.builtin.yoke){
   const d=await part(base,model.id)
   const scene=await solve(d)
   const geo=f.geometry(scene),r=await f.sweep(geo,scene)
   assert.equal(geo.pieces.length,model.single?1:3,model.id)
   assert.equal(r.checks.length,geo.pieces.length*4)
   for(const c of r.checks){
     const a=c.values[c.worst]
     assert.equal(c.limited,false,model.id+' '+c.band.key)
     assert.ok(Number.isFinite(a.gap))
     close(dist(a.surface,a.target),Math.abs(a.gap))
   }
   variations.push(r.checks[0].values[0].gap)
 }
 assert.ok(Math.max(...variations)-Math.min(...variations)>2)
 await assert.rejects(part(base,'cobra-v19',true),/drive side/)
 const pair=await solve(await part(base,'cobra-v10',true))
 assert.equal(f.geometry(pair).pieces.length,2)
 const doc=await part(base,'strato-mtb-bsa')
 const scene=await solve(doc)
 const geo=f.geometry(scene)
 const run=await f.sweep(geo,scene)
 const many=await solve(await edit(doc,{g:{ring:36,ring2:30,ring3:22,ringDia:190,innerRingDia:164,thirdRingDia:146,
   armMode:'measured',armRight:[[23,46],[100,44],[165,58]],armLeft:[[20,61],[75,63],[165,72]],armBoot:3}}))
 const mr=await f.sweep(f.geometry(many),many)
 assert.equal(mr.checks.length,18)
 assert.ok(mr.checks.some(q=>q.band.kind==='arm'&&q.values[0].gap<0))
 assert.ok(mr.checks.some(q=>q.band.kind==='ring'&&q.values[0].gap<0))
 assert.ok(mr.checks.every(c=>!c.limited))
 assert.equal(mr.geometry.bands.find(b=>b.key==='armN').low,20)
 const draft={doc:many.doc,s:many.s,print:f.firstPrefs.print,shop:f.firstPrefs.shop}
 for(const paper of ['Letter','A4','Tabloid','A3']){
    const q=f.sweepSheet({...draft,print:{...draft.print,paper,margin:22}},mr)
    assert.doesNotMatch(f.sheetSvg(q),/NaN|Infinity|undefined/)
    for(const t of q.items.filter(t=>t.type==='text'))assert.ok(t.y>=0&&t.y<=q.h,paper+' '+t.value)
 }
 // An actual world-space model replaces the covered illustrations. An
 // indexed triangle crossing the tire tests placement as well as coverage.
 const buffer=Buffer.alloc(42)
 const center=scene.s.p.rear
 const triangle=[[-220,-120,2],[-50,-120,2],[-95,160,2]]
 triangle.flat().forEach((n,i)=>buffer.writeFloatLE(n,4*i))
 for(let i=0;i<3;i++)buffer.writeUInt16LE(i,36+i*2)
 const model={mount:'yoke',codec:'tri1',side:'whole',visible:true,vertices:3,faces:1,data:buffer.toString('base64'),x:0,y:0,z:0,turn:0,flip:false}
 const loaded=()=>({...scene,doc:{...doc,drawing:{...doc.drawing,models:[model]}}})
 const ref=f.geometry(loaded())
 assert.equal(ref.pieces.length,1)
 assert.ok(ref.pieces[0].placed)
 const rr=await f.sweep(ref,loaded())
 assert.ok(rr.checks.some(c=>c.band.kind==='tire'&&c.values[0].gap<-20))
 model.side='drive'
 const mixed=f.geometry(loaded())
 assert.deepEqual(mixed.pieces.map(p=>p.placed),[true,false])
 model.side='pair'
 assert.deepEqual(f.geometry(loaded()).pieces.map(p=>p.placed),[true,true])
 model.visible=false
 assert.equal(f.geometry(loaded()).pieces.length,3)
 assert.ok(f.geometry(loaded()).notes.some(n=>n.includes('Hidden')))
 console.log('PASS all '+variations.length+' yokes, paired arms, measured cranks, three rings, mesh replacement, print margins')
 const moving=await edit(doc,{g:{sliderModel:'custom',sliderTravel:22,sliderAxis:8,sliderPosition:11.25}})
 const slot=await solve(moving)
 const track=await f.sweep(f.geometry(slot),slot)
 assert.equal(track.kind,'slider')
 assert.equal(track.poses[0].at,0)
 assert.equal(track.poses.at(-1).at,22)
 close(dist(track.poses[0].rear,track.poses.at(-1).rear),22)
 close(dist(track.poses.find(p=>p.tag==='Design').rear,slot.s.p.rear),0)
 for(const f of track.checks.filter(q=>q.band.kind!=='tire'))close(f.values[0].gap,f.values.at(-1).gap)
 const rub=track.checks.find(c=>c.band.kind==='tire'&&c.piece.key==='bridge')
 assert.ok(rub.values[0].gap<rub.values.at(-1).gap)
 for(const type of ['horst','direct','driven','high','twin','floating','six']){
   const d=await edit(doc,{linkage:{layout:type}})
   const ss=await solve(d)
   const report=await call('suspension',{design:d.design,samples:61,gears:false,clearance:false})
   const m={on:'link',x:6,y:4,turn:10}
   const poses=f.pathPosition(ss,m,report)
   const top=poses[0],bottom=poses.at(-1)
   assert.equal(top.tag,'Top-out')
   assert.equal(bottom.tag,'Bottom-out')
   assert.ok(poses.some(p=>Math.abs(p.at-report.sag.s)<.000001))
   close(top.turn,10)
   assert.ok(Math.abs(bottom.turn-top.turn)>1)
   for(const q of poses){
      close(dist(pt(...report.rows[0].points.A),q.origin),Math.hypot(6,4))
      close(dist(q.rear,f.place(f.local(q.rear,q),q)),0)
   }
   if(type==='horst'){
      const sr=await f.sweep(geo,ss,m,report)
      assert.equal(sr.kind,'shock')
      assert.ok(sr.checks.every(c=>!c.limited&&c.values.length===poses.length))
      assert.ok(sr.checks.some(c=>c.band.kind==='ring'&&Math.abs(c.values[0].gap-c.values.at(-1).gap)>.5))
      // The viewer does not apply Chunk.shift in assembled mode. The
      // displayed coordinates must include both translation and rotation.
      for(const check of sr.checks){
        const reading=check.values.at(-1),pose=reading.pose
        const drawn=f.display(sr,check,reading)
        const neutral=geo.pieces.flatMap(p=>p.parts)
        for(const [i,part] of neutral.entries()){
          const expected=f.place(pt(...part.data.slice(0,3)),pose)
          close(dist(pt(...drawn[i].data.slice(0,3)),expected),0,.00005)
          close(dist(drawn[i].shift,pt(0,0)),0)
        }
      }
      const text=f.sweepCsv(d,sr)
      assert.equal(text.split('\r\n').length,sr.checks.length*poses.length+2)
      assert.doesNotMatch(text,/NaN|Infinity|undefined/)
   }
 }
 console.log('PASS usable slider range, all seven linkage paths, inverse positions, CSV and moving drivetrain')
 await launch(moving)
 await click('Clearance',p.locator('.rail'))
 await click('Yoke clearance')
 await table.waitFor()
 await click('Rear tire · Drive arm',table)
 await click('Top',dialog)
 await ui.shot('slider')
 assert.match((await output('pdf')).toString('ascii',0,8),/^%PDF/)
 assert.match((await output('csv')).toString(),/Slider position/)
 await click('Done',dialog)
 await click('Frame',p.locator('.rail'))
 await click('Yokes')
 await click('Yoke clearance')
 await choose('Yoke surface','cobra-v19')
 await p.locator('.ycRows button',{hasText:'Drive arm'}).first().waitFor()
 assert.equal(await table.locator('button').count(),4)
 await click('Done',dialog)
 memory.saved=null
 await p.keyboard.press('Control+s')
 for(let i=0;i<80&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.equal(memory.saved.hardware.choices.yoke,'strato-mtb-bsa')
 const horst=await edit(doc,{linkage:{layout:'horst'}})
 await launch(horst)
 await p.keyboard.press('Control+k')
 const search=p.getByLabel('Search tools and instructions',{exact:true})
 await search.fill('Yoke clearance')
 await search.press('Enter')
 await table.waitFor()
 await click('Pivot A · moves',dialog)
 await table.waitFor()
 await p.locator('.ycStamps button').filter({hasText:'Sag'}).click()
 await p.locator('.ycStamps button[aria-pressed=true]').filter({hasText:'Sag'}).waitFor()
 await ui.shot('pivot')
 await click('Tightest gap',dialog)
 await click('Rear tire · Bridge',table)
 await click('Detail',dialog)
 await click('Top',dialog)
 await ui.shot('bridge')
 assert.match((await output('csv')).toString(),/Lower link/)
 assert.match((await output('pdf')).toString('ascii',0,8),/^%PDF/)
 await p.setViewportSize({width:1100,height:700})
 await click('Inches',dialog)
 await ui.shot('compact')
 assert.ok((await dialog.locator('.ycTitle').innerText()).includes(' in'))
 assert.deepEqual(ui.errors,[])
 console.log('PASS slider, 3D view, temporary part isolation, search, travel slider, PDF, CSV and inches')
}catch(e){await ui.shot('failure');throw e}
finally{await ui.close()}
