import {WorkOrder,statuses,stateName,lastSetup,tag} from '../jobs'
import {armId,shopName} from '../types'
import {armTraveler,JobContext} from './armTraveler'
import {sheetCode} from './changes'
import {Report} from './report'
import {C} from './draft'

export function traveler(ctx:JobContext,job:WorkOrder,only?:string,templates=false){
 const setup=lastSetup(job),rows=statuses(job)
 const tubes=[...new Set(rows.map(r=>r.op.tube))].filter(id=>!only||id===only)
 const arms=tubes.filter(armId).flatMap(id=>armTraveler(ctx,job,rows.filter(r=>r.op.tube===id),templates))
 if(tubes.every(armId))return arms
 const packet=sheetCode(setup.record.id)
 const report=new Report(ctx,'Fabrication · '+job.ref,'Setup '+job.editions.length+'    /    Packet '+packet+'    /    '+setup.at.slice(0,10),
   'Bench copy    /    mm','Check the current setup sheets and both marks before cutting    /    '+packet)
 report.paragraph('Record each step on the physical part. Check the State column for each completion. A changed setup requires a fresh check. Match the packet code and revision first.')
 report.paragraph((setup.paired?'Stay Slayer for paired stay cuts. Check each side separately. ':'Single-tube mill setups. ')+
   (setup.shop.angle==='off'?'Zero is square.':'90° included is square.')+' Read the clocks looking into the cutter end with the straight at right. Verify the fixture on scrap.')
 for(const tube of tubes.filter(k=>!armId(k))){
   const list=rows.filter(r=>r.op.tube===tube)
   const order=setup.orders[tube]||'A'
   const title=tag(job,tube)+'    /    '+shopName(tube)+(tube==='linkage'?'    /    verification': '    /    '+order+' first')
   const checks=list.filter(r=>/^(Mill|Profile|Pair|Prepare|Form bend)/.test(r.op.title))
   const notes=list.filter(r=>r.entry?.note||r.block)
   report.ensure(Math.min(158,44+list.length*6.4+Math.min(5,checks.length)*10))
   report.heading(title)
   report.paragraph(list[0].op.details.join('    /    '))
   report.table(['Operation','State','Reading','Checked by','Date'],[35,15,25,15,10],
     list.map(({op,state,entry,changed})=>({values:[op.title,stateName[state],changed?'See log':entry?.reading||'',state==='done'?'':'________',!changed&&entry?entry.at.slice(0,10):'_____'],
      color:state==='hold'||state==='rework'||state==='blocked'||state==='review'?C.orange:C.ink})),6.4,[0,1,2])
   if(tube==='linkage')for(const r of list.slice(1))report.paragraph(r.op.title+' · '+r.op.details.join(' / '))
   for(const r of notes)report.paragraph(tag(job,tube)+' · '+r.op.title+' · '+[r.block,r.entry?.note].filter(Boolean).join(' / '),r.block?C.orange:C.muted)
   for(const {op,block} of checks){
     if(block)continue
     report.ensure(12+op.details.length*6)
     report.paragraph(tag(job,tube)+'    /    '+op.title,C.navy)
     for(const line of op.details)report.paragraph(line)
   }
   report.y+=3
 }
 return [...report.pages,...arms]
}
