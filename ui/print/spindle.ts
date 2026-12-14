import {C,Sheet} from './draft'
import {cos,sin,pt,off,clamp,fmt,compact,polar,mid,clock} from '../math'
import type {Pattern,Setup,V} from '../types'
import {sawProjection,localSection,CutPoint,highLow} from '../sawProjection'
import {opposite,tiltWords} from '../shop'

// One common vector projection for the two setup cards, pass order and PDF.
export function spindleDrawing(p:Pattern,s:Setup,detail=true,clear=false,labels=[p.end,opposite(p.end)]){
 const q=new Sheet(326,202,'Vertical spindle at '+labels[0]+' on left. '+tiltWords(s)+' to right.')
 const v=sawProjection(p,s)
 if(!v){q.text(163,102,'Check the cut profile',13,C.muted,'bold','middle');return q}
 const {near,far,angle,radius,top,bottom}=v
 const c=cos(angle),u=sin(angle)
 const span=Math.max(...v.outline.map(m=>m.d-s.along))
 const up=Math.max(...v.outline.map(m=>m.y)),down=Math.min(...v.outline.map(m=>m.y))
 const zoom=Math.min(23/v.stockRadius,39/radius,74/Math.max(1,up-down),82/Math.max(1,span))
 const R=zoom*radius,x0=Math.max(51,19+R)
 const base=Math.max(26,span*zoom)
 const L=Math.max(base+30,Math.min(283-x0,(116-(up-down)*zoom*.28)/Math.max(.08,Math.abs(u))))
 const startY=Math.max(up*zoom,L*u+top.up*c*zoom),endY=Math.min(down*zoom,L*u+bottom.up*c*zoom)
 const y0=105+(startY+endY)/2
 const place=(r:CutPoint)=>pt(x0+r.x*zoom,y0-r.y*zoom)
 const at=(d:number,h:number)=>pt(x0+c*d-u*h,y0-u*d-c*h)
 const point=(d:number,h:number)=>at((d-s.along)*zoom,h*zoom)
 const edge=(m:CutPoint)=>at(L,m.up*zoom)
 const tone='#1E61BB',metal='#39546F'
 const topY=Math.min(...v.outline.map(m=>place(m).y))-9,lowY=Math.max(...v.outline.map(m=>place(m).y))+10
 const sawTop=Math.max(25,Math.min(topY,y0-35)),sawLow=Math.max(lowY,y0+29)
 q.layer='SPINDLE'
 if(!clear){
   q.fill(x0-19,5,38,11,C.dark)
   q.fill(x0-11,16,22,5,'#6C8095')
   q.fill(x0-6,21,12,sawTop-21,'#526C88')
   q.box(x0-R,sawTop,R*2,sawLow-sawTop,1.25,metal,'#D6E0EB')
   q.fill(x0-R+1,sawTop+1,R*.24,sawLow-sawTop-1,'#B9C9DA')
   q.fill(x0-R*.43,sawTop+1,R*.29,sawLow-sawTop-1,'#EDF2F8')
   for(let y=sawTop+14;y<sawLow;y+=13)q.line(x0-R+1,y,x0+R-1,y-11,2.7,'#8298B0')
   const count=Math.max(3,Math.round(R*.28)),step=2*R/count
   for(let i=0;i<count;i++){
    const x=x0-R+i*step
    q.lines([pt(x,sawLow),pt(x+step,sawLow+4.5),pt(x+step,sawLow-1)],0,'',[],true,C.dark)
   }
 }else q.box(x0-R,sawTop,R*2,sawLow-sawTop,1,C.grid,'')
 q.line(x0,2,x0,179,.85,'#889BAD',[6,3,1,3])
 q.line(x0,y0,315,y0,.95,C.line,[5,4])
 q.circle(x0,y0,2.25,.9,metal,C.paper)
 if(Math.abs(angle)>.1)q.lines(Array.from({length:36},(_,i)=>polar(pt(x0,y0),-angle*i/35,R+12)),1.7,C.orange)
 q.layer='STOCK'
 q.lines([...near.map(place),edge(bottom),edge(top)],1.25,tone,[],true,'#DFECFC')
 const pos=at(L+6,0)
 q.lines([pt(x0,y0),at(base,0)],.8,C.navy,[6,3,1,3])
 const free=L-base,step=base+free*.18
 const stripe=(a:number,h:number,col:string,pair:boolean)=>{
  const back=sin(a)<-.01,dist=h*zoom*cos(a)
  const visible=Math.abs(sin(a))<.01?dist*.94:dist
  for(const k of pair?[-2,2]:[0]){
   const y=clamp(visible+k,bottom.up*zoom+1,top.up*zoom-1)
   q.lines([at(base+3,y),at(L-2,y)],pair?1.8:2.7,col,back?[4,3]:[])
  }
 }
 stripe(s.stripe,p.height/2,tone,false)
 stripe(s.drive,p.breadth/2,'#D35D17',true)
 q.layer='CUT_BACK'
 if(Math.abs(s.offset)>.001||p.setups.length>1||Math.abs(p.height-p.breadth)>.001)
   q.lines(far.map(place),1.1,'#829AB7',[3,3])
 q.layer='SAW_CONTACT'
 q.lines(near.map(place),2.45,tone)
 if(v.partial)for(const rim of [near,far]){
   for(let i=1;i<rim.length;i++)if(!rim[i].cut)q.lines([place(rim[i-1]),place(rim[i])],1.75,'#8293A5')
 }
 if(clear&&p.trial?.diameter){
   const ref=near.map(({index})=>{
    const angular=localSection(p,s,360*index/v.outline.length),d=p.points[index][1]
    return point(d,angular.up+angular.du*d)
   })
   q.layer='FINISHED_EDGE'
   q.lines(ref,1.25,C.orange,[3,3])
 }
 q.layer='VISE'
 const h=-bottom.up*zoom,spanW=free*.28
 const jaw=(a:number,b:number,n:number,k:number,col:string)=>q.lines([at(a,n),at(b,n),at(b,k),at(a,k)],.9,C.dark,[],true,col)
 jaw(step,step+spanW,-h*.23,-h-4,'#5D7692')
 jaw(step-4,step+spanW+4,-h-4,-h-9,'#283D55')
 for(const k of [.22,.78]){
   const v=at(step+spanW*k,-h*.61-1)
   q.circle(v.x,v.y,Math.min(2.8,spanW*.1),.7,C.dark,C.soft)
 }
 const ar=top.up*zoom+8
 q.arrow(at(base+free*.53,ar),at(L-3,ar),tone,1.8,8)
 const tag=at(L+19,0)
 const tx=clamp(tag.x,12,q.w-14),ty=clamp(tag.y,15,171)
 q.fill(tx-10,ty-10,21,21,tone)
 q.text(tx,ty+4.5,labels[1],13,C.paper,'bold','middle')
 q.text(x0-R-8,y0+4,labels[0],13,C.ink,'bold','middle')
 if(detail){
   q.text(x0+26,14,clear?'Saw outline':'Vertical spindle',11,C.muted,'bold')
   q.text(q.w/2,195,v.partial?'Gray edge · other pass':highLow(v),11.3,C.navy,'bold','middle')
 }
 return q
}
