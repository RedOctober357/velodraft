import {LostSector,Pattern,shopName,shortName} from '../types'
import {clock,compact,fmt,cos,sin,pt} from '../math'
import {stripeWord,doubleWord,receive} from '../shop'
import {C,Sheet,PrintCtx,newSheet,head,foot,pageMargin,note} from './draft'

export type EndCheck=Pick<Pattern,'id'|'end'|'issue'|'coverage'|'height'|'breadth'|'into'>
export const reason={
 miss:'Misses receiver',face:'Past receiver face',flange:'Outside flange',bend:'Enters bend',
 transition:'Changing profile',apex:'Past taper tip'
}
export const advice={
 miss:'Check the side offset and the receiver diameter across the whole joint.',
 face:'Check the end of the receiver and the distance from the center plane.',
 flange:'Measure the flange arc, location and available width with the actual dropout.',
 bend:'Leave more straight between the final tangent and the deepest part of the cut.',
 transition:'Check where the taper starts and ends relative to the joint.',
 apex:'Check both diameters and the length of the taper.'
}
export function span(a:LostSector){
 if(a.sweep>=359.99999)return 'Full rim'
 const l=clock(a.start),r=clock(a.start+a.sweep)
 return l===r?'Near '+l:l+' to '+r
}
export const missed=(p:EndCheck)=>{
 if(!p.coverage)return p.issue?'Hold':'Closed'
 const value=100*(1-p.coverage.fraction)
 return (value<.05?'<0.1':value>99.95&&p.coverage.lost<p.coverage.samples?'>99.9':fmt(value,1))+'% flagged'
}
export function focusOn(p:EndCheck){
 const part=p.coverage?.sectors.slice().sort((a,b)=>b.rim-a.rim)[0]
 return part?advice[part.cause]:p.issue?.startsWith('Fix this tube')?'Resolve the bend layout before checking the cut.':p.issue?'Check the joint settings and the actual parts before proceeding.':'Check fit on the actual receiver. A closed outline only checks the modeled surfaces.'
}
export const clockKey=(p:EndCheck)=>p.id.startsWith('fb')?'Hold '+p.end+' nearest you. Single on top, pair on your '+(p.end==='B'?'left.':'right.'):'Single '+stripeWord(p.id)+' stripe at 12. Double '+doubleWord(p.id)+' stripe at '+(p.end==='B'?'9':'3')+'.'
export function rimClock(p:EndCheck){
 const q=new Sheet(80,80,'Look into end '+p.end+' · '+missed(p))
 const size=Math.max(p.height,p.breadth),h=24*p.height/size,w=24*p.breadth/size
 const ray=(a:number,r:number)=>pt(40+r*sin(a),40-r*cos(a))
 const radius=(a:number)=>1/Math.hypot(cos(a)/h,sin(a)/w)
 q.circle(40,40,31,.38,C.soft,'#FAFBFC')
 for(let j=0;j<60;j++){
  const a=j*6,t=ray(a,36.3)
  q.lines([ray(a,31),ray(a,j%5?30:28.3)],j%5?.18:.48,j%5?C.line:C.muted)
  if(!(j%5))q.text(t.x,t.y+1.45,String(j/5||12),j%15?4:4.6,C.ink,'bold','middle')
 }
 if(!p.issue||p.coverage){
  q.ellipse(40,40,w,h,2.3,p.issue?C.dark:C.green,C.paper)
  for(const a of p.coverage?.sectors??[]){
   const count=Math.max(2,Math.ceil(a.sweep/1.5))
   const arc=Array.from({length:count+1},(_,i)=>a.start+a.sweep*i/count)
   q.lines(arc.map(t=>ray(t,radius(t))),3.5,C.red)
   q.lines(arc.map(t=>ray(t,radius(t))),.65,C.paper,[1.4,1.15])
   if(a.sweep<359.9999)for(const t of [a.start,a.start+a.sweep]){
     const b=ray(t,radius(t))
     q.circle(b.x,b.y,1.6,.65,C.red,C.paper)
   }
  }
  q.lines([ray(0,h+2.1),ray(0,31.4)],1.7,C.blue)
  for(const a of [p.end==='A'?90:270])for(const j of [-1,1]){
   const pts=[ray(a,w+2),ray(a,31.4)].map(t=>pt(t.x,t.y+1.48*j))
   q.lines(pts,1.22,C.orange)
  }
 }else{
  q.circle(40,40,23,.6,C.line,'',[2,1.8])
  q.text(40,48,'No map',4.2,C.muted,'plain','middle')
 }
 const width=Math.min(22,Math.max(8,2*w-6))
 q.text(40,41.6,p.issue?'HOLD':p.end,5,p.issue?C.red:C.green,'bold','middle',width)
 return q
}
export function contactPanel(q:Sheet,x:number,y:number,w:number,h:number,p:EndCheck){
 const bar=8.5,available=h-bar,left=Math.min(available-2,w*.36,70)
 const a=x+left+4.5,r=x+w-3,tw=r-a
 const tint=p.issue?'#FFF2EE':'#ECF6F2',ink=p.issue?C.red:C.green
 q.box(x,y,w,h,.22,C.line)
 q.fill(x,y,w,bar,tint)
 q.text(x+3,y+5.65,'Look into '+p.end+'    /    '+receive(p.into),3.56,C.ink,'bold','start',w*.57)
 q.text(r,y+5.65,(p.issue?'HOLD    /    ':'')+(p.issue&&!p.coverage?'No rim map':missed(p)),3.55,ink,'bold','end',w*.39)
 q.place(rimClock(p),x+1.5,y+bar+(available-left)*.5,left/80)
 q.line(a-2,y+bar+2,a-2,y+h-2,.21,C.soft)
 const segments=p.coverage?.sectors||[]
 const count=Math.min(4,segments.length),row=Math.min(8,(available-5)/(count+3))
 const area=y+bar+(available-row*(count+3))/2
 q.text(a,area+row*.77,clockKey(p),3.14,C.navy,'bold','start',tw)
 const parts=segments.slice().sort((a,b)=>b.rim-a.rim).slice(0,count).sort((a,b)=>a.start-b.start)
 if(count){
  for(const [i,t] of parts.entries()){
   const b=area+row*(1.8+i)
   q.text(a,b,reason[t.cause],3.22,C.red,'bold','start',tw*.405)
   q.num(a+tw*.42,b,span(t),3.02,C.ink,'start',tw*.35)
   q.num(r,b,fmt(t.rim,2)+' mm',3.02,C.ink,'end',tw*.225)
  }
  q.text(a,area+row*(1.8+count),(segments.length>count?'Largest '+count+' of '+segments.length+' spans. ':'')+'Dashed rim = flagged. Approximate, clockwise from 12.',2.94,C.muted,'plain','start',tw)
 }else{
  q.text(a,area+2*row,p.issue||'A contour was found around the entire modeled rim.',3.17,ink,'bold','start',tw)
 }
 q.text(a,area+row*(count+2.85),focusOn(p),3.1,C.ink,'plain','start',tw)
}
export function contactSheet(ctx:PrintCtx,pats:Pattern[],id:string){
 const matches=pats.filter(p=>p.id===id).sort((a,b)=>a.end.localeCompare(b.end))
 if(!matches.length)throw Error('Choose a tube with a modeled joint.')
 const q=newSheet(ctx,'Joint check · '+shopName(id)),m=pageMargin(ctx),w=q.w-2*m
 const held=matches.some(p=>p.issue)
 const y=head(q,ctx,'Joint check   /   '+shopName(id),'View from each cut end with the single stripe up. Use the mill setup sheet for vise orientation.','Inspection only   /   mm')
 const max=q.h-m-36,h=Math.min(89,(max-y-5)/2)
 for(const [i,p] of matches.entries())contactPanel(q,m,y+i*(h+4),w,h,p)
 if(matches.length===1){
   const p=matches[0],b=y+h+6,tube=ctx.s.tubes[id],stay=/^(cs|ss)L?$/.test(id)
   const lines=[
     (p.end==='B'?'End A':'End B')+' has no modeled notch. '+(stay?'Check the actual joint and any projecting stock.':'Confirm the end allowance in the fixture.'),
     'Rim section    /    H '+compact(p.height)+' × W '+compact(p.breadth)+' mm.',
     ...(p.issue?[p.issue]:['Straight inside '+p.end+' after the deepest cut    /    '+fmt(p.straight-Math.max(0,p.hi),2)+' mm. Verify grip and profile changes.']),
     ...ctx.s.issues.filter(i=>i.area===id&&i.target==='bend').slice(0,3).map(i=>i.text)
   ]
   const size=14+lines.length*5.5
   note(q,{x:m,y:b,w,h:size},tube.form_ok?'Other checks':'Bend layout needs review',lines,!tube.form_ok)
   if(stay&&b+size+24<max){
     const {g}=ctx.doc.design,cs=id.startsWith('cs'),left=id.endsWith('L')
     const distance=(a:number)=>a===999||!Number.isFinite(a)?'—':fmt(a,2)+' mm'
     const metrics=[
        ['From center',distance(Math.abs(tube.b.z))],
        ['Tire gap',distance(ctx.s.m[id+'Gap'])],
        cs?[left?'Left arm gap':'Ring gap',distance(ctx.s.m[left?'csLArmGap':'ringGap'])]:
           [g.ssMount==='topTube'?'Forward to joint':'Drop to joint',distance(g.ssDrop)],
        ['Gap target',distance(g.minGap)]
     ]
     for(const [i,[title,value]] of metrics.entries()){
       const x=m+i*w/4,t=b+size+4
       q.fill(x,t,w/4-.8,16,C.sheet)
       q.text(x+3,t+5.5,title,3,C.muted,'plain','start',w/4-6)
       q.text(x+3,t+12.3,value,4.25,C.ink,'bold','start',w/4-6)
     }
     if(b+size+31<max)q.text(m,b+size+26,'Gaps are estimates. Compare both stays and review the actual assembly before changing the attachment.',3.05,C.muted,'plain','start',w)
   }
 }
 note(q,{x:m,y:max+2,w,h:23},held?'HOLD   /   Resolve every joint before cutting':'Review the actual joint before cutting',[
   'Clock intervals are estimated at the joint datum. Measurements around the rim are arc lengths, not trim depths.',
   'A clear sector means the model found an intersection. Check stock, tooling, fit and clearances separately.',
   'No mill angles, cut depths or templates are supplied for held ends.'
 ],held)
 foot(q,ctx,'Velodraft    /    Joint check    /    '+shortName(id)+'    /    Reference only')
 return q
}
