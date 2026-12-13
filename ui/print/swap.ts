import {V,Patch,Issue,Scene,activeIds,shortName} from '../types'
import {pt,fmt,compact,rot,sub,signed,vec,add,mul} from '../math'
import {C,Sheet,PrintCtx,newSheet,pageMargin,table,head,note,foot} from './draft'
import type {Stage,ForkTrial} from '../Suspension'

export type SwapCheck=Pick<ForkTrial,'frontDia'|'rearDia'>&{
 frontBsd:number,rearBsd:number,frontTire:number,rearTire:number,
 fork:Pick<ForkTrial,'ac'|'rake'|'crownDepth'|'sag'|'travel'>,kept:{front:boolean,rear:boolean},
 checks:{bends:number,tubes:number,mounts:number,stations:number,maxDrift:number,held:string[]},
 pitch:number,reframed:boolean,issues:Issue[],changes:Record<string,{from:number,to:number,delta:number}>,
 tireGap:number|null,currentTireGap:number|null,atSag:Stage,bottom:Stage,minGap:Stage,extended:Stage,patch:Patch
}
export const geometryRows=[
 ['headAngle','Head angle'],['seatAngle','Seat angle'],['reach','Reach'],['stack','Stack'],['bbHeight','BB height'],['trail','Trail'],
 ['wheelbase','Wheelbase'],['frontCenter','Front-center'],['drop','BB drop'],['pedalGround','Pedal to ground'],
 ['barX','Handlebar X'],['barY','Handlebar Y'],['saddleX','Saddle X'],['saddleY','Saddle Y'],['postInsertion','Post insertion']
] as const
export function swapRows(s:SwapCheck){
 return geometryRows.map(([key,name])=>{
   const row=s.changes[key],suffix=key.endsWith('Angle')?'°':''
   return [name,fmt(row.from,2)+suffix,fmt(row.to,2)+suffix,signed(row.delta,2)+suffix]
 })
}
export const gapRows=(q:SwapCheck)=>[
 ['Front tire to DT',q.minGap.frontGap],
 ['Tire to crown',q.bottom.crownGap],
 ['Rear tire to frame',q.checks.held.some(k=>/^(cs|ss|[cs]br)/.test(k))?null:q.tireGap],
 ['Pedal at bottom out',q.bottom.pedalGround]
] as const
export const pitchText=(q:SwapCheck)=>Math.abs(q.pitch)<.0005?'No change in pitch':fmt(Math.abs(q.pitch),2)+'° nose '+(q.pitch>0?'up':'down')
export const wheelLine=(q:SwapCheck,k:'front'|'rear')=>[compact(q[`${k}Tire`])+'–'+compact(q[`${k}Bsd`]),compact(q[`${k}Dia`])+' mm OD',q.kept[k]?'Keep rim':'New wheel']
export const auditLine=(q:SwapCheck)=>q.checks.tubes+' tubes  /  '+q.checks.bends+' bends  /  '+q.checks.mounts+' mounts  /  '+q.checks.stations+' stations'
export const holdLine=(q:SwapCheck)=>q.checks.held.length?'Incomplete paths on hold   /   '+q.checks.held.map(shortName).join(', '):'Checked frame points, post and cockpit within 0.001 mm.'
export function swapDrawing(ctx:Scene,r:SwapCheck,w=128,h=65){
 const {doc,s}=ctx,g=doc.design.g
 const q=new Sheet(w,h,'Fork and wheel trial aligned at rear contact')
 const ids=activeIds(doc.design,s).filter(k=>!k.endsWith('L')&&k!=='bb')
 function state(trial:boolean){
   const a=trial?r.pitch:0,rr=(trial?r.rearDia:g.rearDia)*.5,fr=(trial?r.frontDia:g.frontDia)*.5
   const bike=(p:V)=>add(rot(sub(p,s.p.rear),a),pt(0,rr))
   const front=bike(trial?r.atSag.axle:s.p.front)
   const wheels=[[bike(s.p.rear),rr],[front,fr]] as const
   const posts=[s.p.stTop,s.p.post,s.p.clamp]
   const bars=[s.p.htTop,s.p.stemBase,s.p.bar,s.p.hands]
   const saddle=[add(s.p.saddle,vec(g.saddleTilt,-g.saddleLength*.5)),add(s.p.saddle,vec(g.saddleTilt,g.saddleLength*.5))]
   const paths=[...ids.map(id=>s.tubes[id].stations.map(p=>p.p)),posts,bars,saddle,[s.p.crown,trial?r.atSag.axle:s.p.front]].map(ps=>ps.map(bike))
   return {paths,wheels,bb:bike(s.p.bb),points:[...paths.flat(),...[...wheels].flatMap(([p,r])=>[add(p,pt(-r,0)),add(p,pt(r,0)),add(p,pt(0,r))])]}
 }
 const layers=[state(false),state(true)],all=layers.flatMap(k=>k.points)
 const lo=Math.min(...all.map(p=>p.x)),hi=Math.max(...all.map(p=>p.x)),top=Math.max(...all.map(p=>p.y))
 const scale=Math.min((w-7)/(hi-lo),(h-6)/top)
 const map=(p:V)=>pt(w/2+(p.x-(lo+hi)/2)*scale,h-2.2-p.y*scale)
 q.fill(0,0,w,h,C.sheet)
 q.line(3,h-2.2,w-3,h-2.2,.23,C.line)
 layers.forEach(({paths,wheels,bb},i)=>{
   const color=i?C.blue:C.orange,dash=i?[]:[1.3,.78]
   for(const [p,rad] of wheels){
     const v=map(p)
     q.circle(v.x,v.y,rad*scale,i?.56:.39,color,'',dash)
     if(i)q.circle(v.x,v.y,(rad-25)*scale,.32,C.line)
     q.circle(v.x,v.y,.64,.26,color,C.paper)
   }
   for(const path of paths)q.lines(path.map(map),i?.79:.42,color,dash)
   const p=map(bb)
   q.circle(p.x,p.y,1.33,.47,color,C.paper)
 })
 return q
}
export function swapSheet(ctx:PrintCtx,r:SwapCheck,fork:string){
 const q=newSheet(ctx,'Fork and wheel trial'),m=pageMargin(ctx),w=q.w-m*2,g=ctx.doc.design.g
 const y=head(q,ctx,'Fork & wheel trial',fork+'   /   '+pitchText(r)+'   /   Aligned at rear contact','At sag   /   mm')
 const rh=Math.min(7.75,(q.h-m-10-y-86)/16)
 const h=Math.min(73,q.h-m-10-y-rh*16-39)
 const half=w*.535
 q.place(swapDrawing(ctx,r,half,h),m,y)
 const x=m+half+4,ww=w-half-4,xx=x+ww
 const f=r.fork
 q.text(x,y+4,'CANDIDATE',3.04,C.ink,'bold')
 q.text(x,y+10,compact(f.ac)+' mm A–C   /   '+compact(f.rake)+' offset   /   '+compact(f.crownDepth)+' crown',3.08,C.navy,'plain','start',ww)
 q.text(x,y+15,compact(f.travel)+' travel   /   '+compact(f.sag)+' sag   /   '+compact(r.atSag.axleToCrown)+' sagged A–C',3.08,C.navy,'plain','start',ww)
 const wr=table(q,x,y+19,ww,[['Wheel',-16],['Tire',18],['Outside',24],['Rim',22]],(['front','rear'] as const).map(k=>[k==='front'?'Front':'Rear',...wheelLine(r,k)]),{size:2.87,h:6.25})
 q.text(x,wr+6,'– –   Original',3,C.orange,'bold')
 q.text(xx,wr+6,'Solid   /   Trial',3,C.blue,'bold','end')
 const t=y+h+4
 const ends=table(q,m,t,half,[['At rider sag',-38],['Original',22],['Trial',22],['Change',22]],swapRows(r),{h:rh,size:2.97,accent:[2]})
 q.text(x,t+4,'SAMPLED GAPS',3,C.ink,'bold')
 q.text(xx,t+4,'Target '+compact(g.minGap)+' mm',2.97,C.muted,'plain','end',ww*.48)
 gapRows(r).forEach(([name,val],i)=>{
   const p=t+12+i*7
   q.text(x,p,name,3.12,C.ink,'plain','start',ww*.7)
   const warn=val===null||val<(i===3?0:g.minGap)
   q.num(xx,p,val===null?'—':fmt(val,2),3.22,warn?C.orange:C.navy,'end')
   q.line(x,p+2.2,xx,p+2.2,.14,C.soft)
 })
 q.text(x,t+43,'GEOMETRY CHECK',3,C.ink,'bold')
 q.text(x,t+49,auditLine(r),3,C.muted,'plain','start',ww)
 q.text(x,t+55,holdLine(r),3,r.checks.held.length?C.orange:C.muted,'plain','start',ww)
 q.text(x,t+66,r.issues.length?'REVIEW IN DESIGN   /   '+r.issues.length:'COMPONENT CHECK',3,C.ink,'bold')
 const warnings=r.issues.slice(0,3).map(o=>o.text)
 const text=warnings.length?warnings:['Verify fork and wheel limits, hub spacing,','rotors, calipers and tire clearance.']
 text.forEach((v,i)=>q.text(x,t+72+i*5,v,3.04,warnings.length?C.orange:C.muted,'plain','start',ww))
 note(q,{x:m,y:ends+4,w,h:24},'Fixed frame   /   '+pitchText(r),[
  'Same welds, headset, saddle and hand positions on the frame. Dimensions above compare the two bikes on level ground.',
  'Straight ahead with a rigid rear end. Check real tire width and knobs, steering, full fork travel, mud and flex.',
  'Wheel presets can change rim and spoke settings. Confirm the selected components and review all design warnings.'
 ],!!(r.issues.length||r.checks.held.length||gapRows(r).some(([,v],i)=>v!==null&&v<(i===3?0:g.minGap))))
 foot(q,ctx,'Velodraft   /   Fork and wheel trial   /   Schematic only. Confirm fit on the bike.')
 return q
}
