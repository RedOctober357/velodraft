import {Position,WorkOrder,lastSetup,stateName,statuses,tag} from '../jobs'
import {shopName} from '../types'
import {compact} from '../math'
import {directionsFor} from '../printers'
import {armOrder,firstJoint,movingOperations,memberHold} from '../linkage/memberJob'
import {deg,mm,pathKey} from '../linkage/members'
import {clockLabel,memberSetting,spin} from '../linkage/memberShop'
import {faceRow,memberRecord,memberTemplates} from '../linkage/memberPrint'
import {armGuidePlan,movingGuideCard} from '../linkage/memberGuidePlan'
import type {Report as Motion} from '../linkage/model'
import {sheetCode} from './changes'
import {Report} from './report'
import {C,PrintCtx,Sheet,newSheet,head,foot,pageMargin,note,table} from './draft'
import type {Batch} from './book'
import {rackPlan} from '../rack'
import {cutSheets} from './stock'
import {rackSheets} from './rack'
import {plotFrame,frameDefault} from './frame'
import {scaleTest} from './packet'

export type JobContext=PrintCtx&{motion?:Motion}
const num=(n:number|null|undefined)=>n==null?'—':compact(n,2)
const stopped=(l:Position)=>['blocked','review','hold','rework'].includes(l.state)

// Keep the actual feed edge, the physical hand and both end pictures together.
// Never combine saved work with current geometry from an unrelated edition.
export function armTraveler(ctx:JobContext,job:WorkOrder,lines:Position[],templates=false,includeGauges=true){
 const setup=lastSetup(job),id=lines[0].op.tube,[a,b]=id,part=tag(job,id)
 const motion=ctx.motion,m=motion?.armTubes?.find(v=>pathKey(v)===id)
 if(!m||!motion)throw Error('Load the current suspension study to print '+part+'.')
 const ops=movingOperations(m,setup.shop,setup)
 if(ops.length!==lines.length||ops.some((op,i)=>lines[i].op.id!==op.id||lines[i].op.hash!==op.hash))
    throw Error('Check the current setup for '+part+' before printing.')
 const local={...ctx,shop:setup.shop}
 const first=firstJoint(id,setup),order=armOrder(id,setup),packet=sheetCode(setup.record.id)
 const label=part+'   /   '+shopName(id)
 const r=new Report(local,label,'Mill '+order+'   /   Raw '+a+' zero   /   '+(m.material||'Round')+'   /   Ø'+mm(m.od,3)+' × '+mm(m.wall,3)+' wall   /   '+(m.roughCut==null?'Rough on hold':'Rough cut '+mm(m.roughCut)),
   'Setup '+job.editions.length+'    /    '+packet,'Match both stripes on a mock-up before cutting. Check the current packet    /    '+packet)
 if(m.spec)r.paragraph('Supplier / stock number   /   '+m.spec,C.navy)
 const warned=lines.find(stopped)
 if(warned){
   r.paragraph(stateName[warned.state].toUpperCase()+'   /   '+warned.op.title+'   /   '+(warned.block||'Review this step and the log before continuing.'),C.red)
 }
 r.table(['Operation','State','Reading','Checked by','Date'],[26,14,31,16,13],lines.map(({op,state,entry,changed},i)=>({
    values:[op.title,stateName[state],changed?'Check log':entry?.reading||'',state==='done'?'':'________',!changed&&entry?entry.at.slice(0,10):'________'],
    color:stopped(lines[i])?C.red:C.ink
 })),m.bends.length>3?6.2:7.25,[0,1,2,3])
 if(m.developed!=null&&m.blank!=null){
   r.paragraph('Mark both ends. Raw '+a+' at left. Single stripe up, double toward you. Axis '+a+' at '+num(m.lead)+' mm and '+b+' at '+num(m.lead+m.developed)+' mm.',C.navy)
   if(m.bends.length){
     r.ensure(19+6.25*(m.bends.length+1))
     r.paragraph('Look from '+a+' toward '+b+'. Feed from the previous arc end. Die at '+clockLabel(m.dieClock)+'. All marks from raw '+a+'.')
     r.table(['#','Start','End','Feed','Stock turn','Single CW','CLR','Finish','Pointer','Stop'],[6,13,13,13,21,15,13,13,14,13],
       m.bends.map(q=>{
         const s=memberSetting(setup.shop,m,q)
         return [String(q.ordinal),num(q.mark),num(q.endMark),num(q.feed),spin(q.stockTurn),deg(q.stripeClock),compact(q.geometry.radius,3),deg(q.geometry.turn),num(s.pointer),s.advance==null?'—':deg(s.advance)]
       }),6.25)
     const dies=new Map<string,number[]>()
     for(const q of m.bends){
       const s=memberSetting(setup.shop,m,q),name=(s.tool?.name||'Custom die')+(s.warning?' · '+s.warning:'')
       dies.set(name,[...dies.get(name)??[],q.ordinal])
     }
     r.paragraph(Array.from(dies,([name,rows])=>rows.join(', ')+' · '+name).join('    /    ')+'    /    Verify stop on scrap. A dash means no setting.')
   }
 }
 const hold=memberHold(m)
 if(!hold){
   const i=first===b?1:0
   r.ensure(45+202*(r.w/2-2)*.665/326)
   r.heading('Mill '+order+'   /   Drive up   /   Free straight at right   /   mm')
   faceRow(r,m,i,0,true)
   r.y+=faceRow(r,m,i?0:1,1,true)+2
   if(setup.armKit){
      const guides=([i,i?0:1] as const).map(j=>armGuidePlan(m,j,setup.shop.guide,true))
      r.paragraph('Backs from raw '+a+'   /   '+guides.map(g=>g.id+' at '+(g.hold?'HOLD':mm(g.raw))).join('   /   ')+'   /   Remove before cutting.')
   }
   r.paragraph('Dry fit   /   Pivot spacing '+mm(m.projected)+'   /   Tip to tip '+mm(m.tipSpan)+'   /   Root to root '+mm(m.rootSpan)+'. Check both faces.',C.navy)
 }else if(warned?.block!==hold)r.paragraph('Mill on hold   /   '+hold,C.red)
 const seen=new Set([warned?.block,hold])
 const notes=lines.flatMap(l=>{
   const issue=l.block&&!seen.has(l.block)?l.block:''
   if(issue)seen.add(issue)
   const reading=!l.changed&&l.entry?.reading&&l.entry.reading.length>23?l.entry.reading:''
   const note=[issue,reading,l.entry?.note].filter(Boolean).join(' / ')
   return note?[{title:l.op.title+(l.changed?' · Earlier entry':''),note}]:[]
 })
 if(notes.length){
   if(r.remaining()<(notes.length+1)*5.2&&r.remaining()<60)r.next()
   for(const row of notes)r.paragraph(row.title+'   /   '+row.note)
 }
 if(!templates)return r.pages
 const sheets=memberTemplates(local,m,'all')
 const run=[...r.pages,...memberRecord(local,motion,m,first),...setup.armKit?[movingGuideCard(local,m)]:[],
   ...includeGauges?directionsFor(sheets).map(d=>scaleTest(local,d==='landscape','')):[],...sheets]
 // A loose page should still identify its job, physical hand and hold.
 // Only use the header strip, leaving the scale and tile origins intact.
 for(const sheet of run){
    const label=sheet.heading&&sheet.items[sheet.heading.stamp]
    if(label?.type==='text'){
       label.value=[warned?'STOP · '+stateName[warned.state].toUpperCase():'',part,'Setup '+job.editions.length,packet,label.value].filter(Boolean).join('   /   ')
       if(warned)label.col=C.red
    }
 }
 return run
}

// One private packet, with one printer check per orientation and one
// stock plan for the entire design. Repacking a subset independently
// could assign the same physical remnant to two different hands.
export function armPacket(ctx:Batch,job:WorkOrder){
 const setup=lastSetup(job),log=statuses(job),arms=ctx.motion?.armTubes
 if(!arms?.length)throw Error('Choose a drawing with custom moving tubes.')
 const plan=rackPlan(ctx)
 const q=newSheet(ctx,'Arm shop packet'),m=pageMargin(ctx),w=q.w-2*m
 const groups=arms.map(arm=>{
   const id=pathKey(arm),lines=log.filter(l=>l.op.tube===id),req=plan.needs.find(q=>q.id===id)
   if(!lines.length||!req)throw Error('Refresh the setup for '+id+'.')
   const pages=armTraveler(ctx,job,lines,true,false)
   const issue=lines.find(stopped)
   const state=issue?stateName[issue.state]:lines.filter(l=>l.state==='done').length+' / '+lines.length+' done'
   const trial=!!req.group&&plan.bars[req.group-1].trial
   const label=req.blocked?'Hold':req.group?(trial?'Trial ':'Cut ')+req.group:'Check stock'
   return {id,pages,state,label,flag:!!issue||!req.group||trial}
 })
 const tests=directionsFor(groups.flatMap(g=>g.pages)).map(d=>scaleTest(ctx,d==='landscape',''))
 const list:Sheet[]=[q],rows:string[][]=[],warn:number[]=[]
 function section(pages:Sheet[],label:string,order:string,stock:string,progress:string,flag=false){
    if(!pages.length)return
    if(flag)warn.push(rows.length)
    const start=list.length+1
    list.push(...pages)
    rows.push([label,order,stock,progress,start===list.length?String(start):start+' – '+list.length])
 }
 section(cutSheets(ctx),'Tube lengths','All tubes','mm','Review')
 section(rackSheets(ctx,undefined,plan),'Stock planner','Current rack',plan.bars.length+' bars',plan.held?plan.held+' held · '+plan.unmatched+' missing':plan.unmatched+' unresolved',!!(plan.unmatched+plan.held))
 section(tests,'Printer checks','100%','1:1','Measure first')
 for(const g of groups)section(g.pages,shopName(g.id),armOrder(g.id,setup),g.label,g.state,g.flag)
 const y=head(q,ctx,'Arm shop packet   /   '+job.ref,'Setup '+job.editions.length+'   /   '+sheetCode(setup.record.id)+'   /   Private work notes and current stock. Verify quantities before reprinting.',list.length+' sheets')
 const height=Math.min(8.8,Math.max(6.5,(q.h-2*m-158)/(rows.length+1)))
 const start=q.h-m-54-height*(rows.length+1)
 plotFrame(q,ctx,{...frameDefault,paint:true,dimensions:false,markup:false},{x:m,y,w,h:start-y-4})
 const end=table(q,m,start,w,[['Select a section',-48],['Mill order',-32],['Stock',-28],['State',-33],['Pages',24]],rows,{h:height,accent:[4],warn})
 rows.forEach(([title,,,,page],i)=>q.links.push({rect:{x:m,y:start+(i+1)*height,w,h:height},index:parseInt(page,10)-1,title}))
 const held=log.filter(l=>l.op.tube==='linkage'&&stopped(l))
 note(q,{x:m,y:end+5,w,h:34},held.length?'Assembly   /   '+held.length+' checks stopped. Review the full job before use.':'Mock-up only   /   Review the full suspension checks before use.',[
   'The first letter sets zero and feed. The mill order can start at the other end. D is drive. N is non-drive.',
   'Measure in mm. Check each printer orientation. Remove tracing guides before cutting.',
   'Review highlighted rows and print any missing templates after resolving their holds.',
   'Check actual parts, clearances and tool setup. These pages do not establish strength or safe travel.'
 ],!!held.length||warn.length>0)
 foot(q,ctx,'Arm shop packet   /   Work record   /   Match the job number, revision and setup before use')
 for(const [i,sheet] of list.entries()){
   if(i)sheet.links.push({rect:{x:m,y:m,w:sheet.w-2*m,h:13},index:0,title:q.name})
   const label=sheet.items.find(t=>t.type==='text'&&t.value===sheet.scaleLabel)
   if(label?.type==='text')label.value='p. '+(i+1)+'   /   '+label.value
 }
 return list
}
