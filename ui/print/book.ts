import {Doc,Scene,Pattern,Schedule,Print,Shop,tubeLabel,activeIds} from '../types'
import {movingSheets,ArmMode} from '../linkage/memberPrint'
import {PrintCtx,Sheet} from './draft'
import {hardwareSheets} from './hardware'
import {partChecks} from './partChecks'
import {rackSheets} from './rack'
import {stockPages,cutSheets} from './stock'
import {stackSheet} from './tooling'
import {fixtureSheet} from './fixture'
import {wrapIssue} from '../endStock'
import {wrapPages} from './wraps'
import {fullWrapPages} from './fullWrap'
import {contactSheet} from './contact'
import {millCard} from './mill'
import {guideCard} from './guides'
import {stripSheets} from './strips'
import {runCard,stayTemplates,StayMode} from './stays'

import {StayPair} from '../rear'
import {slayerSheet} from './slayer'
import {reliefSheets} from './reliefs'
import {rearSheets} from './rear'
import {fittingLayout,fittingBands} from './fittings'
import {bossSheets} from './mounts'
import {bagSheets} from './bags'
import {bridgeSheet} from './bridges'
import {gapsReport} from './gaps'
import {FrameOptions,designReport,fullFrame,frameDefault,riderReport} from './frame'
import {buildSheet,wheelReport} from './spec'
import {weightSheet} from './weights'
import {cableSheets} from './cables'
import {makePacket,scaleTest,PackOptions} from './packet'
import {rockerSheets,rockerSummary} from '../linkage/platePrint'
import {forkFull,forkSheets} from '../fork/print'
import {BoardSet,boardSheets} from '../linkage/boardPrint'
import {motionSheets} from '../linkage/print'
export const jobs={
 Design:'Design drawing',
 Full:'Full-size frame · 1:1',
 Pack:'Workshop packet',
 Spec:'Build specification',
 Weights:'Estimated weight',
 Fit:'Rider position',
 Wheels:'Wheels & gearing',
 Clearance:'Stay clearance',
 Suspension:'Suspension study',
 Board:'Pivot board & cards · 1:1',
 Rockers:'Rocker plates & templates',
 Arms:'Moving arms · bends & wraps',
 Stays:'Stay drawings',
 Hardware:'Dropouts & yokes',
 HardwareFull:'Hardware checks · 1:1',
 Rear:'Installed stay pair',
 RearFull:'Installed top view · 1:1',
 Bridges:'Stay bridges',
 Reliefs:'Stay reliefs · reference + 1:1',
 Mounts:'Bottle & cargo bosses',
 Bags:'Bag drawings & templates',
 Cables:'Cable routing',
 Fittings:'Cable fitting schedule',
 Bands:'Fitting bands · 1:1',
 Bends:'Bender record',
 Strips:'Blank marking strips · 1:1',
 Slayer:'Cobra Stay Slayer',
 Notching:'Mill setup sheets',
 Contacts:'Joint checks',
 Guides:'Tracing guides · PDF + STL',
 Wrap:'Paper miter wraps',
 Sleeve:'Full-length tube wrap · 1:1',
 Fork:'Fork jig & cutting list',
 ForkFull:'Fork templates · 1:1',
 Fixture:'Fixture setup',
 Tooling:'Fixture tooling',
 Cut:'Tube cut list',
 Stock:'Individual stock reports',
 Rack:'Stock planner',
 Scale:'Printer scale check'
}
export type Job=keyof typeof jobs
export type Layout={bagId?:string,bagMode?:'maker'|'template'|'both',armMode?:ArmMode,armPick?:string,boardSet?:BoardSet,rockerFull?:boolean,tooling?:boolean,kind:Job,pair?:StayPair,station?:number,id:string,mode:StayMode,end:'A'|'B',record:boolean,onlyRecord:boolean,both:boolean,notch:boolean,frame?:FrameOptions,pack?:PackOptions,gap?:string}
export type Batch=PrintCtx&{bagUnit?:import('../types').Unit,bagDigits?:number,motion?:import("../linkage/model").Report,pairedJob?:boolean,armFirst?:Record<string,string>,orders?:Record<string,'A'|'B'>,rack?:import('../rack').StockRack,slayer?:import('../slayer').SlayerPlan[],pats:Pattern[],runs:Record<string,Schedule>}
export const needsNotch=(kind:Job)=>['Contacts','Notching','Wrap','Sleeve','Guides'].includes(kind)
export function eligible(ctx:Batch,kind:Job){
 const all=activeIds(ctx.doc.design,ctx.s)
 if(kind==='Rack')return all.filter(id=>id!=='ht'&&id!=='bb')
 if(kind==='Stock')return all
 if(kind==='Bridges')return all.filter(i=>i==='cbr'||i==='sbr')
 if(kind==='Hardware'||kind==='HardwareFull')return all.filter(i=>ctx.s.stayJoints?.some(f=>f.spec.id===i)||ctx.doc.design.hoods?.some(h=>h.id===i))
 if(kind==='Stays')return all.filter(i=>/^(cs|ss)/.test(i))
 if(needsNotch(kind))return all.filter(id=>ctx.pats.some(p=>p.id===id))
 return all.filter(id=>!['bb','ht','cbr','sbr','fs','fc','fcL'].includes(id))
}
export function gather(ctx:Batch,kind:Job,id:string){
 const group=eligible(ctx,kind)
 if(id==='all')return group
 if(id==='fork')return group.filter(i=>i.startsWith('f'))
 if(id==='main')return group.filter(i=>['tt','dt','st','brace'].includes(i)||/^x[1-8]$/.test(i))
 if(id==='stays')return group.filter(i=>kind==='Stays'?['cs','ss'].includes(i):['cs','ss','csL','ssL','cbr','sbr'].includes(i))
 // A stale tube selection must not silently generate a cut for a different tube.
 return group.includes(id)?[id]:needsNotch(kind)?[]:group.slice(0,1)
}
export function produce(ctx:Batch,opt:Layout):Sheet[]{
 const {kind,id,mode}=opt,ids=gather(ctx,kind,id)
 if(needsNotch(kind)&&!ids.length)throw Error('No modeled notch for this selection. Choose a tube with a solved joint.')
 if(kind==='Fork')return forkSheets(ctx)
 if(kind==='ForkFull')return forkFull(ctx)
 if(kind==='Design')return [designReport(ctx,opt.frame??frameDefault)]
 if(kind==='Full')return fullFrame(ctx,opt.frame??frameDefault)
 if(kind==='Spec')return [buildSheet(ctx)]
 if(kind==='Weights')return [weightSheet(ctx)]
 if(kind==='Fit')return [riderReport(ctx)]
 if(kind==='Wheels')return [wheelReport(ctx)]
 if(kind==='Arms')return ctx.motion?movingSheets(ctx,ctx.motion,opt.armMode,opt.armPick):[]
 if(kind==='Board')return ctx.motion?boardSheets(ctx,ctx.motion,opt.boardSet):[]
 if(kind==='Rockers')return ctx.motion?(opt.rockerFull===false?rockerSummary:rockerSheets)(ctx,ctx.motion):[]
 if(kind==='Suspension')return ctx.motion?motionSheets(ctx,ctx.motion):[]
 if(kind==='Clearance')return [gapsReport(ctx,opt.gap)]
 if(kind==='Scale')return [scaleTest(ctx)]
 if(kind==='Pack')return makePacket(ctx,opt)
 if(kind==='Hardware')return hardwareSheets(ctx,ctx.pats,ids)
 if(kind==='HardwareFull')return partChecks(ctx,ctx.pats,ids)
 if(kind==='Slayer'){
    const plans=ctx.slayer||[]
    if(!plans.length)throw Error('Wait for the stay joints to calculate.')
    return plans.flatMap(p=>[slayerSheet(ctx,p),...(p.sides.some(t=>t.tip)?[slayerSheet(ctx,p,true)]:[])])
 }
 if(kind==='Stock')return ids.flatMap(key=>stockPages(ctx,key))
 if(kind==='Rack')return rackSheets(ctx)
 if(kind==='Cut')return cutSheets(ctx)
 if(kind==='Rear'||kind==='RearFull')return rearSheets(ctx,opt.pair??'cs',opt.station,kind==='RearFull')
 if(kind==='Cables'){
    const pages=cableSheets(ctx)
    if(!pages.length)throw Error('Choose a visible cable run in Cable routing before printing.')
    return pages
 }
 if(kind==='Fittings'||kind==='Bands'){
    const pages=kind==='Bands'?fittingBands(ctx):fittingLayout(ctx)
    if(!pages.length)throw Error(kind==='Bands'?'No 1:1 bands available. Check the fitting layout, end cuts and tube sections.':'Enable a fitting in Components → Cable guides before printing.')
    return pages
 }
 if(kind==='Reliefs'){
    const list=reliefSheets(ctx)
    if(!list.length)throw Error('Enable a relief in Stays → Bends → Stay reliefs before printing.')
    return list
 }
 if(kind==='Bags'){
    const pages=ctx.s.bags.flatMap((p,i)=>p.spec.enabled&&(!opt.bagId||opt.bagId==='all'||opt.bagId===String(i+1))?
        bagSheets(ctx,i,{mode:opt.bagMode??'maker',bike:true,unit:ctx.bagUnit,digits:ctx.bagDigits}):[])
    if(!pages.length)throw Error('Choose an enabled bag in Components → Bags.')
    return pages
 }
 if(kind==='Mounts'){
    const rows=bossSheets(ctx)
    if(!rows.length)throw Error('Enable a row in Components → Cargo before printing.')
    return rows
 }
 if(kind==='Bridges'){
    if(!ids.length)throw Error('Enable at least one bridge in Stays → Bridge.')
    return ids.map(i=>bridgeSheet(ctx,i))
 }
 if(kind==='Tooling')return [stackSheet(ctx)]
 if(kind==='Fixture')return [fixtureSheet(ctx),...opt.tooling?[stackSheet(ctx)]:[]]
 if(!ids.length)throw Error('No matching tubes are available in this design.')
 if(kind==='Stays')return ids.flatMap(k=>{
   const pages:Sheet[]=[]
   if(opt.record||opt.onlyRecord)pages.push(runCard(ctx,ctx.runs[k]))
   if(!opt.onlyRecord)pages.push(...stayTemplates(ctx,k,mode))
   return pages
 })
 if(kind==='Strips')return ids.flatMap(k=>stripSheets(ctx,ctx.runs[k]))
 if(kind==='Bends')return ids.map(k=>runCard(ctx,ctx.runs[k]))
 if(kind==='Sleeve'){
    if(!ctx.pats.some(p=>p.id===id))throw Error('Select a single tube for the continuous wrap.')
    return fullWrapPages(ctx,ctx.pats,id)
 }
 if(kind==='Guides')return ids.map(k=>guideCard(ctx,k))
 if(kind==='Contacts')return ids.map(k=>contactSheet(ctx,ctx.pats,k))
 if(kind==='Notching')return ids.flatMap(k=>[millCard(ctx,ctx.pats,k),...opt.notch&&ctx.pats.some(p=>p.id===k&&!wrapIssue(p))?wrapPages(ctx,ctx.pats,[k]):[]])
 return wrapPages(ctx,ctx.pats,ids,opt.both,opt.end)
}

