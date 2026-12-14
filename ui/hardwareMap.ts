import type {Patch,Scene,V} from './types'
import {dot,sub,xy,pt,perp,unit,rot,rad,len,mul,clamp} from './math'

export type Location='start'|'end'|'zero'|'cs'|'ss'
export type Marks=Partial<Record<Location,V>>
export type HardwareInput={
 yoke:boolean, left:boolean, reverse:boolean, driveOnly:boolean,
 csInset:number, ssInset:number, width:number, marks:Marks, scale:number
}
export type Located={id:string,point:V,depth:number}
const round=(n:number)=>Math.round(n*1000)/1000

// Coordinates belong to the upright side drawing. "Reverse" changes just
// the drawing's forward direction. Which stay receives a point is explicit.
export function mapHardware({doc,s}:Scene,q:HardwareInput){
 const {g,hoods}=doc.design
 const {zero,cs,ss}=q.marks
 if(doc.design.linkage)throw Error('Use the suspension arm connections for a moving rear end.')
 if(!zero||!(q.scale>0)||!Number.isFinite(q.scale)||(!cs&&(!ss||q.yoke)))return
 const coords=(p:V)=>pt(round((p.x-zero.x)*q.scale*(q.reverse?-1:1)),round((zero.y-p.y)*q.scale))
 const points:Located[]=[]
 const patch:Patch={g:{}}
 const affected=new Set<string>()
 const left=g.asymmetric&&q.left
 if(q.yoke&&cs){
   const id=left&&!q.driveOnly?'csL':'cs'
   const a=xy(s.tubes[id].a),p=coords(cs)
   // Invert the yoke basis in solve::stays, including rise at the BB.
   const axis=rot(unit(mul(a,-1)),Math.asin(clamp(g.csShift/Math.max(1,len(a)),-1,1))/rad)
   const yokeLength=round(-dot(p,axis)),yokeRise=round(dot(p,perp(axis))-g.csShift)
   if(yokeLength<=0||yokeLength+5>s.m.chainstay)throw Error('Locate the yoke behind the BB and before the axle. Check which way the front points.')
   if(q.width<0)throw Error('Measure the side offset out from the bike center plane.')
   patch.g={yoke:true,yokeDs:q.driveOnly,yokeWidth:q.width,yokeLength,yokeRise}
   points.push({id,point:p,depth:q.width})
   affected.add('cs')
   if(!q.driveOnly||(g.yoke&&!g.yokeDs))affected.add('csL')
 }else{
   for(const role of ['cs','ss'] as const){
     const pin=q.marks[role]
     if(!pin)continue
     const p=coords(pin),depth=role==='cs'?q.csInset:q.ssInset
     if(depth>=g.hubWidth/2)throw Error('The inset reaches the bike center plane. Check the hub face reference.')
     const key=left?(role==='cs'?'leftCs':'leftSs'):role
     Object.assign(patch.g!,{[key+(left?'X':'EndX')]:p.x,[key+(left?'Y':'EndY')]:p.y,[key+'Inset']:depth})
     const id=role+(left?'L':'')
     points.push({id,point:p,depth})
     affected.add(id)
     if(!g.asymmetric)affected.add(role+'L')
   }
   // No image can certify a receiving surface. Keep the measurements
   // accessible but explicitly reopen contact checks for changed ends.
   if(hoods?.some(h=>affected.has(h.id)&&!h.draft)){
     patch.hoods=hoods.map(h=>affected.has(h.id)?{...h,draft:true}:h)
   }
 }
 return {patch,points,affected:[...affected]}
}

// Verify the actual native solution before showing an actionable preview.
export function verifyHardware({s,doc}:Scene,points:Located[],yoke:boolean){
 for(const {id,point,depth} of points){
    const t=s.tubes[id],p=yoke?t.b:sub(t.a,s.p.rear)
    const z=(yoke?depth:doc.design.g.hubWidth/2-depth)*(id.endsWith('L')?-1:1)
    if(!p||!Number.isFinite(p.x+p.y+p.z)||Math.hypot(p.x-point.x,p.y-point.y,p.z-z)>.002)
      throw Error('The solved attachment moved. Check the scale, axle position and side.')
 }
}
