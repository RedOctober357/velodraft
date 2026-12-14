import {Box,C,Sheet,PrintCtx,head,foot,newSheet,table,pageMargin} from '../print/draft'
import {Plate,Hole,plateIssues,stackColors,partName,envelope} from './plates'
import {Bolt,BoltPath,packFor,dimension,mmText,shimText,stackDelta,failedThread} from './axles'

type Art=(q:Sheet,b:Box,p:Plate,h:Hole)=>void
const show=(x:number|undefined|null)=>x==null?'—':mmText(x)
function threadBand(q:Sheet,b:Bolt,path:BoltPath,area:Box){
 const {x,y,w,h}=area
 const f=path.fit!,z=path.grip,near=z+b.inset,far=near+b.depth
 const from=Math.max(0,Math.min(z,b.start)-2),to=Math.max(b.length,z+b.nutHeight)+1.5
 const left=x+w*.2,length=w*.77
 const at=(d:number)=>left+length*(d-from)/(to-from)
 q.fill(x,y,w,h,C.sheet)
 q.text(x+2,y+4,path.side,2.85,C.ink,'bold','start',w*.18)
 q.text(left,y+4,'Seat '+dimension(z)+' from under head',2.8,C.navy,'bold','start',length*.68)
 q.text(x+w-2,y+4,dimension(f.overlap)+' shared',2.8,failedThread(f)?C.red:C.green,'bold','end',length*.32)
 const rect=(a:number,l:number,r:number,color:string)=>{
    if(r>l)q.fill(at(l),y+a*h,at(r)-at(l),.14*h,color)
 }
 for(const [i,label] of ['Bolt','Receiver','Shared'].entries())
    q.text(x+2,y+h*(.425+i*.21),label,2.64,C.muted,'plain','start',w*.18)
 rect(.31,from,b.length,'#CBD9E6')
 rect(.31,b.start,b.end,stackColors.bearing)
 rect(.52,z,z+b.nutHeight,'#DEDCEC')
 rect(.52,near,far,stackColors.receiver)
 rect(.73,Math.max(b.start,near),Math.min(b.end,far),failedThread(f)?C.red:C.green)
 q.line(at(z),y+.26*h,at(z),y+.92*h,.24,C.muted,[.85,.65])
 if(b.bottom!=null)q.line(at(z+b.bottom),y+.45*h,at(z+b.bottom),y+.72*h,.48,C.red)
}

export function axlePage(ctx:PrintCtx,p:Plate,h:Hole,draw:Art){
 const plan=h.axle!,t=plan.spec,b=t.bolt
 const q=newSheet(ctx,'Rocker '+p.key+' · axle '+h.id)
 const m=pageMargin(ctx),w=q.w-2*m
 const issues=plateIssues(p)
 const top=head(q,ctx,h.id+'  /  Axle and shims',
   (plan.split?'Two separate lug bolts. Heads on the bearing side.':'One through bolt. Head on '+(t.headOnDrive?'drive.':'non-drive.'))+
   ' Rear view. Verify the assembly independently.',issues.length?'HOLD   /   mm':'Mock-up   /   mm')
 const u=Math.min(1.16,(q.h-m-top-10)/199)
 const y=(v:number)=>top+v*u
 const title=(s:string,j:number,aside:string)=>{
   q.text(m,y(j),s,3.5,C.ink,'bold','start',w*.48)
   q.text(m+w,y(j),aside,2.96,C.navy,'bold','end',w*.51)
 }
 const text=(s:string,j:number,issue=false)=>q.text(m,y(j),s,2.94,issue?C.orange:C.muted,issue?'bold':'plain','start',w)
 const section={x:m+1,y:y(6),w:w*.6,h:32*u}
 q.box(m,top,w,40*u,.22,C.soft)
 q.fill(m+.15,top+.15,w*.61,40*u-.3,C.sheet)
 q.text(m+2,y(4.5),'Non-drive',2.85,C.muted,'bold')
 q.text(m+w*.61-2,y(4.5),'Drive',2.85,C.muted,'bold','end')
 if(h.through>0&&h.floor>=0&&(h.bearing||!p.eye?.trunnion))draw(q,section,p,h)
 else q.text(m+3,y(20),'HOLD  /  Check seat first',3.3,C.red,'bold')
 const summary=[
   ['Joint',h.bearing?partName(h.bearing):'Shock eye'],
   [h.bearing?'ID × OD × body/span':'Bolt OD',h.bearing?envelope(h.bearing):dimension(h.through)],
   ['Inside gap',dimension(p.gap)],
   ['Set weight',t.grams?mmText(t.grams)+' g':'Allowance'],
   ['Tolerance per side','±'+dimension(t.tolerance)]
 ]
 for(const [i,[name,value]] of summary.entries()){
   q.text(m+w*.628,y(6+i*7),name,2.86,C.muted,'plain','start',w*.176)
   q.text(m+w-2,y(6+i*7),value,3.02,C.ink,'bold','end',w*.176)
 }
 title(h.stack?'Support spacers':'Eye stand-offs',46,'Cap is separate from the support stack')
 table(q,m,y(49),w,[['Side',-24],['Required',19],['Base',17],['Shims',17],['Total',17],['Difference',34],['Cap',16],['To face',17]],
    plan.ends.map((e,i)=>[e.side,show(e.required),e.measured?show(e.spacer):'—',e.measured?show(e.shims):'—',
      e.measured?show(e.shims+e.spacer):'—',stackDelta(e),show(packFor(t,i).cap),show(e.capClearance)]),
    {h:6.4*u,size:2.95,warn:plan.ends.flatMap((e,i)=>e.measured&&Math.abs(e.residual)>t.tolerance+1e-7?[i]:[])})
 for(const [i,e] of plan.ends.entries()){
   const a=packFor(t,i)
   text(e.side+'   /   '+(a.shims.length?'Shims '+shimText(a.shims):'No shims entered')+
     '   /   Spacer OD '+show(a.spacerOd)+'   /   Cap OD '+show(a.capOd),73+i*5.4)
 }
 title('Grip and overlap',86,b?'Target '+(b.target?dimension(b.target):'not entered'):'No bolt dimensions entered')
 const rows=plan.paths.flatMap(v=>[false,...v.measuredGrip==null?[]:[true]].map(measured=>{
   const grip=measured?v.measuredGrip:v.grip,f=measured?v.measuredFit:v.fit
   return {bad:f&&failedThread(f),values:[v.side,measured?'Measured':'Drawing',show(grip),
     show(f?.overlap),show(f?.shoulderRoom),show(f?.tail),show(f?.bottomRoom)]}
 }))
 table(q,m,y(89),w,[['Path',-24],['Stack',-22],['Grip',16],['Overlap',19],['Shoulder room',33],['Tip beyond',25],['To floor',19]],
   rows.map(x=>x.values),{h:6.5*u,size:2.97,warn:rows.flatMap((r,i)=>r.bad?[i]:[])})
 if(b){
   text('Bolt Ø'+show(b.diameter)+'   /   Head Ø'+show(b.headOd)+' × '+show(b.headHeight)+'   /   Under head to tip '+show(b.length)+
      '   /   Usable thread from '+show(b.start)+' to '+show(b.end),127)
   text('Receiver Ø'+show(b.nutOd)+' × '+show(b.nutHeight)+'   /   Inset '+show(b.inset)+'   /   Usable depth '+show(b.depth)+
      '   /   '+(b.bottom!=null?'Blind floor at '+show(b.bottom):'Open receiver'),132.5)
   const n=plan.paths.length,width=(w-3*(n-1))/n
   for(const [i,path] of plan.paths.entries())
      threadBand(q,b,path,{x:m+i*(width+3),y:y(136),w:width,h:25*u})
   text('Drawing grip. Dark bands show usable threads. Dashed line = receiver seat. Red tick = blind floor.',166)
 }else{
   text('Measure from under the bolt head to its tip and to the first and last usable threads.',131)
   text('Measure the receiver from its seat. Use an external nut or cap. Threaded lugs need a separate model.',137)
 }
 text('To face is positive beyond the plate. A negative tip value means the tip ends inside the receiver.',173)
 text('Negative shoulder room means plain shank reaches receiver threads. Zero floor room means contact.',178.5)
 text('Measured grip assumes closed contacts. The drawing keeps the required gaps. Confirm the ODs shown as dashes.',184)
 text('Check fits, seals, sleeves, thread specification, preload, retention, clearances and loads separately.',189.5,true)
 if(issues.length)text('HOLD   /   '+(plan.holds[0]??issues[0])+'   See rocker review.',196,true)
 foot(q,ctx,'External receiver study   /   Axial positions in mm   /   Reference only')
 return q
}
