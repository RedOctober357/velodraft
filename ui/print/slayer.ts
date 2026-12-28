import {slayerName,slayerReadout,size,sense,rear,frameRise,SlayerPlan,SlayerSide,fixtureSettings,xword} from '../slayer'
import {PrintCtx,Sheet,C,head,foot,keyRow,newSheet,note,table,pageMargin} from './draft'
import {summary} from './stays'
import {pt,cos,sin,fmt,fmtU,compact,clamp,add,sub,dot,mul,perp} from '../math'
import {projectedProfile} from '../rear'
import {cross} from '../scene/model'
import {V,Unit} from '../types'

// Orient the actual stay in the fixture using the same leveled frame
// as the solver. X goes right on the sheet and Y goes down. The origin
// is the B receiver axis, including its setback from the tube datum.
export function fixtureProfile(ctx:PrintCtx,r:SlayerSide,tilted:boolean){
 const m=ctx.s.tubes[r.id],o=fixtureSettings(ctx.shop)
 if(!m?.form_ok||m.stations.length<2||r.aToJoint<=0)return
 const e=r.direction,n=mul(perp(e),o.flip?1:-1),dir=o.left?-1:1
 const u=mul(tilted?add(mul(e,cos(r.raise)),mul(n,sin(r.raise))):e,dir)
 const v=tilted?sub(mul(e,sin(r.raise)),mul(n,cos(r.raise))):pt(0,0,o.driveDown?1:-1)
 const project=(p:V)=>pt(dot(p,u),dot(p,v))
 const datum=project(r.joint),local=(p:V)=>sub(p,datum)
 const shape=projectedProfile(m,project,mul(cross(u,v),-1),m.rimA,m.rimB)
 return {outline:shape.outline.map(local),cutA:shape.cut?.map(local),cutB:shape.cutB?.map(local)}
}

// The dashed lines bound the travel of the two saw edges through the
// pair. Both use the actual cutter radius at the drawing scale.
function spindle(q:Sheet,x:number,r:number){
 if(!(r>0))return
 q.fill(x-r,9,2*r,46,C.soft)
 q.line(x,7,x,55,.23,C.line,[2,1,.4,1])
 for(const edge of [x-r,x+r])q.line(edge,10,edge,55,.26,C.muted,[1.8,1.2])
 q.fill(x-1.4,5.3,2.8,2.2,C.muted)
 q.box(x-r,7.5,2*r,3.6,.25,C.dark,C.paper)
 for(let i=0;i<3;i++)q.line(x-r+i*2*r/3,10.9,x-r+(i+1)*2*r/3,7.7,.3,C.muted)
}
export function slayerDrawing(ctx:PrintCtx,p:SlayerPlan,tips=false){
 const {a,tilted,align,o,held,drive,fromZero,table:travel,offset}=slayerReadout(ctx.shop,p,tips)
 const q=new Sheet(190,64,'Stay Slayer · '+slayerName(p)+' · Operator view')
 if(!a){q.text(95,33,'Review both stays',4,C.red,'bold','middle');return q}
 const right=!o.left,dir=right?1:-1
 const cut=tilted?a.raise:0
 const back=tips
 const sx=(x:number)=>right?x:126-x
 const section=(x:number,y:number,title:string)=>q.text(x,y,title,2.55,C.muted,'bold')
 section(3,4.2,held?'REVIEW ONLY   /   PAIR ON HOLD':'OPERATOR VIEW    /    SHADED SAW TRAVEL')
 q.text(123,4.2,drive,2.85,C.blue,'bold','end')
 q.line(126,3,126,61,.21,C.soft)
 const B=sx(106)
 const axis=tilted?30.5+sin(cut)*Math.min(87,28/Math.max(.001,Math.abs(sin(cut))))/2:33
 if(tilted){
   const length=Math.min(87,28/Math.max(.001,Math.abs(sin(cut))))
   const coord=(run:number,lift:number)=>pt(B+dir*(run*cos(cut)+lift*sin(cut)),axis+run*sin(cut)-lift*cos(cut))
   const edge=(from:number,to:number,h:number,w:number,tone:string)=>q.lines([coord(from,h),coord(to,h)],w,tone)
   const front=p.sides.find(side=>side.id.endsWith('L')===(o.flip===o.left))??a
   const skin=fixtureProfile(ctx,front,true)
   const scale=length/Math.max(1,front.aToJoint)
   if(!held&&a.saw&&skin?.cutB)spindle(q,B,a.saw*scale/2)
   edge(-length-2,0,-9,3.6,C.dark)
   for(const k of [-.76,-.32]){
     edge(k*length,k*length,-4,6.2,C.line)
     q.lines([coord(k*length,-8),coord(k*length,2.9)],1.5,C.muted)
   }
   if(skin)q.lines(skin.outline.map(v=>pt(B+scale*v.x,axis+scale*v.y)),.37,C.navy,[],true,C.pale)
   q.lines([coord(-length,0),coord(5,0)],.23,C.blue,[2,1])
   const base=coord(-length-5,0)
   q.tag(base.x,base.y,'A',3,C.dark)
   q.line(B,axis,B-dir*44,axis,.2,C.line,[1,1])
   q.tag(B+dir*9,axis,'B',3.2,C.blue)
   q.text(3,60,align+'  ·  '+fmt(Math.abs(a.raise),2)+'° from level',3.15,C.navy,'bold')
   q.text(123,60,'Plate below stays',2.8,C.muted,'plain','end')
   if(p.pivot){
    const pin=p.pivot
    section(130,4.2,'PIN TO POINTER    /    X')
    const local=[[0,0],[o.forward,pin.levelHeight],[o.forward+pin.towardB,pin.tiltedHeight]]
    const xs=local.map(([x])=>dir*x),ys=local.map(([,y])=>y)
    const k=Math.min(44/(Math.max(...xs)-Math.min(...xs)||1),29/(Math.max(...ys)-Math.min(...ys)||1))
    const ox=157-k*(Math.max(...xs)+Math.min(...xs))/2,oy=28+k*(Math.max(...ys)+Math.min(...ys))/2
    const [v,h,u]=xs.map((x,i)=>pt(ox+k*x,oy-k*ys[i]))
    q.lines([v,h],.35,C.line,[1,1]);q.lines([v,u],.68,C.blue)
    q.line(h.x,9,h.x,h.y,.24,C.line,[1,1]);q.line(u.x,9,u.x,u.y,.25,C.blue,[1,1])
    if(Math.abs(h.x-u.x)>1)q.arrow(pt(h.x,9),pt(u.x,9),C.orange,.36,1.9)
    q.circle(h.x,h.y,1.5,.27,C.muted,C.paper)
    q.circle(u.x,u.y,1.5,.32,C.blue,C.pale)
    q.circle(v.x,v.y,1.75,.35,C.dark,C.paper);q.cross(v.x,v.y,1.2,C.muted)
    q.text(v.x,v.y+5.8,'Pin',2.55,C.ink,'bold','middle')
    q.text(130,54,'Spindle  '+fromZero,3.2,C.blue,'bold','start',56)
    q.text(130,60,'Table  '+travel,2.9,C.ink,'plain','start',56)
   }else{
    section(130,4.2,'POINTER ZERO')
    q.text(130,27,held?'Hold setup':'Unpinned vise',3.8,C.ink,'bold')
    q.text(130,34,held?'Review joint first.':'Locate after tilting.',3,C.muted)
   }
 }else{
   const profiles=p.sides.map(r=>fixtureProfile(ctx,r,false))
   const maxz=Math.max(82,...profiles.flatMap(s=>s?.outline.map(v=>Math.abs(v.y))??[]))
   const run=Math.max(1,a.scale,...p.sides.map(t=>t.aToJoint),...profiles.flatMap(s=>s?.outline.map(v=>Math.abs(v.x))??[]))
   const k=Math.min(19/maxz,88/run)
   const x=(distance:number)=>B-dir*k*distance
   const y=(z:number)=>33+(o.driveDown?1:-1)*z*k
   q.line(sx(6),33,sx(119),33,.22,C.line,[2,1,.5,1])
   q.line(x(a.scale),11,x(a.scale),54,.8,C.muted)
   if(!held&&back&&a.tip&&profiles.every(s=>s?.cutA))spindle(q,x(a.tip.fromB),a.tip.od*k/2)
   if(!held&&!back&&a.saw&&profiles.every(s=>s?.cutB))spindle(q,B,a.saw*k/2)
   for(const [i,skin] of profiles.entries()){
     if(skin)q.lines(skin.outline.map(v=>pt(B+v.x*k,axis+v.y*k)),.34,i?C.orange:C.blue,[],true,i?'#FDF1E7':C.pale)
     q.text(sx(12),y((i?-1:1)*maxz)+1,i?'NDS':'DS',2.9,i?C.orange:C.navy,'bold','middle')
   }
   if(!back&&p.spacer&&o.station<run){
     const px=x(o.station)
     q.line(px,12,px,52,.2,C.muted,[1,.8])
     q.arrow(pt(px,y(p.spacer.drive)),pt(px,y(-p.spacer.other)),C.green,.5,1.9,true)
     q.text(px,10,compact(o.station)+' mm',2.8,C.green,'bold','middle')
   }
   q.tag(sx(7),axis,'A',3.25,C.dark);q.tag(sx(117),axis,'B',3.25,C.blue)
   q.text(3,60,'Plate on edge   /   Spindle parallel to axle',3.15,C.navy,'bold')
   q.text(122,60,right?'B right':'B left',2.8,C.muted,'plain','end')
   if(!back&&p.spacer){
    const g=p.spacer
    section(130,4.2,'INNER FACES   /   '+compact(o.station)+' mm BACK')
    q.text(130,16,size(g.gap),5,C.ink,'bold')
    q.text(130,22,'Total inside gap',2.95,C.muted)
    keyRow(q,130,32,56,'Drive',size(g.drive),C.blue)
    keyRow(q,130,39,56,'Non-drive',size(g.other),C.orange)
    keyRow(q,130,48,56,'Spacer',g.stock?size(g.stock):'Custom')
    q.text(130,59,sense(g.shift,'toward DS','toward NDS','Gap centered'),2.96,C.muted,'plain','start',56)
   }else{
    section(130,4.2,back?'A    /    FLANGE AXIS':'B    /    SHELL')
    q.text(130,25,held?'Review only':fromZero,4,C.ink,'bold','start',56)
    q.text(130,32,'From pointer center',3,C.muted)
    q.text(130,44,held?'Hold':offset,3.4,C.blue,'bold','start',56)
    q.text(130,51,'From stay plane',3,C.muted)
   }
 }
 return q
}

export function slayerLines(ctx:PrintCtx,p:SlayerPlan,tips=false,u:Unit='mm',digits?:number){
 const {a,o,held,ss,tilted,drive,fromZero,offset,table:move}=slayerReadout(ctx.shop,p,tips,u,digits)
 const hardware=ctx.s.m,length=(n:number|null|undefined)=>size(n,u,digits)
 const lines:string[]=[
    o.rod?'Place the rod edge facing B on the A mark. The scale already includes half the rod diameter ('+length(o.rodOd/2)+').':
    'Actual dropouts on the dummy axle. Hub OLD '+length(hardware.hubOLD)+'. '+(hardware.bareFrameMin!==hardware.hubOLD?'Check bare faces '+fmtU(hardware.bareFrameMin,u,digits??1)+'–'+fmtU(hardware.bareFrameMax,u,digits??1)+' '+u+' and the installed adapter stack.':'Verify the end caps and faces.'),
    'Zero at pointer center, '+length(o.inset)+' inside the B edge. Plate to stay plane '+length(o.post)+'. B faces '+(o.left?'left.':'right.')
 ]
 if(held)return lines
 if(tilted){
    if(o.pinned)lines.push(
        'Level before zeroing. Pin to pointer '+length(o.forward)+' toward B, '+length(o.plate+o.post)+' above pin. '+drive+'.',
        'After tilt the spindle axis is '+fromZero+' of level zero. Equivalent table travel is '+move+'. Check your DRO direction.')
    else lines.push('Unpinned setup. Re-establish the spindle center after tilting the plate. No stored pin correction applies.')
 }else{
    lines.push('Plate on edge. '+drive+'. From the pointer, spindle X is '+fromZero+'. Offset from the stay plane · '+offset+'.')
    if(!tips&&p.spacer){
     const r=p.spacer
     lines.push(r.stock?'At '+length(o.station)+' back, compare the '+length(r.stock)+' centered spacer. Remaining gaps · drive '+length(r.extraDrive)+', non-drive '+length(r.extraOther)+'.':'No centered stock size fits. Check the actual spacing from both inner faces.')
    }
 }
 return lines
}
export function slayerSheet(ctx:PrintCtx,p:SlayerPlan,tips=false){
 const x=slayerReadout(ctx.shop,p,tips),{o,a,held,holds,tilted,ref,scale,saw,angle,align,status}=x
 const q=newSheet(ctx,'Stay Slayer · '+slayerName(p)+(tips?' · A':' · B')),m=pageMargin(ctx),w=q.w-m*2
 const y=head(q,ctx,'Stay Slayer   /   '+slayerName(p),x.first+'    /    '+(tilted?o.pinned?'Pinned round grabber':'Free mounting':'On edge')+'    /    '+(o.rod?'Tip rod':'Actual dropouts')+'    /    mm',status)
 summary(q,m,y,w,[[ref,scale],['Hole saw',saw],['Plate setup',angle],['Operator view',held?'HOLD':align]],15)
 const area=q.h-2*m-26
 const art=slayerDrawing(ctx,p,tips)
 const k=Math.min(w/art.w,(area-130)/art.h,1.33)
 q.place(art,m+(w-k*art.w)/2,y+18,k)
 let top=y+20+k*art.h
 const rows=p.sides.map((v,i)=>[
   i?'Non-drive':'Drive',fmt(v.axle,2),fmt(v.aToJoint,2),frameRise(v.axleRise),
   fmt(v.axleHeight,2),tips?(v.tip?fmt(v.tip.fromB,2):'—'):tilted?fmt(Math.abs(v.raise),2)+'° '+rear(v.raise):frameRise(v.cutterRise)
 ])
 q.text(m,top+3,held?'Design references only   /   Hold paired setup':'Both sides   /   Leveled projection in mm',3.15,held?C.red:C.navy,'bold')
 top=table(q,m,top+6,w,[['Side',-24],['Axle to B',24],['A to B axis',25],['Axle vs stays',40],['From plate',27],[tips?'Flange to B':tilted?'Off square':'BB vs stays',38]],rows,{h:7.5,size:3.02})
 const lines=slayerLines(ctx,p,tips)
 top+=3
 note(q,{x:m,y:top,w,h:13+5*lines.length},'Setup   /   A at dropout, B at receiver axis',lines)
 top+=16+5*lines.length
 const cautions=[...holds,...p.notes]
 if(p.preview)cautions.push('Preview only. Confirm plate, post, pointer, pivot and actual hardware on your fixture before using these readings.')
 if(!cautions.length)cautions.push('Check both stays, axle stack and actual joint on scrap. The drawing is schematic.')
 const room=Math.max(1,Math.floor((q.h-m-16-top-9)/5))
 const show=cautions.slice(0,room)
 if(show.length<cautions.length)show[show.length-1]='Additional checks remain. Open Stay Slayer in Velodraft before cutting.'
 note(q,{x:m,y:top,w,h:9+show.length*5},held?'HOLD   /   Resolve before setting the mill':p.preview?'Preview   /   Verify the fixture':'Checks',show,held||p.preview||p.notes.length>0)
 foot(q,ctx,'Paired fixture    /    Measure along the level plate. Use the pointer center as zero. Verify actual hardware.')
 return q
}
