// Maker drawings use the same finished outline as CAD. Only the selected
// bag enters these sheets. Art is a separate opt-in proof in the export kit.
import type {Scene,Print,V,Mount,Unit} from '../types'
import {mountFaces,mountEnds,mountDefault} from '../mountModel'
import {firstPrefs,shopName} from '../types'
import type {BagPlan,BagSide,BagPose,Fastener,Cloth} from '../bagModel'
import {bagCount,bagTitle} from '../bagModel'
import {ties,type Tie} from '../bags/mounts'
import {pt,dist,fmt,fmtU,compact,displayDigits,off,sub,dot,clamp,mid} from '../math'
import {type BagShape,bagAxes,bagShape,panelWorld,panelLocal,placementName,sideLabel,alongEdge} from '../output/bagShape'
import {panelPath,zipperRows} from '../output/bagOutline'
import {Sheet,C,head,foot,table,pageMargin,newSheet,note,keyRow,type Box,type PrintCtx} from './draft'
import {tile} from './tile'
import {frameArt,frameDefault,extent} from './frame'

export type BagSheetOptions={mode?:'maker'|'template'|'both',side?:BagSide,details?:boolean,bike?:boolean,unit?:Unit,digits?:number}
export type BagContext=Scene&{print:Print}
// Round only the displayed lengths. Paths, placements and tiles always use
// the original millimeter values, even when two labels round to the same number.
export function bagRounding(unit:Unit='mm',digits?:number){
 const d=displayDigits(digits)
 return 'Length labels rounded to '+fmt(10**-d,d)+' '+unit+
   (d===0||unit==='in'&&d===1?' · Small values may round to zero':'')
}
function labels(spec:BagPlan['spec'],{unit='mm',digits}:BagSheetOptions){
 const d=displayDigits(digits)
 const value=(n:number)=>fmtU(n,unit,d)
 const axes=spec.sideProfile?'Front projection · X to your right, Y up from bar center. Rear datum gap '+value(spec.gap)+' '+unit+'.':bagAxes(spec,unit,d)
 return {unit,unitName:unit==='in'?'inches':'millimeters',value,length:(n:number)=>value(n)+' '+unit,
   axes,rounding:bagRounding(unit,d)}
}
type Job={ctx:PrintCtx,scene:Scene,plan:BagPlan,body:BagShape,title:string,caption:string}&ReturnType<typeof labels>
const places=(n:number)=>fmt(n,2)
const mm=(n:number)=>places(n)+' mm'
const tagName=(body:BagShape)=>body.name+(body.poses[0].side==='center'?'':' · '+placementName(body.poses))

function job(scene:BagContext,i:number,opt:BagSheetOptions):Job{
 const original=scene.s.bags?.[i],body=bagShape(original,opt.side)
 // A one-sided export can omit the opposite fastener group. Steering and
 // whole-bike fit warnings still apply, even if the turn is to that side.
 const side=body.poses.length===1?body.poses[0].side:'center'
 const plan=side==='center'?original:{...original,warnings:original.warnings.filter(text=>{
    const hand=/^Attachment \d+ · (left|right) · /.exec(text)?.[1]
    return !hand||hand===side
 })}
 const title=opt.details?bagTitle(plan.spec):body.name
 const caption=body.poses[0].side==='center'?'1 bag':placementName(body.poses)+'   /   '+body.poses.length+' '+(body.poses.length===1?'bag':'bags')
 // Never pass a bike title, revision or custom shop stamp to the title block.
 const ctx:PrintCtx={...scene,shop:firstPrefs.shop,doc:{...scene.doc,name:title,revision:'—'},print:{...scene.print,stamp:'Velodraft   /   Bag designer'}}
 return {ctx,scene,plan,body,title,caption,...labels(plan.spec,opt)}
}
function stamp(q:Sheet,j:Job){
 if(!q.heading)return
 const item=q.items[q.heading.revision]
 if(item.type==='text')item.value=j.title+'   /   '+j.caption
}
function sheet(j:Job,title:string,description:string,scale='Reference'){
 const q=newSheet(j.ctx,title),m=pageMargin(j.ctx)
 const y=head(q,j.ctx,title,description,scale+'   /   '+j.unit)
 stamp(q,j)
 return {q,y,m,w:q.w-2*m,b:q.h-m-12}
}
function finish(j:Job,q:Sheet,text='Bag maker   /   Finished dimensions   /   Confirm allowances separately'){
 foot(q,j.ctx,j.rounding+'   /   '+text)
 return q
}
const names:Record<Fastener,string>={wrap:'Hook & loop',lace:'Lacing',webbing:'Webbing',bolts:'Bolts',cage:'Cage'}
const screen=(a:V,b:V,k:number)=>(v:V)=>pt(b.x+(v.x-a.x)*k,b.y-(v.y-a.y)*k)
function profile(q:Sheet,j:Job,box:Box,showDims:boolean,flip=false,extra:V[]=[]){
 const {body}=j
 const {x,y,w,h}=box
 let {left,right,top,bottom}=body.bounds
 for(const v of extra){left=Math.min(left,v.x);right=Math.max(right,v.x);top=Math.max(top,v.y);bottom=Math.min(bottom,v.y)}
 const width=right-left,height=top-bottom
 const k=Math.min((w-28)/width,(h-26)/height)
 const project=screen(pt((left+right)/2,(bottom+top)/2),pt(x+w/2+(showDims?4:0),y+h/2+(showDims?4:0)),k)
 const map=(p:V)=>project(flip?pt(left+right-p.x,p.y):p)
 q.box(x,y,w,h,.2,C.soft,C.sheet)
 q.path(panelPath(body,map),.42,C.navy,C.paper)
 if(showDims){
   const a=map(pt(left,top)),b=map(pt(right,top)),c=map(pt(left,bottom))
   q.dim(a,b,-6,j.length(width),C.blue,2.95,true)
   q.dim(a,c,6,j.length(height),C.blue,2.95,true)
 }
 // Place only the labels that fit. Every position is retained in the table.
 const placed:V[]=[]
 const edge=body.path.flatMap(s=>s.kind==='line'?[map(s.a)]:
    Array.from({length:18},(_,i)=>map(alongEdge(s,i/18))))
 const crosses=(p:V)=>edge.some((a,i)=>{
   const b=edge[(i+1)%edge.length],u=sub(b,a)
   return dist(p,mid(a,b,clamp(dot(sub(p,a),u)/Math.max(1e-12,dot(u,u)),0,1)))<3.45
 })
 const tag=(p:V,key:string,col:string)=>{
   const here=map(p)
   q.circle(here.x,here.y,.75,0,'',col)
   for(const [dx,dy] of [[4,-4],[-4,-4],[4,4],[-4,4],[8,0],[-8,0],[0,8],[0,-8],[7,-7],[-7,-7],[7,7],[-7,7]]){
     const t=off(here,dx,dy)
     if(t.x<x+3.5||t.x>x+w-3.5||t.y<y+3.5||t.y>y+h-3.5||placed.some(other=>dist(t,other)<6.2))continue
     if(showDims&&(t.x<map(pt(left,top)).x-1||t.y<map(pt(left,top)).y-1)||crosses(t))continue
     q.lines([here,t],.17,col)
     q.tag(t.x,t.y,key,2.85,col)
     placed.push(t)
     break
   }
 }
 return {map,tag,k}
}
function summary(j:Job){
 const {plan:p,body:t}=j,spec=p.spec,cloth=spec.finish,n=t.poses.length
 const shaped=!!t.sideProfile,pipe=spec.kind==='bar'?undefined:cloth?.piping
 const {q,y,m,w,b}=sheet(j,'Bag specification',shaped?
   'Front projection · X to your right, Y up from the bar center. Bar gap '+j.length(spec.gap)+'. See the side profile for depth.':j.axes)
 const count=bagCount(spec),one=p.liters/count,total=one*n
 const stats=[
  [shaped?'Projected width':'Panel X span',j.length(t.bounds.w)],[shaped?'Projected height':'Panel Y span',j.length(t.bounds.h)],
  [shaped?'Nominal depth':spec.kind==='handlebar'?'Front depth':spec.kind==='bar'?'Roll width':spec.kind==='fork'?'Thickness':'Across bike',j.length(t.width)],
  [n>1?'Pair envelope':'Envelope',places(total)+' L']
 ]
 for(const [i,[label,value]] of stats.entries()){
   const span=w/4,x=m+i*span
   q.fill(x,y,span-.5,16.3,i===3?C.pale:C.sheet)
   q.text(x+2.3,y+5.6,label,2.95,C.muted,'bold','start',span-5)
   q.num(x+2.3,y+12.5,value,3.85,i===3?C.blue:C.ink,'start',span-5)
 }
 const top=b-66-(pipe?8.4:0)
 const {tag}=profile(q,j,{x:m,y:y+20,w,h:top-y-26},true)
 const seen=new Set<number>()
 for(const s of t.path){
   if(!seen.has(s.i))tag(s.a,String(s.i+1),C.blue)
   seen.add(s.i)
 }
 q.text(m,top,'Materials per bag',3.55,C.navy,'bold','start',w*.38)
 q.text(m+w,top,shaped?'Projected perimeter '+j.length(t.perimeter):'Perimeter '+j.length(t.perimeter)+'   /   Edge band '+j.length(t.width),3.1,C.ink,'mono','end',w*.62)
 const materials:[string,number,Cloth|undefined][]=[
   ['2 panels',(shaped?p.panelArea??0:2*t.area)/100,cloth?.face],
   [shaped?'Gusset':'Edge band',(shaped?p.gussetArea??0:t.perimeter*t.width)/100,cloth?.edge],
   ['Patches',cloth?.patchArea??0,cloth?.reinforcement]
 ]
 for(const [i,[label,area,material]] of materials.entries()){
   const a=top+3+8.4*i
   if(i%2===0)q.fill(m,a,w,8.4,C.sheet)
   if(material)q.box(m+1.7,a+1.6,5.2,5.2,.15,C.line,material.color)
   q.text(m+9,a+5.25,label,2.95,C.ink,'bold','start',w*.17-8)
   q.text(m+w*.18,a+5.25,material?.name||'To specify',3.05,C.ink,'plain','start',w*.37)
   q.num(m+w*.69,a+5.25,material?.color||'—',2.95,C.muted,'end',w*.13)
   q.num(m+w*.84,a+5.25,material?compact(material.gsm,1)+' g/m²':'—',2.95,C.muted,'end',w*.145)
   q.num(m+w-1.8,a+5.25,area?compact(area,1)+' cm²':'—',2.95,C.ink,'end',w*.145)
 }
 const trim=(label:string,hex:string|undefined,x:number)=>{
   if(hex)q.box(x,top+31,4,4,.15,C.line,hex)
   q.text(x+5.8,top+34.2,label+' '+(hex||'to specify'),2.95,C.muted,'plain','start',w*.25-7)
 }
 trim('Trim',cloth?.trim,m+1.7)
 const zips=zipperRows(p)
 if(zips.length===1)trim('Zip',zips[0].color,m+w*.25)
 else q.text(m+w*.26,top+34.2,zips.length?zips.length+' zippers per bag':'No zipper',2.95,C.muted,'plain','start',w*.23)
 const mass=p.totalGrams!=null?p.totalGrams/count:spec.grams||p.fabricGrams||0
 const fabric=p.fabricGrams?fmt(p.fabricGrams,1)+' g':'—'
 const weight=spec.grams?'Fabric '+fabric+'   /   '+fmt(mass,1)+' g entered':p.fabricGrams?'Fabric estimate   '+fabric:'Weight to specify'
 q.text(m+w,top+34.2,weight,3,C.ink,'bold','end',w*.48)
 if(pipe){
   q.fill(m,top+38.5,w,7.8,C.sheet)
   q.box(m+1.7,top+39.8,5.2,5.2,.15,C.line,pipe.color)
   q.text(m+9,top+43.5,'Sewn piping',3,C.ink,'bold','start',w*.2-10)
   q.num(m+w*.21,top+43.5,pipe.color,3,C.muted,'start',w*.13)
   q.text(m+w*.35,top+43.5,'Finished diameter '+j.length(pipe.diameter),3,C.navy,'bold','start',w*.31)
   q.text(m+w-1.8,top+43.5,'Both seams within finished size',2.95,C.ink,'plain','end',w*.32)
 }
 const warnings=p.warnings.length
 note(q,{x:m,y:b-27,w,h:26},warnings?'Check fit   /   '+warnings+' '+(warnings===1?'item':'items')+' under Fit review':'Confirm the build with the maker',[
    'Use the finished dimensions. Add seam, zip, binding, reinforcement and closure allowances for your construction.',
    'Volume describes the outside envelope before seams, compression or hardware. The fabric estimate omits trim and hardware.',
    shaped?'Front and zipper views are projections. Develop flat patterns from the shaped surfaces before cutting.':
    n>1?'Mirror the panel for the left side. Double the materials. Each bag is '+places(one)+' L.':t.poses[0].side==='left'?
    'The drawing shows the right-side view. Reverse the outline to see the left panel from outside. Keep artwork upright.':
    'Use the numbered perimeter table for the finished path. Check clearance and fasteners on the actual bike.'
 ],warnings>0)
 return finish(j,q)
}

function sideProfile(j:Job){
 const stations=j.body.sideProfile
 if(!stations)return []
 const {plan,body}=j,gap=plan.spec.gap
 const ys=(plan.profile??[]).map(p=>p.y)
 const bottom=ys.length?Math.min(...ys):body.bounds.bottom
 const height=(ys.length?Math.max(...ys):body.bounds.top)-bottom
 const rows=stations.map(({level,back,front},i)=>({
   id:String(i+1),rise:level*height,y:bottom+level*height,
   rear:back*body.width,front:front*body.width,depth:(front-back)*body.width
 }))
 const {q,m,y,w,b}=sheet(j,'Handlebar side profile','Rear to the left · forward to the right. Measure heights from the bottom of the front projection.')
 const rowH=clamp((b-y-125)/(rows.length+1),6.8,9)
 const tableY=b-35-rowH*(rows.length+1),h=tableY-y-5
 const plot=w*.66,rail=m+plot+3,railW=w-plot-6
 const k=Math.min((plot-31)/(body.width+gap),(h-24)/height)
 const x=m+plot/2+(gap-body.width)*k/2,base=y+h/2+height*k/2
 const point=(forward:number,rise:number)=>pt(x+forward*k,base-rise*k)
 const start=point(-gap,height),datum=point(0,height),end=point(body.width,height)
 q.box(m,y,w,h,.2,C.soft,C.sheet)
 q.lines([datum,end,point(body.width,0),point(0,0)],.2,C.line,[1.4,1.2],true,C.paper)
 q.line(start.x,start.y,start.x,base,.4,C.orange,[1.6,.9])
 const back=rows.map(r=>point(r.rear,r.rise)),front=rows.map(r=>point(r.front,r.rise))
 q.lines([...front,...back.slice().reverse()],.45,C.navy,[],true,C.pale)
 // Close station levels can be only 1% apart. Fan the leaders into a
 // separate numbered column without moving any dimensioned points.
 const spacing=Math.min(5.8,(h-8)/(rows.length-1)),idX=m+plot-5
 let nextY=y+h-4
 for(const [i,r] of rows.entries()){
   const a=back[i],b=front[i]
   if(i>0&&i<rows.length-1)q.lines([a,b],.2,C.blue,[1,.8])
   for(const p of [a,b])q.circle(p.x,p.y,.63,.2,C.navy,C.paper)
   const idY=clamp(b.y,y+4+(rows.length-i-1)*spacing,nextY)
   q.lines([off(b,.8,0),pt(end.x+1.5,b.y),pt(idX-2.35,idY)],.16,C.muted)
   q.tag(idX,idY,r.id,2.35)
   nextY=idY-spacing
 }
 q.dim(datum,end,-6,j.length(body.width),C.blue,2.95,true)
 q.dim(start,point(-gap,0),6,j.length(height),C.blue,2.95,true)
 if(gap>0)q.dim(point(-gap,0),point(0,0),6,j.length(gap),C.orange,2.9,true)
 const rTop=y+(h-52)/2
 q.line(rail-3,y+4,rail-3,y+h-4,.2,C.soft)
 q.text(rail,rTop+4,'Finished dimensions',3.35,C.navy,'bold','start',railW)
 const depths=rows.map(r=>r.depth)
 const values:[string,number][]=[['Height',height],['Nominal depth',body.width],['Minimum depth',Math.min(...depths)],['Maximum depth',Math.max(...depths)],['Datum gap',gap]]
 values.forEach(([label,n],i)=>keyRow(q,rail,rTop+11+i*6.2,railW,label,j.length(n),i===4?C.orange:C.ink))
 q.line(rail,rTop+42,rail+7,rTop+42,.4,C.orange,[1.6,.9])
 q.text(rail+9,rTop+43,'Bar tangent',2.9,C.muted,'plain','start',railW-9)
 q.line(rail,rTop+48,rail+7,rTop+48,.3,C.line,[1.4,1.2])
 q.text(rail+9,rTop+49,'Nominal envelope',2.9,C.muted,'plain','start',railW-9)
 table(q,m,tableY,w,[['#',-10],['Height',22],['Panel Y',23],['Rear inset',24],['Front reach',27],['Depth',23],['Bar gap',23]],
   rows.map(r=>[r.id,...[r.rise,r.y,r.rear,r.front,r.depth,gap+r.rear].map(j.value)]),{h:rowH,size:3,accent:[5]})
 note(q,{x:m,y:b-30,w,h:29},'Reading the stations   /   '+j.unitName,[
   'Panel Y starts at bar center. Join each face with straight lines. The left edge of the gray box marks the rear datum.',
   'Measure rear inset and front reach forward from the rear datum. Subtract rear inset from front reach for local depth.',
   'Bar gap runs horizontally from the bar tangent to the rear face. Check the actual controls and loaded clearance.',
   'Use this profile with the front projection. Develop both faces and the gusset before adding seam allowances.'
 ])
 return [finish(j,q,'Side profile   /   Station numbers run from bottom to top')]
}
function edgeSheets(j:Job){
 let space:{q:Sheet,box:Box}|undefined
 const shaped=!!j.body.sideProfile
 const data:{edge:string[],controls?:string[]}[]=j.body.path.map(s=>{
   const arc=s.kind==='arc',cubic=s.kind==='curve'
   return {edge:[String(s.i+1),arc?'R '+j.value(s.radius!)+' · '+compact(Math.abs(s.sweep!)*180/Math.PI,2)+'° '+(s.sweep!>0?'CCW':'CW'):cubic?'Cubic':'Straight',
    j.value(s.a.x),j.value(s.a.y),j.value(s.b.x),j.value(s.b.y),j.value(s.length)],
    controls:!cubic?undefined:['','Handles 1 / 2',j.value(s.c1!.x),j.value(s.c1!.y),j.value(s.c2!.x),j.value(s.c2!.y),'']}
 })
 const pages:Sheet[]=[]
 for(let start=0;start<data.length;){
   const {q,y,m,w,b}=sheet(j,shaped?'Projected front perimeter':'Finished perimeter',j.axes,'Coordinates')
   const room=Math.floor((b-y-35)/7.8)-1
   const rows:string[][]=[]
   while(start<data.length&&rows.length+(data[start].controls?2:1)<=room){
     const {edge,controls}=data[start++]
     rows.push(edge)
     if(controls)rows.push(controls)
   }
   const low=table(q,m,y,w,[['Pt',-10],['Path',-38],['Start X',20],['Start Y',20],['End X',20],['End Y',20],['Length',22]],rows,{h:7.8,size:3,accent:[6]})
   space={q,box:{x:m,y:low+6,w,h:b-41-low}}
   note(q,{x:m,y:b-30,w,h:29},'Follow the rows in order   /   '+j.length(j.body.perimeter)+(shaped?' around the projection':' around one panel'),[
    'The point number follows the drawing. An arc starts and ends where the straight edges meet the rounded corner.',
    shaped?'CW and CCW follow the front view. Lengths follow the projection. Develop the sloping seams before cutting.':
    'Arc turns use the panel view. CW turns clockwise. CCW turns counterclockwise. Lengths follow the finished edge.',
    'For a cubic, read the two handle coordinates on the next line, first under Start and second under End.',
    'Rounded coordinates can coincide. Use the DXF or SVG for the full-precision outline, closed back to the first point.'
   ])
   q.name+=' · '+(pages.length+1)
   pages.push(finish(j,q,'Perimeter   /   Sheet '+(pages.length+1)))
 }
 return {pages,space}
}
function faceName(p:BagPlan,face:ProofFace){
 const fork=p.spec.kind==='fork',handlebar=p.spec.kind==='handlebar'
 return face==='edge'?'Gusset':face==='outer'?fork?'Outboard':handlebar?'Front':'Drive side':fork?'Inboard':handlebar?'Bar side':'Non-drive'
}
function openings(j:Job){
 const all=zipperRows(j.plan),pages:Sheet[]=[]
 const shaped=!!j.body.sideProfile
 const left=j.body.poses.length===1&&j.body.poses[0].side==='left',pair=j.body.poses.length===2
 for(const face of ['outer','inner'] as const){
   const zips=all.filter(z=>z.face===face),name=faceName(j.plan,face)
   const flip=(face==='inner')!==left
   for(let start=0;start<zips.length;start+=8){
     const rows=zips.slice(start,start+8),number=1+start/8
     const warn=rows.flatMap(({id,length},i)=>!length||j.plan.warnings.some(s=>/^Zipper /.test(s)&&new RegExp('zipper '+id+'\\b','i').test(s))?[i]:[])
     const title='Zippers   /   '+name+(shaped?' projection':'')+(zips.length>8?'   /   '+number:'')
     const {q,m,y,w,b}=sheet(j,title,(pair?'Right bag shown. ':'')+'View from outside the '+face+' panel. Positive X runs '+(flip?'left':'right')+'. Positive Y runs up.')
     const h=b-y-44-(rows.length+1)*8.5
     const extra=rows.flatMap(({a,b,width})=>[a,b].flatMap(p=>[off(p,-width/2,-width/2),off(p,width/2,width/2)]))
     const {map,k,tag}=profile(q,j,{x:m,y,w,h},false,flip,extra)
     q.layer='ZIPPER_REFERENCE'
     for(const z of rows){
       const a=map(z.a),b=map(z.b)
       q.lines([a,b],Math.max(.6,z.width*k),z.color)
       q.lines([a,b],.68,C.paper)
       q.arrow(a,mid(a,b,.77),C.paper,.56,3.3)
       q.arrow(a,mid(a,b,.76),C.navy,.24,2.6)
       q.lines([mid(a,b,.76),b],.24,C.navy)
       q.box(b.x-1,b.y-1,2,2,.32,C.navy,C.paper)
     }
     for(const z of rows){
       const a=map(z.a)
       q.circle(a.x,a.y,1.25,.28,C.navy,C.paper)
       tag(z.a,String(z.id),C.blue)
     }
     q.layer='LINEWORK'
     const top=y+h+3
     table(q,m,top,w,[['ID',-11],['A · pull X',20],['A · pull Y',20],['B · end X',20],['B · end Y',20],[shaped?'Projected':'Length',20],['Width',17],['Color',32]],
       rows.map(z=>[String(z.id),j.value(z.a.x),j.value(z.a.y),j.value(z.b.x),j.value(z.b.y),j.value(z.length),j.value(z.width),z.color]),
       {h:8.5,size:3,accent:[5],warn})
     for(const [i,z] of rows.entries())q.box(m+w*.8+1,top+8.5*(i+1)+1.9,4.7,4.7,.17,C.line,z.color)
     note(q,{x:m,y:b-35,w,h:34},'A to B   /   pull starts at the circle and travels toward the square',[
       'Coordinates in '+j.unitName+' match the '+(shaped?'projected':'finished')+' perimeter table, even when this outside view is reversed.',
       'Table basis   /   '+j.axes,
       shaped?'A to B is the projected length. Measure the zipper along the shaped surface and allow for the pull, tape and stops.':
       'Length runs from pull to stop. Confirm tape, stop, slider and seam allowances with the maker before cutting.',
       (warn.length?'Check highlighted rows under Fit review. ':'')+(pair?'Mirror this layout on the left. ':'')+'The colored paths show position only. Do not cut here.'
     ],warn.length>0)
     pages.push(finish(j,q,name+' panel   /   Zipper placement   /   '+number+' of '+Math.ceil(zips.length/8)))
   }
 }
 return pages
}
function mountName(a:Tie){
 return ({bar:'Handlebar',fork:'Fork leg',post:'Seatpost',saddle:'Saddle',rails:'Rails',stem:'Stem'} as Record<string,string>)[a.spec.tube]||shopName(a.spec.tube)||a.spec.tube
}
function mounts(j:Job,pose:BagPose,review:string[]){
 const items=ties(j.scene,j.plan,pose)
 const side=pose.side==='center'?'':sideLabel(pose.side)+'   /   '
 for(const [i,spec] of (j.plan.spec.attachments??[]).entries()){
   const count=items.filter(t=>t.row===i+1).length
   if(count<spec.count)review.push(side+'Attachment '+(i+1)+' · '+(spec.count-count)+' of '+spec.count+' positions unresolved. Confirm the support before placing '+names[spec.kind].toLowerCase()+'.')
 }
 if(!items.length)return []
 const pages:Sheet[]=[]
 for(let start=0;start<items.length;){
   const {q,y,m,w,b}=sheet(j,side+'Attachments',j.axes)
   const room=Math.min(15,Math.floor((b-y-122)/8)-1)
   const rows=items.slice(start,start+room)
   const h=b-y-49-(rows.length+1)*8
   const {tag}=profile(q,j,{x:m,y,w,h},false)
   const data=rows.map((a,i)=>{
     const k=start+i+1,p=panelLocal(pose,a.at)
     tag(p,String(k),C.navy)
     const status=a.status.length>14?'Review':a.status
     if(status!==a.status)review.push(side+'Mount '+k+' · '+a.status)
     return [String(k),names[a.spec.kind],a.row+' / '+a.number,mountName(a),j.value(a.station),j.value(a.spec.width),j.value(p.x),j.value(p.y),j.value(p.z),status]
   })
   table(q,m,y+h+3,w,[['ID',-10],['Method',-23],['Row / #',-16],['Host',-21],['Station',18],['Width',15],['Bag X',18],['Bag Y',18],['Offset',17],['Status',-26]],data,
     {h:8,size:2.95,accent:[4],warn:data.flatMap((a,i)=>['Check fork','Measured only','Review'].includes(a[9])?[i]:[])})
   note(q,{x:m,y:b-42,w,h:41},'Installation references   /   measure before fastening',[
     'ID matches this diagram. Row / # identifies the attachment group and the position within it. Proposed centers are unconfirmed.',
     j.body.sideProfile?'Bag X and Y use the front projection. Offset starts at half the nominal depth and increases forward.':
     'Bag X and Y locate the attachment on the panel. Offset measures from the mid-plane toward its outer face.',
     'Frame stations start at host end A and follow bends. Bar zero is the center. Positive is rider right, left in the front view.',
     j.scene.doc.design.forkBuild?'Fork stations start at blade end A and follow bends.':'Fork stations run up from the axle plane, parallel to the steering axis.',
     'Post stations run down from its head. Saddle stations run rearward from the rail clamp. Width is the fastener width.',
     (j.plan.spec.attachmentGap?'Min. edge gap '+j.length(j.plan.spec.attachmentGap)+'. ':'')+'Check loop length, zip access and loaded clearance. Use the boss drawing for drilling.'
   ])
   start+=rows.length
   q.name+=' · '+(pages.length+1)
   pages.push(finish(j,q,side+'Attachments   /   Sheet '+(pages.length+1)))
 }
 return pages
}
// A schematic of only the chosen bag. This view never imports local image
// layers, model files, logos, decals, customer notes or other bag outlines.
function installed(j:Job){
 const {scene,plan:p}=j
 const {q,m,y,w,b}=sheet(j,'Installed position','Side view · front to the right. The filled outline shows the selected bag in projection.')
 const opt={...frameDefault,dimensions:false,markup:false,paint:false}
 const bike={...scene,s:{...scene.s,bags:[],mounts:[],routes:[]}}
 const base=extent(bike,opt),poses=j.body.poses
 const h=b-y-(poses.length===2?88:73)
 const xs=p.outline.map(v=>v.x),ys=p.outline.map(v=>v.y)
 const x=Math.min(base.left,...xs),z=Math.min(base.bottom,...ys)
 const dx=Math.max(base.right,...xs)-x,dy=Math.max(base.top,...ys)-z
 const k=Math.min((w-10)/dx,(h-10)/dy)
 const at=screen(pt(x+dx/2,z+dy/2),pt(m+w/2,y+h/2),k)
 q.box(m,y,w,h,.18,C.soft,C.sheet)
 frameArt(q,bike,opt,at(pt(0,0)),k,{x:m,y,w,h})
 q.layer='BAG'
 q.lines(p.outline.map(at),.42,C.navy,[],true,C.blue)
 const visible=poses.find(a=>a.side==='right')??poses[0]
 if(Math.abs(visible.n.z)>.001)for(const z of zipperRows(p)){
   if((visible.n.z>0)!==(z.face==='outer'))continue
   const project=(v:V)=>at(panelWorld(visible,v,Math.sign(visible.n.z)*j.body.width/2))
   const a=project(z.a),b=project(z.b)
   q.lines([a,b],.7,C.paper)
   q.lines([a,b],.4,C.orange)
   q.circle(a.x,a.y,.72,.16,C.paper,C.orange)
 }
 for(const pose of poses)for(const t of ties(scene,p,pose)){
    const a=at(t.at),b=at(t.skin)
    q.lines([a,b],.32,C.orange)
    q.circle(a.x,a.y,.75,.15,C.navy,C.paper)
 }
 const end=table(q,m,y+h+4,w,[['Placement',-29],['Origin X',24],['Origin Y',24],['Origin Z',24],[j.body.sideProfile?'Nominal depth':'Thickness',22],['Volume',22]],poses.map(a=>[
   sideLabel(a.side),j.value(a.origin.x),j.value(a.origin.y),j.value(a.origin.z),j.length(j.body.width),places(p.liters/bagCount(p.spec))+' L'
 ]))
 const triple=(v:V)=>[v.x,v.y,v.z].map(a=>fmt(a,4)).join(', ')
 table(q,m,end+3,w,[['Basis',-17],['Panel X',46],['Panel Y',46],['Outer normal',46]],poses.map(a=>[sideLabel(a.side),triple(a.u),triple(a.v),triple(a.n)]),{size:2.9})
 note(q,{x:m,y:b-28,w,h:28},'Position   /   white dots show mounts, orange dots show visible zipper pulls',[
  'Mid-plane origin measured in '+j.unitName+' from the bottom bracket. Bike X forward, Y up and Z to the drive side.',
  'Direction vectors are unitless. STEP and STL use millimeters with axes X, −Z, Y.',
  (poses.length===2?'The pair overlaps in side view. ':'')+'Check steering, braking, suspension travel and loaded clearance before use.'
 ])
 return finish(j,q,'Reference only   /   Installed position')
}
function reviewSheets(j:Job,lines:string[],opt:BagSheetOptions,space?:{q:Sheet,box:Box}){
 const text:{value:string,heading:boolean}[]=[]
 const group=(name:string,rows:string[])=>{
   if(!rows.length)return
   text.push({value:name,heading:true})
   for(const row of rows)for(const line of row.split(/\r?\n/)){
     let left=line.trim()
     do{
       const nearSpace=left.lastIndexOf(' ',86)
       const k=left.length<=86?left.length:nearSpace>50?nearSpace:86
       text.push({value:left.slice(0,k),heading:false})
       left=left.slice(k).trimStart()
     }while(left)
   }
 }
 group('Fit review',j.plan.warnings)
 group('Attachment checks',lines)
 const fasteners=[...new Map(j.body.poses.flatMap(p=>ties(j.scene,j.plan,p)).map(item=>[item.row,item])).values()]
 group(j.plan.spec.attachments?'Attachment groups':'Suggested attachment groups',fasteners.map(a=>{
   const {tube,kind,count,pitch,offset,color,below}=a.spec
   let host=mountName(a)
   if(!['bar','saddle','post','fork'].includes(tube)){
      const q=mountDefault(tube as Mount['tube'])
      host+=' · '+mountFaces(q)[below?1:0]+' · from '+mountEnds(q.tube)[0].toLowerCase()
   }
   return a.row+' · '+names[kind]+' · '+host+' · '+color+(a.spec.mirrored?' · mirrored pair · '+j.length(pitch/2)+' each side':count>1?' · '+j.length(pitch)+' pitch':'')+(offset?' · '+j.length(offset)+(a.spec.mirrored?' outward':' along host'):'')
 }))
 if(opt.details&&j.plan.spec.notes?.trim())group('Construction notes',[j.plan.spec.notes])
 const out:Sheet[]=[]
 while(text.length){
   const inline=!out.length&&space&&space.box.h>=text.length*6.6?space:undefined
   const {q,m,w,y,b}=inline?{q:inline.q,m:inline.box.x,w:inline.box.w,y:inline.box.y,b:inline.box.y+inline.box.h}
    :sheet(j,'Construction review','Resolve fit warnings with the maker before cutting fabric or adding fittings.')
   const capacity=Math.floor((b-y)/6.6)
   const chunk=text.splice(0,capacity-(text[capacity-1]?.heading?1:0))
   for(const [i,t] of chunk.entries()){
     const a=y+i*6.6
     if(t.heading)q.fill(m,a,w,6.5,C.pale)
     q.text(m+2,a+4.5,t.value,3.2,t.heading?C.navy:C.ink,t.heading?'bold':'plain','start',w-4)
   }
   if(!inline){q.name+=' · '+(out.length+1);out.push(finish(j,q))}
 }
 return out
}
function templates(j:Job){
 const {body:t,ctx}=j
 const {w,h,left,top}=t.bounds
 const raw=new Sheet(w+8,h+8,'Finished outline')
 raw.path(panelPath(t,p=>pt(p.x-left+4,top-p.y+4)),.22,C.black)
 const view=j.plan.spec.kind==='handlebar'?'Front view · +Y up':j.plan.spec.kind==='fork'?'Right view · mirror for left':'Drive side · front to right'
 const pipe=j.plan.spec.kind!=='bar'&&j.plan.spec.finish?.piping
 const info=(t.sideProfile?'Front projection · +Y up':view)+' · '+mm(w)+' × '+mm(h)+
    (t.sideProfile?' · Develop flat patterns before cutting.':' · no seam allowance. Match crosses and check 100 mm.')+
    (pipe?' · Piping Ø '+mm(pipe.diameter)+' '+pipe.color:'')
 const pages=tile(raw,ctx,t.sideProfile?'Projected front outline':tagName(t),info)
 for(const page of pages)stamp(page,j)
 return pages
}
export function bagSheets(scene:BagContext,i:number,options:BagSheetOptions={}):Sheet[]{
 const j=job(scene,i,options)
 const pages:Sheet[]=[]
 if(options.mode!=='template'){
   const notes:string[]=[]
   const edges=edgeSheets(j)
   pages.push(summary(j),...sideProfile(j),...edges.pages,...openings(j))
   for(const pose of j.body.poses)pages.push(...mounts(j,pose,notes))
   if(options.bike)pages.push(installed(j))
   pages.push(...reviewSheets(j,notes,options,edges.space))
 }
 if(options.mode==='template'||options.mode==='both')pages.push(...templates(j))
 return pages
}

export type ProofFace='outer'|'inner'|'edge'
export function bagProofPage(scene:BagContext,i:number,opt:BagSheetOptions,face:ProofFace){
 const j=job(scene,i,opt),print=j.plan.spec.finish?.print
 if(!print)throw Error('Choose artwork before adding a fabric proof.')
 const fork=j.plan.spec.kind==='fork',label=faceName(j.plan,face)
 const side:BagSide|undefined=fork?j.body.poses.length===2?'both':j.body.poses[0].side==='left'?'left':'right':undefined
 const name=label+(fork?'   /   '+(side==='left'?'Left':'Right'):'')
 const {q,m,y,w,b}=sheet(j,'Artwork   /   '+name,'Appearance reference only. Confirm color, print size and seam alignment with the fabric supplier.')
 const rect={x:m+3,y:y+3,w:w-6,h:b-y-55}
 q.box(m,y,w,rect.h+6,.18,C.line)
 table(q,m,b-46,w,[['Placement',-34],['Size',24],['X shift',22],['Y shift',22],['Rotation',24]],[[
   print.mode==='repeat'?'Repeat':'Single',j.length(print.size),j.length(print.x),j.length(print.y),places(print.rotation)+'°'
 ]])
 note(q,{x:m,y:b-27,w,h:25},'Artwork proof',[
   j.body.sideProfile?'This proof uses projected dimensions. Check the image on the shaped surfaces before developing flat patterns.':
   'This is a reduced image of the finished fabric. Use the vector perimeter for dimensions and add sewing allowances separately.',
   'Only a rendered proof is included here. Supply production artwork and print specifications directly to your maker.',
   ...(side==='both'?['Right side shown. Mirror the shape for the left bag and keep the image upright and readable.']:[])
 ])
 return {sheet:finish(j,q,'Appearance   /   '+name),rect,face,side}
}
