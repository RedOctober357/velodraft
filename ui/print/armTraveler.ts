import {Position,WorkOrder,lastSetup,stateName,tag} from '../jobs'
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
import {C,PrintCtx} from './draft'
import {scaleTest} from './packet'

export type JobContext=PrintCtx&{motion?:Motion}
const num=(n:number|null|undefined)=>n==null?'—':compact(n,2)
const stopped=(l:Position)=>['blocked','review','hold','rework'].includes(l.state)

// Keep the actual feed edge, the physical hand and both end pictures together.
// Never combine saved work with current geometry from an unrelated edition.
export function armTraveler(ctx:JobContext,job:WorkOrder,lines:Position[],templates=false){
 const setup=lastSetup(job),id=lines[0].op.tube,[a,b]=id,part=tag(job,id)
 const motion=ctx.motion,m=motion?.armTubes?.find(v=>pathKey(v)===id)
 if(!m||!motion)throw Error('Load the current suspension study to print '+part+'.')
 const ops=movingOperations(m,setup.shop,setup)
 if(ops.length!==lines.length||ops.some((op,i)=>lines[i].op.id!==op.id||lines[i].op.hash!==op.hash))
    throw Error('Check the current setup for '+part+' before printing.')
 const local={...ctx,shop:setup.shop}
 const first=firstJoint(id,setup),order=armOrder(id,setup),packet=sheetCode(setup.record.id)
 const label=part+'   /   '+shopName(id)
 const r=new Report(local,label,'Mill '+order+'   /   Raw '+a+' zero   /   '+(m.material||'Round')+'   /   Ø'+mm(m.od,3)+' × '+mm(m.wall,3)+' wall   /   Blank '+mm(m.blank),
   'Setup '+job.editions.length+'    /    '+packet,'Match both stripes on a mock-up before cutting. Check the current packet    /    '+packet)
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
 return [...r.pages,...memberRecord(local,motion,m,first),...setup.armKit?[movingGuideCard(local,m)]:[],
   ...directionsFor(sheets).map(d=>scaleTest(local,d==='landscape','')),...sheets]
}
