// All drafting coordinates are millimeters relative to the top left. The
// same display list drives the preview, vector PDF and stand-alone SVG.
import {V,Print,Scene,Shop} from '../types'
import {pt,polar,linePath,off,angle,sub,dist,cos,sin,fmt,times,mid,compact,clamp} from '../math'
export type Face='plain'|'bold'|'mono'
export type Align='start'|'middle'|'end'
export type Label={type:'text',value:string,x:number,y:number,size:number,col:string,font:Face,align:Align,max:number,angle:number}
export type Path={type:'path',d:string,weight:number,col:string,fill:string,dash:number[],layer:string}
export type Box={x:number,y:number,w:number,h:number}
export type Drawing={type:'group',drawing:Sheet,x:number,y:number,scale:number,clip?:Box}
export type Item=Label|Path|Drawing
export type PrintCtx=Scene&{shop:Shop,print:Print}
export const C={ink:'#18283A',dark:'#243C54',muted:'#54687D',line:'#A2B1C2',soft:'#DBE3EC',grid:'#C5D1DE',sheet:'#F3F6FA',pale:'#EDF4FF',blue:'#1B5EC5',navy:'#234B78',green:'#14664C',red:'#A73525',orange:'#AA4B14',paper:'#FFFFFF',black:'#0F141C'}
export const papers={Letter:[215.9,279.4],A4:[210,297],Tabloid:[279.4,431.8],A3:[297,420],Roll:[297,420]} as const
export const sheetSize=(pref:Print,landscape=false)=>{
 const [a,b]=papers[pref.paper]||papers.Letter
 return {w:landscape?b:a,h:landscape?a:b,m:clamp(pref.margin,5,22)}
}
export class Sheet{
 binderPage?:number
 heading?:{stamp:number,revision:number}
 section?:string
 guides?:import('./guides').GuidePlan[]
 armGuides?:import('../linkage/memberGuidePlan').ArmGuidePlan[]
 checks?:import('./packetChecks').CheckRef[]
 review?:{count:number,holds:number,omitted:number,summary:string,page:number}
 tube?:string
 operation?:string
 cardRefs?:{key:string,code:string}[]
 links:{rect:Box,index:number,title:string}[]=[]
 w:number;h:number;name:string;items:Item[]=[];layer='LINEWORK';scaleLabel='';tile?:{row:number,col:number,across:number,down:number,stepX:number,stepY:number,originX:number,originY:number}
 constructor(w:number,h:number,name='Sheet'){
  this.w=w;this.h=h;this.name=name
 }
 path(d:string,weight=.25,col=C.ink,fill='',dash:number[]=[]){
  if(!d)return
  this.items.push({type:'path',d,weight,col,fill,dash,layer:this.layer})
 }
 lines(points:V[],weight=.25,col=C.ink,dash:number[]=[],closed=false,fill=''){
  this.path(linePath(points,closed),weight,col,fill,dash)
 }
 line(x1:number,y1:number,x2:number,y2:number,weight=.25,col=C.ink,dash:number[]=[]){
  this.path(`M${x1} ${y1} L${x2} ${y2}`,weight,col,'',dash)
 }
 box(x:number,y:number,w:number,h:number,weight=.2,col=C.line,fill=''){
  this.lines([pt(x,y),pt(x+w,y),pt(x+w,y+h),pt(x,y+h)],weight,col,[],true,fill)
 }
 fill(x:number,y:number,w:number,h:number,col:string){this.box(x,y,w,h,0,'',col)}
 circle(x:number,y:number,r:number,weight=.25,col=C.ink,fill='',dash:number[]=[]){this.ellipse(x,y,r,r,weight,col,fill,dash)}
 ellipse(x:number,y:number,rx:number,ry:number,weight=.25,col=C.ink,fill='',dash:number[]=[]){
  const k=.55228475,a=rx*k,b=ry*k
  this.path(`M${x+rx} ${y} C${x+rx} ${y+b} ${x+a} ${y+ry} ${x} ${y+ry} C${x-a} ${y+ry} ${x-rx} ${y+b} ${x-rx} ${y} C${x-rx} ${y-b} ${x-a} ${y-ry} ${x} ${y-ry} C${x+a} ${y-ry} ${x+rx} ${y-b} ${x+rx} ${y} Z`,weight,col,fill,dash)
 }
 text(x:number,y:number,value:string|number,size=3.25,col=C.ink,font:Face='plain',align:Align='start',max=0,angle=0){
  this.items.push({type:'text',x,y,value:String(value).replace(/[\t\n\r]+/g,' '),size,col,font,align,max,angle})
 }
 num(x:number,y:number,value:string|number,size=3.3,col=C.ink,align:Align='start',max=0){this.text(x,y,value,size,col,'mono',align,max)}
 place(drawing:Sheet,x:number,y:number,scale=1,clip?:Box){
   this.items.push({type:'group',drawing,x,y,scale,clip})
 }
 arrow(a:V,b:V,col=C.ink,w=.27,head=2.6,double=false){
   this.lines([a,b],w,col)
   const tip=(p:V,q:V)=>{
    const ang=angle(sub(q,p)),r=Math.min(head,dist(a,b)*.42)
    this.lines([polar(p,ang-18,r),p,polar(p,ang+18,r)],0,'',[],true,col)
   }
   tip(b,a)
   if(double)tip(a,b)
 }
 cross(x:number,y:number,r=2,col=C.muted){
   this.line(x-r,y,x+r,y,.2,col);this.line(x,y-r,x,y+r,.2,col)
 }
 tag(x:number,y:number,n:string|number,r=3.2,col=C.blue){
   this.circle(x,y,r,0,'',col);this.text(x,y+r*.37,n,r*1.06,C.paper,'bold','middle',r*1.6)
 }
 dim(a:V,b:V,gap:number,label:string,col=C.muted,size=3,truncate=false){
   const f=angle(sub(b,a)),run=dist(a,b)
   if(run<.002)return
   const shift=(q:V,d:number)=>polar(q,f+90,d)
   const p=shift(a,gap),q=shift(b,gap)
   let n=f>90?f-180:f<-90?f+180:f
   const pen=gap<0?-1:1
   ;[a,b].forEach(v=>this.lines([shift(v,gap===0?0:pen*.8),shift(v,gap+pen*1.7)],.17,col))
   this.arrow(p,q,col,.18,2.4,true)
   const c=mid(p,q),l=label.length*size*.6
   if(run>=l+7||!truncate){
    const at=polar(c,n-90,1.35)
    this.text(at.x,at.y,label,size,col,'mono','middle',0,n)
   }
 }
}
export function newSheet(ctx:PrintCtx,name:string,landscape=false){
 const {w,h}=sheetSize(ctx.print,landscape)
 return new Sheet(w,h,name)
}
export const pageMargin=(ctx:PrintCtx)=>sheetSize(ctx.print).m
export function head(q:Sheet,ctx:PrintCtx,title:string,desc:string,scale='Reference'){
 const m=pageMargin(ctx),r=q.w-m,w=r-m
 const name=ctx.doc.name,rev=ctx.doc.revision
 q.fill(m,m,1.4,13,C.blue)
 q.heading={stamp:q.items.length,revision:q.items.length+2}
 q.text(m+4,m+3.3,(ctx.print.stamp.trim()||'VELODRAFT').toUpperCase(),2.75,C.blue,'bold','start',w*.53)
 q.text(m+4,m+11.7,title,5.5,C.ink,'bold','start',w*.62)
 q.text(r,m+4,`${name}  /  Rev ${rev}`,3.45,C.ink,'bold','end',w*.4)
 q.text(r,m+10.9,scale,3.1,C.muted,'mono','end',w*.34)
 q.line(m,m+16,r,m+16,.25,C.line)
 if(desc)q.text(m,m+21.2,desc,3.07,C.muted,'plain','start',w)
 q.scaleLabel=scale
 return m+(desc?26:20)
}
export function gauge(q:Sheet,x:number,y:number,mm=100){
 q.line(x,y,x+mm,y,.25,C.black)
 for(let i=0;i<=mm;i+=5){
  const tall=i===0||i===mm
  const h=tall?2.1:i%10===0?1.45:.8
  q.line(x+i,y-h,x+i,y+h,tall?.28:.17,C.black)
 }
 q.text(x+mm/2,y-3.25,`${mm} mm  /  Check at actual size`,2.7,C.ink,'bold','middle')
}
export function foot(q:Sheet,ctx:PrintCtx,mark:string,check=false){
 const m=pageMargin(ctx),r=q.w-m,y=q.h-m
 const rem=r-m-(check?105:0)
 q.line(m,y-(check?11:7),r,y-(check?11:7),.2,C.line)
 if(check)gauge(q,m+.2,y-2.5)
 q.text(r,y-1,mark,2.8,C.muted,'plain','end',rem)
 if(check)q.text(r,y-5.4,'PRINT 100%   /   NO FIT OR SHRINK',2.85,C.ink,'bold','end',rem)
}
export function note(q:Sheet,box:Box,title:string,lines:string[],warn=false){
 const {x,y,w,h}=box
 q.fill(x,y,w,h,warn?'#FFF5E8':C.sheet)
 q.fill(x,y,.8,h,warn?C.orange:C.blue)
 if(title)q.text(x+3.5,y+5,title,3.2,warn?C.orange:C.navy,'bold','start',w-7)
 lines.forEach((s,i)=>q.text(x+3.5,y+(title?10.4:5)+5*i,s,3.02,C.ink,'plain','start',w-7))
}
export function keyRow(q:Sheet,x:number,y:number,w:number,k:string,value:string,color=C.ink){
 q.text(x,y,k,3.1,C.muted,'plain','start',w*.54)
 q.num(x+w,y,value,3.15,color,'end',w*.45)
}
export function table(q:Sheet,x:number,y:number,width:number,cols:[string,number][],rows:string[][],opts:{h?:number,accent?:number[],size?:number,grey?:number[],warn?:number[]}={}){
 const h=opts.h??7.4,sz=opts.size??3.1,total=cols.reduce((n,[l,w])=>n+Math.abs(w),0)
 ;[cols.map(c=>c[0]),...rows].forEach((r,i)=>{
  let xx=x
  const y0=y+h*i
  const warn=opts.warn?.includes(i-1)
  if(!i||i%2===0||warn)q.fill(x,y0,width,h,!i?C.dark:warn?'#FFF3E3':C.sheet)
  r.forEach((text,j)=>{
   const align=cols[j][1]<0,right=!align&&j>0,w=Math.abs(cols[j][1])/total*width
   q.text(xx+(right?w-2:2),y0+h*.5+(i?sz:2.87)*.35,text,i?sz:2.87,!i?C.paper:warn?C.orange:opts.accent?.includes(j)?C.blue:opts.grey?.includes(j)?C.muted:C.ink,!i?'bold':right?'mono':'plain',right?'end':'start',w-3.6)
   xx+=w
  })
 })
 q.line(x,y+h*(rows.length+1),x+width,y+h*(rows.length+1),.2,C.soft)
 return y+h*(rows.length+1)
}

