import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {PDFDocument} from 'pdf-lib'
import {renderer} from './renderer.mjs'

const out='.test-output/tandem-fabrication.cjs'
const contents=['tandem/geometry','tandem/shop','tandem/shopSheets','tandem/partsView','types','jig','sawProjection'].map(k=>"export * from './ui/"+k+"'").join('\n')
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',format:'cjs',bundle:true,outfile:out})
globalThis.window={}
const f=createRequire(import.meta.url)('../'+out)
const ui=await renderer({width:1500,height:980,dir:'.test-output/tandem-fabrication'})
const {page:p,memory,call}=ui
p.setDefaultTimeout(10000)
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const pt=({x,y,z},o={x:0,y:0,z:0})=>[x+o.x,y+o.y,z+o.z]
const add=(p,q,k=1)=>p.map((x,i)=>x+q[i]*k)
const sub=(p,q)=>add(p,q,-1)
const len=p=>Math.hypot(...p)
const dir=p=>p.map(x=>x/len(p))
const dot=(p,q)=>p.reduce((s,x,i)=>s+x*q[i],0)
const lift=(m,k)=>pt(m.model[k],m.origin)
const btn=(name,parent=p)=>parent.getByRole('button',{name,exact:true})
const tap=(name,parent=p)=>btn(name,parent).click()
const enter=async(k,v)=>{const box=p.getByLabel(k,{exact:true});await box.fill(String(v));await box.press('Enter')}
const current=()=>p.locator('.tf-work[aria-busy=false]').waitFor()
const file=async name=>{
 const previous=memory.exports.length
 await tap(name)
 for(let i=0;i<420&&memory.exports.length===previous;i++)await p.waitForTimeout(45)
 assert.ok(memory.exports.length>previous,name+' failed')
 return readFile(memory.exports.at(-1))
}
const lookup=(work,code)=>work.parts.find(p=>p.code===code)
const ref=doc=>call('read',{text:JSON.stringify(doc),name:'original.velo'})
// Independent surface test. Reconstruct each swept point on the stock
// and check it against the named receiver axis and finite ends. Also test
// the neighboring hosts for uncut metal inside a preceding tube.
function verify(work,id){
 const p=lookup(work,id),a=lift(p,'a'),b=lift(p,'b')
 const axis=dir(sub(b,a)),normal=[-axis[1],axis[0],0]
 assert.equal(p.holds.length,0,JSON.stringify(p.holds))
 near(len(sub(b,a)),p.model.length)
 const tips=p.patterns.map(p=>Math.min(...p.points.map(x=>x[1])))
 near(p.model.blank,p.model.length-tips.reduce((a,b)=>a+b,0))
 for(const pat of p.patterns){
   const bEnd=pat.end==='B'
   const origin=bEnd?b:a,radius=p.profile.h/2
   const receivers=pat.setups.map(s=>{
      const host=lookup(work,s.receiver)
      const root=lift(host,'a'),v=sub(lift(host,'b'),root)
      const h=dir(v)
      near(s.angle,Math.acos(Math.abs(dot(h,axis)))*180/Math.PI)
      return {root,h,l:len(v),r:host.profile.h/2}
   })
   near(pat.width,Math.PI*p.profile.h)
   assert.equal(pat.points.length,721)
   for(const [i,[u,v]] of pat.points.entries()){
     const point=add(add(add(origin,normal,Math.cos(u/radius)*radius),[0,0,1],Math.sin(u/radius)*radius),axis,bEnd?-v:v)
     for(const [j,{root,h,l,r}] of receivers.entries()){
       const d=sub(point,root),s=dot(d,h),radius=len(add(d,h,-s))
       if(j===pat.source[i]){
         near(radius,r,2e-5)
         assert.ok(s>=-.00001&&s<=l+.00001)
       }else if(s>0&&s<l)assert.ok(radius>=r-.00001,id+' passes through prior tube')
     }
   }
 }
}

try{
 const doc=await call('new',{bike:'trail',name:'Two Pines'})
 const master=await call('solve',{design:doc.design}),scene={doc,s:master}
 const solved=(opts={},design=doc.design)=>call('tandem_shop',{layout:{...f.settings(scene),...opts},design})
 const fabrication={squareDrops:true,splitBrace:true}
 const base=await solved()
 assert.equal(base.parts.length,14)
 assert.deepEqual(base.parts.filter(p=>p.holds.length).map(p=>p.code),['CD','CN','SD','SN'])
 for(const p of base.parts.filter(p=>p.holds.length)){
   assert.deepEqual(p.patterns,[])
   assert.equal(p.schedule,null)
 }
 const initial=await solved({fabrication,brace:true})
 assert.match(lookup(initial,'X2').holds[0],/never reaches CB/)
 const split=await solved({fabrication,brace:true,braceFoot:120})
 assert.equal(split.parts.length,16)
 assert.equal(new Set(split.parts.map(p=>p.code)).size,split.parts.length)
 assert.ok(split.parts.every(f.ready))
 for(const id of ['K','RT','RD','X1','X2'])verify(split,id)
 const x=lookup(split,'X2')
 near(x.model.b.x,-120)
 near(x.model.b.y,0)
 assert.deepEqual(x.model.a,lookup(split,'X1').model.b)
 const relief=lookup(split,'RD').patterns[0]
 assert.equal(relief.setups.length,3)
 for(const i of [1,2]){
   const drawing=f.sawProjection(relief,relief.setups[i])
   assert.ok(drawing&&drawing.partial)
   for(const q of drawing.outline){
      assert.equal(q.cut,relief.source[q.index]===i)
      if(q.cut)near(q.d,relief.points[q.index][1])
   }
 }
 assert.ok(lookup(split,'K').patterns.some(q=>q.setups.some(s=>s.holeSaw.kind==='profile')))
 near(lookup(split,'ST').model.trim_a,Math.sqrt((doc.design.tubes.bb.h/2)**2-(34.9/2)**2))
 const low=await solved({layout:'low',rise:30,span:810,backSeat:71,backTube:465,rear:475,fabrication:{...fabrication,width:83,stock:{SB:{od:50.8},K:{od:34.9,wall:1.2}}}})
 near(lookup(low,'CB').model.length,73)
 near(lookup(low,'SB').model.length,83)
 // Tube mass equals volume remaining, including the square-ended shells.
 near(lookup(low,'SB').grams,Math.PI*(50.8-3)*3*83*.00785)
 const keel=lookup(low,'K')
 const avg=p=>p.points.slice(0,-1).reduce((a,v)=>a+v[1],0)/720
 near(keel.grams,Math.PI*(34.9-1.2)*1.2*.00785*(keel.model.length-keel.patterns.reduce((a,p)=>a+avg(p),0)),.0001)
 near(lookup(low,'K').model.length,Math.hypot(30,810))
 near(lookup(low,'ST').model.trim_a,Math.sqrt(25.4**2-(34.9/2)**2))
 near(low.rear.x,-810-Math.sqrt(475**2-(master.p.rear.y-30)**2))
 near(low.rear.y,master.p.rear.y)
 near(lift(lookup(low,'CD'),'a')[0],low.rear.x+doc.design.g.csEndX)
 near(lift(lookup(low,'CN'),'a')[2],-lift(lookup(low,'CD'),'a')[2])
 for(const id of ['K','RT','RD'])verify(low,id)
 const lat=await solved({layout:'lateral',lateralHead:76,lateralDrop:365,fabrication:{...fabrication,splitLateral:true}})
 assert.equal(lookup(lat,'LT1').holds.length,0)
 assert.equal(lookup(lat,'LT2').holds.length,0)
 assert.deepEqual(lookup(lat,'LT1').model.b,lookup(lat,'LT2').model.a)
 assert.equal(lookup(lat,'LT2').patterns[1].setups[0].holeSaw.kind,'taper')
 assert.ok(lookup(lat,'LT2').patterns[1].trial)
 assert.ok(lookup(await solved({layout:'lateral'}),'LT').holds.length)
 assert.ok(lookup(await solved({brace:true}),'X').holds.length)
 const short=await solved({fabrication:{stock:{K:{length:300}}}})
 assert.match(lookup(short,'K').holds[0],/stock/)
 assert.equal(lookup(short,'K').schedule,null)
 const big=await solved({fabrication:{stock:{RT:{od:45}}}})
 assert.equal(lookup(big,'RT').schedule,null)
 assert.equal(lookup(big,'RT').patterns.length,0)
 await assert.rejects(solved({fabrication:{stock:{K:{od:10,wall:5.1}}}}),/bore/)
 await assert.rejects(solved({span:3}),/span/)
 await assert.rejects(ref({...doc,drawing:{...doc.drawing,tandem:{fabrication:{stock:{bogus:{od:20}}}}}}),/tandem/i)
 const work=await solved({brace:true,braceFoot:120,fabrication,rise:24})
 const prefs=f.firstPrefs
 const plan=f.tandem(scene,{...f.settings(scene),brace:true,braceFoot:120,rise:24})
 for(const [system] of f.fixtureOptions){
    const shop={...prefs.shop,jig:{...f.defaultJig(system),htx:2.5,day:-1.75}}
    for(const origin of ['captain','stoker']){
       const jig=f.rig(scene,plan,origin,shop)
       const run={scene,plan,work,origin,shop,jig,unit:'mm',digits:2}
       const θ=system==='creator'?(master.m.headAngle-90)*Math.PI/180:0
       for(const d of f.stations(run)){
          near(d.raw.x,d.level.x*Math.cos(θ)-d.level.y*Math.sin(θ))
          near(d.raw.y,d.level.x*Math.sin(θ)+d.level.y*Math.cos(θ))
       }
       const study=f.stations(run)
       near(study.find(q=>q.id===(origin==='captain'?'CB':'SB')).raw.x,0)
       near(study.find(q=>q.id==='K.A').raw.y,study.find(q=>q.id==='SB').raw.y)
       near(study.find(q=>q.id==='K.B').raw.x,study.find(q=>q.id==='CB').raw.x)
       if(system!=='creator')continue
       for(const paper of ['Letter','A4','A3','Tabloid','Roll']){
          const sheets=f.shopSheets(run,{...prefs.print,paper,margin:22})
          for(const q of sheets){
            for(const t of q.items.filter(t=>t.type==='text')){
              assert.ok(t.x>=0&&t.x<=q.w&&t.y>=0&&t.y<=q.h,JSON.stringify([q.name,t]))
              assert.doesNotMatch(t.value,/NaN|undefined|Infinity/)
            }
          }
       }
       const object=f.assembly(run,'K')
       const seen=new Set(object.parts.map(d=>d.component))
       assert.ok(seen.has('CT')&&seen.has('ST')&&seen.has('SB')&&seen.has('CB'))
       for(const part of object.parts)assert.ok(part.data.every(Number.isFinite))
       const centers=object.parts.filter(d=>d.component==='SB').flatMap(d=>Array.from(d.data).filter((_,i)=>i%6===0))
       near((Math.min(...centers)+Math.max(...centers))/2,-720,.0001)
    }
 }
 console.log('PASS two independent shells, receiver radii at 721 generators per end, brace and lateral splits, holds, 9 fixtures, 5 papers')
 memory.launch={doc,path:''}
 await ui.load()
 await tap('Tandem layout')
 await tap('Fabrication')
 await current()
 await ui.shot('cut-list')
 assert.equal(await p.locator('.tf-table .onhold').count(),4)
 await tap('Shop files')
 let csv=String(await file('Cut list CSV'))
 assert.match(csv,/"Hold","CD"/)
 assert.doesNotMatch(csv,/"Cut","CD"/)
 const held=await PDFDocument.load(await file('Save PDF'))
 await tap('Shop files')
 await p.getByLabel('Unassigned dropout ends').selectOption('square')
 await current()
 await p.getByRole('switch',{name:'Cross brace',exact:true}).click()
 await current()
 await p.getByRole('switch',{name:'Split brace at diagonal'}).click()
 await current()
 await enter('From CB along keel',120)
 await current()
 await p.getByLabel('Selected member').selectOption('RD')
 await tap('3D',p.locator('.tf-top'))
 await p.getByLabel('Tandem tubing in 3D').waitFor()
 await ui.shot('assembly')
 await tap('Isolate')
 await ui.shot('isolated')
 await tap('Stoker BB')
 await tap('Stations')
 await enter('Stoker BB rise',24)
 await current()
 await tap('Side',p.locator('.tf-top'))
 await p.getByLabel('Selected member').selectOption('SB')
 await enter('Stoker shell width',83)
 await current()
 await enter('Stoker shell OD',50.8)
 await current()
 await tap('Fixture',p.locator('.tf-work'))
 await ui.shot('fixture')
 await p.keyboard.press('Control+p')
 await p.getByLabel('Tandem shop files').waitFor()
 const full=await PDFDocument.load(await file('Save PDF'))
 assert.ok(full.getPageCount()>held.getPageCount())
 csv=String(await file('Cut list CSV'))
 assert.match(csv,/"Tandem \/ Stoker BB"/)
 assert.match(csv,/"Station","CB","Captain BB","","",720,-24/)
 assert.match(csv,/"Square","SB","Stoker BB","Non-drive","Drive","","","","","","Steel",50.8,50.8/)
 assert.doesNotMatch(csv,/NaN|undefined|Infinity/)
 const dxf=String(await file('Level DXF')),jigDxf=String(await file('Jig DXF'))
 for(const s of [dxf,jigDxf]){
   assert.match(s,/Stoker BB origin/)
   assert.match(s,/AXIS_K/)
   assert.match(s,/SHELLS/)
   assert.match(s,/\$INSUNITS\r\n70\r\n4/)
 }
 assert.notEqual(dxf,jigDxf)
 await p.getByLabel('Selected member').selectOption('RD')
 await p.getByLabel('PDF tubes').selectOption('one')
 await p.getByLabel('PDF contents').selectOption('wrap')
 const wraps=await PDFDocument.load(await file('Save PDF'))
 assert.ok(wraps.getPageCount()>=1&&wraps.getPageCount()<5)
 await p.keyboard.press('Control+s')
 for(let i=0;i<150&&!memory.saved;i++)await p.waitForTimeout(40)
 assert.deepEqual(memory.saved.design,doc.design)
 const reopened=await ref(memory.saved)
 assert.equal(reopened.drawing.tandem.fabrication.stock.SB.od,50.8)
 assert.equal(reopened.drawing.tandem.fabrication.splitBrace,true)
 memory.launch={doc:reopened,path:''}
 await ui.load()
 await p.keyboard.press('Control+k')
 await p.keyboard.type('tandem fabrication')
 await p.keyboard.press('Enter')
 await current()
 await p.getByLabel('Selected member').selectOption('SB')
 near(Number(await p.getByLabel('Stoker shell width',{exact:true}).inputValue()),83)
 await tap('Inches',p.locator('.td-inspector'))
 await p.setViewportSize({width:1030,height:735})
 await tap('Shop files')
 await ui.shot('compact')
 for(const q of ['.td-body','.td-card','.td-row','.tf-top','.tf-grid','.tf-files','.tf-work']){
    assert.ok(await p.locator(q).evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+3)),q)
 }
 await enter('Rear center','285 mm')
 assert.equal(await btn('Save PDF').isDisabled(),true)
 assert.equal(await btn('Level DXF').isDisabled(),true)
 assert.equal(await btn('Cut list CSV').isDisabled(),true)
 assert.deepEqual(ui.errors,[])
 console.log('PASS current cut list and assembly, held operations, '+full.getPageCount()+' page packet, CSV, two DXFs, selected wraps, compact inches, reopen, Ctrl+P, search')
}finally{await ui.close()}
