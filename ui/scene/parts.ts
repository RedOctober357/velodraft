import {brakeDepth,caliper,gripMount,hoodMount} from '../cables/anchors'
import {deck} from '../saddleShape'
import {seatCollar} from '../seatCollar'
import {stemShape} from '../stemShape'
import {forkLeg} from '../forkParts'
import {tensionParts,armStyle,armPaint} from '../driveParts'
import {transmission} from '../chain'
import {Scene,V} from '../types'
import {pt,shade,add,sub,mul,mid,unit,dot,len,dist,cos,sin,vec,rot,off,polar,clamp,along,O} from '../math'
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
export function pipe(s:Shell,points:Joint[],tone:string,steps=20){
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
 const wheelName=front?'Front wheel / ':'Rear wheel / '
 if(showTire){
   shell.part(wheelName+'Tire')
   const tire:Step[]=Array.from({length:32},(_,i)=>{
     const a=i*360/32,side=Math.abs(sin(a))
     return [radius-casing+casing*cos(a),-casing*sin(a),side>.76?p.sidewall:p.tire]
   })
   revolved(shell,hub,tire,p.tire,move,176)
   shell.part(wheelName+'Rim')
   const w=half+1.2
   revolved(shell,hub,[[bsd+3,-w],[bsd+3-thickness*.48,-w],[bsd+3-thickness,-w*.58],[bsd+3-thickness,w*.58],[bsd+3-thickness*.48,w],[bsd+3,w]],p.rim,move,152)
 }
 shell.part(wheelName+'Hub')
 const c=(z:number)=>move(off(hub,0,0,z))
 shell.cylinder(c(-span-3),c(span+3),rad,p.silver,28)
 shell.cylinder(c(-span),c(span),rad+3,color.dark,28)
 const fd=front?g.frontFd:g.rearFd,fn=front?g.frontFn:g.rearFn
 const pn=front?g.frontPn:g.rearPn,pd=front?g.frontPd:g.rearPd
 const offset=front?g.frontRimOffset:g.rearRimOffset
 const count=clamp(Math.round(front?g.frontSpokes:g.rearSpokes),4,144)
 for(const side of [1,-1]){
   shell.part(wheelName+'Hub')
   const f=side>0?fd:-fn,pcd=(side>0?pd:pn)/2
   shell.cylinder(c(f-1.55),c(f+1.55),pcd+2,color.dark,32)
   shell.cylinder(c(f),c(f-side*8),pcd+1,color.band,24,rad+7)
   if(!spokes||!showTire)continue
   shell.part(wheelName+'Spokes')
   const pace=scene.s.m[(front?'front':'rear')+'Lace'+(side>0?'DS':'ND')]
   for(let i=side>0?0:1;i<count;i+=2){
     const angle=360*i/count
     const spoke=(r:number,deg:number,z:number)=>move(off(hub,r*cos(deg),r*sin(deg),z))
     shell.cylinder(spoke(pcd,angle+(i%4<2?pace:-pace),f),spoke(bsd+4-thickness,angle,offset),.93,p.spoke,6)
   }
 }
 if(showDrive&&g.brakes==='rim'){
   // Schematic pads, arms and bridge. Keep the hose endpoint on the
   // caliper instead of leaving it suspended in the rim or tire.
   shell.part('Brakes / '+(front?'Front':'Rear')+' caliper')
   const brake=caliper(scene,hub,front),reach=Math.max(20,radius-bsd+15),width=-brakeDepth(g,front)
   const point=(x:number,y:number,z:number)=>move(off(add(brake.p,rot(pt(x,y),brake.angle)),0,0,z))
   for(const sign of [-1,1]){
      const pad=sign*(half+4),z=sign*width
      shell.cylinder(point(0,-17,pad),point(0,17,pad),4,color.dark,10)
      shell.cylinder(point(0,0,pad),point(0,0,z),4,color.steel,12)
      pipe(shell,[[point(0,0,z),5],[point(reach*.54,8,z),4],[point(reach,0,z),5]],color.dark,12)
   }
   shell.cylinder(point(reach,0,-width),point(reach,0,width),4.5,color.band,12)
 }
 if(showDrive&&g.brakes==='disc'&&(front?g.frontRotor:g.rearRotor)>0){
   const where=front?'Front':'Rear'
   shell.part('Brakes / '+where+' rotor')
   const friction=(front?g.frontRotor:g.rearRotor)/2,z=-span+g.rotorOffset
   annulus(shell,hub,friction,friction-11,z,g.rotorThick,p.silver,move)
   annulus(shell,hub,21,10,z,2.7,color.steel,move,36)
   for(let i=0;i<6;i++){
    const a=i*60
    const end=(r:number,deg:number)=>move(off(hub,r*cos(deg),r*sin(deg),z))
    shell.cylinder(end(19,a),end(friction-9,a+21),2.5,color.steel,7)
   }
   // Same projected disc and carrier position as the hose drawing.
   shell.part('Brakes / '+where+' caliper')
   const brake=caliper(scene,hub,front)
   const point=(x:number,y:number,d:number)=>move(off(add(brake.p,rot(pt(x,y),brake.angle)),0,0,z+d))
   for(const side of [-1,1]){
     shell.cylinder(point(-17,0,side*8),point(18,0,side*8),8,color.dark,8)
     for(const x of [-16,14])shell.cylinder(point(x,0,side*8),point(x,0,side*16.5),4.7,color.band,12)
   }
   for(const x of [-16,14])shell.cylinder(point(x,11,-9),point(x,11,9),5,color.dark,8)
 }
}
export function crankset(shell:Shell,scene:Scene,angle:number){
 const {g}=scene.doc.design,{p,m}=scene.s
 const axis=(v:V,z:number)=>off(v,0,0,z)
 shell.part('Drivetrain / Spindle')
 const q=g.qFactor/2
 shell.cylinder(axis(O,-q+2),axis(O,q-2),g.spindle/2,color.steel,28)
 const family=armStyle(g)
 const crankPaint=armPaint[family],silver=family==='classic'||family==='xx'||family==='xtr'
 shell.part('Drivetrain / Chainring')
 const azimuth=(a:number,r:number,z:number)=>axis(vec(a+angle,r),z)
 for(const c of scene.s.gaps.filter(k=>k.kind==='ring')){
    const center=c.face+c.thickness/2
    const ringTone=silver?color.steel:color.dark
    const tooth=360/Math.max(5,g.ring)
    const outer=c.index===0&&g.drive!=='belt'
    const branches=g.crankBcd>0?clamp(Math.round(g.crankBolts),3,12):5
    annulus(shell,O,outer?Math.max(c.low+1,c.high-6.7):c.high,c.low,center,c.thickness,ringTone)
    if(outer)for(let i=0;i<Math.round(g.ring);i++){
      const section=(z:number)=>[[0,-7.5],[.23,-.45],[.64,-.45],[.82,-7.5]].map(([phase,dr])=>azimuth((i+phase)*tooth,c.high+dr,z))
      const near=section(center-.9),far=section(center+.9)
      shell.join(near,far,ringTone);shell.quad(ringTone,near[0],near[1],near[2],near[3]);shell.quad(ringTone,far[3],far[2],far[1],far[0])
    }
    for(let i=0;i<branches;i++){
      const theta=i*360/branches+(branches===4?45:0)
      shell.cylinder(azimuth(theta,13,center),azimuth(theta+13,c.low+2,center),5,color.band,8)
      if(c.index===0&&g.crankBcd>0){
        const r=g.crankBcd/2
        shell.cylinder(azimuth(theta,14,center+3),azimuth(theta,r,center+3),7,crankPaint,8)
        shell.cylinder(azimuth(theta,r,center),azimuth(theta,r,center+11),4.7,color.steel,12)
      }
    }
    if(!c.index&&!g.crankBcd){
       annulus(shell,O,26,14,center,6,color.band)
       for(let i=0;i<g.crankBolts;i++){
         const a=i*360/g.crankBolts
         shell.cylinder(azimuth(a,20,center-4),azimuth(a,20,center-3),3,color.steel,6)
       }
    }
    if(!c.index&&g.armGuard)for(const a of [90,270]){
       const shade=family==='xx'?color.steel:color.dark
       const band=(r:number,start:number,end:number,n:number,thick:number)=>{
         for(let i=0;i<n;i++)shell.cylinder(azimuth(a+start+(end-start)*i/n,r,center+4.5),azimuth(a+start+(end-start)*(i+1)/n,r,center+4.5),thick,shade,8)
       }
       band(c.high+2.4,-38,38,18,2.4);band(c.high-11,-36,36,18,3.2)
       for(const deg of [-36,0,36])shell.cylinder(azimuth(a+deg,c.high-11,center+4.5),azimuth(a+deg,c.high+2,center+4.5),3.1,shade,10)
    }
 }
 for(const sign of [-1,1]){
    const hand=sign===1?'Drive':'Non-drive'
    shell.part('Drivetrain / Crank · '+hand)
    const v=vec(angle+(sign===1?0:180),g.crank)
    const arm=(f:number,z:number)=>axis(mul(v,f),z*sign)
    const thick=g.crankThick
    const side=unit(pt(-v.y,v.x))
    const contour=scene.s.gaps.find(c=>c.id===(sign>0?'cs':'csL')&&c.kind==='arm')?.outline
    const inside=(u:number)=>{
      const r=g.crank*u
      const first=contour?.[0]
      const boss=Math.min(q-8,Math.max(g.bbWidth/2+3,sign>0?g.chainLine+3:g.bbWidth/2+12))
      if(!contour||!first)return q-thick
      if(r<first[0])return boss+(first[1]-boss)*(r/Math.max(1,first[0]))
      const j=contour.findIndex(a=>a[0]>r)
      if(j<=0)return contour.at(-1)![1]
      const [a,b]=contour[j-1],[c,d]=contour[j]
      return b+(d-b)*(r-a)/Math.max(.001,c-a)
    }
    const hollow=family==='x0'&&g.crank>110
    const offsets=[0,.14,.19,.22,.32,.42,.48,.58,.77,.9,1,...(contour||[]).map(a=>a[0]/g.crank).filter(q=>q>0&&q<1)]
    const stops=[...new Set(offsets)].sort((a,b)=>a-b)
    for(const rail of hollow?[-1,1]:[0]){
      let last:V[]|undefined
      for(const u of stops){
        const boot=g.armBoot&&u*g.crank>=g.crank+15-g.armBootSpan
        const low=inside(u),hi=Math.max(q-Math.max(0,1-2.5*u)*Math.min(12,Math.max(0,q-low-16)),low+1)
        const slot=hollow?clamp(Math.min((u-.15)/.06,(.5-u)/.12,1),0,1)*9:0
        const w=(family==='classic'?13:family==='fit'?16:family==='road'?24-10*u:19-6*u)+(boot?g.armBoot:0)
        const half=hollow?(w-slot)*.5:w
        const ring=Array.from({length:16},(_,i)=>{
          const a=360*i/16,e=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),.48)
          return add(arm(u,low+(hi-low)*(.5+e(sin(a))*.5)),mul(side,rail*(half+slot)+half*e(cos(a))))
        })
        const paint=boot?'#151b22':family==='xtr'&&u<.32?color.steel:family==='xx'&&u>.48&&u<.77?color.dark:crankPaint
        if(last)shell.join(last,ring,paint)
        last=ring
      }
    }
    for(let i=1;i<Math.min(15,g.pedalHoles);i++){
      const u=1-i*g.holeStep/Math.max(1,g.crank)
      if(u>.1)shell.cylinder(arm(u,q),arm(u,q+1),4.5,color.steel,12)
    }
    shell.cylinder(arm(0,inside(0)),arm(0,q),18,crankPaint)
    shell.cylinder(arm(0,q),arm(0,q+1.2),10,color.steel)
    shell.cylinder(arm(1,inside(1)),arm(1,q),14+g.armBoot,g.armBoot?color.dark:crankPaint)
    shell.part('Drivetrain / Pedal · '+hand)
    shell.cylinder(arm(1,q),arm(1,q+g.pedalWidth),5.8,color.steel)
    const centre=arm(1,q+g.pedalWidth/2+4),k=g.pedalWidth*.45
    for(const z of [-k,0,k])shell.cylinder(off(centre,-41,0,z),off(centre,41,0,z),6,color.dark,6)
    for(const x of [-41,41])shell.cylinder(off(centre,x,0,-k),off(centre,x,0,k),6,color.band,6)
 }
 const chain=transmission(g,scene.s)
 const {c1,c2,stack,belt,guideRadius,route}=chain
 shell.part('Drivetrain / '+(belt?'Rear pulley':'Cassette'))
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
   shell.part('Drivetrain / Derailleur')
   const {pivot,hanger,elbow,full,shield,gx,motor,finish,xx}=tensionParts(g,chain)
   const z=g.hubWidth/2+8
   const mount=pt(hanger.x,hanger.y,z),anchor=pt(elbow.x,elbow.y,z+4)
   const boss=axis(pivot,10)
   if(!full)shell.cylinder(axis(p.rear,z),mount,8,color.dark,18)
   else{
     const inner=axis(p.rear,z-13)
     shell.cylinder(inner,off(anchor,0,0,-18),6,color.dark,16)
     shell.cylinder(off(anchor,0,0,-18),anchor,9,color.band,16)
   }
   for(const side of [-1,1])shell.cylinder(off(mount,side*6,0),off(anchor,side*13,0),6,finish,10)
   shell.cylinder(axis(mount,-5),axis(mount,6),12.5,finish,24)
   shell.cylinder(axis(mount,6),axis(mount,8),8,color.dark,20)
   shell.cylinder(axis(mount,8),axis(mount,9),4,color.steel,6)
   for(const sign of [-1,1]){
      const a=off(anchor,sign*10,-3),b=off(boss,sign*8,0)
      shell.cylinder(a,b,6,finish,10)
      shell.cylinder(mid(a,b,.25),off(mid(a,b,.66),sign*-12,0,0),3.2,color.band,8)
   }
   if(motor){
      const pack=shield?mid(anchor,boss,.54):off(anchor,-12,6,-4)
      const start=off(pack,-10,15),end=off(pack,9,-14)
      shell.cylinder(start,end,shield?14:16,'#191e24',8)
      shell.cylinder(start,off(start,-1,2),11,shield||gx?color.band:'#9e3330',8)
   }else if(g.shiftControl==='mechanical'){
      shell.cylinder(anchor,polar(anchor,167,20),4,color.band,12)
   }
   shell.cylinder(axis(pivot,-9),axis(pivot,21),16.5,color.dark,20)
   shell.cylinder(axis(pivot,21),axis(pivot,24),7.5,color.band,18)
   for(const pulley of [c1,c2]){
     const r=pulley===c1?guideRadius:chain.tensionRadius
     shell.cylinder(axis(pulley,-9),axis(pulley,9),6,color.steel,12)
     if(shield)shell.cylinder(axis(pulley,-2),axis(pulley,2),r,color.dark,24)
     else{
       annulus(shell,pt(pulley.x,pulley.y),r,r-5,pulley.z,4,color.dark,identity,24)
       for(let i=0;i<5;i++)shell.cylinder(pulley,add(pulley,vec(i*72,r-2)),2.8,color.band,6)
     }
     for(const side of [-6,6])shell.cylinder(axis(pulley,side),axis(pivot,side),6,xx&&side>0?color.steel:color.dark,10)
   }
   if(full||shield){
     const dir=Math.atan2(c2.y-pivot.y,c2.x-pivot.x)*180/Math.PI
     const point=(deg:number)=>add(axis(c2,7),vec(dir+deg,chain.tensionRadius+3))
     for(let i=-2;i<3;i++)shell.cylinder(point(33*i),point(33*(i+1)),3.2,xx?color.steel:color.band,8)
     shell.cylinder(axis(c2,7),point(99),3.6,finish,8)
     shell.cylinder(axis(c2,7),point(-66),3.6,finish,8)
   }
 }
 shell.part('Drivetrain / '+(belt?'Belt':'Chain'))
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
 const front=axis(p.front,tangent,g.forkType==='suspension'?travel-(scene.s.motion?0:g.sag):0)
 return {front,tangent,move:swivel(p.crown,tangent,-angle)}
}
export function fork(shell:Shell,scene:Scene,travel:number,angle:number){
 const {g}=scene.doc.design,k=scene.doc.style,{p,m}=scene.s
 const {front,move,tangent}=steer(scene,travel,angle)
 shell.part('Fork / Fork hardware')
 const f=scene.doc.design.forkBuild
 if(f&&scene.s.tubes.fb){
    // The solved skins, including their miters, are drawn in assembly.ts.
    for(const sign of [-1,1]){
      const leg=scene.s.tubes[sign>0?'fb':'fbL']
      const barrel=f.dropout==='barrel',width=barrel?f.bossWidth:Math.max(8,f.outset+6)
      annulus(shell,front,barrel?f.bossDiameter/2:13.5,g.frontAxle/2,(g.frontHub/2+width/2)*sign,width,k.fork,move,48)
      if(!barrel){
        const base=off(front,0,0,leg.a.z)
        shell.cylinder(move(axis(base,unit(sub(leg.a,base)),Math.min(11,dist(leg.a,base)*.6))),move(leg.a),8,k.fork)
      }
      if(f.kind==='socket'){
        const seat=leg.b,mouth=p[leg.id+'Mouth'],r=leg.stations.at(-1)!.h/2+2
        shell.cylinder(move(seat),move(mouth),r,k.fork)
        const axisSeat=axis(p.crown,tangent,-g.crownDepth/2)
        shell.cylinder(move(axisSeat),move(seat),Math.min(g.crownDepth*.49,r+3),k.fork)
      }
    }
    shell.part('Cockpit / Headset')
    shell.cylinder(p.crown,p.htBottom,g.crownRace*.55,k.accent)
    shell.cylinder(p.htTop,p.stemBase,g.steerer*.66,k.accent)
    return
 }
 shell.part('Fork / Steerer')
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
  shell.part('Fork / Leg · '+(sign===1?'Drive':'Non-drive'))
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
   shell.part('Fork / Arch')
   const arch:Joint[]=[]
   const center=l-Math.max(g.frontDia/2+20,g.forkMaxDiameter/2+12)
   for(let i=0;i<=18;i++){
     const a=180*i/18,z=half*cos(a),rise=sin(a)
     const x=t+19+(center-t-19)*rise
     arch.push([at(x,line+(reverse?-1:1)*rise*(r+31),z),9.6+3*Math.abs(cos(a))])
   }
   pipe(shell,arch,k.fork,16)
 }
 shell.part('Cockpit / Headset')
 for(const [a,b] of [[p.crown,p.htBottom],[p.htTop,p.stemBase]]){
   shell.cylinder(a,b,g.steerer*.67,k.accent)
 }
}
// Keep the clamp, post and dropper wiper on the same datums as the side drawing.
export function seatHardware(shell:Shell,scene:Scene){
 const {p}=scene.s,{g}=scene.doc.design,k=scene.doc.style
 const {up,at,depth,lip,h,mid,bore,r,boltY,boltRadius:b,seal}=seatCollar(scene)
 const local=(v:V)=>off(at(v.z,v.x),0,0,v.y)
 const postR=g.postDia/2,shaftR=seal?Math.max(.5,postR-3.5):postR
 shell.part('Seating / Seatpost')
 shell.cylinder(p.stTop,p.post,shaftR,k.post,48)
 if(seal){
   shell.cylinder(p.stTop,seal.base,postR,k.post,48)
   const u=seal.r,d=seal.height
   revolved(shell,O,[[u-.8,0],[shaftR,0],[shaftR,d],[u-1,d,'#11171f'],[u,d-1,'#11171f'],[u,d-2.5],[u,1,'#536170']],shade(k.post,-.3),
     v=>add(seal.base,sub(local(v),p.stTop)),48)
 }
 if(h<=0)return
 shell.part('Seating / Seat collar')
 const bevel=Math.min(1,h*.13,(r-bore/2)*.7),inside=bore/2
 const section:Step[]=[[r-bevel,-depth],[inside,-depth]]
 if(lip>0&&inside>postR) section.push([inside,0],[postR,0],[postR,lip])
 else section.push([inside,lip])
 section.push([r-bevel,lip,'#627385'],[r,lip-bevel],[r,-depth+bevel,'#101720'])
 // A narrow split between the two ears remains visible from the back.
 const gap=Math.min(.7,r*.05)
 const meridian=(a:number)=>section.map(([v,x])=>local(pt(v*cos(a),v*sin(a),x)))
 const start=gap/r*180/Math.PI
 let prev=meridian(start)
 for(let i=1;i<=64;i++){
   const next=meridian(start+(360-2*start)*i/64)
   shell.join(prev,next,j=>section[j][2]||'#283341')
   prev=next
 }
 if(h<5)return
 const ear=at(mid,boltY)
 const side=(p:V,z:number)=>off(p,0,0,z)
 const span=b*1.75,e=b*1.38
 const outline=[at(mid-e,r-e*.55),...Array.from({length:17},(_,i)=>at(mid-e*cos(i*180/16),boltY+e*sin(i*180/16))),at(mid+e,r-e*.55)].reverse()
 // Extrude two flat cheeks with an open slot. Only the bolt crosses the gap.
 for(const [lo,hi] of [[-span,-gap],[gap,span]]){
   const left=outline.map(v=>side(v,lo)),right=outline.map(v=>side(v,hi))
   shell.join(left,right,'#252f3b')
   for(let i=0;i<left.length;i++){
     const j=(i+1)%left.length
     shell.tri('#252f3b',side(ear,lo),left[j],left[i])
     shell.tri('#252f3b',side(ear,hi),right[i],right[j])
   }
 }
 shell.cylinder(side(ear,-span-.2),side(ear,span+.2),b*.68,'#151d27',24)
 shell.cylinder(side(ear,span),side(ear,span+.8),b,'#9aa9b7',32)
 shell.cylinder(side(ear,span+.8),side(ear,span+.95),b*.49,'#14202a',6)
}

export function controls(shell:Shell,scene:Scene,angle:number,drive=true){
 const {g}=scene.doc.design,k=scene.doc.style,{p}=scene.s
 const {move,tangent}=steer(scene,0,angle)
 const at=(p:V,d:number)=>move(off(p,0,0,d))
 shell.part('Cockpit / Stem')
 if(g.stemReach>0){
    const {up,forward,stations}=stemShape(p,g)
    let last:V[]=[]
    const round=(q:number)=>Math.sign(q)*Math.pow(Math.abs(q),.73)
    for(const {center,h,w} of stations){
       const ring=Array.from({length:32},(_,i)=>at(axis(center,up,h*round(cos(i*360/32))),w*round(sin(i*360/32))))
       if(last.length)shell.join(last,ring,k.bar)
       last=ring
    }
    shell.cylinder(p.stemFoot,p.steerTop,g.collarDia/2,k.bar,48)
    shell.cylinder(p.steerTop,axis(p.steerTop,tangent,3),g.collarDia*.44,'#172333',48)
    shell.cylinder(axis(p.steerTop,tangent,3),axis(p.steerTop,tangent,3.5),4,'#698096',6)
    const r=g.stemClamp/2+4,w=g.stemFace/2
    shell.cylinder(at(p.bar,-w),at(p.bar,w),r,k.bar,48)
    for(const s of [-1,1]){
       shell.cylinder(at(p.bar,w*s),at(p.bar,(w+.8)*s),r-.6,'#5c6977',48)
       const boss=axis(p.bar,up,(r-2)*s)
       for(const z of [-12,12]){
          const tip=at(axis(boss,forward,8),z)
          shell.cylinder(at(axis(boss,forward,-8),z),tip,4.8,k.bar,20)
          shell.cylinder(tip,at(axis(boss,forward,9),z),3.4,'#8999a8',16)
          shell.cylinder(at(axis(boss,forward,9),z),at(axis(boss,forward,9.3),z),2,'#131f2c',6)
       }
    }
 }else{
    shell.cylinder(move(p.stemBase),move(p.bar),Math.min(17,g.barClamp/2),k.bar,24)
    shell.cylinder(axis(p.stemBase,tangent,-15),axis(p.stemBase,tangent,15),g.steerer/2+5,k.bar)
    shell.cylinder(at(p.bar,-g.stemFace/2),at(p.bar,g.stemFace/2),g.barClamp/2+3,k.accent)
 }
 const W=g.barWidth/2
 for(const sign of [-1,1]){
   shell.part('Cockpit / Handlebar')
   const b=(v:V,x:number)=>at(v,x*sign)
   const r=g.barClamp/2
   if(g.barStyle==='flat'||g.barStyle==='bmx'){
    const mount=gripMount(scene,sign),z=clamp(g.barStraight,20,W*.6)
    const e=move(mount.end),grip=move(mount.grip),joint=move(mount.joint)
    const a=b(p.bar,0),start=b(p.bar,z*.67)
    const corner=mid(b(p.bar,z),grip,.28)
    pipe(shell,[[a,r],[start,r],[mid(start,corner,.2),r*.98],[mid(start,corner,.62),r*.88],[corner,12.6],[joint,11.1],[e,11.1]],k.bar)
    shell.part('Cockpit / Grip and controls · '+(sign===1?'Drive':'Non-drive'))
    shell.cylinder(joint,e,15.1,k.tape,22)
    shell.cylinder(e,add(e,mul(unit(sub(e,grip)),3)),15.35,k.accent,22)
    const at=(x:number,y:number,w:number)=>move(mount.at(x,y,w))
    shell.cylinder(at(0,0,0),at(0,0,7),16,color.dark,20)
    for(let i=0;i<7;i++)shell.cylinder(at(0,0,12+6*i),at(0,0,12.7+6*i),15.5,color.band,22)
    if(g.brakes==='rim'||g.brakes==='disc'&&(sign>0?g.rearRotor:g.frontRotor)>0){
       shell.cylinder(at(0,0,-14),at(0,0,-3),14,color.dark,16)
       shell.cylinder(at(0,0,-9),at(35,-12,-8),10,color.dark,12,8)
       pipe(shell,[[at(33,-12,-10),4.5],[at(40,-15,6),4.5],[at(33,-13,30),4],[at(33,-15,46),4.5]],color.band,10)
    }
    const shift=sign>0&&drive&&g.bbPresent&&g.drive==='derailleur',post=sign<0&&g.postType==='dropper'
    if(shift||post){
       shell.cylinder(at(0,0,-18),at(5,-25,0),5,color.dark,10)
       if(shift&&g.shiftControl==='wireless'){
          shell.cylinder(at(5,-25,-2),at(5,-25,9),14,color.dark,10)
          for(const k of [-1,1])shell.cylinder(at(6+k*5,-24+k*4,7),at(4+k*5,-26+k*4,12),5.6,color.band,12)
       }else{
          shell.cylinder(at(5,-25,-3),at(1,-24,19),9,color.dark,10)
          shell.cylinder(at(4,-26,9),at(-7,-32,29),5,color.band,8)
       }
    }
   }else{
    const path:Joint[]=[[b(p.bar,0),r],[b(p.bar,W*.7),12]]
    const end=(x:number,y:number)=>b(add(p.bar,rot(pt(x,y),g.barAngle)),W)
    path.push([end(13,0),11.9],[end(g.barReach*.68,0),12.3],[move(hoodMount(scene,sign)),13],[end(g.barReach,-g.barDrop*.56),13],[end(g.barReach*.66,-g.barDrop*.88),13],[end(-20,-g.barDrop),13])
    pipe(shell,path,k.bar)
   }
 }
 seatHardware(shell,scene)
 shell.part('Seating / Saddle and rails')
 shell.cylinder(off(p.clamp,0,0,-22),off(p.clamp,0,0,22),10,color.steel)
 const profile=(u:number,y:number)=>add(p.saddleBase,rot(pt(g.saddleLength*u,y),g.saddleTilt))
 for(const d of [-20,20]){
    const rail=(v:V)=>off(v,0,0,d)
    const onRail=(x:number)=>add(p.clamp,rot(pt(x,0),g.saddleRails?g.saddleTilt+g.saddleRailAngle:0))
    pipe(shell,[[rail(profile(-.27,-9)),3.5],[rail(onRail(-25)),3.5],[rail(onRail(25)),3.5],[rail(profile(.28,-11)),3.5]],k.silver,10)
 }
 const rows=deck(g)
 // The two prongs share the rear centre seam and separate at the nose.
 const split=g.saddleShape==='split'
 for(const sign of split?[-1,1]:[1]){
   let previous:V[]|undefined
   for(const row of rows){
     const {u,y,w,gap,h}=row
     const shape=(a:number,b:number)=>off(profile(u,y-h+h*a),0,0,split?sign*(gap+(w-gap)*Math.abs(b)):w*b)
     const ring:V[]=Array.from({length:split?17:32},(_,i)=>shape(cos(i*11.25),sin(i*11.25)))
     if(split&&sign<0)ring.reverse()
     if(previous)shell.join(previous,ring,k.saddle)
     if(!previous||row===rows.at(-1)){
       const tip=shape(0,split?.33:0)
       for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length]
          shell.tri(k.saddle,tip,previous?a:b,previous?b:a)
       }
     }
     previous=ring
   }
 }
}

