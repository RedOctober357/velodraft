// Rear triangle reference geometry. World X is forward, Y is up, Z is drive.
// A top view has its front to the right, so Z grows down the drawing.
// Sections look from the rear, with +Z to the right and +Y up the drawing.
import type {V,Scene,TubeModel,G,Rim} from './types'
import {pt,add,sub,mul,dist,unit,dot,off,len,mid,clamp,cos,sin,perp,vec,xy,angle} from './math'
import {cross,faceNormal,section,skinPoint,Y,Z} from './scene/model'
export type StayPair='cs'|'ss'
export type ViewLeft='plan'|'side'
export const pairs:StayPair[]=['cs','ss']
export const stayIds=['cs','csL','ss','ssL']
export const projectRear=(p:V,side:ViewLeft)=>pt(p.x,side==='plan'?-p.z:p.y)
export const rearPoint=(z:number,y:number)=>pt(z,y)
const step=144
const wheels=Array.from({length:step},(_,i)=>vec(360*i/step))

// The longitudinal surfaces are elliptical sections along a sequence of
// straight runs and circular bends. Preserve diameter transitions exactly.
export type Band={p:V,t:V,a:V,b:V,d:number,x0:number,x1:number}
function band(id:string,d:number,p:V,t:V,h:number,w:number):Band{
 const n=faceNormal(id,t),a=mul(n,h/2),b=mul(cross(t,n),w/2)
 const r=Math.hypot(a.x,b.x)
 return {p,t,a,b,d,x0:p.x-r,x1:p.x+r}
}
const rimPoint=(b:Band,u:V)=>add(b.p,add(mul(b.a,u.x),mul(b.b,u.y)))
const sectionCache=new WeakMap<TubeModel,Band[]>()
export function ringsOf(m:TubeModel){
 const memo=sectionCache.get(m)
 if(memo)return memo
 const rings:Band[]=[],bs=m.bends,pts=m.stations
 let last=0
 const at=(d:number)=>{
   while(last+1<pts.length-1&&pts[last+1].d<d)last++
   const a=pts[last],b=pts[last+1],f=clamp((d-a.d)/Math.max(1e-10,b.d-a.d),0,1)
   return [a.h+(b.h-a.h)*f,a.w+(b.w-a.w)*f]
 }
 const push=(d:number,p:V,t:V)=>{
   if(rings.length&&d-rings.at(-1)!.d<1e-7)return
   const [h,w]=at(d)
   rings.push(band(m.id,d,p,t,h,w))
 }
 const transitions:number[]=[]
 for(let j=1;j<pts.length-1;j++){
   const a=pts[j-1],p=pts[j],b=pts[j+1]
   const f=(p.d-a.d)/Math.max(1e-9,b.d-a.d)
   if(Math.abs(p.h-a.h-f*(b.h-a.h))+Math.abs(p.w-a.w-f*(b.w-a.w))>1e-7)transitions.push(p.d)
 }
 let start=0,from=m.a
 const line=(end:number,p:V)=>{
   const t=unit(sub(p,from))
   if(end-start<1e-8||len(t)<.99)return
   push(start,from,t)
   for(const d of transitions)if(d>start&&d<end)push(d,mid(from,p,(d-start)/(end-start)),t)
   push(end,p,t)
 }
 if(m.form_ok)for(const b of bs){
   line(b.run,b.start)
   const u=sub(b.start,b.center),v=sub(b.end,b.center),axis=unit(cross(u,v))
   const y=cross(axis,u)
   const step=Math.min(Math.PI/150,Math.sqrt(.04/Math.max(1,b.radius)))
   const count=clamp(Math.ceil(b.arc/b.radius/step),2,1080)
   const end=b.run+b.arc
   const distances=[...Array.from({length:count+1},(_,j)=>b.run+b.arc*j/count),...transitions.filter(d=>d>b.run&&d<end)]
   for(const d of distances.sort((a,b)=>a-b)){
      const a=(d-b.run)/b.radius,s=Math.sin(a),c=Math.cos(a)
      push(d,add(b.center,add(mul(u,c),mul(y,s))),unit(sub(mul(y,c),mul(u,s))))
   }
   start=end;from=b.end
 }
 line(m.length,m.b)
 if(rings.length<2){
   rings.length=0;last=0
   const t=unit(sub(m.b,m.a))
   push(0,m.a,t);push(Math.max(1e-4,m.length),m.b,t)
 }
 sectionCache.set(m,rings)
 return rings
}

// Support directions are perpendicular to the projected tangent. Round the
// visible end of each projection using the oblique end ellipse.
export function projectedTube(m:TubeModel,view:ViewLeft,displayRim?:Rim,displayRimB?:Rim){
 return projectedProfile(m,p=>projectRear(p,view),view==='plan'?Y:Z,displayRim,displayRimB)
}

// 'project' must be linear so the same basis works for positions,
// tangents and normals. Add drawing offsets only after projection.
export function projectedProfile(m:TubeModel,project:(p:V)=>V,eye:V,displayRim?:Rim,displayRimB?:Rim){
 const bs=ringsOf(m)
 const edge=bs.map(b=>{
    const up=unit(perp(project(b.t)))
    const u=unit(pt(dot(up,project(b.a)),dot(up,project(b.b))))
    const hi=project(rimPoint(b,u)),lo=project(rimPoint(b,mul(u,-1)))
    return {b,u,hi,lo}
 })
 const cap=(i:number,sign:number)=>{
    const {b,u}=edge[i]
    const outward=mul(project(b.t),sign)
    const start=mul(u,sign)
    const turn=dot(project(sub(rimPoint(b,perp(start)),b.p)),outward)<0?-1:1
    return Array.from({length:35},(_,i)=>project(rimPoint(b,vec(angle(start)+turn*(i+1)*5))))
 }
 // The assembly and fixture can show both cut faces. Project the visible half
 // around each end's own tangent, keeping the ring in A-to-B orientation.
 // Only the assembly may request a temporary draft. Fixture drawings use solved ends.
 const last=bs.length-1
 const face=(endB:boolean,rim?:Rim)=>{
    if(!rim||!m.form_ok||rim.hi>=m.length||rim.depths.length<3)return
    const base=section(m,endB?m.length:0),u=edge[endB?last:0].u
    const sign=dot(add(mul(base.n,-u.y),mul(base.w,u.x)),eye)>0?1:-1
    const start=angle(u),n=rim.depths.length-1
    return Array.from({length:73},(_,i)=>{
       const fraction=((start+sign*i*2.5+720)%360)/360
       return project(skinPoint(base,rim,endB,Math.round(fraction*n),n).face)
    })
 }
 const overlap=displayRim&&displayRimB&&displayRim.hi+displayRimB.hi>=m.length
 const cut=face(false,overlap?undefined:displayRim),cutB=face(true,overlap?undefined:displayRimB)
 const visible=edge.filter(({b},i)=>(!cut||i>0&&b.d>displayRim!.hi)&&(!cutB||i<last&&b.d<m.length-displayRimB!.hi))
 const endA=cut?cut.slice().reverse():cap(0,-1)
 const rawA=cut?undefined:[edge[0].lo,...endA,edge[0].hi]
 return {axis:bs.map(b=>project(b.p)),cut,cutB,rawA,
    outline:[...visible.map(a=>a.hi),...cutB||cap(last,1),...visible.map(a=>a.lo).reverse(),...endA]}
}

type Edge=[V,V]
function sew(segments:Edge[]){
 const key=(a:V)=>Math.round(a.x*1e5)+':'+Math.round(a.y*1e5)
 const at=new Map<string,number[]>()
 segments.forEach(([a,b],i)=>{for(const p of [a,b]){
   const k=key(p),item=at.get(k)
   if(item)item.push(i);else at.set(k,[i])
 }})
 const seen=new Set<number>(),curves:V[][]=[]
 for(let k=0;k<segments.length;k++){
    if(seen.has(k))continue
    seen.add(k)
    const chain=[...segments[k]]
    for(let j=0;j<2;j++){
       while(true){
         const p=chain.at(-1)!,current=key(p)
         if(chain.length>2&&current===key(chain[0]))break
         const i=at.get(current)?.find(k=>!seen.has(k))
         if(i===undefined)break
         seen.add(i)
         const [a,b]=segments[i]
         chain.push(key(a)===current?b:a)
       }
       if(j===0)chain.reverse()
    }
    if(chain.length>2)curves.push(chain)
 }
 return curves
}
// Intersect the surface, not just its centreline. Include the two end
// reference faces so a plane through an oblique end closes correctly.
export function sliceTube(m:TubeModel,x:number){
 const list=ringsOf(m),segments:Edge[]=[],centers:{p:V,d:number}[]=[]
 const at=x+1e-7
 const crossAt=(a:V,b:V)=>{
   const f=(at-a.x)/(b.x-a.x)
   return pt(a.z+(b.z-a.z)*f,a.y+(b.y-a.y)*f)
 }
 const opposite=(a:V,b:V)=>(a.x<at)!==(b.x<at)
 const triangle=(a:V,b:V,c:V)=>{
    let p:V,q:V
    if(opposite(a,b)){p=crossAt(a,b);q=opposite(a,c)?crossAt(a,c):crossAt(b,c)}
    else if(opposite(a,c)){p=crossAt(a,c);q=crossAt(b,c)}
    else return
    if(dist(p,q)>1e-8)segments.push([p,q])
 }
 const caps=(b:Band)=>{
   if(b.x0>at||b.x1<at)return
   const points=wheels.map(q=>rimPoint(b,q))
   points.forEach((p,i)=>triangle(p,points[(i+1)%step],b.p))
 }
 caps(list[0]);caps(list.at(-1)!)
 for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i]
   if(Math.min(a.x0,b.x0)>at||Math.max(a.x1,b.x1)<at)continue
   if(opposite(a.p,b.p)){
      const f=(at-a.p.x)/(b.p.x-a.p.x)
      centers.push({p:crossAt(a.p,b.p),d:a.d+(b.d-a.d)*f})
   }
   let l=rimPoint(a,wheels[step-1]),r=rimPoint(b,wheels[step-1])
   for(const u of wheels){
      const c=rimPoint(a,u),d=rimPoint(b,u)
      triangle(l,r,c);triangle(r,d,c)
      l=c;r=d
   }
 }
 const curves=sew(segments)
 const all=curves.flat()
 let lo=Infinity,hi=-Infinity
 for(const p of all){lo=Math.min(lo,p.x);hi=Math.max(hi,p.x)}
 return {id:m.id,centers,curves,lo,hi,valid:m.form_ok&&all.length>2}
}

export const installedWidth=(x:number,g:G)=>{
 const r=g.rearTire/2,q=Math.max(Math.abs(x)-(g.rearDia/2-r),0)
 return 2*Math.sqrt(Math.max(0,r*r-q*q))
}
export function tireSection(station:number,g:G,height:number){
 const w=g.rearTire/2,R=g.rearDia/2-w,x=Math.abs(station)
 if(x>=R+w||w<=1e-6)return []
 const angle=Math.acos(clamp((x-R)/w,-1,1))
 const upper:V[]=[],lower:V[]=[]
 for(let j=0;j<=256;j++){
   const a=angle*(j/128-1),rad=R+w*Math.cos(a)
   const z=w*Math.sin(a),y=Math.sqrt(Math.max(0,rad*rad-x*x))
   upper.push(pt(z,height+y))
   lower.push(pt(z,height-y))
 }
 if(x>R-w)return [[...upper,...lower.reverse()]]
 return [upper,lower]
}
export const trialStation=(scene:Scene,pair:StayPair)=>{
 const near=scene.s.gaps.filter(c=>c.kind==='tire'&&c.id.startsWith(pair)&&c.valid).sort((a,b)=>a.gap-b.gap)[0]
 return near?near.surface.x-scene.s.p.rear.x:scene.s.m.chainX*.65
}
export function rearSlice(scene:Scene,station:number,pair:StayPair){
 const {p,m,tubes,gaps}=scene.s,g=scene.doc.design.g,x=p.rear.x+station
 const right=sliceTube(tubes[pair],x),left=sliceTube(tubes[pair+'L'],x)
 const tire=tireSection(station,g,p.rear.y)
 const ring:V[][]=[]
 if(pair==='cs'&&g.bbPresent)for(const c of gaps.filter(x=>x.kind==='ring')){
   if(Math.abs(x)>c.high)continue
   const from=Math.sqrt(Math.max(0,c.low**2-x*x)),to=Math.sqrt(Math.max(0,c.high**2-x*x))
   for(const sign of [-1,1]){
      const u=c.face,v=c.face+c.thickness
      ring.push([pt(u,from*sign),pt(u,to*sign),pt(v,to*sign),pt(v,from*sign)])
   }
 }
 const inside=left.valid&&right.valid?right.lo-left.hi:null
 const outside=left.valid&&right.valid?right.hi-left.lo:null
 const middle=left.valid&&right.valid?(right.lo+left.hi)*.5:null
 const span=left.centers.length===1&&right.centers.length===1?right.centers[0].p.x-left.centers[0].p.x:null
 const width=installedWidth(station,g)
 return {station,x,right,left,tire,ring,inside,outside,middle,span,width,pair}
}
export type Slice=ReturnType<typeof rearSlice>
export const stationMax=(s:Scene)=>Math.max(1,s.s.m.chainX,...stayIds.flatMap(k=>[s.s.tubes[k].a.x,s.s.tubes[k].b.x]).map(x=>x-s.s.p.rear.x))
export function referenceStops(scene:Scene,pair:StayPair){
 const {p,m,tubes}=scene.s,g=scene.doc.design.g
 const stops:[string,number][]=[['Axle',0],['Tire gap',trialStation(scene,pair)],['Max tire width',(g.rearDia-g.rearTire)/2],['Tread',g.rearDia/2]]
 if(pair==='cs')stops.push(['BB',m.chainX])
 else stops.push(['Seat joint',tubes.ss.b.x-p.rear.x])
 for(const [j,b] of tubes[pair].bends.entries())stops.push(['Bend '+(j+1)+' start',b.start.x-p.rear.x],['Bend '+(j+1)+' end',b.end.x-p.rear.x])
 const br=pair==='cs'?'bridgeCS':'bridgeSS'
 if(p[br]&&(pair==='cs'?g.enableCSBridge:g.enableSSBridge))stops.push(['Bridge',p[br].x-p.rear.x])
 return stops.filter(([k,x])=>x>=0&&x<=stationMax(scene)+1e-6)
}
export function tirePlan(scene:Scene){
 const {g}=scene.doc.design,p=scene.s.p.rear
 const w=g.rearTire/2,R=g.rearDia/2-w
 return [pt(p.x,-w),...Array.from({length:73},(_,j)=>off(pt(p.x+R,0),w*sin(j*2.5),-w*cos(j*2.5))),pt(p.x,w)]
}
export const sectionName=(pair:StayPair)=>pair==='cs'?'Chainstay':'Seatstay'

