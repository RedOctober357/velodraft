import type {V,G,Solution} from './types'
import {O,pt,off,angle,len,clamp,polar,sub,xy} from './math'
import {mechFamily,isShort} from './driveParts'
import {rings,cogList} from './partData'

export const pitchRadius=(n:number,pitch:number)=>pitch/(2*Math.sin(Math.PI/Math.max(5,n)))
export const outerChainline=(g:G)=>g.chainLine+(g.chainlineMid?(rings(g).length-1)*g.ringSpacing/2:0)
// Cog placement and derailleur geometry are illustrative. The front chainline,
// wheel centres and the pitch radius of each selected sprocket use design data.
export function transmission(g:G,s:Solution){
 const geared=g.drive==='derailleur',belt=g.drive==='belt'
 const cogs=cogList(g)
 const line=outerChainline(g),n=cogs.length
 const first=geared?g.hubWidth/2-6:line
 const pitch=n>1?clamp((first-g.rearFd-6)/(n-1),2.5,Math.min(5.5,3.6*12/n)):0
 const stack=cogs.map((tooth,i)=>({tooth,r:pitchRadius(tooth,g.chainPitch),z:first-pitch*i}))
 const nearest=stack.reduce((b,c)=>Math.abs(c.tooth-g.sprocket)<Math.abs(b.tooth-g.sprocket)?c:b)
 const rear=off(s.p.rear,0,0,nearest.z),front=pt(0,0,line)
 const r=s.m.ringRadius,rb=s.m.cogRadius
 const family=mechFamily(g),eagle=g.mechModel?.includes('Eagle')||g.derailleur==='Eagle Transmission'
 const gs=g.mechModel?.endsWith('-GS'),mtb=family==='shimano'&&g.bigCog>=45
 const guideTeeth=eagle?12:mtb?13:11,tensionTeeth=eagle?14:mtb?13:11
 const guideRadius=pitchRadius(guideTeeth,g.chainPitch),tensionRadius=pitchRadius(tensionTeeth,g.chainPitch)
 const cage=gs?92:isShort(g)?(g.bigCog<=35?77:94):109
 const make=(a:number,cog:number,at=rear)=>{
    const f=clamp((cog-20)/84,0,1)
    const dist=cog+guideRadius+(gs?11:14)
    const dx=-Math.min(19+f*12,dist*.68)
    const upper=off(at,dx,-Math.sqrt(dist*dist-dx*dx))
    const lower=polar(upper,a,cage)
    return [{p:front,r},{p:at,r:cog},{p:upper,r:-guideRadius},{p:lower,r:tensionRadius}]
 }
 // Choose an illustrated loop from the two limiting positions and solve
 // the cage rotation for every cog. This is independent of shop chain sizing.
 const maxAngle=(radius:number)=>-55+27*clamp((radius-20)/84,0,1)
 let a=-110
 if(geared&&n>1){
    const first=stack[0],last=stack[n-1]
    const short=loopLength(make(-154,first.r,off(s.p.rear,0,0,first.z)))
    const long=loopLength(make(maxAngle(last.r),last.r,off(s.p.rear,0,0,last.z)))
    const target=(short+long)/2
    let lo=-164,hi=maxAngle(rb)
    for(let i=0;i<17;i++){
       a=(lo+hi)/2
       if(loopLength(make(a,rb))>target)lo=a
       else hi=a
    }
 }
 const w=make(a,rb),c1=w[2].p,c2=w[3].p
 const wheels=geared?w:w.slice(0,2)
 const pose=s.pose||s.motion?.unloaded
 if(pose?.idler&&pose.points.I){
  const [x,y]=pose.points.I
  wheels.splice(1,0,{p:pt(x,y,line),r:Math.sign(pose.idler)*pitchRadius(Math.abs(pose.idler),g.chainPitch)})
 }
 const route=pose?.chain===false?[]:tangents(wheels)
 return {r,rb,front,rear,c1,c2,stack,guideRadius,tensionRadius,guideTeeth,tensionTeeth,cage,geared,belt,wheels,route}
}
export function loopLength(wheels:{p:V,r:number}[]){
 let length=0
 const n=wheels.length,phase=wheels.map(({p,r},i)=>{
    const b=wheels[(i+1)%n],v=sub(b.p,p),d=len(xy(v)),dr=r-b.r
    length+=Math.sqrt(Math.max(0,d*d-dr*dr)+v.z*v.z)
    return Math.atan2(v.y,v.x)-Math.acos(clamp(dr/Math.max(.001,d),-1,1))
 })
 for(let i=0;i<n;i++){
    const r=wheels[i].r
    length+=Math.abs(r)*(((phase[i]-phase[(i+n-1)%n])*Math.sign(r)+4*Math.PI)%(2*Math.PI))
 }
 return length
}
// The guide pulley reverses the bend direction. Its signed radius gives
// internal common tangents, the other pairs use external common tangents.
export function tangents(wheels:{p:V,r:number}[]){
 const n=wheels.length
 const normal=wheels.map(({p,r},i)=>{
   const b=wheels[(i+1)%n],v=xy(sub(b.p,p))
   return angle(v)-Math.acos(clamp((r-b.r)/Math.max(.001,len(v)),-1,1))*180/Math.PI
 })
 return wheels.map(({p,r},i)=>{
   const a=normal[(i+n-1)%n],b=normal[i]
   const span=((b-a)*Math.sign(r)+720)%360
   const steps=Math.max(1,Math.ceil(span/9))
   return Array.from({length:steps+1},(_,k)=>polar(p,a+Math.sign(r)*span*k/steps,r))
 })
}
