import {Pattern,shopName,shortName} from '../types'
import {Pass,PassList,passes,actionAt,labelAt,tagAt,clockPair,End} from '../passPlan'
import {clock} from '../math'
import {markLine} from '../fork/marks'
import {sawNote,sawRange,sawSize,angleValue,tipAngle,stripeWord,doubleWord,materialToAxis,receiverOffset} from '../shop'
import {Sheet,C,PrintCtx,Box,newSheet,head,foot,note,pageMargin} from './draft'
import {millSide,endClock} from './mill'

export const tiltChange=(t:Pass)=>t.manual?'':t.flip?'Tilt reverses':t.oldTilt&&t.tilt!==t.oldTilt?'Tilt changes':''
export const passTitle=(t:Pass)=>t.code+' · '+t.receiver
const oldState=(t:Pass)=>t.move==='start'?'Initial position':t.from+' to '+t.code+' · '+(tiltChange(t)||'Check tilt')
export function passBanner(q:Sheet,x:number,y:number,w:number,list:PassList){
 const flips=list.rows.filter(s=>s.flip).map(s=>s.from+' to '+s.code)
 const ink=list.holds.length?C.red:flips.length||list.bent||list.alerts.length?C.orange:C.navy
 const flag=list.holds.length?'Hold':list.bent?'Bent · check each straight':flips.length?'Tilt reverses · '+flips.join(' / '):
  list.alerts.length?'Check stripe positions':list.rows.some(r=>r.manual)?'Check profile':list.rows.length<2?'One setup':'Check both marks'
 q.fill(x,y,w,8.7,C.sheet)
 q.fill(x,y,.9,8.7,ink)
 q.text(x+3,y+5.8,shopName(list.id),3.6,C.ink,'bold','start',w*.255)
 q.text(x+w*.394,y+5.7,list.rows.map(t=>t.code).join('  →  '),3.18,C.navy,'mono','middle',w*.235)
 q.text(x+w-2.5,y+5.68,flag,3.1,ink,'bold','end',w*.454)
}
export function passStrip(q:Sheet,box:Box,t:Pass){
 const {x,y,w,h}=box,{s,p}=t
 const section=x+w*.257,clockAt=x+w*.602,size=Math.min(9.45,(h-8.3)/2),x3=x+w*.689
 const r=x+w-2.45,mid=y+h/2
 q.line(x,y+h,x+w,y+h,.17,C.soft)
 q.text(x+1.7,mid-8.4,passTitle(t),3.35,C.ink,'bold','start',section-x-3)
 q.text(x+1.7,mid-2.2,tagAt(t),3.02,C.muted,'plain','start',section-x-3)
 q.text(x+1.7,mid+3.7,t.rollText,3.29,t.roll!=null&&Math.abs(t.roll)>.004?C.orange:C.navy,'bold','start',section-x-3)
 q.text(x+1.7,mid+9.7,oldState(t),2.73,t.flip?C.orange:C.muted,'plain','start',section-x-3)
 if(t.manual){
    note(q,{x:section+2,y:mid-9,w:r-section-4,h:18},'Use the finished contour',[
      sawRange(s)||'No matching round cutter for this profile.',
      p.trial?.reason||'Review the actual part. Verify the profile on an offcut.'
    ],true)
    return
 }
 const hh=Math.min(27.8,h-2)
 millSide(q,section,mid-hh/2,w*.26,hh,p,s)
 endClock(q,clockAt,mid,size,p,s)
 q.text(x3,mid-9.3,labelAt(t).toUpperCase(),3.28,t.flip?C.orange:C.navy,'bold','start',r-x3)
 q.text(x3,mid-4.03,angleValue(s,false)+' incl.   /   '+angleValue(s,true)+' off',3.06,C.ink,'plain','start',r-x3)
 q.text(x3,mid+1.12,'Single '+clock(s.stripe)+'   ·   Double '+clock(s.drive),2.98,C.ink,'plain','start',r-x3)
 q.text(x3,mid+6.26,'Saw '+sawSize(p,s)+(sawRange(s)?' · taper':'')+'   /   Tip '+clock(tipAngle(p,s)),2.94,C.muted,'plain','start',r-x3)
 if(sawRange(s))q.text(x3,mid+11.18,sawRange(s),2.83,C.orange,'plain','start',r-x3)
}
export function passDrawing(t:Pass,w=174,h=66,off=true){
 const q=new Sheet(w,h,'Pass '+passTitle(t)+' · '+labelAt(t)),{s,p}=t
 const split=w*.66,r=Math.min(h*.30,w*.097)
 if(t.manual){note(q,{x:2,y:3,w:w-4,h:19},passTitle(t),[t.check],true);return q}
 q.text(2,4.8,'OPERATOR VIEW   /   Spindle at left',3,C.muted,'bold','start',split-4)
 q.text(w-2,4.8,'FROM '+p.end+' TOWARD '+(p.end==='A'?'B':'A'),3,C.muted,'bold','end',w-split-4)
 q.line(split,8,split,h-2,.22,C.soft)
 millSide(q,1,9,split-6,h-21,p,s)
 const ink=t.flip?C.orange:C.navy
 q.text(2,h-3.1,labelAt(t).toUpperCase(),4.15,ink,'bold','start',split*.55)
 q.text(split-3,h-3.1,angleValue(s,off)+(off?' off square':' included'),3.28,C.muted,'plain','end',split*.42)
 endClock(q,(w+split)/2,h*.50,r,p,s)
 q.text((w+split)/2,h-3.1,'Single / double   '+clockPair(t),3.05,C.navy,'bold','middle',w-split-4)
 return q
}
export function passSheet(ctx:PrintCtx,pats:Pattern[],id:string,from:End='A'){
 const t=ctx.s.tubes[id],plan=passes(t,pats,!!t.bends.length,from)
 const q=newSheet(ctx,'Pass order · '+shopName(id)),m=pageMargin(ctx),w=q.w-2*m
 const y=head(q,ctx,'Pass order   /   '+shopName(id)+(plan.ends.length>1&&!plan.holds.length?'   /   '+plan.from+' first':''),id.startsWith('f')?markLine(ctx,id):'Vertical spindle at left   /   Stock at right   /   Single mark on '+stripeWord(id)+' face   /   Double toward '+doubleWord(id)+' side','Orientation   /   mm')
 passBanner(q,m,y,w,plan)
 const rest=q.h-m-44
 if(plan.holds.length){
    note(q,{x:m,y:y+13,w,h:32},'Hold this tube. Review each end in Notching.',plan.holds.slice(0,4),true)
    foot(q,ctx,'HOLD    /    No cutting setup for this tube')
    return q
 }
 const start=y+12,h=Math.min(70,(rest-start)/plan.rows.length)
 if(h<38)throw Error('Use individual end sheets for this number of passes.')
 for(const [i,r] of plan.rows.entries()){
   const top=start+i*h
   const room=h>=49
   const size=h-(room?17:8)
   passStrip(q,{x:m,y:top,w,h:size},r)
   q.text(m+1.7,top+size+4.94,actionAt(r),2.98,r.flip||r.manual?C.orange:C.navy,'bold','start',w-4)
   if(room&&!r.manual){
     const why=[sawNote(r.p,r.s,true),r.p.approximation?'Check the local profile.':''].filter(Boolean).join(' ')
     q.text(m+1.7,top+size+10.8,why||[receiverOffset(r.s),materialToAxis(r.p,r.s,'joint')].join('   /   '),2.95,why?C.orange:C.muted,'plain','start',w-5)
   }
   q.line(m,top+h-1,m+w,top+h-1,.25,C.grid)
 }
 const noteY=Math.min(rest+2,start+h*plan.rows.length+3)
 const flags=[...plan.alerts]
 if(plan.bent)flags.push('Align the local straight next to the cut. Mark both ends as installed. No roll inferred across a bend.')
 if(plan.rows.some(r=>r.manual&&r.s.holeSaw?.kind==='taper'))flags.push('No round-cutter setup for this taper. Some handfile cleanup required. Check the finished outline.')
 else if(plan.rows.some(r=>r.s.holeSaw?.kind==='taper'))flags.push('Tapered receiver. Some handfile cleanup required. Check the full mill sheet for the effective setup.')
 note(q,{x:m,y:noteY,w,h:28},'Orientation only   /   Confirm against the current mill sheet',[
    ...flags.slice(0,1),'Read clockwise looking into the cut end. The triangle marks a longest tip. A change of tilt is separate from roll.',
    'Check the end, both stripes, exact angles, offsets and tool against actual stock. Use a test piece first.',...flags.slice(1,2)
 ],!!flags.length)
 foot(q,ctx,'Pass order   /   '+shortName(id)+'   /   Start at '+plan.from+'   /   Square is 90° included or 0° off')
 return q
}
