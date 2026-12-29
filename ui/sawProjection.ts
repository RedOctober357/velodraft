import type {Pattern,Setup} from './types'
import {crossPoint,patternCross} from './sections'
import {cos,sin,fmt} from './math'
import {hasCutter,wrap} from './shop'

export type CutPoint={x:number,y:number,z:number,up:number,d:number,index:number,cut:boolean}
export type SawView={near:CutPoint[],far:CutPoint[],outline:CutPoint[],angle:number,radius:number,
 axis:number,stockRadius:number,top:CutPoint,bottom:CutPoint,partial:boolean,slope:number}

// The free stock points right. Positive up is the upper normal to the
// straight, positive Z is toward the operator (3 o'clock from the saw).
// The two marks supply the actual installed end basis, including a B flip.
export function localSection(p:Pattern,s:Setup,theta:number){
 const a=cos(theta),b=sin(theta),ac=a*cos(s.stripe),as=a*sin(s.stripe),bc=b*cos(s.drive),bs=b*sin(s.drive)
 const [h,w]=crossPoint(patternCross(p),a,b)
 return {
  up:h*cos(s.stripe)+w*cos(s.drive),z:h*sin(s.stripe)+w*sin(s.drive),
  du:p.stock.heightRate*ac+p.stock.widthRate*bc,dz:p.stock.heightRate*as+p.stock.widthRate*bs
 }
}
export function sawProjection(p:Pattern,s:Setup):SawView|undefined{
 if(!hasCutter(p,s)||p.points.length<5)return
 const diameter=s.holeSaw?.kind==='exact'?s.holeSaw.diameter:p.trial?.diameter
 if(!diameter||diameter<=0)return
 const angle=(s.rise?1:-1)*s.tilt,c=cos(angle),u=sin(angle),radius=diameter/2
 const size=p.points.length-1,outline:CutPoint[]=[]
 const pass=p.setups.indexOf(s)
 const secondary=pass>0
 let top=0,bottom=0,partial=false
 for(let i=0;i<size;i++){
   const section=localSection(p,s,360*i/size)
   const {up,z,du,dz}=section
   // For the generator at this angle the cutter axis is vertical, at
   // x=0 and z=offset. Intersect x(d)^2 + (z(d)-offset)^2 = radius^2.
   const ax=c-u*du,bx=-s.along*c-u*up,bz=z-s.offset
   const A=ax*ax+dz*dz,B=ax*bx+dz*bz,D=radius*radius*A-(ax*bz-dz*bx)**2
   const hit=A>1e-12&&D>=-1e-7
   const cut=hit&&(!secondary||p.source[i]===pass)
   if(!cut)partial=true
   // Where only another pass reaches this generator, show its contour
   // separately. A relief pass cannot put material back after pass one.
   const d=cut?(-B+Math.sqrt(Math.max(0,D)))/A:p.points[i][1]
   const h=up+du*d
   const point={x:(d-s.along)*c-h*u,y:(d-s.along)*u+h*c,z:z+d*dz,up:h,d,index:i,cut}
   if(![point.x,point.y,point.z,d].every(Number.isFinite))return
   outline.push(point)
   if(h>outline[top].up)top=i
   if(h<outline[bottom].up)bottom=i
 }
 if(top===bottom||!outline.some(p=>p.cut))return
 const arc=(dir:number)=>{
   const edge=[outline[top]]
   for(let i=(top+dir+size)%size;i!==bottom;i=(i+dir+size)%size)edge.push(outline[i])
   edge.push(outline[bottom])
   return edge
 }
 const left=arc(1),right=arc(-1)
 const depth=(rim:CutPoint[])=>rim.reduce((sum,q)=>sum+q.z,0)/rim.length
 const [near,far]=depth(left)>depth(right)?[left,right]:[right,left]
 const stockRadius=Math.max(Math.abs(outline[top].up),Math.abs(outline[bottom].up),1)
 return {near,far,outline,angle,radius,axis:s.along,stockRadius,top:outline[top],bottom:outline[bottom],partial,slope:u}
}

export function stripePosition(deg:number){
 const n=wrap(deg),i=Math.round(n/90),delta=n-i*90
 const sides=['top','you','table','away']
 if(Math.abs(delta)<.005)return ['On top','Facing you','Toward table','Away from you'][i%4]
 const origin=['top','near side','table','away side'][i%4]
 const next=sides[(i+(delta>0?1:3))%4]
 return fmt(Math.abs(delta),2)+'° from '+origin+(next==='away'?' away from you':' toward '+next)
}
export function highLow(view:SawView){
 const gap=view.top.d-view.bottom.d
 if(Math.abs(gap)<.005)return 'Top and bottom even'
 return (gap<0?'Top':'Bottom')+' projects '+fmt(Math.abs(gap),2)+' mm farther'
}

// On a centered cutter two lips often project equally far. Keep both
// directions so a harmless tie cannot masquerade as a clocking cue.
export function finishedTips(p:Pattern,s:Setup){
 const n=p.points.length-1,found:number[]=[]
 if(!p.issue)for(let i=0;i<n;i++){
  const d=p.points[i][1]
  if(Math.abs(d-p.lo)>1e-6||d>p.points[(i+n-1)%n][1]||d>p.points[(i+1)%n][1])continue
  const {up,z}=localSection(p,s,i*360/n)
  const angle=wrap(Math.atan2(z,up)*180/Math.PI)
  if(!found.some(v=>Math.abs(wrap(angle-v+180)-180)<1))found.push(angle)
 }
 return found.length<=4?found.sort((a,b)=>a-b):[]
}
export function tipLabels(angles:number[]){
 if(angles.length===1)return stripePosition(angles[0])
 if(!angles.length)return 'Even rim'
 if(angles.length===2&&Math.abs(angles[0]+angles[1]-360)<.01){
   const v=90-angles[0]
   return Math.abs(v)<.005?'Both sides · level':'Both sides · '+fmt(Math.abs(v),1)+'° '+(v>0?'up':'down')
 }
 return 'Multiple tips'
}
