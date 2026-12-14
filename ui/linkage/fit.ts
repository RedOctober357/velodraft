import data from '../../research/shocks/fit.json'
import {add,sub,mul,pt,dist,unit,perp,off,cos,sin,times} from '../math'
import type {V} from '../types'
import type {Bar,Frame,Kit,Gap,Report} from './model'

export type Projection={id:string,maker:string,family:string,variant:string,years:string,style:'reverse'|'air'|'coil',trunnion:boolean,
 drawing:Partial<Record<string,number>>,trial:Partial<Record<string,number>>,widths:number[],note:string,source:string,sheet:string}
export const drawings=data.references as Projection[]
export type ShockFit={reference:string,flipped:boolean,measures:Record<string,number|null>}
export type Envelope={spec:Projection,values:Record<string,number>,unknown:string[],listed:boolean|null,flipped:boolean,width:number,span:number,room:number}
export type Reservoir={corners:V[],lo:number,hi:number,transverse:boolean}
export type Trial={bodyAtF:boolean,head:string,flipped:boolean,body:Gap,reservoir:Gap,limiting:string,gap:number,holds:string[],eyes:Report['hardware']['eyes'],otherReviews:number,frame:Frame}
export type Orientations={positions:Trial[],minimum:number,fit:Envelope,scope:string}
export const projection=(h:Kit)=>drawings.find(v=>v.id===h.shockFit?.reference)
export const fitting=(h:Kit)=>projection(h)?.trunnion??h.trunnion
export const shortName=(p:Projection)=>p.maker+' '+p.family+' · '+(p.maker==='FOX'?p.variant+' ':'')+(p.trunnion?'trunnion':'eyelet')
export const modelName=(h:Kit)=>{const p=projection(h);return p?shortName(p):h.shock}
export const headAt=(h:Kit)=>h.bodyAtF?'F':'E'
export const fitLabel=(p:Projection,key:string)=>({
 start:'Box start',end:'Box end',reach:'Reach',drive:'Drive',other:'Non-drive',
 first:p.style==='coil'?'First seat':'Body start',last:p.style==='coil'?'Far seat':'End allowance',
 diameter:p.style==='coil'?'Spring Ø':'Sleeve Ø',length:p.style==='coil'?'Min. stack':'Sleeve length',
 shaft:'Shaft Ø',boss:'Head Ø',back:'Overhang',neck:'Head end',collar:'Retainer Ø',face:'Far face'
} as Record<string,string>)[key]
export const trialKeys=(f:Envelope)=>['drive','other','first','last','length','diameter','shaft','boss','back','neck','collar','face','start','end','reach'].filter(k=>k in f.values)
export const measured=(q:ShockFit,key:string)=>q.measures[key]!=null
export const limits=(k:string):[number,number]=>k==='start'?[-200,300]:k==='end'?[-100,400]:k==='first'?[-100,300]:['back','face','last'].includes(k)?[0,200]:k==='length'?[1,550]:k==='reach'?[1,250]:[1,160]
export const fitStatus=(f:Envelope)=>[f.listed===false?'Size outside the RockShox table':'',f.unknown.length?f.unknown.length+' trial dimensions':''].filter(Boolean).join(' · ')
export const sizeSuggestion=(r:Report)=>{
 const f=r.hardware.shockFit
 if(!f||f.listed!==false)return ''
 const tr=f.spec.trunnion
 const matches=data.metric.filter(q=>q.strokes.some(t=>Math.abs(t-r.stroke)<.011)).map(q=>tr?q.trunnion:q.eye)
 const at=data.metric.find(q=>Math.abs((tr?q.trunnion:q.eye)-r.eye)<.011)
 return (matches.length?'This stroke is listed with '+matches.join(' or ')+' mm eye to eye. ':'')+(at?'Listed strokes for this length are '+at.strokes.join(', ')+' mm. ':'')+'Confirm the actual size and mounting hardware.'
}
// All diagrams use the same frame-local axes. The fins, adjusters and
// spring turns are illustrative. Clearance uses the solid solver envelopes.
export function local(r:Reservoir){
 const [a,b,,d]=r.corners,u=unit(sub(b,a)),n=unit(sub(d,a)),w=dist(a,b),h=dist(a,d),cross=r.transverse
 const side=Math.min(r.hi,-r.lo)
 const rad=Math.min(cross?18:16,h*.31,w*(cross?.305:.28),cross?90:side*.91)
 const x=w*(cross?.58:.22),y=h-rad
 const spot=(x:number,y:number,z=0)=>off(add(a,add(mul(u,x),mul(n,y))),0,0,z)
 const neck=Math.min(w*.155,side*.84,h*.21)
 return {a,u,n,w,h,x,y,cross,rad,neck,spot}
}
export function reservoirParts(r:Reservoir){
 const {spot:at,w,x,y,cross,rad,neck}=local(r)
 const out:{a:V,b:V,r:number,c:string}[]=[]
 const cyl=(a:V,b:V,r:number,c:string)=>{if(dist(a,b)>.001&&r>.001)out.push({a,b,r,c})}
 const dark='#1e2939',steel='#697789',black='#111926',blue='#397fb2'
 const post=(i:number)=>cyl(at(i,0),at(i,y),neck,dark)
 post(x)
 if(cross){
   post(w*.32)
   const v=r.hi-r.lo
   const slice=(i:number,j:number,k:number,c:string)=>cyl(at(x,y,r.lo+v*i),at(x,y,r.lo+v*j),k*rad,c)
   slice(0,.06,.82,black);slice(.06,.94,.98,dark);slice(.1,.134,1,steel);slice(.85,.89,1,steel)
   slice(.94,.977,.88,black);slice(.977,1,.58,blue)
 }else{
   const slice=(i:number,j:number,k:number,c:string)=>cyl(at(w*i,y),at(w*j,y),k*rad,c)
   slice(0,.17,.58,blue);slice(.08,.14,.75,black);slice(.17,.92,1,dark);slice(.87,.9,1,steel)
   slice(.92,.97,.92,black);slice(.97,1,.46,steel)
 }
 return out
}
export function winding(b:Bar){
 const u=unit(sub(b.end,b.start)),n=perp(u)
 const turns=7,steps=turns*24
 const wire=Math.min(b.radius*.115,b.length/(2*turns+3)*.92),r=b.radius-wire
 const points=times(steps+1).map(i=>{
    const a=i*360/24,t=wire+(b.length-2*wire)*i/steps
    return off(add(b.start,add(mul(u,t),mul(n,r*cos(a)))),0,0,r*sin(a))
 })
 return {wire,points}
}
