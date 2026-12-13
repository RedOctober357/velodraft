import type {Scene} from './types'
import {add,mul,perp,vec} from './math'

// Local X runs up the solved post axis from the bare seat tube rim.
// Local Y points toward the rear pinch bolt. The stem has its own collarDia.
export function seatCollar({doc,s}:Scene){
 const g=doc.design.g,st=s.tubes.st
 const depth=Math.max(0,g.seatClamp),lip=Math.max(0,g.seatCollarLip)
 const angle=180-s.m.seatAngle,up=vec(angle),back=perp(up)
 const at=(x:number,y=0)=>add(s.p.stTop,add(mul(up,x),mul(back,y)))
 const last=st.stations.at(-1)!
 // Allow for a tapered or oval upper section over the part inside the band.
 const lo=st.length-depth
 let bore=Math.max(last.h,last.w,g.postDia)
 for(let i=st.stations.length-2;i>=0;i--){
   const a=st.stations[i],b=st.stations[i+1]
   const k=a.d>=lo?0:Math.min(1,(lo-a.d)/Math.max(1e-8,b.d-a.d))
   bore=Math.max(bore,a.h+k*(b.h-a.h),a.w+k*(b.w-a.w))
   if(a.d<=lo)break
 }
 const measured=g.seatCollarDia||0
 const undersized=measured>0&&measured<=bore
 const diameter=measured>0&&!undersized?measured:bore+5
 const r=diameter/2,h=depth+lip,mid=(lip-depth)/2
 const boltRadius=Math.min(4.5,h*.26,r*.29),boltY=r+boltRadius*.95
 // The wiper on a dropper starts at the solved bottom of its own collar.
 const seal=g.postType==='dropper'?{base:s.p.dropCollar,height:12,r:g.postDia/2+2.2}:null
 return {at,angle,up,back,depth,lip,h,mid,bore,diameter,r,undersized,boltY,boltRadius,seal}
}
export type SeatCollar=ReturnType<typeof seatCollar>
