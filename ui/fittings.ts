import {Fitting,FittingPlan,Scene,FitMark,shopName,shortName,V,activeIds} from './types'
import {pt,add,sub,mul,unit,clamp,fmt,clock,cos,sin} from './math'
import {stayEnd} from './shop'

export const styles=[['guide','Guide'],['port','Port'],['boss','Boss']] as const
export const lines=[['brake','Brake'],['dropper','Dropper'],['shift','Shift'],['power','Wire'],['bottle','Bottle'],['other','Other']] as const
export const defaults=(k='guide')=>k==='guide'?{length:12,width:9}:k==='port'?{length:24,width:8}:{length:9,width:9}
export const fitting=(kind='guide'):Fitting=>({enabled:true,tube:'dt',fromB:true,side:false,kind,service:kind==='boss'?'other':'brake',offset:95,clock:180,flush:false,...defaults(kind)})
export const mirrorable=(f:Fitting)=>/^(ss|cs)/.test(f.tube)||f.clock%180!==0
export const mirrorFitting=(f:Fitting):Fitting=>({...f,clock:(360-f.clock)%360,tube:/^(ss|cs)/.test(f.tube)?(f.tube.endsWith('L')?f.tube.slice(0,-1):f.tube+'L'):f.tube})
// The existing selection is the first station. Preserve its number, even
// when the new row runs back towards the datum or onto the opposite stay.
export function repeatFitting(base:Fitting[],i:number,total:number,step:number,both:boolean){
 const f=base[i]
 if(!f)return base
 const line=Array.from({length:total},(_,k)=>({...f,offset:f.offset+k*step}))
 return [...base,...line.slice(1),...both&&mirrorable(f)?line.map(mirrorFitting):[]]
}
export const ends=(scene:Scene,id:string)=>/^(cs|ss)/.test(id)?['Dropout',stayEnd(scene,id)]:({tt:['Seat tube','Head tube'],dt:['BB','Head tube'],st:['BB','Seat top'],brace:['Seat tube','Down tube']} as Record<string,string[]>)[id]||['Start','End']
export const tubeOptions=(s:Scene)=>activeIds(s.doc.design,s.s).filter(id=>!['bb','ht','cbr','sbr'].includes(id)).map(id=>[id,shopName(id)] as const)
export const service=(f:Fitting)=>lines.find(x=>x[0]===f.service)?.[1]||'Other'
export const kind=(f:Fitting)=>styles.find(x=>x[0]===f.kind)?.[1]||'Guide'
export const display=(f:Fitting)=>kind(f)+(f.service==='other'?'':' · '+service(f))
export const colorFor=(f:Fitting)=>({brake:'#156496',shift:'#724ab3',dropper:'#127560',power:'#936017',bottle:'#bd532e',other:'#455870'} as Record<string,string>)[f.service]||'#455870'
export const tag=(r:FittingPlan,i:number)=>'#'+(i+1)+'  /  '+shortName(r.spec.tube)+'  /  '+display(r.spec)
export const time=(n:number)=>clock(n)+'  ·  '+fmt(n,1)+'°'
export const listed=(scene:Scene)=>scene.s.routes.map((p,i)=>({p,i})).filter(r=>r.p.spec.enabled)
export const checked=(r:FittingPlan)=>r.spec.enabled&&r.mark&&!r.holds.length
export const bandOK=(r:FittingPlan)=>!!checked(r)&&r.band>0&&!r.wrapIssue
export function cavity(q:FitMark){
 const a=q.axis,b=q.ray
 return unit(pt(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x))
}
// On a cylindrical wall project the outline along the radial direction.
// In the flat the lateral run is arc length, not the diameter's chord.
export function footprint(p:FittingPlan){
 const {spec:f,mark:m}=p
 if(!m||!bandOK(p))return []
 const R=m.h/2,r=f.width/2,l=f.length/2
 const flat=(x:number,y:number)=>pt(x,R*Math.asin(clamp(y/R,-1,1)))
 if(f.kind==='guide')return [flat(-l,-r),flat(l,-r),flat(l,r),flat(-l,r)]
 return Array.from({length:2},(_,j)=>Array.from({length:49},(_,i)=>{
   const a=(j?90:-90)+180*i/48
   return flat((l-r)*(j?-1:1)+r*cos(a),r*sin(a))
 })).flat()
}
export const colorIndex=(p:FittingPlan)=>p.holds.length?1:({brake:5,dropper:3,shift:6,power:2,bottle:30,other:7} as Record<string,number>)[p.spec.service]||7
// Place the paper seam directly opposite the center to keep a footprint intact.
export function registrations(p:FittingPlan){
 if(!p.mark)return []
 const rows:{y:number,drive:boolean}[]=[]
 const circ=Math.PI*p.mark.h
 for(const angle of [0,90]){
    const f=((angle-p.mark.clockA+540)%360)/360
    for(const n of [f,f+1,f-1])if(n>=-1e-10&&n<=1+1e-10)rows.push({y:n*circ,drive:!!angle})
 }
 return rows
}
