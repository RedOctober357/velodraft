import type {Batch} from '../print/book'
import {C,Sheet,newSheet,head,table,note,foot,pageMargin,keyRow,PrintCtx} from '../print/draft'
import {tile} from '../print/tile'
import {pt,add,off,compact,fmt,mid,signed,sin,cos,vec,times,mul} from '../math'
import {V,activeIds,tubeLabel,profile} from '../types'
import {forkView,readings,forkBounds,forkAxes,kindNames} from './drawing'
import {bendProfile} from './bends'
import {forkMarkSheet} from './marks'
import {endNames} from '../stock'

const value=(n:number)=>fmt(n,2)
const subtitle=(ctx:PrintCtx)=>kindNames[ctx.doc.design.forkBuild!.kind]+'   /   '+compact(ctx.doc.design.g.frontAxle)+' × '+compact(ctx.doc.design.g.frontHub)+' mm front hub'
export function forkSheets(ctx:PrintCtx){
 const f=ctx.doc.design.forkBuild
 if(!f)return []
 const {s,shop,doc}=ctx,{g}=doc.design,{p,m,tubes}=s
 const {j,name,target,length,offset}=readings(ctx,shop)
 const warnings=s.issues.filter(x=>x.area==='fork'||/^f[bsc]L?$/.test(x.area))
 const errors=warnings.some(x=>x.level==='error')
 const q=newSheet(ctx,'Fork jig setup'),x=pageMargin(ctx),w=q.w-2*x,bottom=q.h-x-14
 let y=head(q,ctx,q.name,subtitle(ctx)+'   /   Race seat to axle center. Offset is perpendicular to the steering axis.',name+'   /   mm')
 const band=(labels:string[],nums:number[])=>{
   q.fill(x,y,w,16,C.sheet)
   labels.forEach((label,i)=>{
     const width=w/nums.length,u=x+width*i+3
     q.text(u,y+5.2,label,2.95,C.muted,'bold','start',width-6)
     q.num(u,y+12.6,value(nums[i]),4.6,i===0?C.blue:C.ink,'start',width-6)
   })
   y+=20
 }
 band(['Parallel length','Direct axle to crown','Offset','Steerer cut'],[m.forkAxial,m.forkAC,g.rake,m.steererCut])
 const wide=w/2-2,hh=bottom-y-68
 for(const [i,view] of (['front','side'] as const).entries()){
   const u=x+i*(wide+4)
   q.text(u,y+2,i?'Drive side   /   forward →':'From front   /   drive on left',3.1,C.ink,'bold')
   const art=forkView(ctx,view,wide,hh,{tire:true})
   q.place(art,u,y+3.8)
 }
 q.line(x+w/2,y+3,x+w/2,y+hh+3,.18,C.soft)
 y+=hh+5
 const ref=j.reference==='axial'?'Parallel length':'Diagonal length'
 const read=(v:number|null)=>v==null?'Check zero':value(v)
 y=table(q,x,y,w,[['Fixture reference',-1.65],['Target',1],['Add zero',1],['Reading',1.1]],[
  [ref,value(target),signed(j.lengthZero,2),read(length)],
  ['Axle offset',value(g.rake),signed(j.offsetZero,2),read(offset)]
 ],{h:6.6,accent:[3]})+2.5
 keyRow(q,x,y+2,w*.475,'Front axle',compact(g.frontAxle)+' × '+compact(g.frontHub))
 keyRow(q,x+w*.52,y+2,w*.48,'Crown race OD',compact(g.crownRace))
 keyRow(q,x,y+8,w*.475,'Blade centers A',value(m.forkSeatSpan))
 keyRow(q,x+w*.52,y+8,w*.48,'Min tire gap',value(m.forkTireGap),m.forkTireGap<g.minGap?C.red:C.green)
 note(q,{x,y:y+11,w,h:18},j.checked?'Workshop zeros applied   /   check both dimensions':'Targets only   /   check scale zeros with a known fork',[
  'Zero on the crown race. Measure length along the steering axis. Check the diagonal independently.',
  'Use the actual axle and end fittings. Verify both legs, wheel centering, lock, rotor and brake clearances.'
 ],!j.checked)
 foot(q,ctx,'Fork fixture   /   '+(errors?'HOLD   /   See fork checks':'Reference drawing   /   Verify on the jig'))

 const a=newSheet(ctx,'Fork parts & datums')
 y=head(a,ctx,a.name,subtitle(ctx)+'   /   Square tips and longest miter tips are finished dimensions. Allow extra stock for workholding.','Cut schedule   /   mm')
 const ids=activeIds(doc.design,s).filter(k=>k.startsWith('f'))
 y=table(a,x,y,w,[['Part',-1.5],['End A',-1.22],['End B',-1.25],['Developed',1],['Tip span',.88],['Root span',.98]],ids.map(id=>{
    const t=tubes[id],ok=t.pattern_ok&&t.form_ok,plan=t.stock_plan
    return [tubeLabel[id],...endNames(ctx,id),value(t.length),ok?value(t.blank):'Hold',ok?value(t.length-plan.deep_a-plan.deep_b):'Hold']
 }),{h:7,accent:[4],warn:ids.flatMap((k,i)=>tubes[k].stock_plan.stock_ok?[]:[i])})+6
 const t=profile(doc.design,'fs')
 a.text(x,y,'Steerer from bottom to top',3.5,C.ink,'bold')
 y+=2
 y=table(a,x,y,w,[['Below race',1.14],['Lower stack',1.22],['Head tube',1.05],['Upper stack',1.19],['Spacers',.9],['Stem',.84],['Above',.8],['Less gap',1]],
   [[f.tail,g.lowerStack,m.headLength,g.upperStack,g.spacers,g.collar,f.above,f.gap].map(value)],{h:7})+5.5
 keyRow(a,x,y,w*.48,'Cut above race',value(m.steererAboveRace))
 keyRow(a,x+w*.52,y,w*.48,'Total cut',value(m.steererCut),C.blue)
 keyRow(a,x,y+6,w*.48,'OD base / top',compact(t.h)+' / '+compact(g.steerer))
 keyRow(a,x+w*.52,y+6,w*.48,'Stem overlap',value(m.forkStemOverlap))
 y+=15
 a.text(x,y,'Jig coordinates   /   drive side',3.5,C.ink,'bold')
 y+=2.5
 const {coords}=forkAxes(ctx)
 const rows:[string,V][]=[['Axle center',p.front],['Blade A',tubes.fb.a],['Shoulder or socket',p.fbShoulder],['Blade B',tubes.fb.b]]
 if(f.kind==='socket')rows.push(['Socket mouth',p.fbMouth])
 else rows.push(['Steerer joint',p.forkSeat])
 y=table(a,x,y,w,[['Point',-1.55],['Below race',1],['Forward',1],['Drive',1]],rows.map(([name,point])=>{
   const local=coords(point);return [name,value(local.y),value(local.x),value(local.z)]
 }),{h:6.55})+5
 a.text(x,y,'Measure along the steerer and perpendicular to it. Mirror the Drive column for the left blade.',3,C.muted,'plain','start',w)
 y+=6
 const dims=f.kind==='unicrown'?'Shoulder centers '+compact(f.span)+'   /   drop '+compact(f.drop)+'   /   shoulder radius '+compact(f.radius):
   f.kind==='segmented'?'Tube centers '+compact(f.span)+'   /   blade past joint '+compact(f.cap)+' along the leg':
   'Socket depth '+compact(f.insertion)+'   /   mouth centers '+value(m.forkMouthSpan)+'   /   underside depth '+compact(g.crownDepth)
 const tip=f.dropout==='barrel'?'Round barrel OD '+compact(f.bossDiameter)+' × '+compact(f.bossWidth)+' wide, starting at hub face':
   'Seated tip '+compact(f.rise)+' above axle, '+signed(f.shift)+' forward'
 note(a,{x,y,w,h:19},dims,[tip+'   /   '+signed(f.outset)+' outboard from hub face.',
    'Estimated tubes '+fmt(m.forkTubeMass,0)+' g   /   hardware '+fmt(m.forkBuildMass-m.forkTubeMass,0)+' g   /   total '+fmt(m.forkBuildMass,0)+' g. Confirm fittings and stock.'])
 y+=26
 a.text(x,y,'Front tire   '+compact(g.frontDia)+' × '+compact(g.frontTire)+'   /   blade '+value(m.forkBladeGap)+'   /   steerer '+value(m.forkSteererGap)+(f.kind==='segmented'?'   /   crown tubes '+value(m.forkSegmentGap):f.kind==='socket'?'   /   crown underside '+value(m.forkSocketGap):'')+' mm',3.1,C.ink,'bold','start',w)
 a.text(x,y+6,'Round tire section estimate. Check knobs, fender room, brake mounts and steering against the assembled bike.',2.9,C.muted,'plain','start',w)
 foot(a,ctx,'Layout only   /   Confirm material, joint design and loads separately')
 const result=[q,a,forkMarkSheet(ctx),forkJointSheet(ctx)]
 if(warnings.length){
    for(let i=0;i<warnings.length;i+=16){
       const r=newSheet(ctx,'Fork checks'+(i?' · '+(i/16+1):''))
       const y=head(r,ctx,r.name,'Correct holds before using the affected sheets. Verify all marked dimensions on your components.','Review')
       table(r,x,y,w,[['Part',-1.6],['Check',-8.4]],warnings.slice(i,i+16).map(e=>[e.level==='error'?'HOLD · '+e.area:'Review · '+e.area,e.text]),{h:10,warn:times(16)})
       foot(r,ctx,'Fork checks   /   mm');result.push(r)
    }
 }
 return result
}

// A projected bend shortens whenever its plane leaves the page. Draw each
// local bend separately, rotated into its plane using its true angle and CLR.
export function bendPlanes(ctx:PrintCtx){
 const m=ctx.s.tubes.fb
 if(!m?.form_ok||!m.pattern_ok)return []
 return m.bends.flatMap((b,i)=>{
   const {left,right,half,r,arc,start,end,before,after}=bendProfile(m,i)
   const width=Math.max(154,after.x-before.x+22)
   const height=Math.max(before.y,after.y,38)+41
   const shift=pt(width/2-(before.x+after.x)/2,14)
   const move=(p:V)=>add(p,shift)
   const q=new Sheet(width,height,'Blade bend '+(i+1))
   q.layer='BEND_CENTER'
   q.lines([before,...arc,after].map(move),.4,C.ink)
   q.layer='BEND_REFERENCE'
   for(const [index,point] of [start,end].entries()){
      const v=move(point),angle=90+(index?half:-half)
      q.lines([add(v,vec(angle,-6)),add(v,vec(angle,6))],.2,C.blue)
      q.circle(v.x,v.y,1.1,.2,C.blue)
   }
   const a=move(before),z=move(after)
   q.text(a.x-2,a.y+5,'A',3.6,C.ink,'bold','middle')
   q.text(z.x+2,z.y+5,'B',3.6,C.ink,'bold','middle')
   q.text(q.w/2,6,'Bend '+(i+1)+' from A   /   R'+compact(r,3)+'   /   '+fmt(b.turn,2)+'°   /   arc '+value(b.arc),3,C.blue,'bold','middle',width-4)
   q.text(q.w/2,height-13,'Available straight before '+value(left)+' mm   /   after '+value(right)+' mm',3.05,C.ink,'bold','middle',width-4)
   q.text(q.w/2,height-6.5,'True bend plane. Centerline only. Tangents are shortened. Use the bender record for roll.',2.9,C.muted,'plain','middle',width-4)
   return tile(q,ctx,'Blade bend '+(i+1)+' · local plane','Both blades share this shape. A leads to the dropout and B to the crown. Verify the separate left and right rolls.')
 })
}
export function forkFull(ctx:PrintCtx){
 if(!ctx.doc.design.forkBuild)return []
 const held=Object.entries(ctx.s.tubes).some(([id,t])=>id.startsWith('f')&&(!t.form_ok||!t.pattern_ok))
 if(held)throw Error('Resolve the fork bend and miter holds before printing 1:1 templates.')
 const pages=(['front','side'] as const).flatMap(view=>{
   const {minX,maxX,low,high}=forkBounds(ctx,view)
   const w=maxX-minX+12,h=high-low+18
   const q=forkView(ctx,view,w,h,{tire:true,dimensions:false,scale:1,ink:true})
   const midX=q.w/2-(minX+maxX)/2
   const top=q.h/2-(low+high)/2
   const axle=top+ctx.s.m.forkAxial
   q.line(1,top,w-1,top,.15,C.blue,[4,1,1,1]);q.line(1,axle,w-1,axle,.15,C.blue,[4,1,1,1])
   q.text(1.5,top-2,'Race',3.1,C.blue,'bold')
   q.text(midX,axle+fullAxlePad(ctx),view==='front'?'Drive on left':'Forward →',3,C.ink,'bold','middle',w*.68)
   q.text(w/2,5,'Crown end',3,C.ink,'bold','middle')
   return tile(q,ctx,view==='front'?'Fork · front projection':'Fork · drive-side projection',
     'Parallel '+value(ctx.s.m.forkAxial)+'   /   offset '+value(ctx.doc.design.g.rake)+'   /   Orthographic view. Use local planes to check each bend.')
 })
 return [...pages,...bendPlanes(ctx)]
}
function fullAxlePad(ctx:PrintCtx){
 const f=ctx.doc.design.forkBuild!
 return (f.dropout==='barrel'?f.bossDiameter/2:16)+8
}

// Keep close-up views together with measurable local datums. These are
// projections, never the individual bend planes or unrolled cut outlines.
export function forkJointSheet(ctx:PrintCtx){
 const f=ctx.doc.design.forkBuild!,{m,tubes}=ctx.s
 const q=newSheet(ctx,'Fork joints'),x=pageMargin(ctx),w=q.w-2*x
 let y=head(q,ctx,q.name,subtitle(ctx)+'   /   Steering axis vertical. Drive on the left in front views.','Reference   /   mm')
 const half=w/2-2,room=q.h-x-14-y,artH=(room-83)/2
 const zoom=(focus:'crown'|'tip')=>{
   for(const [i,view] of (['front','side'] as const).entries()){
     const u=x+i*(half+4),art=forkView(ctx,view,half,artH,{focus,tire:focus==='crown'})
     q.text(u,y+3.6,(focus==='crown'?'Crown':'Fork ends')+(i?'   /   drive side':'   /   front'),3.33,C.ink,'bold')
     q.place(art,u,y+5)
   }
   q.line(x+w/2,y+4,x+w/2,y+artH+4,.18,C.soft)
   y+=artH+7
 }
 const mm=(n:number)=>Number.isFinite(n)?value(n):'Hold'
 const deg=(n:number)=>Number.isFinite(n)?value(n)+'°':'Hold'
 zoom('crown')
 if(f.kind==='socket'){
   y=table(q,x,y,w,[['Seat depth',1],['Insertion',1],['Mouth depth',1],['Mouth centers',1.16],['Blade forward',1.1],['Outward tilt',1.1]],[
     [mm(f.joint),mm(f.insertion),mm(m.forkMouthDepth),mm(m.forkMouthSpan),deg(m.forkLegSide),deg(m.forkLegSplay)]
   ],{h:6.7,accent:[2,3]})
   q.text(x,y+4.8,'Depth runs down from the race. Check the socket angle, taper and insertion depth against the casting.',3,C.muted,'plain','start',w)
 }else{
   y=table(q,x,y,w,[['Joint depth',1],['Drop',.83],['Lead',.83],['To steerer',1],['Joint to corner',1.25],['Straight left',1.18]],[
     [mm(f.joint),mm(f.drop),mm(f.lead),deg(m.forkSteererAngle),mm(m.forkSteererRun),mm(m.forkJointStraight)]
   ],{h:6.7,accent:[3,5]})
   q.text(x,y+4.8,'Included angle to steerer. Straight left is '+(f.kind==='unicrown'?'from the last bend tangent to the deepest point of the steerer cut.':'between the two deepest cuts on each crown tube.'),3,C.muted,'plain','start',w)
 }
 y+=8
 zoom('tip')
 const bend=f.lower?tubes.fb.bends[0]:undefined
 const z=forkAxes(ctx).coords(tubes.fb.a)
 y=table(q,x,y,w,[['A below race',1.1],['A forward',1.05],['A from hub face',1.25],['A centers',1],['Leg forward',1.1],['Outward tilt',1.05]],[
   [mm(z.y),mm(z.x),mm(f.outset),mm(m.forkSeatSpan),deg(m.forkLegSide),deg(m.forkLegSplay)]
 ],{h:6.7,accent:[2,3]})
 q.text(x,y+4.8,'A is the '+(f.dropout==='barrel'?'barrel centerline at the joint.':'installed square end of the blade.')+' Read leg angles from the main straight toward the fork end.',3,C.muted,'plain','start',w)
 y+=8
 const ok=tubes.fb.form_ok&&tubes.fb.pattern_ok
 note(q,{x,y,w,h:18},!ok?'HOLD   /   Correct the joint or bend before using this layout':f.lower&&bend?'Rake bend   /   R'+compact(bend.radius,3)+'   /   '+deg(bend.turn):'Straight lower blade',[
   f.lower?'Corner from A   /   '+mm(f.bendHeight)+' toward crown   /   '+mm(f.bendOffset)+' forward of axis   /   '+mm(f.bendOut)+' extra splay.':'Check both ends and the full-length straight before transferring the profile.',
   'Views are enlarged independently. Use the 1:1 planes to verify bends. Check all dimensions against actual parts.'
 ],!ok)
 foot(q,ctx,'Verify the joint, brake and tire clearances at the fixture')
 return q
}
