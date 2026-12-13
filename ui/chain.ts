import type {V,G,Solution} from './types'
import {O,pt,off,angle,len,clamp,polar,sub,xy} from './math'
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
 const c1=off(rear,-28,-rb-36),c2=off(c1,68,-68)
 const guideRadius=22
 const wheels=[{p:front,r},{p:rear,r:rb}]
 if(geared)wheels.push({p:c1,r:-guideRadius},{p:c2,r:guideRadius})
 const route=tangents(wheels)
 return {r,rb,front,rear,c1,c2,stack,guideRadius,geared,belt,wheels,route}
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
