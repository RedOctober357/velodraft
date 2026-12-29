import {C,Sheet,sheetSize} from '../print/draft'
import {csv} from '../output/csv'
import {withDir} from '../jig'
import {add,sub,mul,pt,vec,compactU,clamp,angle,dist} from '../math'
import type {Scene,Print,Unit,V} from '../types'
import {relative,pedal,type Plan,type Station,rig} from './geometry'
type Rig=ReturnType<typeof rig>
export const station=(o:Station)=>o==='captain'?'Captain':'Stoker'
export function fitSketch(scene:Scene,d:Plan,origin:Station,width:number,height:number,rotation=-30,showFeet=true,u:Unit='mm',digits=2,showRiders=false){
 const sheet=new Sheet(width,height,'Tandem layout · study')
 const {s,doc}=scene,{o}=d,{p,m}=s,{g}=doc.design
 const rim=g.rearDia/2,fork=g.frontDia/2
 const minX=Math.min(d.rear.x-rim,d.bSeat.x-155,d.backBar.x-55)-70
 const maxX=Math.max(d.front.x+fork,d.capBar.x+90)-minX+70
 const maxY=Math.max(showRiders?Math.max(d.riders.captain.head.y,d.riders.stoker.head.y)+130:0,d.cSeat.y+110,d.bSeat.y+110,d.capBar.y+90,d.backBar.y+90,d.rear.y+rim+30,d.front.y+fork+30,d.st.y+110,d.bt.y+110)
 const minY=-m.bbHeight-105
 const k=Math.min(width/maxX,height/(maxY-minY))
 const point=(p:V)=>pt((width-maxX*k)/2+(p.x-minX)*k,(height-(maxY-minY)*k)/2+(maxY-p.y)*k)
 const line=(a:V,b:V,w:number,c:string,dash:number[]=[])=>sheet.lines([point(a),point(b)],w,c,dash)
 const ring=(v:V,r:number,color:string,weight=.42,fill='')=>{const a=point(v);sheet.circle(a.x,a.y,r*k,weight,color,fill)}
 const label=(v:V,text:string,tone:string,size=3.3)=>{const a=point(v);sheet.text(a.x,a.y,text,size,tone,'bold','middle')}
 const ink=C.navy,metal=C.muted,back=C.orange
 const base=pt(d.rear.x-rim,-m.bbHeight)
 line(base,pt(d.front.x+fork,-m.bbHeight),.22,C.line)
 for(const [hub,r] of [[d.rear,rim],[d.front,fork]] as const){
   ring(hub,r,C.line,.55);ring(hub,r-34,C.grid,.3);ring(hub,14,C.dark,.5)
 }
 line(d.base,p.crown,2,metal);line(p.crown,d.front,2.2,metal)
 line(d.head,p.steerTop,1.15,metal);line(p.steerTop,d.capBar,1.55,metal)
 ring(d.capBar,17,metal,.5,C.sheet);ring(d.backBar,17,metal,.5,C.sheet)
 line(d.st,d.cPost,1.7,metal);line(d.bt,d.bPost,1.65,metal)
 line(d.stem,d.backBar,1.5,metal)
 for(const [saddle,post] of [[d.cSeat,d.cPost],[d.bSeat,d.bPost]]){
   line(post,saddle,1.2,metal)
   line(add(saddle,pt(-110,0)),add(saddle,pt(120,0)),2.6,C.dark)
 }
 for(const t of d.members){
   const front=['CT','HT','TT','DT'].includes(t.code)
   line(t.a,t.b,['CS','SS','X'].includes(t.code)?1.25:2.2,front?ink:back)
 }
 const chain=(a:V,b:V,ra:number,rb:number,tone:string)=>{
   const distance=dist(a,b)
   if(distance<=Math.abs(rb-ra))return
   const phi=angle(sub(b,a))
   for(const dir of [1,-1]){
     const offset=vec(phi+dir*Math.acos((ra-rb)/distance)*180/Math.PI)
     line(add(a,mul(offset,ra)),add(b,mul(offset,rb)),.28,tone)
   }
   ring(a,ra,tone,.27);ring(b,rb,tone,.27)
 }
 const rad=o.teeth*d.chain.pitch/(2*Math.PI)
 chain(d.back,d.cap,rad,rad,C.green)
 chain(d.back,d.rear,d.drive.a,d.drive.b,C.muted)
 for(const [bb,n,theta,caption,tone] of [[d.cap,o.frontCrank,rotation,'Captain',ink],[d.back,o.backCrank,rotation+o.phase,'Stoker',back]] as const){
   const foot=pedal(bb,theta,n)
   line(bb,foot,1.4,C.dark)
   if(showFeet){
     line(bb,pedal(bb,theta+180,n),.48,C.muted,[1.4,1.2])
     const heel=bb===d.cap?o.frontHeel:Math.max(0,o.stoker.shoeLength-o.stoker.cleat)
     const toe=bb===d.cap?o.captain.cleat:o.backToe
     line(add(foot,pt(-heel,g.pedalStack)),add(foot,pt(toe,g.pedalStack)),1.1,metal)
   }
   ring(foot,16,C.ink,.4,C.paper)
   ring(bb,31,tone,.6,C.paper);ring(bb,15,tone,.3,tone)
   if((origin==='captain')===(bb===d.cap))ring(bb,48,C.blue,.48)
   const seat=bb===d.cap?d.cSeat:d.bSeat
   if(!showRiders)label(add(seat,pt(0,65)),caption,tone,3.5)
   if(showRiders){
     const rider=bb===d.cap?d.riders.captain:d.riders.stoker
     const {hip,shoulder,elbow,wrist,head}=rider
     const joint=(v:V)=>ring(v,21,tone,.4,C.paper)
     for(const backLeg of [true,false]){
       const {knee,ankle,pedal}=rider.leg(theta+(backLeg?180:0))
       const stroke=backLeg?.48:1.2,ink=backLeg?C.line:tone
       if(knee){
         line(hip,knee,stroke,ink)
         line(knee,ankle,stroke,ink)
         if(!backLeg)joint(knee)
       }else line(hip,ankle,.45,C.red,[1,1])
       line(ankle,pedal,stroke,ink)
       if(!backLeg)joint(ankle)
     }
     line(hip,shoulder,1.65,tone)
     if(elbow){
       line(shoulder,elbow,1.25,tone)
       line(elbow,wrist,1.25,tone);joint(elbow)
     }else line(shoulder,wrist,.45,C.red,[1,1])
     line(bb===d.cap?d.capBar:d.backBar,rider.hands,1.75,metal)
     line(wrist,rider.hands,1,tone)
     line(shoulder,head,1.25,tone)
     ring(head,83,tone,.7,C.sheet)
     joint(hip);joint(shoulder);joint(wrist)
   }
 }
 const y=-m.bbHeight-54
 for(const bb of [d.cap,d.back]){
   line(add(bb,pt(0,-54)),pt(bb.x,y+20),.2,C.line,[1,1])
   line(pt(bb.x,y-16),pt(bb.x,y+25),.25,ink)
 }
 line(pt(d.back.x,y),pt(d.cap.x,y),.23,ink)
 const mid=point(pt(-o.span/2,y))
 sheet.fill(mid.x-15,mid.y-2.8,30,5.5,C.paper)
 sheet.text(mid.x,mid.y+1.05,compactU(o.span,u,digits)+' '+u,3,ink,'bold','middle',29)
 return sheet
}
export function tandemCsv(plan:Plan,origin:Station,fixture:Rig){
 const rows:(string|number)[][]=[]
 for(const a of plan.pins){
  const q=relative(plan,origin,a.position),w=fixture.proj(q)
  rows.push(['Point',a.code,a.name,q.x,q.y,w.x,w.y,'','',''])
 }
 for(const t of plan.members)rows.push(['Reference span',t.code,t.name,'','','','',t.length,'mm','Centerline only'])
 for(const r of fixture.rows){
   const convention='Positive '+r.positive.toLowerCase()+', negative '+r.negative.toLowerCase()
   rows.push(['Jig',r.code,r.title,'','','','',r.read,r.unit,[r.warning,convention].filter(Boolean).join(' · ')])
 }
 for(const [label,value,unit] of [
   ['BB spacing X',plan.o.span,'mm'],['Stoker BB rise',plan.o.rise,'mm'],['Actual BB centers',plan.chain.center,'mm'],
   ['Timing rings · '+plan.o.timing,plan.o.teeth,'teeth'],['Timing pitch',plan.chain.pitch,'mm'],['Timing links',plan.chain.links,'links'],
   ['Nominal centers',plan.chain.target,'mm'],['Required horizontal change',plan.chain.dx,'mm'],['Take-up each way',plan.o.takeup,'mm'],
   ['Captain crank',plan.o.frontCrank,'mm'],['Stoker crank',plan.o.backCrank,'mm'],['Crank phase',plan.o.phase,'deg'],
   ['Minimum horizontal shoe gap',plan.footGap,'mm'],['Stoker stem to rail area',plan.postRoom,'mm'],
   ['Rear tire to seat tube',plan.tireGap,'mm'],['Wheelbase',plan.wheelbase,'mm']
 ] as const){
   rows.push(['Layout','',label,'','','','',value,unit,''])
 }
 for(const n of [...plan.problems,...plan.notes,...fixture.warnings])rows.push(['Review','',n,'','','','','','',''])
 return csv({title:'Tandem',columns:['Study · '+station(origin)+' BB origin','ID','Feature','Level X (mm)','Level Y (mm)',fixture.style.name+' X (mm)','Jig Y (mm)','Value','Unit','Note'],rows},3)
}
export function tandemSheets(scene:Scene,plan:Plan,origin:Station,fixture:Rig,pref:Print,u:Unit,digits:number){
 const {w,h,m}=sheetSize(pref,true),iw=w-2*m,ih=h-2*m
 const len=(n:number)=>compactU(n,u,digits)+' '+u
 const title=(title:string,i:number)=>{
   const q=new Sheet(w,h,title)
   q.text(m,m+4,'TANDEM    /    '+station(origin).toUpperCase()+' BB ORIGIN',2.6,C.orange,'bold','start',iw*.72)
   q.text(w-m,m+4,'LAYOUT STUDY     '+i,2.6,C.muted,'bold','end',iw*.25)
   q.text(m,m+12,title,5,C.ink,'bold','start',iw*.6)
   q.text(w-m,m+12,scene.doc.name,3.6,C.navy,'bold','end',iw*.37)
   q.line(m,m+16,w-m,m+16,.24,C.soft)
   q.line(m,h-m-7,w-m,h-m-7,.24,C.soft)
   q.text(m,h-m-2,'Schematic only. Verify dimensions and fixture reach. No miter, strength or fabrication approval.',2.7,C.muted,'plain','start',iw)
   return q
 }
 const a=title('Riders and timing drive',1)
 const art=fitSketch(scene,plan,origin,iw,ih-72,-30,true,u,digits)
 a.place(art,m,m+18,1)
 const num=(q:Sheet,x:number,y:number,name:string,value:string,size=3.2)=>{
   q.text(x,y,name,2.65,C.muted,'plain','start',iw/3-3)
   q.text(x,y+4.6,value,size,C.ink,'bold','start',iw/3-3)
 }
 const o=plan.o
 const rows=[
   ['Wheelbase',len(plan.wheelbase)],['BB centers · horizontal / direct',len(o.span)+' / '+len(plan.chain.center)],['Stoker BB rise',len(o.rise)],
   ['Captain saddle to bar · X',len(plan.capReach)],['Stoker saddle to bar · X',len(plan.backReach)],['Shoe envelopes · minimum X',len(plan.footGap)],
   ['Timing · '+o.timing,o.teeth+' / '+o.teeth+' T · '+o.phase+'° · '+plan.chain.links+' links'],['Horizontal adjustment',len(plan.chain.dx)+(plan.chain.available<-.001?' · outside range':'')],['Take-up each way',len(o.takeup)],
   ['Final drive · stoker',scene.doc.design.g.ring+' / '+plan.drive.teeth+' T · '+len(o.rear)],['Pedal ground · front / rear',len(plan.capFloor)+' / '+len(plan.backFloor)],['Seat tube to rear tire',len(plan.tireGap)]
 ]
 rows.forEach(([name,n],i)=>num(a,m+iw*(i%3)/3,h-m-47+Math.floor(i/3)*10,name,n))
 const b=title('Fixture and station map',2)
 const narrow=iw*.48
 b.text(m,m+23,fixture.style.name+' · '+fixture.axes,3.35,C.navy,'bold','start',narrow-3)
 b.text(m+narrow,m+23,'Level X / Y   ·   '+u+'   ·   front and up positive',3.35,C.navy,'bold','start',iw-narrow)
 const pitch=clamp((ih-38)/plan.pins.length,5.6,8)
 plan.pins.forEach(({code,name,position},i)=>{
   const p=relative(plan,origin,position),y=m+30+i*pitch
   b.text(m+narrow,y,code+'   '+name,2.8,C.ink,'plain','start',iw*.278)
   b.num(w-m-iw*.115,y,compactU(p.x,u,digits),2.85,C.navy,'end',iw*.108)
   b.num(w-m,y,compactU(p.y,u,digits),2.85,C.navy,'end',iw*.108)
 })
 const second=station(origin==='captain'?'stoker':'captain')
 fixture.rows.forEach((r,i)=>{
   const y=m+30+i*pitch
   b.text(m,y,r.code+'   '+r.title,2.85,C.ink,'plain','start',narrow*.53)
   b.text(m+narrow-5,y,withDir(r,true,u,digits),2.85,r.warning?C.red:C.navy,'bold','end',narrow*.42)
 })
 const y=m+32+fixture.rows.length*pitch
 b.text(m,y,second+' BB · raw jig axes',3.1,C.orange,'bold','start',narrow-5)
 b.text(m,y+6,'X '+len(fixture.second.x)+'     Y '+len(fixture.second.y),3.05,C.ink,'bold','start',narrow-5)
 b.text(m,y+12,'Apply second-shell tooling offsets separately.',2.65,C.muted,'plain','start',narrow-5)
 b.text(m,y+19,fixture.jigWord+' · '+fixture.orientation,2.75,C.ink,'plain','start',narrow-5)
 const c=title('Tube references and checks',3)
 c.text(m,m+23,'Straight spans in the drawing plane · receiver to receiver · no trim or bend allowance',3.1,C.navy,'bold','start',iw)
 plan.members.forEach(({name,code,length},i)=>{
   const x=m+(i%2)*iw/2,y=m+30+Math.floor(i/2)*6.6
   c.text(x,y,code+'   '+name,3,C.ink,'plain','start',iw*.31)
   c.text(x+iw/2-5,y,len(length),3,C.navy,'bold','end',iw*.15)
 })
 const pages=[a,b,c]
 const notes=[...plan.problems,...fixture.warnings,...plan.notes]
 let sheet=c,top=m+31+Math.ceil(plan.members.length/2)*6.6
 for(const note of [...notes,'Confirm stoker stem fit, chainlines, four pedal clearances, steering and all welded joints on the actual parts.']){
   if(top+10>h-m-9){sheet=title('Layout checks',pages.length+1);pages.push(sheet);top=m+21}
   sheet.text(m,top+4,'•  '+note,3,plan.problems.includes(note)?C.red:C.muted,'plain','start',iw)
   top+=6
 }
 return pages
}
