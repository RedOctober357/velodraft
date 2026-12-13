import {Pattern,V,shortName} from '../types'
import {Development,develop,referenceNames} from '../fullWrap'
import {pt,fmt,clock} from '../math'
import {PrintCtx,Sheet,C,head,foot,newSheet,pageMargin,note} from './draft'
import {sawLine} from '../shop'
import {tile} from './tile'
import {registration} from './registration'

// One continuous template. All graphics use the same origin (A tip,
// chosen seam), including the alignment ticks and fitting centers.
export function fullDrawing(d:Development,name:string){
 const {span:L,circ:P,start:a,finish:b}=d
 const top=11,bottom=top+P,w=Math.max(L+14,145),l=(w-L)/2,r=l+L
 const q=new Sheet(w,P+32,d.title+' · Full length')
 const lift=(p:V)=>pt(l+p.x,top+p.y)
 const A=a.points.map(lift),B=b.points.map(lift)
 const x0=l+a.hi-a.lo,x1=r-b.hi+b.lo,free=x1-x0
 const names=referenceNames(d.id),tape=free>16
 const seam=clock(d.seam)
 q.layer='KEEP'
 q.lines([...A,...B.slice().reverse()],0,'',[],true,C.pale)
 q.layer='REFERENCE'
 const outer=Math.min(60,w*.27)
 q.text(1,4.5,'A   /   '+a.name.toUpperCase(),3.7,C.ink,'bold','start',outer)
 q.text(w-1,4.5,b.name.toUpperCase()+'   /   B',3.7,C.ink,'bold','end',outer)
 q.text(w/2,4.5,d.title.toUpperCase()+'    /    '+d.section+'    /    C '+fmt(P,2)+' mm',3.05,C.navy,'bold','middle',w-2*outer-4)
 q.line(1,6.4,w-1,6.4,.17,C.line)
 const band=(j:number,index:number)=>{
    const y=top+j,id=index
    const i=A.reduce((best,a,k)=>Math.abs(a.y-y)<Math.abs(A[best].y-y)?k:best,0)
    const left=A[i].x,right=B[i].x
    if(index===1){
       for(const offset of [-.55,.55])if(y+offset>=top&&y+offset<=bottom)
        q.line(left,y+offset,right,y+offset,.28,C.orange)
    }else q.line(left,y,right,y,id===0?.36:.17,id===0?C.blue:C.line,id===0?[]:[3,2])
 }
 for(const [i,j]of d.quarters.entries()){
    band(j,i);if(j<.002)band(P,i)
 }
 q.line(A[0].x,top,B[0].x,top,.16,C.navy,[1.5,.95])
 q.line(A[0].x,bottom,B[0].x,bottom,.17,C.navy,[1.5,.95])
 // Repeat the key along the stock so separate tiles can be identified.
 const clear=(x:number,y:number,xSpan:number,h=6)=>d.marks.every(m=>Math.abs(m.x+l-x)>xSpan+7||Math.abs(top+m.y-y)>h)
 const zones=Math.max(1,Math.floor(free/132))
 const onPaper=(n:number)=>top+d.quarters[n]
 const labelY=(n:number)=>onPaper(n)+(d.quarters[n]>7?-1.7:4.2)
 if(tape){
    q.fill(x0+1,bottom+.3,free-2,6.2,C.sheet)
    q.lines([pt(x0+1,bottom),pt(x0+1,bottom+6.5),pt(x1-1,bottom+6.5),pt(x1-1,bottom)],.18,C.muted)
 }
 for(let i=0;i<zones;i++){
    const x=x0+(i+.5)*free/zones,sw=Math.min(104,free/zones-6)
    if(sw<=12)continue
    q.text(x,top-1.05,'SEAM   /   '+seam+' FROM A   ·   PRINT OUT',2.6,C.navy,'bold','middle',sw)
    if(tape)q.text(x,bottom+4.45,'TAPE    /    '+shortName(d.id)+'     ·     A    →    B     /     '+fmt(L,2)+' mm',2.83,C.navy,'bold','middle',sw)
    if(P<31)continue
    const textIn=(n:number,value:string,ink:string)=>{
       const y=labelY(n)
       if(clear(x,y,Math.min(value.length*1.1,sw/2)))q.text(x,y,value,2.8,ink,'bold','middle',sw)
    }
    textIn(0,'SINGLE   /   '+names[0].toUpperCase(),C.blue)
    textIn(1,'DOUBLE   /   '+names[1].toUpperCase(),C.orange)
    if(free>44)textIn(2,'←   A     /     KEEP     /     B   →',C.navy)
 }
 q.layer='CUT'
 for(const [edge,rim]of [[a,A],[b,B]] as const){
    q.lines(rim,.29,C.black)
    for(let i=1;i<rim.length;i++)if(edge.source[i])q.lines([rim[i-1],rim[i]],.38,C.orange)
 }
 const flags=Math.min(free/2-1,6)
 if(flags>=3.8&&P>=18){
    const levels=[.5,.33,.67,.2,.8]
    for(const [x,txt]of [[x0+flags,'A'],[x1-flags,'B']] as const){
       const y=levels.map(n=>P*n+top).find(y=>clear(x,y,4,6)&&[0,1].every(n=>Math.abs(onPaper(n)-y)>4))
       if(y!=null)q.tag(x,y,txt,3.4,C.navy)
    }
 }
 q.layer='CENTERS'
 const blocked:{x:number,y:number}[]=[]
 d.marks.forEach(m=>{
    const x=l+m.x,y=top+m.y
    const col=m.name.startsWith('F')?C.green:'#7947A9'
    q.circle(x,y,2.24,.25,col,C.paper)
    q.cross(x,y,3.25,col)
    q.circle(x,y,.45,.18,C.black,C.black)
    // Keep labels off other centers, seam, contours and prior labels.
    const choices=[[0,-6],[0,6],[9,-3],[9,3],[-9,-3],[-9,3],[0,-10],[0,10]]
    const spot=choices.map(([dx,dy])=>({x:x+dx,y:y+dy})).find(p=>
       p.x>x0+6&&p.x<x1-6&&p.y>top+2&&p.y<bottom-2&&
       d.marks.every(m=>Math.abs(m.x+l-p.x)>9||Math.abs(top+m.y-p.y)>4.5)&&
       blocked.every(s=>Math.abs(s.x-p.x)>13||Math.abs(s.y-p.y)>4.6))
    if(spot){
       blocked.push(spot)
       q.fill(spot.x-5.8,spot.y-1.9,11.6,4,C.paper)
       q.text(spot.x,spot.y+1.05,m.name,3.1,col,'bold','middle',11)
    }
 })
 q.layer='MEASURE'
 q.line(l,bottom+8.5,r,bottom+8.5,.18,C.navy)
 for(let i=0;i<L-3;i+=5){
    const major=i%50===0
    q.line(l+i,bottom+8.5,l+i,bottom+(major?12.4:i%10===0?11:10),major?.19:.14,C.navy)
    if(major&&i<L-15)q.num(l+i,bottom+15.5,i,2.92,C.navy,'middle')
 }
 q.line(r,bottom+8.5,r,bottom+12.4,.26,C.navy)
 q.num(r,bottom+15.5,fmt(L,2),2.89,C.navy,'end')
 q.text(1,bottom+19.95,'FROM A TIP   /   mm    ·    '+name,2.78,C.ink,'bold','start',w*.36)
 q.text(w*.5,bottom+19.95,'TIP TO TIP   '+fmt(L,2)+' mm',2.85,C.blue,'bold','middle',w*.24)
 const alert=d.omitted.length
 const legend=alert?alert+' MARKS HELD   /   SEE KEY':d.local?'VERIFY JOINT ON SCRAP':d.marks.length?'CENTERS ONLY    /    SEE KEY':'ACTUAL SIZE   /   CHECK SCALE'
 q.text(w-1,bottom+19.95,legend,2.82,alert||d.local?C.orange:C.muted,'bold','end',w*.36)
 return q
}
export function centerKey(ctx:PrintCtx,d:Development){
 const {marks,omitted,start:a,finish:b,circ,span}=d
 const count=marks.length+omitted.length
 const pages:Sheet[]=[]
 if(!count)return pages
 const m=pageMargin(ctx),names=referenceNames(d.id)
 for(let i=0;i<count;){
    const q=newSheet(ctx,d.title+' · Mark key '+(pages.length+1)),width=q.w-2*m
    pages.push(q)
    let y=head(q,ctx,'Full wrap · '+d.title,'A   /   '+a.name+'    →    B   /   '+b.name+'     ·     Single '+names[0]+', double '+names[1]+'.','Center marks   /   mm')
    note(q,{x:m,y,w:width,h:23},'Read the ruler from the longest tip of end A.',[
       'Tip to tip '+fmt(span,2)+' mm. Circumference '+fmt(circ,2)+' mm. Paper seam at '+clock(d.seam)+' looking into A.',
       'From seam follows the paper downward. Clock is measured clockwise from the single stripe looking into A.',
       'Crosses locate centers only. Confirm hole size, reinforcement and internal clearance from your hardware.'
    ])
    y+=26
    const reg=registration(d),k=Math.min(1.32,width/reg.w)
    q.place(reg,m+(width-reg.w*k)*.5,y,k);y+=reg.h*k+4
    const f=[0,.105,.321,.437,.553,.693,.804,.901,1]
    const x=(k:number)=>m+f[k]*width+1.7
    const row=(values:string[],ink:string,bold=false)=>values.forEach((v,k)=>q.text(x(k),y+5.55,v,bold?2.92:3,ink,bold?'bold':k<2?'plain':'mono','start',x(k+1)-x(k)-2.5))
    q.fill(m,y,width,8,C.dark)
    row(['Mark','Item','Tip A','Tip B','From seam','CW at A','Into A','Into B'],C.paper,true);y+=9
    while(i<count&&y<q.h-m-20){
       if(i%2===0)q.fill(m,y,width,8.5,C.sheet)
       const p=marks[i]
       if(p)row([p.name,p.type,fmt(p.x,2),fmt(span-p.x,2),fmt(p.y,2),fmt(p.cw,2)+'°',clock(p.cw),clock(-p.cw)],C.ink)
       else q.text(m+2,y+5.55,'HELD    /    '+omitted[i-marks.length],3.04,C.orange,'bold','start',width-4)
       i++;y+=8.6
    }
    foot(q,ctx,'M   /   cargo row and boss number      ·      F   /   cable fitting number      ·      Held centers are omitted from the template.')
 }
 return pages
}
export function fullWrapPages(ctx:PrintCtx,pats:Pattern[],id:string){
 const d=develop(ctx,pats,id)
 const q=fullDrawing(d,ctx.doc.name)
 const ends='A '+d.start.name+'    →    B '+d.finish.name
 const msg=d.omitted.length?d.omitted.length+' marks held. See key.':d.local?'Local joint estimate. Test on scrap.':'Printed face out. Match both stripes.'
 const info=ends+'    /    '+fmt(d.span,2)+' mm    /    Seam '+clock(d.seam)+' from A    /    '+msg
 return [...tile(q,ctx,d.title+' · Full wrap',info+'    /    '+sawLine(pats.filter(p=>p.id===id))),...centerKey(ctx,d)]
}
