import {activeIds,profile,shopName,shortName,Scene} from '../types'
import {needsMove} from '../stockFit'
import {endNames,checkProfile} from '../stock'
import {C,Sheet,head,foot,note,pageMargin} from './draft'
import type {Batch} from './book'

export const scopes:Record<string,string>={all:'All tubes',fork:'Fork only',main:'Front triangle',stays:'Rear triangle',csPair:'Chainstay pair',ssPair:'Seatstay pair'}
export const scopeName=(scope:string)=>scopes[scope]||shopName(scope)||'Unavailable tube'
export function scopeIds(ctx:Scene,scope='all'){
 const ids=activeIds(ctx.doc.design,ctx.s)
 const rear=['cs','csL','ss','ssL','cbr','sbr']
 return ids.filter(id=>scope==='all'||(scope==='stays'?rear.includes(id):scope==='fork'?id.startsWith('f'):scope==='main'?!rear.includes(id)&&!id.startsWith('f'):
    scope==='csPair'?['cs','csL'].includes(id):scope==='ssPair'?['ss','ssL'].includes(id):id===scope))
}
// Keep the original marking numbers. Filtering rows out of the lists would
// reassign labels to different holes and break registration with the wraps.
export function scopeContext(ctx:Batch,ids:string[]):Batch{
 const keep=<T extends {spec:{tube:string,enabled:boolean}}>(a:T)=>ids.includes(a.spec.tube)?a:{...a,spec:{...a.spec,enabled:false}}
 const s=ctx.s
 return {...ctx,s:{...s,routes:s.routes.map(keep),reliefs:s.reliefs.map(keep),mounts:s.mounts.map(keep)}}
}
export function pageRange(start:number,end:number){return start===end?String(start):start+'–'+end}
export function ranges(numbers:number[]){
 const result:string[]=[]
 for(let start=0;start<numbers.length;){
    let end=start
    while(end+1<numbers.length&&numbers[end+1]===numbers[end]+1)end++
    result.push(pageRange(numbers[start],numbers[end]))
    start=end+1
 }
 return result.join(', ')
}
export function checklist(q:Sheet,ctx:Batch,ids:string[],pages:Sheet[],scope:string,partial:boolean){
 const m=pageMargin(ctx),w=q.w-2*m
 const y=head(q,ctx,'Bench checklist','Start with the packet checks. Blue page numbers link to the individual tube sheets. Pair setups are listed separately.',scopeName(scope))
 const sign=y+2
 for(const [i,label] of ['Builder','Date','Stock / lot'].entries()){
    const x=m+w*i/3
    q.text(x,sign+2,label,3.12,C.muted,'bold')
    q.line(x+20,sign+3,x+w/3-4,sign+3,.22,C.line)
 }
 const top=y+11,limit=q.h-m-69
 const h=Math.min(17,(limit-top-8)/ids.length)
 const cols=[0,.246,.449,.56,.67,.78,.89,1],at=(i:number)=>m+w*cols[i],cw=(i:number)=>w*(cols[i+1]-cols[i])
 q.fill(m,top,w,8,C.dark)
 ;['Tube','Pages','Stock','Bend','End A','End B','Fit'].forEach((title,i)=>q.text(at(i)+(i<2?2:cw(i)/2),top+5.25,title,3.06,C.paper,'bold',i<2?'start':'middle',cw(i)-2))
 const find=(tube:string,kind?:string)=>pages.flatMap((p,i)=>p.tube===tube&&(!kind||p.operation===kind)?[i+1]:[])
 let flagged=0
 for(const [j,id] of ids.entries()){
   const t=ctx.s.tubes[id],stock=profile(ctx.doc.design,id)
   const ends=ctx.pats.filter(p=>p.id===id)
   const forms=t.bends.length>0
   const stop=!t.form_ok||!t.pattern_ok||ends.some(p=>p.issue)||forms&&!!ctx.runs[id]?.error
   const check=stop||!!checkProfile(stock,t)||ends.some(p=>p.approximation)||needsMove(ctx.runs[id]?.placement)||!!ctx.runs[id]?.stockWarning||!!ctx.runs[id]?.cropWarning
   if(check)flagged++
   const [a,b]=endNames(ctx,id),row=top+8+j*h,cy=row+h/2
   if(check||j%2===0)q.fill(m,row,w,h,check?'#FFF2E0':C.sheet)
   q.text(m+2,cy-1,shopName(id),3.27,stop?C.red:C.ink,'bold','start',cw(0)-3)
   q.text(m+2,cy+2.9,a+' → '+b,2.59,C.muted,'plain','start',cw(0)-3)
   const list=find(id)
   q.text(at(1)+2,cy+(check?-1:1),ranges(list)||'—',3.2,C.blue,'mono','start',cw(1)-3.3)
   if(list.length)q.links.push({index:list[0]-1,rect:{x:at(1),y:row,w:cw(1),h},title:shopName(id)+' sheets'})
   if(check)q.text(at(1)+2,cy+2.95,stop?'HOLD':'Review',2.86,stop?C.red:C.orange,'bold')
   for(const [col,op] of ['stock','bend','mill','mill',''].entries()){
      const k=col+2,x=at(k)+cw(k)*.5
      const applicable=op==='bend'?forms:op==='mill'?ends.some(p=>p.end===(k===4?'A':'B')):true
      q.line(at(k),row,at(k),row+h,.15,C.soft)
      if(!applicable||stop){
        q.text(x,cy+1.1,stop?'Hold':'—',2.95,stop?C.red:C.line,'bold','middle')
        continue
      }
      const pg=op?find(id,op)[0]??(op==='mill'?find(id,'passes')[0]??find(id,'guide')[0]:undefined):undefined
      const d=Math.min(4.5,h-2)
      q.box(x-(pg?2.6:0)-d/2,cy-d/2,d,d,.27,C.muted,C.paper)
      if(pg){
        q.text(x+2.4,cy+1,'p'+pg,2.54,C.blue,'mono','start',cw(k)*.5-3)
        q.links.push({index:pg-1,rect:{x:at(k),y:row,w:cw(k),h},title:shortName(id)+' · '+['Stock','Bend','End A','End B'][col]})
      }
   }
 }
 let end=top+8+ids.length*h
 q.line(m,end,m+w,end,.23,C.line)
 q.text(m,end+5.8,'Notes, measured corrections and initials',3.2,C.navy,'bold')
 for(let yy=end+14;yy<q.h-m-41;yy+=8)q.line(m,yy,m+w,yy,.18,C.line)
 note(q,{x:m,y:q.h-m-40,w,h:27},partial?'Partial print   /   Match the retained tiles to the map':flagged?'Review flagged rows against the actual stock':'Mark each operation after checking the part',[
  'A and B are fixed tube ends. Read the bend feed direction on the record. Mark the stripe before changing ends.',
  'A dash means there is no individual sheet or modeled operation. Check all dropout, collar, tab and yoke work.',
  'Stop on every HOLD in the packet. A check box records your work and does not clear an outstanding warning.'
 ],!!flagged||partial)
 foot(q,ctx,'Shop record   /   '+ids.length+' tubes   /   '+ctx.doc.name+'   /   Rev '+ctx.doc.revision)
}
