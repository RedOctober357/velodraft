import type {V} from './types'
import type {Role,Calibration} from './hoodTrace'
import {seatAxis,type Feature} from './stepFaces'
import {pt,dist,dot,sub,unit,perp,add,mul,xy,compact,linePath} from './math'
export type JointKind='plug'|'socket'
export type JointMarks={
 role:Role,kind:JointKind,points:V[],across:boolean,diameter:number,wall:number,gap:number,
 datum:number,shift:'choose'|'in'|'same'|'out',travel:number
}
export type MarkedJoints=Partial<Record<Role,JointMarks>>
export type Measure={issue?:string,feature?:Feature,projected?:number,diameter?:number,axial?:number,offCenter?:number}
export const blankJoint=(role:Role,datum:number,kind:JointKind='plug'):JointMarks=>({
 role,datum,points:[],kind,across:false,diameter:0,wall:0,gap:0,shift:'choose',travel:0
})
export const firstPick=(kind:JointKind)=>kind==='plug'?'Shoulder':'Mouth'
export const lastPick=(kind:JointKind)=>kind==='plug'?'Tip':'Bottom'
export const jointCount=(t:JointMarks)=>t.across?4:2
export function jointPrompt(t:JointMarks){
 return ['Pick the '+firstPick(t.kind).toLowerCase()+' center.','Pick the '+lastPick(t.kind).toLowerCase()+' center.',
  'Pick one side of the '+(t.kind==='plug'?'plug.':'bore.'),'Pick the opposite edge.'].slice(0,jointCount(t))[t.points.length]||
  'Check the actual diameter and sideways offset.'
}

export function changeAcross(t:JointMarks){
 return t.shift==='out'?t.travel:t.shift==='in'?-t.travel:0
}
export function swapMarks(t:JointMarks,yoke:boolean):Partial<JointMarks>{
 if(t.points.length<2)return {}
 return {points:[t.points[1],t.points[0],...t.points.slice(2)],
    datum:t.datum+(yoke?1:-1)*changeAcross(t),
    shift:t.shift==='out'?'in':t.shift==='in'?'out':t.shift}
}

// Points one and two are the centerline in the drawing. Two optional
// diameter picks can be anywhere along the parallel edges. A side view
// cannot supply the out-of-plane component, even on a full-scale print.
export function measureJoint(t:JointMarks,cal:Calibration,yoke:boolean):Measure{
 const {points,datum,kind,shift,travel,gap,wall}=t
 if(!cal.zero||!(cal.scale>0)||points.length<2)return {}
 const [p,q,c,d]=points
 const projected=dist(xy(p),xy(q))*cal.scale
 if(projected<.01)return {issue:'Use two different center points in a flat side view.'}
 let span=t.across?0:t.diameter
 const result:Measure={projected}
 if(t.across&&c&&d){
    const normal=perp(unit(xy(sub(q,p))))
    const h=dot(sub(c,p),normal)*cal.scale,k=dot(sub(d,p),normal)*cal.scale
    if(h*k>=0)return {...result,issue:'Both edges must be on opposite sides of the centerline.'}
    span=Math.abs(h-k)
    result.offCenter=Math.abs(h+k)/2
 }
 result.diameter=span
 if(shift==='choose')return result
 const offset=changeAcross(t)
 if(Math.abs(offset)>300)return {...result,issue:'Check the lateral positions. Use a sideways change up to 300 mm.'}
 if(shift!=='same'&&travel<=0)return {...result,issue:'Enter the sideways change between the two center points.'}
 const axial=Math.hypot(projected,offset)
 result.axial=axial
 if(yoke&&(datum<0||datum+offset<0))return {...result,issue:'Both centers must be on the chosen side of the bike.'}
 if(axial<.1||axial>300)return {...result,issue:'Check the scale. Use a length between 0.1 and 300 mm.'}
 if(gap>=axial-1e-8)return {...result,issue:'The end clearance leaves no overlap.'}
 if(span<.1||span>300)return span||points.length===4?{...result,issue:'Check the scale and measure across the parallel edges.'}:result
 if((result.offCenter||0)>Math.max(.2,span*.05))return {...result,issue:'The diameter is off center. Check both edges and the two center points.'}
 if(kind==='socket'&&wall<=0)return result
 const pin=pt(p.x,p.y,yoke?datum:-datum)
 const end=pt(q.x,q.y,pin.z+offset)
 const axis=seatAxis(pin,end,cal.scale,kind,cal.reverse,yoke)
 const feature:Feature={pin,od:span,width:axial,inner:Math.min(pin.z,end.z),clock:0,arc:360,
   pick:{kind,n:-2,wall,useB:false},gap,...axis}
 return {...result,feature}
}

// These markers correspond to the two synthetic STEP yokes in Samples.
// The side drawing intentionally omits the left half, which would overlap.
export function lessonJoint(kind:JointKind){
 const plug=kind==='plug'
 const dx=-Math.sqrt(450**2-58**2)+16+96
 const dy=44,dz=28
 const k=(plug?18:-14)/Math.hypot(dx,dy,dz)
 const a=pt(40,34),b=add(a,pt(k*dx,-k*dy))
 const u=unit(pt(dx,-dy)),v=perp(u)
 const face=(p:V,r:number)=>[add(p,mul(v,r)),add(p,mul(v,-r))]
 const tube=(x:V,y:V,r:number)=>linePath([...face(x,r),...face(y,r).reverse()],true)
 const collar=add(a,mul(u,-29))
 const od=plug?17.04:19.2
 const sidePoints=face(add(a,mul(sub(b,a),.55)),od/2)
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="168mm" height="82mm" viewBox="0 0 168 82">
   <g stroke="#364d6b" stroke-width=".45" fill="#dbe5f0">
     <path d="${tube(collar,pt(136,46),10)}"/>
     <path d="${tube(collar,a,11.5)}"/>
     <circle cx="136" cy="46" r="22"/><circle cx="136" cy="46" r="20" fill="white"/>
     <path d="${tube(a,b,od/2)}" fill="${plug?'#b9cde5':'#fff'}"/>
   </g>
   <path d="M110 46H162M136 20V72 ${linePath([add(a,mul(u,-40)),add(a,mul(u,25))])}" stroke="#647790" stroke-width=".33" stroke-dasharray="2 1" fill="none"/>
   ${[a,b,...sidePoints].map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="${i<2?1.4:1.08}" stroke="white" stroke-width=".35" fill="${i===0?'#0069be':i===1?'#b64517':'#00786e'}"/>`).join('')}
 </svg>`
 const settings:JointMarks={...blankJoint('cs',48,kind),shift:plug?'out':'in',travel:Math.abs(k*dz),wall:plug?0:1.9,diameter:od}
 return {settings,svg,tip:b,sidePoints,change:compact(settings.travel,4)}
}
export function practiceJoint(kind:JointKind){
 return new File([lessonJoint(kind).svg],'Practice '+kind+' yoke.svg',{type:'image/svg+xml'})
}
