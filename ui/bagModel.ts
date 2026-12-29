import type {V} from './types'

export type BagKind='partial'|'full'|'top'|'bar'|'saddle'|'custom'|'handlebar'|'fork'
export type BagSide='left'|'right'|'both'
// Point numbers are in click order. Curve = first handle relative to this
// corner and second handle relative to the next one. The path closes once.
export type BagPoint={x:number,y:number,r?:number,curve?:[number,number,number,number]}
export type Fastener='wrap'|'lace'|'webbing'|'bolts'|'cage'
export type Attachment={
 kind:Fastener,tube:string,at:number,below?:boolean,width:number,count:number,pitch:number,
 color:string,offset?:number,mirrored?:boolean
}
export type Cloth={name:string,gsm:number,color:string}
export type BagFinish={
 piping?:{diameter:number,color:string}
 face:Cloth,edge:Cloth,reinforcement:Cloth,patchArea:number,trim:string,zip:string,
 print?:{asset:string,mode:'single'|'repeat',face:'both'|'outer'|'inner'|'all',size:number,x:number,y:number,rotation:number}
}
export type BagAssets=Record<string,string>
export type Zipper={face:'outer'|'inner',a:[number,number],b:[number,number],width:number,color:string}
// Station fractions run bottom to top. Depth runs from the bar side forward.
export type SideStation={level:number,back:number,front:number}
export type Bag={
 sideProfile?:SideStation[]
 kind:BagKind,enabled:boolean,width:number,length:number,depth:number,
 offset:number,gap:number,grams:number,attachmentGap?:number,contentsGrams?:number,
 name?:string,notes?:string,points?:BagPoint[],side?:BagSide,angle?:number,
 attachments?:Attachment[],finish?:BagFinish,zipperBasis?:[number,number,number],zippers?:Zipper[]
}
// One line, tangent arc or cubic. i is the zero-based corner where the
// arc sits or from which the straight/curved edge departs.
export type BagSegment={
 kind:'line'|'arc'|'curve',i:number,a:V,b:V,length:number,mid?:V,c1?:V,c2?:V,
 radius?:number,sweep?:number,center?:V
}
// Orthonormal placement, origin at the mid-thickness plane. +n points to
// drive for frame, forward for handlebar and outboard for fork bags.
export type BagPose={origin:V,u:V,v:V,n:V,side:'left'|'right'|'center'}
export type BagPlan={
 spec:Bag,outline:V[],anchors:V[],length:number,depth:number,liters:number,
 nearest:string,gap:number|null,warnings:string[],
 zipperBasis?:[number,number,number],zippers?:Zipper[],ties?:import('./bags/mounts').Tie[],profile?:V[],path?:BagSegment[],poses?:BagPose[],area?:number,perimeter?:number,
 fabricGrams?:number,totalGrams?:number,panelArea?:number,gussetArea?:number
}
export const drawnBag=(q:Bag)=>q.kind==='custom'||q.kind==='handlebar'||q.kind==='fork'
export const bagCount=(q:Bag)=>q.kind==='fork'&&q.side==='both'?2:1
export const bagName:Record<BagKind,string>={
 partial:'Partial frame bag',full:'Full triangle bag',top:'Top tube bag',bar:'Handlebar roll',saddle:'Saddle pack',
 custom:'Custom frame bag',handlebar:'Custom handlebar bag',fork:'Fork bag'
}
export const bagTitle=(q:Bag)=>q.name?.trim()||bagName[q.kind]
