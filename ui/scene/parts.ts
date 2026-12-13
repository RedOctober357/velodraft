import {forkLeg} from '../forkParts'
import {transmission} from '../chain'
import {Scene,V} from '../types'
import {pt,add,sub,mul,mid,unit,dot,len,dist,cos,sin,vec,rot,off,clamp,along,O} from '../math'
import {Shell,X,Y,Z,cross,reject,color} from './model'

const axis=(p:V,dir:V,d:number)=>add(p,mul(dir,d))
export type Transform=(v:V)=>V
export const identity:Transform=p=>p
export const swivel=(anchor:V,n:V,a:number):Transform=>{
 const c=cos(a),s=sin(a),u=unit(n)
 return p=>{
   const v=sub(p,anchor)
   return add(anchor,add(mul(v,c),add(mul(cross(u,v),s),mul(u,(1-c)*dot(u,v)))))
 }
}
// Sweep a closed meridian around the lateral axle. Input radii and offsets
// are real distances in the frame coordinates. Entries go from outside to
// inside on the non-drive side, returning on the drive side.
type Step=[number,number,string?]
export function revolved(shell:Shell,center:V,section:Step[],tone:string,transform:Transform=identity,count=112){
 const radial=Array.from({length:count},(_,i)=>vec(360*i/count))
 const ring=(k:number)=>{
    const [r,z]=section[k]
    return radial.map(p=>transform(add(center,pt(p.x*r,p.y*r,z))))
 }
 let last=ring(0)
 for(let i=1;i<=section.length;i++){
   const current=ring(i%section.length)
   shell.join(current,last,section[i-1][2]||tone)
   last=current
 }
}
export function annulus(shell:Shell,c:V,r:number,inner:number,z:number,t:number,tone:string,transform=identity,n=80){
 if(r<=0||t<=0)return
 const u=z-t/2,v=z+t/2,a=clamp(inner,0,r-.01)
 revolved(shell,c,[[r,u],[a,u],[a,v],[r,v]],tone,transform,n)
}
type Joint=[V,number]
function pipe(s:Shell,points:Joint[],tone:string,steps=20){
 let prev:V[]|undefined,normal=Y
 points.forEach(([p,r],i)=>{
   const dir=unit(sub(points[Math.min(i+1,points.length-1)][0],points[Math.max(i-1,0)][0]))
   if(Math.abs(dot(normal,dir))>.96)normal=Math.abs(dot(Z,dir))<.96?Z:X
   normal=unit(reject(normal,dir))
   const lateral=cross(dir,normal)
   const ring=Array.from({length:steps},(_,k)=>add(p,add(mul(normal,r*cos(360*k/steps)),mul(lateral,r*sin(360*k/steps)))))
   if(prev)s.join(prev,ring,tone)
   if(!i||i===points.length-1){
    for(let j=0;j<steps;j++){
      const a=ring[j],b=ring[(j+1)%steps]
      if(i)s.tri(tone,a,b,p);else s.tri(tone,b,a,p)
    }
   }
   prev=ring
 })
}
export function wheel(shell:Shell,scene:Scene,front:boolean,hub:V,move:Transform,showTire:boolean,showDrive:boolean,spokes:boolean){
 const {g}=scene.doc.design,p=scene.doc.style
 const radius=(front?g.frontDia:g.rearDia)/2,bsd=(front?g.frontBsd:g.rearBsd)/2
 const thickness=clamp(front?g.frontRim:g.rearRim,2,bsd*.65)
 const half=(front?g.frontRimWidth:g.rearRimWidth)/2
 const casing=(front?g.frontTire:g.rearTire)/2
 const rad=front?g.frontAxle/2:g.rearAxle/2,span=(front?g.frontHub:g.hubWidth)/2
 if(showTire){
   const tire:Step[]=Array.from({length:32},(_,i)=>{
     const a=i*360/32,side=Math.abs(sin(a))
     return [radius-casing+casing*cos(a),-casing*sin(a),side>.76?p.sidewall:p.tire]
   })
   revolved(shell,hub,tire,p.tire,move,176)
   const w=half+1.2
   revolved(shell,hub,[[bsd+3,-w],[bsd+3-thickness*.48,-w],[bsd+3-thickness,-w*.58],[bsd+3-thickness,w*.58],[bsd+3-thickness*.48,w],[bsd+3,w]],p.rim,move,152)
 }
 const c=(z:number)=>move(off(hub,0,0,z))
 shell.cylinder(c(-span-3),c(span+3),rad,p.silver,28)
 shell.cylinder(c(-span),c(span),rad+3,color.dark,28)
 const fd=front?g.frontFd:g.rearFd,fn=front?g.frontFn:g.rearFn
 const pn=front?g.frontPn:g.rearPn,pd=front?g.frontPd:g.rearPd
 const offset=front?g.frontRimOffset:g.rearRimOffset
 const count=clamp(Math.round(front?g.frontSpokes:g.rearSpokes),4,144)
 for(const side of [1,-1]){
   const f=side>0?fd:-fn,pcd=(side>0?pd:pn)/2
   shell.cylinder(c(f-1.55),c(f+1.55),pcd+2,color.dark,32)
   shell.cylinder(c(f),c(f-side*8),pcd+1,color.band,24,rad+7)
   if(!spokes||!showTire)continue
   const pace=scene.s.m[(front?'front':'rear')+'Lace'+(side>0?'DS':'ND')]
   for(let i=side>0?0:1;i<count;i+=2){
     const angle=360*i/count
     const spoke=(r:number,deg:number,z:number)=>move(off(hub,r*cos(deg),r*sin(deg),z))
     shell.cylinder(spoke(pcd,angle+(i%4<2?pace:-pace),f),spoke(bsd+4-thickness,angle,offset),.93,p.spoke,6)
   }
 }
 if(showDrive&&g.brakes==='disc'){
   const friction=(front?g.frontRotor:g.rearRotor)/2,z=-span+g.rotorOffset
   annulus(shell,hub,friction,friction-11,z,g.rotorThick,p.silver,move)
   annulus(shell,hub,21,10,z,2.7,color.steel,move,36)
   for(let i=0;i<6;i++){
    const a=i*60
    const end=(r:number,deg:number)=>move(off(hub,r*cos(deg),r*sin(deg),z))
    shell.cylinder(end(19,a),end(friction-9,a+21),2.5,color.steel,7)
   }
 }
}
export function crankset(shell:Shell,scene:Scene,angle:number){
 const {g}=scene.doc.design,{p,m}=scene.s
 const axis=(v:V,z:number)=>off(v,0,0,z)
 const q=g.qFactor/2
 shell.cylinder(axis(O,-q+2),axis(O,q-2),g.spindle/2,color.steel,28)
 for(const c of scene.s.gaps.filter(k=>k.kind==='ring')){
   const center=c.face+c.thickness/2
   annulus(shell,O,c.high,c.low,center,c.thickness,color.dark)
   for(let i=0;i<4;i++)shell.cylinder(axis(vec(angle+i*90,10),center),axis(vec(angle+i*90+15,c.low+1),center),5,color.band,8)
 }
 for(const sign of [-1,1]){
    const v=vec(angle+(sign===1?0:180),g.crank)
    const arm=(f:number,z:number)=>axis(mul(v,f),z*sign)
    const thick=g.crankThick
    const z=q-thick/2
    const side=unit(pt(-v.y,v.x))
    let last:V[]|undefined
    for(const [u,w] of [[0,17],[.2,16],[.7,11],[1,13]]){
      const ring=Array.from({length:16},(_,i)=>{
        const a=360*i/16,e=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),.48)
        return add(arm(u,z+e(sin(a))*thick/2),mul(side,w*e(cos(a))))
      })
      if(last)shell.join(last,ring,'#263341')
      last=ring
    }
    for(let i=1;i<Math.min(15,g.pedalHoles);i++){
      const u=1-i*g.holeStep/Math.max(1,g.crank)
      if(u>.1)shell.cylinder(arm(u,q),arm(u,q+1),4.5,color.steel,12)
    }
    shell.cylinder(arm(0,q-thick),arm(0,q),18,color.dark)
    shell.cylinder(arm(0,q),arm(0,q+1.2),10,color.steel)
    shell.cylinder(arm(1,q-thick),arm(1,q),13,color.dark)
    shell.cylinder(arm(1,q),arm(1,q+g.pedalWidth),5.8,color.steel)
    const centre=arm(1,q+g.pedalWidth/2+4),k=g.pedalWidth*.45
    for(const z of [-k,0,k])shell.cylinder(off(centre,-41,0,z),off(centre,41,0,z),6,color.dark,6)
    for(const x of [-41,41])shell.cylinder(off(centre,x,0,-k),off(centre,x,0,k),6,color.band,6)
 }
 const chain=transmission(g,scene.s)
 const {c1,c2,stack,belt,guideRadius,route}=chain
 shell.cylinder(axis(p.rear,g.rearFd),axis(p.rear,stack[0].z+1),12.5,color.steel,24)
 for(const [i,{r,z}] of stack.entries()){
   const outer=r+2,inner=Math.max(outer-7,9)
   annulus(shell,p.rear,outer,inner,z,belt?9:1.75,i%3===0?color.steel:color.band,identity,48)
   if(i%3===0||i===stack.length-1){
     for(let k=0;k<5;k++){
       const end=(rad:number,a:number)=>axis(add(p.rear,vec(k*72+a,rad)),z)
       shell.cylinder(end(11,0),end(inner+1,15),3,color.band,6)
     }
   }
 }
 if(chain.geared){
   const post=axis(p.rear,g.hubWidth/2+8),knuckle=off(post,-15,-42)
   shell.cylinder(post,knuckle,7,color.dark,16)
   shell.cylinder(knuckle,axis(c1,9),11,color.band,16)
   shell.cylinder(off(knuckle,-18,-10,-5),off(knuckle,18,6,-5),14,color.dark,16)
   for(const pulley of [c1,c2]){
     shell.cylinder(axis(pulley,-2),axis(pulley,2),guideRadius,color.dark,24)
     shell.cylinder(axis(pulley,-9),axis(pulley,9),6,color.steel,12)
   }
   for(const side of [-6,6])shell.cylinder(axis(c1,side),axis(c2,side),5.5,color.band,8)
 }
 const path=route.flat()
 let next=2
 for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    const run=dist(a,b)
    shell.cylinder(a,b,g.driveWidth/2,belt?color.dark:'#77899B',8)
    if(belt)continue
    for(;next<run;next+=Math.max(5,g.chainPitch)){
      const q=mid(a,b,next/run)
      shell.cylinder(axis(q,-3.9),axis(q,3.9),2.3,'#C5D0D8',6)
    }
    next-=run
 }
}
export function steer(scene:Scene,travel:number,angle:number){
 const {g}=scene.doc.design,{p}=scene.s
 const tangent=pt(-cos(g.headAngle),sin(g.headAngle))
 const front=axis(p.front,tangent,g.forkType==='suspension'?travel-g.sag:0)
 return {front,tangent,move:swivel(p.crown,tangent,-angle)}
}
export function fork(shell:Shell,scene:Scene,travel:number,angle:number){
 const {g}=scene.doc.design,k=scene.doc.style,{p,m}=scene.s
 const {front,move,tangent}=steer(scene,travel,angle)
 const half=(g.forkHub||g.frontHub)/2+8
 const upper=axis(p.crown,tangent,-g.crownDepth/2)
 shell.cylinder(move(p.crown),move(p.steerTop),g.steerer/2,k.silver)
 const susp=g.forkType==='suspension',l=m.forkAxial-travel
 const offset=pt(sin(g.headAngle),cos(g.headAngle))
 const {inverse,reverse,dual,gold,silver,line,crown,wiper:t,r,u}=forkLeg(g,l)
 const at=(x:number,y:number,z:number)=>move(off(axis(axis(p.crown,tangent,-x),offset,y),0,0,z))
 const stack=m.headLength+g.upperStack+g.lowerStack
 const finish=gold?'#d79b3c':silver?'#aab4be':'#38404b'
 const cap='#1f242b',lug=inverse?cap:k.fork
 for(const sign of [-1,1]){
  const z=half*sign
  const shifted=(a:V,z:number)=>move(off(a,0,0,z*sign))
  const leg=shifted(front,half),atLeg=(x:number,y=0)=>at(x,line+y,z)
  const band=(x:number,x2:number,radius:number,tone:string)=>shell.cylinder(atLeg(x),atLeg(x2),radius,tone,30)
  if(susp){
   const bridge=(x:number)=>{
     pipe(shell,[[at(x+11,0,0),17],[at(x+10,line*.65,z*.6),13],[atLeg(x+14),13]],cap,24)
   }
   bridge(dual?2:crown*.28)
   band(dual?-stack-14:0,l-6,u,finish)
   if(dual){
     bridge(-stack-16)
     band(-stack-17,-stack+2,r+2,cap)
     band(-stack+30,-stack+43,u+2,cap)
   }
   const top=dual?-stack-22:Math.max(0,crown-41)
   band(dual?0:top,crown,u+4,cap)
   band(top-5,top,u-3,'#2566a1')
   if(inverse){
     band(crown-8,t,r,k.fork)
     band(t-10,t+4,r+1.4,cap)
     band(crown+40,crown+46,r+.75,cap)
     shell.cylinder(atLeg(l-220,u+1),atLeg(l-12,u+1),8,cap,18)
     band(l-28,l+10,r,lug)
   }else{
     shell.cylinder(atLeg(t),atLeg(l+9),r,k.fork,32,reverse?r-6:r-1.2)
     band(t-6,t+3,r+.7,cap)
     band(t+3,t+16,r+1,k.fork)
     band(l+9,l+29,9,cap)
     for(let i=0;i<3;i++)band(t+78+i*8,t+82+i*8,r+.3,reverse?'#414c55':gold?'#513625':k.ink)
   }
   pipe(shell,[[atLeg(l-24),u-2],[atLeg(l-4),u],[leg,14]],lug,20)
  }else{
   pipe(shell,[[leg,8],[shifted(mid(front,p.crown,.22),half+4),11],[shifted(mid(front,p.crown,.84),half),16],[shifted(upper,half*.45),16],[move(upper),14]],k.fork)
  }
  shell.cylinder(shifted(front,half-8),shifted(front,half+9),g.frontAxle/2+5,lug,20)
  shell.cylinder(shifted(front,half+9),shifted(front,half+11),g.frontAxle/2,'#363a42',18)
 }
 if(susp&&!inverse){
   const arch:Joint[]=[]
   const center=l-Math.max(g.frontDia/2+20,g.forkMaxDiameter/2+12)
   for(let i=0;i<=18;i++){
     const a=180*i/18,z=half*cos(a),rise=sin(a)
     const x=t+19+(center-t-19)*rise
     arch.push([at(x,line+(reverse?-1:1)*rise*(r+31),z),9.6+3*Math.abs(cos(a))])
   }
   pipe(shell,arch,k.fork,16)
 }
 for(const [a,b] of [[p.crown,p.htBottom],[p.htTop,p.stemBase]]){
   shell.cylinder(a,b,g.steerer*.67,k.accent)
 }
}
export function controls(shell:Shell,scene:Scene,angle:number){
 const {g}=scene.doc.design,k=scene.doc.style,{p}=scene.s
 const {move,tangent}=steer(scene,0,angle)
 const at=(p:V,d:number)=>move(off(p,0,0,d))
 shell.cylinder(move(p.stemBase),move(p.bar),Math.min(17,g.barClamp/2),k.bar,24)
 shell.cylinder(axis(p.stemBase,tangent,-15),axis(p.stemBase,tangent,15),g.steerer/2+5,k.bar)
 shell.cylinder(at(p.bar,-g.stemFace/2),at(p.bar,g.stemFace/2),g.barClamp/2+3,k.accent)
 const W=g.barWidth/2
 for(const sign of [-1,1]){
   const b=(v:V,x:number)=>at(v,x*sign)
   const r=g.barClamp/2
   if(g.barStyle==='flat'||g.barStyle==='bmx'){
    const z=clamp(g.barStraight,20,W*.6),e=b(p.barEnd,W),grip=b(p.hands,W-g.gripWidth/2)
    const a=b(p.bar,0),start=b(p.bar,z*.67)
    const corner=mid(b(p.bar,z),grip,.28)
    const mount=b(p.bar,W-g.gripWidth)
    const drop=sub(e,grip)
    const joint=sub(grip,drop)
    pipe(shell,[[a,r],[start,r],[mid(start,corner,.2),r*.98],[mid(start,corner,.62),r*.88],[corner,12.6],[joint,11.1],[e,11.1]],k.bar)
    shell.cylinder(joint,e,15.1,k.tape,22)
    shell.cylinder(e,add(e,mul(unit(drop),3)),15.35,k.accent,22)
   }else{
    const path:Joint[]=[[b(p.bar,0),r],[b(p.bar,W*.7),12]]
    const end=(x:number,y:number)=>b(add(p.bar,rot(pt(x,y),g.barAngle)),W)
    path.push([end(13,0),11.9],[end(g.barReach*.68,0),12.3],[end(g.barReach,-g.barDrop*.22),13],[end(g.barReach,-g.barDrop*.56),13],[end(g.barReach*.66,-g.barDrop*.88),13],[end(-20,-g.barDrop),13])
    pipe(shell,path,k.bar)
   }
 }
 const s=unit(sub(p.post,p.stTop))
 shell.cylinder(p.stTop,p.post,g.postDia/2-1.6,k.post,30)
 if(g.postType==='dropper'){
   shell.cylinder(p.stTop,p.dropCollar,g.postDia/2,k.post)
   shell.cylinder(p.dropCollar,add(p.dropCollar,mul(s,11)),g.postDia*.63,k.accent)
 }
 shell.cylinder(off(p.clamp,0,0,-22),off(p.clamp,0,0,22),10,color.steel)
 const profile=(u:number,y:number)=>add(p.saddleBase,rot(pt(g.saddleLength*u,y),g.saddleTilt))
 for(const d of [-20,20]){
    const rail=(v:V)=>off(v,0,0,d)
    const onRail=(x:number)=>add(p.clamp,rot(pt(x,0),g.saddleRails?g.saddleTilt+g.saddleRailAngle:0))
    pipe(shell,[[rail(profile(-.27,-9)),3.5],[rail(onRail(-25)),3.5],[rail(onRail(25)),3.5],[rail(profile(.28,-11)),3.5]],k.silver,10)
 }
 const shapes=[[-.47,6,20],[-.38,1,62],[-.2,0,71],[0,0,49],[.16,0,23],[.48,-2,18],[.53,-4,8]]
 let previous:V[]|undefined
 for(const [x,y,w] of shapes){
    const a=Array.from({length:32},(_,i)=>off(profile(x,y-9+10*cos(i*11.25)),0,0,w*sin(i*11.25)))
    if(previous)shell.join(previous,a,k.saddle)
    if(!previous||x===shapes.at(-1)![0]){
      const tip=profile(x,y-9)
      for(let i=0;i<32;i++)shell.tri(k.saddle,tip,a[i],a[(i+1)%32])
    }
    previous=a
 }
}

