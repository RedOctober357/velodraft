import type {Doc,Scene,V,Shop,Unit} from '../types'
import {add,sub,pt,cos,sin,mul,dist,vec,clamp,xy,rot,dot} from '../math'
import {fixture} from '../jig'
import {body,rider,type Body} from './riders'

export const bounds={
 span:[420,1200,720],rise:[-140,140,0],rear:[280,900,470],
 backSeat:[50,90,73],backTube:[200,880,445],backHeight:[300,1250,690],backSlide:[-160,160,0],
 stemLength:[30,440,190],stemRise:[-180,260,10],stemStation:[0,320,48],
 frontHeight:[300,1250,732],frontSlide:[-160,160,0],barX:[-280,280,0],barY:[-240,240,0],
 frontCrank:[65,245,170],backCrank:[65,245,165],phase:[-180,180,0],frontHeel:[0,360,188],backToe:[0,245,88],
 teeth:[18,72,36],takeup:[0,45,7],slot:[-2,2,0],joinDrop:[0,280,45],seatDrop:[0,360,65],stOD:[16,64,34.9],
 braceFoot:[0,400,0],lateralDrop:[0,880,45],lateralHead:[0,500,40],
 headTravel:[0,3000,0],rearTravel:[0,3000,0]
} as const
export type Key=keyof typeof bounds
export type Form='diamond'|'lateral'|'low'
export type Config=Partial<Record<Key,number>>&{layout?:Form,brace?:boolean,fabrication?:import('./shop').Fabrication,timing?:'left'|'right',captain?:Body,stoker?:Body}
export type Options=Required<Omit<Config,'fabrication'>>
export type Station='captain'|'stoker'
export type Member={code:string,name:string,a:V,b:V,length:number}
export type Pin={code:string,name:string,position:V}
const keys=Object.keys(bounds) as Key[]
export function settings({doc,s}:Scene,raw=doc.drawing.tandem):Options{
 const g=doc.design.g,m=s.m
 const captain=body(g,raw?.captain),stoker=body(g,raw?.stoker)
 const base:Config={lateralDrop:raw?.joinDrop??bounds.joinDrop[2],lateralHead:g.downPresent?dist(s.p.dtB,s.p.htBottom):0,rear:m.chainstay,frontHeight:m.saddleHeight,frontCrank:g.crank,frontHeel:captain.shoeLength-captain.cleat,backToe:stoker.cleat,backTube:Math.min(m.seatCT,500)}
 const result={} as Options
 for(const k of keys){
   const [min,max,fallback]=bounds[k]
   const value=raw?.[k],n=typeof value==='number'&&Number.isFinite(value)?value:base[k]??fallback
   result[k]=clamp(k==='teeth'||k==='slot'?Math.round(n):n,min,max)
 }
 result.captain=captain;result.stoker=stoker
 result.brace=raw?.brace===true
 result.timing=raw?.timing==='right'?'right':'left'
 result.layout=raw?.layout==='lateral'||raw?.layout==='low'?raw.layout:'diamond'
 return result
}

// Pitch-line lengths. Equal timing rings have two straight spans and two
// half-turns. Each additional even pair adds one pitch of center distance.
export function timing(o:Options){
 const center=Math.hypot(o.span,o.rise),pitch=12.7
 const theoretical=o.teeth+2*center/pitch
 const links=2*(Math.round(theoretical/2)+o.slot)
 const target=(links-o.teeth)*pitch/2
 const dx=Math.sqrt(Math.max(0,target*target-o.rise*o.rise))-o.span
 return {center,pitch,links,target,dx,available:o.takeup-Math.abs(dx),pitchLength:theoretical*pitch,nominal:links*pitch}
}
export function finalDrive(doc:Doc,o:Options){
 const {g}=doc.design
 const teeth=g.drive==='derailleur'?g.bigCog:g.sprocket
 const a=g.ring*g.chainPitch/(2*Math.PI),b=teeth*g.chainPitch/(2*Math.PI),d=a-b
 // Match the main engine's open-drive geometry. No tensioner or mech path.
 const length=2*Math.sqrt(Math.max(0,o.rear**2-d**2))+Math.PI*(a+b)+2*d*Math.asin(clamp(d/o.rear,-1,1))
 return {teeth,a,b,length}
}
function pointGap(x:V,a:V,b:V){
 const ab=sub(b,a),u=clamp(dot(sub(x,a),ab)/Math.max(.0001,dot(ab,ab)),0,1)
 return dist(x,add(a,mul(ab,u)))
}
export function tandem(scene:Scene,o=settings(scene)){
 const {doc,s}=scene,{p,m}=s,{g}=doc.design
 const problems:string[]=[],notes:string[]=[]
 if(doc.design.linkage)problems.push('Use a rigid or hardtail master. The rear wheel cannot be relocated independently of a linkage.')
 if(!g.bbPresent)problems.push('Add a captain bottom bracket to the master first.')
 const cap=pt(0,0),back=pt(-o.span,o.rise)
 const axis=vec(180-m.seatAngle),stAxis=vec(180-o.backSeat)
 const dy=p.rear.y-o.rise
 if(o.rear<=Math.abs(dy))problems.push('The rear center is too short for this shell height and wheel.')
 const rear=pt(back.x-Math.sqrt(Math.max(0,o.rear*o.rear-dy*dy)),p.rear.y)
 const front=xy(p.front),head=xy(p.htTop),base=xy(p.htBottom)
 const st=xy(p.stTop),bt=add(back,mul(stAxis,o.backTube))
 // Measured rails offset the saddle reference from the seatpost axis. Move
 // the solved post and saddle together along the actual axis, keeping the
 // master rail position, tilt and setback. Legacy height excludes rail slide.
 const lateral=g.saddleRails?p.saddle.x*axis.y-p.saddle.y*axis.x:m.effectiveOffset
 const axial=(height:number)=>Math.sqrt(Math.max(0,height*height-lateral*lateral))
 if(o.frontHeight<Math.abs(lateral))problems.push('The captain saddle height cannot reach the selected rail position.')
 const advance=mul(axis,axial(o.frontHeight)-axial(m.saddleHeight))
 const cPost=add(xy(p.post),advance),cSeat=add(add(xy(p.saddle),advance),pt(o.frontSlide,0))
 // The stoker uses a straight post and the master's vertical saddle depth.
 const bPost=add(back,mul(stAxis,o.backHeight-g.saddleDepth/sin(o.backSeat)))
 const bSeat=add(add(back,mul(stAxis,o.backHeight)),pt(o.backSlide,0))
 const capBar=add(xy(p.bar),pt(o.barX,o.barY)),stem=add(st,mul(axis,o.stemStation)),backBar=add(stem,pt(-o.stemLength,o.stemRise))
 const high=add(back,mul(stAxis,o.backTube-o.joinDrop)),backStay=add(back,mul(stAxis,o.backTube-o.seatDrop))
 const bridge=o.layout==='low'?add(xy(p.stBase),mul(axis,.54*m.seatCT)):g.topPresent?xy(p.ttA):add(st,mul(axis,-40))
 const members:Member[]=[]
 const tube=(code:string,name:string,a:V,b:V)=>members.push({code,name,a,b,length:dist(a,b)})
 tube('CT','Captain seat axis',xy(p.stBase),st)
 tube('ST','Stoker seat axis',back,bt)
 tube('HT','Head axis',base,head)
 if(g.topPresent)tube('TT','Front top',xy(p.ttA),xy(p.ttB))
 if(g.downPresent)tube('DT','Front down',xy(p.dtA),xy(p.dtB))
 tube('K','Keel',back,cap)
 tube('RT','Rear top',high,bridge)
 if(o.layout==='lateral')tube('LT','Lateral',add(back,mul(stAxis,o.backTube-o.lateralDrop)),add(base,mul(vec(180-m.headAngle),o.lateralHead)))
 else tube('RD','Rear diagonal',back,bridge)
 if(o.brace)tube('X','Cross brace',high,mul(back,o.braceFoot/dist(back,cap)))
 tube('CS','Rear center',rear,back)
 tube('SS','Seatstay reference',rear,backStay)
 const pins:Pin[]=[
  ['CB','Captain BB',cap],['SB','Stoker BB',back],['R','Rear axle',rear],['F','Front axle',front],
  ['HB','Head bottom',base],['HT','Head top',head],['CT','Captain seat top',st],['ST','Stoker seat top',bt],
  ['C1','Captain saddle',cSeat],['C2','Captain bar',capBar],['S1','Stoker saddle',bSeat],['S2','Stoker bar',backBar],
  ['SP','Stoker stem clamp',stem],['RA','Rear top at stoker',high],['RB','Rear top at captain',bridge],['SS','Seatstay landing',backStay]
 ].map(([code,name,position])=>({code:code as string,name:name as string,position:position as V}))
 const chain=timing(o),drive=finalDrive(doc,o)
 const capFloor=m.bbHeight-o.frontCrank-g.pedalStack,backFloor=m.bbHeight+o.rise-o.backCrank-g.pedalStack
 // At any crank angle the different horizontal pedal offsets are a sinusoid.
 const footGap=o.span-o.frontHeel-o.backToe-Math.hypot(o.frontCrank-o.backCrank*cos(o.phase),o.backCrank*sin(o.phase))
 const tireGap=pointGap(rear,back,bt)-g.rearDia/2-o.stOD/2
 const bars=backBar.x-bSeat.x
 const riders={captain:rider(o.captain,cSeat,add(capBar,xy(sub(p.hands,p.bar))),cap,o.frontCrank,g.pedalStack),stoker:rider(o.stoker,bSeat,backBar,back,o.backCrank,g.pedalStack)}
 for(const [name,r] of Object.entries(riders)){
   const who=name==='captain'?'Captain':'Stoker'
   if(!r.closes)notes.push(who+' leg lengths cannot reach the entire crank cycle. Review the rider and saddle measurements.')
   if(!r.elbow)notes.push(who+' arm lengths cannot reach the hand target. Review the cockpit and torso position.')
 }
 const postRoom=dot(sub(cPost,stem),axis)
 if(!g.topPresent&&o.layout!=='low')notes.push('No front top tube. The rear top is shown 40 mm below the captain seat tube top. Check the landing.')
 if(!g.downPresent&&o.layout==='lateral')notes.push('No front down tube. The lateral ends at the bottom of the head tube. Check the landing.')
 if(o.layout==='lateral'&&(o.lateralDrop>=o.backTube||o.lateralHead>dist(base,head)+.0001))problems.push('Place both lateral landings on the receiving tubes.')
 if(o.joinDrop>=o.backTube||o.seatDrop>=o.backTube)problems.push('Raise the stoker tube landings above its shell.')
 if(dot(sub(bPost,bt),stAxis)<=0||dot(sub(cPost,st),axis)<=0)problems.push('A seat tube reaches its saddle rail area. Check post extension at both stations.')
 if(bars<=0)problems.push('The stoker handlebar sits behind the saddle. Review the stem and station spacing.')
 if(tireGap<0)problems.push('The rear tire intersects the stoker seat tube in side view.')
 else if(tireGap<g.minGap)notes.push('Rear tire clearance to the straight stoker seat tube is below the master minimum.')
 if(postRoom<=0)problems.push('The stoker stem clamp reaches the captain saddle rails.')
 if(Math.min(capFloor,backFloor)<=0)problems.push('A pedal reaches the ground in the upright check.')
 if(footGap<=0)notes.push('The horizontal shoe envelopes overlap. Check crank phasing, shoe sizes and lateral separation.')
 if(chain.available<-.001)notes.push('The chosen link count is outside the entered horizontal adjustment. Compare the neighboring even counts.')
 if(o.timing==='right')notes.push('Timing and final drive share the drive side. Check ring spacing and chainlines independently.')
 if(g.postType==='dropper')notes.push('Confirm a fixed clamping surface for the stoker stem. The captain post is a dropper in the master.')
 if(o.brace&&o.layout!=='lateral')notes.push('The crossing brace and diagonal need a joint or lateral offset. The diagram shows centerlines only.')
 return {o,riders,cap,back,rear,front,head,base,st,bt,cPost,cSeat,bPost,bSeat,capBar,stem,backBar,members,pins,chain,drive,problems,notes,
  capFloor,backFloor,footGap,tireGap,postRoom,capReach:capBar.x-cSeat.x,backReach:bars,wheelbase:front.x-rear.x}
}
export type Plan=ReturnType<typeof tandem>
export function relative(plan:Plan,origin:Station,x:V){
 return sub(x,origin==='captain'?plan.cap:plan.back)
}
// Reuse actual shop zeros, reference face, post offset and arm/axis modes.
// Only the layout projected into the fixture changes. The source stays put.
export function rig(scene:Scene,plan:Plan,origin:Station,shop:Shop,display:Unit='mm',digits=2){
 const stoker=origin==='stoker',{s,doc}=scene
 const pins=Object.fromEntries(['htTop','htBottom'].map(k=>[k,relative(plan,origin,s.p[k])]))
 const m=stoker?{...s.m,seatAngle:plan.o.backSeat,staDiff:plan.o.backSeat-s.m.headAngle,jigSeatOffset:0}:s.m
 const width=stoker?doc.drawing.tandem?.fabrication?.width:undefined
 const jigDoc=width?{...doc,design:{...doc.design,g:{...doc.design.g,bbWidth:width}}}:doc
 const setup=fixture({doc:jigDoc,s:{...s,m,p:{...s.p,...pins,rear:relative(plan,origin,plan.rear)}}},shop,display,digits)
 const second=setup.proj(relative(plan,origin,stoker?plan.cap:plan.back))
 const warnings=[...setup.warnings]
 const {headTravel,rearTravel}=plan.o
 if(headTravel>0&&Math.abs(setup.head.x)>headTravel)warnings.push('Head support exceeds the entered X reach from this origin.')
 if(rearTravel>0&&(setup.arm?Math.hypot(setup.axle.x,setup.axle.y):Math.abs(setup.axle.x))>rearTravel)warnings.push('Axle support exceeds the entered reach from this origin.')
 return {...setup,second,warnings}
}
export const pedal=(center:V,angle:number,len:number)=>add(center,rot(pt(len,0),angle))
