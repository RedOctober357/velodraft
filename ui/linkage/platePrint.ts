import type {V} from '../types'
import {pt,off,compact,fmt} from '../math'
import {C,Sheet,PrintCtx,head,foot,newSheet,table,pageMargin,Box} from '../print/draft'
import {Report as Book} from '../print/report'
import {tile} from '../print/tile'
import {Report,Pair,val} from './model'
import {Plate,Hole,Side,View,outerRim,windowRim,oriented,profileBounds,plateWidth,plateHeight,plateIssues,plateStock,partName,tagFor,
  sides,sideName,faceLabel,rightFace,usedFaces,stackColors,stackParts,bearingGroups,envelope,projectionLabel,reachLabel} from './plates'
import {axlePage} from './axlePrint'
import {fixtureHint,requirePlates,plateChecks} from './plateExchange'

const dim=(d:number)=>compact(Math.abs(d)<.0000001?0:d,3)
const mm=(n:number)=>dim(n)+' mm'
const diameter=(d:number)=>d<=0?'HOLD':'Ø'+dim(d)
const direction=(n:number,axis:'x'|'y')=>Math.abs(n)<.0000001?'0':dim(Math.abs(n))+' '+(axis==='x'?n<0?'left':'right':n<0?'down':'up')
import {arc,tau} from '../print/circleArc'
const ring=(c:V,r:number)=>arc(c,r,0,tau)+' Z'
export function faceArt(q:Sheet,p:Plate,side:Side,v:View,box:Box,full=false){
 const bounds=profileBounds(p,side,v)
 const k=full?1:Math.min(box.w/plateWidth(p),box.h/plateHeight(p))
 const originX=box.x+box.w/2-k*(bounds.left+bounds.right)/2
 const originY=box.y+box.h/2+k*(bounds.top+bounds.bottom)/2
 const project=([x,y]:Pair)=>pt(originX+k*x,originY-k*y)
 const points=p.holes.map(h=>project(oriented(h.local,side,v)))
 const before=q.layer
 q.layer='PROFILE'
 q.path(outerRim(p,side,v).map((c,i)=>arc(project(c.center),c.r*k,c.start,c.sweep,i===0)).join('')+' Z',
   full?0.23:.38,C.ink,full?'':'#E7EFF6')
 if(p.window){
   q.layer='WINDOW_THROUGH'
   q.path(windowRim(p,side,v).map((c,i)=>arc(project(c.center),c.r*k,c.start,c.sweep,i===0)).join('')+' Z',full?.23:.34,C.ink,full?'':C.paper)
 }
 q.layer='DATUM'
 q.lines([...points,points[0]],.16,C.muted,[3,1,.6,1])
 q.line(points[0].x,points[0].y,points[1].x,points[1].y,.22,C.blue,[6,1,.6,1])
 for(const [i,h] of p.holes.entries()){
   const c=points[i],r=h.diameter*k/2,through=h.through*k/2
   const pocket=h.face!=='through',near=h.face===v
   if(pocket){
     q.layer=near?'POCKET':'REVERSE'
     q.path(ring(c,r),full?0.25:.32,near?C.blue:C.orange,full?'':near?'#C4D7ED':'',near?[]:[1.6,.85])
   }
   q.layer='THROUGH'
   if(through>0&&through<=r+.001)q.path(ring(c,through),full?0.21:.26,C.black,C.paper)
   q.layer='CENTERS'
   q.cross(c.x,c.y,Math.min(r+.9,full?4:2.1),C.muted)
   if(full)q.circle(c.x,c.y,.43,.14,C.ink)
   // Leader points outside the common tangent. Keep all marks away from
   // the cut lines, even when one hole is a small shock eye bolt.
   const angle=(a:V)=>Math.atan2(c.y-a.y,c.x-a.x)
   const a=angle(points[(i+1)%3]),b=angle(points[(i+2)%3])
   const t=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))/2
   const key=p.radius*k+(full?4.35:3.65)
   const along=(d:number)=>off(c,d*Math.cos(t),d*Math.sin(t))
   const at=along(key)
   q.lines([along(p.radius*k),at],.2,C.navy)
   q.tag(at.x,at.y,h.id,full?2.9:2.6,i===0?C.blue:C.navy)
 }
 q.layer=before
}

function fullFace(ctx:PrintCtx,p:Plate,side:Side,view:View,review:boolean){
 const w=plateWidth(p),h=plateHeight(p)
 const art=new Sheet(w+28,Math.max(h+16,66),p.key+' template')
 const mid=art.h/2
 faceArt(art,p,side,view,{x:20,y:mid-h/2,w,h},true)
 // Independent horizontal (page footer) and vertical (drawing) scale
 // checks catch non-uniform scaling by the printer driver.
 art.layer='CHECK'
 art.line(5,mid-25,5,mid+25,.22,C.ink)
 for(let j=-5;j<=5;j++){
   const r=Math.abs(j)===5?2.2:j%2===0?0.9:1.4
   art.line(5-r,mid+j*5,5+r,mid+j*5,.21,C.ink)
 }
 art.text(10,mid,'50 mm   /   Y check',2.7,C.muted,'bold','middle',48,-90)
 const title=p.key+'  /  '+sideName(side)+'  /  '+view+' face up'
 const cuts=p.holes.filter(h=>h.face===view).map(h=>h.id+' '+diameter(h.diameter)+' × '+dim(h.depth)).join('   ')
 const desc=[fixtureHint(p,side,view),cuts?'Pockets   '+cuts:'Through holes only',...p.window?['Through opening R'+dim(p.window.radius)]:[],review?'Review gaps':'Mock-up only'].join('    /    ')
 return tile(art,ctx,title,desc)
}

export function rockerFull(ctx:PrintCtx,r:Report){
 const review=plateChecks(r).length>0
 return requirePlates(r).flatMap(p=>plateIssues(p).length?[]:
   sides.flatMap(side=>usedFaces(p).flatMap(view=>fullFace(ctx,p,side,view,review))))
}

const line=(q:Sheet,x:number,y:number,w:number,caption:string,body:string,ink=C.ink)=>{
 q.text(x,y,caption,2.87,C.muted,'plain','start',w*.41)
 q.text(x+w,y,body,3.03,ink,'bold','end',w*.57)
}
const status=(p:Plate)=>plateIssues(p).length?'HOLD   /   mm':'Mock-up   /   mm'
function dimensionPage(ctx:PrintCtx,p:Plate){
 const q=newSheet(ctx,'Rocker '+p.key+' · dimensions'),m=pageMargin(ctx),w=q.w-2*m
 const v=rightFace(p),held=plateIssues(p).length>0
 const y=head(q,ctx,'Rocker '+p.key+'  /  Plate pair',
   'Two matching plates. '+p.key[0]+' is zero. Set '+p.key[1]+' to the right on +X. A flip around that line reverses Y, with +Y up.',status(p))
 const remain=q.h-m-10-y
 const cards=[['Envelope per plate',plateStock(p)+' mm'],['Between plates',mm(p.gap)],['Overall span',mm(p.outer)],['Pair mass',p.mass==null?'HOLD':fmt(p.mass,0)+' g']]
 let t=m
 for(const [i,[label,x]] of cards.entries()){
   const width=w*[.345,.225,.225,.205][i]
   q.fill(t,y,width-1,15.1,C.sheet)
   q.text(t+2.3,y+5.05,label,2.82,C.muted,'plain','start',width-5)
   q.text(t+2.3,y+11.76,x,3.95,C.navy,'bold','start',width-5)
   t+=width
 }
 const h=Math.min(104,remain-131)
 const start=y+18
 for(const [i,side] of sides.entries()){
   const w0=(w-3)/2,x=m+i*(w0+3)
   q.box(x,start,w0,h,.19,C.soft)
   q.text(x+3,start+5.3,faceLabel(side,v)+' up',3.37,C.navy,'bold','start',w0-6)
   faceArt(q,p,side,v,{x:x+8,y:start+13,w:w0-16,h:h-26})
   q.text(x+w0/2,start+h-3.1,fixtureHint(p,side,v),2.83,C.muted,'bold','middle',w0-5)
 }
 let b=start+h
 q.text(m,b+6.4,'Hole positions   /   '+v+' face up',3.48,C.ink,'bold')
 q.text(m+w,b+6.4,'Solid pocket on this face    /    dashed on reverse',2.83,C.muted,'plain','end',w*.53)
 b=table(q,m,b+9.3,w,[['Hole',-11],['X both',24],['Drive Y',24],['Non-drive Y',26],['Through',19],['Pocket',18],['Depth',16],['Opens on',-19]],
   p.holes.map(h=>[h.id,direction(h.local[0],'x'),...sides.map(s=>direction(oriented(h.local,s,v)[1],'y')),
    diameter(h.through),h.depth?diameter(h.diameter):'—',h.depth?dim(h.depth):'—',h.depth?h.face:'Through']),{h:6.8,size:2.96,accent:[0]})
 q.text(m,b+6.7,'Seats and frame coordinates',3.48,C.ink,'bold')
 q.text(m+w,b+6.7,'Bike X forward   /   Y up   /   BB zero at extension',2.87,C.muted,'plain','end',w*.52)
 b=table(q,m,b+9.7,w,[['Hole',-12],['Part',-21],['Bike X',20],['Bike Y',20],['Land',17],['Recess',19],['Floor',17],['Edge',17]],
   p.holes.map(h=>[h.id,tagFor(h),...h.world.map(dim),...h.depth?[dim(h.land),dim(h.recess),h.floor>0?dim(h.floor):'HOLD']:['—','—','—'],dim(h.edge)]),{h:6.6,size:3})
 b+=3.7
 for(const [i,v] of p.ties.entries()){
   const x=m+i*w/3,width=w/3-1
   q.fill(x,b,width,15.4,C.sheet)
   q.text(x+2.2,b+5.65,v.ends+'   /   '+mm(v.length),3.24,C.navy,'bold','start',width-4)
   q.text(x+2.2,b+11.6,'Material between   '+mm(v.web),2.88,v.web<=0?C.red:C.muted,'plain','start',width-4)
 }
 b+=21.6
 q.text(m,b,'Outer corners R'+dim(p.radius)+'   /   tangent between arcs   /   '+p.key[0]+' angle '+dim(p.included)+'°   /   perimeter '+mm(p.perimeter),3.1,C.ink,'bold','start',w)
 q.text(m,b+6.1,'Land is radial. Depth includes face recess. Floor is stock remaining under the pocket. Edge is the minimum radial margin.',2.85,C.muted,'plain','start',w)
 const note=held?'HOLD   /   '+plateIssues(p)[0]:usedFaces(p).length>1?'Both faces have pockets. Use the second face sheet for the reverse cut. Recheck the third center after every flip.':'Confirm fits, retention and strength separately. Nominal bore dimensions exclude machining tolerances.'
 q.text(m,b+12.1,note,2.99,held?C.red:C.orange,'bold','start',w)
 foot(q,ctx,held?'Review only   /   No full-size templates for this pair':'Reference views   /   use labeled 1:1 sheets for the paper mock-up')
 return q
}

// The detail enlarges only the opening. Leaders continue along an arc
// normal, keeping the label off the tangent. W numbers stay on the same
// physical corners on both hands and when turning a plate over.
function openingDetail(q:Sheet,p:Plate,side:Side,v:View,box:Box){
 const {x,y,w,h}=box
 const arcs=windowRim(p,side,v)
 const xs=arcs.map(c=>c.center[0]),ys=arcs.map(c=>c.center[1])
 const r=p.window!.radius,left=Math.min(...xs)-r,right=Math.max(...xs)+r,top=Math.max(...ys)+r,bottom=Math.min(...ys)-r
 const k=Math.min((w-31)/(right-left),(h-26)/(top-bottom))
 const project=([u,a]:Pair)=>pt(x+w/2+k*(u-(left+right)/2),y+h/2-k*(a-(top+bottom)/2))
 q.path(arcs.map((c,i)=>arc(project(c.center),r*k,c.start,c.sweep,i===0)).join('')+' Z',.34,C.navy,C.sheet)
 const tags:V[]=[]
 for(const c of arcs){
    const t=c.start+c.sweep/2
    const o=project(c.center),away=(d:number)=>off(o,Math.cos(t)*(r*k+d),-Math.sin(t)*(r*k+d))
    const label=[7,10.5,4,13].map(away).find(a=>a.x>x+4.5&&a.x<x+w-4.5&&a.y>y+3&&a.y<y+h-3&&tags.every(b=>Math.abs(a.x-b.x)>9||Math.abs(a.y-b.y)>6))??away(7)
    tags.push(label)
    q.path(arc(o,r*k,c.start,c.sweep),.59,C.blue)
    q.lines([o,away(0),label],.19,C.muted)
    q.cross(o.x,o.y,1.25,C.blue)
    q.box(label.x-4.1,label.y-2.65,8.2,5.3,0,'',C.navy)
    q.text(label.x,label.y+1,c.id,2.95,C.paper,'bold','middle',7.6)
 }
}
function openingPage(ctx:PrintCtx,p:Plate){
 const w=p.window!,q=newSheet(ctx,'Rocker '+p.key+' · through opening'),m=pageMargin(ctx),width=q.w-2*m
 const v=rightFace(p),issues=plateIssues(p),drive=windowRim(p,'drive',v)
 const y=head(q,ctx,'Rocker '+p.key+'  /  Through opening',
    'Center on '+p.key[0]+' with '+p.key[1]+' to the right. Both plates use the same opening. Turn over the plate to reverse Y.',status(p))
 const summary=[
   ['Inside radius','R'+mm(w.radius)],
   ['Smallest rim',mm(w.edge)],
   ['Solid pair',p.mass==null?'HOLD':fmt(p.mass+w.saved,1)+' g'],
   ['With openings',p.mass==null?'HOLD':fmt(p.mass,1)+' g'],
   ['Pair savings',p.mass==null?'HOLD':fmt(w.saved,1)+' g']
 ]
 for(const [i,[label,value]] of summary.entries()){
   const l=width/summary.length,x=m+l*i
   q.fill(x,y,l-1,15.4,C.sheet)
   q.text(x+2,y+5.4,label,2.9,C.muted,'plain','start',l-5)
   q.text(x+2,y+11.8,value,3.95,i===4?C.blue:C.ink,'bold','start',l-5)
 }
 const h=Math.min(119,q.h-m-y-148)
 for(const [i,side] of sides.entries()){
   const w0=(width-3)/2,x=m+i*(w0+3)
   q.box(x,y+19,w0,h,.19,C.soft)
   q.text(x+3,y+25,faceLabel(side,v)+' up',3.28,C.navy,'bold','start',w0-6)
   openingDetail(q,p,side,v,{x,y:y+26,w:w0,h:h-8})
 }
 let t=y+19+h
 q.text(m,t+6.3,'Arc centers and tangents   /   '+v+' face up',3.5,C.ink,'bold','start',width*.60)
 q.text(m+width,t+6.3,'+X right   /   +Y up   /   mm',3,C.muted,'bold','end',width*.37)
 const line=([x,y]:Pair)=>dim(x)+' / '+dim(y)
 t=table(q,m,t+9.1,width,[['ID',-11],['X both',19],['Drive Y',20],['Non-drive Y',24],['Drive start X / Y',42],['Drive end X / Y',42],['Arc',16]],
   drive.map(c=>[c.id,dim(c.center[0]),dim(c.center[1]),dim(-c.center[1]),line(c.a),line(c.b),fmt(c.sweep*180/Math.PI,2)+'°']),{h:7.1,size:3,accent:[0]})
 q.text(m,t+5.7,'Drive side follows the rows counterclockwise. Join each end to the next start and close back to the first row.',3,C.navy,'plain','start',width)
 q.text(m,t+11.7,'For non-drive, reverse the Y values and follow the same rows clockwise. W labels identify centers, not drill points.',3,C.navy,'plain','start',width)
 t+=15.9
 for(const [i,hole] of p.holes.entries()){
    const span=width/3,x=m+i*span
    q.fill(x,t,span-1,14,C.sheet)
    q.text(x+2,t+5.25,hole.id+'   /   web to opening',2.93,C.muted,'plain','start',span-5)
    q.text(x+2,t+11,mm(w.webs[i]),3.57,C.navy,'bold','start',span-5)
 }
 q.text(m,t+21,'Per plate   /   area removed '+dim(w.area)+' mm²   /   opening perimeter '+mm(w.perimeter),3.14,C.ink,'bold','start',width)
 q.text(m,t+27.2,issues.length?'HOLD   /   '+issues[0]:'Web uses the widest bore at each hole. Motion checks treat the opening as solid. Strength requires separate review.',2.98,issues.length?C.red:C.orange,'bold','start',width)
 foot(q,ctx,'Opening detail only   /   do not scale   /   nominal geometry for a mock-up')
 return q
}

function sectionArt(q:Sheet,b:Box,p:Plate,h:Hole){
 const {blocks,reach}=stackParts(p,h)
 const r=Math.max(...blocks.map(x=>x.r1),p.radius)
 const k=Math.min((b.w-4)/(reach*2+3),(b.h-3)/(2*r))
 const mid=b.x+b.w/2,cy=b.y+b.h/2
 const x=(n:number)=>mid+k*n
 const colors={...stackColors,plate:'#CFDFEF',spacer:'#EF9A58',support:'#92A1B2'}
 for(const part of blocks){
   const rect=(a:number,z:number)=>q.box(x(part.z0),cy-a*k,(part.z1-part.z0)*k,(a-z)*k,.12,'#364F67',colors[part.kind])
   if(!part.r0)rect(part.r1,-part.r1)
   else{rect(part.r1,part.r0);rect(-part.r0,-part.r1)}
 }
 q.line(b.x,cy,b.x+b.w,cy,.13,C.muted,[2,.7,.4,.7])
 q.line(mid,b.y,mid,b.y+b.h,.16,C.muted,[2,.7,.4,.7])
}
const clearance=(n:number)=>n<0?'Overlap '+mm(-n):mm(n)
function sectionPage(ctx:PrintCtx,p:Plate,r:Report){
 const q=newSheet(ctx,'Rocker '+p.key+' · sections'),m=pageMargin(ctx),w=q.w-2*m
 const y=head(q,ctx,'Rocker '+p.key+'  /  Sections',
   'Look forward from behind the bike. Non-drive is on your left. The dashed vertical is the bike center plane.',status(p))
 const parts=bearingGroups(r.hardware.pivots)
 const col=w*.49,start=m+col+3
 const row=Math.min(55,(q.h-m-10-y-62-parts.length*6.5)/3)
 for(const [i,h] of p.holes.entries()){
   const t=y+i*row,box={x:m+2.5,y:t+9,w:col-4,h:row-20}
   const x=h.stack,e=p.eye
   q.box(m,t,w,row-2,.2,C.soft)
   q.fill(m+.2,t+.2,col-.2,row-2.4,C.sheet)
   q.text(m+3,t+5.75,'Non-drive',2.81,C.muted,'bold')
   q.text(m+col-3,t+5.75,'Drive',2.81,C.muted,'bold','end')
   q.text(m+col*.5,t+5.75,'CL',2.66,C.muted,'plain','middle')
   if(h.through>0&&h.floor>=0&&(h.bearing||!e?.trunnion))sectionArt(q,box,p,h)
   else q.text(m+col/2,t+row/2,'HOLD   /   Check the seat',3.35,C.red,'bold','middle',col-4)
   const label=(j:0|1)=>x?x.spacer[j]:e!.boss
   const key=x?'Spacer ':'Stand-off '
   for(const j of [1,0] as const){
     const n=label(j)
     q.text(m+(j?3:col-3),t+row-5.2,n<0?clearance(n):key+mm(n),2.97,n<0?C.red:C.orange,'bold',j?'start':'end',col*.47-3)
   }
   q.tag(start+2.9,t+5.95,h.id,2.86,C.navy)
   const name=h.bearing?tagFor(h)+'   /   '+envelope(h.bearing)+' mm':e?.trunnion?'Trunnion · review interface':'Eye bolt   /   '+diameter(h.through)+' mm'
   q.text(start+8,t+7.1,name,3.44,C.ink,'bold','start',w-col-15)
   const put=(j:number,title:string,value:string,bad=false)=>line(q,start,t+8+(row-12)*j/5,w-col-6,title,value,bad?C.red:C.ink)
   if(x){
     put(1,x.boss?'Frame boss':'Support lug',mm(x.supportWidth)+(x.boss?'':' each'))
     const offset=x.shift===0?'Centered':mm(Math.abs(x.shift))+' to '+(x.shift>0?'drive':'non-drive')
     put(2,x.boss?'Shift':'Position',x.boss?offset:x.join==='outboard'?'Outside plates':'Between plates')
     const ext=h.bearing?.extension
     if(ext){
       put(3,'Projection',projectionLabel(ext))
       put(4,'Contact, in / out',reachLabel(x.reachIn)+' / '+reachLabel(x.reachOut))
     }else{
       put(3,'Reach, in / out',dim(x.reachIn)+' / '+mm(x.reachOut))
       put(4,'Race span',mm(h.bearing!.outer))
     }
     put(5,'Support gap L / R',dim(x.free[1])+' / '+mm(x.free[0]),Math.min(...x.free)<0)
   }else if(e){
     put(1,'Mount width',mm(e.occupied-2*e.spacer))
     put(2,'Eye spacer',mm(e.spacer)+' each')
     put(3,'Mount gap',mm(e.occupied+e.residual))
     put(4,'Residual',e.residual<0?clearance(e.residual):mm(e.residual),Math.abs(e.residual)>.01)
     put(5,'Plate span',mm(p.outer))
   }
 }
 let t=y+row*3
 q.text(m,t+4.3,'Bearing list   /   complete linkage',3.52,C.ink,'bold','start',w*.6)
 q.text(m+w,t+4.3,r.hardware.bearings+' total   /   ~ '+val(r.hardware.hardwareMass.bearings,1)+' g   /   count once',3,C.navy,'bold','end',w*.39)
 t=table(q,m,t+7,w,[['Family',-21],[parts.some(g=>g.joint.extension)?'ID × OD × body/span':'ID × OD × width',-42],['Pivot locations',-41],['Quantity',17],['Est. g',17]],
    parts.map(({joint:j,count,positions,grams})=>[j.code?partName(j):'Dimensions',envelope(j),positions.join('  /  '),String(count),val(grams,1)]),{h:6.5})
 t+=6.1
 const key:[string,string][]=[['Plate',stackColors.plate],['Bearing',stackColors.bearing],['Spacer',stackColors.spacer],['Boss or lug',stackColors.support],['Eye',stackColors.eye],['Axle',stackColors.axle]]
 if(p.holes.some(h=>h.bearing?.extension))key.splice(2,0,['Projection',stackColors.projection])
 for(const [i,[name,tone]] of key.entries()){
   const x=m+w*i/key.length
   q.box(x,t-2.55,3.2,3.2,.12,C.muted,tone)
   q.text(x+5,t,name,2.8,C.ink,'plain','start',w/key.length-6)
 }
 const lines=[
  p.holes.some(h=>h.bearing?.extension)?'Mirror each ring. Inward = toward center. Proud = beyond plate. Inset = below plate. Spacers include projection.':
    'Reach is the distance from the plate face to the race. Pivot spacers include the reach on the support side.',
  'Eye spacers and stand-offs are separate. Side labels refer to the bike, even when you turn a plate over.',
  p.holes.some(h=>h.axle)?'See the individual axle sheets for measured stacks and bolts. Unmeasured diameters are schematic.':
    'Axial dimensions are nominal. Spacer OD, support OD and fasteners are schematic. Confirm the real parts.',
  'Check inner race access, seals, shoulders, bolt engagement, retention and clearance throughout travel.'
 ]
 lines.forEach((v,i)=>q.text(m,t+7.2+i*5.75,v,2.94,i===3?C.orange:C.muted,i===3?'bold':'plain','start',w))
 foot(q,ctx,'Reference sections   /   Verify the mock-up and loads separately')
 return q
}

function reviewPages(ctx:PrintCtx,r:Report){
 const list=requirePlates(r)
 const bad=plateChecks(r)
 const notes=list.flatMap(p=>[...plateIssues(p).map(msg=>({name:p.key,hold:true,msg})),...p.warnings.map(msg=>({name:p.key,hold:false,msg}))])
 const other=r.hardware.holds.filter(msg=>!list.some(p=>msg.startsWith(p.key+' · ')))
 if(!bad.length&&!notes.length&&!other.length)return []
 const b=new Book(ctx,'Rocker review','Verify the plate pair and bearing stack before using any mock-up dimensions.','Review   /   mm','Review only   /   Verify against the physical mechanism')
 b.heading('Template availability')
 b.table(['Rocker','Status','Face sheets'],[25,40,88],list.map(p=>{
   const n=plateIssues(p).length
   return {values:[p.key,n?'HOLD':'Mock-up only',n?'Omitted for this pair':usedFaces(p).map(v=>v+' × both sides').join('  /  ')],color:n?C.red:C.ink}
 }))
 if(notes.length||other.length){
   b.heading('Bearing and mounting checks')
   for(const v of notes)b.paragraph(v.name+' / '+(v.hold?'HOLD':'Review')+' / '+v.msg,v.hold?C.red:C.orange)
   for(const msg of other)b.paragraph('Other mount / '+msg,C.red)
 }
 if(bad.length){
   b.heading('Plate gaps below target')
   b.table(['Check','Side','To','Gap','Target','Shock'],[32,23,44,16,17,16],
      bad.map(g=>({values:[g.check,g.side,g.detail,dim(g.value),dim(g.minimum),dim(g.compression)],color:g.value<0?C.red:C.orange})),7,[0,1,2])
   b.paragraph('Check the reported positions in Clearances. The sweep treats holes and openings as solid. An intersection or a gap under target calls for physical review before moving ahead.',C.orange)
 }
 return b.pages
}
export function rockerSummary(ctx:PrintCtx,r:Report){
 return [...reviewPages(ctx,r),...requirePlates(r).flatMap(p=>[dimensionPage(ctx,p),...p.window?[openingPage(ctx,p)]:[],sectionPage(ctx,p,r),...p.holes.filter(h=>h.axle).map(h=>axlePage(ctx,p,h,sectionArt))])]
}
export function rockerSheets(ctx:PrintCtx,r:Report){
 return [...rockerSummary(ctx,r),...rockerFull(ctx,r)]
}
