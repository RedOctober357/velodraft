import type {Batch} from '../print/book'
import {activeIds,profile,shopName,type Doc,type Row,type Schedule} from '../types'
import {passes,type Pass,type End} from '../passPlan'
import {blankAlert,dieInfo,wrap} from '../shop'
import {stamp,fileKey} from '../bench'
import {cardLink,describe,round,type Data,type Metric} from './wire'

export type Station='mill'|'bend'|'square'
export type Card={
 id:string,key:string,code:string,kind:Station,step:string,part:string,title:string,held:string,
 data?:Data,link?:string,pass?:Pass,prior?:Pass,die?:string,run?:Schedule,row?:Row
}
export type FloorReading={
 key:string,at:string,project:string,card:string,code:string,label:string,target:number,actual:number,unit:Metric['unit'],note:string
}
export type Issued={at:string,project:string,card:string,code:string}
export const byFile=(path:string,doc:Doc)=>fileKey(doc,path)
export const tag=(code:string)=>code.slice(0,4).toUpperCase()+'-'+code.slice(4,8).toUpperCase()
export const stampOf=(data:Data,identity:string)=>tag(stamp(['floor-v1',identity,data]))
export const heldTitle='Review before machining'

export function tubeCards(ctx:Batch,id:string,from:End='A'):Card[]{
 const {doc,s,shop}=ctx,m=s.tubes[id],run=ctx.runs[id],stock=profile(doc.design,id),part=shopName(id)
 if(!m||!stock)return []
 const rows:Card[]=[]
 const pats=ctx.pats.filter(p=>p.id===id)
 const list=passes(m,pats,!!m.bends.length,from)
 const blank=run?blankAlert(run):'Verify the blank and stock settings.'
 const invalid=!m.form_ok?'Resolve the tube bends first.':!m.stock_plan.stock_ok?'Check both ends and the stock allowance.':blank
 // Fingerprint only the tube, its interfaces, and the relevant tooling.
 // Text, project identity, paint and camera changes do not invalidate a card.
 const {label,spec,...material}=stock
 const identity=stamp([id,material,m.length,m.trim_a,m.trim_b,m.blank,
    pats.map(p=>[p.end,p.points,p.issue,p.approximation]),s.stayJoints?.filter(x=>x.spec.id===id).map(x=>x.spec),
    /^(cs|ss)L?$/.test(id)?[doc.hardware.choices?.dropout,doc.hardware.choices?.insert,id.startsWith('cs')?doc.hardware.choices?.yoke:null]:null,
    run&&[run.total,run.from,run.lead,run.extra,run.fromTips,run.rows?.map(r=>[r.mark,r.turn,r.plane,r.radius])]])
 const push=(kind:Station,step:string,fallback:string,hold:string,details:Partial<Card>,data?:Data,extra?:unknown)=>{
   const key=id+'.'+(kind==='bend'?'bend':'')+step
   const hash=stamp([identity,key,extra])
   const code=data&&!hold?stampOf(data,hash):tag(stamp([hash,hold]))
   const link=data&&!hold?cardLink({id,code,data}):''
   const held=hold||(!link?'Incomplete or unrecognized setup. Check the full drawing.':'')
   const title=data&&!held?describe(data).title:fallback
   rows.push({id,key,part,step,kind,title,code,held,...(!held&&data?{data,link,...details}:{})})
 }
 if(run?.rows?.length){
   let hold=invalid
   for(const row of run.rows){
     const b=dieInfo(shop,stock,row,m,run)
     hold=hold||b.warn||b.review
     const data:Data=['B',row.i,run.from,+run.fromTips,round(row.mark),round(b.pointer),round(row.radius),round(b.adjusted),round(row.turn),
      round(b.stockTurn),round(b.stripeClock),shop.dieClock,round(run.lead),round(run.total),+!!b.die]
     push('bend',String(row.i),'Bend '+row.i,hold,{die:b.die?.name,run,row},data,b.die?.id)
   }
 }else if(m.bends.length)push('bend','1','Form tube',invalid||'Resolve the bend schedule first.',{})
 const skip=ctx.pairedJob&&ctx.slayer?.some(set=>id===set.pair||id===set.pair+'L')
 const planHold=[...list.holds,...list.alerts].filter(Boolean).join(' · ')
 for(const end of (from==='A'?['A','B']:['B','A']) as End[]){
   const f=s.stayJoints?.find(j=>j.spec.id===id&&j.spec.end===end)
   if(f){
     const j=f.spec
     const hold=f.holds.join(' · ')||invalid||(!m.pattern_ok?'Resolve the opposite end before preparing this part.':'')
     push('square',end,'End '+end+' · Square cut',hold,{},['S',end,+(j.kind==='plug'),round(f.engagement),round(j.diameter),round(j.gap)])
     continue
   }
   if(skip||!pats.some(p=>p.end===end))continue
   if(planHold||invalid){
     push('mill',end,'End '+end+' · Review',planHold||invalid,{})
     continue
   }
   for(const pass of list.rows.filter(t=>t.p.end===end)){
     const {s:v,p,code}=pass,saw=v.holeSaw,prior=list.rows[pass.step-2]
     if(pass.manual||!saw){
       push('mill',code,code+' · '+pass.receiver,'Profile by hand. Check the finished outline. No verified round cutter.',{})
       continue
     }
     const taper=saw.kind==='taper'
     const data:Data=['M',code,v.receiver,round(Math.abs(v.angle)),round(Math.abs(v.tilt)),+v.rise,round(saw.kind==='exact'?saw.diameter:p.trial?.diameter||0),
       round(wrap(v.stripe)),round(wrap(v.drive)),round(v.offset),round(v.along-p.lo),pass.move==='start'?0:pass.move==='swap'?2:1,pass.roll==null?999:round(pass.roll),
       +pass.bent,taper?round(saw.min):0,taper?round(saw.max):0,+!!p.approximation,+!!pass.index,+pass.flip]
     push('mill',code,code+' · '+pass.receiver,'',{pass,prior},data,[list.from,v,p.trial,prior?.code])
   }
 }
 return rows
}
export function allCards(ctx:Batch,orders:Record<string,End>={}){
 return activeIds(ctx.doc.design,ctx.s).flatMap(id=>tubeCards(ctx,id,orders[id]))
}
export const newer=(old:Issued|FloorReading,card:Card)=>old.card===card.key&&old.code!==card.code
export function issueCards(archive:Issued[],project:string,cards:Pick<Card,'key'|'code'>[],at:string){
 const latest=cards.map(c=>({card:c.key,code:c.code,at,project}))
 const keys=new Set(latest.map(x=>x.card))
 return [...latest,...archive.filter(i=>i.project!==project||!keys.has(i.card))].slice(0,2000)
}
