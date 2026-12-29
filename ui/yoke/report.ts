import {type PrintCtx,newSheet,head,foot,pageMargin,table,C} from '../print/draft'
import {hostName} from './placement'
import type {Doc} from '../types'
import {fmt,compact,pt} from '../math'
import {csv} from '../output/csv'
import {type Sweep,type Finding,place,onHold,status} from './sweep'

export function label(run:Sweep){
 return run.kind==='slider'?'Slider position':run.kind==='shock'?'Shock stroke':'Fixed axle'
}
export function source(run:Sweep){
 const models=run.geometry.pieces.filter(p=>p.placed).length
 return !models?'Illustration':models===run.geometry.pieces.length?'Placed model':'Mixed surfaces'
}
export function mounting(run:Sweep){
 const m=run.mount
 return run.kind!=='shock'?label(run):(run.attached?'On bike · ':'Trial · ')+hostName(m,run.direct)+' · X '+compact(m.x)+' / Y '+compact(m.y)+' mm · '+compact(m.turn)+'°'
}
export const findingKey=(f:Finding)=>f.band.key+'/'+f.piece.key
export function sweepCsv(doc:Doc,r:Sweep){
 const xyz=(p:{x:number,y:number,z:number})=>[p.x,p.y,p.z]
 return csv({title:'Yoke clearance',columns:['Design','Rev','Yoke','Surface','Source','Part','Envelope','Range start mm','Range end mm','Mount','Motion','Position mm','Mark','Rear wheel travel mm','Gap mm','Target mm','Status','Yoke X mm','Yoke Y mm','Yoke Z mm','Part X mm','Part Y mm','Part Z mm','Placement X mm','Placement Y mm','Pitch deg','Notes'],
 rows:r.checks.flatMap(f=>f.values.map(q=>[
   doc.name,doc.revision,r.geometry.title,f.piece.name,f.piece.placed?'Placed model':'Illustration',f.band.title,f.band.note,f.band.low,f.band.high,
   mounting(r),label(r),q.pose.at,q.pose.tag,r.kind==='shock'?q.pose.travel:null,q.limited?null:q.gap,r.minimum,status(q.gap,r.minimum,q.limited),
   ...q.limited?[null,null,null,null,null,null]:[...xyz(place(q.surface,q.pose)),...xyz(place(q.target,q.pose))],q.pose.origin.x,q.pose.origin.y,q.pose.turn,r.geometry.notes.join(' ')
 ]))},4)
}
export function sweepSheet(ctx:PrintCtx,r:Sweep){
 const q=newSheet(ctx,'Yoke clearance'),x=pageMargin(ctx),w=q.w-2*x
 const first=r.checks[0],low=first.values[first.worst]
 const header=source(r)+'  /  '+r.geometry.title+'  /  '+r.poses.length+' position'+(r.poses.length===1?'':'s')+'  /  Target '+compact(r.minimum)+' mm'
 let y=head(q,ctx,'Yoke clearance',header,'Layout review · mm')
 q.text(x,y+3,mounting(r),3.4,C.dark,'bold','start',w)
 y+=6
 const h=Math.min(7.55,(q.h-y-x-91)/(r.checks.length+1))
 const flag=r.checks.map((f,i)=>onHold(f,r.minimum)?i:-1)
 y=table(q,x,y,w,[['Part',-36],['Surface',-37],['Gap',17],['Margin',18],[r.kind==='slider'?'Slider':r.kind==='shock'?'Shock':'Position',19],['Travel',16],['Review',-32]],
   r.checks.map(f=>{
      const a=f.values[f.worst]
      return [f.band.title,f.piece.name,...f.limited?['—','—','—','—']:[fmt(a.gap,2),fmt(a.gap-r.minimum,2),r.kind==='fixed'?'Fixed':fmt(a.pose.at,2),r.kind==='shock'?fmt(a.pose.travel,2):'—'],status(a.gap,r.minimum,f.limited)]
   }),{h,accent:[2],warn:flag,size:Math.min(3,h*.56)})
 y+=7
 q.text(x,y,first.limited?'Review the unresolved surface':first.band.title+'  /  '+first.piece.name+'  /  Closest sampled points',3.6,C.dark,'bold','start',w)
 const coordinate=(v:typeof low.surface)=>[v.x,v.y,v.z].map(n=>fmt(n,2)).join('   /   ')
 if(!first.limited){
    q.text(x,y+6,'Yoke   '+coordinate(place(low.surface,low.pose)),2.9,C.blue,'mono','start',w*.48)
    q.text(x+w,y+6,'Part   '+coordinate(place(low.target,low.pose)),2.9,C.dark,'mono','end',w*.48)
    q.text(x,y+11,'From BB · X forward / Y up / Z toward drive. Negative gap indicates overlap with the envelope.',2.85,C.muted,'plain','start',w)
 }
 y+=16
 if(!first.limited&&r.poses.length>1){
    const bottom=y+16,top=y,lo=Math.min(...first.values.map(q=>q.gap),r.minimum)-.5,hi=Math.max(...first.values.map(q=>q.gap),r.minimum)+.5
    const gx=(at:number)=>x+w*at/r.poses.at(-1)!.at,gy=(v:number)=>bottom-(v-lo)/(hi-lo)*16
    q.box(x,top,w,16,.2,C.soft)
    q.line(x,gy(r.minimum),x+w,gy(r.minimum),.27,C.orange,[2,1])
    q.lines(first.values.map(v=>pt(gx(v.pose.at),gy(v.gap))),.46,C.blue)
    q.circle(gx(low.pose.at),gy(low.gap),1,.25,C.blue,C.paper)
    q.text(x,bottom+4,label(r)+'   /   0 to '+compact(r.poses.at(-1)!.at)+' mm   /   Blue = gap   /   Dashed = target',2.8,C.muted,'plain','start',w)
    y+=24
 }
 const checks=[...r.geometry.bands.map(b=>b.title+' · '+b.note+(b.kind==='tire'?'':' · radius '+compact(b.low,1)+' to '+compact(b.high,1)+' mm')),
    'Screening only. Position samples can miss contact. Check the real assembly through travel and allow for flex, tolerances and mud.',
    ...r.geometry.notes]
 const step=Math.min(5.2,(q.h-x-10-y)/checks.length)
 checks.forEach((line,i)=>q.text(x,y+step*(i+1),line,Math.min(2.95,step*.81),i<r.geometry.bands.length?C.dark:C.orange,'plain','start',w))
 foot(q,ctx,'Yoke study   /   Verify the assembly in the shop')
 return q
}
