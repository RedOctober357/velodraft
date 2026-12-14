import {Sheet,C} from '../print/draft'
import {pt,compact,times,sin} from '../math'
import type {Envelope} from './fit'

// Dimension drawings always read from the reservoir mount toward the
// opposite eye, regardless of the shock's orientation in the bicycle.
export function shockDrawing(f:Envelope,eye:number,head:string){
 const q=new Sheet(205,70,'Shock side and lateral bounds in mm')
 const {values:v,spec:p,flipped}=f
 const coil=p.style==='coil',rev=p.style==='reverse',cross=p.variant==='Transverse'
 const left=Math.min(-10,v.start,-(v.back||0),rev?eye-v.first-v.length:v.first)
 const finish=coil?eye-v.last:rev?eye-v.first:v.first+v.length
 const first=rev?finish-v.length:v.first
 const right=Math.max(eye+10,v.end,v.neck||0,finish)
 const r=Math.max(v.diameter/2,(v.boss||0)/2,v.shaft/2,(v.collar||0)/2,10)
 const top=Math.max(r,v.reach)
 const k=Math.min(114/(right-left),38/(top+r))
 const X=(n:number)=>62+(n-(left+right)/2)*k,Y=(n:number)=>35-(n-(top-r)/2)*k
 const z0=flipped?v.drive:v.other,z1=flipped?v.other:v.drive
 const chart='#0F7169',light='#ceeae6',warm='#fae4cd',steel='#546681',dark='#26384c'
 const text=(x:number,y:number,t:string,color=C.navy,span=50)=>q.text(x,y,t,3.2,color,'bold','middle',span)
 const piece=(a:number,b:number,d:number,col:string)=>{
  if(b>a)q.box(X(a),Y(d/2),(b-a)*k,d*k,.32,dark,col)
 }
 q.line(139,4,139,66,.24,C.soft)
 q.text(4,4.5,'Side    /    '+head+' to '+(head==='E'?'F':'E'),3.2,C.muted,'bold')
 q.text(134,4.5,'Extended    /    mm',3,C.muted,'plain','end')
 q.text(144,4.5,'Installed width    /    mm',3.2,C.muted,'bold')
 const y=Y(0)
 q.box(X(v.start),Y(v.reach),k*f.span,k*v.reach,.22,chart,'#edf8f6')
 const rad=Math.min(cross?18:16,v.reach*.28,f.span*.3)
 const can=v.reach-rad,s=v.start+f.span*(cross?.58:.22)
 q.box(X(s-f.span*.13),Y(can),f.span*.26*k,k*can,.3,dark,steel)
 if(cross){
   q.circle(X(s),Y(can),rad*k,.34,dark,chart)
   q.circle(X(s),Y(can),rad*k*.77,.3,light,dark)
   q.circle(X(s),Y(can),rad*k*.45,.22,dark,C.paper)
 }else{
   q.box(X(v.start),Y(can+rad*.57),f.span*k,rad*1.14*k,.3,dark,chart)
   q.box(X(s),Y(v.reach),k*f.span*.7,k*rad*2,.3,dark,steel)
 }
 piece(0,eye,v.shaft,'#d1dae5')
 if(v.boss)piece(-v.back,v.neck,v.boss,dark)
 if(coil){
   piece(eye-v.last,eye-v.face,v.collar,dark)
   if(first<finish){
     const wire=Math.min(2.6,v.diameter*.125,(finish-first)*.05)
     const pts=times(181).map(i=>pt(X(first+wire+(finish-first-2*wire)*i/180),Y(sin(i*14)*(v.diameter/2-wire))))
     q.lines(pts,2*wire*k+.24,dark)
     q.lines(pts,2*wire*k,'#df7b34')
     q.box(X(first),Y(v.diameter/2),k*(finish-first),k*v.diameter,.22,C.orange)
   }
 }else{
   piece(first,finish,v.diameter,steel)
   piece(first+.06*v.length,first+.13*v.length,v.diameter,dark)
   piece(first+.8*v.length,first+.87*v.length,v.diameter,warm)
 }
 q.line(X(left)-2,y,X(right)+2,y,.18,C.line,[2,.8])
 for(const n of [0,eye]){
   q.circle(X(n),y,10*k,.38,dark,C.paper)
   q.circle(X(n),y,4*k,.25,dark,C.sheet)
   q.cross(X(n),y,1,C.muted)
 }
 q.lines([pt(X(v.start),y),pt(X(v.start),Y(v.reach)),pt(X(v.end),Y(v.reach)),pt(X(v.end),y)],.35,chart,[1.5,.8],true)
 const length=(a:number,b:number,base:number,height:number,label:string,c:string)=>{
  for(const x of [a,b])q.line(x,base,x,height,.19,c)
  q.arrow(pt(a,height),pt(b,height),c,.23,1.7,true)
  text((a+b)/2,height-1.7,label,c,Math.max(21,b-a+12))
 }
 length(X(v.start),X(v.end),Y(v.reach),13.5,compact(f.span)+' span',chart)
 length(X(0),X(eye),y+10*k,65,compact(eye,2)+' eye to eye',C.navy)
 const xx=125
 q.line(X(v.end)+.5,Y(v.reach),xx+1,Y(v.reach),.22,chart,[1,1])
 q.line(X(right)+2,y,xx+1,y,.2,chart)
 q.arrow(pt(xx,Y(v.reach)),pt(xx,y),chart,.25,2,true)
 q.text(xx+4,(Y(v.reach)+y)/2,compact(v.reach)+' reach',3.1,chart,'bold','middle',28,90)
 const w=Math.min(46/(Math.max(r,z0)+Math.max(r,z1)),38/(top+r))
 const center=171+(Math.max(r,z0)-Math.max(r,z1))*w/2,bottom=35+(top-r)*w/2
 const min=center-z0*w,max=center+z1*w,roof=bottom-w*v.reach
 q.box(min,roof,f.width*w,w*v.reach,.35,chart,light)
 q.circle(center,bottom,r*w,.32,dark,C.sheet)
 q.circle(center,bottom,Math.min(10,r)*w,.36,steel,C.paper)
 q.line(center,roof-2,center,bottom+r*w+2,.22,C.muted,[1.3,.6])
 q.line(min-2,bottom,max+2,bottom,.22,C.muted,[1.3,.6])
 length(min,max,roof,13.5,compact(f.width)+' total',chart)
 text(154,61,'Non-drive',C.muted,25)
 text(187,61,'Drive',C.muted,25)
 text(154,66,compact(z0),chart);text(187,66,compact(z1),chart)
 return q
}
