import {FittingPlan,FitMark,Scene,shortName,shopName} from '../types'
import {pt,add,mul,cos,sin,fmt,compact,clock} from '../math'
import {PrintCtx,Sheet,C,head,foot,note,table,pageMargin,sheetSize,newSheet} from './draft'
import {tile,plan} from './tile'
import {stripeWord} from '../shop'
import {ends,display,tag,colorFor,time,listed,bandOK,registrations,footprint} from '../fittings'

function index(q:Sheet,x:number,y:number,r:number,deg:number,b:boolean,ink:string){
 const u=(a:number,l:number)=>pt(x+sin(a)*r*l,y-cos(a)*r*l)
 q.circle(x,y,r,.3,C.navy,C.paper)
 for(let j=0;j<12;j++)q.lines([u(j*30,.79),u(j*30,1)],.25,C.line)
 q.lines([u(0,.65),u(0,1.18)],.7,C.blue)
 for(const d of [-5,5])q.lines([u((b?270:90)+d,.68),u((b?270:90)+d,1.16)],.4,C.orange)
 q.lines([pt(x,y),u(deg,.91)],.6,ink)
 const end=u(deg,.91)
 q.circle(end.x,end.y,.91,.26,ink,ink)
 q.circle(x,y,.55,.24,C.ink,C.paper)
}
export function fittingDial(row:FittingPlan,fromB:boolean,blank:boolean){
 const label='Look into '+(fromB?'B':'A')
 const q=new Sheet(73,49,label),m=row.mark
 if(!m)return q
 const a=blank?(fromB?m.blankB:m.blankA):(fromB?m.clockB:m.clockA)
 const color=row.holds.length?C.red:colorFor(row.spec)
 q.fill(0,0,q.w,q.h,C.sheet)
 q.text(36.5,5.3,label,3.72,C.navy,'bold','middle')
 const dir=fromB?-1:1
 index(q,36.5,24,12.3,a,fromB,color)
 q.text(36.5-dir*16.4,25,'Left',3.25,C.muted,'bold',fromB?'start':'end')
 q.text(36.5+dir*16.4,25,'Drive',3.25,C.orange,'bold',fromB?'end':'start')
 q.text(36.5,44,time(a),4.6,color,'bold','middle')
 return q
}
function badge(q:Sheet,x:number,y:number,p:FittingPlan,i:number){
 const ink=p.holds.length?C.red:colorFor(p.spec),left=p.spec.tube.endsWith('L')
 q.circle(x,y,3.1,.38,ink,left?C.paper:ink)
 q.text(x,y+1.05,i+1,3,left?ink:C.paper,'bold','middle')
}
function fittingMap(ctx:PrintCtx){
 const items=listed(ctx)
 if(items.length<4&&!items.some(({p})=>p.spec.tube.endsWith('L')))return []
 const m=pageMargin(ctx),pages:Sheet[]=[],page=sheetSize(ctx.print)
 const rows:{id:string,part:number,n:number,line:typeof items}[]=[]
 for(const id of ['tt','dt','st','brace',...(ctx.doc.design.extraTubes??[]).map(t=>t.id),'cs','csL','ss','ssL']){
    const group=items.filter(({p})=>p.spec.tube===id).sort((a,b)=>(a.p.mark?.a??Infinity)-(b.p.mark?.a??Infinity))
    for(let j=0;j<group.length;j+=6)rows.push({id,line:group.slice(j,j+6),part:1+j/6,n:Math.ceil(group.length/6)})
 }
 const count=Math.max(1,Math.floor((page.h-2*m-64)/42))
 for(let j=0;j<rows.length;j+=count){
    const q=newSheet(ctx,'Fitting map'),w=q.w-2*m
    let y=head(q,ctx,'Fitting map','Developed centerlines from A to B. Numbers match the fitting schedule. Use the schedule for blank clocks and tip distances.','Schematic   /   '+(j/count+1)+' of '+Math.ceil(rows.length/count))
    const cards=rows.slice(j,j+count)
    for(const {id,line,part,n} of cards){
      const t=ctx.s.tubes[id],length=t?.length??0,[a,b]=ends(ctx,id)
      q.fill(m,y,w,7,C.dark)
      q.text(m+2,y+4.8,shopName(id)+(n===1?'':'  /  '+part+' of '+n),3.08,C.paper,'bold','start',w*.43)
      q.text(m+w-2,y+4.8,'A · '+a+'     /     B · '+b+'     /     '+(length?fmt(length,2)+' mm':'Check tube'),3,C.paper,'plain','end',w*.54)
      const run=(d:number)=>m+7+Math.max(0,Math.min(d,Math.max(1,length)))/Math.max(1,length)*(w-14)
      q.fill(m+7,y+12,w-14,3.6,C.soft)
      if(t&&length)for(const bend of t.bends){
         q.fill(run(bend.run),y+12,Math.max(0,run(bend.run+bend.arc)-run(bend.run)),3.6,'#d0af89')
      }
      q.text(m+3,y+15,'A',3.1,C.ink,'bold','middle')
      q.text(m+w-3,y+15,'B',3.1,C.ink,'bold','middle')
      line.forEach(({p,i},k)=>{
        const mark=p.mark,x=m+(k+.5)*w/line.length,hold=p.holds.length>0
        if(mark){
           q.line(run(mark.a),y+13.8,x,y+23,.22,C.muted)
           q.circle(run(mark.a),y+13.8,1.05,.22,C.ink,hold?C.red:C.dark)
        }
        badge(q,x,y+23,p,i)
        q.text(x,y+31,hold||!mark?'HOLD':fmt(mark.a,2)+' mm',3.1,hold?C.red:C.ink,'mono','middle',w/line.length-2)
        q.text(x,y+36.1,mark&&!hold?'A · '+clock(mark.clockA):'See schedule',2.94,C.muted,'bold','middle',w/line.length-2)
      })
      y+=42
    }
    const noLine=ctx.doc.design.g.drive!=='derailleur'||ctx.doc.design.g.shiftControl==='wireless'
    const conflict=noLine&&items.some(({p})=>p.spec.service==='shift')
    note(q,{x:m,y,w,h:24},'Numbers are fixed to the saved fitting list.',[
     'Hollow numbers identify non-drive stays. Shaded sections mark bends. The horizontal drawing is schematic.',
     'Measure from the joint datum at A along the centerline. Read each clock looking into A with its single stripe at the top.',
     conflict?'Shift locations are still enabled on a drive with no shift line. Check the saved route before marking.':'Check hardware and clearance on the actual tube. Boss spacing along a bend can differ from a rigid cage.'
    ],conflict)
    foot(q,ctx,'Fitting map   /   Installed stations in mm   /   Do not scale from this drawing.')
    pages.push(q)
 }
 return pages
}
export function fittingLayout(ctx:PrintCtx){
 const m=pageMargin(ctx)
 const pages:Sheet[]=fittingMap(ctx)
 const items=listed(ctx)
 const count=Math.min(9,Math.floor((sheetSize(ctx.print).h-2*m-73)/25))
 for(let j=0;j<items.length;j+=count){
    const q=newSheet(ctx,'Cable layout'),w=q.w-2*m
    const K=j/count+1
    let y=head(q,ctx,'Guides, ports & bosses','Offsets along the developed centerline from joint datums. A and B are the same ends as on the miter drawing.','Placement   /   mm   /   '+K+' of '+Math.ceil(items.length/count))
    const labels=['Fitting  /  tube','From A','From B','Face A','Face B','On blank · A','On blank · B']
    const cols=[0,.256,.372,.463,.574,.682,.841]
    q.fill(m,y,w,7.1,C.dark)
    labels.forEach((s,i)=>q.text(m+2+w*cols[i],y+4.65,s,2.9,C.paper,'bold','start',(cols[i+1]||1)*w-w*cols[i]-3))
    y+=7.1
    for(const {p,i} of items.slice(j,j+count)){
       const a=p.mark,f=p.spec
       const bad=!!p.holds.length,ink=bad?C.red:colorFor(f)
       const x=(n:number)=>m+2+w*cols[n]
       q.fill(m,y,w,24.7,bad?'#fff4e7':C.sheet)
       badge(q,x(0)+2.9,y+4.45,p,i)
       q.text(x(0)+7.55,y+5.4,shopName(f.tube),3.06,ink,'bold','start',w*.25-9)
       q.text(x(0),y+10.8,display(f),3.03,C.ink,'plain','start',w*.25-2)
       q.text(x(0),y+16.3,compact(f.length)+' × '+compact(f.width)+' mm',2.9,C.muted,'mono','start',w*.25-2)
       if(a){
         q.num(x(1),y+5.25,fmt(a.a,2),3.12,C.ink,'start',w*.1)
         q.num(x(2),y+5.25,fmt(a.b,2),3.12,C.ink,'start',w*.09)
         q.text(x(1),y+10.8,'Tip   '+(bad||a.tipA===null?'—':fmt(a.tipA,2))+'  /  '+(bad||a.tipB===null?'—':fmt(a.tipB,2)),2.85,C.muted,'plain','start',w*.193)
         q.text(x(1),y+16.3,'Wall   '+fmt(a.wall,2),2.85,C.muted,'plain','start',w*.193)
         for(const b of [false,true]){
           const center=x(b?4:3)+w*.041,blank=b?a.blankB:a.blankA
           const angle=b?a.clockB:a.clockA
           index(q,center,y+7.55,4.6,angle,b,ink)
           q.text(center,y+16.35,clock(angle),2.92,ink,'mono','middle')
           q.num(x(b?6:5),y+5.25,fmt(blank,2)+'°',3.19,ink,'start',w*.136)
           q.text(x(b?6:5),y+10.8,clock(blank),2.92,C.muted,'mono')
           q.text(x(b?6:5),y+16.3,'Local '+fmt(angle,2)+'°',2.77,C.muted,'plain','start',w*.139)
         }
       }
       const [aEnd,bEnd]=ends(ctx,f.tube)
       const base='A · '+aEnd+'     B · '+bEnd+'     /     '+(f.side?'Side':'Developed')+' '+compact(f.offset)+' from '+(f.fromB?'B':'A')
       const shift=f.service==='shift'&&(ctx.doc.design.g.drive!=='derailleur'||ctx.doc.design.g.shiftControl==='wireless')
       q.text(x(0),y+22,bad?'HOLD   /   '+p.holds.join('  /  '):base+'     /     '+(p.band?'1:1 band':'No flat band')+(shift?'   /   Check shift line.':''),
            2.86,bad||shift?C.red:C.navy,bad||shift?'bold':'plain','start',w-4)
       q.line(m,y+24.88,m+w,y+24.88,.15,C.soft);y+=25
    }
    note(q,{x:m,y:y+4,w,h:29},'Face the named end. The clock advances clockwise from its single stripe.',[
       'Installed section uses local top, rear on the seat tube. Double stripe is drive side. Tip distances start at each longest cut tip.',
       'On straight stock use the blank column for your feed end. The stripe follows the bends. Add any untrimmed lead separately.',
       'A band registers to the installed local stripes after bending. A held mark has no usable band. Check every flag in the layout.',
       'Dimensions show the fitting envelope. Confirm actual hardware, port reinforcement, wall thickness and internal clearance.'
    ],items.slice(j,j+count).some(({p})=>p.holds.length))
    foot(q,ctx,'Velodraft   /   Fitting schedule   /   Confirm every center on the frame. Envelope sizes are for layout only.')
    pages.push(q)
 }
 return pages
}
export function fittingBand(p:FittingPlan,i:number){
 if(!p.mark||!bandOK(p))throw Error('Resolve the layout hold or use the reference sheet.')
 const m=p.mark,circ=Math.PI*m.h,span=p.band,half=span*.5
 const w=Math.max(45,span+15),h=circ+37,x=w*.5,t=17,y=t+circ*.5,b=t+circ,left=x-half,right=x+half
 const q=new Sheet(w,h,'Fitting '+(i+1)),color=colorFor(p.spec)
 q.text(x,3.75,tag(p,i),3,color,'bold','middle',w-2)
 q.text(x,8,fmt(m.a,2)+' A   /   '+fmt(m.b,2)+' B',2.88,C.navy,'mono','middle',w-3)
 q.text(x,13.1,'A   ←    '+clock(m.clockA)+'    →   B',2.85,C.muted,'bold','middle',w-3)
 q.layer='FOLD'
 q.fill(left+.5,b,span-1,7,C.sheet)
 q.lines([pt(left+.5,b),pt(left+.5,b+7),pt(right-.5,b+7),pt(right-.5,b)],.18,C.black)
 q.text(x,b+2.85,'A  ←  #'+(i+1)+'  →  B',2.47,C.ink,'bold','middle',span-1.7)
 q.text(x,b+5.87,shortName(p.spec.tube)+'  A '+fmt(m.a,2),2.55,C.navy,'mono','middle',span-1.7)
 q.layer='REFERENCE'
 q.line(x,t,x,b,.16,C.muted,[1.8,1])
 q.line(left-2,y,right+2,y,.16,C.muted,[2,1.2])
 for(const r of registrations(p)){
    const yy=t+r.y,c=r.drive?C.orange:C.blue
    for(const d of r.drive?[-.46,.46]:[0])q.line(left-2.2,yy+d,right+2.2,yy+d,r.drive?.27:.4,c)
    q.text(right+3.5,yy+.94,r.drive?'II':'I',2.85,c,'bold','start',3.4)
 }
 q.layer='ENVELOPE'
 q.lines(footprint(p).map(a=>pt(x+a.x,y+a.y)),.23,color,[1,1],true)
 q.layer='CENTER'
 q.fill(x-2.45,y-2.45,4.9,4.9,C.paper)
 q.cross(x,y,2.22,C.black);q.circle(x,y,1.36,.21,C.black)
 q.layer='CUT'
 q.lines([pt(left+.5,b),pt(left,b),pt(left,t),pt(right,t),pt(right,b),pt(right-.5,b)],.23,C.black)
 q.line(left+.5,b,right-.5,b,.24,C.ink,[1,1])
 q.text(x,b+12,'Ø '+compact(m.h)+'   /   C '+fmt(circ,2),2.86,C.ink,'mono','middle',w-2)
 q.text(x,b+16.9,'I '+stripeWord(p.spec.tube)+'    II drive',2.83,C.navy,'bold','middle',w-2)
 return q
}
export function fittingBands(ctx:PrintCtx,select?:number){
 const pieces=listed(ctx).filter(({p,i})=>bandOK(p)&&(select===undefined||i===select)).map(({p,i})=>fittingBand(p,i))
 const pages:Sheet[]=[]
 const info='Align centers from the joint. Match both local stripes with print out. Dashed outlines show envelopes only.'
 while(pieces.length){
   const first=pieces.shift()!,set=[first]
   const box=plan(first,ctx,false).box
   let w=first.w,h=first.h
   while(pieces.length&&w+pieces[0].w<=box.w&&h<=box.h&&pieces[0].h<=box.h){
      const child=pieces.shift()!
      w+=child.w;h=Math.max(h,child.h);set.push(child)
   }
   const sheet=new Sheet(w,h,'Fitting bands')
   let x=0
   for(const piece of set){sheet.place(piece,x,0);x+=piece.w}
   pages.push(...tile(sheet,ctx,'Fitting bands',info))
 }
 return pages
}
