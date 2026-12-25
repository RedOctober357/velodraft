import {testKernel} from './stepImport'
import {capture,flatten,fresh} from './feedback/Markup'
import type {Entry,Lease} from './feedback/model'
// Runs only for a hidden Windows test launch with an isolated data folder.
// Exercise the real WebView-to-native bridge, renderer, file IO and exports.
import {mapHardware,verifyHardware} from './hardwareMap'
import {parseHardwareMesh,meshPicture} from './hardwareMesh'
import {pt} from './math'
import type {Decal} from './Decal'
import {fittedSide} from './scene/side'
import {report as solveLinkage} from './linkage/connect'
import {motionSheets} from './linkage/print'
import {passes,assess} from './passPlan'
import releases from './releases.json'
import practice from '../packaging/hardware-practice.json'
import {guideArchive} from './guideKit'
import armPractice from '../packaging/arm-practice.json'
import {armPacket} from './print/armTraveler'
import {armNeed,newLot,rackPlan} from './rack'
import {movingSheets} from './linkage/memberPrint'
import {memberDxf} from './linkage/memberExchange'
import {armGuidePlan,checkArmGuide} from './linkage/memberGuidePlan'
import {movingGuide} from './bridge'
import {solveDesign,rpc,saveOutput,FileResult,guideFiles} from './bridge'
import {Scene,firstPrefs,Doc,Pattern,Schedule} from './types'
import {pdfFile} from './print/pdf'
import {produce,Layout} from './print/book'
import {forkJob} from './print/packet'
import {boardSheets} from './linkage/boardPrint'
import {rockerSheets} from './linkage/platePrint'
import {rockerDxf} from './linkage/plateExchange'
import type {Orientations} from './linkage/fit'
import {packetSummary} from './print/packetChecks'
import {forkDxf,frameDxf} from './output/dxf'
import {csvSet} from './output/tables'


import {newJob,prepareJob,standardMethod} from './jobs'
import {refresh,initialEstimate} from './cost'
import {makeSample} from './rateHistory'
import {jobAmounts,recordUsage,pinEstimate,readQuantity} from './jobCosts'
import {revisionData,sheetChanges} from './revisions'
import {revisionSheets} from './print/revision'
import {packetProof,revisionPlan,packetLayout} from './print/changes'
import {readPacketRecord} from './print/pdf'
// Uses only an isolated --self-test profile. No service request or clipboard access.
async function feedbackCheck(){
 const source=await capture()
 const thumb=document.createElement('canvas')
 thumb.width=176;thumb.height=104
 const g=thumb.getContext('2d')!
 g.drawImage(source,0,0,thumb.width,thumb.height)
 const rgba=g.getImageData(0,0,thumb.width,thumb.height).data
 const colors=new Set(new Uint32Array(rgba.buffer))
 const image=flatten(fresh(thumb))
 const payload={kind:'Bug',note:'Example — check a setup',expected:'Show both views',version:releases[0].version,context:{area:'Notching',tool:'Top tube',end:'B',units:'mm',scale:125},image,priority:true,ai:false}
 const local=await rpc<Entry>('feedbackSave',{payload})
 const id=local.report.id
 try{
   if(!local.report.picture||local.report.sent||!local.payload.image)throw Error('Feedback image was not saved locally.')
   const archive=await rpc<{base64:string}>('feedbackExport',{ids:[id]})
   if(!archive.base64.startsWith('UEs'))throw Error('Missing offline report.')
   const lease=await rpc<Lease>('feedbackShare',{ids:[id]})
   if(lease.ids[0]!==id||lease.expires-Date.now()<1_700_000)throw Error('Invalid feedback review.')
   await rpc('feedbackUnshare')
   return {width:source.width,height:source.height,colors:colors.size,archive:archive.base64.length}
 }finally{await rpc('feedbackDelete',{id,rev:local.report.rev,confirmed:true})}
}
export async function diagnostic(opts:{version?:string,hasExamples?:boolean,exercises?:string[],hasGuide?:boolean,mcpPath?:string}={}){
 if(opts.version&&opts.version!==releases[0].version)throw Error('Desktop and release history versions differ.')
 const appUpdates=await rpc<{state:string}>('updateStatus')
 if(appUpdates.state!=='idle')throw Error('Unexpected updater activity on launch.')
 const fitBike=await rpc<Doc>('new',{bike:'road',name:'Cockpit check',choices:{stem:'enve-high-100'}})
 const fitStem=await solveDesign(fitBike)
 if(fitBike.version!==10||Math.abs(fitStem.m.stemFitStack-46.2)>.001||Math.abs(fitStem.m.stemFitReach-97.3)>.001)throw Error('Stem fit check failed.')
 const doc=await rpc<Doc>('new',{bike:'trail',name:'Workshop check'})
 doc.style.decalArt=await rpc<Decal>('import_decal',{name:'Test.svg',text:'<svg viewBox="0 0 30 10"><path fill="#efefef" d="M0 0H20L0 10Z"/></svg>'})
 doc.style.decalMode='original'
 doc.style.badgeArt=await rpc<Decal>('import_decal',{name:'Crest.svg',text:'<svg width="34mm" height="44mm" viewBox="0 0 34 44"><rect width="34" height="44" fill="#33cc33"/></svg>'})
 doc.style.badgeMode='original'
 doc.style.badgeHeight=44
 const path=await rpc<string>('save',{doc,path:''})
 const read=await rpc<FileResult>('open',{target:path})
 const current=read.doc
 if(current.design.g.hubWidth!==148||current.name!==doc.name)throw Error('Project round trip failed.')
 const next=await rpc<Doc>('update',{doc:current,patch:{revision:'B',g:{reach:454}}})
 await rpc('save',{doc:next,path})
 const repeat=await rpc<FileResult>('open',{target:path})
 const decal=repeat.doc.style.decalArt?.root.children[0].attrs.fill==='#efefef'&&repeat.doc.style.decalMode==='original'
 const badge=repeat.doc.style.badgeArt?.name==='Crest.svg'&&repeat.doc.style.badgeMode==='original'&&repeat.doc.style.badgeHeight===44
 if(!decal||!badge)throw Error('Artwork changed across a save.')
 if(repeat.doc.revision!=='B'||repeat.doc.design.g.reach!==454)throw Error('Second revision mismatch.')
 const versions=await rpc<{id:string,legacy:boolean}[]>('previousList',{path})
 if(versions.length!==1||versions[0].legacy)throw Error('Missing prior file.')
 const earlier=await rpc<Doc>('previousRead',{path,id:versions[0].id})
 if(earlier.revision!==current.revision||earlier.design.g.reach!==current.design.g.reach)throw Error('Comparison reference mismatch.')
 let state=await rpc<{busy:boolean,run:string,list:{path:string,dims:{reach:number}}[]}>('collection',{action:'choose'})
 const cards=[...state.list]
 for(let i=0;state.busy&&i<180;i++){
   await new Promise(ok=>setTimeout(ok,20))
   state=await rpc<typeof state>('collection',{run:state.run,offset:cards.length})
   cards.push(...state.list)
 }
 if(cards.length!==1||cards[0].dims?.reach!==454)throw Error('Local design preview failed.')
 const fromFolder=await rpc<Doc>('collectionRead',{target:cards[0].path})
 if(fromFolder.revision!=='B')throw Error('Local folder selection mismatch.')
 const prefs=firstPrefs,shop=prefs.shop,design=next.design
 const backup={format:'velodraft.workshop',version:1,shop,print:{...prefs.print,stamp:'Test shop'}}
 await rpc('check_workshop',backup)
 const previous=await rpc<string>('restoreWorkshop',{prefs,target:backup})
 if(!previous.endsWith('.json'))throw Error('Missing prior workshop backup.')
 const s=await solveDesign(next)
 if(Math.abs(s.weights.frame+s.weights.parts-s.weights.complete)>.001||s.weights.items.find(i=>i.key==='post')?.grams!==498)throw Error('Weight breakdown mismatch.')
 const {pats,slayer}=await rpc<import('./slayer').ShopCuts>('shop_miters',{design,saws:shop.saws,slayer:shop.slayer})
 const runs=await rpc<Record<string,Schedule>>('schedules',{design,options:shop.schedule})
 const ctx={doc:next,s,prefs,shop,print:prefs.print,pats,runs,slayer}
 const {setup}=await prepareJob(ctx,standardMethod)
 const bill=refresh(initialEstimate(next,path),ctx)
 const labor=bill.rows.find(r=>r.key==='labor.Notching')!
 const paid=makeSample(labor,bill.money,bill.date,'actual',{rate:9500,hours:2250,source:'Example shop'},'Test receipt')
 const opened=pinEstimate(newJob(next,path,'TEST-01',setup),bill,setup.key)
 const logged=recordUsage(opened,setup.key,labor,{qty:readQuantity('2:15',true),rate:paid.rate,source:paid.source,note:'Sample only'})
 const result=jobAmounts(logged,logged.editions[0])
 if(result.recorded!==21375||result.actual!==null||logged.entries.length)throw Error('Private job costs failed.')
 await rpc('check_workshop',{...backup,book:{version:1,jobs:[logged],rates:[paid],drafts:[bill],scale:[],bends:[],calibrations:[]}})
 const task:Layout={kind:'Pack',id:'all',mode:'both',end:'A',record:true,onlyRecord:false,both:true,notch:false,pack:{weights:true,passes:true,mills:true,fit:true,layouts:true,records:true,stock:true,wraps:true}}
 const pages=produce(ctx,task)
 if(pages.length<29||!(s.m.reach===454))throw Error('Incomplete shop packet.')
 const preview=packetSummary({pages,print:ctx.print,scope:'all',skip:new Set()})
 const lease=await rpc<{ticket:string}>('packetShare',{manifest:preview})
 if(!lease.ticket||JSON.stringify(preview).includes(next.name))throw Error('Packet privacy check failed.')
 await rpc('packetRenew',lease)
 await rpc('packetStop',lease)
 let expired=false
 try{await rpc('packetRenew',lease)}catch{expired=true}
 if(!expired)throw Error('Revoked packet checks still active.')
 const sequence=passes(s.tubes.dt,pats,false)
 const last=sequence.rows.at(-1)
 if(!last||!last.flip||last.roll!==0||sequence.rows[1].roll!==90||
    assess(last,{end:'B',single:'6',double:'3',tilt:'Down'}).state!=='upside'||
    !pages.some(q=>q.tube==='dt'&&q.operation==='passes'))throw Error('Mill orientation test failed.')
 const full=await packetProof(pages,next,'All tubes',packetLayout(task.pack!,ctx.print))
 const printed=await pdfFile(full.pages,next,'Native check',full.record)
 const ref=await readPacketRecord(printed)
 const compare=await revisionPlan(ctx,ref,full)
 if(compare.updated||compare.kept!==pages.length)throw Error('Packet reference failed.')
 const past={...ctx,doc:earlier,s:await solveDesign(earlier),
    ...await rpc<import('./slayer').ShopCuts>('shop_miters',{design:earlier.design,saws:shop.saws,slayer:shop.slayer}),
    runs:await rpc<Record<string,Schedule>>('schedules',{design:earlier.design,options:shop.schedule})}
 const changes=revisionData(past,ctx)
 const layout=await sheetChanges(changes,task.pack)
 if(!changes.rows.some(r=>r.label==='Reach'&&r.change===9)||!layout.reprint||layout.total!==pages.length)throw Error('Revision review unavailable.')
 const report=revisionSheets(changes,changes.rows,'All changes',layout)
 await saveOutput('Revision check','pdf',await pdfFile(report,next,'Revision check'))
 await saveOutput('Native check','pdf',printed)
 await saveOutput('Native check','zip',csvSet(ctx))
 const kit=produce(ctx,{...task,kind:'Guides',id:'tt'})
 const data=await guideArchive(next,kit,await pdfFile(kit,next,'Guide kit'),()=>{},guideFiles)
 if(data[0]!==80||data[1]!==75||data.byteLength<100000)throw Error('Empty guide kit')
 await saveOutput('Guide kit','zip',data)
 const drawing=frameDxf(ctx,{centers:true,wheels:true,contacts:true,triangle:false})
 await saveOutput('Native check','dxf',drawing.file())
 const fits=await rpc<{gap:number,contacts:unknown[]}>('fit_limits',{design})
 if(!Number.isFinite(fits.gap)||fits.contacts.length!==7)throw Error('Envelope test failed.')
 if(opts.hasGuide)await rpc('guideBook')
 const study=await rpc<Doc>('new',{bike:'trail',name:'Motion check',layout:'horst'})
 const body=await solveDesign(study)
 const curve=await solveLinkage(study,{frames:true})
 if(study.version!==2||curve.rows.length!==401||!body.motion?.arms?.csL||Math.abs(curve.travel-body.m.rearTravel)>1e-6||curve.gapFrames?.length!==curve.gaps.length)throw Error('Motion check failed.')
 const reportPages=motionSheets({s:body,doc:study,shop:firstPrefs.shop,print:firstPrefs.print},curve)
 const fileData=await pdfFile(reportPages,study,'Motion check')
 if(reportPages.length<5||fileData.length<10000)throw Error('Motion sheet check failed.')
 const edit=await rpc<Doc>('update',{doc:study,patch:{linkage:{points:{B:[-422,-9]}}}})
 const savedStudy=await rpc<string>('save',{doc:edit,path:''})
 const back=await rpc<FileResult>('open',{target:savedStudy})
 if(back.doc.design.linkage?.points.B[0]!==-422||back.doc.version!==2)throw Error('Linkage file check failed.')
 const rock=await rpc<Doc>('update',{doc:study,patch:{linkage:{hardware:{plates:{},shockFit:{reference:'fox-x2-cross'}}}}})
 const detail=await solveLinkage(rock,{samples:21,gears:false}),mock={s:await solveDesign(rock),doc:rock,shop:firstPrefs.shop,print:firstPrefs.print}
 const plateCards=rockerSheets(mock,detail)
 const mounts=await rpc<Orientations>('shock_fit',{design:rock.design})
 if(rock.version!==4||plateCards.length<4||!rockerDxf(detail).file().includes('_PROFILE')||detail.hardware.rockers.length!==1||mounts.positions.length!==4||mounts.positions[3].reservoir.status!=='Overlap')throw Error('Rocker or reservoir comparison failed.')
 const working=await rpc<string>('save',{doc:rock,path:''})
 const loaded=await rpc<FileResult>('open',{target:working})
 if(loaded.doc.version!==4||loaded.doc.design.linkage?.hardware.shockFit?.reference!=='fox-x2-cross')throw Error('Rocker file check failed.')
 const patterned=await rpc<Doc>('update',{doc:rock,patch:{linkage:{hardware:{plates:{window:{}}}}}})
 const checkRocker=await solveLinkage(patterned,{samples:21,gears:false,normcalc:true,readings:[{axis:'shock',at:27.5}]})
 const patternedSheets=rockerSheets({...mock,s:await solveDesign(patterned),doc:patterned},checkRocker)
 const boardPages=boardSheets({s:body,doc:study,shop:firstPrefs.shop,print:firstPrefs.print},curve)
 if(patterned.version!==5||patternedSheets.length!==plateCards.length+1||!rockerDxf(checkRocker).file().includes('_WINDOW_THROUGH')||boardPages.length<5)throw Error('Pivot board or rocker opening check failed.')
 const half=checkRocker.readings[0].normcalc?.squat
 if(half==null||Math.abs(half-90.44533128)>.0001)throw Error('Comparison force check failed.')
 const copyPlate=await rpc<FileResult>('open',{target:await rpc<string>('save',{doc:patterned,path:''})})
 if(copyPlate.doc.version!==5||!copyPlate.doc.design.linkage?.hardware.plates?.window)throw Error('Rocker opening save check failed.')
 const assembly=await rpc<Doc>('new',{bike:'trail',...practice})
 const reread=await rpc<FileResult>('open',{target:await rpc<string>('save',{doc:assembly,path:''})})
 const checked=await solveLinkage(reread.doc,{samples:7,gears:false})
 const axlePages=rockerSheets({...mock,s:await solveDesign(reread.doc),doc:reread.doc},checked)
 const axle=checked.hardware.rockers[0].holes.find(h=>h.id==='D')?.axle
 const d=axle?.paths[0]
 if(reread.doc.version!==6||checked.hardware.holds.length||d?.grip!==94||d.measuredFit?.overlap!==7||d.fit?.bottomRoom!==.5)
    throw Error('Measured pivot file or engagement check failed.')
 if(!checked.gaps.some(q=>q.check==='Tire / plate hardware')||
    !checked.gaps.some(q=>q.check==='Plate hardware / shock'&&q.value<q.minimum))throw Error('External pivot hardware sweep failed.')
 // Four standard sheets plus three axle records and one clearance review.
 if(axlePages.length!==8||!axlePages.some(q=>q.name==='Rocker review 1')||
    !['D','C','F'].every(k=>axlePages.some(q=>q.name==='Rocker DCF · axle '+k)))throw Error('Missing axle or clearance sheet.')
 const bent=await rpc<Doc>('new',{bike:'trail',...armPractice})
 const armsFile=await rpc<FileResult>('open',{target:await rpc<string>('save',{doc:bent,path:''})})
 const arms=await solveLinkage(armsFile.doc,{samples:21,gears:false})
 const armPages=movingSheets({...mock,doc:armsFile.doc,s:await solveDesign(armsFile.doc)},arms)
 const arm=arms.armTubes?.[0]
 if(armsFile.doc.version!==7||arms.armTubes?.length!==4||!arm?.wrapReady||armPages.length!==16||
    Math.abs((arm.blank||0)-429.040685)>.00001||!memberDxf(arms).file().includes('AB'))throw Error('Moving tube layout check failed.')
 const trialGuide=armGuidePlan(arm,1,{...firstPrefs.shop.guide,split:true,body:30,ring:false})
 const armGuide=checkArmGuide(trialGuide,await movingGuide(armsFile.doc,trialGuide.query))
 if(armGuide.files.length!==2||armGuide.joint!=='B'||armGuide.bands!==2)throw Error('Moving tube guide check failed.')
 const numbered=await rpc<Doc>('update',{doc:bent,patch:{linkage:{hardware:{members:{BC:{drive:{spec:'Sample 16'}}}}}}})
 const savedArm=await rpc<FileResult>('open',{target:await rpc<string>('save',{doc:numbered,path:''})})
 const model=savedArm.doc.design
 const proof=await solveLinkage(savedArm.doc,{gears:false}),members=proof.armTubes!
 if(savedArm.doc.version!==8||members[3]?.spec!=='Sample 16'||members[0]?.roughCut!==429.05)throw Error('Moving stock file check failed.')
 const rack={kerf:2.125,items:[0,2].map(i=>({...newLot(armNeed(members[i]).t),key:'bar-'+i,length:1000,loss:10}))}
 const bench={...mock,doc:savedArm.doc,s:await solveDesign(savedArm.doc),motion:proof,rack,
   ...await rpc<import('./slayer').ShopCuts>('shop_miters',{design:model,saws:shop.saws,slayer:shop.slayer}),
   runs:await rpc<Record<string,Schedule>>('schedules',{design:model,options:shop.schedule})}
 const operation=await prepareJob(bench,{orders:{},paired:false,armFirst:{'AB-D':'B','BC-N':'C'},armKit:true})
 const practiceJob=newJob(savedArm.doc,savedArm.path,'CHECK-02',operation.setup)
 const workPages=armPacket(bench,practiceJob)
 const bars=rackPlan(bench).bars
 if(workPages.length!==30||workPages[0].links.length!==7||bars.length!==2||bars[0].left!==127.71||bars[1].left!==146.18)
    throw Error('Moving stock and shop packet check failed.')
 const fork=await rpc<Doc>('new',{bike:'trail',name:'Fork self check',patch:{forkBuild:{kind:'unicrown',dropout:'barrel',lower:true}}})
 const landed=await solveDesign(fork),inputs=fork.design
 const blades={...ctx,doc:fork,s:landed,pats:await rpc<Pattern[]>('patterns',{design:inputs}),runs:await rpc<Record<string,Schedule>>('schedules',{design:inputs,options:shop.schedule})}
 const checks=produce(blades,{...task,pack:forkJob})
 if(fork.version!==3||!checks.some(q=>q.name==='Fork marking key')||checks.filter(q=>q.operation==='bend').length!==2||!forkDxf(blades).file().includes('FRONT_FBL_SKIN'))throw Error('Missing fork layout or blade sheets.')
 const serialized=await rpc<string>('save',{doc:fork,path:''})
 const copy=await rpc<FileResult>('open',{target:serialized})
 if(copy.doc.version!==3||copy.doc.design.forkBuild?.kind!=='unicrown')throw Error('Custom fork file check failed.')
 let examples=0
 if(opts.hasExamples)for(const exercise of opts.exercises??[]){
   const file=await rpc<FileResult>('practice',{exercise})
   if(file.path||!file.source?.endsWith('.velo')||file.doc.name!==exercise)throw Error('Practice file is not an independent copy.')
   examples++
 }
 const fittedEnds=Object.values(s.tubes).reduce((n,t)=>{
     const skin=fittedSide(t)
     return n+Number(skin.a.length===73)+Number(skin.b.length===73)
 },0)
 if(fittedEnds<7)throw Error('Frame miter previews missing.')
 const reference=parseHardwareMesh('part.obj',new TextEncoder().encode('v 0 0 0\nv 80 0 0\nv 80 50 0\nv 0 50 0\nf 1 2 3 4').buffer)
 const projection=meshPicture(reference,'XY',false)
 const marks={zero:pt(22,40),cs:pt(49,43),ss:pt(35,17)}
 const map=mapHardware({doc:next,s},{marks,scale:1,yoke:false,left:false,reverse:false,driveOnly:false,csInset:-3.25,ssInset:1.25,width:40})
 if(!projection.png.startsWith('iVBOR')||!map||map.patch.g?.csEndX!==27||map.patch.g.ssEndY!==23)throw Error('Hardware preview missing.')
 const changed=await rpc<Doc>('update',{doc:next,patch:map.patch})
 verifyHardware({doc:changed,s:await solveDesign(changed)},map.points,false)
 const stepTriangles=await testKernel()
 const feedback=window.ipc?await feedbackCheck():null
 return {feedback,serverPresent:!!opts.mcpPath,updateState:appUpdates.state,stemFitStack:fitStem.m.stemFitStack,stepTriangles,hardwarePoints:map.affected.length,fittedEnds,decal,badge,armWorkPages:workPages.length,armBars:bars.length,armPages:armPages.length,armGuideParts:armGuide.files.length,axlePages:axlePages.length,laborCents:result.recorded,boardPages:boardPages.length,patternPages:patternedSheets.length,rockerPages:plateCards.length,shockPositions:mounts.positions.length,forkPages:checks.length,motionTravel:curve.travel,motionPages:reportPages.length,frameGrams:s.weights.frame,bikeGrams:s.weights.complete,millSteps:sequence.rows.length,changes:changes.rows.length,comparison:report.length,previous:earlier.revision,version:opts.version,releases:releases.length,paperCodes:compare.kept,guideKitBytes:data.byteLength,examples,manual:!!opts.hasGuide,revision:next.revision,testReach:s.m.reach,pages:pages.length,frameEntities:drawing.entities.length,contacts:fits.contacts.length}
}

