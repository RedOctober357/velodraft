import {C,Sheet} from '../print/draft'
import {add,dist,mid,mul,pt,sub,compactU} from '../math'
import {member,Shell,turn,asBuilt} from '../scene/model'
import type {V} from '../types'
import type {Camera,Marker} from '../scene/Viewer'
import {relative} from './geometry'
import {type Part,type Run,endAt,ready,tdId,tagged} from './shop'

const hue=(p:Part)=>!ready(p)?C.orange:p.bay==='Between'?'#12766B':p.bay==='Captain'?C.navy:'#4A637E'
export function assembly(r:Run,active:string,isolate=false){
 const shell=new Shell(true),{scene:{doc,s},work}=r
 const stock={...doc.design.tubes},members={...s.tubes}
 const scene={doc:{...doc,design:{...doc.design,tubes:stock}},s:{...s,tubes:members}}
 const points:V[]=[],markers:Marker[]=[]
 for(const p of work.parts){
    if(isolate&&active!==p.code)continue
    const id=tdId(p),piece=tagged(p)
    stock[id]=p.profile;members[id]=piece.member
    shell.part(p.code)
    const a=endAt(p),b=endAt(p,true)
    if(!ready(p)){
       const line=p.model.stations.map(v=>add(v.p,p.origin))
       for(let i=1;i<line.length;i++)shell.cylinder(line[i-1],line[i],2.8,C.orange,10)
    }else{
       member(shell,scene,id,{move:v=>add(v,p.origin),tone:active===p.code?'#1477DC':hue(p),patterns:piece.patterns,wall:true})
    }
    points.push(...p.model.stations.map(v=>add(v.p,p.origin)))
    if(p.code===active){
       markers.push({at:a,text:active+' · A',dy:24,dx:-18},{at:b,text:active+' · B',dy:-24,dx:18})
    }else if(p.code==='CB'||p.code==='SB')markers.push({at:mid(a,b),text:p.code,dy:22})
 }
 const range=(key:'x'|'y'|'z')=>{
   const vals=points.map(p=>p[key]),a=Math.min(...vals),b=Math.max(...vals)
   return {half:(a+b)*.5,span:b-a}
 }
 const x=range('x'),y=range('y'),z=range('z')
 const camera:Camera={basis:turn(asBuilt,-12,9),origin:pt(x.half,y.half,z.half),width:x.span+.24*z.span+95,height:y.span+.21*z.span+.05*x.span+100,depth:Math.hypot(x.span,y.span,z.span)+400}
 return {parts:shell.parts(),markers,camera}
}

// Orthographic datum view. The lines are deliberately centered on the
// stock axes. Only the 3D tube and the wrap show the machined rim.
export function layoutSheet(r:Run,width:number,height:number,active='',fixture=false){
 const {plan,work,jig,origin}=r
 const q=new Sheet(width,height,'Tandem · '+(fixture?'jig axes':'level side view'))
 const map=(v:V)=>fixture?jig.proj(relative(plan,origin,v)):relative(plan,origin,v)
 const pts=[plan.rear,plan.front,...work.parts.flatMap(p=>p.model.stations.map(v=>add(p.origin,v.p)))].map(map)
 const xx=pts.map(p=>p.x),yy=pts.map(p=>p.y)
 const x=Math.min(...xx),y=Math.min(...yy),w=Math.max(...xx)-x,h=Math.max(...yy)-y
 const k=Math.min((width-27)/Math.max(w,10),(height-26)/Math.max(h,10))
 const project=(v:V)=>{
    const p=map(v)
    return pt(width*.5+(p.x-x-w*.5)*k,(height-5)*.5-(p.y-y-h*.5)*k)
 }
 const cb=project(plan.cap),sb=project(plan.back),zero=origin==='captain'?cb:sb
 q.line(5,zero.y,width-5,zero.y,.15,C.grid,[2,1])
 q.line(zero.x,4,zero.x,height-4,.15,C.grid,[2,1])
 const axle=project(plan.front),head=project(plan.base)
 q.line(axle.x,axle.y,head.x,head.y,.23,C.line,[2,1])
 for(const p of work.parts.slice().sort((a,b)=>Number(a.code===active)-Number(b.code===active))){
   if(p.code==='CB'||p.code==='SB')continue
   const points=p.model.stations.map(v=>project(add(v.p,p.origin)))
   const color=p.code===active&&ready(p)?C.blue:hue(p)
   q.lines(points,p.code===active?1.65:ready(p)?.87:.66,color,ready(p)?[]:[1.7,.87])
   for(const v of [points[0],points.at(-1)!])q.circle(v.x,v.y,.81,.22,color,C.paper)
 }
 for(const [name,v] of [['R',plan.rear],['F',plan.front],['CB',plan.cap],['SB',plan.back]] as const){
   const center=project(v),shell=work.parts.find(p=>p.code===name)
   const rad=shell?Math.max(1.8,k*shell.profile.h*.5):1.7
   const primary=shell&&name===(origin==='captain'?'CB':'SB')
   q.circle(center.x,center.y,rad,primary?.8:.43,primary?C.blue:C.ink,C.paper)
   q.cross(center.x,center.y,rad*.73,primary?C.blue:C.muted)
   q.text(center.x,center.y+rad+4,name,3.15,primary?C.blue:C.ink,'bold','middle')
 }
 const used:V[]=[]
 for(const p of work.parts){
    if(['CB','SB','CN','SN'].includes(p.code)&&p.code!==active)continue
    const a=project(endAt(p)),b=project(endAt(p,true))
    const src=mid(a,b,p.code==='RD'?.67:p.code==='X'?.32:.5)
    if(dist(a,b)<3)continue
    const label=p.code===active?p.code:p.code==='CD'?'CD / CN':p.code==='SD'?'SD / SN':p.code
    const col=p.code===active&&ready(p)?C.blue:hue(p)
    const delta=sub(b,a),l=Math.hypot(delta.x,delta.y)||1
    const room=Math.abs(delta.y/l)*5.4+3.65
    const pos=add(src,mul(pt(delta.y/l,-delta.x/l),room))
    for(let i=0;i<4&&used.some(v=>Math.abs(v.x-pos.x)<11&&Math.abs(v.y-pos.y)<5);i++)pos.y+=5
    pos.x=Math.max(6,Math.min(pos.x,width-6));pos.y=Math.max(3,Math.min(pos.y,height-3))
    used.push(pos)
    if(room>4.7)q.line(src.x,src.y,pos.x,pos.y,.16,C.line)
    q.text(pos.x,pos.y+1,label,2.9,col,'bold','middle',11.6)
 }
 if(!fixture){
    const floor=height-5.6
    for(const p of [cb,sb])q.line(p.x,p.y+8,p.x,floor+1,.18,C.line)
    q.arrow(pt(sb.x,floor),pt(cb.x,floor),C.blue,.22,2,true)
    const txt=compactU(plan.o.span,r.unit,r.digits)+' '+r.unit
    q.fill((sb.x+cb.x)/2-11,floor-2.3,22,4.6,C.paper)
    q.text((sb.x+cb.x)/2,floor+1.15,txt,3.1,C.blue,'bold','middle',20)
 }
 return q
}
