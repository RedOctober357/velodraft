import type {V} from '../types'
import {cross,reject} from './model'
import type {RearPart} from '../rearPartsData'
import {add,sub,mul,len,dot,unit,pt,xy,sin,cos,clamp} from '../math'

// q is measured forward from the machined shoulder, z out from its axis.
// Use tangent arcs and straight tapers, independent of BB width and stay
// bends. The radii describe the illustration, never a tool path.
const root=(r:number,x:number)=>Math.sqrt(Math.max(0,r*r-x*x))
const blend=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

// Common tangent between an inside bend and the outside heel radius.
function taper(start:number,r:number,end:number,travel:number){
 const heel=15,dx=end-start,dy=r+heel-travel
 const a=Math.asin((r+heel)/Math.hypot(dx,dy))-Math.atan2(dy,dx)
 const s=Math.sin(a),c=Math.cos(a)
 return (q:number)=>{
   if(q<start)return 0
   if(q<start+r*s)return r-root(r,q-start)
   if(q>end-heel*s)return travel-heel+root(heel,Math.min(q-end,0))
   return r*(1-c)+(q-start-r*s)*s/c
 }
}

function contours(id:string,R:number){
 const gravel=['cobra-v16','cobra-v17','cobra-v18'].includes(id)
 const heel=taper(gravel?id==='cobra-v16'?26:28:35,gravel?30:20,gravel?100:79,gravel?28:33)
 const bend=gravel?30:41,r=gravel?30:20,slope=gravel?.265:.712
 const a=Math.atan(slope),tangent=r*Math.sin(a)
 const flat=6.5-R
 // Two rolling radii blend the narrow flat into the round end. Solve the
 // common tangent to keep the 19 and 22.2 mm shoulders truly circular.
 const neck=20,small=15,dy=flat+small-R,d=Math.hypot(neck,dy)
 const along=(neck*neck-(neck+small)**2+d*d)/(2*d)
 const ahead=-(along*neck+dy*root(neck,along))/d
 const start=R-root(neck,ahead),at=(neck*neck-small*ahead)/(neck+small)
 const outer=(q:number)=>{
   if(q<at)return start+root(neck,q+ahead)
   if(q<neck)return flat+small-root(small,q-neck)
   const x=q-bend
   if(x<=0)return flat
   if(x<=tangent)return flat-r+root(r,x)
   return flat-r*(1-Math.cos(a))-(x-tangent)*slope
 }
 return {flat,outer,inner:(q:number)=>-R-heel(q)}
}

export function sidewinderRows(part:RearPart,bb:V,stop:V,out:V,stockAxis:V|undefined,count:number,front:number,measuredOD?:number,measuredAxis?:V){
 const plug=xy(sub(stop,bb)),rise=part.rise||0
 const s=clamp(rise/Math.max(1e-6,len(plug)),-1,1),u=unit(plug)
 const axis=stockAxis||add(mul(u,root(1,s)),mul(pt(-u.y,u.x),s))
 const up=pt(axis.y,-axis.x),span=dot(sub(stop,bb),out)
 const length=dot(plug,axis),R=part.tube!/2,blank=!part.shellOD&&!measuredOD
 const r=blank?front:(measuredOD??part.shellOD!)/2
 const reach=length-r
 if(reach<5||span<2)return
 const {flat,outer,inner}=contours(part.id,R)
 // Allow a measured replacement length. Bound the ramp at the miter
 // rather than extrapolating the tangent past the end of the material.
 const nominal=!part.shellOD?part.length!+front-(blank?front:r):(part.length??101.35)-r
 const ramp=(t:number)=>reach>22&&t>20?20+(t-20)*(nominal-20)/(reach-20):t
 // The offset steel and centered titanium blanks leave short lands at
 // the end of the cylindrical cut. Honor a measured recut separately.
 const land=measuredOD?0:part.id==='cobra-v19'?12:part.id==='cobra-v10'?16:0
 const seat=(h:number)=>blank?r:Math.max(land,root(r,rise+h))
 const zone=(x:number,y:number,z:number)=>add(bb,add(mul(axis,x),add(mul(up,y),mul(out,z))))
 // Keep the cut concentric with the BB spindle at every height. Even the
 // offset version has a straight web and a parallel turned end.
 const row=(q:number,saddle=false)=>{
   const depth=(h:number)=>saddle?seat(h):length-q
   // Concentrate vertices on the edge of the milled recess. The two
   // halves share heights so the saddle can be closed strip by strip.
   const height=(i:number)=>{
     const normal=sin(360*i/count),k=Math.abs(count/4-Math.abs((i%(count/2))-count/4))
     if(q===0||q>=20||i===count/4||i===3*count/4)return R*normal
     const d=Math.max(0,R-q)
     const lip=Math.max(.8,root(R-1.45,d)),pocket=Math.max(.4,root(R-2.5,d))
     const v=k<=4?pocket*k/4:k<=8?mix(pocket,lip,(k-4)/4):mix(lip,R,Math.sin((k-8)*Math.PI/8))
     return mix(R*normal, Math.sign(normal)*v,blend(q/1.35)*blend((20-q)/8))
   }
   const ring=Array.from({length:count},(_,i)=>{
     const angle=360*i/count,h=height(i),x=depth(h),t=ramp(length-x)
     const circular=root(R,h),blendOut=blend(t/35)
     // Round shoulder rolling into the flat, with an open scallop on the
     // outboard face. Leave material in both lips above and below the dish.
     const corner=.65-root(.65,Math.max(0,Math.abs(h)-R+.65))
     const lo=inner(t)+mix(R-circular,corner,blendOut)
     const zTop=mix(0,(inner(t)+outer(t))/2,blend(t/24))
     const pocket=blend((R-1.45-Math.hypot(Math.max(0,R-t),h))/1.05)
     const limit=Math.min(outer(t)-corner,circular)
     const hi=mix(limit,Math.min(flat,limit),pocket)
     const z=i===count/4||i===3*count/4?zTop:cos(angle)>0?Math.max(hi,lo):lo
     return zone(x,rise+h,span+z)
   })
   const z=(inner(ramp(q))+outer(ramp(q)))/2
   return {ring,center:zone(depth(0),rise,span+z)}
 }
 const rows=[row(reach,true)]
 // Extra stations at the round relief and material left at the shoulder.
 const qs=[0,.5,1,1.3,1.45,1.55,1.7,1.9,2,2.15,2.3,2.4,2.5,2.6,2.75,3,3.25,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8,8.5,9,9.5,10,11,12,13,14,15,16,18,20]
 for(let t=22;t<reach;t+=2)qs.push(t)
 for(const q of qs.reverse())if(q<reach-.05)rows.push(row(q))
 // Only a measured override can rotate the turned end relative to the
 // stock web. Keep the BB cut and the shoulder center fixed.
 const shoulderAxis=measuredAxis&&len(measuredAxis)>.99?unit(measuredAxis):axis
 let endUp=up,lateral=out
 if(shoulderAxis!==axis){
   const n=reject(up,shoulderAxis)
   endUp=unit(len(n)>.01?n:reject(out,shoulderAxis))
   lateral=mul(unit(cross(shoulderAxis,endUp)),-out.z)
   for(const station of rows.slice(1)){
     const q=dot(sub(stop,station.center),axis),a=blend(1-q/Math.min(20,reach))
     if(!a)continue
     const rotate=(p:V)=>{
       const v=sub(p,stop)
       const dest=add(stop,add(mul(shoulderAxis,dot(v,axis)),add(mul(lateral,dot(v,out)),mul(endUp,dot(v,up)))))
       return add(p,mul(sub(dest,p),a))
     }
     station.ring=station.ring.map(rotate)
     station.center=rotate(station.center)
   }
 }
 // The visible plan runs along the lips, not the bottom of the pocket.
 const edge=(side:number)=>{
   const rail=rows.map(({ring})=>ring.reduce((a,b)=>dot(sub(b,a),out)*side>0?b:a))
   if(blank)return rail
   // Looking down, the sides of a concave miter extend beyond its
   // center. Continue both rails to the toe visible from this pitch.
   const tip=rows[0].ring.reduce((p,v)=>v.x>p.x?v:p)
   const tipX=dot(sub(tip,bb),axis),tipY=dot(sub(tip,bb),up)
   const heel=(z:number)=>zone(tipX,tipY,span+z)
   const end=ramp(length-tipX),endZ=side===1?outer(end):inner(end)
   return [heel(endZ-side*.65),...rail]
 }
 const plan=[...edge(1),...edge(-1).reverse()]
 const rail=(i:number)=>rows.map(q=>q.ring[i])
 const arc=Array.from({length:count/2-1},(_,i)=>rows[0].ring[(3*count/4+1+i)%count])
 const profile=[...rail(count/4),...rail(3*count/4).reverse(),...arc]
 return {rows,axis,up,length,r,R,root:dot(sub(rows[0].center,bb),out),inside:span-R,
         shoulderAxis,endUp,lateral,zone,plan,profile,fillet:rail(5),edge:rail(count-5)}
}
