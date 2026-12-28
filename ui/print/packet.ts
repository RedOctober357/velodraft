import {tubeCards} from '../floor/cards'
import {cardPages} from './cards'
import {Check,prepareReview} from './packetReview'
import {directionsFor} from '../printers'
import {fullWrapPages} from './fullWrap'
import {checklist,scopeIds,scopeName,scopeContext} from './bench'
import {shopName,shortName,profile,tubeLabel} from '../types'
import {rackPlan} from '../rack'
import {rackSheets} from './rack'
import {checkProfile} from '../stock'
import {blankAlert,extension} from '../shop'
import {PrintCtx,Sheet,C,head,foot,table,newSheet,pageMargin,note} from './draft'
import {designReport,frameDefault,plotFrame,riderReport,fullFrame} from './frame'
import {readyStays} from '../relief'
import {reliefRecords,reliefTiles} from './reliefs'
import {rearSheets} from './rear'
import {fittingLayout,fittingBands} from './fittings'
import {forkView} from '../fork/drawing'
import {forkSheets,forkFull} from '../fork/print'
import {cableSheets} from './cables'
import {bossSheets} from './mounts'
import {bagSheets} from './bags'
import {bridgeSheet} from './bridges'
import {gapsReport,gapKey,hardware,highlightedGap} from './gaps'
import {buildSheet,wheelReport} from './spec'
import {weightSheet} from './weights'
import {cutSheets,stockPages} from './stock'
import {stackSheet} from './tooling'
import {fixture} from '../jig'
import {fixtureSheet} from './fixture'
import {wrapPages} from './wraps'
import {wrapIssue} from '../endStock'
import {sawList} from './sawList'
import {hardwareSheets} from './hardware'
import {partChecks} from './partChecks'
import {slayerSheet} from './slayer'
import {contactSheet} from './contact'
import {passSheet} from './passes'
import {millCard} from './mill'
import {guideCard,planGuide} from './guides'
import {stripSheets} from './strips'
import {runCard,stayTemplates} from './stays'
import type {Batch,Layout} from './book'

const errorText=(error:unknown)=>error instanceof Error?error.message:String(error)
export function scaleTest(ctx:PrintCtx,landscape=false,profile?:string){
 const axis=landscape?'Landscape':'Portrait'
 const q=newSheet(ctx,profile==null?'Scale check':'Scale check · '+axis,landscape),m=pageMargin(ctx),w=q.w-m*2
 const label=profile==null?q.name:q.name+(profile?'   /   '+profile:'')
 const y=head(q,ctx,label,'Print at Actual size or 100%. Disable resizing and borderless enlargement. Record the page width X and height Y of the square.','1:1   /   '+(ctx.print.paper==='Roll'?'A3 roll test':ctx.print.paper)+'   /   mm')
 const x=q.w/2-50,top=(y+q.h-m-35-100)/2
 q.box(x,top,100,100,.2,C.black)
 for(let i=0;i<=100;i++){
   const a=i%10===0?4:i%5===0?2:1
   q.line(x+i,top,x+i,top+a,.16,C.black);q.line(x,top+i,x+a,top+i,.16,C.black)
   q.line(x+i,top+100-a,x+i,top+100,.16,C.black);q.line(x+100-a,top+i,x+100,top+i,.16,C.black)
   if(i%10===0){
    q.text(x+i,top-2,i,2.9,C.ink,'mono','middle')
    q.text(x-2,top+i+1,i,2.9,C.ink,'mono','end')
   }
 }
 q.circle(x+50,top+50,25,.2,C.blue);q.cross(x+50,top+50,4,C.blue)
 q.text(x+50,top+18,'100 × 100 mm',4,C.ink,'bold','middle')
 q.text(x+50,top+85,'Circle diameter 50 mm',3.4,C.navy,'bold','middle')
 q.text(x+50,top+10,'X   /   WIDTH',2.9,C.muted,'bold','middle')
 q.text(x+9,top+50,'Y   /   HEIGHT',2.9,C.muted,'bold','middle',45,-90)
 if(profile!=null){
    q.text(x+50,top+92,'X __________  mm      /      Y __________  mm',3.04,C.ink,'mono','middle',86)
 }
 note(q,{x:m,y:q.h-m-37,w,h:22},'Measure both directions',[
  'Measure between line centers with a known rule. The two diagonals should each read 141.42 mm.',
  'If either axis is off, correct the viewer or printer settings. Check the gauge on each tiled sheet again.'
 ])
 foot(q,ctx,'Verify the page size and scale before cutting.',true)
 return q
}
import {armSheets} from '../linkage/arm'
import {motionSheets} from '../linkage/print'
import {boardTemplates,boardInstructions} from '../linkage/boardPrint'
import {paperWarnings} from '../linkage/board'
import {movingGuideCard} from '../linkage/memberGuidePlan'
import {memberRecord,memberTemplates} from '../linkage/memberPrint'
import {pairName,pathKey} from '../linkage/members'
import {profileCheck} from '../linkage/memberShop'
import {rockerFull,rockerSummary} from '../linkage/platePrint'
import {plateIssues} from '../linkage/plates'
import {held,val} from '../linkage/model'
export const sectionDefaults={
 geometry:true,spec:true,cables:false,bags:false,bagTemplates:false,fork:true,forkFull:false,pivotBoard:false,moving:true,movingGuides:false,movingFull:false,movingMarks:false,movingWraps:false,rockers:true,rockerFull:false,weights:false,wheels:true,fit:true,gaps:true,arms:false,jig:true,cut:true,tracker:true,rear:true,hardware:true,slayer:true,
 hardwareFull:false,stock:false,rack:false,records:true,saws:true,mills:true,cards:false,passes:false,contacts:false,guides:false,wraps:false,strips:false,layouts:false,frame:false
}
export type PackKey=keyof typeof sectionDefaults
export type PackOptions=Partial<Record<PackKey,boolean>>&{scope?:string,byTube?:boolean,longWraps?:boolean}
export const packDefault={...sectionDefaults,scope:'all',byTube:false,longWraps:false}
export const setupOnly={...packDefault,rockers:false,moving:false,spec:false,wheels:false,fit:false,gaps:false,tracker:false,rear:false,hardware:false}
export const allRecords={...packDefault,bags:true,bagTemplates:true,hardwareFull:true,forkFull:true,pivotBoard:true,movingFull:true,movingMarks:true,movingWraps:true,movingGuides:true,rockerFull:true,weights:true,arms:true,stock:true,rack:true,contacts:true,passes:true,guides:true,wraps:true,strips:true,layouts:true,frame:true}
export const rockerJob={...setupOnly,geometry:true,tracker:false,fork:false,jig:true,cut:false,saws:false,slayer:false,records:false,mills:false,gaps:true,arms:true,rockers:true,rockerFull:true,moving:true,movingFull:true,movingMarks:true,movingWraps:true}
export const forkJob={...setupOnly,scope:'fork',geometry:false,byTube:true,tracker:true,jig:false,fork:true,forkFull:true,slayer:false,strips:true,wraps:true,passes:true}
export const stayJob={...setupOnly,scope:'stays',hardwareFull:true,byTube:true,tracker:true,jig:false,rear:true,hardware:true,layouts:true,strips:true}
export const millJob={...setupOnly,jig:false,tracker:true,records:false,slayer:false,byTube:true,wraps:true,longWraps:true}
export const guideJob={...setupOnly,geometry:false,jig:false,tracker:true,records:false,slayer:false,byTube:true,mills:false,guides:true}
export function makePacket(ctx:Batch,opt:Layout,skip?:ReadonlySet<number>):Sheet[]{
 const pack={...packDefault,...opt.pack},{doc,s}=ctx
 const ids=scopeIds(ctx,pack.scope),groups:{title:string,pages:Sheet[]}[]=[]
 if(!ids.length)throw Error(scopeName(pack.scope)+' is unavailable on this bike. Choose another set of tubes.')
 const scoped=pack.scope!=='all',local=scoped?scopeContext(ctx,ids):ctx
 const hasPair=(prefix:string)=>ids.includes(prefix)||ids.includes(prefix+'L')
 const forkOnly=pack.scope==='fork'&&!pack.geometry&&!pack.spec&&!pack.fit&&!pack.gaps&&!pack.jig&&!pack.frame
 const withMoving=!!doc.design.linkage?.hardware.members&&(pack.moving||pack.movingFull||pack.movingMarks||pack.movingWraps||pack.movingGuides)
 if(withMoving&&!ctx.motion?.armTubes?.length)throw Error('Wait for the moving arm study before preparing these pages.')
 const moving=withMoving?ctx.motion!.armTubes!:[]
 const armNote=(message:string)=>/^([A-Z]{2}) (Drive|Non-drive) · /.test(message)
 const plateChecks=!!s.motion?.rockers?.length&&(pack.rockers||pack.rockerFull||pack.gaps)
 const isPlate=(msg:string)=>s.motion?.rockers?.some(p=>plateIssues(p).some(v=>msg===p.key+' · '+v))
 const issues:Check[]=s.issues.filter(a=>!forkOnly||a.area==='fork'||ids.includes(a.area)||a.area==='ht'||a.area==='headset'||a.area==='front')
   .filter(a=>!a.target?.startsWith('cut/')&&(!pack.gaps||!a.target?.startsWith('suspension-'))&&!(withMoving&&a.target==='suspension-hardware'&&armNote(a.text))&&!(plateChecks&&a.target==='suspension-hardware'&&isPlate(a.text)))
   .map(a=>[a.level==='error'||a.target==='suspension-hardware'||a.target==='suspension-overlap'?'HOLD':'Review',tubeLabel[a.area]?shortName(a.area):a.area,a.text,
     a.target==='suspension-hardware'?armNote(a.text)?'moving':isPlate(a.text)?'plates':'shock':
      a.target==='suspension-overlap'?'overlap':a.target==='suspension-sweep'?'clearance':
      a.target?.startsWith('joint/')?'joint':a.area==='fork'?'fork':a.area==='linkage'?'suspension':undefined,a.area])
 for(const warning of new Set(doc.sourceWarnings||[]))issues.push(['Import','Source',warning])
 const group=(title:string,list:Sheet[])=>{if(list.length)groups.push({title,pages:list})}
 const series=(title:string,list:string[],make:(i:string)=>Sheet[],operation='')=>group(title,list.flatMap(i=>{
  try{
    const pages=make(i)
    for(const page of pages){page.operation=operation;page.tube=i}
    return pages
  }catch(error){issues.push(['Omitted',shortName(i),title+' · '+errorText(error)]);return []}
 }))
 const tracker=pack.tracker?newSheet(ctx,'Bench checklist'):undefined
 if(tracker)group(tracker.name,[tracker])
 if(pack.geometry)group('Frame geometry',[designReport(ctx,{...frameDefault,paint:true})])
 group([pack.spec?'Parts':'',pack.wheels?'wheels':'',pack.fit?'rider fit':''].filter(Boolean).join(' / ').replace(/^./,c=>c.toUpperCase()),
    [...pack.spec?[buildSheet(ctx)]:[],...pack.wheels?[wheelReport(ctx)]:[],...pack.fit?[riderReport(ctx)]:[]])
 if(pack.weights)group('Estimated weight',[weightSheet(ctx)])
 if(pack.cables)group('Cable routing',cableSheets(ctx))
 if(pack.bags||pack.bagTemplates){
    const mode=pack.bags?(pack.bagTemplates?'both':'maker'):'template'
    for(const [i,p] of (s.bags??[]).entries()){
       if(!p.spec.enabled)continue
       const fork=p.spec.kind==='fork'
       let side:'left'|'right'|undefined
       if(scoped&&fork){
          const left=ids.includes('fbL'),right=ids.includes('fb')
          if(!left&&!right)continue
          if(left!==right)side=left?'left':'right'
          if(side&&p.spec.side!=='both'&&(p.spec.side??'right')!==side)continue
       }else if(scoped&&!p.ties?.some(t=>ids.includes(t.spec.tube)))continue
       if(!p.outline.length){issues.push(['HOLD','Bag '+(i+1),'Resolve the bag outline before printing.']);continue}
       group('Bag '+(i+1)+' · '+(mode==='template'?'Full size':mode==='both'?'Drawings and templates':'Maker drawings'),bagSheets(ctx,i,{mode,bike:true,side,unit:ctx.bagUnit,digits:ctx.bagDigits}))
    }
 }
 if(doc.design.linkage&&pack.gaps){
    if(!ctx.motion)throw Error('The suspension study must finish before the packet can be prepared.')
    group('Suspension study',motionSheets(ctx,ctx.motion))
    for(const warning of ctx.motion.warnings)issues.push(['Review','Suspension',warning,'suspension','linkage'])
    for(const msg of ctx.motion.hardware.holds)if(!isPlate(msg)&&!(withMoving&&armNote(msg)))issues.push(['HOLD','Suspension',msg,armNote(msg)?'moving':'shock','linkage'])
    for(const g of held(ctx.motion)){
      const overlap=g.value<0
      const where=val(g.compression,2)+' mm shock and '+val(g.fork,2)+' mm fork'
      const msg=`${g.check} · ${g.side} · ${val(g.value,2)} mm (need ${val(g.minimum,1)} mm) at ${where}.`
      issues.push([overlap?'HOLD':'Review','Suspension',msg,overlap?'overlap':'clearance','linkage'])
    }
 }
 const withBoard=!!doc.design.linkage&&pack.pivotBoard
 if(withBoard){
    if(!ctx.motion)throw Error('Wait for the pivot board to calculate.')
    group('Pivot coordinates',boardInstructions(ctx,ctx.motion))
    for(const msg of paperWarnings(ctx.motion))issues.push(['Review','Suspension',msg,'board','linkage'])
 }
 const withPlates=!!s.motion?.rockers?.length
 if(withPlates&&(pack.rockers||pack.rockerFull||pack.gaps)){
   if(!ctx.motion&&(pack.rockers||pack.rockerFull))throw Error('Wait for the suspension study before preparing the rocker sheets.')
   for(const p of s.motion!.rockers!){
     const holds=plateIssues(p)
     for(const msg of holds)issues.push(['HOLD',p.key+' plates',msg,'plates'])
     if(pack.rockerFull&&holds.length)issues.push(['Omitted',p.key+' templates','Resolve the rocker holds before printing full size.','plateTemplates'])
   }
   if(pack.rockers||pack.rockerFull&&s.motion!.rockers!.some(p=>plateIssues(p).length))group('Rocker dimensions',rockerSummary(ctx,ctx.motion!))
 }
 for(const m of moving){
   for(const hold of m.holds)issues.push(['HOLD',pairName(m),hold,'moving','linkage'])
   for(const issue of profileCheck(ctx.shop,m))issues.push(['Review',pairName(m),issue,'moving','linkage'])
   if(pack.movingWraps&&!m.wrapReady)issues.push(['Omitted',pairName(m)+' wraps',m.missing.length?'Measure the targets at '+m.missing.join(' and ')+'.':'Clear this arm’s holds.','movingSheets','linkage'])
   if((pack.movingFull||pack.movingMarks)&&m.developed==null)issues.push(['Omitted',pairName(m)+' layout','Correct the bend stations and radii.','movingSheets','linkage'])
 }
 if(moving.length&&pack.moving)group('Moving arm records',moving.flatMap(m=>memberRecord(ctx,ctx.motion!,m,ctx.armFirst?(ctx.armFirst[pathKey(m)]||m.code[0]):undefined)))
 if(moving.length&&pack.movingGuides){
    const guides=moving.map(m=>movingGuideCard(ctx,m))
    for(const q of guides)for(const g of q.armGuides??[]){
       if(g.hold)issues.push(['Omitted',g.id,'Arm tracing STL · '+g.hold,'guide','linkage'])
       else if(g.changes.length)issues.push(['Review',g.id,g.changes.join(' · '),'guide','linkage'])
    }
    group('Arm guide placement',guides)
 }
 if(doc.design.linkage&&pack.arms)group('Crank sweep',armSheets(ctx))
 if(!doc.design.linkage&&(pack.gaps||pack.arms)){
    const highlights=new Set([...(pack.gaps?[highlightedGap(ctx,opt.gap)]:[]),...(pack.arms?s.gaps.filter(c=>c.kind==='arm'):[])])
    group('Clearance',Array.from(highlights,c=>{
      const page=gapsReport(ctx,gapKey(c))
      page.name='Clearance · '+hardware(ctx,c)+' · '+shortName(c.id)
      return page
    }))
 }
 const withFork=!!doc.design.forkBuild&&ids.some(i=>i.startsWith('f'))
 if(withFork&&pack.fork)group('Fork setup',forkSheets(ctx))
 if(pack.jig)group('Frame jig setup',[fixtureSheet(ctx)])
 if(pack.cut)group('Tube cut list',cutSheets(ctx,scoped?ids:undefined))
 if(pack.rack){
   const plan=rackPlan(ctx,scoped?ids:undefined)
   if(!plan.needs.length)issues.push(['Omitted','Stock plan','Use individual stock reports for the head tube and BB shell.'])
   else{
     group('Stock planner',rackSheets(ctx,ids,plan))
     for(const row of plan.needs)if(row.blocked&&row.arm)issues.push(['HOLD',pairName(row.arm),row.reason||'Check both arm ends.','movingSheets','linkage'])
     if(plan.bars.some(b=>b.trial))issues.push(['Review','Trial stock layout','Check other arrangements for a better yield.'])
     const review=plan.needs.filter(r=>!r.blocked&&!r.group&&r.message!=='Fits')
     if(review.length)issues.push(['Review','Stock plan',review.length+' tubes need a measured blank or a stock check. Verify the saw, offcuts and the physical taper.'])
   }
 }
 const extensions:string[]=[]
 for(const id of ids){
  const t=s.tubes[id],reason=checkProfile(profile(doc.design,id),t)
  if(reason)issues.push([t.form_ok&&t.pattern_ok?'Review':'HOLD',shortName(id),reason+' · Check the tube stock and contour before cutting.','profile'])
  const sc=ctx.runs[id]
  if(sc&&!sc.error&&!sc.provisional&&(pack.cut||pack.stock||pack.rack||pack.guides||((pack.records||pack.strips)&&t.bends.length))){
    if(blankAlert(sc))issues.push(['Review',shortName(id),blankAlert(sc),'stock'])
    if(extension(sc))extensions.push(shortName(id)+' '+extension(sc)+' mm')
  }
  for(const p of ctx.pats.filter(p=>p.id===id)){
    if(p.issue)issues.push(['HOLD',shortName(id)+' · '+p.end,p.issue,'contour'])
    else if(p.approximation)issues.push(['Estimate',shortName(id)+' · '+p.end,'Changing oval. Its flat wrap is approximate. Check the shaped guide against an offcut.'])
  }
 }
 if(extensions.length)issues.push(['Review','Blank length','Extended to cover projecting tips. '+extensions.join(' / ')+'. Confirm extra stock for workholding and finishing.'])
 const rig=fixture(ctx,ctx.shop)
 if(pack.jig)for(const label of rig.warnings)issues.push(['Review','Fixture',label])
 if(pack.jig&&(rig.adapter||rig.j.raw||rig.j.left||rig.j.right||rig.j.bare))group('Fixture tooling',[stackSheet(ctx)])
 if(pack.rear)group('Installed stay pairs',[...hasPair('cs')?rearSheets(ctx,'cs'):[],...hasPair('ss')?rearSheets(ctx,'ss'):[]])
 if(!s.motion&&(pack.hardware||pack.rear))group('Dropout and yoke joints',hardwareSheets(ctx,ctx.pats,ids))
 if(!s.motion&&pack.hardwareFull)group('Hardware checks · 1:1',partChecks(ctx,ctx.pats,ids))
 if(pack.hardware){
    group('Bosses, guides and stay reliefs',[...bossSheets(local),...fittingLayout(local),...reliefRecords(local)])
    series('Bridge placement',ids.filter(id=>id==='cbr'||id==='sbr'),i=>[bridgeSheet(ctx,i)],'bridge')
 }
 if(pack.fork&&!pack.hardware&&ids.some(k=>k==='fb'||k==='fbL')){
    const blades=ids.filter(k=>k==='fb'||k==='fbL')
    group('Fork blade bosses',bossSheets(scopeContext(ctx,blades)))
 }
 if(pack.slayer&&ctx.slayer){
    group('Stay Slayer · paired setups',ctx.slayer.filter(p=>hasPair(p.pair)).flatMap(p=>{
        for(const issue of p.holds)issues.push(['HOLD',p.pair.toUpperCase()+' pair',issue,'slayer'])
        const tips=p.sides.some(t=>t.tip)
        if(tips)for(const issue of p.tipHolds)issues.push(['HOLD',p.pair.toUpperCase()+' · A',issue,'slayer'])
        if(p.preview)issues.push(['Review','Stay Slayer','Confirm fixture measurements before using a paired setup.'])
        return [slayerSheet(ctx,p),...tips?[slayerSheet(ctx,p,true)]:[]]
    }))
 }
 const jointIds=ids.filter(i=>ctx.pats.some(p=>p.id===i))
 const millIds=ctx.pairedJob?jointIds.filter(id=>!ctx.slayer?.some(p=>id===p.pair||id===p.pair+'L')):jointIds
 const bendIds=ids.filter(i=>s.tubes[i].bends.length>0)
 if(pack.saws&&jointIds.length)group('Hole saw list',sawList(ctx,ids))
 const first=groups.length
 if(pack.stock)series('Stock profiles',ids,i=>stockPages(ctx,i),'stock')
 if(pack.records)series('Bender records',bendIds,i=>[runCard(ctx,ctx.runs[i])],'bend')
 if(pack.contacts)series('Joint checks',jointIds,i=>[contactSheet(ctx,ctx.pats,i)],'contact')
 if(pack.passes)series('Pass order',millIds,i=>[passSheet(ctx,ctx.pats,i,ctx.orders?.[i])],'passes')
 if(pack.cards)series('Shop cards and QR codes',ids,i=>cardPages(ctx,tubeCards(ctx,i,ctx.orders?.[i])),'cards')
 if(pack.mills)series('Mill setups',millIds,i=>[millCard(ctx,ctx.pats,i,ctx.orders?.[i])],'mill')
 if(pack.guides)series('Tracing guides',jointIds,i=>{
    const card=guideCard(ctx,i)
    for(const g of card.guides||[]){
       if(g.hold)issues.push(['Omitted',g.p.guideId,'Tracing STL · '+g.hold,'guide',g.p.id,g.p.end])
       else if(g.changes.length)issues.push(['Review',g.p.guideId,'Tracing guide · '+g.changes.join(' · '),'guide',g.p.id,g.p.end])
    }
    return [card]
 },'guide')
 const afterSetup=groups.length
 if(pack.strips)series('Bend marking strips · 1:1',bendIds,i=>stripSheets(ctx,ctx.runs[i],pack.guides?ctx.pats.filter(p=>p.id===i).map(p=>planGuide(p,ctx.shop.guide,ctx.runs[i])):[]),'strip')
 if(pack.wraps)series(pack.longWraps?'Full and end wraps · 1:1':'Paper wraps · 1:1',jointIds,i=>{
    if(pack.longWraps&&!s.tubes[i].bends.length){
      try{return fullWrapPages(ctx,ctx.pats,i)}
      catch(error){issues.push(['End wraps',shortName(i),errorText(error)])}
    }
    const ends=ctx.pats.filter(p=>p.id===i)
    if(ends.some(p=>!wrapIssue(p)))for(const p of ends){
       if(!p.issue&&wrapIssue(p))issues.push(['Omitted',shortName(i)+' · '+p.end,'Paper wrap · '+wrapIssue(p),'wrap'])
    }
    return wrapPages(ctx,ctx.pats,[i])
 },'wrap')
 if(pack.layouts)series('Stay drawings · 1:1',ids.filter(i=>/^(cs|ss)/.test(i)),i=>stayTemplates(ctx,i,'both'),'art')
 if(pack.layouts)series('Stay reliefs · 1:1',readyStays(local),id=>reliefTiles(ctx,id),'relief')
 const full=groups.splice(afterSetup)
 const work=pack.byTube?groups.splice(first):[]
 if(withBoard){
    try{group('Pivot board · 1:1',boardTemplates(ctx,ctx.motion!))}
    catch(error){issues.push(['Omitted','Pivot board',errorText(error),'boardSheets','linkage'])}
 }
 for(const [on,mode,label] of [[pack.movingFull&&pack.movingMarks,'pair','Arm layouts and strips'],[pack.movingFull&&!pack.movingMarks,'layout','Arm layouts'],[pack.movingMarks&&!pack.movingFull,'marks','Arm bend strips'],[pack.movingWraps,'wrap','Arm wraps']] as const){
   if(!on||!moving.length)continue
   const pages:Sheet[]=[]
   for(const m of moving)try{pages.push(...memberTemplates(ctx,m,mode))}
   catch(error){issues.push(['Omitted',pairName(m)+' '+label,errorText(error),'movingSheets','linkage'])}
   group(label+' · 1:1',pages)
 }
 if(withPlates&&pack.rockerFull){
    try{group('Rocker templates · 1:1',rockerFull(ctx,ctx.motion!))}
    catch(error){issues.push(['Omitted','Rocker templates',errorText(error)])}
 }
 if(withFork&&pack.forkFull){
    try{group('Fork templates · 1:1',forkFull(ctx))}
    catch(error){issues.push(['Omitted','Fork templates',errorText(error)])}
 }
 if(pack.frame){
   try{group('Frame layout · 1:1',fullFrame(ctx,{...frameDefault,view:'frame',dimensions:false,centers:true,markup:false}))}
   catch(error){issues.push(['Omitted','Frame layout',errorText(error)])}
 }
 if(pack.wraps)group('Fitting bands',fittingBands(local))
 if(pack.byTube){
    const sets=[...work,...full].flatMap(set=>set.pages)
    for(const id of ids)group(shopName(id),sets.filter(q=>q.tube===id))
 }else groups.push(...full)
 // A driver can scale the same paper differently in landscape and portrait.
 // Choose gauges from the unfiltered set, keeping tile indices stable when
 // a partial reprint omits the last tile of a particular orientation.
 const tests=directionsFor(groups.flatMap(g=>g.pages))
 if(tests.length){
   const pages=tests.map(d=>scaleTest(ctx,d==='landscape',''))
   groups.splice(pack.byTube?first:afterSetup,0,{title:'Printer check',pages})
 }
 if(!groups.length)throw Error('Choose at least one available section for your packet.')
 const q=newSheet(ctx,'Workshop packet'),m=pageMargin(ctx),w=q.w-m*2
 const list:Sheet[]=[q]
 const review=prepareReview(ctx,q,list,issues,groups.length)
 const {inline}=review
 const range=(start:number,end:number)=>start===end?String(start):start+' – '+end
 const rows:string[][]=list.length>1?[['Review before use',String(list.length-1),range(2,list.length)]]:[]
 // Tile selection uses indices in the unfiltered preview. Rebuild the page
 // counts, each link destination and the printed headers in output order.
 let cursor=list.length,omitted=0
 for(const part of groups){
  const kept=part.pages.filter((page,i)=>!page.tile||!skip?.has(cursor+i))
  cursor+=part.pages.length
  const lost=part.pages.length-kept.length
  omitted+=lost
  if(!kept.length)continue
  rows.push([part.title+(lost?' · '+lost+' skipped':''),String(kept.length),range(list.length+1,list.length+kept.length)])
  for(const page of kept)page.section=part.title
  list.push(...kept)
 }
 if(tracker)checklist(tracker,ctx,ids,list,pack.scope,omitted>0)
 const y=head(q,ctx,scoped?q.name+' · '+scopeName(pack.scope):q.name,omitted?'Partial set · '+omitted+' tiles skipped. Match tile labels to the map before assembly. Only 1:1 sheets are actual size.':pack.scope==='fork'?'Steerer and mirrored fork legs   /   A starts at the dropout on a blade and at the steerer on a crown tube.':scoped?'Selected tube sheets only. Frame reports and warnings cover the bike. Stay fixtures use both sides. Print 1:1 at actual size.':'Reference drawings and bench records   /   Only sheets marked 1:1 are actual size.',list.length+' sheets')
 const available=q.h-m-37-y-4-review.space
 const rowH=Math.min(8.1,(available-28)/(rows.length+1))
 const height=available-rowH*(rows.length+1)
 if(forkOnly){
   const k=Math.max(1,72/height),a=forkView(ctx,'front',w*k*.5,height*k,{dimensions:false}),b=forkView(ctx,'side',w*k*.5,height*k,{dimensions:false})
   q.place(a,m,y,1/k);q.place(b,m+w/2,y,1/k)
   q.line(m+w*.5,y+4,m+w*.5,y+height-4,.21,C.soft)
 }else plotFrame(q,ctx,{...frameDefault,paint:true,dimensions:false,markup:false},{x:m,y,w,h:height})
 const contentsEnd=table(q,m,y+height+3,w,[['Contents · select a section',-127],['Sheets',29],['Pages',36]],rows,{h:rowH,size:Math.min(3.1,.53*rowH),accent:[2],warn:review.count&&!inline?[0]:[]})
 for(const [i,row] of rows.entries())q.links.push({rect:{x:m,y:y+height+3+rowH*(i+1),w,h:rowH},index:parseInt(row[2],10)-1,title:row[0]})
 if(inline)review.draw(contentsEnd+3)
 note(q,{x:m,y:q.h-m-35,w,h:22},review.count?review.summary+'    /    Check before cutting':'Verify the setup before cutting',[
   inline?'HOLD means stop on this joint. Correct any omitted drawings. Check estimates against the parts.':
   'Use the revision shown on each sheet. Confirm the marked A and B ends, drive side, die and bender zero.',
   'Print at actual size and measure both axes. Test on an offcut before committing the finished tubing.'
 ],!!review.count||omitted>0)
 foot(q,ctx,'Workshop record   /   '+doc.name+'   /   Rev '+doc.revision)
 list.forEach((page,i)=>{
  if(i>0)page.links.push({rect:{x:m,y:m,w:page.w-2*m,h:13},index:0,title:'Workshop packet contents'})
  const badge=page.items.find(a=>a.type==='text'&&a.value===page.scaleLabel)
  if(badge?.type==='text')badge.value='p. '+(i+1)+'   /   '+badge.value
 })
 return list
}

