// Hardware display tests share the desktop solver, without saving a project.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {PNG} from 'pngjs'
import {renderer} from './renderer.mjs'

const ui=await renderer({width:1240,height:740})
const {memory,call,page}=ui
const testModule=async()=>{
 const modules=['scene/model','scene/dropoutBody','scene/yokeBody','scene/referenceOutline','rearPartsData','math','scene/drawingHoods','scene/stayHardware','scene/shopViews']
 const contents=modules.map(file=>"export * from './ui/"+file+"'").join('\n')+"\nexport {projectedTube} from './ui/rear'\nexport {fromDrawing} from './ui/hardwareFit'"
 const bundle=await build({stdin:{resolveDir:process.cwd(),contents},platform:'node',format:'esm',bundle:true,write:false})
 await writeFile('.test-output/rear-shapes.mjs',bundle.outputFiles[0].contents)
 return import('../.test-output/rear-shapes.mjs')
}
const near=(a,b,why='',eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,why+' ('+a+' vs '+b+')')
const scene=async doc=>({doc,s:await call('solve',{design:doc.design})})
const apply=(doc,slot,id,opts={})=>call('update',{doc,patch:{framePart:{slot,id,...opts}}})
const button=(name,parent=page)=>parent.getByRole('button',{name,exact:true})
const tap=(name,parent=page)=>button(name,parent).click()
const rail=name=>tap(name,page.locator('.rail'))

try{
 const f=await testModule()
 const base=await call('new',{bike:'trail',choices:{gearing:'eagle'}})
 const finite=(shell,label)=>{
   const parts=shell.parts()
   assert.ok(parts.length>0,label)
   for(const p of parts){
     assert.ok(p.data.length>=18&&p.data.length%18===0,label)
     assert.ok(p.data.every(Number.isFinite),label)
   }
 }
 const closed=(mesh,label)=>{
    const edges=new Map()
    for(const {data:a} of mesh.parts())for(let i=0;i<a.length;i+=18){
       const v=[0,6,12].map(n=>[a[i+n],a[i+n+1],a[i+n+2]].map(u=>Math.round(u*1e5)).join('/'))
       assert.equal(new Set(v).size,3,label+' degenerate face '+v)
       for(const [j,p] of v.entries()){
          const q=v[(j+1)%3],k=p<q?p+'>'+q:q+'>'+p
          const row=edges.get(k)||[0,0]
          row[+(p<q)]++
          edges.set(k,row)
       }
    }
    for(const [k,pair] of edges)assert.deepEqual(pair,[1,1],label+' unmatched seam '+k)
 }
 const bodyCheck=(view,left=false)=>{
   const body=f.dropoutBody(view,left)
   assert.ok(body)
   const label=body.part.id+' '+(body.pair?.id||'')+' '+(left?'brake':'drive')
   const mesh=new f.Shell()
   for(const face of body.faces){
      assert.ok(face.to>face.from,label+' inverted plate')
      assert.ok(f.faceMesh(mesh,face,body.sign,body.base,'#303840'),label+' '+face.material+' cutouts')
   }
   finite(mesh,label)
   const shell=new f.Shell()
   f.dropoutMesh(shell,view,body,true)
   finite(shell,label+' together')
   return body
 }
 let profiles=0,pairs=0
 for(const part of f.builtin.yoke){
   const view=await scene(await apply(base,'yoke',part.id))
   const shell=new f.Shell()
   const {drive,left}=f.yokeMesh(shell,view,()=>true,true)
   assert.ok(drive,part.id)
   assert.equal(!!left,!part.single,part.id+' sides')
   const strato=part.id.startsWith('strato-')
   const offset=strato?(view.doc.design.tubes.bb.h-38.1)/2:0
   if(strato)near(part.bbReferenceOd,38.1,part.id+' datum')
   near(view.doc.design.g.yokeOffset,offset,part.id+' initial BB offset')
   for(const arm of [drive,left].filter(Boolean)){
      const {axis,bb,r,rows,stop,shoulderAxis,shoulder}=arm
      if(part.length)near(f.len(f.xy(f.sub(stop,bb))),Math.hypot(part.length+offset,part.rise||0),part.id+' shoulder',.001)
      if(part.width)near(Math.abs(stop.z),part.width,part.id+' width',.001)
      for(const q of rows.at(-1).ring)near(f.dot(f.sub(q,shoulder),shoulderAxis),0,part.id+' tilt')
      if(part.sidewinder){
        closed(shell,part.id)
        near(shoulderAxis.z,0,part.id+' spindle square')
        near(f.dist(stop,shoulder),0,'no imaginary collar behind the shoulder')
        near(f.dot(f.sub(stop,bb),arm.up),part.rise||0,part.id+' offset through to the plug')
        near(f.dot(f.sub(rows[0].center,bb),arm.up),part.rise||0,part.id+' offset at BB')
        if(part.shellOD)near(r,part.shellOD/2,part.id+' stock miter')
        for(const row of rows){
           near(f.dot(f.sub(row.center,bb),arm.up),part.rise||0,'rigid body')
        }
        if(part.length)near(f.dot(f.sub(stop,bb),axis),part.length,part.id+' projected reach')
        for(const p of rows.at(-1).ring)near(f.dist(p,stop),part.tube/2,part.id+' round shoulder')
        assert.ok(arm.profile.length>rows.length*2,part.id+' projected root arc')
        const moved=await scene(await call('update',{doc:view.doc,patch:{g:{csEndY:-18,csInset:6},tubes:{cs:{bends:[]}}}}))
        assert.deepEqual(f.yokeArm(moved,false).rows,rows,part.id+' cannot follow an edited stay')
      }
      for(const q of rows[0].ring){
        const v=f.sub(q,bb),h=f.dot(v,arm.up),x=f.dot(v,axis)
        if(part.id==='cobra-v18')near(x,0,'flat uncut blank')
        else if(part.id==='cobra-v19'||part.id==='cobra-v10'){
           near(x,Math.max(part.id==='cobra-v19'?12:16,Math.sqrt(r*r-h*h)),'miter and end land')
           assert.ok(f.len(f.xy(v))>=r-1e-6,'land cannot intrude into shell')
        }
        else near(f.len(f.xy(v)),r,part.id+' saddle')
      }
      assert.ok(f.dot(axis,f.sub(shoulder,bb))>r)
   }
   if(part.plateThickness){
     const station=drive.rows[4]
     near(f.dist(station.ring[0],station.ring[24]),25.4*3/16,'plate stock')
     const bridge=f.yokeWeb(drive,left).rows[24]
     near(f.dist(bridge.ring[12],bridge.ring[36]),25.4/8,'bridge stock')
   }
   finite(shell,part.id)
   profiles++
 }
 const pairedDoc=await apply(base,'yoke','cobra-v9',{bothSides:true})
 const arms=await scene(pairedDoc)
 const triangles=show=>{
    const mesh=new f.Shell()
    f.yokeMesh(mesh,arms,show,true)
    return mesh.parts().reduce((n,p)=>n+p.data.length,0)
 }
 assert.equal(triangles(()=>true),triangles(l=>l)+triangles(l=>!l),'two yokes have no center bridge')
 const sides=[f.yokeArm(arms,false),f.yokeArm(arms,true)]
 assert.equal(sides[0].rows.length,sides[1].rows.length)
 for(const [i,row] of sides[0].rows.entries())for(const [k,q] of row.ring.entries()){
    const left=sides[1].rows[i].ring[k]
    near(f.dist(q,{...left,z:-left.z}),0,'mirrored V9 arm')
 }
 // A measured modification moves the plug while the saddle stays put.
 const modified=await scene(await call('update',{doc:pairedDoc,patch:{stayJoints:pairedDoc.design.stayJoints.map(j=>({...j,axis:{elevation:5.2,splay:2.1}}))}}))
 const customShell=new f.Shell()
 const pairArms=f.yokeMesh(customShell,modified,()=>true)
 for(const [k,arm] of [pairArms.drive,pairArms.left].entries()){
   near(f.dist(arm.shoulderAxis,arm.fit.axis),0,'explicit plug direction')
   assert.deepEqual(arm.rows[0],sides[k].rows[0],'unchanged miter')
   for(const p of arm.rows.at(-1).ring)near(f.dot(f.sub(p,arm.stop),arm.fit.axis),0,'changed shoulder plane')
 }
 closed(customShell,'measured V9 pair')
 // Existing imports with a missing joint offer a draft and retain custom contacts.
 const legacyPair=structuredClone(pairedDoc)
 legacyPair.hardware.yoke='COBRA_SIDEWINDER_V9'
 legacyPair.design.stayJoints=legacyPair.design.stayJoints.filter(j=>j.id==='cs')
 legacyPair.design.stayJoints[0].depth=4.86
 const restored=f.fromDrawing(legacyPair,legacyPair.design).next
 assert.equal(restored.stayJoints.find(j=>j.id==='csL').depth,6)
 assert.equal(restored.stayJoints.find(j=>j.id==='csL').draft,true)
 assert.equal(restored.stayJoints.find(j=>j.id==='cs').depth,4.86)
 assert.deepEqual(restored.g,legacyPair.design.g)
 console.log('PASS Sidewinder spindle, closed seams, independent arms, fixed BB seat, measured override and retained shoulder')
 for(const part of f.builtin.dropout){
    const view=await scene(await apply(base,'dropout',part.id))
    for(const left of [true,false]){
      const b=bodyCheck(view,left)
      if(part.flange==='nose'){
        const strip=f.lipBridge(b)
        assert.ok(strip&&strip.length===4,part.id+' missing continuous flange')
        for(const q of [strip[0],strip[1]])near(f.dot(f.sub(q,b.origin),b.axis),f.dot(f.sub(b.adjust[1],b.origin),b.axis),'adjuster tangent',.03)
        const plate=b.faces.find(x=>x.material==='body')
        for(const h of b.pads){
           const radius=h.spec.od/2-h.spec.thickness
           const edge=plate.outer.filter(p=>Math.abs(f.dist(h.center,p)-radius)<.18)
           assert.ok(edge.length>=8,part.id+' web disconnected from '+h.spec.id)
           const mark=f.displayPad(part,h.spec.id)
           for(const key of ['od','thickness','arc','clock','x','y','inner','width'])near(mark[key],h.spec[key],part.id+' shared preview '+key)
        }
      }
      if(['c82','c101','c4043'].includes(part.id))assert.equal(b.skins.length,1,part.id+' one shared hood')
    }
    if(part.kind==='hood'){
      const rims=(await call('patterns',{design:view.doc.design})).filter(p=>p.end==='A'&&p.hood)
      assert.equal(rims.length,part.leftPlug?3:4)
      for(const rim of rims){
        assert.ok(rim.hood.complete&&rim.hood.spec.draft,part.id+' '+rim.id+' edges')
        assert.ok(rim.issue?.startsWith('Draft flange.')&&f.trialContour(rim),part.id+' '+rim.id+' '+rim.issue)
        assert.ok(rim.lo>=0,part.id+' cut stays within stock')
      }
    }
    for(const choice of f.fittings(part)){
       const installed=await scene(await apply(base,'dropout',part.id,{fitting:choice.id}))
       assert.equal(installed.doc.hardware.choices.fitting,choice.id)
       for(const left of [false,true])bodyCheck(installed,left)
    }
    profiles++
    if(!f.allowsInserts(part))continue
    for(const pair of f.pairs){
       const v=await scene(await apply(base,'dropout',part.id,{insert:pair.id}))
       for(const left of [true,false]){
          const body=bodyCheck(v,left)
          assert.equal(body.pair.id,pair.id)
          const plate=body.faces.find(q=>q.material==='insert'&&q.holes.length>=2&&q.to-q.from>7)
          assert.ok(plate)
          const web=body.faces.find(q=>q.material==='body')
          near(plate.from,0,'hub stop')
          near(plate.to,web.from,part.id+' '+pair.id+' must seat behind web')
          const heads=body.faces.filter(q=>q.material==='steel'&&q.holes.some(h=>h.length===6)&&q.from>=web.to)
          assert.equal(heads.length,2,part.id+' '+pair.id+' both slot screws must face out')
          const atAxle=loop=>f.dist(f.mul(loop.reduce(f.add),1/loop.length),v.s.p.rear)<.01
          assert.equal(plate.holes.some(atAxle),pair.axle!==10,'Open QR / closed thru-axle '+pair.id)
          pairs++
       }
    }
 }
 console.log('PASS '+profiles+' hardware presets and '+pairs+' matched body, side and insert combinations')

 // Small synthetic library. Local profiles must never leak into a project
 // or borrow the outline from an unselected insert.
 const local=structuredClone(base)
 const sample={id:'local-sample',brand:'Shop',title:'Sample',kind:'reference',family:'udh'}
 Object.assign(local.hardware,{choices:{dropout:sample.id,fitting:'udh'},localParts:{dropout:sample}})
 const key=JSON.stringify(local),custom=await scene(local)
 const shellOutline=[[-1500,-1500,4000,-1500,4000,1500,-1500,1500],[-400,-400,400,-400,400,400,-400,400]]
 const pack={version:1,outlines:[shellOutline,[[2000,-1200,2700,0,1900,1200]]],parts:{[sample.id]:{views:{
    udh:{lift:0,d:[0,-1,1,-1,-1,-1,-1,-1],b:[0,-1,-1,-1,-1,-1,-1,-1]}
 }}}}
 f.installViews(pack)
 assert.equal(bodyCheck(custom).accessories.size,1)
 assert.equal(bodyCheck(custom,true).accessories.size,0)
 assert.equal(bodyCheck(custom,true).faces[0].holes.length,1)
 assert.equal(JSON.stringify(local),key)
 assert.equal(f.shopView({...local,hardware:{choices:{fitting:'foreign'}}},sample),undefined)
 const bad=structuredClone(pack)
 bad.outlines[0][0][0]=Infinity
 f.installViews(bad)
 assert.equal(f.dropoutBody(custom),undefined)
 f.installViews(null)
 assert.equal(f.dropoutBody(custom),undefined)
 console.log('PASS local reference isolation, cutouts, side selection and invalid drawing fallback')

 const rocker=f.builtin.dropout.find(p=>p.id==='ds0030')
 const ss=f.fittings(rocker).find(v=>v.id==='DR4014/DR4016')
 const mismatch=f.warnings(base,rocker,undefined,ss)
 assert.ok(mismatch.some(s=>s.includes('hub.')),mismatch.join(' '))
 assert.ok(mismatch.some(s=>s.includes('no derailleur hanger.')))
 assert.deepEqual(f.warnings(base,rocker,undefined,{id:'C33',title:'C33',reference:true}),[])
 const dso=await apply(base,'dropout','dso22',{insert:'DR4137/DR4027'})
 const origin=await scene(dso)
 const slide=await call('slider_range',{design:dso.design,position:20,steps:2})
 const moved=await scene(await call('update',{doc:dso,patch:slide.patch}))
 for(const left of [true,false]){
   const a=bodyCheck(origin,left),b=bodyCheck(moved,left)
   near(f.dist(a.origin,b.origin),0,'fixed body')
   for(let i=0;i<a.pads.length;i++)near(f.dist(a.pads[i].center,b.pads[i].center),0,'stationary hood')
   const fixed=p=>p.faces.filter(q=>!p.accessories.has(q)).flatMap(q=>q.outer)
   const before=fixed(a),after=fixed(b)
   assert.equal(before.length,after.length)
   before.forEach((v,i)=>near(f.dist(v,after[i]),0,'plate motion'))
   const screws=p=>p.faces.filter(q=>q.material==='steel'&&q.holes[0]?.length===6)
   assert.equal(screws(a).length,2)
   screws(a).forEach((q,i)=>near(f.dist(q.outer[0],screws(b)[i].outer[0]),20,'bolt motion'))
   for(const t of [-25,0,22.28,48]){
      const test=structuredClone(origin)
      Object.assign(test.doc.design.g,{sliderAxis:13,sliderLift:t})
      bodyCheck(test,left)
   }
 }
 const doc=await apply(dso,'yoke','strato-mtb-bsa')
 const trial=await scene(doc)
 assert.ok(trial.s.tubes.cs.overrun>30)
 const revised=await call('fit_tail',{design:doc.design,id:'cs',tail:38})
 const fitted=await scene(await call('update',{doc,patch:{tubes:{cs:revised}}}))
 const saved=JSON.stringify(fitted.doc)
 for(const left of [false,true]){
    const arm=f.yokeArm(fitted,left)
    const tube=fitted.s.tubes[arm.id]
    assert.equal(tube.form_ok,true)
    near(f.dist(arm.stop,tube.b),0,'registered stop')
    near(f.dot(arm.shoulderAxis,arm.fit.axis),1,'end tangent')
 }
 assert.equal(JSON.stringify(fitted.doc),saved)
 const hidden=f.yokeMesh(new f.Shell(),fitted,left=>left)
 assert.ok(!hidden.drive&&hidden.left,'placed drive model takes priority')
 const legacy=structuredClone(origin)
 delete legacy.doc.hardware.choices.dropout
 legacy.doc.design.hoods=[]
 assert.equal(bodyCheck(legacy).pads.length,2)
 assert.equal(legacy.doc.design.hoods.length,0,'no draft cuts invented')
 const suspension={...origin,s:{...origin.s,motion:{}}}
 assert.equal(f.dropoutBody(suspension),undefined)
 assert.equal(f.yokeArm({...fitted,s:{...fitted.s,motion:{}}},false),undefined)
 console.log('PASS stationary hoods, slide stops, tilted insert, shoulder axis, local overrides and linkage isolation')

 // Older sliding frames have no recorded flange. Only a temporary copy
 // may receive a reference contour, and only in the on-screen views.
 const older=await scene(legacy.doc)
 const preview=f.drawingHoods(older)
 assert.equal(preview.hoods.length,4)
 assert.ok(preview.hoods.every(h=>h.draft))
 assert.equal(older.doc.design.hoods.length,0)
 assert.equal(f.drawingHoods({...older,s:{...older.s,motion:{}}}),older.doc.design)
 assert.equal(f.drawingHoods(origin),origin.doc.design)
 const project=async (work,design=work.doc.design)=>{
    const patterns=await call('patterns',{design})
    return {patterns,...f.drawingRims(work.doc.design,patterns)}
 }
 const reference=await project(older,preview)
 const recorded=await project(origin)
 const measured=structuredClone(dso)
 for(const h of measured.design.hoods)h.draft=false
 const released=await scene(measured)
 for(const h of preview.hoods){
   const id=h.id
   assert.equal(reference.edges[id]?.kind,'reference')
   assert.equal(recorded.edges[id]?.kind,'draft')
   for(const work of [older,origin,released]){
     const tube=work.s.tubes[id]
     const rim=work===older?reference.edges[id]:work===origin?recorded.edges[id]:tube.rimA
     const pad=f.locateHood(work,h)
     const side=f.projectedTube(tube,'side',rim,tube.rimB)
     assert.equal(side.cut?.length,73)
     for(const q of side.cut)near(f.dist(q,pad.center),h.od/2,id+' at hood',.005)
     if(id.startsWith('cs')){
       assert.ok(side.cutB)
       for(const q of side.cutB)near(f.dist(q,work.s.p.bb),work.doc.design.tubes.bb.h/2,id+' at BB',.005)
     }
     const top=f.projectedTube(tube,'plan',rim,tube.rimB)
     assert.ok(top.cut&&top.outline.every(q=>Number.isFinite(q.x+q.y)))
     const raw=f.projectedTube(tube,'plan')
     assert.ok(!raw.cut&&!raw.cutB&&raw.rawA,'paper and DXF keep their own geometry')
   }
 }
 const narrow=structuredClone(dso)
 narrow.design.hoods.find(h=>h.id==='csL').width=15
 const limits=await project(await scene(narrow))
 const held=limits.patterns.find(p=>p.id==='csL'&&p.end==='A')
 assert.equal(limits.edges.csL?.kind,'limited')
 assert.ok(held.issue&&!held.hood.complete)
 assert.notEqual(f.visualContour(held),held)
 assert.ok(held.issue,'visual preview must not clear a fabrication hold')
 const miss=structuredClone(dso)
 Object.assign(miss.design.hoods.find(h=>h.id==='cs'),{x:10,y:-19})
 const gap=await project(await scene(miss))
 assert.ok(!gap.edges.cs&&gap.unresolved.cs?.includes('misses'))
 assert.ok(!f.limitedContour({...held,points:held.points.slice(1)}))
 assert.ok(!f.limitedContour({...held,straight:0}))
 console.log('PASS both ends follow the solved miter on both sides, including legacy and held hood previews')

 // Recreate the earlier flanged preset with its original draft dimensions.
 const classic=await apply(base,'dropout','ds1001',{insert:'DR4145/DR4146'})
 const old=structuredClone(classic)
 const config=old.design.g
 for(const h of old.design.hoods){
   const cs=h.id.startsWith('cs'),x=cs?50:45,y=cs?-15:17,z=cs?13:11.2
   const prefix=h.id.endsWith('L')?cs?'leftCs':'leftSs':cs?'cs':'ss'
   const coord=h.id.endsWith('L')?prefix:prefix+'End'
   config[coord+'X']=x+config.sliderOffset
   config[coord+'Y']=y+config.sliderLift
   config[prefix+'Inset']=-z
   Object.assign(h,{x:x-h.od*(cs?.25:.15),y:cs?y:y-h.od*.18,inner:z-h.width/2,clock:cs?0:50,arc:cs?105:110,thickness:2})
 }
 const migration=f.earlierHoods(old)
 assert.ok(migration?.landings)
 const protectedHood=structuredClone(old)
 protectedHood.design.hoods[0].draft=false
 assert.equal(f.earlierHoods(protectedHood),undefined)
 protectedHood.design.hoods[0].draft=true
 protectedHood.design.hoods[1].x+=.01
 assert.equal(f.earlierHoods(protectedHood),undefined)
 const movedLanding=structuredClone(old)
 movedLanding.design.g.ssEndX+=.1
 assert.equal(f.earlierHoods(movedLanding)?.landings,undefined)
 const proposal=await call('update',{doc:old,patch:{hoods:migration.hoods}})
 assert.deepEqual(proposal.design.g,old.design.g,'hood refresh alone preserves the ends')
 assert.deepEqual(proposal.hardware.choices,classic.hardware.choices)
 assert.equal(f.earlierHoods(proposal),undefined)
 assert.ok(f.lipBridge(bodyCheck(await scene(proposal))))
 const fittedOld=await call('update',{doc:old,patch:{hoods:migration.hoods,g:migration.landings}})
 const carried=await project(await scene(fittedOld))
 for(const id of ['cs','ss','csL','ssL'])assert.equal(carried.edges[id]?.kind,'draft',id)
 console.log('PASS opt-in earlier draft repair preserves measurements, edited landings and inserts')

 memory.launch={doc,path:''}
 await ui.load()
 const drawing=page.locator('#design-svg')
 const review=page.getByRole('dialog',{name:'Inspect hardware'})
 const toggle=label=>review.getByRole('switch',{name:label,exact:true}).click()
 const part=()=>review.locator('canvas[aria-label="Hardware model"]')
 const open=async()=>{await tap('Inspect in 3D');await part().waitFor()}
 // Check pixels as well as button states. A stale canvas can keep the
 // previous part visible while controls and badges update correctly.
 const coloredPixels=async(match)=>{
   await page.waitForTimeout(240)
   const {data}=PNG.sync.read(await part().screenshot())
   let count=0
   for(let i=0;i<data.length;i+=4)if(match(data[i],data[i+1],data[i+2]))count++
   return count
 }
 const save=async()=>{
   memory.saved=null
   await page.keyboard.press('Control+s')
   for(let i=0;i<100&&!memory.saved;i++)await page.waitForTimeout(50)
   assert.ok(memory.saved)
   return memory.saved
 }
 await rail('Frame')
 await tap('Dropouts')
 await drawing.locator('[data-body-model="dso22"][data-insert="DR4137/DR4027"]').waitFor()
 await drawing.locator('[data-yoke-model="strato-mtb-bsa"]').waitFor()
 const original=await save()
 await open()
 await review.getByText(/DR4137/).waitFor()
 await tap('Non-drive side',review)
 await review.getByText(/DR4027/).waitFor()
 await tap('Insert only',review)
 await review.getByText(/DR4027/).waitFor()
 await tap('Hub side',review)
 await tap('Show assembly',review)
 await tap('Side',review)
 await toggle('Show insert')
 await review.getByText('Body only').waitFor()
 const amber=(r,g,b)=>r>80&&r>g*1.28&&g>b*1.45
 assert.ok(await coloredPixels(amber)<200,'removed insert and adjuster')
 await toggle('Show stays')
 await review.getByText(/Bend overrun/).waitFor()
 assert.ok(await coloredPixels(amber)>400,'unresolved chainstay appears when attached')
 await tap('Done',review)
 await tap('Yokes')
 await open()
 await tap('Top',review)
 assert.ok(await coloredPixels((r,g,b)=>g<180&&b>r+8)>1000,'yoke mesh appears')
 await page.keyboard.press('Escape')
 await review.waitFor({state:'detached'})
 await tap('Preview bend adjustment')
 await page.locator('.adjustbend .trialDrawing').waitFor()
 await tap('Cancel',page.locator('.adjustbend'))
 await tap('Yoke model')
 await page.locator('.hnFlyout [data-id="cobra-v19"]').click()
 await page.locator('.brDiagram [data-yoke-model="cobra-v19"]').waitFor()
 await open()
 await review.getByText('Drive side only').waitFor()
 assert.equal(await review.getByRole('switch',{name:'Show insert'}).count(),0)
 await toggle('Show BB')
 await review.getByText(/Stock miter Ø38.1 mm · 6 mm down · BB Ø/).waitFor()
 assert.equal(await review.getByRole('switch',{name:'Show stays'}).getAttribute('aria-checked'),'false')
 await tap('Done',review)
 await tap('Yoke model')
 await page.locator('.hnFlyout [data-id="cobra-v9"]').click()
 await page.getByRole('switch',{name:'Use two yokes'}).click()
 await page.locator('.brDiagram [data-yoke-arm="csL"]').waitFor()
 assert.equal(await page.locator('.brDiagram [data-yoke-model="cobra-v9"] > path').count(),0)
 await open()
 await review.getByText('Two independent arms').waitFor()
 await tap('Done',review)
 await tap('Cancel')
 const after=await save()
 assert.deepEqual(after.design,original.design)
 assert.deepEqual(after.hardware,original.hardware)
 await tap('Preview bend adjustment')
 await tap('Apply to both stays',page.locator('.adjustbend'))
 const curve=drawing.locator('[data-draft-hood="cs"]')
 await curve.waitFor()
 assert.equal(await curve.getAttribute('data-held-end'),'A')
 assert.ok((await curve.getAttribute('d')).length>90,'draft follows a full contour')
 const confirmed=await save()
 assert.ok(confirmed.design.hoods.every(h=>h.draft),'view cannot release a held cut')
 assert.equal(confirmed.design.tubes.cs.bends[0].straight,original.design.tubes.cs.bends[0].straight)
 assert.ok(confirmed.design.tubes.cs.bends[1].straight<original.design.tubes.cs.bends[1].straight)
 await tap('Complete bike')
 await tap('Line drawing')
 assert.equal(await drawing.locator('[data-outline="dropout"] [data-body-model="dso22"]').count(),1)
 const fills=await drawing.locator('[data-body-model] path,[data-yoke-model] path').evaluateAll(paths=>paths.map(p=>p.getAttribute('fill')))
 assert.ok(fills.length>10&&fills.every(c=>!c||c==='none'||c==='white'||c==='#ffffff'))
 await rail('Stays')
 await tap('Installed')
 const plan=page.locator('.stayProjection')
 assert.equal(await plan.locator('[data-body-plan="dso22"]').count(),2)
 assert.equal(await plan.locator('[data-yoke-arm]').count(),2)
 await plan.locator('[data-draft-hood="cs"]').waitFor()
 await tap('Side',page.getByRole('group',{name:'Installed projection'}))
 assert.equal(await plan.locator('[data-body-model="dso22"]').count(),1)
 assert.deepEqual(ui.errors,[])
 console.log('PASS inspect part, side and insert switches, draft warnings, canceled changes, line mode and installed views')
 memory.launch={doc:old,path:''}
 await page.goto('about:blank')
 await ui.load()
 await rail('Frame')
 await tap('Dropouts')
 await tap('Preview updated hoods')
 await button('Apply draft hoods').waitFor()
 await tap('Cancel')
 assert.deepEqual((await save()).design.hoods,old.design.hoods)
 await tap('Preview updated hoods')
 await page.getByRole('switch',{name:'Use new stay landings'}).click()
 await tap('Apply draft hoods')
 await drawing.locator('[data-body-model="ds1001"] [data-hood="joined"]').first().waitFor()
 const revisedFile=await save()
 assert.deepEqual(revisedFile.design.hoods,fittedOld.design.hoods)
 assert.deepEqual(revisedFile.hardware.choices,old.hardware.choices)
 near(revisedFile.design.g.csEndX,fittedOld.design.g.csEndX)
 await page.keyboard.press('Control+z')
 await button('Preview updated hoods').waitFor()
 assert.deepEqual((await save()).design.hoods,old.design.hoods)
 console.log('PASS revised hood preview, cancel, apply and undo')
 const install=async bike=>{
   memory.launch={doc:bike,path:''}
   await page.goto('about:blank')
   await ui.load()
   await rail('Stays')
   await tap('Installed')
   await tap('Side',page.getByRole('group',{name:'Installed projection'}))
 }
 await install(legacy.doc)
 const fallback=plan.locator('[data-draft-hood="cs"][data-hood-state="reference"]')
 await fallback.waitFor({timeout:5000})
 assert.ok((await fallback.getAttribute('d')).length>90)
 assert.equal((await save()).design.hoods.length,0)
 for(const [bike,selector,side] of [
    [narrow,'[data-draft-hood="csL"][data-hood-state="limited"]','Non-drive'],
    [miss,'[data-unresolved-hood="cs"]','Drive']
 ]){
   await install(bike)
   await plan.locator(selector).waitFor({timeout:5000})
   await tap('Check landing')
   const dialog=page.getByRole('dialog',{name:'Hardware fit'})
   await dialog.waitFor({timeout:5000})
   assert.ok((await dialog.innerText()).includes('Chainstay · '+side))
 }
 await install(measured)
 await plan.locator('[data-body-model="dso22"]').waitFor()
 assert.equal(await plan.locator('[data-draft-hood],[data-unresolved-hood]').count(),0)
 assert.equal(await page.locator('.hoodReview').count(),0)
 assert.deepEqual(ui.errors,[])
 console.log('PASS Installed opens Hardware fit on the affected stay and side without changing a saved project')

 const wrapDialog=page.getByRole('dialog',{name:'Print & export'})
 for(const [bike,id] of [[legacy.doc,'cs'],[narrow,'csL']]){
   memory.launch={doc:bike,path:''}
   await page.goto('about:blank')
   await ui.load()
   await rail('Notching')
   await page.getByLabel('Notch tube',{exact:true}).selectOption(id)
   await tap('Paper wrap')
   if(id==='csL')await page.getByText('Hold this cut',{exact:true}).waitFor()
   else await page.locator('.flatwrap').waitFor()
   await tap('Wrap PDF')
   await wrapDialog.waitFor()
   if(id==='cs')await tap('A only',wrapDialog)
   await wrapDialog.locator('.guideError').waitFor({timeout:5000})
   assert.ok(await button('Save PDF',wrapDialog).isDisabled())
   assert.ok(await button('Open to print',wrapDialog).isDisabled())
   const scope=wrapDialog.getByLabel('Tubes to print',{exact:true})
   await scope.selectOption('all')
   await wrapDialog.getByText(/Excluded from wraps/).first().waitFor()
   await scope.selectOption(id)
   await wrapDialog.locator('.guideError').waitFor({timeout:5000})
   await tap('B only',wrapDialog)
   await wrapDialog.getByText('This sheet shows end B only.').waitFor()
   assert.ok(await button('Save PDF',wrapDialog).isEnabled())
 }
 assert.deepEqual(ui.errors,[])
 console.log('PASS Wrap PDF keeps an unavailable end selected through group changes, with print and save blocked')

 memory.launch={doc:measured,path:''}
 await page.goto('about:blank')
 await ui.load()
 await rail('Notching')
 await page.getByLabel('Notch tube',{exact:true}).selectOption('cs')
 await tap('Paper wrap')
 const ends=page.getByRole('group',{name:'Choose tube end'})
 const paired=page.getByRole('dialog',{name:'Cobra Stay Slayer'})
 for(const [index,saw] of ['34.925 mm · 1 3/8″','40 mm'].entries()){
   await ends.getByRole('button').nth(index).click()
   await tap('Cobra Stay Slayer')
   await paired.locator('.slSchematic').waitFor()
   assert.ok((await paired.locator('.slSummary').innerText()).includes(saw))
   await tap('Done',paired)
 }
 assert.deepEqual(ui.errors,[])
 console.log('PASS opening Stay Slayer from Notching carries the viewed end and exact saw label')

 // Switch an installed single without resetting its shoulder. A measured
 // cut belongs to that arm and must survive a shell change.
 const singleArm=await apply(base,'yoke','cobra-v9')
 memory.launch={doc:singleArm,path:''}
 await page.goto('about:blank')
 await ui.load()
 await rail('Frame')
 await tap('Yokes')
 await page.getByRole('switch',{name:'Use two yokes'}).click()
 await page.locator('.brDiagram [data-yoke-arm="csL"]').waitFor()
 await tap('Apply layout')
 await tap('Fit yoke to stays')
 const joint=page.getByRole('dialog',{name:'Hardware fit'})
 await joint.getByText('Plug axis',{exact:true}).waitFor()
 await joint.getByRole('switch',{name:'Measured BB miter'}).click()
 await tap('Position',joint)
 await joint.locator('[data-yoke-projection="side"]').waitFor()
 assert.equal(await joint.locator('[data-yoke-projection="top"]').count(),2)
 assert.equal(await joint.locator('[data-plug-axis]').count(),3)
 for(const path of (await joint.locator('[data-plug-axis]').all()).slice(0,2)){
   const xy=(await path.getAttribute('d')).match(/-?\d+(?:\.\d+)?/g).map(Number)
   assert.equal(xy.length,4)
   near(xy[1],xy[3],'plug line in plan')
 }
 assert.equal(await joint.getByLabel('Hardware starting point').count(),0,'cannot replace stock with an unrelated template')
 await tap('Apply layout',joint)
 await joint.waitFor({state:'detached'})
 const installed=await save()
 assert.equal(installed.design.yokeModel,'cobra-v9')
 assert.equal(installed.design.g.yokeDs,false)
 const bb=installed.design.tubes.bb.h
 assert.equal(installed.design.stayJoints.find(j=>j.id==='cs'&&j.end==='B').bbMiterOd,bb)
 const newShell=await scene(await call('update',{doc:installed,patch:{tubes:{bb:{h:44,h2:44,w:44,w2:44}}}}))
 near(f.yokeArm(newShell,false).r,bb/2,'no silent re-miter')
 assert.ok(f.yokeCuts(newShell.doc,f.installedPart(newShell.doc,'yoke'))[0].mismatch)
 assert.deepEqual(ui.errors,[])
 console.log('PASS measured shell cut, hardware fit projections and independent paired-arm layout')
}finally{await ui.close()}
