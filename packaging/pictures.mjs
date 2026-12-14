// Capture the manual from the compiled UI, using the packaged practice bikes only.
import {renderer} from '../tests/renderer.mjs'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
const dir='.test-output/manual'
const root=process.argv[2]||'dist/Example designs'
const r=await renderer({dir,width:1440,height:920,engine:'target/release/engine.exe'})
const {page:p,call,memory}=r
const wait=(n=240)=>p.waitForTimeout(n),btn=(name,where=p)=>where.getByRole('button',{name,exact:true}),click=(name,where)=>btn(name,where).click()
const choose=(name,value,where=p)=>where.getByLabel(name,{exact:true}).selectOption(value)
const dialog=p.getByRole('dialog')
const field=async(name,value,where=p)=>{
 const f=where.getByLabel(name,{exact:true})
 await f.fill(String(value));await f.press('Enter');await wait(140)
}
const shot=async name=>{
 await p.mouse.move(1,1)
 await wait(240)
 await p.locator('.toast').first().waitFor({state:'detached'})
 await r.shot(name)
}
const esc=async()=>{await p.keyboard.press('Escape');await wait(200)}
const files=['Pine Ridge 29','Switchback MX','Cedar XC','Ridgeline 32','Overlook 160','All-road 700','Atlas expedition','Crest 120','Cross-country 32','Granite','Shop run','Track','Slider practice','Cable practice','Full wrap practice','Relief practice','Tracing practice','Stock practice','Joint practice','Horst practice','Horst reference','Section practice','Unicrown practice']
const key=name=>'Example designs/'+name+'.velo'
async function open(name){
 await r.load()
 memory.open={doc:memory.projects[key(name)],source:key(name),path:key(name)}
 await p.getByTitle('Open design (Ctrl+O)').click()
 await wait(520)
}
try{
 memory.cards=[];memory.projects={}
 for(const name of files){
  const file=await call('read',{name:name+'.velo',text:await readFile(path.join(root,name+'.velo'),'utf8')})
  memory.projects[key(name)]=file
  const q=await call('project_card',{doc:file})
  memory.cards.push({...q,path:key(name),relative:name+'.velo',modified:1796974800000-memory.cards.length*86400000})
 }
 const run=async(label,f)=>{
  if(process.argv[3]&&!process.argv.slice(3).includes(label))return
  console.log('Preparing',label)
  await open(files[0]);await f()
 }
 await run('intro',async()=>{
  await shot('home')
  await p.getByTitle('Browse design folder (Ctrl+B)').click()
  await dialog.locator('.folderTile').first().waitFor();await click('Select Switchback MX')
  await shot('library');await esc()
  await click('New');await click('Geometry',dialog);await choose('Front geometry','front',dialog)
  await shot('new')
 })
 await run('overview',async()=>{
  await p.getByTitle('Open project overview').click();await shot('overview')
 })
 await run('weights',async()=>{
  await p.getByTitle('Open project overview').click()
  await click('View breakdown')
  await dialog.locator('[data-weight-key="tube.tt"]').waitFor()
  await shot('weights')
 })
 await run('forks',async()=>{
  await click('Parts');await choose('Component group','Fork')
  await click('Compare suspension forks');await click('FOX',dialog);await click('FOX 36 · MY26–27',dialog)
  await choose('Wheel, travel and offset','fox36-29-160-44',dialog);await click('Orange',dialog);await wait(330);await shot('forks')
 })
 await run('drive',async()=>{
  await click('Parts');await choose('Component group','Drivetrain')
  await click('Compare drivetrains');await dialog.getByTitle('XX AXS T-Type · 10–52',{exact:true}).click()
  await click('Try XX T-Type 8-bolt',dialog);await wait(300);await click('44T',dialog);await wait(280)
  await click('Side by side',dialog);await click('Cassette',dialog);await shot('drivePicker');await esc()
  await choose('crank','transmission');await wait(320)
  await click('Arm shape & boots');await click('Left arm',dialog);await wait(230);await shot('arms')
 })
 await run('rows',async()=>{
  await click('Parts');await choose('Component group','Cargo');await click('Add a bottle boss row')
  await wait();await choose('Fitting tube','ss',dialog);await wait()
  await field('Along tube',85,dialog);await field('Clockwise',68,dialog);await field('Per side',3,dialog)
  await dialog.getByRole('switch',{name:'Both stays'}).click();await wait(350);await shot('rows')
 })
 await run('design',async()=>{
  await click('Tubes');await shot('tubes')
  await click('Geometry');await p.getByTitle('Inspect frame in 3D').click()
  await p.locator('.objectView canvas').waitFor();await wait(600);await shot('three')
 })
 await run('parts',async()=>{
  await click('Parts')
  await click('Compare bars & cuts');await choose('Handlebar','v2-800-50',dialog);await field('Cut width',760,dialog)
  await shot('bars');await esc()
  await p.getByLabel('Component group').selectOption('Seatpost')
  await field('Clamp to stop',304);await field('Routing space',15);await field('Finished bore',31.6);await field('Frame minimum',120)
  await click('Compare OneUp V3 sizes');await shot('post');await esc()
  await p.getByLabel('Component group').selectOption('Fork');await click('Compare travel positions')
  await dialog.getByLabel('Try a different fork').selectOption('lyrik150')
  await click('Bottom out');await shot('sag');await esc()
  await click('Clearance');await p.locator('.gapCard').waitFor();await shot('gap')
 })
 await run('routes',async()=>{
  await open('Cable practice');await click('Parts');await choose('Component group','Cable guides')
  await click('Edit cable layout');await dialog.locator('.fittingMenu>button').nth(4).click();await shot('routes')
 })
 await run('stays',async()=>{
  await click('Stays');await p.locator('.bendtable').waitFor();await shot('cs')
  await click('Seatstays');await shot('ss')
  await click('Installed');await click('Tread');await shot('installed')
 })
 await run('dies',async()=>{
  await click('Stays');await click('Manage dies');await click('Add from Cobra')
  await dialog.locator('.groovePick button').nth(3).click();await dialog.locator('.groovePick button').nth(4).click()
  await shot('dies');await click('Add selected (2)');await click('Test bends');await click('Two bends')
  await field('Scale 1',12);await field('Released 1',10);await field('Scale 2',23);await field('Released 2',20)
  await p.getByText('Include a pointer check',{exact:true}).click()
  await field('Pointer setting',100);await field('Actual bend start',103);await shot('test')
 })
 await run('bend',async()=>{
  await click('Stays');await p.locator('.bendtable').waitFor();await click('Bend 2')
  await click('Rehearse bends');await p.locator('.stockDial').waitFor();await wait(500);await shot('bend')
  await click('From B',dialog);await click('Along feed',dialog);await wait(500);await shot('feed')
 })
 await run('relief',async()=>{
  await open('Relief practice');await click('Stays');await click('Stay reliefs')
  await dialog.locator('.fittingMenu>button').nth(1).click();await shot('relief')
 })
 await run('stay_pdf',async()=>{
  await click('Stays');await click('Stay PDF');await p.locator('.bookleaf').waitFor()
  await click('Next sheet');await shot('stay-pdf')
 })
 await run('slayer',async()=>{
  await click('Stays');await click('Joints');await click('Cobra Stay Slayer')
  await dialog.locator('.slSchematic').waitFor()
  await click('Seatstays',dialog);await shot('slayer')
 })
 await run('saws',async()=>{
  await click('Notching');await choose('Notch tube','tt');await p.locator('.filePlot').waitFor()
  await shot('saws')
 })
 await run('mill',async()=>{
  await click('Notching');await click('Check orientation');await p.locator('.objectView canvas').waitFor()
  await click('Off square');await wait(500);await shot('mill-a')
  await click('Turn to B');await wait(480);await shot('mill-b')
  await click('Into end');await choose('Notch tube','dt');await wait(440)
  if(await btn('Turn to A').count())await click('Turn to A')
  await p.getByRole('group',{name:'Inspect cutter pass'}).getByRole('button').last().click()
  await click('Into end');await wait(480);await shot('clock')
 })
 await run('passes',async()=>{
  await click('Notching');await choose('Notch tube','dt');await click('Pass order')
  await click('Next pass',dialog);await click('Next pass',dialog)
  for(const mark of ['B','Single stripe at 6','Double stripe at 3','Down'])await click(mark,dialog)
  await dialog.getByText('Both marks are upside down').waitFor()
  await shot('passes')
 })
 await run('wrap',async()=>{
  await open('Full wrap practice');await click('Notching');await choose('Notch tube','dt');await click('Paper wrap')
  await p.getByRole('switch',{name:'Full-length wrap'}).click()
  await p.getByRole('button',{name:'Show mark F1'}).waitFor()
  await wait(300);await shot('wrap')
 })
 await run('mounts',async()=>{
  await click('Parts');await p.getByLabel('Component group').selectOption('Cargo')
  await click('Place bosses');await wait(350)
  await field('Boss count',3);await click('Add row');await wait(350);await click('Bottle')
  await field('Bottom to boss',15);await wait(400);await click('Placement')
  await field('First center',120);await wait(350);await click('Focus row')
  await shot('mounts')
 })
 await run('guide',async()=>{
  await click('Notching');await choose('Notch tube','dt');await wait(340);await click('3D guide')
  await click('Split pair');await p.locator('canvas').first().waitFor();await wait(500);await shot('guide')
 })
 await run('kit',async()=>{
   await open('Tracing practice')
   await click('Notching');await choose('Notch tube','ss')
   await click('3D guide');await click('Sleeve');await p.getByTitle('Read raised ID').click()
   await p.getByText('Flat back on the left · SSR A').waitFor()
   await shot('raised')
   await click('Guide kit')
   await dialog.getByText(/2 guides · 2 STLs/).first().waitFor()
   await shot('kit')
 })
 await run('allowance',async()=>{
   await click('Export')
   await choose('Drawing type','Cut')
   await dialog.locator('.bookleaf').first().waitFor()
   await wait(450);await shot('blank')
 })
 await run('jig',async()=>{
  await click('Fixture');await shot('jig')
  await click('My fixtures');await shot('profiles')
 })
 await run('slider',async()=>{
  await open('Slider practice');await click('Stays');await click('Joints')
  await click('Sliding dropouts');await field('Trial position',12);await wait(320);await shot('slider');await esc()
  await click('Seatstays');await click('Dropout flange');await wait(250);await shot('flange')
 })
 await run('save',async()=>{
  await click('Settings');await click('Shop backups');await shot('backup');await esc()
  await click('Share with Codex');await dialog.getByRole('switch',{name:/Share this design/}).click()
  await shot('codex')
 })
 await run('report',async()=>{
  await click('Export');await p.locator('.bookleaf').waitFor()
  await p.getByLabel('Drawing type').selectOption('Pack')
  await choose('Packet preset','setup')
  await shot('packet')
  await choose('Packet preset','stay')
  await click('Open bench checklist');await shot('checklist')
 })
 await run('changes',async()=>{
  await click('Print packet');await choose('Packet preset','stay')
  await click('Save PDF')
  await p.locator('.toast').first().waitFor()
  await click('Feed & datum')
  await click('From B',dialog);await field('Lead allowance',15,dialog);await field('Tail allowance',25,dialog)
  await click('Reprint changes');await dialog.locator('.paperStats').waitFor()
  await shot('changes')
 })
 await run('revisions',async()=>{
   await click('Compare');await click('Capture current');await click('Done')
   await field('Center to center',425)
   await click('Compare');await click('Set current to B')
   await dialog.locator('.compareTurn').waitFor()
   await choose('Workshop area','Miters');await choose('Filter by tube','tt')
   const card=await dialog.locator('.compareTurn').textContent()
   if(!card.includes('88.03°')||!card.includes('88.17°')||!card.includes('FREE END UP')||!card.includes('FREE END DOWN'))throw Error('Check the top tube exercise.')
   await shot('revisions')
   await click('Sheets',dialog)
   await dialog.locator('.revisionSheetCount').waitFor()
   await shot('sheetEstimate')
 })
 await run('joints',async()=>{
   await open('Joint practice')
   await click('Stays');await click('Joints')
   await click('Compare stay options')
   await dialog.locator('.jointOption.selected').filter({hasText:'5.02 mm'}).waitFor()
   await shot('joints')
   await click('Cancel',dialog)
   await click('Notching')
   await choose('Notch tube','cs')
   await p.locator('.heldEnd').waitFor()
   await shot('heldRim')
   await p.keyboard.press('Control+,')
   await click('What’s new')
   await shot('versions')
   await click('Done',dialog)
 })
 await run('rack',async()=>{
   memory.prefs=undefined
   await open('Stock practice')
   await p.keyboard.press('Control+k')
   await dialog.locator('input').first().fill('Stock planner');await wait()
   await p.keyboard.press('Enter')
   await click('Review Top tube',dialog)
   await field('Minimum butt',10,dialog)
   await click('Balance butts',dialog)
   await dialog.locator('.rackZero').filter({hasText:'46.35'}).waitFor()
   await click('Review Chainstay · Drive',dialog)
   await click('Add to rack')
   await dialog.getByLabel('Lot name').fill('Practice 4130')
   await field('Raw length',2000,dialog);await field('Total unusable',5,dialog)
   await click('Save lot')
   await field('Saw kerf',2.1,dialog);await click('Blanks')
   await click('Review Top tube',dialog)
   await p.mouse.move(300,550)
   await shot('rack')
   await click('Bar layout',dialog)
   await dialog.getByText('239.16 mm remnant',{exact:true}).waitFor()
   await shot('barCuts')
 })
 await run('printers',async()=>{
   await click('Print packet');await choose('Packet preset','stay');await wait(430)
   await click('Printer profiles',dialog)
   await dialog.getByLabel('Profile name').fill('Bench laser')
   await dialog.getByLabel('Print notes').fill('Actual size · lower tray')
   await click('Portrait',dialog)
   await dialog.getByLabel('Measured width').fill('100');await dialog.getByLabel('Measured height').fill('100')
   await click('Landscape',dialog)
   await dialog.getByLabel('Measured width').fill('99.4');await dialog.getByLabel('Measured height').fill('100.15')
   await dialog.getByText('3 mm short',{exact:true}).waitFor()
   await dialog.getByText('Scale check',{exact:true}).first().click()
   await shot('printers')
 })
 await run('bench',async()=>{
  await open('Joint practice')
  await click('Stays');await click('Joints');await click('Review pair')
  await dialog.locator('.pairInspect svg').first().waitFor()
  await shot('pairs')
  await open(files[0])
  await click('Build tools')
  await field('Pointer mark',101,dialog);await field('Measured lead',100,dialog)
  for(const [a,b,check] of [[3.2,2,false],[5.4,4,false],[4.3,3,true]]){
   if(check)await click('Fresh check',dialog)
   await field('Loaded angle',a,dialog);await field('Released angle',b,dialog);await field('Released CLR',115,dialog)
   await click('Record offcut',dialog);await wait()
  }
  await shot('offcuts')
  await click('Scale log',dialog)
  for(const n of [2100,2170]){await field('Scale reading',n,dialog);await click('Record weight',dialog);await wait()}
  await shot('scaleLog')
  await click('Compare builds',dialog)
  for(const [label,id] of [['Fork','lyrik150'],['Rear wheel','mx25'],['Seatpost','v3-31.6-150'],['Cranks','xxwide']]){
   await choose(label,id,dialog);await dialog.locator('[data-build-status]').waitFor()
  }
  await shot('assemblies')
  await click('Estimate',dialog)
  await field('Hourly rate',100,dialog);await click('Fill missing labor rates',dialog)
  await field('Design & setup quantity',8,dialog)
  await click('Include unpriced at zero',dialog)
  await dialog.getByRole('button',{name:/Confirm zero for/}).click()
  await click('Review quote',dialog)
  for(const [label,s] of [['Shop name','Ridge Frame Works'],['Public description','Trail frame'],['Prepared for','Sample customer']]){
    const control=dialog.getByLabel(label,{exact:true});await control.fill(s);await control.blur()
  }
  await shot('costs')
  await click('Fabrication',dialog)
  const jobs=dialog.locator('.fabrication')
  await field('Job number','PINE-01',jobs)
  await choose('Physical part','dt',jobs)
  await click('B first',jobs)
  await click('Start job',jobs)
  await jobs.locator('[data-op="dt.B"]').click()
  await shot('traveler')
 })
 await run('suspension',async()=>{
  const studio=p.getByTestId('suspension')
  const study=async name=>{
    await open(name)
    await click('Suspension')
    await studio.locator('.motionPointTable').waitFor()
  }
  await study('Horst practice')
  await shot('linkage')
  await click('Curves',studio)
  await click('Sag',studio);await shot('response')
  await click('Clearances',studio);await click('3D',studio);await wait(1300);await shot('movingGaps')
  await click('Hardware',studio);await shot('shockKit')
  await click('Targets',studio);await field('Steps per side',1,studio);await click('Find candidates',studio)
  await studio.getByTestId('trial').waitFor()
  await shot('tuning')
  await study('Horst reference')
  await click('Check data',studio)
  await choose('Growth channel','center',studio)
  await studio.getByLabel('Reference readings').fill(await readFile('research/horst/reference/motion.csv','utf8'))
  await click('Compare readings',studio)
  await studio.getByTestId('deltas').waitFor()
  if(!/201 rows · 1608 readings · 0 to review/.test(await studio.innerText()))throw Error('Horst practice comparison failed')
  await shot('checkData')
 })
 await run('fork',async()=>{
   await open('Unicrown practice')
   await click('Fork builder')
   const fork=p.getByTestId('fork-builder')
   await fork.waitFor()
   await shot('forkBuild')
   await click('Jig',fork);await click('Crown',fork)
   await shot('forkJig')
   await click('Marks',fork);await click('Stock',fork)
   await shot('forkMarks')
   await click('Cut & bend',fork)
   await shot('forkBends')
   await click('Miters',fork.locator('.fbToolbar'))
   await p.locator('.forkRefs').waitFor()
   await shot('forkMill')
 })
 await run('rc13',async()=>{
   await click('Parts');await choose('Component group','Cockpit')
   const fold=btn('Handlebar')
   if(await fold.getAttribute('aria-expanded')==='true')await fold.click()
   const constraint=btn('Front constraint')
   if(await constraint.getAttribute('aria-expanded')==='false')await constraint.click()
   await p.getByLabel('Cockpit constraint').waitFor()
   await shot('frontFit')
   await open('Cable practice');await click('Cable routing')
   await p.locator('[data-service="brake"]').click()
   await p.locator('[data-stop="1"]').click()
   await shot('routeSketch')
   await open('Section practice')
   await click('Tubes');await choose('Tube to edit','cs')
   await click('Tube lengths')
   await dialog.locator('[data-length="cs"]').click()
   await shot('tubeTable');await esc()
   await click('Edit 6 sections')
   await dialog.getByText('Square · 1').waitFor()
   await wait(360);await shot('tubeSections')
   await open('Pine Ridge 29');await click('Fixture');await choose('Fixture system','anvil')
   await p.getByText('Keep the fixture axes level').waitFor()
   await shot('levelXY')
   await click('Notching');await choose('Notch tube','tt')
   await p.locator('.operatorMarks').first().waitFor();await shot('operator')
   await open('Pine Ridge 29')
   await click('Share with Codex');await dialog.getByRole('switch',{name:/Share this design/}).click()
   await click('Done');await wait(550)
   const examples=JSON.parse(await readFile('docs/mcp-examples.json','utf8'))
   const part=examples.preview_custom_component
   const {values,...meta}=part
   const component={...meta,category:'Headset',checks:[],omitted:['lowerStack'],patch:{g:{...values,headset:meta.name}}}
   const offer=async extra=>{
     memory.proposal={doc:memory.shared,id:'practice'+Object.keys(extra)[0],window:'test',token:'demo',note:'Review dimensions',...extra}
     await click('Review proposed changes')
     await btn('Save to library').waitFor()
     await wait(440)
     if(await btn('Save to library').isDisabled())throw Error('Review preview failed')
   }
   await offer({component});await shot('partReview');await click('Dismiss proposal');await wait()
   const {name,basis,page,notes,from,source,stock,partNumber,wall,material,sections}=examples.preview_tube_profile
   const cs={sectionRef:{name,basis,page,notes,from,source,edited:false},spec:partNumber,stock,material,loss:0,crop:0,
     customDensity:0,rawButts:true,wall,wa:wall,wb:wall,la:0,lb:0,ta:0,tb:0,taperStart:0,taper:0,
     sections:sections.reverse().map(q=>({...q,at:stock-q.at}))}
   await offer({tubeProfile:{group:'tube',tube:'cs',patch:{tubes:{cs}}}});await shot('tubeReview')
 })
 if(r.errors.length)throw Error(r.errors.join('\n'))
}finally{await r.close()}
