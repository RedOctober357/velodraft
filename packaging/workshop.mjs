// Build the optional workshop exercises with the bundled editor and the
// selected engine. The isolated renderer has no live project or shop data.
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {unzipSync,strFromU8,strToU8,zipSync} from 'fflate'
import {PDFDocument} from 'pdf-lib'
import {renderer} from '../tests/renderer.mjs'

const {version}=JSON.parse(await readFile('package.json','utf8'))
const dir=resolve('.test-output/workshop-exercises')
const dest=resolve(process.argv[2]||join(dir,'Velodraft-workshop-'+version+'.zip'))
const pack={}
const ui=await renderer({width:1550,height:1000,dir})
const {page:p,call,memory}=ui
p.setDefaultTimeout(30000)
const btn=(name,root=p)=>root.getByRole('button',{name,exact:true})
const tap=(name,root=p)=>btn(name,root).click()
const rail=name=>tap(name,p.locator('.rail'))
const field=(label,root=p)=>root.getByLabel(label,{exact:true})
async function enter(label,value,root=p){
 const e=field(label,root)
 await e.fill(String(value));await e.press('Enter')
}
async function output(action){
 const n=memory.exports.length
 await action()
 for(let i=0;i<900&&n===memory.exports.length;i++)await p.waitForTimeout(50)
 assert.equal(memory.exports.length,n+1)
 return readFile(memory.exports[n])
}
async function save(name,path,scope=p){
 const data=await output(()=>tap(name,scope))
 if(path.endsWith('.pdf')){
  const pages=(await PDFDocument.load(data)).getPageCount()
  assert.ok(pages>=1)
  console.log(path,pages,'pages')
 }
 pack[path]=data
 return data
}
async function open(doc){
 memory.launch={doc,path:''}
 memory.prefs={compactRail:false,unit:'mm',digits:2}
 memory.saved=null
 await p.goto('about:blank')
 await ui.load()
}
async function drawing(doc,path){
 const normalized=await call('read',{text:JSON.stringify(doc),name:'Exercise.velo'})
 const data=JSON.stringify(normalized,null,2)
 assert.deepEqual(await call('read',{text:data,name:path}),normalized)
 await call('solve',{design:normalized.design,choices:normalized.hardware.choices})
 pack[path]=strToU8(data)
 return normalized
}
const sketch=(name,notes,layout)=>call('new',{bike:'trail',name,layout}).then(doc=>({...doc,notes:'Practice only. '+notes}))
const note=(file,text)=>{pack[file]=strToU8(text.trim().replaceAll('\n','\r\n')+'\r\n')}
const rear=() => p.locator('.tf-work[aria-busy=false]').waitFor()
try{
 const base=await sketch('Ash','Use As built for table readings and Stays for bend recovery. The separate exercises supply the measurements.')
 await drawing(base,'1 - Alignment and bends/Ash.velo')
 await open(base)
 await rail('As built');await tap('Alignment table')
 const measured={'Lower head center':-.25,'Upper head center':.5,'Head gauge span':150,'Lower seat center':0,'Upper seat center':-1,'Seat gauge span':400,'Non-drive hub face':-73,'Drive hub face':75,'Caliper spacing':148,'Drive end forward':1.2,'Drive end higher':-.6}
 for(const [label,value] of Object.entries(measured))await enter(label,value)
 await ui.shot('alignment')
 await save('Report PDF','1 - Alignment and bends/Alignment.pdf')
 const csv=await save('CSV','1 - Alignment and bends/Alignment.csv')
 assert.match(csv.toString(),/"Rear center offset","mm",1,0,1,0.25,"Review"/)
 await open(base);await rail('Stays');await tap('Bender')
 await btn('Recover bends').first().click()
 const recover=p.getByRole('dialog',{name:'Bend recovery'})
 await field('Finished miter',recover).selectOption('B')
 await recover.getByText(/Enter the straight length/).waitFor()
 const plan=(await call('schedules',{design:base.design,options:{reverse:true,fromTips:true,lead:0,extra:30}})).cs
 const start=+(plan.rows[0].mark+.7).toFixed(6)
 await enter('Required grip',10,recover)
 await enter('Blank length',plan.cutLength,recover)
 await enter('Start 1',start,recover)
 await recover.getByText('Original contour matches',{exact:false}).waitFor()
 await recover.getByRole('switch',{name:/End B and stripe match/}).click()
 await ui.shot('recovery')
 await save('PDF','1 - Alignment and bends/Protected end B.pdf',recover)
 const trial=await save('Trial CSV','1 - Alignment and bends/Protected end B.csv',recover)
 assert.match(trial.toString(),/"B","Longest miter tip",10/)
 note('1 - Alignment and bends/Readings.txt',[
  'Open Ash.velo. Work in millimeters. These two examples are independent.',
  '', '1. As built > Alignment table. Use signed center readings.',
  ...Object.entries(measured).map(([label,n])=>label+'   '+n+' mm'),
  'Look for +1 mm rear offset and 0.43 degrees of relative twist.',
  'The alignment report is separate from the bike and does not change its geometry.',
  '', '2. Reopen Ash.velo. Open Stays > Bender > Recover bends on the drive chainstay.',
  'End B is already cut to the drawing. Assume the stripe is correct in this exercise.',
  'Use end B, the longest tip as zero, one completed bend and 10 mm of grip.',
  'Enter blank length '+plan.cutLength+' mm. Change Start 1 to '+start+' mm (0.70 mm late).',
  'Leave the angle and radius unchanged. Inspect the contour, then confirm the match.',
  'Compare bend 2 with the enclosed trial. The other end is still a joint datum.',
  'A real trial requires checking the die, grip, stripe, actual cut and receiver.'
 ].join('\n'))
 const two=await sketch('Two Pines','Two BB stations. Open Geometry > Tandem layout > Fabrication. Square references at the dropouts are deliberate. Check actual receivers on a real bike.')
 two.drawing.tandem={span:720,rise:24,brace:true,braceFoot:120,fabrication:{squareDrops:true,splitBrace:true,width:83,stock:{SB:{od:50.8}}}}
 const master=await drawing(two,'2 - Tandem/Two Pines.velo')
 assert.equal(master.version,16)
 await open(master)
 await tap('Tandem layout');await tap('Fabrication');await rear()
 await tap('Stoker BB');await rear()
 await p.getByLabel('Selected member').selectOption('RD')
 await tap('3D',p.locator('.tf-top'))
 await p.getByLabel('Tandem tubing in 3D').waitFor()
 await p.waitForTimeout(450);await ui.shot('tandem')
 await tap('Side',p.locator('.tf-top'));await tap('Shop files')
 await save('Save PDF','2 - Tandem/Shop packet.pdf')
 const manifest=await save('Cut list CSV','2 - Tandem/Stock and stations.csv')
 assert.match(manifest.toString(),/"Station","CB","Captain BB","","",720,-24/)
 assert.doesNotMatch(manifest.toString(),/"Hold",/)
 for(const mode of ['Level','Jig']){
  const file=await save(mode+' DXF','2 - Tandem/'+mode+' stations.dxf')
  assert.match(file.toString(),/Stoker BB origin/)
 }
 const alder=await sketch('Alder','Intentional overlap. Use Yoke clearance and set the link view. Inspect the tire at top-out and sag. This study deliberately shows a clash. Do not build it.','horst')
 alder.drawing.suspensionYoke={choice:'strato-mtb-bsa',layout:'horst',on:'link',pair:'lower',atEnd:false,x:-14.3,y:6.7,turn:8}
 const yoke=await drawing(alder,'3 - Moving yoke/Alder.velo')
 assert.equal(yoke.version,16)
 await open(yoke)
 await p.keyboard.press('Control+k')
 const search=field('Search tools and instructions')
 await search.fill('Yoke clearance');await search.press('Enter')
 const modal=p.locator('.yokeReview')
 await btn('Attached to bike',modal).waitFor()
 await modal.locator('.ycRows').waitFor()
 await tap('Link',modal);await tap('3D',modal)
 await modal.locator('[data-yoke-anchor="A"]').waitFor()
 await modal.locator('.ycStamps button').filter({hasText:'Sag'}).click()
 await p.waitForTimeout(500);await ui.shot('yoke')
 const gaps=await save('All positions CSV','3 - Moving yoke/Gap sweep.csv',modal)
 assert.match(gaps.toString(),/"Overlap"/)
 assert.match(gaps.toString(),/On bike · Lower link A–B at A/)
 const birch=await sketch('White Birch','In 3D inspection open Saved. The two shell faces are 73 mm apart. Change BB width in a copy to see the review flag.','horst')
 await open(birch)
 await p.getByTitle('Inspect frame in 3D').click();await tap('Inspect')
 const area=p.getByRole('region',{name:'Model inspection'})
 await area.getByLabel('Selected part').selectOption('Frame / BB shell')
 await tap('Isolate',area);await tap('Measure',area)
 for(const side of ['Drive','Non-drive']){
  await tap(side,p.getByRole('group',{name:'Frame view'}))
  await p.waitForTimeout(380)
  const b=await field('Frame inspection').boundingBox()
  await p.mouse.click(b.x+b.width/2,b.y+b.height/2-Math.min(b.width-100,b.height-85)/2.12*.962)
 }
 await area.locator('.probe-delta').waitFor()
 assert.equal(await area.locator('strong').innerText(),'73 mm')
 await field('Dimension label',area).fill('Shell width');await tap('Save dimension')
 await p.locator('[data-dimension]').waitFor()
 await tap('Orbit',p.getByRole('group',{name:'Frame view'}))
 await p.waitForTimeout(480)
 await ui.shot('dimension')
 await save('Export dimensions CSV','4 - Inspection/Shell width.csv')
 await p.keyboard.press('Control+s')
 for(let i=0;i<300&&!memory.saved;i++)await p.waitForTimeout(50)
 assert.ok(memory.saved)
 const inspected=await drawing(memory.saved,'4 - Inspection/White Birch.velo')
 assert.equal(inspected.version,16)
 assert.equal(inspected.drawing.dimensions3d[0].label,'Shell width')
 const practice=await sketch('Horst practice','Compare exactly matching layouts. Use the X3 worksheet for an independent check. No external readings are supplied.','horst')
 await drawing(practice,'5 - X3 worksheet/Horst practice.velo')
 await open(practice);await rail('Suspension');await tap('Check data');await tap('X3 worksheet')
 await p.getByTestId('x3-sheet').waitFor()
 await ui.shot('worksheet')
 const kit=unzipSync(await output(()=>tap('Save check kit')))
 assert.deepEqual(Object.keys(kit).sort(),['Read me.txt','blank.csv','pins.jpg','top-out.csv'])
 for(const [path,data] of Object.entries(kit))pack['5 - X3 worksheet/'+path]=data
 assert.ok(strFromU8(kit['Read me.txt']).includes('Axle carrier  B C R'))
 note('Start here.txt',[
  'Velodraft '+version+'    /    Six workshop exercises',
  '',
  'Extract this folder before opening a .velo file. Work on a copy.',
  'All examples are synthetic. The parts, settings and dimensions are for training only.',
  '',
  '1. Open Ash and follow Readings.txt for two separate exercises. Check a welded frame,',
  '   then recover a blank with one finished miter. The readings live outside the project.',
  '2. Open Two Pines > Geometry > Tandem layout > Fabrication. Select Stoker BB.',
  '   Compare the level and jig DXFs at the same origin. Square dropout ends are assumed.',
  '   Check the actual receivers before cutting. Print wraps at actual size.',
  '3. Open Alder. Search Yoke clearance. The starting position overlaps the tire on purpose.',
  '   Use Link and 3D to follow the problem at top-out and sag. Never build this example.',
  '4. Open White Birch. In the 3D view choose Inspect > Saved for a shell measurement.',
  '   Change the BB width in a copy. The old surface needs a new pick.',
  '5. Open Horst practice > Suspension > Check data > X3 worksheet.',
  '   The picture and blank observation sheet are included. Follow Read me.txt.',
  '',
  'Guide    https://github.com/RedOctober357/velodraft/blob/v'+version+'/docs/workshop-practice.md'
 ].join('\n'))
 assert.deepEqual(ui.errors,[])
 const bytes=zipSync(pack,{level:7})
 const check=unzipSync(bytes)
 for(const [name,data] of Object.entries(pack)){
  assert.ok(Buffer.from(check[name]).equals(data),name)
  assert.doesNotMatch(Buffer.from(data).toString('latin1'),/users[\\/]|file:\/\/|my drive|private test/i)
 }
 await writeFile(dest,bytes,{flag:'wx'})
 console.log(Object.keys(pack).length,'practice files verified.',dest)
}catch(e){await ui.shot('workshop-error');throw e}
finally{await ui.close()}
