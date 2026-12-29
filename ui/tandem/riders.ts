import {add,sub,xy,unit,perp,vec,pt,mul,dist} from '../math'
import type {V,G} from '../types'

export const bodyKeys=['hipSetback','hipRise','femur','tibia','torso','torsoAngle','arm','forearm','ankleAbove','ankleFromHeel','ankleAngle','foot','cleat','shoeLength','wristBack','wristRise'] as const
export type Body=Pick<G,typeof bodyKeys[number]>
export function body(g:G,patch?:Partial<Body>):Body{
 const a={} as Body
 for(const k of bodyKeys){
   const n=patch?.[k]
   a[k]=typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=2500?n:g[k]
 }
 return a
}
// Intersect the circles around the two known joints in the side plane.
// A broken chain is shown in the drawing if the two lengths cannot close.
function pivot(a:V,b:V,length:number,end:number,dir:number){
 const d=dist(a,b),dx=unit(sub(b,a)),u=(d*d+length*length-end*end)/(2*Math.max(.0001,d))
 const ok=length>0&&end>0&&d>.0001&&d>=Math.abs(length-end)&&d<=length+end
 if(!ok)return
 return add(add(a,mul(dx,u)),mul(perp(dx),dir*Math.sqrt(Math.max(0,length*length-u*u))))
}
export function rider(b:Body,saddle:V,hands:V,bb:V,crank:number,stack:number){
 const hip=add(saddle,pt(-b.hipSetback,b.hipRise)),shoulder=add(hip,vec(b.torsoAngle,b.torso))
 const head=add(shoulder,add(vec(b.torsoAngle+12,102),pt(34,48)))
 const wrist=add(xy(hands),pt(-b.wristBack,b.wristRise))
 const elbow=pivot(shoulder,wrist,b.arm-b.forearm,b.forearm,-1)
 const shoe=vec(-b.ankleAngle)
 const center=add(bb,add(mul(shoe,-(b.foot-b.cleat-b.ankleFromHeel)),mul(perp(shoe),stack+b.ankleAbove)))
 const reach=dist(hip,center),legReserve=b.tibia+b.femur-reach-crank
 const closes=b.tibia>0&&b.femur>0&&legReserve>=0&&Math.abs(reach-crank)>=Math.abs(b.tibia-b.femur)
 const leg=(angle:number)=>{
   const ankle=add(center,vec(angle,crank)),pedal=add(bb,vec(angle,crank))
   return {knee:pivot(hip,ankle,b.femur,b.tibia,1),ankle,pedal}
 }
 return {hip,shoulder,head,elbow,wrist,hands,closes,legReserve,leg}
}
