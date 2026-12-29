import {C,Sheet,sheetSize} from './print/draft'
import {shopName,tubeLabel,type Doc,type Print,type Row,type Schedule,type Unit} from './types'
import {compact,compactU,pt} from './math'
import {turnWords} from './shop'
export type Move=Pick<Row,'mark'|'turn'|'stockTurn'|'radius'>
type Miss={miss:number,tangent:number}
type Preserved={
 end:'A'|'B',receiver:string,profileDelta:number|null,depth:number,straight:number,required:number,
 cropA?:number|null,otherReceiver:string,otherAngle:number,otherDepth:number,available:{bend:number,before:number,after:number}[]
}
export type Trial={ok:boolean,steps:Move[],machine:(null|{pointer:number|null,scale:number|null,die?:string})[],before?:Miss,after:Miss,lead:number,end:number,tilt:number,newIndexDelta?:number,holds:string[],review:string[],doc?:Doc,protected?:Preserved}
export const receiverName=(id:string)=>tubeLabel[id]||(id==='hood'?'Dropout hood':'Joint datum')
export const feedLength=(steps:Move[],i:number)=>{
 const p=steps[i-1]
 return steps[i].mark-(p?p.mark+p.turn*Math.PI/180*p.radius:0)
}
export function trialSheet(print:Print,doc:Doc,sc:Schedule,t:Trial,count:number,blank:number,die:number,unit:Unit,digits:number){
 if(!t.ok||t.holds.length)throw Error('Resolve the blank checks first.')
 const {w,h,m}=sheetSize(print),W=w-2*m
 const q=new Sheet(w,h,'Bend recovery')
 const num=(v:number)=>compactU(v,unit,digits)
 const length=(v:number)=>num(v)+' '+unit
 const note=(y:number,msg:string,color=C.muted,size=3.13,bold=false)=>q.text(m,y,msg,size,color,bold?'bold':'plain','start',W)
 const fixed=t.protected,zero=fixed?'longest finished tip':'original blank edge'
 note(m+6,'Bend recovery   /   '+shopName(sc.id),C.navy,5.65,true)
 note(m+13,doc.name+'   /   Rev '+doc.revision+'   /   '+unit+' and degrees')
 q.fill(m,m+18,W,16,fixed?C.pale:C.sheet)
 q.text(m+3,m+24,fixed?'Preserve end '+sc.from+'   /   '+receiverName(fixed.receiver)+'   /   Keep the original stripe':'Both ends uncut   /   Verify the new first stripe',3.8,C.navy,'bold','start',W-6)
 q.text(m+3,m+30,'Measure from the '+zero+' at '+sc.from+'.   Blank '+length(blank)+'   /   Die '+die+'°',3.25,C.ink,'plain','start',W-6)
 const y=m+46,left=m+9,width=W-18,x=(v:number)=>left+width*v/blank
 q.line(left,y,left+width,y,2.4,C.line)
 if(fixed)q.line(left,y,x(fixed.depth),y,2.4,C.orange)
 q.tag(m+3.8,y,sc.from,3.35,C.navy);q.tag(w-m-3.8,y,sc.to,3.35,C.navy)
 t.steps.forEach((s,i)=>{
    const a=x(s.mark),b=x(s.mark+s.radius*s.turn*Math.PI/180)
    q.line(a,y,b,y,2.5,i<count?C.green:C.blue)
    q.line(a,y-3.2,a,y+3.2,.45,C.navy)
 })
 q.arrow(pt(left,y+4.3),pt(left+width,y+4.3),C.muted,.22,1.8)
 note(y+11,'Developed length   /   Green is already bent. Blue is still to make.'+(fixed?' Orange marks the finished cut.':''))
 const top=m+62
 const col=[.015,.18,.334,.467,.596,.765,.938]
 const row=(i:number,values:string[],color:string)=>{
    values.forEach((v,j)=>q.text(m+W*col[j],top+5.5+i*8,v,3.03,color,!i?'bold':'plain',j===0?'start':'middle',W*([.118,.127,.138,.117,.124,.180,.122][j])))
 }
 q.fill(m,top,W,8,C.navy)
 row(0,['Step','State','Start','Feed','Radius','Stock turn','Bend'],C.paper)
 t.steps.forEach((s,i)=>{
   if(i%2===0)q.fill(m,top+(i+1)*8,W,8,C.sheet)
   row(i+1,[String(i+1),i<count?'Done':'Trial',num(s.mark),num(feedLength(t.steps,i)),num(s.radius),turnWords(s.stockTurn,2),compact(s.turn,2)+'°'],i<count?C.green:C.blue)
 })
 let yy=top+8*(1+t.steps.length)+6
 const line=(msg:string,color=C.muted,size=3.1,bold=false)=>{note(yy,msg,color,size,bold);yy+=5.8}
 line('Look along the feed from '+sc.from+'. First turn indexes the stripe. Later turns are relative. CW means clockwise.')
 line('Use relaxed angles. Verify die compensation separately. Do not repeat completed bends.')
 yy+=2.5
 if(fixed){
   line('End '+fixed.end+'   /   Do not re-cut or re-index',C.navy,3.9,true)
   line('Cut depth '+length(fixed.depth)+'   /   Full straight to first arc '+length(fixed.straight)+'   /   Contour matched')
   if(fixed.available.length)line('Required straight on each side of the remaining bends   '+length(fixed.required))
   for(const b of fixed.available)line('Bend '+b.bend+'   /   Before '+length(b.before)+'   /   After '+length(b.after),C.ink)
   line('End '+sc.to+'   /   '+receiverName(fixed.otherReceiver)+'   /   Stock beyond '+(fixed.otherReceiver?'tip ':'datum ')+length(t.end),C.navy,3.8,true)
   if(fixed.cropA!=null)line('Trial A crop   '+length(fixed.cropA))
   if(fixed.otherReceiver)line('Axis angle '+compact(fixed.otherAngle,2)+'°   /   Cut depth '+length(fixed.otherDepth)+'   /   Use the trial drawing for the final wrap.')
   else line('No solved wrap at this end. Confirm the landing directly on the hardware.',C.orange)
 }else{
   line('Reorient the blank   /   '+compact(t.tilt,2)+'°   /   First index change '+turnWords(t.newIndexDelta??0,2),C.navy,3.8,true)
   line('Extra stock at '+sc.from+'   '+length(t.lead)+'   /   Extra stock at '+sc.to+'   '+length(t.end))
   line('Recheck both miters, grip, butt reserves and the new stripe before marking.')
 }
 for(let i=count;i<t.steps.length;i++){
   const tool=t.machine[i]
   if(tool?.pointer!=null&&tool.scale!=null)line('Bend '+(i+1)+'   /   Linked die pointer '+length(tool.pointer)+'   /   Scale '+compact(tool.scale,2)+'°',C.ink)
 }
 yy+=3
 line('Review before using this trial',C.orange,3.8,true)
 for(const text of Array.from(new Set(t.review))){
   if(yy>h-m-17){note(h-m-10,'Additional review items in the trial CSV. Check the full record before use.',C.orange);break}
   line(text)
 }
 note(h-m-3,'Trial only. Confirm physical fit, tooling, wall thickness, springback and clearances on the actual part.',C.orange,3.12,true)
 return q
}
