// Synthetic projects only. Exercise the real project reader, update/solve
// transactions and client-side family generation without a desktop session.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {build} from 'esbuild'

const engine=resolve(process.env.VELODRAFT_TEST_ENGINE||'target/debug/engine.exe')
const dir=resolve('.test-output/project-compat')
mkdirSync(dir,{recursive:true})
function call(cmd,args={}){
 const row=JSON.parse(execFileSync(engine,[],{
   input:JSON.stringify({cmd,args})+'\n',encoding:'utf8',windowsHide:true,maxBuffer:64*1024*1024,
   env:{...process.env,VELODRAFT_DATA_DIR:dir}
 }))
 if(row.error)throw Error(row.error)
 return row.value
}
globalThis.window={testBridge:call}
const {outputFiles:[{contents}]}=await build({stdin:{
 contents:"export {defaultFamily,familyFrom,solveSize} from './ui/sizeFamily';export {settings,tandem} from './ui/tandem/geometry'",
 resolveDir:process.cwd()},bundle:true,format:'esm',write:false,platform:'node'})
const {defaultFamily,familyFrom,solveSize,settings,tandem}=await import('data:text/javascript;base64,'+Buffer.from(contents).toString('base64'))

const fresh=(patch={},layout)=>call('new',{bike:'trail',layout,patch})
const update=(doc,patch)=>call('update',{doc,patch})
const solve=doc=>call('solve',{design:doc.design,choices:doc.hardware.choices})
function reopen(doc,name='Synthetic.velo'){
 const filename=join(dir,name)
 writeFileSync(filename,'\ufeff'+JSON.stringify(doc),'utf8')
 return call('read',{name,text:readFileSync(filename,'utf8')})
}
const plates=plates=>fresh({linkage:{hardware:{plates}}},'horst')
const arm={manual:true,pins:[{target:'ABL',at:.7}]}
const mask={tube:'dt',kind:'fade',from:'B',toward:'B',at:32,width:40,color:'#2458aa'}
const fork={manual:true,pins:[{target:'fork',at:.65,z:-72,lower:true}],serviceLoop:35,available:930}
const strap={kind:'wrap',tube:'bar',at:-110,count:2,pitch:220,width:16,offset:9,color:'#314867'}
const elastic={kind:'bar',attachments:[strap]}
const wedge={kind:'handlebar',width:100,points:[{x:-150,y:-100},{x:150,y:-100},{x:150,y:100},{x:-150,y:100}],
 sideProfile:[{level:0,back:0,front:.5},{level:1,back:0,front:1}]}
const legacy=[
 fresh(),fresh({},'horst'),fresh({forkBuild:{}}),plates({}),plates({window:{rim:9.1}}),
 call('new',{...JSON.parse(readFileSync('packaging/hardware-practice.json','utf8')),bike:'trail'}),
 fresh({cables:{brake:arm}},'horst'),
 fresh({linkage:{hardware:{members:{AB:{drive:{spec:'Test Ø19'}}}}}},'horst'),
 fresh({g:{yokeSplit:true}}),fresh({g:{stemReach:100,stemStack:39}}),
 call('ride_setup',{doc:fresh(),action:'duplicate',name:'Training'}),
 fresh({bags:[{kind:'top'}]}),fresh({bags:[elastic]}),fresh({bags:[wedge]})
]
for(const [index,doc] of legacy.entries()){
 const format=index+1
 assert.equal(doc.version,format)
 const old=structuredClone(doc)
 delete old.style.paintMasks
 for(const row of old.setups?.saved||[])for(const k of ['saddleWidth','saddleShape','saddleNose'])delete row.g[k]
 const original=reopen(old,'Before-'+format+'.velo')
 assert.equal(original.version,format)
 assert.deepEqual(original.style.paintMasks,[])
 const next=update(original,{cables:{frontBrake:fork},style:{paintMasks:[mask]}})
 assert.equal(next.version,15)
 const saved=reopen(next,'Upgraded-'+format+'.velo')
 assert.deepEqual(saved,next)
 assert.deepEqual(saved.setups,original.setups)
 assert.deepEqual(saved.style.paintMasks,[mask])
 const reverted=update(saved,{cables:{frontBrake:null}})
 assert.equal(reverted.version,format)
 assert.deepEqual(reverted.design,original.design)
 assert.deepEqual(reopen(reverted),reverted)
}
assert.throws(()=>reopen({...legacy[1],version:7}),/moving arm/)
assert.throws(()=>reopen({...legacy[0],version:17}),/supported/)
console.log('PASS project versions 1–14, v15 promotion, reopening, feature removal and malformed project rejection')

// An explicit zero depth is distinct from automatic placement. Each
// individual 1.4 design field must signal the new reader on its own.
for(const patch of [
 {loadout:'bike'},{loadout:'empty'},{bags:[{kind:'bar',contentsGrams:1}]},
 {mounts:[{tube:'dt',offset:220,contentsGrams:1}]},
 {bags:[{kind:'bar',attachmentGap:1}]},{bags:[{kind:'bar',attachments:[{...strap,mirrored:true}]}]},
 ...[{pins:[{target:'fork',z:0}]},{pins:[{target:'fork',lower:true}]},{serviceLoop:1},{available:1}]
   .map(frontBrake=>({cables:{frontBrake}}))
]){
 const one=update(legacy[0],patch)
 assert.equal(one.version,15,JSON.stringify(patch))
 assert.deepEqual(reopen(one),one)
}
const older=structuredClone(legacy[0])
delete older.design.g.shiftControl
delete older.style.paintMasks
const oldBike=reopen(older)
assert.equal(oldBike.design.g.shiftControl,'unknown')
assert.equal(oldBike.version,1)
assert.equal(solve(oldBike).weights.loadout.mode,'packed')
assert.equal(update(oldBike,{style:{paintMasks:[mask]}}).version,1)
console.log('PASS minimum reader version for each new field and legacy defaults')

// A master with v14 panels, both v15 feature groups, setup metadata
// and two drawing-only studies. Edit one feature at a time after loading.
const packedBag={...wedge,grams:169,contentsGrams:488,attachmentGap:8,
 attachments:[{...strap,mirrored:true}]}
const attachments={bags:[packedBag],mounts:[{tube:'dt',offset:224,base:15,grams:87,contentsGrams:420}]}
const drawing={family:defaultFamily(),tandem:{layout:'lateral',span:748,rise:12,phase:-85,timing:'right',stoker:{femur:412}}}
drawing.family.rows[3].overrides.reach=473
drawing.family.rows[4].enabled=false
drawing.family.step.stack=14
const original=fresh({...attachments,loadout:'empty',cables:{frontBrake:fork},style:{paintMasks:[mask],paintTubes:{tt:'#123456'}}})
Object.assign(original.drawing,drawing)
const master=call('ride_setup',{doc:original,action:'duplicate',name:'Luggage'})
assert.equal(master.version,15)
assert.equal(master.setups.locked,true)
const loaded=reopen(master,'Combined.velo')
assert.deepEqual(loaded,master)
const first=solve(loaded)
const totals=first.weights.loadout
assert.equal(totals.contents,908)
assert.ok(Math.abs(totals.packed-totals.empty-908)<1e-6)
assert.ok(Math.abs(totals.empty-totals.bike-256)<1e-6)
assert.deepEqual(first.bags[0].ties.map(t=>t.station),[-110,110])
assert.equal(first.bags[0].ties[0].at.z,-first.bags[0].ties[1].at.z)
for(const mode of ['bike','packed','empty']){
 const changed=reopen(update(loaded,{loadout:mode,revision:'Test '+mode}))
 const result=solve(changed)
 assert.equal(changed.version,15)
 assert.equal(result.weights.complete,totals[mode])
 assert.deepEqual(result.mounts[0].marks,first.mounts[0].marks)
 assert.deepEqual(result.bags[0].ties,first.bags[0].ties)
 assert.deepEqual(changed.style,loaded.style)
 assert.deepEqual(changed.drawing,loaded.drawing)
 assert.deepEqual(changed.setups,loaded.setups)
 assert.deepEqual(changed.design.cables,loaded.design.cables)
}
const withoutCables=update(loaded,{cables:{frontBrake:null}})
assert.equal(withoutCables.version,15)
assert.deepEqual(withoutCables.design.bags,loaded.design.bags)
const stripped=update(original,{bags:[wedge],mounts:[],loadout:'packed'})
assert.equal(stripped.version,15)
assert.deepEqual(stripped.design.cables,loaded.design.cables)
const down=reopen(update(stripped,{cables:{frontBrake:null}}))
assert.equal(down.version,14)
assert.deepEqual(down.drawing,original.drawing)
assert.deepEqual(down.style,original.style)

const family=familyFrom(loaded)
assert.deepEqual(family,drawing.family)
const options=settings({doc:loaded,s:first})
assert.equal(options.timing,'right')
assert.equal(options.phase,-85)
assert.equal(options.stoker.femur,412)
const projection=tandem({doc:loaded,s:first})
assert.deepEqual(projection.back,{x:-748,y:12,z:0})
for(const [index,expected] of [[family.source,first.m.reach],[3,473]]){
 const size=await solveSize(loaded,first,family,index)
 assert.ok(size.doc,size.holds.join(', '))
 const copy=reopen(size.doc,'Size-'+size.label+'.velo')
 assert.equal(copy.version,15)
 assert.equal(copy.setups,undefined)
 assert.equal(copy.drawing.family,undefined)
 assert.deepEqual(copy.drawing.tandem,drawing.tandem)
 for(const key of ['bags','loadout','mounts','cables'])assert.deepEqual(copy.design[key],loaded.design[key])
 assert.deepEqual(copy.style,loaded.style)
 assert.ok(Math.abs(solve(copy).m.reach-expected)<.005)
}
assert.deepEqual(loaded,master)
console.log('PASS combined v15 save, loadout modes, mirrored straps, depth, finish, riding setups, family and tandem')

// The first reader that knows these shop features must be required even
// if the attachment is inactive or the measured surface is hidden.
const pin={part:'Shell',b:.2,c:.4,face:[0,0,0,0,0,1,0,1,0]}
const dim={id:'v16',label:'Cup',hidden:true,dx:17,dy:-40,a:pin,b:{...pin,c:.3}}
const attached={choice:'installed',layout:'horst',on:'link',pair:'lower',atEnd:false,x:0,y:0,turn:0,source:'Fixture'}
for(const [k,added] of [
 ['surface',{dimensions3d:[dim]}],
 ['link',{suspensionYoke:attached}],
 ...Object.entries({braceFoot:10,lateralHead:35,lateralDrop:90,fabrication:{allowance:6}}).map(([key,n])=>[key,{tandem:{...master.drawing.tandem,[key]:n}}])
]){
 const advanced=reopen({...master,drawing:{...master.drawing,...added}},'Workshop-'+k+'.velo')
 assert.equal(advanced.version,16,k)
 assert.deepEqual(reopen(advanced),advanced)
 const edited=update(advanced,{revision:'Workshop'})
 assert.equal(edited.version,16)
 assert.deepEqual(edited.drawing,advanced.drawing)
 assert.deepEqual(reopen({...advanced,drawing:master.drawing}),master)
}
assert.equal(reopen({...legacy[0],drawing:{...legacy[0].drawing,dimensions3d:[]}}).version,1)
for(const bad of [{braceFoot:-1},{lateralHead:501},{lateralDrop:'10'},{fabrication:{width:0}}]){
 assert.throws(()=>reopen({...master,drawing:{...master.drawing,tandem:bad}}),/tandem/i)
}
console.log('PASS v16 on retained 3D picks, link yokes, tandem landings and stock, v15 restore and invalid landing guards')
