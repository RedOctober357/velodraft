// Coordinates, mill angles and section planes come from the Rust solver.
// The shell is a visual model. Contours on the outside skin are sampled
// from the same pattern used for the paper and STL tracing guides.
import {Pattern,Rim,Setup,TubeModel,V,Scene,profile} from '../types'
import {crossPoint,formed,mixCross} from '../sections'
import {gauge} from '../stock'
import {paintLayers,finishTube} from '../paintPlan'
import {crossBridge} from '../shop'
import {pt,add,sub,dot,len,dist,mul,unit,perp,mid,O,cos,sin,clamp,along} from '../math'
import type {Chunk,Texture} from './render'
export const X=pt(1,0),Y=pt(0,1),Z=pt(0,0,1)
export const cross=(a:V,b:V)=>pt(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
export const reject=(u:V,n:V)=>sub(u,mul(n,dot(u,n)))
export type Basis=[V,V,V]
export const asBuilt:Basis=[X,Y,Z]
export const axisCamera=(toward:V,up:V):Basis=>{
 const front=unit(toward),right=unit(cross(up,front))
 return [right,cross(front,right),front]
}
export function millBasis(s:Setup):Basis{
 // Positive screen Z always points toward the viewer at the mill.
 const right=unit(reject(s.direction,s.axis))
 return [right,s.axis,cross(right,s.axis)]
}
export function endBasis(s:Setup):Basis{return axisCamera(mul(s.direction,-1),s.axis)}
export const transform=([x,y,z]:Basis,p:V)=>pt(dot(x,p),dot(y,p),dot(z,p))
export const fromBasis=([x,y,z]:Basis,p:V)=>add(add(mul(x,p.x),mul(y,p.y)),mul(z,p.z))
export const matrix=([x,y,z]:Basis)=>[x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z]
export function turn([x,y,z]:Basis,yaw:number,pitch:number):Basis{
 const right=add(mul(x,cos(yaw)),mul(z,sin(yaw)))
 const toward=add(mul(z,cos(yaw)),mul(x,-sin(yaw)))
 const normal=add(mul(y,cos(pitch)),mul(toward,-sin(pitch)))
 return [right,normal,cross(right,normal)]
}
export const RGB=(col:string)=>{
 const c=parseInt(col.slice(1),16)
 return [c>>16&255,c>>8&255,c&255].map(n=>n/255)
}
export const color={aluminum:'#A2B4C9',inside:'#566C84',edge:'#D4DBE6',blue:'#0D65FC',orange:'#F8750B',receiver:'#7286A1',band:'#2D4566',steel:'#69819A',brass:'#F1A33A',dark:'#283E57'}
const wall=(axis:V)=>Math.hypot(axis.x,axis.y)>1e-6?unit(perp(axis)):X
export const faceNormal=(id:string,dir:V)=>crossBridge(id)?unit(reject(Y,dir)):wall(dir)
export const ends=(tube:TubeModel,pats:Pattern[])=>{
 const a=pats.find(k=>k.end==='A'&&!k.issue),b=pats.find(k=>k.end==='B'&&!k.issue)
 return {a,b}
}

export class Shell{
 private triangles=new Map<string,number[]>()
 private surfaces:Chunk[]=[]
 // Batch the viewport by colour. CAD export opts into part boundaries so
 // a shared paint colour never fuses the two wheels or the frame members.
 private current=''
 constructor(private named=false){}
 part(name:string){if(this.named)this.current=name}
 surface(c:Chunk){this.surfaces.push(this.named?{...c,component:this.current}:c)}
 private bin(name:string){
   let batch=this.triangles.get(name)
   if(!batch){batch=[];this.triangles.set(name,batch)}
   return batch
 }
 tri(col:string,a:V,b:V,c:V){
   const n=unit(cross(sub(b,a),sub(c,a)))
   const dst=this.bin(this.named?this.current+"|"+col:col)
   dst.push(a.x,a.y,a.z,n.x,n.y,n.z,b.x,b.y,b.z,n.x,n.y,n.z,c.x,c.y,c.z,n.x,n.y,n.z)
 }
 quad(col:string,a:V,b:V,c:V,d:V){this.tri(col,a,b,c);this.tri(col,c,d,a)}
 join(a:V[],b:V[],col:string|((i:number)=>string)){
   for(let i=0;i<a.length;i++){
     const k=(i+1)%a.length
     this.quad(typeof col==='string'?col:col(i),a[i],a[k],b[k],b[i])
   }
 }
 cylinder(a:V,b:V,r:number,col:string,steps=40,r2=r){
   const d=unit(sub(b,a))
   if(len(d)<.99||r<=0)return
   const n=wall(d),w=cross(d,n)
   const radial=Array.from({length:steps},(_,i)=>add(mul(n,cos(360*i/steps)),mul(w,sin(360*i/steps))))
   const p=radial.map(x=>add(a,mul(x,r))),q=radial.map(x=>add(b,mul(x,r2)))
   this.join(p,q,col)
   for(let i=0;i<steps;i++){
     const k=(i+1)%steps
     this.tri(col,p[k],p[i],a);this.tri(col,q[i],q[k],b)
   }
 }
 parts():Chunk[]{return [...this.triangles].map<Chunk>(([key,items])=>{
   const i=key.lastIndexOf('|')
   return {data:new Float32Array(items),shift:O,ink:RGB(key.slice(i+1)),...(i<0?{}:{component:key.slice(0,i)})}
 }).concat(this.surfaces)}
}
export const tubeDir=(tube:TubeModel,i:number)=>{
 const u=tube.stations
 return unit(sub(u[Math.min(u.length-1,i+1)].p,u[Math.max(0,i-1)].p))
}
export function section(tube:TubeModel,at:number){
 const stations=tube.stations
 let i=stations.findIndex(s=>s.d>=at)
 if(i<0)i=stations.length-1
 i=Math.max(1,i)
 const a=stations[i-1],b=stations[i],t=clamp((at-a.d)/Math.max(b.d-a.d,1e-8),0,1)
 const u=unit(sub(b.p,a.p))
 const center=add(mid(a.p,b.p,t),mul(u,at-clamp(at,a.d,b.d)))
 const axis=unit(mid(tubeDir(tube,i-1),tubeDir(tube,i),t))
 const n=tube.forkAngle&&tube.id.startsWith('fc')?unit(reject(pt(-cos(tube.forkAngle),sin(tube.forkAngle)),axis)):
    tube.forkAngle&&tube.id.startsWith('fb')&&len(perp(axis))<1e-7?pt(-sin(tube.forkAngle),-cos(tube.forkAngle)):faceNormal(tube.id,axis)
 const w=cross(axis,n)
 const shape=mixCross(a,b,t)
 return {at,center,axis,n,w,h:shape.h,b:shape.w,shape}
}
// Axis always follows raw A → B. Depth is positive into the tube, while
// both radial planes keep the same sense when the active end changes.
export function skinPoint(base:ReturnType<typeof section>,edge:Pattern|Rim|undefined,endB:boolean,i:number,n:number){
 const angle=i*360/n,c=cos(angle),s=sin(angle)
 const offset=!edge?0:'depths' in edge?edge.depths[Math.round(i*(edge.depths.length-1)/n)]:edge.points[Math.round(i*(edge.points.length-1)/n)][1]
 const distance=endB?-offset:offset
 const center=add(base.center,mul(base.axis,distance))
 const u=base.h/2+(edge?.stock.heightRate||0)*offset,v=base.b/2+(edge?.stock.widthRate||0)*offset
 const box=formed(base.shape)
 const [x,y]=box?crossPoint(base.shape,c,s):[u*c,v*s]
 const face=add(center,add(mul(base.n,x),mul(base.w,y)))
 return {face,center,box,c,s,u,v,distance}
}
export function member(shell:Shell,scene:Scene,id:string,options:{
  move?:(p:V)=>V,patterns?:Pattern[],paint?:boolean,decal?:Texture,fitted?:boolean,tone?:string,mark?:boolean,low?:boolean,wall?:boolean,cutaway?:boolean,start?:number,end?:number
}={}){
 const tube=scene.s.tubes[id]
 const t=profile(scene.doc.design,id)
 const cuts=ends(tube,options.patterns||[])
 // A local section ends in a square display cut. Do not pull the mesh
 // back to the other end just because both patterns were supplied.
 const a=(options.start??0)>0?undefined:cuts.a??(options.fitted?tube.rimA:undefined)
 const b=(options.end??tube.length)<tube.length?undefined:cuts.b??(options.fitted?tube.rimB:undefined)
 const tone=options.tone||color.aluminum
 const atA=options.start??0,atB=options.end??tube.length
 const inner=options.wall!==false
 const compactRim=(a&&'depths' in a)||(b&&'depths' in b)
 const n=compactRim&&!options.low?144:tube.stations.some(formed)?(options.low?144:240):(options.low?72:180)
 const highA=a?.hi??atA,lowB=tube.length-(b?.hi??tube.length-atB)
 if(atB-atA<.0001||highA>=lowB)return
 const step=360/n
 const style=scene.doc.style,badge=id==='ht',art=badge?style.badgeArt:style.decalArt
 const size=options.decal?.transferSize
 const height=size?.h??(badge?style.badgeHeight:style.decalHeight),turn=badge?style.badgeAngle:id==='tt'?0:style.decalAngle
 const width=size?.w??(art?height*art.view[2]/art.view[3]:0)
 // HT runs bottom to top. In front view, drive is on the viewer's left.
 // Wrap the chosen half of the section, with the seam outside the artwork.
 const startIndex=!badge||style.badgeFace==='drive'?0:style.badgeFace==='left'?n/2:n/4
 const transfer=options.decal&&width>0&&height>0?{
    runs:new Map<string,{shell:Shell,uv:number[]}>(),texture:options.decal,
    center:tube.length*(badge?100-style.badgeAt:id==='tt'?style.topAt:style.decalOffset)/100,
    h:height,w:width,c:cos(turn),s:sin(turn)
 }:null
 const create=(d:number,p?:Pattern|Rim,endB=false)=>{
    const base=section(tube,d)
    const outer:V[]=[],inside:V[]=[]
    const radius:V[]=[],run:number[]=[],across:number[]=[],uv:number[][]=[]
    for(let i=0;i<n;i++){
       const {face,center,box,c,s,u,v,distance}=skinPoint(base,p,endB,i,n)
       outer.push(face)
       if(transfer){
          radius.push(sub(face,center))
          run.push(d+distance-transfer.center)
          across.push(i?across[i-1]+dist(radius[i-1],radius[i]):0)
       }
       if(inner){
         const g=gauge(t,tube,d+distance)
         if(box){
            const [x,y]=crossPoint(base.shape,c,s,g)
            inside.push(add(center,add(mul(base.n,x),mul(base.w,y))))
         }else{
            const normal=unit(add(mul(base.n,c/u),mul(base.w,s/v)))
            inside.push(sub(face,mul(normal,g)))
         }
       }
    }
    if(transfer){
       // Keep a separate UV for the last vertex when the selected face
       // crosses the end of a ring. Use actual arc lengths on each station.
       across[n]=across[n-1]+dist(radius[n-1],radius[0])
       run[n]=run[0]
       for(let i=startIndex;i<=startIndex+n/2;i++){
          const arc=across[i]-across[startIndex+n/4]
          const x=badge?arc:run[i],y=badge?run[i]:-arc,{c,s,w,h}=transfer
          uv[i]=[.5+(x*c+y*s)/w,.5-(y*c-x*s)/h]
       }
    }
    return options.move?{outer:outer.map(options.move),inside:inside.map(options.move),uv}:{outer,inside,uv}
 }
 const start=create(atA,a),finish=create(atB,b,true)
 const join=(a:V[],b:V[],c:string|((i:number)=>string))=>{
    if(!options.cutaway){shell.join(a,b,c);return}
    for(let i=n/2;i<n;i++){
      const j=(i+1)%n
      shell.quad(typeof c==='string'?c:c(i),a[i],a[j],b[j],b[i])
    }
 }
 if(inner){join(start.inside,start.outer,color.edge);join(finish.outer,finish.inside,color.edge)}
 const finishPlan=options.paint&&finishTube(id)?paintLayers(tube,style,true):undefined
 const all:number[]=finishPlan?[...finishPlan.stations]:[]
 let previous=highA
 tube.stations.forEach((s,i)=>{
   if(s.d<=highA+1e-4||s.d>=lowB-1e-4)return
   const changing=i>0&&i<tube.stations.length-1&&dist(tubeDir(tube,i-1),tubeDir(tube,i+1))>.00001
   const tapered=i>0&&i<tube.stations.length-1&&(['h','w','flatH','flatW'] as const).some(key=>{
     const a=tube.stations[i-1],b=tube.stations[i+1],f=(s.d-a.d)/(b.d-a.d)
     return Math.abs((s[key]||0)-(a[key]||0)*(1-f)-(b[key]||0)*f)>.00001
   })
   if(changing||tapered||s.d-previous>(options.low?70:32)){all.push(s.d);previous=s.d}
 })
 const space=lowB-highA
 const band=clamp(space*.029,1.2,5)
 const stripe=(i:number)=>{
    if(!options.mark)return tone
    const a=(i+.5)*step
    if(a<5||a>355)return color.blue
    if(Math.abs(Math.abs(a-90)-7)<3.3)return color.orange
    return tone
 }
 // A narrow marker by end A and a pair by B stay clear of both fishmouths.
 const marks=space>12&&options.mark?[[highA+band,highA+band*2],[lowB-band*2,lowB-band],[lowB-band*4,lowB-band*3]]:[]
 for(const ab of marks)all.push(...ab)
 let old=start,from=highA
 const link=(next:ReturnType<typeof create>,at:number)=>{
   const inside=(at+from)/2
   const coating=finishPlan?.at(inside)??tone
   const band=marks.some(([x,y])=>inside>x&&inside<y)
   if(transfer){
      let run=transfer.runs.get(coating)
      if(!run){run={shell:new Shell(),uv:[]};transfer.runs.set(coating,run)}
      for(let i=0;i<n;i++){
         const j=(i+1)%n,near=i>=startIndex&&i<startIndex+n/2
         const target=near?run.shell:shell
         target.quad(coating,old.outer[i],old.outer[j],next.outer[j],next.outer[i])
         if(near)run.uv.push(...old.uv[i],...old.uv[i+1],...next.uv[i+1],...next.uv[i+1],...next.uv[i],...old.uv[i])
      }
   }else join(old.outer,next.outer,finishPlan?coating:i=>{const c=stripe(i);return band&&c===tone?color.band:c})
   if(inner){
     join(next.inside,old.inside,color.inside)
     if(options.cutaway){
       shell.quad(color.edge,next.outer[0],old.outer[0],old.inside[0],next.inside[0])
       shell.quad(color.edge,old.outer[n/2],next.outer[n/2],next.inside[n/2],old.inside[n/2])
     }
   }
   old=next;from=at
 }
 for(const at of all.sort((x,y)=>x-y)){
   if(at>from+.0001&&at<lowB-.0001)link(create(at),at)
 }
 link(finish,lowB)
 if(transfer)for(const run of transfer.runs.values())shell.surface({...run.shell.parts()[0],art:{texture:transfer.texture,uv:new Float32Array(run.uv)}})
}

