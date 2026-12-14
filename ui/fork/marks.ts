import type {Scene,Schedule,V} from '../types'
import {tubeLabel} from '../types'
import {C,Sheet,PrintCtx,pageMargin,newSheet,head,note,foot} from '../print/draft'
import {sub,dot,unit,rad,fmt} from '../math'
import {endNames} from '../stock'
import {turnWords} from '../shop'
import {forkAxes,forkMarks} from './drawing'

// Installed axes and the operator's clock are different frames. Use the
// tangent in A to B order at BOTH ends, just as the rim solver does.
export function forkReference(scene:Scene,id:string,end:'A'|'B'){
 const t=scene.s.tubes[id],{down,forward}=forkAxes(scene)
 const a=end==='A',b=a?t.bends[0]:t.bends.at(-1)
 const dir=unit(b?a?sub(b.corner,b.start):sub(b.end,b.corner):sub(t.b,t.a))
 const {single,double}=forkMarks(scene,id,dir)
 const xyz=(v:V)=>[dot(v,forward),-dot(v,down),v.z]
 const words=(v:V)=>{
   const dirs=[['rear','forward'],['down','up'],['left','drive']]
   return xyz(v).map((x,i)=>({k:Math.abs(x),label:dirs[i][x<0?0:1]})).sort((l,r)=>r.k-l.k).filter(k=>k.k>.035).map(k=>k.label).join(' + ')
 }
 const [x,y]=xyz(single)
 const aBlue=Math.atan2(y,-x)/rad
 const label=id.startsWith('fc')?'Steerer up':Math.abs(aBlue)<.005?'Rear':
   Math.abs(aBlue)>89.995?(y>0?'Steerer up':'Axle down'):'Rear, '+fmt(Math.abs(aBlue),2)+'° '+(y>0?'up':'down')
 return {single,double,dir,label,paired:words(double),name:endNames(scene,id)[a?0:1]}
}
export function markLine(scene:Scene,id:string){
 const a=forkReference(scene,id,'A'),b=forkReference(scene,id,'B')
 return 'On jig   /   A single '+a.label.toLowerCase()+', pair '+a.paired+'   /   B single '+b.label.toLowerCase()+', pair '+b.paired
}
export function carryLine(run?:Schedule){
 if(!run||run.error||run.provisional)return 'Check bends and stock before transferring the single stripe.'
 if(!run.rows.length)return 'Straight stock. Continue both marks along the tube.'
 const end=run.to,roll=turnWords(run.farEndRoll,2)
 return roll==='Hold'?'Carry the single from '+run.from+' through all bends. Keep it at '+end+'.':
   'Carry the single from '+run.from+'. With '+end+' nearest you, mark a new single '+roll+' from that line.'
}
// These are identification rings. Single is placed at the top intentionally.
// A looks along the tube axis and B against it, so the pair changes sides.
export function markingCard(scene:Scene,id:string,run?:Schedule,width=182){
 const t=scene.s.tubes[id],valid=t.form_ok&&t.pattern_ok
 const q=new Sheet(width,42,tubeLabel[id]+' · identification')
 q.box(.2,.2,width-.4,41.6,.24,C.soft,C.paper)
 q.fill(.4,.4,width-.8,8,C.sheet)
 q.text(3,5.9,tubeLabel[id],3.55,C.ink,'bold','start',width*.5)
 q.text(width-3,5.8,(id.endsWith('L')?'L   /   Non-drive':'R   /   Drive')+'   ·   '+(valid?'Installed marks':'HOLD'),3.05,valid?C.muted:C.red,'bold','end',width*.47)
 q.line(width/2,10,width/2,31,.22,C.soft)
 for(const end of ['A','B'] as const){
    const {name,label,paired}=forkReference(scene,id,end),side=end==='A'?1:-1
    const u=side>0?0:width/2,x=u+12.6,y=21.7,r=7.7,txt=u+25,limit=width/2-27
    q.circle(x,y,r,.28,C.muted,C.sheet);q.circle(x,y,r-1.5,.19,C.line,C.paper)
    q.text(x,y+1.5,end,4.35,C.ink,'bold','middle')
    q.line(x,y-r-2,x,y-r+2.7,1.05,C.blue)
    for(const d of [-.87,.87])q.line(x+side*(r+2),y+d,x+side*(r-2.6),y+d,.76,C.orange)
    q.text(txt,15.35,name+' nearest you',3.27,C.ink,'bold','start',limit)
    q.text(txt,21.8,'Single · '+label,3.11,C.blue,'bold','start',limit)
    q.text(txt,28,'Pair · '+paired,3.11,C.orange,'bold','start',limit)
 }
 q.text(3,38,valid?carryLine(run):'Resolve the held bend or cut first. Marks are for review only.',3.08,valid?C.ink:C.red,'plain','start',width-6)
 return q
}
export function forkMarkSheet(ctx:PrintCtx&{runs?:Record<string,Schedule>}){
 const q=newSheet(ctx,'Fork marking key'),m=pageMargin(ctx),w=q.w-2*m
 let y=head(q,ctx,q.name,'Identify the two ends before clamping. Use the mill sheet to set tilt and roll for each pass.','Bench reference')
 q.text(m,y+3.7,'1   On the jig',3.5,C.ink,'bold')
 q.text(m,y+9.6,'Steerer vertical. Up is toward the stem. Rear faces the frame. Drive means the rider’s right.',3.07,C.muted,'plain','start',w)
 q.text(m,y+16.8,'2   Hold the named end nearest you',3.5,C.ink,'bold')
 q.text(m,y+22.9,'Put the single at the top. The pair is on your right at A and on your left at B. These rings identify marks only.',3.07,C.muted,'plain','start',w)
 y+=27
 const ids=['fb','fbL','fc','fcL'].filter(id=>ctx.s.tubes[id])
 const step=Math.min(48,(q.h-m-14-y)/ids.length),scale=Math.min(1,(step-2)/42)
 for(const id of ids){
   const card=markingCard(ctx,id,ctx.runs?.[id],w/scale)
   q.place(card,m,y,scale);y+=step
 }
 if(q.h-m-y>39)note(q,{x:m,y:y+2,w,h:24},'3   Take the blade to the mill',[
   'Use the marks on the local straight at the end being cut. Do not transfer the other end’s roll by eye.',
   'The saw is on your left. Match the two stripe positions on the setup card before setting tilt.',
   'Check the lead, both ends and the mirrored blade on actual stock before cutting.'
 ])
 foot(q,ctx,'Orientation only   /   Bender rotations and mill settings use their own reference views')
 return q
}
