import {cheeks,elevation,rim,pairFor,openingPath} from '../linkage/shapes'
import {PrintCtx,C,Sheet,head,foot,pageMargin,newSheet,note,table,keyRow} from './draft'
import {Scene,V,activeIds,TubeModel,tubeLabel} from '../types'
import {fittedSide,sideOrder} from '../scene/side'
import {movingOutlines} from '../yoke/moving'
import {printedYoke} from './yoke'
import {fixture,jigNumber,withDir,Reading,fixtureOffsets} from '../jig'
import {pt,add,mid,mul,off,sub,unit,perp,dist,polar,len,angle,linePath,cos,sin,times,clamp,fmt,compact,signed} from '../math'

export function fixtureDrawing(scene:PrintCtx,labels=true){
 const {doc,s}=scene,g=doc.design.g,p=s.p,m=s.m
 const {zero,footrest,vertical,arm,axes,face,proj,head,axle,origin,upper,lower,jigWord,rows,read}=fixture(scene,scene.shop)
 const q=new Sheet(262,126,'Fixture layout')
 const side=scene.shop.jig.mirror?-1:1
 const hidden=side===1?['bb','csL','ssL']:['bb','cs','ss']
 const ids=activeIds(doc.design,s).filter(id=>!hidden.includes(id))
 const yokes=movingOutlines(scene,s.motion?.unloaded)
 const ext=[...yokes.flatMap(row=>row.points.map(proj)),...ids.flatMap(k=>s.tubes[k].outlines.map(proj)),axle,head,origin,upper,lower]
 const lx=Math.min(...ext.map(p=>p.x)),rx=Math.max(...ext.map(p=>p.x))
 const by=Math.min(...ext.map(p=>p.y)),ty=Math.max(...ext.map(p=>p.y))
 const k=Math.min((q.w-66)/(rx-lx),(q.h-37)/(ty-by))
 const X=(x:number)=>q.w/2+side*(x-(rx+lx)/2)*k
 const Y=(y:number)=>q.h/2-3-(y-(by+ty)/2)*k
 const map=(v:V)=>pt(X(v.x),Y(v.y)),P=(v:V)=>map(proj(v))
 const a=map(axle),b=map(origin),h=map(head),top=P(p.stTop),bot=map(lower),up=map(upper)
 const low=Math.max(Y(by)+12,b.y+9)
 const rail=(x:number,y:number,w:number,h:number)=>{
  q.box(x,y,w,h,.19,C.grid,C.sheet)
  q.line(x+w/2,y,x+w/2,y+h,.15,C.grid)
 }
 q.layer='JIG'
 q.fill(8,b.y-3.2,q.w-16,6.4,C.sheet)
 q.line(8,b.y-3.2,q.w-8,b.y-3.2,.25,C.grid)
 q.line(8,b.y+3.2,q.w-8,b.y+3.2,.25,C.grid)
 if(!arm)rail(a.x-3,Math.min(a.y,b.y)-10,6,Math.abs(a.y-b.y)+12)
 else q.lines([b,a],5,C.sheet)
 const headTop=vertical?Math.min(up.y,h.y,b.y):Math.min(h.y,b.y)
 rail(h.x-3,headTop-5,6,Math.max(h.y,b.y)-headTop+8)
 if(!vertical)q.lines([polar(bot,angle(sub(bot,up)),5),polar(up,angle(sub(up,bot)),5)],6,C.sheet)
 q.lines([off(a,0,-9),pt(a.x,b.y)],.2,C.line,[3,1,.5,1])
 q.lines([pt(h.x,headTop-6),pt(h.x,b.y)],.2,C.line,[3,1,.5,1])
 q.line(9,b.y,q.w-9,b.y,.19,C.line,[3,1.5,.5,1.5])
 q.layer='FRAME'
 if(!s.motion&&g.yoke&&(side===1||!g.yokeDs)){
   const v=P(s.tubes[side===1?'cs':'csL'].b)
   const arm=printedYoke(scene,side===-1)
   if(arm)q.lines(arm.profile.map(P),.28,C.dark,[],true,C.pale)
   else q.lines([v,b],1.75,C.line,[3,1.25])
   q.text(mid(v,b).x,mid(v,b).y-4,'YOKE',2.8,C.muted,'bold','middle')
 }
 const order=sideOrder(g,side,doc.design.extraTubes)
 for(const id of ids.sort((u,v)=>order.indexOf(u)-order.indexOf(v))){
  const t=s.tubes[id]
  q.lines(fittedSide(t,side).outline.map(P),.38,C.dark,[],true,id==='ht'?C.pale:'#E5ECF3')
  q.lines(t.stations.map(n=>P(n.p)),.17,C.muted,[3,1,.5,1])
 }
 const shell=Math.max(3.6,doc.design.tubes.bb.h*k/2)
 if(g.bbPresent){
   q.circle(b.x,b.y,shell,.52,C.dark,C.paper)
   q.circle(b.x,b.y,shell*.76,.16,C.line,C.paper)
 }else if(footrest){
   const half=g.footrestLength/2
   q.lines([pt(-half,0),pt(half,0),pt(half,-g.footrestDepth),pt(-half,-g.footrestDepth)].map(P),.24,C.navy,[],true,C.pale)
 }
 q.circle(a.x,a.y,3.1,.48,C.dark,C.paper)
 if(s.motion){
   const f=s.motion.unloaded
   for(const row of yokes)q.lines(row.points.map(P),.33,C.navy,row.left===(side<0)?[]:[1,.6],true)
   for(const arm of elevation({...f,bars:[...f.bars,...f.shock]},side)){
    q.lines(arm.chain.map(P),arm.class==='body'?1.55:.72,arm.class==='body'?C.navy:C.dark)
   }
   for(const plate of cheeks(f,doc.design.linkage!.hardware)){
     if(plate.side!==(side===1?'Drive':'Non-drive'))continue
     q.lines(rim(plate.centers,plate.radius).map(P),.34,C.navy,[],true,C.pale)
     const opening=openingPath(plate,pairFor(plate,s.motion.rockers))
     if(opening.length)q.lines(opening.map(P),.3,C.navy,[],true,C.paper)
   }
   for(const [id,[x,y]] of Object.entries(f.points)){
    if(id==='R')continue
    const v=P(pt(x,y));q.circle(v.x,v.y,1.22,.27,C.navy,C.paper)
   }
   q.text(10,7,'REAR AXLE AT FULL EXTENSION',2.7,C.orange,'bold','start',80)
 }else for(const id of side===1?['cs','ss']:['csL','ssL']){
  const d=P(s.tubes[id].a)
  q.lines([a,d],.58,C.dark)
 }
 for(const h0 of [up,bot]){
  const sign=h0===up?-1:1
  const d=unit(sub(bot,up)),n=perp(d)
  q.lines([[-2,0],[-4,3],[4,3],[2,0]].map(([x,y])=>add(h0,add(mul(n,x),mul(d,y*sign)))),.24,C.navy,[],true,C.pale)
 }
 if(dist(map(face),h)>.04)q.lines([map(face),h],.48,C.orange,[1,.6])
 for(const [n,r] of [[a,4.5],[h,6],[b,shell+1.6]] as const){
  q.cross(n.x,n.y,r,C.blue);q.circle(n.x,n.y,.73,0,'',C.blue)
 }
 const dx=(p:V,dx:number,dy:number,label:string)=>q.text(p.x+dx,p.y+dy,label,3.2,C.dark,'bold','middle')
 q.layer='REFERENCE'
 if(labels){
   const target=(key:Reading['key'])=>read(key).code+'  '+jigNumber(read(key).ref)
   if(arm){
     q.dim(a,b,(low-Math.max(a.y,b.y))*side,target('arm'),C.blue,3.35)
     const r=pt(a.x-19*side,Math.min(a.y,b.y)-5)
     q.lines([off(a,-4*side,0),off(r,0,1.6)],.2,C.blue)
     q.text(r.x,r.y,'R2 '+withDir(read('armAngle'),false),3.25,C.blue,'bold','middle')
   }else q.dim(pt(a.x,b.y),b,(low-b.y)*side,target('dax'),C.blue,3.35)
   q.dim(b,pt(h.x,b.y),(low-b.y)*side,target('htx'),C.blue,3.35)
   if(!arm){
     if(Math.abs(a.y-b.y)>26)q.dim(pt(a.x,b.y),a,-17*side*Math.sign(b.y-a.y||1),target('day'),C.blue,3.35)
     else{
       const pos=pt(a.x-17*side,b.y)
       q.line(pos.x,b.y,pos.x,a.y,.25,C.blue)
       q.line(pos.x-3,b.y,pos.x+3,b.y,.25,C.blue)
       q.line(pos.x-3,a.y,a.x-4*side,a.y,.19,C.blue,[1,.75])
       q.text(pos.x,Math.min(a.y,b.y)-5,target('day'),3.2,C.blue,'mono','middle')
     }
   }
   q.dim(pt(h.x,b.y),h,17*side*Math.sign(b.y-h.y||1),target('hty'),C.blue,3.35)
   q.text(a.x,Math.max(4,Math.min(a.y-11,b.y-6)),'REAR AXLE',2.96,C.muted,'bold','middle')
   q.text(h.x+10*side,Math.max(5,up.y-7),'HEAD',2.96,C.muted,'bold','middle')
   dx(b,0,shell+4,g.bbPresent?'BB':footrest?'FOOTREST':'DATUM')
   const base=P(p.seatOrigin),dir=unit(sub(top,base))
   const facing=m.staDiff>=0?-side:side
   const length=dist(base,top)
   const end=add(top,mul(dir,6))
   if(vertical){
   q.line(base.x,b.y,base.x,end.y,.22,C.orange,[2,1.2])
   q.lines([base,end],.28,C.orange)
   const radius=Math.max(9,length*.82)
   q.lines(times(33).map(i=>polar(base,-90+side*m.staDiff*i/32,radius)),.34,C.orange)
   const textX=clamp(mid(base,top).x+facing*27,28,q.w-28),textY=Math.max(7,Math.min(top.y-5,b.y-22))
   q.lines([polar(base,-90+side*m.staDiff*.5,radius),pt(textX,textY+3)],.21,C.orange)
   q.fill(textX-21,textY-4.3,42,7,C.paper)
   q.text(textX,textY,`S1  ${jigNumber(m.staDiff)}° ${m.staDiff<0?'rear':'to head'}`,3.35,C.orange,'bold','middle',40)
   }else{
     const corner=(start:V,degrees:number,id:string,radius:number)=>{
       const startAngle=side>0?-180:0
       q.lines([off(start,-side*(radius+6),0),start],.24,C.orange,[2,1])
       q.lines(times(39).map(i=>polar(start,startAngle+side*degrees*i/38,radius)),.33,C.orange)
       const center=polar(start,startAngle+side*degrees*.52,radius+13)
       q.fill(center.x-12,center.y-3,24,5,C.paper)
       q.text(center.x,center.y+1,id+'  '+jigNumber(degrees)+'°',3.18,C.orange,'bold','middle')
     }
     q.lines([base,end],.28,C.orange)
     corner(base,m.seatAngle,'S1',19)
     corner(bot,m.headAngle,'H3',14)
   }
   q.text(q.w/2,q.h-2,(side<0?'Drive side in':'Drive side out')+'    /    '+zero+'    /    '+axes+'    /    mm    /    '+jigWord,2.85,C.muted,'plain','middle')
 }
 return q
}
export function fixtureSheet(ctx:PrintCtx){
 const q=newSheet(ctx,'Fixture settings'),m=pageMargin(ctx),w=q.w-2*m
 const {zero,footrest,style,axes,arm,rows,read,jigWord,diagonal,opening,span,nds,ds,raw,shell,allowance,j,orientation,warnings}=fixture(ctx,ctx.shop)
 const g=ctx.doc.design.g
 const y0=head(q,ctx,'Fixture setup',style.name+'   /   '+orientation+'   /   '+zero+'   /   '+jigWord+(arm?'   /   Rear arm':'   /   Rear X back'),axes+'   /   mm')
 const art=fixtureDrawing(ctx),scale=Math.min(w/art.w,(q.h-2*m-161-8*(rows.length-6))/art.h)
 q.place(art,m+(w-art.w*scale)/2,y0,scale)
 let y=y0+art.h*scale+3
 q.text(m,y,'Scale settings',3.65,C.ink,'bold')
 q.text(m+w,y,'Design datum + correction = scale reading',3.04,C.muted,'plain','end')
 y=table(q,m,y+3.4,w,[['Ref',-12],['Datum',-37],['Frame',35],['Correction',22],['Set on fixture',40]],
  rows.map(t=>[t.code,t.title,withDir(t,false),signed(t.adjust,2)+(t.unit==='°'?'°':''),withDir(t,true)]),{h:7.65,accent:[4],size:3.25,warn:rows.flatMap((r,i)=>r.warning?[i]:[])})
 y+=7
 q.text(m,y,'Rear tooling',3.6,C.ink,'bold')
 q.text(m+w*.53,y,'Cross-checks',3.6,C.ink,'bold')
 const left:[string,string][]= [['Hub spacing',fmt(g.hubWidth,2)],['Tool reference',j.bare?'Bare faces':'Installed hub'],['Opening',fmt(opening,2)],['Inserts L / R',fmt(j.left,2)+' / '+fmt(j.right,2)],['Tool span',fmt(span,2)],['From CL · L / R',fmt(nds,2)+' / '+fmt(ds,2)]]
 const right:[string,string][]=g.bbPresent?[['Rear to head datum',fmt(diagonal,2)],['BB to rear axle',fmt(ctx.s.m.chainstay,2)],['Head length',fmt(ctx.s.m.headLength,2)],['BB blank width',fmt(shell,2)],['BB finished width',fmt(g.bbWidth,2)],['Per face to remove',fmt(allowance,2)]]:[
   ['Rear to head datum',fmt(diagonal,2)],['Datum to rear axle',fmt(ctx.s.m.chainstay,2)],['Head length',fmt(ctx.s.m.headLength,2)],
   ['Datum height',fmt(ctx.s.m.bbHeight,2)],['Footrest width',footrest?fmt(g.footrestWidth,2):'—'],['Depth below datum',footrest?fmt(g.footrestDepth,2):'—']]
 for(let i=0;i<6;i++){
  keyRow(q,m,y+6+i*5.8,w*.47,...left[i])
  keyRow(q,m+w*.53,y+6+i*5.8,w*.47,...right[i])
 }
 y+=40
 const mark=warnings.length?warnings.join(' · '):raw?`Bare opening reference ${compact(ctx.s.m.bareFrameMin)} to ${compact(ctx.s.m.bareFrameMax)} mm. Confirm the actual dropout and tool stack.`:'Check the actual dropout and tool stack. Verify center plane and axle alignment before tacking.'
 note(q,{x:m,y,w,h:17},fixtureOffsets(ctx,ctx.shop)?'Custom corrections are included in the right column.':'No fixture corrections applied.',[mark,(j.name?j.name+'    /    ':'')+(j.extension||j.normal?'Tool offset in mm   /   toward fork '+signed(j.extension||0,2)+'   /   across '+signed(j.normal||0,2):'Measure the diagonal independently. Dimensions are centerline references.')],!!warnings.length)
 foot(q,ctx,'Velodraft    /    Fixture setup    /    Verify the fixture calibration')
 return q
}

