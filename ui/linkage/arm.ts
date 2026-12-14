import type {V,Scene} from '../types'
import {pt,fmt,compact,mid,clamp} from '../math'
import {Sheet,C,PrintCtx} from '../print/draft'
import {Report} from '../print/report'
import type {Bar,Gap,Pair} from './model'
type Band={key:string,r0:number,r1:number,z0:number,z1:number}
export type ArmSweep={plates?:Band[],shock?:Band[],bars:Bar[],outline:Pair[],origin:string,gap:Gap}

export function armMap(scene:Scene,item:ArmSweep,full:boolean){
 const {bars,outline,gap}=item,g=scene.doc.design.g
 const q=new Sheet(164,92),art=new Sheet(164,92)
 const dir=gap.side==='Drive'?1:-1
 const radius=(p:V)=>Math.hypot(p.x,p.y)
 const high=outline.at(-1)![0],focus=mid(gap.start,gap.end,.5)
 const span=full?Math.max(120,.57*high,g.qFactor*.55+22):clamp(Math.abs(gap.value)*2.4+36,42,180)
 const k=70/span,x0=full?high*.53:radius(focus),z0=full?span*.48:focus.z*dir
 const X=(r:number)=>87+(r-x0)*k,Y=(z:number)=>45-(z-z0)*k
 const map=(p:V)=>pt(X(radius(p)),Y(dir*p.z))
 const left=14,w=146,top=9,h=70,step=span>225?50:span>100?20:span>55?10:5
 q.fill(left,top,w,h,C.sheet)
 for(let x=Math.max(0,Math.ceil((x0-73/k)/step))*step;X(x)<160;x+=step){
   art.line(X(x),top,X(x),top+h,.15,C.soft)
   q.num(X(x),83,compact(x),2.55,C.muted,'middle')
 }
 for(let z=Math.max(0,Math.ceil((z0-34/k)/step))*step;Y(z)>top;z+=step){
    art.line(left,Y(z),160,Y(z),.15,C.soft)
    q.num(left-1.7,Y(z)+.85,compact(z),2.55,C.muted,'end')
 }
 // Square-ended radial intervals here match the sweep's conservative arm envelope.
 for(let i=1;i<outline.length;i++){
   const [r0,y0]=outline[i-1],[r1,y1]=outline[i],lo=Math.min(y0,y1),hi=Math.max(y0,y1)+g.crankThick
   art.box(X(r0),Y(hi),k*(r1-r0),k*(hi-lo),.22,C.blue,C.pale)
   art.line(X(r0),Y(lo-gap.minimum),X(r1),Y(lo-gap.minimum),.42,C.orange,[1.1,.65])
 }
 art.lines(outline.map(([r,z])=>pt(X(r),Y(z))),.55,C.blue)
 const damper=/reservoir|shock/i.test(gap.check)
 const link=damper?gap.detail.split(' · ')[0]:gap.detail.split(' ')[0]
 if(damper)for(const p of item.shock||[]){
   const z=dir>0?p.z1:-p.z0,selected=p.key===link
   art.box(X(p.r0),Y(z),k*(p.r1-p.r0),k*z,.24,selected?C.green:C.muted,selected?'#9BD5CB':C.soft)
 }
 for(const p of item.plates||[]){
   const selected=p.key===link
   art.box(X(p.r0),Y(p.z1),k*(p.r1-p.r0),k*(p.z1-p.z0),.24,selected?C.green:C.muted,selected?'#9BD5CB':C.soft)
 }
 for(const bar of bars){
   if(scene.doc.design.linkage?.hardware.plates?.enabled&&item.plates?.length&&bar.class==='plate')continue
   if(bar.side!==gap.side&&bar.side!=='Both')continue
   const ps=Array.from({length:37},(_,i)=>map(mid(bar.start,bar.end,i/36)))
   const rad=bar.class==='plate'?scene.doc.design.linkage!.hardware.rocker/2:bar.radius
   art.lines(ps,2*rad*k,bar.code===link?'#9BD5CB':C.soft)
   art.lines(ps,.23,bar.code===link?C.green:C.muted,[1,1])
 }
 const a=map(gap.start),b=map(gap.end),col=gap.value<gap.minimum?C.red:C.ink
 art.lines([a,b],.66,col)
 for(const p of [a,b])art.circle(p.x,p.y,1.1,.34,col,C.paper)
 q.place(art,0,0,1,{x:left,y:top,w,h})
 q.box(left,top,w,h,.22,C.line)
 q.text(left,6,gap.side+' offset from center plane (mm)',3,C.navy,'bold')
 q.text(160,6,link+'   /   '+fmt(gap.value,2)+' mm at '+fmt(gap.compression,2)+' mm shock',3,col,'bold','end',82)
 q.text(left,89,'Crank envelope',2.9,C.blue,'bold')
 q.text(49,89,damper||gap.check==='Crank / plate hardware'||gap.check==='Crank / arm targets'?link:(gap.check==='Crank / plates'?'Plate ':'Link ')+link,2.9,C.green,'bold','start',23)
 q.text(73,89,'Target '+compact(gap.minimum),2.9,C.orange,'bold')
 q.text(160,89,'BB radius (mm)',2.9,C.muted,'bold','end')
 return q
}

export function armSheets(ctx:PrintCtx){
 const g=ctx.doc.design.g
 return ['cs','csL'].flatMap(id=>{
   const a=ctx.s.motion?.arms?.[id]
   if(!a)return []
   const {gap:q}=a
   const book=new Report(ctx,/reservoir|shock/i.test(q.check)?'Crank / shock envelope':'Crank / moving links',q.side+'  /  '+q.detail+'  /  '+fmt(q.compression,2)+' mm shock','Sweep   /   mm','Planning estimate   /   Verify both arms through travel')
   book.heading(q.side+'  /  '+fmt(q.value,2)+' mm gap  /  '+fmt(q.minimum,2)+' mm target')
   const cols=a.outline.length>18?4:2,rows=Math.ceil(a.outline.length/cols)
   const k=Math.min(book.w/164,1.3,Math.max(.60,(book.remaining()-83-(rows+1)*6)/92))
   book.q.place(armMap(ctx,a,true),book.m+(book.w-164*k)/2,book.y,k)
   book.y+=92*k+2
   book.paragraph('Installed Q '+compact(g.qFactor)+' mm, crank '+compact(g.crank)+' mm. '+a.origin+' / boot '+compact(g.armBoot)+' mm. Vertical wheel travel '+fmt(q.travel,2)+' mm at the minimum.')
   book.table(['At closest','Bike X','Bike Y','Bike Z','BB radius'],[30,18,18,18,23],[q.start,q.end].map((p,i)=>[i?'Arm envelope':'Link surface',...[p.x,p.y,p.z,Math.hypot(p.x,p.y)].map(v=>fmt(v,3))]))
   book.paragraph('The chart projects each point to its radius about the BB and distance from the center plane. Z is positive to drive. The calculation bounds each arm section over a full rotation at each sampled shock position.')
   book.paragraph('Confirm both sides and the complete motion with actual boots, fasteners, spiders, arm roots and guards. The arm model covers only the indicated radii.',C.orange)
   book.heading('Arm stations including boot')
   const columns=Array.from({length:cols},(_,i)=>i)
   book.table(columns.flatMap(()=>['BB radius','Inside offset']),columns.flatMap(()=>[1,1]),
    Array.from({length:rows},(_,i)=>columns.flatMap(j=>a.outline[i+j*rows]?.map(n=>fmt(n,3))??['',''])),6,[])
   return book.pages
 })
}
