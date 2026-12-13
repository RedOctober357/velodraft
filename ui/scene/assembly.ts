import {V,Pattern,TubeModel,Scene,activeIds,shopName} from '../types'
import {add,sub,mul,len,pt,mid,unit,off,dist,cos,sin,clamp,O,fmt,compact} from '../math'
import {asBuilt,X,Y,Z,axisCamera,Shell,member,transform,turn,Basis,fromBasis,color} from './model'
import {flangeMesh} from './flange'
import {wheel,fork,controls,steer,identity,crankset,annulus} from './parts'
import {tubePaint} from '../Bike'
import type {Camera,Marker} from './Viewer'
import type {Chunk} from './render'

export type Viewpoint='orbit'|'top'|'drive'|'other'|'front'|'back'
export const viewBasis=(pose:Viewpoint):Basis=>({
 orbit:turn(asBuilt,31,19),
 drive:asBuilt,
 other:axisCamera(mul(Z,-1),Y),
 top:axisCamera(Y,mul(Z,-1)),
 back:axisCamera(mul(X,-1),Y),
 front:axisCamera(X,Y),
})[pose]
export type Group='bike'|'frame'|'rear'|'rolling'|'front'
export type Show={group:Group,tires:boolean,drive:boolean,spokes:boolean,travel:number,angle:number,crank:number,active:string,labels:boolean}
export function assembly(scene:Scene,pats:Pattern[],opt:Show){
 const {s,doc}=scene,k=doc.style,g=doc.design.g
 const {p,m}=s
 const {group,tires,drive,spokes,travel,angle,crank,active}=opt
 const shell=new Shell()
 const rear=group==='rear',nose=group==='front'
 const body=group==='bike'||group==='rolling'
 const hardware=group!=='frame'
 const use=(id:string)=>nose?['dt','tt','ht'].includes(id):rear?['cs','ss','csL','ssL','bb','st','sbr','cbr'].includes(id):true
 const ids=activeIds(doc.design,s).filter(use)
 const invalid:string[]=[]
 for(const id of ids){
   const tube=s.tubes[id],tone=active===id?'#137AF5':tube.form_ok?tubePaint(k,id):'#DE8135'
   if(!tube.form_ok)invalid.push(shopName(id))
   const short=nose&&id!=='ht',trim=short?Math.max(0,tube.length-135):0
   const patterns=pats.filter(p=>p.id===id&&!p.issue&&(!short||p.end==='B'))
   member(shell,scene,id,{tone,patterns,low:true,start:trim,wall:true})
 }
 if(!nose){
   for(const pat of pats)if(pat.hood)flangeMesh(shell,pat.hood,pat.issue?'#d88727':k.accent)
   for(const suffix of ['','L']){
     const a=s.tubes['cs'+suffix].a,b=s.tubes['ss'+suffix].a
     const z=(suffix?-1:1)*(g.hubWidth/2+3)
     const center=off(p.rear,0,0,z)
     annulus(shell,p.rear,g.rearAxle/2+9,g.rearAxle/2,z,6,k.accent,identity,40)
     for(const joint of [a,b]){
       const toward=unit(sub(joint,center))
       if(dist(center,joint)>g.rearAxle/2+5)shell.cylinder(add(center,mul(toward,g.rearAxle/2+5)),joint,6,k.accent,10)
     }
     if(g.yoke&&(!suffix||!g.yokeDs)){
       const start=s.tubes['cs'+suffix].b,seat=pt(-g.bbWidth*.21,0,(suffix?-1:1)*g.bbWidth*.33)
       shell.cylinder(start,seat,9.5,k.accent,12,11)
     }
   }
   for(const row of s.routes.filter(x=>x.spec.enabled&&use(x.spec.tube))){
     const a=row.mark,f=row.spec
     if(!a)continue
     const r=f.width*.5,c=row.holds.length?'#d17936':f.kind==='port'?color.dark:color.steel
     if(f.kind==='boss')shell.cylinder(add(a.skin,mul(a.ray,-1)),add(a.skin,mul(a.ray,3)),r,c,18)
     else{
        const p=f.kind==='guide'?add(a.skin,mul(a.ray,r-.28)):add(a.skin,mul(a.ray,-r*.72))
        const z=mul(a.axis,f.length*.5)
        shell.cylinder(sub(p,z),add(p,z),r,c,24)
        if(f.kind==='guide')shell.cylinder(sub(p,mul(z,1.01)),add(p,mul(z,1.01)),r*.63,color.dark,18)
     }
   }
   for(const row of s.mounts.filter(x=>x.spec.enabled&&use(x.spec.tube))){
     const {spec:q,envelope:e}=row,cargo=e&&group==='bike'
     for(const b of row.marks){
       const tip=add(b.skin,mul(b.normal,Math.max(.35,q.height)))
       shell.cylinder(add(b.skin,mul(b.normal,-1.5)),tip,q.diameter/2,color.steel,18)
       if(cargo)shell.cylinder(tip,add(b.skin,mul(b.normal,q.lift+2)),q.diameter*.37,color.dark,12)
     }
     if(e&&cargo){
       const at=(f:number)=>mid(e.start,e.end,f)
       shell.cylinder(at(.022),at(.79),q.width*.5,'#C1D4E5',32)
       shell.cylinder(at(.79),at(.88),q.width*.5,'#ABC3D7',32,q.width*.35)
       shell.cylinder(at(.88),at(.948),q.width*.37,color.band,28)
       shell.cylinder(at(.948),at(1),q.width*.12,color.steel,16)
       for(const x of [.24,.47])shell.cylinder(at(x),at(x+.021),q.width*.51,color.dark,32)
       const deck=(u:number)=>add(at(u),mul(e.normal,-q.width/2))
       shell.cylinder(deck(0),deck(.75),3.3,color.dark,12)
     }
   }
   if(g.bbPresent&&drive&&hardware)crankset(shell,scene,crank)
   if(hardware)wheel(shell,scene,false,p.rear,identity,tires,drive,spokes)
 }
 const front=steer(scene,travel,angle)
 if(body||nose){
   wheel(shell,scene,true,front.front,front.move,tires,drive,spokes)
   fork(shell,scene,travel,angle)
   if(group==='bike')controls(shell,scene,angle,drive)
 }
 return {parts:shell.parts(),invalid,ids}
}
export function viewCamera(parts:Chunk[],pose:Viewpoint,focus?:{point:V,span:number}):Camera{
 const basis=viewBasis(pose)
 if(focus)return {basis,origin:focus.point,width:focus.span,height:focus.span*.73,depth:4800}
 let x1=Infinity,y1=Infinity,z1=Infinity,x2=-Infinity,y2=-Infinity,z2=-Infinity
 const [a,b,c]=basis
 for(const {data} of parts){
    for(let i=0;i<data.length;i+=6){
       const u=data[i],v=data[i+1],w=data[i+2]
       const x=a.x*u+a.y*v+a.z*w,y=b.x*u+b.y*v+b.z*w,z=c.x*u+c.y*v+c.z*w
       x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);z1=Math.min(z1,z);z2=Math.max(z2,z)
    }
 }
 if(!Number.isFinite(x1+x2+y1+y2+z1+z2))return {basis,width:1000,height:550,origin:O}
 const origin=fromBasis(basis,pt((x1+x2)/2,(y1+y2)/2,(z1+z2)/2))
 return {basis,origin,width:(x2-x1)*1.06,height:(y2-y1)*1.06,depth:1.3*Math.hypot(x2-x1,y2-y1,z2-z1)}
}
export function frameMarks(scene:Scene,opt:Show):Marker[]{
 const {s,doc}=scene,{p}=s,g=doc.design.g
 const {group,labels,active,angle,travel}=opt
 if(!labels)return []
 if(s.tubes[active]){
   const t=s.tubes[active]
   return [{at:t.a,text:'A',dy:32,dx:-12},{at:t.b,text:'B',dy:-32,dx:12}]
 }
 const list:Marker[]=[]
 if(group!=='front'){
   list.push({at:p.rear,text:'Rear '+compact(g.hubWidth),dx:-24,dy:-39})
   if(g.bbPresent)list.push({at:p.bb,text:'BB '+compact(g.bbWidth),dx:14,dy:35})
 }
 if(group!=='rear'){
    if(group!=='frame'){
      const {front,move}=steer(scene,travel,angle)
      list.push({at:move(front),text:'Front '+compact(g.frontHub),dx:28,dy:34})
      if(group==='bike')list.push({at:move(off(p.barEnd,0,0,g.barWidth/2)),text:'Bar '+compact(g.barWidth),dx:8,dy:-33})
    }else{
      list.push({at:p.htTop,text:'Head '+fmt(s.m.headLength),dx:21,dy:30})
    }
 }
 return list
}

