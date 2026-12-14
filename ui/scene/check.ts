import {Setup,Scene,Pattern,V,TubeModel,shopName} from '../types'
import {pt,add,mul,dot,unit,sub,len,clamp,mid,along,dist,O,cos,sin} from '../math'
import {CutView,receive,tipAngle} from '../shop'
import {annulus} from './parts'
import {flangeMesh} from './flange'
import {Basis,millBasis,transform,asBuilt,endBasis,turn,section,Shell,member,color,fromBasis} from './model'
import type {Camera,Marker} from './Viewer'

export type Pose='bike'|'mill'|'end'|'detail'
export function passOrigin(cut:CutView,s:Setup){
 const a=cut.selected.end==='A'?cut.tube.a:cut.tube.b
 const face=millBasis(s)[2]
 return add(add(a,mul(s.direction,s.along)),mul(face,s.offset))
}
const closest=(point:V,t:TubeModel)=>t.stations.reduce((a,b)=>dist(a.p,point)<dist(b.p,point)?a:b)
export function inspection(scene:Scene,cut:CutView,s:Setup,pose:Pose,show:boolean){
 const {tube:m,selected:p}=cut
 const base=millBasis(s),end=endBasis(s),origin=passOrigin(cut,s),selectedA=p.end==='A'
 const r=Math.max(p.breadth,p.height)/2,dim=Math.max(r,s.diameter/2)
 const point=selectedA?m.a:m.b,delta=selectedA?1:-1
 const shell=new Shell(),markers:Marker[]=[]
 const tA=cut.pats.find(q=>q.end==='A'),tB=cut.pats.find(q=>q.end==='B')
 const keepA=(tA&&!tA.issue?tA.hi:0),keepB=m.length-(tB&&!tB.issue?tB.hi:0)
 const tagA=along(m,keepA+(keepB-keepA)*.04),tagB=along(m,keepB-(keepB-keepA)*.04)
 member(shell,scene,m.id,{patterns:cut.pats,mark:true})
 let basis:Basis,center:V,width:number,height:number
 if(pose==='end'){
   basis=end;center=point;width=height=r*3.75
 }else if(pose==='detail'){
   basis=turn(base,-29,18)
   center=add(point,mul(s.direction,p.hi+1.25*r))
   width=Math.max(95,dim*8);height=dim*5
 }else{
   basis=pose==='mill'?base:asBuilt
   if(pose==='bike'&&Math.hypot(m.a.x-m.b.x,m.a.y-m.b.y)<.3*m.length)basis=turn(asBuilt,58,24)
   const env=m.stations.map(q=>transform(basis,q.p))
   const extents=(k:'x'|'y'|'z')=>{
      const all=env.map(q=>q[k]),lo=Math.min(...all),hi=Math.max(...all)
      return {span:hi-lo,mid:(lo+hi)/2}
   }
   const x=extents('x'),y=extents('y'),z=extents('z')
   center=fromBasis(basis,pt(x.mid,y.mid,z.mid))
   width=Math.max(3*dim,x.span+4*r)
   height=Math.max(dim*6,y.span+(pose==='bike'?9:6)*r)
 }
 if(show&&pose!=='end'){
  if(pose==='bike'||pose==='detail'){
    for(const hit of pose==='bike'?cut.pats:[p]){
     if(hit.issue)continue
     const target=hit.end==='A'?m.a:m.b
     const list=pose==='bike'?hit.setups:[s]
     for(const j of list){
        if(j.receiver==='hood'&&hit.hood){flangeMesh(shell,hit.hood,color.receiver);continue}
        const f=scene.doc.design.forkBuild
        if(j.receiver==='forkBoss'&&f?.dropout==='barrel'){
          const {g}=scene.doc.design,side=m.id==='fbL'?-1:1
          annulus(shell,scene.s.p.front,f.bossDiameter/2,g.frontAxle/2,side*(g.frontHub+f.bossWidth)/2,f.bossWidth,color.receiver)
          continue
        }
        const id=j.receiver,v=scene.s.tubes[id]
        if(!v)continue
        const center=closest(target,v),span=Math.max(2.3*hit.height,2*j.diameter,40)
        member(shell,scene,id,{tone:color.receiver,start:Math.max(0,center.d-span),end:Math.min(v.length,center.d+span)})
     }
    }
  }else{
    const k=clamp(m.length*.12,dim*1.7,dim*3.8)
    const up=(h:number)=>add(origin,mul(s.axis,h))
    const wide=clamp(m.length*.009,1.2,6)
    shell.cylinder(up(-k),up(k),wide*.32,color.brass,20)
    shell.cylinder(up(k*.52),up(k*.74),wide*1.1,color.band)
    shell.cylinder(up(k*.74),up(k*.85),wide*1.8,color.dark,40,2.3*wide)
    shell.cylinder(up(k*.85),up(k),2.3*wide,color.steel)
  }
 }
 if(pose==='mill'||pose==='bike'){
   const dxA=transform(basis,sub(tagA,tagB)).x<0?-1:1
   const tag=(a:boolean)=>markers.push({at:a?tagA:tagB,text:a?'A':'B',ink:(a===selectedA?'#105CCD':'#314967'),dx:(a?1:-1)*dxA*19,dy:pose==='mill'&&a===selectedA?38:-35})
   tag(true);tag(false)
 }else if(pose==='detail'){
   markers.push({at:along(m,selectedA?keepA:keepB),text:p.end,dy:-40,ink:'#105CCD'})
 }
 const camera:Camera={origin:center,basis,width,height,depth:Math.max(250,m.length+3*dim)}
 return {camera,parts:shell.parts(),markers,r}
}

