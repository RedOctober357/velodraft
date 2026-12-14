import {C,Sheet} from '../print/draft'
import {pt,compact} from '../math'
import {LinkCard,Pair,Points,Report} from './model'
import {labels,boardPalette,boardStops,span,bounds,boardBounds,cardPath} from './board'

type Project=(p:Pair)=>Pair
const idColors=(k:string)=>k==='I'?C.orange:k==='R'?C.green:C.ink
function center(q:Sheet,[x,y]:Pair,k:string,fixed=false){
 const ink=fixed&&k!=='I'?C.blue:idColors(k)
 q.layer='PIN_'+k
 if(fixed&&k!=='I')q.circle(x,y,4.1,.41,ink,C.pale)
 q.circle(x,y,2.4,.31,ink,C.paper)
 q.cross(x,y,3.1,C.black)
 if(k==='I')q.circle(x,y,3.6,.23,C.orange,'',[.9,.9])
}
function pinMarks(q:Sheet,P:Project,list:string[],pos:Points,anchor=false){
 for(const id of list)center(q,P(pos[id]),id,anchor)
 q.layer='PIN_LABELS'
 for(const {id,at} of labels(list,pos,7.6)){
   const [x,ty]=P(at),y=ty>q.h-3||ty<3?2*P(pos[id])[1]-ty:ty
   q.circle(x,y,2.5,0,'',C.paper)
   q.text(x,y+1.28,id,3.54,idColors(id),'bold','middle')
 }
}
export const cardRadius=12
export function paperCard(c:LinkCard,i:number){
 const points=c.pins.map(id=>c.centers[id])
 const m=bounds(points,cardRadius)
 const w=Math.max(m.w+6,72),h=m.h+17
 const q=new Sheet(w,h,c.key+'  /  '+c.name)
 const x=(w-m.w)/2-m.left,y=m.top+13
 const P:Project=([u,v])=>[x+u,y-v]
 const ink=boardPalette[i%boardPalette.length]
 q.layer='PAPER_OUTLINE'
 q.path(cardPath(points,cardRadius,x,y),.37,ink,'#FAFBFD')
 q.layer='PAPER_DATUM'
 q.line(x,y,x+points[1][0],y,.23,C.line,[4,2])
 // Diagram lettering outside the trace stays legible on short links.
 q.text(3,5,c.name,3.52,ink,'bold','start',w*.57)
 q.text(w-3,5,c.pins.join(' · '),3.5,C.ink,'bold','end',w*.4)
 const first=c.pins[0],second=c.pins[1]
 const d=span(points[0],points[1])
 q.text(3,10,first+' to '+second+'   /   '+compact(d,2)+' mm',3.12,C.muted,'plain','start',w-6)
 const legend=labels(c.pins,c.centers,7.6)
 const clear=(p:Pair)=>[...points,...legend.map(t=>t.at)].every(t=>Math.abs(p[0]-t[0])>14||Math.abs(p[1]-t[1])>6)
 const stamp=([.5,.35,.65].flatMap(u=>[6,-6].map(v=>[d*u,v] as Pair))).find(clear)
 if(stamp){
   const [u,v]=P(stamp)
   q.text(u,v+1.2,c.key+'   /   '+(i+1),3.17,ink,'bold','middle',24)
 }
 pinMarks(q,P,c.pins,c.centers)
 return q
}
export function paperGauge(r:Report){
 const x=14,y=21,span=Math.max(80,r.eye),stops=boardStops(r)
 const q=new Sheet(span+28,51,'E to F gauge')
 q.layer='PAPER_GAUGE'
 q.text(3,5.2,'E to F   /   Eye distance',3.51,C.navy,'bold','start',q.w*.61)
 q.text(q.w-3,5.2,compact(r.stroke,2)+' mm stroke',3.4,C.ink,'bold','end',q.w*.37)
 q.box(2,8,q.w-4,40,.36,C.ink,'#FAFBFD')
 q.line(x,y,x+span,y,.25,C.muted)
 for(let d=0;d<=r.eye+.00001;d++){
   const h=d%10===0?4:d%5===0?2.6:1.2
   q.line(x+d,y-h,x+d,y,.15,C.muted)
   if(d%50===0&&d>0)q.num(x+d,y-5,String(d),2.8,C.muted,'middle')
 }
 center(q,[x,y],'E')
 q.text(x,y-5.8,'E',3.3,C.navy,'bold','middle')
 // Leaders end on different rows for near-identical sag and stop positions.
 stops.forEach(({code,color,name,row},i)=>{
   const at=x+row.eye,yy=30+(2-i)*6.4
   q.layer='EYE_'+code
   q.line(at,y,at,yy,.26,color,i===1?[2,1]:[])
   q.circle(at,y,1.6,.32,color)
   q.cross(at,y,2.1,color)
   q.circle(at,yy,.88,0,'',color)
   const right=at<56,tx=right?at+3:at-3
   q.text(tx,yy+1,code+'  '+name+'  /  '+compact(row.eye,2),3.07,color,'bold',right?'start':'end',Math.min(right?q.w-4-tx:tx-4,48))
 })
 return q
}
export function frameBoard(r:Report){
 const m=boardBounds(r,16)
 const width=Math.max(142,m.w),height=Math.max(125,m.h-14)
 const q=new Sheet(width,height,'BB pivot board'),x=(width-m.w)/2-m.left,y=(height-m.h)/2+m.top
 const P:Project=([u,v])=>[x+u,y-v]
 const nodes=r.setup.points,stops=boardStops(r)
 q.layer='GRID'
 // Sparse marks prevent a large full-scale print from wasting toner.
 for(let u=x-Math.floor((x-5)/50)*50;u<width-4;u+=50){
   for(let v=y-Math.floor((y-5)/50)*50;v<q.h-4;v+=50)q.cross(u,v,1.3,C.grid)
   if(Math.abs(u-x)>1)q.num(u,y+4.9,Math.round(u-x),2.8,C.muted,'middle')
 }
 for(let v=y-Math.floor((y-5)/50)*50;v<q.h-4;v+=50){
   if(Math.abs(v-y)>1)q.num(x+3.2,v+.9,Math.round(y-v),2.8,C.muted)
 }
 q.arrow(pt(4,y),pt(width-4,y),C.line,.25)
 q.arrow(pt(x,q.h-4),pt(x,4),C.line,.25)
 q.text(width-4,y-2,'+X',3,C.muted,'bold','end')
 q.text(x+2.2,6,'+Y',3,C.muted,'bold')
 // The sheet header already identifies the orientation and grid. Keep the
 // board close to its marks so a few millimeters cannot add a row of tiles.
 q.layer='EXTENSION'
 for(const card of r.board.cards){
   const pins=card.pins.filter(k=>k!=='I')
   q.lines(pins.map(k=>pt(...P(nodes[k]))),.37,C.line,[4,2],pins.length>2)
 }
 q.line(...P(nodes.E),...P(nodes.F),.36,C.orange,[1,2])
 const moving=r.nodes.map(n=>n.id).filter(id=>!r.board.fixed.includes(id))
 for(const id of moving){
   q.layer='PATH_'+id
   q.lines(r.rows.map(k=>pt(...P(k.points[id]))),id==='R'?.58:.24,id==='R'?C.navy:C.line,id==='R'?[]:[.85,1.4])
 }
 // Color and line pattern both distinguish the three shock settings.
 for(const {code,color,row} of stops){
    q.layer='REFERENCE_'+code
    for(const id of moving){
      const [a,b]=P(row.points[id]),h=id==='R'?3.5:2
      q.circle(a,b,h,.34,color,'',code==='2'?[1.5,.7]:code==='3'?[.5,.7]:[])
      q.cross(a,b,h+.72,color)
    }
 }
 q.layer='BB'
 q.circle(x,y,4.4,.44,C.black,C.paper)
 q.cross(x,y,5.75,C.black)
 q.text(x-5,y-5,'BB',3.45,C.black,'bold','end')
 pinMarks(q,P,r.board.fixed,nodes,true)
 q.layer='EXTENSION_LABELS'
 for(const {id,at} of labels(Object.keys(nodes),nodes,8.6)){
   if(r.board.fixed.includes(id)||id==='R')continue
   const [u,pos]=P(at),v=pos>q.h-3.1||pos<3.1?2*P(nodes[id])[1]-pos:pos
   q.circle(u,v,2.8,0,'',C.paper)
   q.text(u,v+1.1,id,3.45,C.muted,'bold','middle')
 }
 const ys=stops.map(t=>P(t.row.points.R)[1])
 const ms=Math.max(16,Math.min(q.h-17,ys[1]))
 const pos=[Math.min(q.h-8,Math.max(ms+9,ys[0])),ms,Math.max(6,Math.min(ms-9,ys[2]))]
 stops.forEach(({code,row,color},i)=>{
   const [u,v]=P(row.points.R),ty=pos[i],tx=u<width/2?7:width-7
   q.layer='AXLE_'+code
   if(Math.hypot(tx-u,ty-v)>6)q.line(tx,ty,u+(tx>u?4:-4),v,.24,color)
   q.tag(tx,ty,'R'+code,3.55,color)
 })
 return q
}

// A reduced map identifies pieces by their letter groups. It is a
// reference on the guide page, separate from all full-size templates.
export function assemblyMap(r:Report,w:number,h:number){
 const m=boardBounds(r,0),scale=Math.min((w-15)/m.w,(h-15)/m.h)
 const x=(w-m.w*scale)/2-m.left*scale,y=(h-m.h*scale)/2+m.top*scale
 const P:Project=([u,v])=>[x+u*scale,y-v*scale]
 const q=new Sheet(w,h,'Extended assembly'),nodes=r.setup.points
 q.lines(r.rows.map(t=>pt(...P(t.points.R))),.4,C.green,[.9,.8])
 q.line(...P(nodes.E),...P(nodes.F),.62,C.orange,[1,.7])
 for(const [i,c] of r.board.cards.entries()){
    const ink=boardPalette[i]
    q.path(cardPath(c.pins.map(k=>nodes[k]),Math.min(2.55/scale,12),x,y,scale),.48,ink,'')
 }
 q.cross(x,y,2.45,C.navy)
 q.text(x+2,y+1,'BB',2.9,C.muted,'bold','start')
 for(const [id,p] of Object.entries(nodes)){
   q.circle(...P(p),1.23,.36,C.paper,r.board.fixed.includes(id)?C.blue:C.ink)
 }
 for(const {at,id} of labels(Object.keys(nodes),nodes,4.45/scale)){
   const [x,y]=P(at)
   q.circle(x,y,1.98,0,'',C.paper)
   q.text(x,y+1.08,id,3.04,C.ink,'bold','middle')
 }
 return q
}
