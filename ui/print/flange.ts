import {V,Pattern,Hood,HoodReport,Scene,shopName,shortName} from '../types'
import {pt,fmt,compact,polar,dist,mid,unit,sub,add,mul,rot,signed,clamp,angle,cos,sin} from '../math'
import {C,Sheet,PrintCtx,newSheet,pageMargin,table,head,note,foot} from './draft'
import {sliderName} from './slider'
import {section,skinPoint} from '../scene/model'
import {hoodSamples,checkLabel,unmatched} from '../modelContact'
import {referenceAt} from '../scene/reference'
import {bodyPoint,contactMargin} from '../hardwareFit'
import {odName} from '../stock'

export type FlangeResult={pat:Pattern&{hood:HoodReport},developed:number,tip?:number}
export type FlangeTrial={results:FlangeResult[]}
export function padSeed(scene:Scene,id:string,strato:boolean):Hood{
 const {s,doc}=scene,g=doc.design.g,m=s.tubes[id],cs=id.startsWith('cs'),a=m.a
 const axis=g.sliderModel==='fixed'?0:g.sliderAxis
 const local=rot(sub(a,s.p.rear),-axis),z=Math.abs(a.z)-g.hubWidth/2
 const width=strato?22:Math.ceil(Math.max(m.stations[0].w+6,22))
 const t=m.stations[1].p,theta=Math.atan2(t.y-a.y,t.x-a.x)*180/Math.PI-axis
 return {id,x:strato?36.54:local.x-(g.sliderModel==='fixed'?0:g.sliderPosition),
   y:strato?(cs?-5.45:5.45):local.y-(g.sliderModel==='fixed'?0:g.sliderLift),
   width,od:34.925,arc:strato?90:120,clock:strato?(cs?-45:45):theta,thickness:2,inner:z-width/2}
}
export function arcWord(deg:number){
 const d=((deg+540)%360)-180
 return compact(Math.abs(d),2)+'°'+(Math.abs(d)<.004||Math.abs(d)>179.996?'':d<0?' down':' up')
}
const safe=(v:number)=>fmt(v,2)
export const padColor=(h:HoodReport,z:number,a:number)=>{
 const margin=h.spec.reserve||0
 const arc=(h.spec.arc/2-Math.abs(a-h.spec.clock))*Math.PI*h.spec.od/360
 return h.spec.arc<360&&arc<margin-1e-6||z<h.from+margin-1e-6||z>h.to-margin+1e-6?C.red:C.green
}
export function flangeDrawing(scene:Scene,p:FlangeResult,w=205,h=88){
 const q=new Sheet(w,h,'Flange contact'),a=p.pat.hood,d=a.spec,r=d.od/2
 const member=scene.s.tubes[d.id],stem=member.a
 const theta=a.axis+d.clock
 const span=w*.49
 q.fill(0,0,span-1,h,C.sheet);q.fill(span+1,0,w-span-1,h,C.sheet)
 q.text(4,6,'SIDE VIEW',3,C.navy,'bold')
 q.text(span-5,6,'Front →',2.9,C.muted,'plain','end')
 q.text(span+5,6,'FLANGE SURFACE',3,C.navy,'bold')
 q.text(w-4,6,'Inside to outside →',2.8,C.muted,'plain','end')
 const v=unit(sub(member.stations[1].p,stem))
 const scale=Math.min((span-21)/(r*3.4),(h-27)/(r*2.9))
 const c=pt(span*.46,h*.47)
 const view=(x:V)=>pt(c.x+(x.x-a.center.x)*scale,c.y-(x.y-a.center.y)*scale)
 const side=new Sheet(span,h)
 const s=section(member,0),n=p.pat.points.length-1
 // Project the actual near half of the sampled miter. Do not connect
 // rays across a missed cut or fabricate a cap when coverage is partial.
 const reach=Math.max(4*r,p.pat.hi+2*r)
 const tip=(i:number)=>skinPoint(s,p.pat,false,i,n).face
 const far=(sign:number)=>view(add(add(stem,mul(v,reach)),mul(s.n,sign*(s.h/2+p.pat.stock.heightRate*Math.min(p.pat.hi,reach)))))
 const face=n>1&&a.count===n&&member.form_ok
 if(face){
    const arc=Array.from({length:Math.floor(n/2)+1},(_,i)=>view(tip(d.id.endsWith('L')?n-i:i)))
    side.lines([far(1),...arc,far(-1)],.34,C.muted,[],true,C.paper)
 }else{
    for(const sign of [1,-1])side.lines([view(add(stem,mul(s.n,s.h*.5*sign))),far(sign)],.26,C.muted,[1,1])
 }
 side.lines([view(add(stem,mul(v,-r*.45))),view(add(stem,mul(v,reach)))],.3,C.muted,[1.5,1])
 const start=theta-d.arc/2
 const ring=(radius:number)=>Array.from({length:151},(_,i)=>polar(c,-start-i*d.arc/150,radius*scale))
 side.circle(c.x,c.y,r*scale,.25,C.line,'',[1,.8])
 side.lines([...ring(r),...ring(r-d.thickness).reverse()],.28,C.navy,[],true,C.navy)
 side.line(c.x-2,c.y,c.x+2,c.y,.38,C.navy);side.line(c.x,c.y-2,c.x,c.y+2,.38,C.navy)
 side.lines([c,ring(r)[0]],.25,C.line,[1,1]);side.lines([c,ring(r)[150]],.25,C.line,[1,1])
 const j=view(stem)
 side.circle(j.x,j.y,1.2,.32,C.blue,C.paper)
 const z0=Math.min(a.from,a.count?a.minZ:a.from),z1=Math.max(a.to,a.count?a.maxZ:a.to)
 const t0=Math.min(d.clock-d.arc/2,a.count?a.minAngle:1e4),t1=Math.max(d.clock+d.arc/2,a.count?a.maxAngle:-1e4)
 const x=(v:number)=>span+14+(w-span-25)*(v-z0)/(z1-z0),y=(t:number)=>14+(h-33)*(t1-t)/(t1-t0)
 const x0=x(a.from),x1=x(a.to),yy=y(d.clock+d.arc/2),yh=y(d.clock-d.arc/2)
 q.box(x0,yy,x1-x0,yh-yy,.28,C.navy,C.paper)
 q.line((x0+x1)/2,yy,(x0+x1)/2,yh,.2,C.line,[1,1])
 q.line(x0,y(d.clock),x1,y(d.clock),.2,C.line,[1,1])
 for(const t of [d.clock-d.arc/2,d.clock+d.arc/2])q.text(x0-1.5,y(t)+1,arcWord(t),2.65,C.muted,'mono','end',11)
 const hub=scene.doc.design.g.hubWidth/2
 q.text(x0,h-14,safe(a.from-hub),2.7,C.navy,'mono','middle')
 q.text(x1,h-14,safe(a.to-hub),2.7,C.navy,'mono','middle')
 const reserve=d.reserve||0
 const inset=d.arc===360?0:reserve*360/(Math.PI*d.od)
 if(reserve>0&&2*reserve<d.width&&2*inset<d.arc){
    const l=x(a.from+reserve),top=y(d.clock+d.arc/2-inset)
    q.lines([pt(l,top),pt(x(a.to-reserve),top),pt(x(a.to-reserve),y(d.clock-d.arc/2+inset)),pt(l,y(d.clock-d.arc/2+inset))],.22,C.orange,[1.3,.7],true)
 }
 // The width/arc chart is a coordinate plot. Mark discontinuities when the
 // cutter misses a ray instead of drawing across a missing contour.
 let prev:{i:number,v:V}|undefined
 if(a.neighbor?.outline){
   const {outline,overlap}=a.neighbor
   for(let i=0;i<outline.length;i+=2){
     const [z,t]=outline[i]
     if(i%10<6&&z>=z0&&z<=z1&&t>=t0&&t<=t1)q.circle(x(z),y(t),.31,0,'',overlap?C.red:C.blue)
   }
 }
 const pts=a.contacts
 for(const [i,z,t] of pts.length?[...pts,[n,...pts[0].slice(1)]]:[]){
   const v=pt(x(z),y(t)),col=padColor(a,z,t)
   if(prev&&i-prev.i===1&&Math.abs(v.y-prev.v.y)<h*.4)q.lines([prev.v,v],.64,col)
   prev={v,i}
   const u=polar(c,-t-a.axis,r*scale)
   if(i%3===0)side.circle(u.x,u.y,.47,0,'',col)
 }
 if(a.landing){
    const {point,out,angle}=a.landing,p=view(point)
    side.circle(p.x,p.y,1.1,.45,C.orange,C.paper)
    if(out+hub>=z0&&out+hub<=z1&&angle>=t0&&angle<=t1){
      q.circle(x(out+hub),y(angle),1.6,.34,C.orange,C.paper)
      q.cross(x(out+hub),y(angle),.95,C.orange)
    }
 }
 q.place(side,0,0,1,{x:1,y:9,w:span-3,h:h-20})
 q.text(4,h-4,'Blue reference A   /   Orange landing',2.9,C.blue,'bold','start',span-9)
 q.text(span+5,h-4,a.neighbor?'Dashed '+shortName(a.neighbor.id)+'   /   '+(a.neighbor.overlap?'Overlapping footprints':'Gap '+fmt(a.neighbor.gap,3)+' mm'):'Outward from hub face   /   mm',2.9,C.muted,'plain','start',w-span-9)
 return q
}

export function flangeSheet(ctx:PrintCtx,p:FlangeResult){
 const q=newSheet(ctx,'Flange check'),m=pageMargin(ctx),w=q.w-2*m,s=p.pat,a=s.hood,d=a.spec
 const g=ctx.doc.design.g,drive=d.id.endsWith('L')?'Non-drive':'Drive'
 const comparison=hoodSamples(a,referenceAt(ctx,d.id,'A'))
 const warning=comparison&&unmatched(comparison)
 const date=g.sliderModel==='fixed'?'Axle center':sliderName(g.sliderModel)+' track datum'
 const first=head(q,ctx,'Dropout flange   /   '+shortName(d.id),date+'   /   '+drive+'   /   X toward front along datum, Y above datum. Angles up or down from forward.','Layout trial   /   mm')
 const h=Math.min(96,q.h-2*m-160)
 const ref=bodyPoint(g,d.id),xyz=[ref.x,ref.y,ref.z].map(t=>compact(t,3)).join(' / ')
 const arc=a.count&&d.arc<360?fmt(Math.abs(a.arcMargin)*Math.PI*d.od/360,3):'—'
 q.place(flangeDrawing(ctx,p,w,h),m,first)
 const y=table(q,m,first+h+4,w,[['Flange',-36],['Input',41],['Contact',-46],['Result',41]],[
  ['Center X / Y',safe(d.x)+' / '+safe(d.y),'Inside pad limits',a.coverage+' / '+(s.points.length-1)],
  ['Hood OD / saw',odName(d.od),a.edge<0?'Past flange edge':'Nearest edge margin',a.count?fmt(Math.abs(a.edge),3):'—'],
  ['Radius',fmt(d.od/2,4),a.arcMargin<0?'Past arc end':'Arc end margin',arc],
  ['Width',safe(d.width),'Inner contact from center',a.count?safe(a.minZ):'—'],
  ['Inner edge from hub',safe(d.inner),'Outer contact from center',a.count?safe(a.maxZ):'—'],
  ['Flange wall',safe(d.thickness),'Lowest contact angle',a.count?arcWord(a.minAngle):'—'],
  ['Arc midpoint',arcWord(d.clock),'Highest contact angle',a.count?arcWord(a.maxAngle):'—'],
  ['Arc span',safe(d.arc)+'°','Trim from A joint',s.issue?'HOLD':safe(s.lo)],
  ['Minimum margin',fmt(d.reserve||0,3),'Closest margin',a.count?fmt(contactMargin(a),3):'—'],
  ['A   X / Y / out',xyz,'Landing angle / from hub',a.landing?arcWord(a.landing.angle)+' / '+fmt(Math.abs(a.landing.out),3)+(a.landing.out<0?' inboard':' outboard'):'—'],
 ],{h:7.25,size:3.08})
 note(q,{x:m,y:y+6,w,h:25},s.issue?'HOLD   /   Incomplete or unverified contact':warning?'Check reference   /   Compare the actual part':'Trial only   /   Check the actual dropout before cutting',[
    s.issue||(s.approximation?'The end changes section. Contact is approximate.':'The sample loop fits the entered cylindrical pad. This is a geometric check only.'),
    comparison?checkLabel(comparison):'Red marks miss the required margin. The chart uses distance out from the hub face. A break can indicate a missed cut.',
    'Confirm the insert, radius, width and arc. The saw size is nominal. Use the setup and wrap for cutting.'
 ],!!s.issue||s.approximation||!!warning)
 foot(q,ctx,'Velodraft   /   Flange clearance   /   Schematic reference   /   Do not trace this sheet')
 return q
}