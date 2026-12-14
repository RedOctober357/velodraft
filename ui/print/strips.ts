import {roughLength} from '../stockFit'
// A narrow axial ruler for marking a blank *before* bending. Overlaps
// reproduce the same coordinates. They do not add to the stock length.
import type {GuidePlan} from './guides'
import {C,Sheet,PrintCtx,sheetSize,head,foot,table,note} from './draft'
import {Schedule,profile,shortName,shopName} from '../types'
import {carryLine} from '../fork/marks'
import {markDescription,extendedEnds,blankAlert,dieInfo,turnWords,stripeWord} from '../shop'
import {clock,fmt,pt,compact,clamp} from '../math'

export type Strip={from:number,to:number}
const overlap=16,half=overlap/2
export function divideBlank(sc:Schedule,available:number){
 const L=sc.total
 if(!(available>overlap+20)||!(L>0)||!Number.isFinite(L))throw Error('Check the sheet dimensions and stock length.')
 const n=Math.max(1,Math.ceil((L-overlap)/(available-overlap)))
 if(n>100)throw Error('Check the blank length before marking this tube.')
 const marks=sc.rows.flatMap(b=>[b.mark,b.finish])
 const ranges:Strip[]=[]
 let x=0
 // Favor joints between bends. When a mark has to lie in an overlap it
 // is duplicated at precisely the same offset from both crosses.
 for(let i=0;i<n-1;i++){
   const ideal=x+(L-x)/(n-i)
   const low=Math.max(x+overlap+4,L-(n-i-1)*(available-overlap)-half)
   const high=x+available-(i?overlap:half)
   let best=clamp(ideal,low,high),score=Infinity
   const test=(value:number)=>{
     const pos=clamp(value,low,high)
     const gap=Math.min(...marks.map(d=>Math.abs(d-pos)),17)
     const cost=Math.abs(pos-ideal)+Math.max(0,17-gap)*7
     if(cost<score){best=pos;score=cost}
   }
   test(ideal);test(low);test(high)
   for(const p of marks){test(p+17);test(p-17)}
   ranges.push({from:i?x-half:0,to:best+half})
   x=best
 }
 ranges.push({from:n>1?x-half:0,to:L})
 return ranges
}
function rule(q:Sheet,sc:Schedule,s:Strip,x:number,top:number,index:number,n:number,marks:GuidePlan[]){
 const len=s.to-s.from,x1=x+len
 const first=!index,last=index===n-1,at=(d:number)=>x+d-s.from
 const h=25,base=top+6,y=base+12.5
 q.text(x,top+3,`${shortName(sc.id)}    /    ${index+1} of ${n}    ·    ${sc.from}  →  ${sc.to}`,3.15,C.navy,'bold','start',Math.max(32,len*.53))
 if(len>76)q.text(x1,top+3,fmt(s.from,2)+' – '+fmt(s.to,2)+' mm',2.94,C.ink,'mono','end',len*.44)
 q.layer='TRIM'
 q.box(x,base,len,h,.17,C.ink)
 const reg=(u:number,i:number)=>{
   q.fill(u-half+.12,base+.12,overlap-.24,h-.24,C.sheet)
   q.line(u,base,u,base+h,.14,C.muted,[1,.9])
   for(const dy of [-8,8]){
     q.circle(u,y+dy,1.4,.18,C.navy,C.paper)
     q.cross(u,y+dy,2.3,C.navy)
   }
   q.fill(u-3,y-5.3,6,3.3,C.sheet)
   q.text(u,y-2.8,'J'+i,2.4,C.navy,'bold','middle')
 }
 if(!first)reg(x+half,index)
 if(!last)reg(x1-half,index+1)
 q.layer='GAUGE'
 q.line(x,y,x1,y,.24,C.navy)
 for(let d=Math.ceil(s.from);d<=s.to;d++){
   const a=at(d),b=d%10===0?2.8:d%5===0?1.9:1
   q.line(a,base,a,base+b,.14,C.dark)
   q.line(a,base+h,a,base+h-b,.14,C.dark)
   if(d%25===0&&a-x>(first?8:18)&&x1-a>(last?8:18)){
      const blocked=sc.rows.some(r=>Math.min(Math.abs(d-r.mark),Math.abs(d-r.finish))<6)||marks.some(g=>Math.abs(d-g.station!)<10)
      if(!blocked)q.num(a,y-1.75,d,2.9,C.muted,'middle')
   }
 }
 // Keep the piece number on the strip when it is cut from the sheet.
 if(len>54){
   const cx=Array.from({length:Math.max(1,Math.floor(len-48))},(_,i)=>x+24+i).find(z=>sc.rows.every(r=>Math.min(Math.abs(z-at(r.mark)),Math.abs(z-at(r.finish)))>11)&&marks.every(g=>Math.abs(z-at(g.station!))>19))
   if(cx!==undefined)q.text(cx,y+6,`${shortName(sc.id)}   ${index+1}/${n}   ${sc.from}›${sc.to}`,2.45,C.navy,'bold','middle',21)
 }
 q.layer='TANGENT'
 // Number starts above the ruler and ends below it. A solid triangle
 // distinguishes a start from a dashed end, even in monochrome.
 const slots=[-1e4,-1e4]
 for(const b of sc.rows){
  const begin=Math.max(s.from,b.mark),finish=Math.min(s.to,b.finish)
  if(begin<finish)q.line(at(begin),y,at(finish),y,.8,C.blue)
  for(const e of [0,1]){
    const m=e?b.finish:b.mark
    if(m<s.from-1e-7||m>s.to+1e-7)continue
    const u=at(m),p=e?base+h:base,sign=e?-1:1,col=e?C.orange:C.blue
    q.line(u,base,u,base+h,e?.29:.36,col,e?[1.2,.75]:[])
    q.lines([pt(u-1.5,p+sign*3.1),pt(u,p),pt(u+1.5,p+sign*3.1)],.22,col,[],true,e?C.paper:C.blue)
    const pos=Math.max(slots[e]+7,clamp(u,x+4,x1-4))
    if(pos<x1-2){
      if(Math.abs(u-pos)>.1)q.line(u,p+sign*3.6,pos,p+sign*7,.2,col)
      q.tag(pos,p+sign*6.85,b.i,2.65,col)
      slots[e]=pos
    }
  }
 }
 // The green back marks use the exact same allowance and feed-end
 // coordinates as the guide cards. Repeat them in the join overlap.
 q.layer='GUIDE_BACK'
 for(const g of marks){
    const d=g.station!
    if(d<s.from-1e-6||d>s.to+1e-6)continue
    const u=at(d),a=g.p.end===sc.from?-1:1
    const label=clamp(u+6.5*a,x+5,x1-5)
    q.line(u,base-.35,u,base+h+.35,.35,C.green,[2,.7,.38,.7])
    q.lines([pt(u,base-.6),pt(u+1.3,base+1),pt(u,base+2.6),pt(u-1.3,base+1)],.2,C.green,[],true,C.green)
    q.line(u,y,label,y,.25,C.green)
    q.fill(label-4.4,y-2.2,8.8,4.4,C.green)
    q.text(label,y+.96,'G-'+g.p.end,2.65,C.paper,'bold','middle')
 }
 q.layer='LINEWORK'
 if(first){q.tag(x-4.5,y,sc.from,2.95,C.ink);q.line(x,base,x,base+h,.42,C.black)}
 if(last){q.tag(x1+4.5,y,sc.to,2.95,C.ink);q.line(x1,base,x1,base+h,.42,C.black)}
}
export function stripSheets(ctx:PrintCtx,sc:Schedule,guides:GuidePlan[]=[]):Sheet[]{
 const marks=guides.filter(g=>!g.hold&&g.station!==null)
 if(sc.error||sc.provisional)throw Error(shopName(sc.id)+' · '+blankAlert(sc))
 const {shop,doc}=ctx,from=sc.from
 const t=profile(doc.design,sc.id)
 const settings=sc.rows.map(b=>({...b,...dieInfo(shop,t,b,ctx.s.tubes[sc.id],sc)}))
 const roll=turnWords(sc.farEndRoll,2)
 const {w,h,m}=sheetSize(ctx.print,true),inner=w-2*m
 const list=divideBlank(sc,inner-16)
 const rowHeight=7.1,extra=settings.length?(settings.length+1)*rowHeight:0
 const fixed=26+extra+3+40
 const per=Math.max(1,Math.floor((h-2*m-fixed)/33))
 const total=Math.ceil(list.length/per)
 const pages:Sheet[]=[]
 for(let k=0;k<total;k++){
   const title=shopName(sc.id)+' · Marking strips'
   const q=new Sheet(w,h,title+(total>1?' · '+(k+1):''))
   const n=(v:number)=>fmt(v,2)
   let y=head(q,ctx,title,markDescription(sc)+'    /    Blank  '+n(roughLength(sc))+' mm    /    Tail allowance  '+compact(sc.extra,2)+' mm'+(extendedEnds(sc)?'    /    '+extendedEnds(sc)+' extended to cover tip':'')+'    /    Die at '+clock(shop.dieClock)+' looking from '+from,'1:1    /    mm    /    '+(k+1)+' of '+total)
   if(settings.length)y=table(q,m,y,inner,[['Step',12],['Feed',19],['Start',20],['End',20],['Turn stock',29],['Single',18],['Double',18],['CLR',18],['Bend',17],['Pointer',20],['Set angle',24]],settings.map(b=>[
      String(b.i),n(b.feed),n(b.mark),n(b.finish),turnWords(b.stockTurn,2),clock(b.stripeClock),clock(b.stripeClock+(from==='A'?90:-90)),compact(b.radius,3),n(b.turn)+'°',b.warn?'Check':n(b.pointer),b.warn?'Check':n(b.adjusted)+'°'
   ]),{h:rowHeight,accent:[2,4],size:3.16,warn:settings.flatMap((r,i)=>r.warn?[i]:[])})
   y+=3
   for(let i=k*per;i<Math.min(list.length,(k+1)*per);i++){
      rule(q,sc,list[i],m+8,y,i,list.length,marks)
      y+=33
   }
   if(settings.length&&h-m-40-y>32){
      const wCell=inner/settings.length
      for(const [i,b] of settings.entries()){
        const left=m+i*wCell,cx=left+16,cy=y+15.5
        const clockpoint=(n:number,r:number)=>pt(cx+Math.sin(n*Math.PI/180)*r,cy-Math.cos(n*Math.PI/180)*r)
        const c=b.stripeClock,d=c+(from==='A'?90:-90)
        q.circle(cx,cy,11.5,.22,C.line)
        q.circle(cx,cy,7.2,.28,C.navy,C.sheet)
        for(let k=0;k<12;k++)q.lines([clockpoint(k*30,11.5),clockpoint(k*30,k%3===0?10:10.6)],.2,C.navy)
        q.tag(clockpoint(shop.dieClock,11.5).x,clockpoint(shop.dieClock,11.5).y,'D',2.2,C.ink)
        q.lines([clockpoint(c,5.9),clockpoint(c,9.4)],1.15,C.blue)
        for(const offset of [-6,6])q.lines([clockpoint(d+offset,5.9),clockpoint(d+offset,9.4)],.65,C.orange)
        q.text(cx,cy+1,b.i,3.5,C.ink,'bold','middle')
        q.text(left+34,cy-5,'Step '+b.i+'    /    '+turnWords(b.stockTurn,2),3.35,C.ink,'bold','start',wCell-37)
        q.text(left+34,cy+1,'Single '+clock(c)+'    /    Double '+clock(d),2.95,C.navy,'mono','start',wCell-37)
        q.text(left+34,cy+7,'From '+from+'    /    D = die center',2.95,C.muted,'plain','start',wCell-37)
      }
   }
   const warnings=[sc.placement&&['move','reserve','overlap'].includes(sc.placement.status)?'Check blank position.':sc.cropWarning?'Review stock crops.':sc.stockWarning?'Stock is short.':'',settings.some(b=>b.warn||b.review)?'Check the die.':''].filter(Boolean).join(' ')
   const backs=marks.length?'    /    Guide backs from '+from+' blank edge   '+marks.map(g=>'G-'+g.p.end+' '+n(g.station!)).join('   ·   ')+' mm':''
   const join=list.length===1?'Cut along the border.':'Overlap by '+overlap+' mm. Match both crosses at each J number.'
   const far=sc.id.startsWith('fb')?carryLine(sc):roll==='Hold'?'Keep the single stripe at '+sc.to+'.':'Looking into '+sc.to+', mark the '+stripeWord(sc.id)+' face '+roll+' from the carried stripe.'
   note(q,{x:m,y:h-m-40,w:inner,h:26},(warnings?warnings+'   /   ':'')+'Mark the straight blank   /   Solid = bend start   /   Dashed = bend end',[
      join+' Check assembled length '+n(roughLength(sc))+' mm. Line up zero with the '+from+' blank edge.'+backs,
      'Lay flat along the tube. Transfer marks. Start single stripe at 12. Turn as seen along the incoming straight from '+from+' toward '+sc.to+'.',
      far+' Verify both ends in the fixture. Check die and springback on scrap.'
   ],!!warnings)
   foot(q,ctx,'Velodraft   /   Developed centerline   /   '+shopName(sc.id),true)
   pages.push(q)
 }
 return pages
}

