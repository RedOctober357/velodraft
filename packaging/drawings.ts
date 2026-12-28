// Use the same PDF, DXF and mesh routines as the editor.
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
import {pdfFile} from '../ui/print/pdf'
import {motionSheets} from '../ui/linkage/print'
import {rockerJob} from '../ui/print/packet'
import {boardSheets} from '../ui/linkage/boardPrint'
import {boardTable} from '../ui/linkage/board'
import {rockerSheets} from '../ui/linkage/platePrint'
import {rockerDxf,rockerTable,bearingTable,windowTable,axleTable} from '../ui/linkage/plateExchange'
import {shockTable} from '../ui/linkage/shockPrint'
import {csv} from '../ui/output/csv'
import {armSheets} from '../ui/linkage/arm'
import {movingSheets} from '../ui/linkage/memberPrint'
import {memberTable,memberDxf} from '../ui/linkage/memberExchange'
import {motionCsv} from '../ui/linkage/compare'
import {firstPrefs} from '../ui/types'
import {bagSheets} from '../ui/print/bags'
import {passSheet} from '../ui/print/passes'
import {revisionData,changesCSV,sheetChanges} from '../ui/revisions'
import {orientations,revisionSheets} from '../ui/print/revision'
import {trialSheet} from '../ui/jointReview'
import {contactSheet} from '../ui/print/contact'
import {produce} from '../ui/print/book'
import {packetLayout,packetProof,revisionPlan} from '../ui/print/changes'
import {scopeName} from '../ui/print/bench'
import {swapSheet} from '../ui/print/swap'
import {packDefault,setupOnly,stayJob,millJob,forkJob} from '../ui/print/packet'
import {forkDxf,reliefDxf,fittingDxf,frameDxf,patternDxf,stayDxf,fullWrapDxf} from '../ui/output/dxf'
import {scaleTest} from '../ui/print/packet'
import {rackSheets} from '../ui/print/rack'
import {bossSheets} from '../ui/print/mounts'
import {stockCard,stockPages,cutList,cutSheets} from '../ui/print/stock'
import {armPacket} from '../ui/print/armTraveler'
import {newJob,prepareJob} from '../ui/jobs'
import {armNeed,rackPlan,newLot,stockCSV} from '../ui/rack'
import {guideNote} from '../ui/shop'
import {partChecks} from '../ui/print/partChecks'
import {hardwareSheets} from '../ui/print/hardware'
import {guideArchive} from '../ui/guideKit'
import {guideJob} from '../ui/print/packet'
import {zipSync,strToU8} from 'fflate'
function call(cmd,args){
 const r=JSON.parse(execFileSync('target/release/engine.exe',[],{windowsHide:true,input:JSON.stringify({cmd,args})+'\n',maxBuffer:32e6}))
 if(r.error)throw Error(r.error)
 return r.value
}
async function build(){
 const root=process.argv[2]||'dist/Example designs',out=process.argv[3]||'dist/Samples'
 await mkdir(out,{recursive:true})
 const doc=call('read',{name:'Pine Ridge 29.velo',text:await readFile(path.join(root,'Pine Ridge 29.velo'),'utf8')})
 if(doc.name!=='Pine Ridge 29')throw Error('Use the clean practice file')
 const solve=d=>call('solve',{design:d.design,choices:d.hardware.choices})
 const design=doc.design,s=solve(doc),shop=firstPrefs.shop
 const {pats,slayer}=call('shop_miters',{design,saws:shop.saws,slayer:shop.slayer}),runs=call('schedules',{design,options:shop.schedule})
 const ctx={doc,s,shop,prefs:firstPrefs,pats,runs,slayer,print:firstPrefs.print}
 const save=(name,data)=>writeFile(path.join(out,name),data)
 const pages=(kind,id='all',options={})=>produce(ctx,{kind,id,mode:'both',end:'A',record:true,both:true,onlyRecord:false,notch:false,...options})
 const pdf=async(name,list)=>{
   console.log(name,list.length)
   await save(name+'-Letter.pdf',await pdfFile(list,doc,name))
 }
 {
   const name='Horst practice.velo',doc=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const s=solve(doc),r=call('suspension',{design:doc.design}),study={doc,s,shop,print:ctx.print}
   if(r.rows.length!==401||!s.motion?.arms?.csL)throw Error('Missing motion measurements')
   const board=boardSheets(study,r)
   if(board.length<5)throw Error('Missing pivot board sheets')
   await save('Horst-board-Letter.pdf',await pdfFile(board,doc,'Horst pivot board'))
   await save('Horst-board.csv',csv(boardTable(r)))
   await save('Horst-study-Letter.pdf',await pdfFile(motionSheets(study,r),doc,'Horst study'))
   await save('Horst-crank-Letter.pdf',await pdfFile(armSheets(study),doc,'Crank sweep'))
   await save('Horst-layout.dxf',frameDxf(study,{wheels:true,centers:true,contacts:false,triangle:false}).file())
   await save('Horst-curves.csv',motionCsv({a:doc.design.linkage,r,scene:study}))
 }
 await pdf('Estimated-weight',pages('Weights'))
 await pdf('Chainstay',pages('Stays','cs'))
 await pdf('Seatstay',pages('Stays','ss'))
 await pdf('Marking-strips',pages('Strips','cs'))
 const either={...ctx,print:{...ctx.print,stamp:'Velodraft    /    Practice only    /    Choose page 2 or 3'}}
 await pdf('Pass-order',[passSheet(ctx,ctx.pats,'tt'),passSheet(either,ctx.pats,'dt'),passSheet(either,ctx.pats,'dt','B')])
 await pdf('Mill-and-wraps',[...pages('Notching','tt',{notch:true}),...pages('Notching','dt',{notch:true})])
 const record=async(c,pack)=>{
   const full=produce(c,{kind:'Pack',id:'all',mode:'both',end:'A',both:true,record:true,onlyRecord:false,notch:false,pack})
   return packetProof(full,c.doc,scopeName(pack.scope),packetLayout(pack,c.print))
 }
 {
   const name='Rocker practice.velo',source=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const d=source.design,parts=call('shop_miters',{design:d,saws:shop.saws,slayer:shop.slayer})
   const trial={...ctx,doc:source,s:solve(source),motion:call('suspension',{design:d}),pats:parts.pats,slayer:parts.slayer,runs:call('schedules',{design:d,options:shop.schedule})}
   const r=trial.motion
   if(source.version!==4||r.hardware.holds.length||r.hardware.rockers[0].key!=='DCF')throw Error('Check rocker practice design')
   const plate=rockerSheets(trial,r),set=await record(trial,rockerJob)
   if(plate.length<4||set.pages.length<12)throw Error('Missing paired sheets')
   await save('Rocker-practice-Letter.pdf',await pdfFile(plate,source,'Rocker practice'))
   await save('Suspension-bench-Letter.pdf',await pdfFile(set.pages,source,'Suspension bench',set.record))
   await save('Rocker-practice.dxf',rockerDxf(r).file())
   await save('Rocker-practice.csv',csv(rockerTable(trial,r)))
   await save('Bearing-banks.csv',csv(bearingTable(trial)))
   await save('Shock-fit.csv',csv(shockTable(trial,r)))
   const cut=call('update',{doc:source,patch:{linkage:{hardware:{plates:{window:{}}}}}})
   const opened=call('suspension',{design:cut.design}),ctxOpen={...trial,doc:cut,s:solve(cut),motion:opened}
   const pattern=rockerSheets(ctxOpen,opened)
   if(cut.version!==5||opened.hardware.holds.length||!opened.hardware.rockers[0].window||pattern.length!==plate.length+1)throw Error('Check the rocker opening')
   await save('Open-rocker-Letter.pdf',await pdfFile(pattern,cut,'Rocker through opening'))
   await save('Open-rocker.dxf',rockerDxf(opened).file())
   await save('Open-rocker.csv',csv(rockerTable(ctxOpen,opened)))
   await save('Opening-corners.csv',csv(windowTable(ctxOpen,opened)))
 }
 {
   const name='Bag designer practice.velo',doc=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const s=solve(doc)
   if(s.issues.length||s.bags.length!==3)throw Error('Check '+name)
   for(const paper of ['Letter','A4'] as const){
      const trial={...ctx,s,doc,print:{...ctx.print,paper,stamp:'Velodraft   /   Practice only'}}
      const sheets=bagSheets(trial,0,{mode:'both',details:true,bike:true,unit:paper==='Letter'?'in':'mm'})
      if(!sheets.some(page=>page.tile)||sheets.length<6)throw Error('Incomplete maker sample')
      await save('Juniper-'+paper+'.pdf',await pdfFile(sheets,doc,'Juniper practice'))
   }
 }
 for(const key of ['Klunker','Bikepacking']){
   const name=key+' practice.velo',doc=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const s=solve(doc),design=doc.design,runs=call('schedules',{design,options:shop.schedule})
   if(s.issues.length)throw Error('Check '+name)
   for(const paper of ['Letter','A4'] as const){
     const trial={...ctx,s,doc,runs,print:{...ctx.print,paper,stamp:'Velodraft   /   Practice only'}}
     const list=key==='Klunker'?cutSheets(trial):bossSheets(trial)
     if(key==='Klunker'?list.length!==2||!list[1].name.includes('X2'):list.length!==1||!list[0].name.includes('DT'))throw Error('Incomplete '+name)
     await save(key+'-practice-'+paper+'.pdf',await pdfFile(list,doc,key+' practice'))
   }
 }
 for(const [name,key] of [['Hood practice','Hood'],['Socket practice','Socket']]){
   const doc=call('read',{name:name+'.velo',text:await readFile(path.join(root,name+'.velo'),'utf8')})
   const s=solve(doc),pats=call('patterns',{design:doc.design})
   if(s.issues.length||s.stayJoints.length!==2||!s.stayJoints.every(f=>!f.holds.length))throw Error('Check '+name)
   for(const paper of ['Letter','A4']){
     const trial={...ctx,s,doc,pats,print:{...ctx.print,paper}}
     const pages=hardwareSheets(trial,pats)
     const check=partChecks(trial,pats)
     if(check.length!==4||!check.every(p=>p.tile?.down===1&&p.tile.across===1))throw Error('Check full-size '+name+' on '+paper)
     await save(key+'-check-'+paper+'.pdf',await pdfFile(check,doc,name+' hardware checks'))
     if(pages.length!==6)throw Error('Incomplete hardware sheets for '+name)
     await save(key+'-practice-'+paper+'.pdf',await pdfFile(pages,doc,name))
   }
 }
 {
   const name='Hardware practice.velo',doc=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const setup={...ctx,doc,s:solve(doc),motion:call('suspension',{design:doc.design})}
   const pages=rockerSheets(setup,setup.motion),table=axleTable(setup,setup.motion)
   if(doc.version!==6||setup.motion.hardware.holds.length||pages.length!==8||table.rows.length!==6)throw Error('Incomplete axle trial')
   await save('Axle-practice-Letter.pdf',await pdfFile(pages,doc,'Hardware practice'))
   await save('Axle-stacks.csv',csv(table))
 }
 {
   const name='Moving arm practice.velo',doc=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const design=doc.design,parts=call('shop_miters',{design,saws:shop.saws,slayer:shop.slayer})
   const motion=call('suspension',{design}),guide={...shop.guide,body:30,clearance:.25,split:true,ring:false}
   const setup={...ctx,doc,shop:{...shop,guide},s:solve(doc),motion,pats:parts.pats,slayer:parts.slayer,runs:call('schedules',{design,options:shop.schedule})}
   const table=memberTable(setup,motion),cards=movingSheets(setup,motion,'guides')
   if(doc.version!==7||cards.length!==4||cards.flatMap(q=>q.armGuides??[]).some(g=>g.hold)||
      !motion.armTubes.every(m=>m.wrapReady)||table.rows.some(row=>row.length!==table.columns.length))throw Error('Check moving arm trial')
   const rack={kerf:2.125,items:[0,2].map((i,j)=>({...newLot(armNeed(motion.armTubes[i]).t),key:'practice'+j,name:'Practice '+(i?'16':'19'),length:1000,loss:10}))}
   const plan=rackPlan({...setup,rack})
   if(plan.bars.length!==2||plan.bars[0].left!==127.71||plan.bars[1].left!==146.18)throw Error('Moving tube stock mismatch')
   await save('Moving-arm-stock.csv',stockCSV(plan))
   for(const paper of ['Letter','A4']){
     const context={...setup,rack,print:{...setup.print,paper}}
     const proof=await prepareJob(context,{orders:{},paired:false,armFirst:{'BC-N':'C','AB-D':'B'},armKit:true})
     const job=newJob(doc,'Practice.velo','SHOP-19',proof.setup)
     const work=armPacket(context,job)
     if(work.length!==30||work[0].links.length!==7)throw Error('Check the '+paper+' arm shop packet')
     await save('Moving-arm-job-'+paper+'.pdf',await pdfFile(work,doc,'Arm shop packet'))
     const pages=movingSheets({...setup,print:{...setup.print,paper}},motion)
     if(pages.length!==16)throw Error('Missing arm sheets on '+paper)
     await save('Moving-arms-'+paper+'.pdf',await pdfFile(pages,doc,'Moving arm practice'))
   }
   const set=await record(setup,{...rockerJob,movingGuides:true})
   if(set.pages.filter(q=>q.armGuides?.length).length!==4)throw Error('Missing tracing cards in suspension packet')
   await save('Moving-arm-packet-Letter.pdf',await pdfFile(set.pages,doc,'Moving arm packet',set.record))
   await save('Moving-arms.csv',csv(table,8))
   await save('Moving-arms.dxf',memberDxf(motion).file())
   const pdf=await pdfFile(cards,doc,'Moving arm tracing guides')
   await save('Moving-arm-guides.zip',await guideArchive(doc,cards,pdf,()=>{},async()=>{throw Error('Unexpected frame guide')},
     async(d,q)=>call('arm_guide',{design:d.design,...q})))
 }
 const batch=async(name,pack)=>{
   const a=await record(ctx,pack)
   await save(name+'-Letter.pdf',await pdfFile(a.pages,doc,name,a.record))
   return a.record
 }
 {
   const name='Unicrown practice.velo',source=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
   const design=source.design,setup={...ctx,doc:source,s:solve(source),runs:call('schedules',{design,options:shop.schedule}),
     ...call('shop_miters',{design,saws:shop.saws,slayer:shop.slayer})}
   const output=await record(setup,forkJob)
   if(output.pages.length<20||!output.pages.some(q=>q.name==='Fork joints')||output.pages.filter(q=>q.operation==='bend').length!==2)throw Error('Incomplete fork worksheet')
   await save('Unicrown-practice-Letter.pdf',await pdfFile(output.pages,source,'Fork bench',output.record))
   await save('Unicrown-practice.dxf',forkDxf(setup).file())
 }
 const base=await batch('Workshop',packDefault)
 {
   const next=call('update',{doc,patch:{g:{seatLength:425},revision:'B'}})
   const design=next.design
   const alt={...ctx,doc:next,s:solve(next),runs:call('schedules',{design,options:shop.schedule}),
     ...call('shop_miters',{design,saws:shop.saws,slayer:shop.slayer})}
   const info=revisionData(ctx,alt),impact=await sheetChanges(info)
   const turns=orientations(info)
   if(base.id!==impact.refId||turns.length!==1||turns[0].id!=='tt'||turns[0].end!=='B')throw Error('Check the top tube setup change')
   const filtered=info.rows.filter(r=>r.area==='Miters'&&r.id==='tt')
   const sheets=revisionSheets(info,filtered,'Miters · Top tube',impact)
   console.log('Revision check',sheets.length,'pages',impact.refCode,impact.reprint,'replacements')
   await save('Revision-practice-Letter.pdf',await pdfFile(sheets,next,'Revision practice'))
   await save('Revision-practice.csv',changesCSV(info,filtered,impact))
 }
 await batch('Setup',setupOnly)
 const first=await batch('Stay-bench',stayJob)
 await batch('Mill-by-tube',millJob)
 {
   const joint=call('read',{name:'Joint practice.velo',text:await readFile(path.join(root,'Joint practice.velo'),'utf8')})
   const study=call('stay_trials',{design:joint.design,tube:'cs'})
   const selected=study.options.find(t=>t.meetsGap&&t.applicable)
   if(!selected)throw Error('No test position meets the gap target.')
   const input={...ctx,doc:joint,s:solve(joint),pats:call('patterns',{design:joint.design})}
   const pages=['cs','csL'].map(id=>trialSheet(input,study,selected,id))
   pages.push(...['ss','ssL'].map(id=>contactSheet(input,input.pats,id)))
   await save('Joint-practice-Letter.pdf',await pdfFile(pages,joint,'Joint practice'))
 }
 const schedule={...shop.schedule,reverse:true,lead:15,extra:25}
 const changed={...ctx,shop:{...shop,schedule},runs:call('schedules',{design,options:schedule})}
 const delta=await revisionPlan(changed,first,await record(changed,stayJob))
 if(delta.kept!==10||delta.reprint!==20)throw Error('Check both orientations in the reprint example')
 await save('Stay-bench-changes-Letter.pdf',await pdfFile(delta.proof.pages,doc,'Stay bench changes',delta.proof.record))
 await pdf('Design',[...pages('Design'),...pages('Spec'),...pages('Wheels'),...pages('Clearance')])
 {
   const stock=call('read',{name:'Stock practice.velo',text:await readFile(path.join(root,'Stock practice.velo'),'utf8')})
   const profile=stock.design.tubes
   const rack={kerf:2.1,items:[
      {...newLot(profile.cs),key:'stock1',name:'Practice 4130',length:2000,loss:5,qty:1},
      {...newLot(profile.tt),key:'stock2',name:'Top tube',qty:1}
   ]}
   const options={...shop.schedule,reserve:10}
   const input={...ctx,doc:stock,rack,shop:{...shop,schedule:options},s:solve(stock),
        runs:call('schedules',{design:stock.design,options}),...call('shop_miters',{design:stock.design,saws:shop.saws,slayer:shop.slayer})}
   const plan=rackPlan(input)
   if(plan.bars.length!==1||plan.bars[0].parts.length!==4||Math.abs(plan.offcut-239.16)>.001)throw Error('Check bar layout')
   await save('Stock-practice-Letter.pdf',await pdfFile([...rackSheets(input),stockCard(input,'tt'),cutList(input)],stock,'Stock practice'))
   await save('Stock-practice.csv',stockCSV(plan))
   await save('Print-checks-Letter.pdf',await pdfFile([scaleTest(ctx,false,''),scaleTest(ctx,true,'')],doc,'Measure portrait and landscape test sheets'))
 }
 const training=call('read',{name:'Tracing practice.velo',text:await readFile(path.join(root,'Tracing practice.velo'),'utf8')})
 const ts=training.design
 const feed={reverse:true,lead:14,extra:18,fromTips:false}
 const trainingCtx={...ctx,doc:training,shop:{...shop,schedule:feed},s:solve(training),
   ...call('shop_miters',{design:ts,saws:shop.saws,slayer:shop.slayer}),runs:call('schedules',{design:ts,options:feed})}
 const {pages:kit,record:tracing}=await record(trainingCtx,{...guideJob,scope:'stays',records:true,slayer:true,strips:true})
 const packet=await pdfFile(kit,training,'Tapered stay exercise',tracing)
 await save('Tracing-practice-Letter.pdf',packet)
 await save('Tracing-practice.zip',await guideArchive(training,kit,packet,()=>{},async(doc,p,options)=>call('guide',{design:doc.design,id:p.id,end:p.end,options})))
 {
    const name='Section practice.velo',source=call('read',{name,text:await readFile(path.join(root,name),'utf8')})
    const input={...ctx,doc:source,s:solve(source),pats:call('patterns',{design:source.design}),runs:call('schedules',{design:source.design,options:shop.schedule})}
    const sheets=stockPages(input,'cs')
    if(sheets.length!==2||!input.s.tubes.cs.stock_plan.stock_ok)throw Error('Measured stock failed to place.')
    await save('Section-practice-Letter.pdf',await pdfFile(sheets,source,'Tube sections'))
    await pdf('Fixture-independent',produce({...ctx,shop:{...shop,jig:{...shop.jig,system:'anvil'}}},{kind:'Fixture'}))
 }
 const cables=call('read',{name:'Cable practice.velo',text:await readFile(path.join(root,'Cable practice.velo'),'utf8')})
 const cableCtx={...ctx,doc:cables,s:solve(cables)}
 await save('Cable-routing-Letter.pdf',await pdfFile(produce(cableCtx,{kind:'Cables'}),cables,'Routing'))
 const guides=['Fittings','Bands'].flatMap(kind=>produce(cableCtx,{kind,id:'all',mode:'both',end:'A',both:true,record:false,onlyRecord:false,notch:false}))
 await save('Cable-fittings-Letter.pdf',await pdfFile(guides,cables,'Cable fittings'))
 await save('Cable-bands.dxf',fittingDxf(cableCtx).file())
 const relief=call('read',{name:'Relief practice.velo',text:await readFile(path.join(root,'Relief practice.velo'),'utf8')})
 const reliefCtx={...ctx,doc:relief,s:solve(relief)}
 const layouts=produce(reliefCtx,{kind:'Reliefs',id:'all',mode:'both',end:'A',both:true,record:false,onlyRecord:false,notch:false})
 await save('Stay-reliefs-Letter.pdf',await pdfFile(layouts,relief,'Stay reliefs'))
 await save('Stay-reliefs.dxf',reliefDxf(reliefCtx).file())
 const wrap=call('read',{name:'Full wrap practice.velo',text:await readFile(path.join(root,'Full wrap practice.velo'),'utf8')})
 const parent={...ctx,doc:wrap,s:solve(wrap),pats:call('patterns',{design:wrap.design})}
 const strip=produce(parent,{kind:'Sleeve',id:'dt',mode:'both',end:'A',both:true,record:false,onlyRecord:false,notch:false})
 await save('Full-wrap-Letter.pdf',await pdfFile(strip,wrap,'Continuous down tube wrap'))
 await save('Full-wrap.dxf',fullWrapDxf(parent,parent.pats,'dt').file())
 const trial=call('frame_swap',{design,choices:{fork:'lyrik150',rear:'mx25',front:'trail25'}})
 await pdf('Fork-and-wheel-trial',[swapSheet(ctx,trial,'Lyrik E1 · 29″ × 150 · 44 offset')])
 await pdf('Check-print-scale',pages('Scale'))
 for(const [name,data] of [
  ['Side',frameDxf(ctx,{wheels:true,contacts:true,centers:true,triangle:false})],
  ['Chainstay',stayDxf(ctx,'cs')],['Seatstay',stayDxf(ctx,'ss')],
  ['Top-tube',patternDxf(ctx,pats,'tt','both')]
 ])await save(name+'.dxf',data.file())
 const p=pats.find(x=>x.id==='dt'&&x.end==='A')
 const options={...shop.guide,split:true,ring:false}
 const files=call('guide',{design,id:p.id,end:p.end,options})
 const zip={'Placement.txt':strToU8(guideNote(doc,p,options,runs[p.id]))}
 for(const f of files)zip[f.name+'.stl']=Buffer.from(f.base64,'base64')
 if(files.length!==2)throw Error('Missing guide half')
 await save('Down-tube-guide.zip',zipSync(zip,{level:4}))
 const rings=call('guide',{design,id:p.id,end:p.end,options:{...options,ring:true,split:false}})
 await save('Down-tube-fit-ring.stl',Buffer.from(rings[0].base64,'base64'))
 await save('Read first.txt',[
   'Pine Ridge 29   /   Sample workshop drawings',
   '',
   'The base example is Pine Ridge 29.velo. All dimensions are in millimeters.',
   'Estimated-weight shows the bare frame and complete bike. Check real parts and enter weights under Components > Weight.',
   'Workshop is a linked packet with a checklist. Setup includes geometry, jig, bend and mill records.',
   'Stay-bench groups the sheets by stay. Mill-by-tube includes full wraps for eligible straight tubes.',
   'Pass-order shows the top tube and two ways to start the down tube. Pages 2 and 3 are alternatives.',
   'Check my marks compares your entries. Use the mill sheets and actual tooling to verify each setup.',
   'Stay Slayer uses example fixture dimensions. Measure the actual setup and rebuild the packet.',
   'Fork-and-wheel-trial is a mixed-wheel comparison with a 150 mm fork.',
   'Stay-reliefs matches Relief practice.velo. Compare the flat chord and curved edge span on page 2.',
   'Suspension-bench combines geometry, shop checks, pivots, the clearance study, shock dimensions and plate templates.',
   'Horst-board belongs to Horst practice. Print at 100%. Check both scale directions before joining the board.',
   'Moving-arms layouts show all four tubes and eight end wraps for Moving arm practice.',
   'Use Moving-arm-packet for the full bench set or Moving-arm-guides for split STL guides with placement cards.',
   'Moving-arm-job includes handwritten checklists, stock cuts, joint drawings and wraps. Check the page 4 bar positions against Moving-arm-stock.csv.',
   'Two invented bars supply four arms. The three fixed tubes are unassigned. BC non-drive uses C first and always measures from B.',
   'Guide backs measure from raw stock before bending. Verify 1:1 gauges. Fit on scrap. Remove guides before cutting.',
   'Juniper-Letter and Juniper-A4 show the custom frame bag in Bag designer practice, including both zipper faces.',
   'Letter uses inch readouts, A4 uses mm. For either template, print at actual size and measure the scale bar.',
   'Klunker-practice shows the X1 and X2 joints. Bikepacking-practice shows only the installed pump bosses.',
   'To add the mock-up bottle on the other face, use Components > Cargo > Edit layout > Insert Bottle Bosses.',
   'In Hood practice the tube slides over a yoke plug. In Socket practice it slips into a bore.',
   'Hood-practice and Socket-practice contain the six sheets for each bike. Check the physical part.',
   'Use the three Practice STEP files in Stays, Joints, Locate hardware points. See the guide for mounting datums.',
   'Axle-practice and Axle-stacks show Hardware practice. All measurements are examples. Verify actual parts.',
   'Open-rocker and Opening-corners show Rocker practice with Through opening enabled. Check W labels by face.',
   'Rocker-practice is the smaller paired-plate set with separate DXF and coordinates. All sizes are nominal.',
   'Read the printed face and back labels. Verify the 100 x 50 mm gauge. Do not machine from these mock-ups.',
   'Bearing-banks and Shock-fit belong to Rocker practice. Pivot-bearings is the separate frame survey and PDF.',
   'Unicrown-practice is the fork packet with a matching DXF. Use the true planes for bend checks and separate mill cards for each side.',
   'Section-practice shows a chainstay changing from square to oval to round. Reference the usable ends before bending.',
   'Fixture-independent uses level axes from BB zero. Verify fixture-specific scales and tooling separately.',
   'Cable-routing is a projected path only. Check steering, suspension travel and slack on the bike.',
   'Cable-fittings and Cable-bands match Cable practice.velo. Dashed envelopes are not hole sizes.',
   'Full-wrap matches Full wrap practice.velo. Match the crosses on the three pages before trimming.',
   'The fourth sheet shows both seam positions and all seven center marks. Use it to check your orientation.',
   'The geometry and setup values are for practice. Use your own verified stock and tooling.',
   '',
   'Begin with Check-print-scale-Letter.pdf. Print on US Letter at Actual size (100%).',
   'Measure the horizontal AND vertical scales before using the tiled drawings.',
   'Use the marks to register the overlap. Never align the cut edges of the paper alone.',
   'The mill sheets and tracing sleeves are for layout. Confirm the stripes at both ends.',
   'Stock-practice shows four shared cuts and the initial 64 mm top tube crop. Try Balance butts to compare.',
   'Print-checks-Letter contains portrait and landscape scale squares. Measure both and enter them in Printer profiles.',
   'Tracing-practice uses synthetic dropout pads. See Tracing practice.velo and the matching PDF and ZIP.',
   'The practice packet uses feed from B, joint datums, 14 mm lead and 18 mm tail. G-A and G-B locate guide backs.',
   'Check the blank against both longest tips. Include extra material for your tooling. Regenerate earlier strips.',
   'The fit ring checks bore clearance only. For the split guide read Placement.txt in the ZIP.',
   'Load DXF in millimeters. A centerline or profile is not a machine toolpath.',
   'Use separate copies for revisions. Re-export from the actual design after making changes.'
 ].join('\r\n'))
}
build().catch(e=>{console.error(e);process.exitCode=1})