import type {V,Scene,TubeModel} from '../types'
import {pt,off,mid,clamp,along,fmt,compact,dist} from '../math'
import {rearSlice,Slice,StayPair,trialStation,projectedTube,projectRear,stationMax,tirePlan,sectionName,referenceStops} from '../rear'
import {C,PrintCtx,Sheet,newSheet,head,foot,pageMargin,note,table,keyRow,Box} from './draft'
import {tile} from './tile'
import {yokeWeb} from '../scene/yokeBody'
import {printedYoke} from './yoke'

const teal='#007C74'
export function pairPlot(ctx:Scene,pair:StayPair,at:number,full=false,box?:{w:number,h:number}){
 const {p,m,tubes}=ctx.s,g=ctx.doc.design.g
 const ids=[pair+'L',pair],t=ids.map(id=>tubes[id])
 const axes=t.map(q=>projectedTube(q,'plan'))
 const vertices=axes.flatMap(a=>a.outline)
 const arms=pair==='cs'?[printedYoke(ctx,true),printedYoke(ctx,false)]:[]
 const ext=Math.max(...vertices.map(a=>Math.abs(a.y)),...arms.flatMap(arm=>arm?.plan.map(p=>Math.abs(p.z))||[]),g.hubWidth/2+2,g.bbWidth/2)
 const lo=Math.min(...vertices.map(q=>q.x),p.rear.x-g.rearAxle/2),hi=Math.max(...vertices.map(q=>q.x),ctx.doc.design.tubes.bb.h/2)
 const w=box?box.w:hi-lo+41,h=box?box.h:ext*2+39
 const k=box?Math.min((w-20)/(hi-lo),(h-20)/(2*ext)):1
 const X=(x:number)=>w/2+(x-(hi+lo)/2)*k,Y=(z:number)=>h/2+z*k
 const map=(v:V)=>pt(X(v.x),Y(-v.y)),project=(v:V)=>map(projectRear(v,'plan'))
 const q=new Sheet(w,h,sectionName(pair)+' plan')
 const pen=full?.31:.24,font=full?3.75:2.86
 const front=X(0),rear=X(p.rear.x),center=Y(0),cut=X(p.rear.x+at)
 if(!full)q.box(0,0,w,h,.2,C.soft)
 const light=full?C.muted:C.line
 q.layer='TIRE'
 q.lines(tirePlan(ctx).map(map),pen*.9,light,[2,1],true,full?'':C.sheet)
 q.layer='DATUM'
 q.line(1,center,w-1,center,pen*.8,C.line,[7,2,1,2])
 for(const x of [rear,front])q.line(x,7,x,h-7,.16,C.line,[6,1.4,1,1.4])
 q.box(rear-g.rearAxle/2*k,Y(-g.hubWidth/2),g.rearAxle*k,g.hubWidth*k,pen,light,full?'':C.soft)
 if(arms[0]&&arms[1]&&!arms[1].part?.sidewinder){
    q.layer='STAY_HARDWARE'
    q.lines(yokeWeb(arms[1],arms[0]).plan.map(project),pen,C.muted,[],true,full?'':C.pale)
 }
 for(const arm of arms)if(arm){
    q.layer='STAY_HARDWARE'
    q.lines(arm.plan.map(project),pen,C.muted,[],true,full?'':C.pale)
 }
 q.layer='DATUM'
 if(g.bbPresent){
    const a=ctx.doc.design.tubes.bb.h*k
    q.box(front-a/2,Y(-g.bbWidth/2),a,g.bbWidth*k,pen,light,full?'':C.soft)
 }
 const bridge=pair==='cs'?'cbr':'sbr',support=tubes[bridge]
 if(support&&(pair==='cs'?g.enableCSBridge:g.enableSSBridge)){
    const a=project(support.a),b=project(support.b)
    q.lines([a,b],ctx.doc.design.tubes[bridge].h*k,C.soft)
    q.lines([a,b],pen,C.muted,[3,1])
 }
 for(let i=0;i<2;i++){
   const {axis,outline}=axes[i],tube=t[i]
   const color=!tube.form_ok?C.orange:i?C.blue:teal
   q.layer=i?'DRIVE':'LEFT'
   q.lines(outline.map(map),pen,color,[],true,full?'':C.pale)
   q.lines(axis.map(map),pen*.75,color,[4,1,1,1])
   for(const u of [tube.a,tube.b]){
     const a=project(u)
     q.cross(a.x,a.y,full?3:1.6,C.ink)
   }
   if(full){
      for(const b of tube.bends){
        for(const u of [b.start,b.end]){
          const a=project(u)
          q.circle(a.x,a.y,1.3,.22,color,C.paper);q.cross(a.x,a.y,1.7,color)
        }
      }
   }
 }
 q.layer='NOTES'
 const bottom=h-4.7
 q.text(3.5,5,'LEFT   /   NON-DRIVE',font,teal,'bold')
 q.text(3.5,bottom,'RIGHT   /   DRIVE',font,C.blue,'bold')
 q.text(w-3.5,5,'FRONT   >',font,C.ink,'bold','end')
 q.text(w-3.5,bottom,'BB',font,C.ink,'bold','end')
 q.line(cut,7,cut,h-7,.3,C.orange,[5,1.3])
 const left=clamp(cut,full?47:29,w-(full?28:19)),width=full?30:21
 const title=fmt(at,2)+' mm'
 q.fill(left-width/2,center-font*1.08,width,font*2.16,C.paper)
 q.text(left,center+.34*font,title,font,C.orange,'mono','middle',width-.5)
 if(full){
   if(at>42)q.text(rear+g.rearAxle/2+4,center-4,'AXLE  0',3.2,C.ink,'bold')
   const sep=Y(ext)+10
   q.dim(pt(rear,sep),pt(front,sep),0,'Axle to BB   '+fmt(m.chainX,2),C.ink,3.55)
 }
 return q
}

function cutPlot(cut:Slice,w:number,h:number){
 const q=new Sheet(w,h,'Installed section')
 const pts=[...cut.left.curves.flat(),...cut.right.curves.flat()]
 const W=Math.max(44,...pts.map(p=>Math.abs(p.x))),ys=pts.map(p=>p.y)
 const min=pts.length?Math.min(...ys):-20,max=pts.length?Math.max(...ys):20
 const k=Math.min((w-15)/(W*2),(h-18)/Math.max(1,max-min))
 const at=(p:V)=>pt(w/2+p.x*k,h/2+((max+min)/2-p.y)*k)
 q.line(w/2,0,w/2,h,.16,C.line,[6,1,1,1])
 if(!pts.length){q.text(w/2,h/2,'No stay at this section',3.1,C.muted,'plain','middle');return q}
 for(const a of cut.tire)q.lines(a.map(at),.2,C.line,[],true,C.sheet)
 for(const a of cut.ring)q.lines(a.map(at),.2,C.muted,[],true,C.soft)
 for(const s of [cut.left,cut.right]){
   const color=s.id.endsWith('L')?teal:C.blue
   for(const a of s.curves)q.lines(a.map(at),.32,s.valid?color:C.orange,[],true,C.pale)
   for(const b of s.centers){
      const u=at(b.p);q.cross(u.x,u.y,2,color)
   }
 }
 if(cut.inside!==null&&cut.inside>0){
   const a=at(pt(cut.left.hi,max)),b=at(pt(cut.right.lo,max))
   q.dim(a,b,-5,fmt(cut.inside,2)+' inside',C.navy,3)
 }
 return q
}

export function rearSheets(ctx:PrintCtx,pair:StayPair,position?:number,full=false){
 const {s,doc}=ctx,{g}=doc.design,{p,m,tubes}=s
 const name=sectionName(pair)
 const at=clamp(position??trialStation(ctx,pair),0,stationMax(ctx))
 const valid=tubes[pair].form_ok&&tubes[pair+'L'].form_ok
 if(full){
    if(!valid)throw Error('Fix the bends on both stays before making an installed plan.')
    return tile(pairPlot(ctx,pair,at,true),ctx,name+' pair   /   top view',
       'Installed projection   /   Drive below   /   Front right   /   Orange line '+fmt(at,2)+' mm forward of the axle. Check the scale.')
 }
 const cut=rearSlice(ctx,at,pair)
 const q=newSheet(ctx,name+' pair'),b=pageMargin(ctx),w=q.w-b*2
 const y=head(q,ctx,name+' pair   /   from above',
  'Front to the right. The section is measured horizontally from the axle. Outlines end at the nominal joints.','Reference   /   mm')
 const room=q.h-b-y-21,h=Math.min(room*.367,w*.47)
 q.place(pairPlot(ctx,pair,at,false,{w,h}),b,y)
 const x=b+w*.546,y2=y+h+5,h2=Math.min(room*.277,80)
 const dim=(n:number|null)=>n==null?'—':fmt(n,2)
 const header='SECTION   /   LOOKING FORWARD'
 q.text(b,y2+3.4,header,2.95,C.muted,'bold')
 q.text(x-5,y2+3.4,fmt(at,2)+' mm',3.1,C.orange,'mono','end')
 const box={x:b,y:y2+6,w:x-b-5,h:h2-8}
 q.box(box.x,box.y,box.w,box.h,.17,C.line)
 q.place(cutPlot(cut,box.w,box.h),box.x,box.y,1,box)
 q.text(b+2,y2+h2-4,'LEFT',2.6,teal,'bold')
 q.text(x-7,y2+h2-4,'DRIVE',2.6,C.blue,'bold','end')
 const rows=[
  ['Inside span',dim(cut.inside)],['Center spacing',dim(cut.span)],['Outside span',dim(cut.outside)],
  ['Midpoint offset',cut.middle==null?'—':Math.abs(cut.middle)<.005?'Centered':fmt(Math.abs(cut.middle),2)+(cut.middle>0?' drive':' left')],
  ['Hub OLD',compact(g.hubWidth)],['Bare frame width',m.bareFrameMin!==m.bareFrameMax?compact(m.bareFrameMin)+'–'+compact(m.bareFrameMax):compact(m.bareFrameMin)],
  ['Axle to BB (X)',fmt(m.chainX,2)]
 ]
 rows.forEach(([k,v],j)=>keyRow(q,x,y2+4+j*(h2-6)/rows.length,w*.454,k,v))
 const after=table(q,b,y2+h2+2,w,[['Stay',-33],['From A',32],['From CL',31],['Y from BB',30],['Inside',29],['Outside',29]], [cut.left,cut.right].map((a,j)=>{
    const u=a.valid&&a.centers.length===1?a.centers[0]:undefined
    return [j?'Drive':'Left',dim(u?.d??null),dim(u?Math.abs(u.p.x):null),dim(u?.p.y??null),dim(a.valid?j?a.lo:-a.hi:null),dim(a.valid?j?a.hi:-a.lo:null)]
 }),{h:7.3,accent:[1,2]})
 note(q,{x:b,y:after+4,w,h:23},valid?'Datums and projection':'HOLD   /   Resolve stay bends before using these dimensions',[
   'From A follows the stay from the dropout joint. From CL, inside and outside are lateral offsets from the frame center plane.',
   'The section intersects the untrimmed outer profiles. It excludes the bridge, dropouts and yoke. Compare with actual parts.',
   'A top view can show overlapping parts at different heights. Use the clearance report to check the closest gaps.'
 ],!valid)
 foot(q,ctx,'Velodraft    /    Installed stay pair    /    Confirm hub and frame datums at the axle')
 return [q]
}
