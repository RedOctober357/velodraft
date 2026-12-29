import {spindleDrawing} from './spindle'
import {finishedTips} from '../sawProjection'
import {sawRange,sawSize,sawNote,hasCutter} from '../shop'
import {C,Sheet,PrintCtx,newSheet,head,foot,pageMargin,note,keyRow} from './draft'
import {Pattern,Setup,TubeModel,V,shortName,tubeLabel,profile} from '../types'
import {shopName} from '../types'
import {pt,angle,cos,sin,polar,clamp,off,mid,linePath,times,fmt,compact,clock} from '../math'
import {crossPoint,patternCross} from '../sections'
import {ang,turnWords,receiverOffset,swapInstruction,tiltWords,tipAngle,passCode,passReceiver,angleLabel,angleValue,opposite,materialToAxis,stripeWord,doubleWord,faceCue,receive,finishedLength} from '../shop'
import {contactPanel} from './contact'
import {summary} from './stays'
export function endClock(q:Sheet,x:number,y:number,r:number,p:Pattern,s:Setup){
 const at=(a:number,f:number)=>polar(pt(x,y),a-90,r*f)
 const ray=(a:number,i:number,j:number,col:string,width=.27)=>q.lines([at(a,i),at(a,j)],width,col)
 q.circle(x,y,r,.2,C.line,C.paper)
 const size=Math.max(p.height,p.breadth),h=.7*r*p.height/size,w=.7*r*p.breadth/size
 const outline=times(128).map(i=>{
  const a=i*360/128,k=s.stripe,[qh,qw]=crossPoint(patternCross(p),cos(a),sin(a)),u=qw*2*w/p.breadth,v=-qh*2*h/p.height
  return pt(x+u*cos(k)-v*sin(k),y+u*sin(k)+v*cos(k))
 })
 q.lines(outline,.55,C.line,[],true,C.sheet)
 for(let i=0;i<12;i++){
  ray(i*30,i%3===0?.82:.91,1,C.muted,i%3===0?.33:.16)
  if(i%3===0){
   const pos=at(i*30,1+2.55/r)
   q.num(pos.x,pos.y+.95,String(i||12),2.7,C.ink,'middle')
  }
 }
 ray(s.stripe,.45,1,C.blue,1.08)
 ray(s.drive-5.5,.45,1,C.orange,.65)
 ray(s.drive+5.5,.45,1,C.orange,.65)
 if(!p.issue)for(const tip of finishedTips(p,s))q.lines([at(tip,.41),at(tip-16,.23),at(tip+16,.23)],0,'',[],true,C.ink)
 q.text(x,y+1,p.end,3.2,C.ink,'bold','middle')
}
export function millSide(q:Sheet,x:number,y:number,w:number,h:number,p:Pattern,s:Setup){
 const diagram=spindleDrawing(p,s,false)
 const k=Math.min(w/diagram.w,h/diagram.h)
 q.place(diagram,x+(w-k*diagram.w)/2,y+(h-k*diagram.h)/2,k)
}
export function operation(q:Sheet,ctx:PrintCtx,p:Pattern,i:number,x:number,y:number,w:number,h:number){
 if(p.issue){contactPanel(q,x,y,w,h,p);return}
 const s=p.setups[i],off=ctx.shop.angle==='off'
 if(!hasCutter(p,s)){
   const lines=[
      sawRange(s),p.trial?.reason||'No matching round cutter. Verify the actual receiver.',
      'Check the finished contour against the installed marks on an offcut.',
      sawRange(s)?'Some handfile cleanup required.':''
   ].filter(Boolean)
   note(q,{x,y,w,h},passCode(p,i)+'   /   '+passReceiver(p,i)+'   /   Profile cut only',lines,true)
   return
 }
 const dirText=tiltWords(s).toUpperCase(),mark=angleValue(s,off)
 q.box(x,y,w,h,.22,C.line)
 q.fill(x,y,w,9,C.sheet)
 // Keep the single-pass badge geometry identical to earlier print packets.
 // Only a new A1/A2 or B1/B2 label needs extra space and a changed sheet code.
 const code=passCode(p,i)
 q.tag(x+5,y+4.5,code,code.length>1?3.4:3,C.dark)
 q.text(x+10,y+5.9,passReceiver(p,i),3.6,C.ink,'bold','start',w*.31)
 q.text(x+w*.38,y+5.9,mark+' '+angleLabel(off)+(p.trial?.diameter?' · eff.':''),3.65,C.blue,'bold','start',w*.3)
 q.text(x+w-3,y+5.9,dirText,3.55,C.ink,'bold','end',w*.27)
 const caution=p.issue?'HOLD · '+p.issue:s.shaped?sawNote(p,s,true):p.approximation?'Local profile estimate. Verify the fit against the part.':''
 const more=i>0&&hasCutter(p,p.setups[i-1])?'Same end. Turn '+turnWords(s.stripe-p.setups[i-1].stripe)+' from pass '+i+'.':''
 const sight='From the operator side   /   Single · '+faceCue(s.stripe)+'       Double · '+faceCue(s.drive)
 const message=[more,caution].filter(Boolean).join('   /   ')||sight
 const usable=h-9-(message?7:1)
 const top=y+9,center=top+usable/2
 const height=Math.min(usable-5,45),radius=clamp((height-6)/2,8.5,15)
 const x1=x+w*.315,x2=x+w*.55
 const left=x2+4,right=x+w-4
 q.line(x1,top+3,x1,top+usable-2,.17,C.soft)
 q.line(x2,top+3,x2,top+usable-2,.17,C.soft)
 millSide(q,x+2,center-height/2-1,x1-x-4,height-1,p,s)
 endClock(q,(x1+x2)/2,center-1,radius,p,s)
 q.text((x1+x)/2,top+usable-1.2,'Spindle left · stock right',2.62,C.muted,'plain','middle',w*.29)
 q.text((x1+x2)/2,top+usable-1.2,'From '+p.end+' toward '+opposite(p.end),2.62,C.muted,'plain','middle')
 const extra=sawRange(s)
 const count=extra?8:7,row=Math.min(6.55,(usable-1)/count),first=center-row*(count-1)/2+1
 const data:[[string,string],...[string,string][]]=[
  [off?'Included':'Off square',angleValue(s,!off)],
  ['Hole saw',sawSize(p,s)],
  ['Single stripe',faceCue(s.stripe)+' · '+clock(s.stripe)+' · '+ang(s.stripe,2)+'°'],
  ['Double stripe',faceCue(s.drive)+' · '+clock(s.drive)+' · '+ang(s.drive,2)+'°'],
  [finishedTips(p,s).length>1?'Long tips':'Long tip',p.issue?'Hold':finishedTips(p,s).map(a=>clock(a)).join(' / ')||'Even rim']
 ]
 data.forEach(([k,t],j)=>keyRow(q,left,first+row*j,right-left,k,t,j===2?C.blue:j===3?C.orange:C.ink))
 q.text(left,first+5*row,receiverOffset(s),2.96,C.muted,'plain','start',right-left)
 q.text(left,first+6*row,materialToAxis(p,s,'joint'),2.96,C.muted,'plain','start',right-left)
 if(extra)q.text(left,first+7*row,extra+(p.trial?.diameter?'  ·  Mid '+fmt(p.trial.midpoint,2):''),2.9,C.blue,'bold','start',right-left)
 if(message)q.text(x+3,y+h-2.8,message,2.8,caution?C.orange:C.blue,'bold','start',w-6)
}
import {markLine} from '../fork/marks'
export function millCard(ctx:PrintCtx,all:Pattern[],id:string,from:'A'|'B'='A'){
 const q=newSheet(ctx,'Mill · '+shopName(id)),m=pageMargin(ctx),w=q.w-2*m
 const pats=all.filter(p=>p.id===id).sort((a,b)=>a.end===b.end?0:a.end===from?-1:1)
 const tube=ctx.s.tubes[id],a=tube.stations[0],b=tube.stations.at(-1)!
 const passes=pats.flatMap(p=>p.issue?[{p,i:0}]:p.setups.map((s,i)=>({p,i})))
 if(!passes.length)throw Error('This tube does not have a notched end.')
 const ok=pats.every(p=>!p.issue)&&tube.form_ok
 const label=id.startsWith('f')?markLine(ctx,id):`Vertical spindle   /   Single stripe on the ${stripeWord(id)} face   /   Double stripe toward ${doubleWord(id)}   /   Local cut view`
 const y=head(q,ctx,shopName(id)+'  /  Mill setups',label,'Bridgeport   /   mm')
 const desc=pats.length>1?'Tip to tip':'Cut to opposite datum'
 summary(q,m,y,w,[['Joint length',tube.form_ok?fmt(tube.length,2):'HOLD'],[desc,ok?fmt(finishedLength(tube,pats),2):'HOLD'],['Joint A · H × W',compact(a.h)+' × '+compact(a.w)],['Joint B · H × W',compact(b.h)+' × '+compact(b.w)]],15)
 const start=y+19,after=q.h-m-36,count=passes.length,h=Math.min(85,(after-start-(count-1)*3)/count)
 for(const [n,p] of passes.entries())operation(q,ctx,p.p,p.i,m,start+n*(h+3),w,h)
 const adv=ctx.shop.angle==='off'?'0° off square = square':'90° included = square'
 const tip=ok?swapInstruction(pats,!!tube.bends.length):'HOLD. An end is unverified. Resolve the indicated joint before cutting.'
 const endTip=ok&&pats.length===2&&!tube.bends.length&&pats.every(p=>p.setups.every(s=>hasCutter(p,s)))?`Selected axes, ${pats[0].end} first pass to ${pats[1].end}   /   ${fmt(tube.length-pats[0].setups[0].along-pats[1].setups[0].along,2)} mm`:'Check both end marks before each operation. Test on an offcut first.'
 note(q,{x:m,y:Math.min(after+3,start+count*(h+3)+1),w,h:22},ok?adv+'   /   Reference the straight section in the vise':'Inspection only   /   Resolve the held end before setting the vise',[
  tip,ok?'From saw toward stock, 12 is top, 3 faces you, 6 faces the table and 9 faces away. Triangles mark the longest tips.':'Held ends show a rim check with the single stripe at 12. Do not use this clock to set the vise.',endTip],!ok)
 foot(q,ctx,'Velodraft    /    Mill setup    /    '+shortName(id)+'    /    Check both stripes')
 return q
}

