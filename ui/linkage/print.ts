import {tubeRuns} from './members'
import {shockPage} from './shockPrint'
import {modelName,headAt} from './fit'
import {Report as Book} from '../print/report'
import {PrintCtx,C,Sheet} from '../print/draft'
import {pt,compact,fmt} from '../math'
import {fixture} from '../jig'
import {Bar,Row,Study,Report,Assembly,Pair,nodeName,val,held,xyz} from './model'
import {envelope,partName,projectionLabel} from './plates'
import {extent,tone,channels,Var} from './Plot'

// A pair can share one line only when the entire 3D segment reflects
// across the center plane. Match once so repeated bends retain their rows.
export function memberRows(pieces:Bar[],arms:Report['armTubes']=[]){
 const custom=new Set(arms.map(m=>m.code))
 const bars=custom.size?tubeRuns(pieces).flatMap(b=>custom.has(b.code)?[b]:pieces.filter(piece=>piece.code===b.code&&piece.side===b.side)):pieces
 const taken=new Set<number>()
 return bars.flatMap((q,i)=>{
  if(taken.has(i))return []
  const mirror=(a:Bar['start'],b:Bar['start'])=>Math.hypot(a.x-b.x,a.y-b.y,a.z+b.z)<1e-7
  const other=q.side==='Drive'&&!custom.has(q.code)?bars.findIndex((x,j)=>!taken.has(j)&&x.side==='Non-drive'&&x.code===q.code&&x.class===q.class&&x.part===q.part&&x.radius===q.radius&&mirror(x.start,q.start)&&mirror(x.end,q.end)):-1
  if(other>=0)taken.add(other)
  const z=(n:number)=>other>=0?'±'+val(Math.abs(n),2):val(n,2)
  const arm=arms.find(m=>m.code===q.code&&m.side===q.side)
  const run=arm?(arm.developed==null?'HOLD':val(arm.developed,2)):val(q.length,2)
  return [[q.code,other>=0?'Pair':q.side,q.part,q.class,run,z(q.start.z),z(q.end.z)]]
 })
}
function layout(book:Book,r:Report,a:Assembly){
 const h=Math.min(93,Math.max(58,book.remaining()-r.nodes.length*6.6-59))
 const {q,m:x,y,w}=book,top=r.rows[0],bottom=r.rows.at(-1)!
 const ps=[...Object.values(top.points),...Object.values(bottom.points),...Object.values(r.sag.points),[0,0]]
 const l=Math.min(...ps.map(q=>q[0])),t=Math.max(...ps.map(q=>q[1]))
 const width=Math.max(...ps.map(q=>q[0]))-l,height=t-Math.min(...ps.map(q=>q[1]))
 const k=Math.min((w-19)/width,(h-17)/height)
 const map=([cx,cy]:number[])=>pt(x+(w-k*width)/2+(cx-l)*k,y+(h-k*height)/2+(t-cy)*k)
 q.box(x,y,w,h,.2,C.soft,C.sheet)
 const zero=map([0,0])
 q.line(zero.x,y+3,zero.x,y+h-3,.14,C.line,[2,1])
 q.line(x+2,zero.y,x+w-2,zero.y,.14,C.line,[2,1])
 for(const [state,col,b] of [[bottom,C.orange,.38],[r.sag,C.green,.45],[top,C.navy,.9]] as const){
    const p=state.points
    for(const {id} of r.members){
     const draw=r.hardware.bars.some(b=>b.code===id)
     q.lines([map(p[id[0]]),map(p[id[1]])],draw?b:.22,col,state===top&&draw?[]:[1.4,.8])
    }
    q.lines([map(p.E),map(p.F)],b*1.65,state===top?C.blue:col,state===top?[]:[1.5,.8])
    for(const v of Object.values(p)){const b=map(v);q.circle(b.x,b.y,state===top?1.18:.75,.36,col,C.paper)}
 }
 q.lines(r.rows.map(b=>map(b.points.R)),.6,C.green)
 q.circle(zero.x,zero.y,2.4,.38,C.ink,C.paper)
 q.text(zero.x+3.3,zero.y+1,'BB',2.9,C.muted,'bold')
 const labels:{x:number,y:number}[]=[]
 for(const {id} of r.nodes){
  const b=map(top.points[id])
  let u=b.x,v=b.y
  for(const [dx,dy] of [[-4,-4],[4,4],[-4,4],[4,-4],[-7,0],[0,-7],[0,7]]){
    u=b.x+dx;v=b.y+dy
    if(labels.every(g=>Math.hypot(g.x-u,g.y-v)>5.9)&&Object.values(top.points).every(e=>Math.hypot(map(e).x-u,map(e).y-v)>3))break
  }
  labels.push({x:u,y:v})
  q.line(b.x,b.y,u,v,.16,C.navy)
  q.circle(u,v,2.55,.1,C.navy,C.navy);q.text(u,v+1,id,3.05,C.paper,'bold','middle')
 }
 book.y+=h+2
 const tags=[[C.navy,'Extended'],[C.green,'Shock sag · '+compact(a.sag)+'%'],[C.orange,'Bottom-out']]
 tags.forEach(([color,title],i)=>{const tx=x+w*i/3;q.line(tx,book.y+2,tx+8,book.y+2,.85,color);q.text(tx+10,book.y+3,title,3,color,'bold')})
 book.y+=7
}
function chart(book:Book,r:Report,id:Var,x:number,y:number,w:number,h:number){
 const q=book.q,[label,unit,d,read]=channels[id],values=r.rows.map(read).filter((v):v is number=>v!=null)
 const [lo,hi]=extent(values),color=tone(id),l=x+14,b=y+h-7,t=y+8
 q.text(x,y+3.7,label+'  /  '+unit,3.37,C.navy,'bold','start',w*.6)
 q.text(x+w,y+3.7,'Sag   '+val(read(r.sag),d),3.1,color,'bold','end',w*.39)
 const X=(n:number)=>l+(w-18)*n/r.stroke,Y=(v:number)=>b-(b-t)*(v-lo)/(hi-lo)
 if(!values.length){q.text(x+2,(b+t)/2,'Unavailable with these settings',3,C.orange);return}
 for(const f of [0,.5,1]){
   const n=lo+f*(hi-lo)
   q.line(l,Y(n),x+w-4,Y(n),.17,C.soft)
   q.text(l-1,Y(n)+1,val(n,hi-lo<3?2:1),2.6,C.muted,'plain','end',12.5)
   q.text(X(f*r.stroke),b+4,f*100+'%',2.7,C.muted,'plain','middle')
 }
 q.line(X(r.sag.s),t,X(r.sag.s),b,.25,C.line,[1,1])
 if(hi>100&&lo<100&&['rise','squat'].includes(id))q.line(l,Y(100),x+w-4,Y(100),.25,C.muted,[1.5,1])
 let line:ReturnType<typeof pt>[]=[]
 const finish=()=>{if(line.length>1)q.lines(line,.53,color);line=[]}
 for(const row of r.rows){
   const v=read(row)
   if(v==null)finish()
   else line.push(pt(X(row.s),Y(v)))
 }
 finish()
 const value=read(r.sag)
 if(value!=null)q.circle(X(r.sag.s),Y(value),1,.22,C.paper,color)
}
export function motionSheets(ctx:PrintCtx,r:Report):Sheet[]{
 const a=ctx.doc.design.linkage!
 const b=new Book(ctx,'Suspension study',r.name+'  /  '+val(r.travel,2)+' mm rear travel  /  '+val(r.eye,2)+' x '+compact(r.stroke)+' mm shock  /  '+compact(r.setup.ring)+' x '+a.cog+' T','Study only   /   mm',r.armTubes?.length?'Check on a mock-up  /  See arm records for blanks and ends':'Study only  /  Add round tubes under Suspension > Arms for end layouts')
 const k=a.hardware,h=r.hardware
 layout(b,r,a)
 b.heading('Pivot centers from BB  /  full extension')
 const jig=fixture(ctx,ctx.shop)
 b.table(['ID','Part','Body','Bike X','Bike Y','Jig X','Jig Y','Lock'],[8,26,29,19,19,19,19,10],r.nodes.map(({id,body})=>{
   const [x,y]=r.setup.points[id],j=jig.proj(pt(x,y))
   return [id,nodeName(a,id),body,...[x,y,j.x,j.y].map(q=>val(q,3)),a.locks.includes(id)?'Yes':'']
 }),6.15,[0,1,2])
 b.paragraph('Both sets use +X forward, +Y up. Bike axes follow level ground. Jig uses '+jig.axes.toLowerCase()+', '+jig.orientation.toLowerCase()+'. Centers use BB zero before corrections. '+(jig.arm?'R1 reads the actual rear arm length.':'The R1 rear scale reads positive back.'))
 b.paragraph('Check the axle centers, pivot supports and shock mounts in a physical mock-up. Tubing, bearings, welds, stops and load paths require independent review.',C.orange)
 b.next()
 b.heading('Response through the stroke')
 b.paragraph('Horizontal scale is shock compression. The vertical dashed line marks sag. Progression is the percentage decrease in vertical leverage between the endpoints.')
 b.y+=3
 const plotHeight=Math.min(50,(b.remaining()-47)/3)
 for(const [i,id] of (['lr','dx','squat','rise','growth','kick'] as const).entries()){
   const w=(b.w-8)/2
   chart(b,r,id,b.m+i%2*(w+8),b.y+Math.floor(i/2)*plotHeight,w,plotHeight)
 }
 b.y+=plotHeight*3
 b.table(['Pose','Shock','Travel','Axle dX','Ratio','Squat %','Rise %','Kick deg'],[20,14,15,15,13,16,16,16],
   [r.rows[0],r.sag,r.travelSag,r.rows.at(-1)!].map((q,i)=>[['Extended','Shock sag','Wheel sag','Bottom'][i],val(q.s,2),val(q.travel,2),val(q.dx,2),val(q.lr,4),val(q.force.drive?.squat,2),val(q.force.rise,2),val(q.force.drive?.kick,2)]),6.2)
 b.paragraph('Leverage '+val(r.start,3)+' to '+val(r.end,3)+'  /  mean '+val(r.mean,3)+'  /  progression '+val(r.progression,2,'%')+'  /  path '+val(r.path,2,' mm')+'  /  largest rearward '+val(r.rearward,2,' mm')+'.')
 b.next()
 b.heading('Whole bike  /  paired positions')
 b.paragraph('Both wheels extended, both at their individual sag settings, then both fully compressed. These are separate from the fork and ground conventions used for forces.')
 b.table(['Position','Fork','Pitch','Head','Seat','BB','Pedal','Reach','Stack','Wheelbase','Trail'],[19,12,13,14,14,14,14,15,15,20,13],
   r.bike.map((g,i)=>[['Extended','Sag','Bottom'][i],val(g.fork),val(g.pitch,2),val(g.head,2),val(g.seat,2),val(g.bb),val(g.pedal),val(g.reach),val(g.stack),val(g.wheelbase),val(g.trail)]))
 b.heading('Analysis settings')
 b.paragraph(`Ground ${a.reference} / fork ${a.fork} / combined CG ${a.center}, ${val(a.cgHeight)} mm high${a.center==='frame'?', X '+val(a.cgX)+' mm':''}. Rear and front radii ${val(r.setup.rearRadius)} and ${val(r.setup.frontRadius)} mm. Front axle X ${val(r.setup.front[0],3)}, Y ${val(r.setup.front[1],3)} mm.`)
 b.paragraph(`Chain ${a.chain}${r.setup.points.I?' / '+a.idlerTeeth+' T '+(a.under?'under':'over'):''} / pitch ${compact(r.setup.pitch)} mm / ${a.hub} hub / brake ${a.brake}. Positive kickback is backward crank motion. Chain growth includes wrap. Forces omit friction, damping and impacts.`)
 for(const issue of r.warnings)b.paragraph(issue,C.orange)
 b.heading('Spring and wheel load')
 b.paragraph(a.spring==='coil'?`Coil  /  ${val(a.rate,2)} N/mm  /  ${val(a.preload,2)} mm preload`:'Measured force table. Linear interpolation between supplied positions.')
 b.table(['Stroke %','Shock mm','Travel','Shock N','Wheel N','BB to axle change','Growth','Wheel rate N/mm'],[17,19,16,16,16,28,16,24],
  [0,.25,.5,.75,1].map(f=>{const q=r.rows[Math.round(f*(r.rows.length-1))];return [val(f*100),val(q.s,2),val(q.travel,2),val(q.force.shockForce),val(q.force.wheelForce),val(q.lengthChange,2),val(q.force.drive?.growth,2),val(q.rate,2)]}))
 if(a.spring==='table')b.paragraph('Shock mm / N    '+a.curve.map(([s,n])=>compact(s)+'/'+compact(n)).join('    '))
 b.heading('Side-view center distances  /  mm')
 b.paragraph([...r.members,{id:'EF',length:r.eye}].map(q=>q.id+' '+val(q.length,3)+(q.id in a.lengths?' locked':'')).join('    /    '))

 b.next()
 b.heading('Swept clearances  /  '+held(r).length+' below '+compact(k.minimum)+' mm')
 b.paragraph('A minimum can occur between plotted positions. Initial 61-position rear sweep with refinement, separate front travel and simplified envelopes. X, Y and Z are relative to the BB, +Z toward the drive side.')
 b.table(['Pair','Side','Detail','Gap','Shock','Fork','Review'],[32,17,34,13,14,12,16],
  r.gaps.map(g=>({values:[g.check,g.side,g.detail,val(g.value,2),val(g.compression,2),val(g.fork,2),g.status],color:g.value<g.minimum?C.red:C.ink})),6.5,[0,1,2])
 b.ensure(58)
 b.heading('Closest locations  /  first five pairs')
 b.table(['Pair','Side','Point 1  /  X, Y, Z','Point 2  /  X, Y, Z'],[29,15,42,42],r.gaps.slice(0,5).map(g=>[g.check,g.side,...[g.start,g.end].map(p=>[p.x,p.y,p.z].map(n=>val(n,2)).join(', '))]))
 b.paragraph('Round tire sections and simplified component envelopes. Verify both sides throughout travel, including the lowered saddle, cables, reservoir, crank rotation, tire deflection, fasteners, welds and mud room.',C.orange)
 if(k.hose)b.paragraph(`Hose free length ${compact(k.hoseFree)} mm, Z ${compact(k.hoseSide)} mm. Chord allowance only. Check the installed route and bend radius.`)
 if(h.shockFit)shockPage(b,a,r)
 b.next()
 b.heading('Shock and mounting hardware')
 if(h.shockFit)b.paragraph(`${modelName(k)} / reservoir at ${headAt(k)} / collapsed ${val(h.bottom,2)} / room ${val(h.room,2)} after stack allowances. Check the shock fit page.`)
 else b.paragraph(`${k.shock} / body at ${k.bodyAtF?'F':'E'} / OD ${compact(k.bodyDia)} / length ${compact(k.bodyLen)} / shaft OD ${compact(k.shaftDia)} / collapsed ${val(h.bottom,2)} / room ${val(h.room,2)} after 20 mm eye allowance.`)
 if(!h.shockFit&&k.piggy)b.paragraph(`Reservoir OD ${compact(k.canDia)}, length ${compact(k.canLen)}, normal offset ${compact(k.canOffset)}, Z ${compact(k.canSide)}.`)
 b.table(['End','Type','Gap','Mount','Spacer each','Bolt OD','Grip','Residual'],[10,22,14,14,18,14,14,16],h.eyes.map(q=>[q.eye,q.trunnion?'Trunnion':'Through',...[q.gap,q.width,q.spacer,q.bolt,q.grip,q.residual].map(n=>val(n,2))]),6.5,[0,1])
 b.paragraph(`Tab thickness ${compact(k.tab)} mm. ${h.rockers.length?'F grip spans both plates and any end caps. E grip spans tabs and gap.':'Grip spans the tabs and gap.'} Verify engagement, threads, seals and spacer positions.`)
 b.heading(h.bearings+' bearings  /  ~ '+val(h.hardwareMass.bearings,1)+' g  /  nominal bore × outside diameter × '+(h.pivots.some(j=>j.extension)?'body/span':'width'))
 b.table(['ID','Family','Envelope','Qty','Bank','Drive Z','Other Z','Inside','Outside'],[9,17,29,10,13,16,16,16,17],h.pivots.map(q=>[q.id,partName(q),envelope(q),String(q.count),...[q.bank,q.drive,-q.left,q.inner,q.outer].map(n=>val(n,2))]),6.7,[0,1,2])
 for(const j of h.pivots)if(j.extension)
    b.paragraph(j.id+'   /   '+partName(j)+'   /   Inner ring mm   /   '+projectionLabel(j.extension)+'   /   Mirror toward and away from bike center.')
 b.paragraph('Bank is the nominal bearing width per side. Inside and outside are measured between race faces. Z gives the center of each bank.')
 for(const p of h.rockers)b.paragraph(`${p.key}  /  2 × ${compact(p.thickness)} mm plates, ${compact(p.gap)} mm between plates, ${compact(p.outer)} mm overall. See the rocker sheets for face orientation, pocket depths and spacers.`)
 for(const issue of h.holds)b.paragraph(issue,C.red)
 const links=memberRows(h.bars,r.armTubes)
 const need=8+21+5.8*(links.length+1)+3+11
 if(need<=b.q.h-b.m*2-36)b.ensure(need)
 else b.ensure(48)
 b.heading('Link stock  /  planning dimensions')
 b.paragraph(`Tube ${compact(k.od)} OD x ${compact(k.wall)} wall, ${compact(k.density)} g/cm³. Rocker ${compact(k.rocker)} thick${k.plates?.enabled?', '+compact(k.plates.density)+' g/cm³':''}. Estimated tube ${val(h.tubeMass,0)} g, plates ${val(h.plateMass,0)} g. Flare at ${val(100*k.flareAt)}% from inboard. A pair shares a length, with +Z drive and −Z non-drive. Flares split into segments. Three edges form one plate.`)
 if(r.armTubes?.length)b.paragraph(r.armTubes.some(m=>m.developed==null)?'HOLD · An arm cannot be formed. Its control polygon is for layout only. Recheck mass and clearance after fixing the bends.':'Custom arm rows show each hand separately. Length runs between pivot axes along the tube. See Arms for stock, bend data, holds and trims.')
 b.table(['Link','Side','Part','Class','Run','Start Z','End Z'],[11,17,23,15,17,16,16],links,5.8,[0,1,2,3])
 b.paragraph('This table uses nominal centerlines. Check actual bosses, joints, welds, blank allowances and movement through full travel on the physical assembly.',C.orange)
 return b.pages
}
