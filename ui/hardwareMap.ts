import {axlePoint} from './hardwareFit'
import type {Patch,Scene,V} from './types'
import {dot,sub,xy,pt,perp,unit,rot,rad,len,mul,clamp} from './math'

export type Location='start'|'end'|'zero'|'cs'|'ss'
export type Marks=Partial<Record<Location,V>>
export type HardwareInput={
 yoke:boolean, left:boolean, reverse:boolean, driveOnly:boolean,
 csInset:number, ssInset:number, width:number, marks:Marks, scale:number, precision?:boolean, fixed?:boolean, keepXY?:Partial<Record<'cs'|'ss',boolean>>
}
export type Located={id:string,point:V,depth:number}


// Coordinates belong to the upright side drawing. "Reverse" changes just
// the drawing's forward direction. Which stay receives a point is explicit.
export function mapHardware({doc,s}:Scene,q:HardwareInput){
 const {g,hoods,stayJoints}=doc.design
 // A pinned CAD axis can be held by the solver if the shoulder is
 // rounded to the displayed 0.001 mm before projecting the yoke basis.
 const k=q.precision?1e9:1000
 const round=(n:number)=>Math.round(n*k)/k
 const {zero,cs,ss}=q.marks
 if(doc.design.linkage)throw Error('Use the suspension arm connections for a moving rear end.')
 if(!zero||!(q.scale>0)||!Number.isFinite(q.scale)||(!cs&&(!ss||q.yoke)))return
 const coords=(p:V)=>pt(round((p.x-zero.x)*q.scale*(q.reverse?-1:1)),round((zero.y-p.y)*q.scale))
 const points:Located[]=[]
 const patch:Patch={g:{}}
 const affected=new Set<string>()
 const left=(g.asymmetric||q.yoke&&g.yokeSplit)&&q.left
 if(q.yoke&&cs){
   const id=left&&!q.driveOnly?'csL':'cs'
   const a=xy(s.p[id+'ReferenceA']||s.tubes[id].a),p=coords(cs)
   // Invert the yoke basis in solve::stays, including rise at the BB.
   const axis=q.fixed?pt(1,0):rot(unit(mul(a,-1)),Math.asin(clamp(g.csShift/Math.max(1,len(a)),-1,1))/rad)
   const yokeLength=round(-dot(p,axis)),yokeRise=round(dot(p,perp(axis))-(q.fixed?0:g.csShift))
   if(yokeLength<=0||yokeLength+5>s.m.chainstay)throw Error('Locate the yoke behind the BB and before the axle. Check which way the front points.')
   if(q.width<0)throw Error('Measure the side offset out from the bike center plane.')
   const own=g.yokeSplit&&left&&!q.driveOnly
   patch.g=own?{yoke:true,yokeDs:false,leftYokeWidth:q.width,leftYokeLength:yokeLength,leftYokeRise:yokeRise,leftYokeOffset:0,leftYokeFixed:!!q.fixed,leftYokePitch:0}
    :{yoke:true,yokeDs:q.driveOnly,yokeWidth:q.width,yokeLength,yokeRise,yokeOffset:0,yokeFixed:!!q.fixed,yokePitch:0}
   points.push({id,point:p,depth:q.width})
   affected.add(own?'csL':'cs')
   if(!g.yokeSplit&&(!q.driveOnly||(g.yoke&&!g.yokeDs)))affected.add('csL')
 }else{
   for(const role of ['cs','ss'] as const){
     const pin=q.marks[role]
     if(!pin)continue
     const keep=q.keepXY?.[role]
     const p=keep?xy(axlePoint(g,role+(left?'L':''))):coords(pin)
     const depth=role==='cs'?q.csInset:q.ssInset
     if(depth>=g.hubWidth/2)throw Error('The inset reaches the bike center plane. Check the hub face reference.')
     const key=left?(role==='cs'?'leftCs':'leftSs'):role
     if(!keep)Object.assign(patch.g!,{[key+(left?'X':'EndX')]:p.x,[key+(left?'Y':'EndY')]:p.y})
     Object.assign(patch.g!,{[key+'Inset']:depth})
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
 const replaced=(j:import('./types').StayJoint)=>affected.has(j.id)&&j.end===(q.yoke?'B':'A')
 if(stayJoints?.some(j=>replaced(j)&&!j.draft))patch.stayJoints=stayJoints.map(j=>replaced(j)?{...j,draft:true}:j)
 return {patch,points,affected:[...affected]}
}

// Verify the actual native solution before showing an actionable preview.
export function verifyHardware({s,doc}:Scene,points:Located[],yoke:boolean){
 for(const {id,point,depth} of points){
    const t=s.tubes[id],p=yoke?(s.p[id+'ReferenceB']||t.b):sub(s.p[id+'ReferenceA']||t.a,s.p.rear)
    const z=(yoke?depth:doc.design.g.hubWidth/2-depth)*(id.endsWith('L')?-1:1)
    if(!p||!Number.isFinite(p.x+p.y+p.z)||Math.hypot(p.x-point.x,p.y-point.y,p.z-z)>.002)
      throw Error('The solved attachment moved. Check the scale, axle position and side.')
 }
}
