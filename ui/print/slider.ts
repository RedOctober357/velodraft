import {V,Patch,Scene,shortName,shopName} from '../types'
import {pt,fmt,compact,polar,off,dist,mid,unit,perp,sub,add,mul,rot,signed,clamp} from '../math'
import {hardwareLabel} from '../rearPartsData'
import {C,Sheet,PrintCtx,newSheet,pageMargin,table,head,note,foot} from './draft'

export type Sliding={model:string,angle:number,lift:number,at:number,travel:number,position:number}
export type SlideRow={position:number,point:V,pitch:number,wheelbase:number,chainstay:number,drop:number,bbHeight:number,headAngle:number,seatAngle:number,links:number,gaps:Record<string,number>,limit:string,gap:number,joints:Record<string,{x:number,y:number,z:number,actual:V,local:V}>}
export type Slide={model:string,offset?:number,at:number,angle:number,lift:number,travel:number,track:V,front:V,back:V,samples:SlideRow[],base:SlideRow,trial:SlideRow,patch?:Patch,hold?:string,invalid:string[],maxDrift?:number,chains:{links:number,position:number,chainstay:number}[]}
export const sliders=[['dso22','Strato DSO-22'],['ds0001','Paragon DS0001'],['custom','Custom straight slot']] as const
export const sliderName=(name:string)=>sliders.find(([k])=>k===name)?.[1]||'Sliding dropout'
export const limiting=(id:string)=>/^(cs|ss)L?$/.test(id)?shortName(id):shopName(id)
export const slotGaps=(r:SlideRow)=>[Math.min(r.gaps.cs,r.gaps.csL),Math.min(r.gaps.ss,r.gaps.ssL),Math.min(r.gaps.st,r.gaps.bb??1e6)]
export const sideIds=(left:boolean)=>left?['csL','ssL']:['cs','ss']
export const worst=(r:Slide)=>[...r.samples,r.base,r.trial].reduce((a,b)=>a.gap<b.gap?a:b)

export function slotDrawing(scene:Scene,r:Slide,left=false,w=200,h=77){
 const q=new Sheet(w,h,'Axle travel and tire clearance')
 const ids=sideIds(left),g=scene.doc.design.g,s=scene.s
 const midX=w*.49, target=g.minGap
 q.fill(0,0,midX-1,h,C.sheet);q.fill(midX+1,0,w-midX-1,h,C.sheet)
 q.text(4,6,left?'NON-DRIVE SIDE':'DRIVE SIDE',2.95,C.navy,'bold')
 q.text(midX-5,6,'Front →',2.85,C.muted,'plain','end')
 q.text(midX+5,6,'MINIMUM TIRE GAP',2.95,C.navy,'bold')
 q.text(w-4,6,'mm',2.85,C.muted,'plain','end')
 // The two body axes rotate with the slot. The axle moves, the stay datums stay put.
 const ends=ids.map(id=>s.p[id+'ReferenceA']||s.tubes[id].a)
 const points=ids.map(id=>{
    const m=s.tubes[id],a=m.a
    const tangent=sub(m.stations[1].p,a)
    const dir=unit(pt(tangent.x,tangent.y))
    return add(a,mul(dir,34))
 })
 const all=[...ends,...points,r.track,r.front,r.back]
 const xs=all.map(v=>v.x),ys=all.map(v=>v.y)
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const scale=Math.min((midX-26)/Math.max(1,x1-x0),(h-34)/Math.max(1,y1-y0),1.1)
 const proj=(p:V)=>pt(midX/2+(p.x-(x1+x0)/2)*scale,h/2-1-(p.y-(y1+y0)/2)*scale)
 const ref=proj(r.track),f=proj(r.front),b=proj(r.back),p=proj(r.trial.point),prev=proj(r.base.point)
 const plot=new Sheet(midX-1,h)
 // Dashed construction ties identify the fixed endpoints. No invented casting outline.
 for(const end of ends)plot.lines([ref,proj(end)],.35,C.line,[1,.8])
 const start=polar(ref,-r.angle,midX),last=polar(ref,180-r.angle,midX)
 plot.lines([last,start],.24,C.line,[1.6,1.3])
 plot.lines([ref,f],.26,C.line,[1.6,1.3])
 for(const [i,id] of ids.entries()){
   const m=scene.s.tubes[id],path=m.stations.filter(t=>t.d<=34).map(t=>proj(t.p))
   if(path.length<2)path.push(proj(points[i]))
   const th=clamp(scale*m.stations[0].h,2.7,11)
   plot.lines(path,th,C.grid)
   plot.lines(path,th-.55,i?C.paper:C.pale)
   plot.lines(path,.32,C.muted,[1.5,1])
 }
 q.place(plot,0,0,1,{x:2,y:9,w:midX-5,h:h-20})
 q.lines([b,f],5.6,C.dark);q.lines([b,f],4.65,C.paper)
 for(const a of [b,f]){q.circle(a.x,a.y,2.8,0,'',C.dark);q.circle(a.x,a.y,2.32,0,'',C.paper)}
 q.lines([b,f],4.5,C.paper)
 q.circle(ref.x,ref.y,1.45,.35,C.muted,C.paper)
 q.line(ref.x-2,ref.y,ref.x+2,ref.y,.3,C.muted)
 q.line(ref.x,ref.y-2,ref.x,ref.y+2,.3,C.muted)
 if(dist(p,prev)>2.8)q.circle(prev.x,prev.y,2,.35,C.muted,'',[1,.6])
 q.circle(p.x,p.y,2.5,.38,C.blue,C.pale)
 q.circle(p.x,p.y,.9,0,'',C.blue)
 for(const [i,end] of ends.entries()){
   const a=proj(end),v=pt(a.x+2.5,a.y+(i?-5.7:6))
   q.line(a.x,a.y,v.x,v.y,.3,C.dark)
   q.circle(a.x,a.y,1.25,.36,C.navy,C.paper)
   q.text(v.x,v.y+(i?-.8:2.7),i?'S':'C',3,C.navy,'bold','middle')
 }
 q.text(4,h-4,'C  chainstay     S  seatstay',2.8,C.muted,'plain','start',midX*.54)
 q.text(midX-5,h-4,fmt(r.trial.position,2)+' mm aft',3.05,C.blue,'bold','end',midX*.33)
 const base=midX+13,end=w-6,bottom=h-15,top=12
 if(r.invalid.length){
   q.text((base+end)/2,h/2-1,'Clearance on hold',3.6,C.red,'bold','middle')
   q.text((base+end)/2,h/2+5,'Resolve the bends first.',3.1,C.muted,'plain','middle')
   return q
 }
 const list=[...r.samples,r.base,r.trial].sort((a,b)=>a.position-b.position)
 const gaps=list.map(q=>q.gap)
 const hi=Math.ceil(Math.max(...gaps,target+1)+.4)
 const lo=Math.floor(Math.min(...gaps,target-1)-.4)
 const x=(d:number)=>base+(end-base)*d/r.travel, y=(n:number)=>bottom-(n-lo)*(bottom-top)/(hi-lo)
 for(const n of [hi,lo]){
   q.text(base-2,y(n)+.95,String(n),2.75,C.muted,'mono','end',8)
   q.line(base,y(n),end,y(n),.25,C.grid)
 }
 q.fill(base,y(target),end-base,bottom-y(target),'#fff0df')
 q.line(base,y(target),end,y(target),.34,C.orange,[1.8,1.1])
 q.text(base-2,y(target)+.95,compact(target,1),2.75,C.orange,'mono','end',8)
 q.lines(list.map(a=>pt(x(a.position),y(a.gap))),.7,C.navy)
 const a=r.trial,c=a.gap>=target?C.blue:C.red
 q.line(x(a.position),top,x(a.position),bottom,.3,c,[1.3,.7])
 q.circle(x(a.position),y(a.gap),1.5,.5,c,C.paper)
 for(const n of [0,r.travel/2,r.travel]){
    q.text(x(n),bottom+4,compact(n,2),2.8,C.muted,'mono',n===0?'start':n===r.travel?'end':'middle')
 }
 q.text(midX+5,h-4,'Travel aft (mm)',2.8,C.muted)
 q.text(w-4,h-4,limiting(a.limit)+'   '+fmt(a.gap,2)+' mm',3.05,c,'bold','end',(w-midX)*.52)
 return q
}
export function slideSheet(ctx:PrintCtx,r:Slide){
 const q=newSheet(ctx,'Sliding dropouts'),m=pageMargin(ctx),w=q.w-2*m,g=ctx.doc.design.g
 const n=(x:number)=>fmt(x,2)
 const a=r.trial
 const y=head(q,ctx,(r.model===g.sliderModel&&hardwareLabel(ctx.doc)||sliderName(r.model))+'   /   Axle trial',`${n(r.travel)} mm usable   /   ${n(r.angle)}° forward   /   ${n(r.lift)} mm lift   /   ${n(r.offset||0)} mm stop offset   /   ${n(a.position)} mm aft of stop`,'Position check   /   mm')
 const figH=Math.min(83,q.h-2*m-165)
 q.place(slotDrawing(ctx,r,false,w,figH),m,y)
 const rows=['cs','csL','ss','ssL'].map(id=>{
   const j=a.joints[id]
   return [shortName(id),n(j.x),n(j.y),n(j.actual.x),n(j.actual.y),n(j.z),r.invalid.length?'HOLD':n(a.gaps[id])]
 })
 const at=table(q,m,y+figH+3,w,[['Joint',-26],['Body X',21],['Body Y',21],['Axle X',21],['Axle Y',21],['Z',21],['Tire gap',24]],rows,{h:7.1,size:3.04})
 const positions=[['Forward stop',r.samples[0]],['As drawn',r.base],['Trial',a],['Rear stop',r.samples.at(-1)!]] as const
 const t=table(q,m,at+4,w,[['Axle',-34],['Aft',18],['Rear center',28],['BB height',25],['Head',19],['Smallest gap',28],['At',-25]],positions.map(([name,j])=>[name,n(j.position),n(j.chainstay),n(j.bbHeight),n(j.headAngle)+'°',r.invalid.length?'HOLD':n(j.gap),r.invalid.length?'—':limiting(j.limit)]),{accent:[2],h:7.1,size:3.01})
 const v=worst(r),bad=r.invalid.length||v.gap<g.minGap
 note(q,{x:m,y:t+4,w,h:24},r.invalid.length?'Gaps on hold. Resolve the marked stays.':'Lowest sampled gap   /   '+n(v.gap)+' mm at '+n(v.position)+' mm aft   /   '+limiting(v.limit)+'   /   target '+n(g.minGap)+' mm',[
    'Body coordinates are along and above the fixed track datum. Axle coordinates are forward and up on level ground.',
    'Z is measured from frame center toward drive. Pitch change '+fmt(Math.abs(a.pitch),3)+'°'+(Math.abs(a.pitch)<.0005?'':a.pitch>0?' CW':' CCW')+'. Stay joints remain fixed.',
    'Check both inserts, rotor, caliper, chain and actual tread through the full range. No brake envelope is assumed.'
 ],!!bad)
 foot(q,ctx,'Velodraft   /   Sliding dropout   /   Schematic only. Verify stops and clearance on the frame.')
 return q
}
