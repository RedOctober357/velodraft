// A STEP cylinder describes geometry, not the designer's intended seat.
// Keep the surface transient. Only explicitly assigned dimensions enter the bike.
import type {Doc,Design,Hood,StayJoint,V} from './types'
import {add,sub,dot,len,dist,mid,mul,unit,pt,rad,delta,angle,cos,sin,compact,xy} from './math'
import {axes,type HardwareMesh,type Surface} from './hardwareMesh'
import {depthFromModel,type Register} from './partModels'
import {bodyPoint,setHardware} from './hardwareFit'
import type {mapHardware} from './hardwareMap'
const cross=(u:V,v:V)=>pt(u.y*v.z-u.z*v.y,u.z*v.x-u.x*v.z,u.x*v.y-u.y*v.x)
const spin=(v:V,a:V,deg:number)=>unit(add(mul(v,cos(deg)),mul(cross(a,v),sin(deg))))
const axis=(s:Surface)=>unit(sub(s.b,s.a))
const tol=1e-5
const full=(s:Surface)=>s.arc>=360-tol
const round=(v:number)=>Math.round(v*1e9)/1e9
const span=(s:Surface)=>dist(s.a,s.b)
const radialAngle=(u:V,v:V,n:V)=>Math.atan2(dot(n,cross(u,v)),dot(u,v))/rad
function combine(a:Surface,b:Surface,along:boolean):Surface|undefined{
 if(a.inward!==b.inward||Math.abs(a.diameter-b.diameter)>tol)return
 const u=axis(a),v=axis(b)
 if(len(cross(u,v))>1e-7)return
 const [start,end]=dot(u,v)>0?[b.a,b.b]:[b.b,b.a]
 const q={...a,count:a.count+b.count,partial:a.partial||b.partial}
 if(along){
    if(Math.abs(a.arc-b.arc)>tol||!full(a)&&dist(a.out,b.out)>1e-7)return
    if(dist(a.b,start)<tol)return {...q,b:end}
    if(dist(end,a.a)<tol)return {...q,a:start}
    return
 }
 // Meet along a generator. Axis bounds must match, angular ranges must
 // touch without any overlap, including when the common edge is at 0°.
 if(dist(a.a,start)>tol||dist(a.b,end)>tol)return
 const arc=a.arc+b.arc
 if(arc>360+tol)return
 const diff=radialAngle(a.out,b.out,u)
 if(Math.abs(Math.abs(diff)-arc/2)>tol)return
 return {...q,arc:Math.min(360,arc),out:spin(a.out,u,Math.sign(diff)*b.arc/2)}
}
export function mergeCylinders(input:Surface[]){
 const rows=input.slice(0,384).map(s=>({...s}))
 // Join axial fragments first. A backing plate can extend the arc at
 // one end only. Never fill the missing sector by taking a bounding box.
 for(let pass=0;pass<8;pass++){
   const before=rows.length
   for(const along of [true,false]){
     for(let i=0;i<rows.length;i++){
       for(let j=i+1;j<rows.length;j++){
         const part=combine(rows[i],rows[j],along)
         if(part){rows[i]=part;rows.splice(j,1);j=i}
       }
     }
   }
   if(rows.length===before)break
 }
 return rows.sort((a,b)=>+b.inward-+a.inward||+full(b)-+full(a)||b.diameter-a.diameter||span(b)-span(a))
}
export type Projection=Pick<Register,'plane'|'invert'|'reverse'|'depth'|'out'|'flip'|'scale'>&{leftWhole:boolean}
export type Cylinder={
 n:number,scale:number,face:Surface,a:V,b:V,midpoint:V,clock:number,arc:number,width:number,od:number,across:boolean,wall:number,fromBore?:number,caption:string
}
export function projectCylinders(mesh:HardwareMesh,parts:Surface[],q:Projection):Cylinder[]{
 const {x,y,z}=axes(mesh,q.plane),val=(u:V,i:number)=>[u.x,u.y,u.z][i]
 const project=(v:V)=>pt(val(v,x)-mesh.min[x],q.invert?val(v,y)-mesh.min[y]:mesh.max[y]-val(v,y),
   depthFromModel(mesh,q,val(v,z))*(q.leftWhole?-1:1))
 return parts.map((face,n)=>{
    const a=project(face.a),b=project(face.b),midpoint=mid(a,b)
    const across=len(xy(sub(a,b)))<Math.max(span(face),.01)*1e-7
    const out=pt(val(face.out,x)*(q.reverse?-1:1),val(face.out,y)*(q.invert?-1:1))
    const od=round(face.diameter*q.scale),width=round(span(face)*q.scale),arc=round(face.arc)
    const clock=full(face)?0:round(angle(out))
    let wall=0,fromBore
    if(!face.inward){
       // A concentric inner diameter is only a hint. The wall may vary
       // along the pad. Leave it blank when multiple bores are possible.
       const t=axis(face)
       const candidates=parts.filter(bore=>{
         if(!bore.inward||bore.diameter>=face.diameter||len(cross(axis(bore),t))>1e-7)return false
         if(len(cross(sub(bore.a,face.a),t))>tol||bore.arc+tol<face.arc)return false
         if(!full(bore)&&Math.abs(radialAngle(face.out,bore.out,t))+face.arc/2>bore.arc/2+tol)return false
         const [l,h]=[bore.a,bore.b].map(p=>dot(sub(p,face.a),t)).sort((a,b)=>a-b)
         return Math.min(h,span(face))-Math.max(l,0)>tol
       })
       if(candidates.length&&candidates.every(c=>Math.abs(c.diameter-candidates[0].diameter)<tol)){
          fromBore=round(candidates[0].diameter*q.scale)
          wall=round((od-fromBore)/2)
       }
    }
    const caption=`${face.inward?'Bore':'Outer'} Ø${compact(od,3)} × ${compact(width,3)} · ${compact(arc,2)}° · #${n+1}${!across?` · Z ${compact(midpoint.z,2)}`:''}`
    return {n,scale:q.scale,a,b,midpoint,face,across,clock,arc,width,od,wall,fromBore,caption}
 })
}
export type SeatPick={n:number,kind:'hood'|'plug'|'socket',useB:boolean,wall:number}
export type Feature={pick:SeatPick,pin:V,gap?:number,bodyCenter?:{x:number,y:number},od:number,width:number,inner:number,clock:number,arc:number,elevation:number,splay:number}
export type Seats=Partial<Record<'cs'|'ss',Feature>>
export function seatAxis(pin:V,end:V,scale:number,kind:SeatPick['kind'],reverse:boolean,yoke:boolean){
 const vec=sub(end,pin)
 // A male projection points out of the part. For a counterbore the tube
 // comes out at the mouth, opposite the direction toward the bottom.
 // X and Y are drawing units for the picker. Depth already uses mm.
 const d=mul(pt((reverse?-1:1)*vec.x*scale,-vec.y*scale,vec.z),kind==='socket'?-1:1)
 return {elevation:round(Math.atan2(d.y,yoke?-d.x:d.x)/rad),splay:round(Math.atan2(d.z,Math.hypot(d.x,d.y))/rad)}
}
export function seatPick(c:Cylinder,pick:SeatPick,reverse:boolean,yoke:boolean):Feature{
 const {kind,useB}=pick
 const pin=kind==='hood'?c.midpoint:useB?c.b:c.a
 return {pick,pin,od:c.od,width:c.width,inner:round(Math.min(c.a.z,c.b.z)),clock:c.clock,arc:c.arc,
   ...seatAxis(pin,useB?c.a:c.b,c.scale,kind,reverse,yoke)}
}
export function applySeats(mapped:ReturnType<typeof mapHardware>,doc:Doc,seats:Seats,yoke:boolean){
 if(!mapped)return
 const {patch,points}=mapped
 const g={...doc.design.g,...patch.g}
 let d:Design={...doc.design,g,hoods:patch.hoods??doc.design.hoods,stayJoints:patch.stayJoints??doc.design.stayJoints}
 let change=false
 for(const {id} of points){
   const c=seats[id.startsWith('cs')?'cs':'ss']
   if(!c)continue
   const {kind,wall}=c.pick
   const pair=yoke?!g.yokeSplit&&!g.yokeDs:!g.asymmetric
   const end=yoke?'B':'A'
   let part:Hood|StayJoint
   if(kind==='hood'){
      if(yoke)throw Error('Use a plug or socket for a chainstay yoke.')
      if(wall<.1||2*wall>=c.od)throw Error('Check the measured hood wall.')
      const {x,y}=c.bodyCenter??bodyPoint(g,id)
      part={id,x,y,clock:delta(c.clock-(g.sliderModel==='fixed'?0:g.sliderAxis)),od:c.od,
        width:c.width,arc:c.arc,inner:c.inner,thickness:wall,reserve:doc.design.hoods?.find(h=>h.id===id)?.reserve??0,draft:true}
   }else{
      const existing=doc.design.stayJoints?.find(j=>j.id===id&&j.end===end&&j.kind===kind)
      part={id,kind,end,diameter:c.od,depth:c.width,datum:'part',gap:c.gap??0,tubeLimit:existing?.tubeLimit??0,wall:kind==='plug'?0:wall,
        name:'',axis:{elevation:c.elevation,splay:c.splay},draft:true}
   }
   d=setHardware(d,id,end,pair,part)
   change=true
 }
 if(change){patch.hoods=d.hoods;patch.stayJoints=d.stayJoints}
 return mapped
}
