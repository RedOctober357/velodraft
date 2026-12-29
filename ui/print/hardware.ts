import type {Pattern,StayFit,V} from '../types'
import {pairedEnds,yokeDims} from '../hardwareFit'
import {installedPart,yokeCuts} from '../rearPartsData'
import {shopName,shortName} from '../types'
import {clamp,compact,fmt,pt,sub,rot,signed} from '../math'
import {C,Sheet,PrintCtx,newSheet,pageMargin,head,foot,table,note} from './draft'
import {jointSamples,checkLabel,unmatched} from '../modelContact'
import {referenceAt} from '../scene/reference'
import {flangeSheet,FlangeResult} from './flange'

export const jointLabel=(f:StayFit)=>f.spec.kind==='plug'?'Tube over plug':'Tube inside socket'
export const faceName=(f:StayFit)=>f.spec.kind==='plug'?'Shoulder':'Socket mouth'
const number=(n:number|null)=>n===null?'—':compact(n,3)
const direction=(n:number,plus:string,minus:string)=>Math.abs(n)<.0001?'Level':number(Math.abs(n))+'° '+(n>0?plus:minus)
export const sense=(n:number,side=false)=>side?(Math.abs(n)<.0001?'Parallel':direction(n,'out','in')):direction(n,'up','down')
export const referenceName=(f:StayFit)=>f.spec.datum==='cut'?'Square cut':faceName(f)
export const bandLabel=(f:StayFit)=>f.spec.kind==='plug'?'Plug tip inside tube':'Socket mouth on tube'
export function jointSection(f:StayFit,w=186,h=63){
 const q=new Sheet(w,h,'Section through joint'),j=f.spec,plug=j.kind==='plug'
 const c=h*.515,edge=f.tubeOd/2,inner=Math.max(0,f.tubeId/2)
 const dia=j.diameter/2,wall=plug?0:j.wall
 const depth=j.depth,en=f.engagement
 const radius=Math.max(1,edge,dia+wall)
 // Section in the plane of the two axes. Rotate about the cut center
 // and preserve one scale in both directions, including a nonzero gap.
 const tilt=f.yokeAxis&&f.deviation>1e-5?f.deviation:0
 const a=tilt*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a)
 const scale=Math.min((h-34)/(2*radius+dy*radius*3),(w-46)/(Math.max(depth,j.gap)+1.5*radius))
 const stop=clamp(w*.32,19,w-28-Math.max(depth,j.gap)*scale),cut=stop+j.gap*scale,tip=stop+depth*scale
 const x=w-10
 const run=tilt?Math.min((x-cut-edge*scale*dy)/Math.max(dx,.001),(c-edge*scale*Math.abs(dx)-16)/Math.max(dy,1e-8),dx<0?(cut-8-edge*scale*dy)/-dx:Infinity):x-cut
 const tubePoint=(l:number,r:number)=>pt(cut+l*dx+r*dy,c-l*dy+r*dx)
 const hardware='#E5AD72',part='#8C4717',tube='#B4D6F8',ink=C.navy
 q.fill(0,0,w,h,C.sheet)
 q.text(5,6,'AXIAL SECTION',3,C.navy,'bold')
 q.text(w-5,6,tilt?'Plane of both axes   /   Angle magnitude':'Square end '+j.end+'   /   Tube continues right',3,C.muted,'plain','end',w-46)
 const body=radius*scale+1.7
 if(dia>0){
  q.box(9,c-body,stop-9,2*body,.32,part,hardware)
  for(let a=10;a<stop-1;a+=3.2){
   const run=Math.min(stop-a,3.5,body)
   q.line(a,c+body-.4,a+run,c+body-.4-run,.16,part)
  }
  if(plug)q.box(stop,c-dia*scale,depth*scale,2*dia*scale,.32,part,hardware)
  else for(const k of [-1,1]){
   if(wall>0)q.box(stop,k===-1?c-(dia+wall)*scale:c+dia*scale,depth*scale,wall*scale,.32,part,hardware)
   else q.line(stop,c+k*dia*scale,tip,c+k*dia*scale,.38,part,[1,.6])
  }
 }
 for(const k of [-1,1]){
    const y=edge*scale*k,z=inner*scale*k
    q.lines([tubePoint(0,y),tubePoint(run,y),tubePoint(run,z),tubePoint(0,z)],.32,ink,[],true,tube)
    if(dia&&depth>0&&en>0&&f.clearance!=null&&f.clearance<0)q.lines([tubePoint(0,plug?z:y),tubePoint(Math.min(run,tip-cut),plug?z:y)],.89,C.red)
 }
 q.line(5,c,x+4,c,.2,C.muted,[3,1,.6,1])
 if(tilt){
   q.lines([tubePoint(0,0),tubePoint(run,0)],.33,C.blue,[3,1])
   q.circle(cut,c,.65,.27,C.blue,C.paper)
 }
 if(depth>0){
    q.line(stop,c-body-.4,stop,13,.23,part)
    q.line(tip,13,tip,c+body+2.4,.29,C.green,[1,.6])
    q.text((stop+tip)/2,11.7,number(depth)+' mm '+(plug?'plug':'socket'),3.05,part,'bold','middle',Math.min(70,2*(stop-3)))
    q.arrow(pt(stop,14),pt(tip,14),part,.25,1.65,true)
 }
 q.line(cut,tilt?c:c-body-.4,cut,h-12,.34,C.blue,[1,.65])
 q.text(5,h-5,'Stop gap  '+number(j.gap)+' mm',2.95,part,'bold','start',w*.28)
 q.text(w*.5,h-5,'Cut  →  '+(plug?'tip':'mouth')+'   '+(depth>0?number(en)+' mm':'measure'),3.25,C.blue,'bold','middle',w*.38)
 q.text(w-5,h-5,plug?'Over the plug':'Into the socket',2.95,C.navy,'bold','end',w*.25)
 if(depth>0&&tip>cut+.05)q.arrow(pt(cut,h-13),pt(tip,h-13),C.blue,.32,1.9,true)
 if(dia===0)q.text(w*.17,c-3,'Measure '+(plug?'plug OD':'bore'),3.1,C.orange,'bold','middle',w*.26)
 if(f.deviation>.00001)q.text(w-5,12,'Axis mismatch · '+(f.deviation<.005?'<0.01':compact(f.deviation,2))+'°',3,C.red,'bold','end',w*.32)
 return q
}
function coords(p:V){return [p.x,p.y,p.z].map(n=>fmt(n,3)).join(' / ')}
export function jointSheet(ctx:PrintCtx,f:StayFit){
 const j=f.spec,id=j.id,b=j.end==='B',plug=j.kind==='plug',g=ctx.doc.design.g,m=ctx.s.tubes[id]
 const q=newSheet(ctx,shortName(id)+' '+j.end+' · '+j.kind),l=pageMargin(ctx),w=q.w-2*l
 q.tube=id
 const comparison=jointSamples(f,referenceAt(ctx,id,j.end))
 const warning=comparison&&unmatched(comparison)
 const held=f.holds.length||!m.pattern_ok||!m.stock_plan.stock_ok
 const h=clamp(q.h-2*l-177,45,75)
 const yoke=b&&installedPart(ctx.doc,'yoke')
 const seat=yoke&&yokeCuts(ctx.doc,yoke).find(c=>c.id===id)
 const yd=yokeDims(g,id)
 const placement=b?'   /   X + F = '+number(yd.length)+' mm along axis':''
 const y=head(q,ctx,(b?'Yoke':'Dropout')+'   /   '+jointLabel(f)+(seat?'   /   '+seat.label:''),shopName(id)+'   /   '+(j.name||'Custom part')+'   /   End '+j.end+'   /   '+referenceName(f)+' reference'+placement,held?'HOLD   /   mm':'Square cut   /   mm')
 q.place(jointSection(f,w,h),l,y)
 const fields=[
    [plug?'Plug OD':'Socket bore',number(j.diameter||null),plug?'Plug length':'Socket depth',number(j.depth||null)],
    ['Stop gap',number(j.gap),'Overlap from cut',number(f.engagement)],
    [plug?'Tube ID at cut':'Tube OD at cut',number(plug?f.tubeId:f.tubeOd),plug?'Minimum ID':'Maximum OD',number(f.limitingDiameter)],
    ['Limit from cut',number(f.limitingAt),'Clearance on diameter',number(f.clearance)],
    ['Straight available',number(f.available),'Tip to tip on tube',held?'HOLD':number(m.blank)],
    ['Tube elevation',sense(f.angles.elevation),'Tube splay',sense(f.angles.splay,true)],
    ['Hardware axis',j.axis?'Fixed':f.yokeAxis?'Yoke · 0° splay':'Follows stay','Difference',number(f.deviation)+'°'],
    ['Stop margin',number(f.stopMargin),plug?'Shoulder to cut':'Mouth to cut',number(plug?j.gap:f.engagement)],
 ]
 const line=table(q,l,y+h+4,w,[['Section',-45],['Size',30],['Fit',-48],['Size',32]],fields,{h:7.45,size:3.12})
 const colX=l+3,top=line+7
 q.text(colX,top,'ASSEMBLY POINTS     /     X forward     Y up     Z drive     /     from BB center',2.9,C.navy,'bold','start',w-6)
 const coord=(letter:string,p:V,i:number)=>{
   q.text(colX,top+6+i*5.5,letter,3.1,C.muted)
   q.num(l+w-4,top+6+i*5.5,coords(p),3.25,C.ink,'end',w-56)
 }
 coord('Square cut',f.cut,0);coord(faceName(f),f.face,1);coord(plug?'Plug tip':'Stop',plug?f.tip:f.stop,2)
 if(!b){
   const track=g.sliderModel!=='fixed'
   const local=rot(sub(f.reference,ctx.s.p.rear),track?-g.sliderAxis:0)
   const a=pt(local.x-(track?g.sliderPosition+(g.sliderOffset||0):0),local.y-(track?g.sliderLift:0),Math.abs(local.z)-g.hubWidth/2)
   coord('Body X / Y / out from hub',a,3)
 }else{
   const left=id==='csL'&&g.yokeSplit
   const off=yd.f
   const fixed=left?g.leftYokeFixed:g.yokeFixed,pitch=left?g.leftYokePitch:g.yokePitch
   q.text(colX,top+22.5,(fixed?'BB '+signed(pitch,2)+'°':'Stay')+' · X / F / rise / out',3.1,C.muted)
   q.num(l+w-4,top+22.5,number(yd.x)+'  /  '+signed(off,3)+'  /  '+number(left?g.leftYokeRise:g.yokeRise)+'  /  '+number(Math.abs(f.reference.z)),3.2,C.ink,'end',w-60)
 }
 const text=held?[f.holds[0]||'Check the opposite end, stock position and profile before cutting.',f.holds[1]||'Do not use the stated overlap as a release to cut.','Recheck both sides in Stays → Joints → Hardware fit.']:[
    plug?'Slide the tube over the plug. The mark indicates the internal tip position.':'Insert the tube into the socket. The mouth should reach the mark.',
    'Make the check mark '+number(f.engagement)+' mm from end '+j.end+'. Allow '+number(j.gap)+' mm at the stop. Use the measured hardware axis.',
    f.notes.find(t=>t.startsWith('Oval'))||'Check the complete overlap, tube clocking and stop on the physical part. The section shows the end sizes.'
 ]
 if(!held&&f.pair)text[1]=pairedEnds(f)
 if(comparison&&(warning||!held&&!f.notes.some(t=>t.startsWith('Oval'))))text[2]=checkLabel(comparison)
 note(q,{x:l,y:top+27,w,h:25},held?'HOLD   /   Review this stay':warning?'Check reference   /   Square end':'Square end   /   No hole saw',text,!!held||!!warning)
 foot(q,ctx,'Velodraft   /   '+shortName(id)+'   /   '+j.end+'   /   Round interface   /   Section schematic   /   Verify fit and loads separately')
 return q
}
export function hardwareSheets(ctx:PrintCtx,pats:Pattern[],ids?:string[]){
 const pages:Sheet[]=[]
 if(ctx.s.motion)return pages
 for(const id of ['cs','csL','ss','ssL']){
    if(ids&&!ids.includes(id))continue
    const pat=pats.find(p=>p.id===id&&p.end==='A'&&p.hood)
    const m=ctx.s.tubes[id]
    if(!m)continue
    if(pat){
       const page=flangeSheet(ctx,{pat,developed:m.length,tip:m.pattern_ok?m.blank:undefined} as FlangeResult)
       page.tube=id
       pages.push(page)
    }
    for(const end of ['A','B']){
     const fit=ctx.s.stayJoints?.find(f=>f.spec.id===id&&f.spec.end===end)
     if(fit)pages.push(jointSheet(ctx,fit))
    }
 }
 return pages
}
