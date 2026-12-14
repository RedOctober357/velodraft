import {Scene,V,Tube,TubeModel,profile,tubeLabel,shortName,activeIds} from '../types'
import {shopName} from '../types'
import {fmt,compact,pt,clamp,mid,times} from '../math'
import {crossLoop,crossSize,crossName,stationCross,stockAt,sectionAt} from '../sections'
import {armLengths,tubeLengths} from '../lengths'
import {roughLength,commonCrop,cropRange,edgeText,needsMove,planNote,stateName} from '../stockFit'
import {endNames,gauge,checkProfile,formatOD,diameters,gageText} from '../stock'
import {PrintCtx,Sheet,C,head,foot,newSheet,pageMargin,note,keyRow,table} from './draft'
import {summary,tubeElevation} from './stays'
import {stayTitle} from './stays'
export function stockArt(scene:Scene,id:string,run?:import('../types').Schedule){
 const m=scene.s.tubes[id],t=profile(scene.doc.design,id),plan=m.stock_plan
 const q=new Sheet(268,60,'Wall section · '+shopName(id))
 const [a,b]=endNames(scene,id)
 const heights=[...m.stations.map(s=>s.h),...t.sections?.map(s=>s.h)||[]],maxH=Math.max(...heights)
 const crop=plan.usable>0&&plan.crop_b>=0&&m.pattern_ok&&m.form_ok
 const d0=crop?m.trim_a-plan.crop_a:Math.min(0,m.trim_a)
 const d1=crop?m.length-m.trim_b+plan.crop_b:Math.max(m.length,m.length-m.trim_b)
 const x=(d:number)=>32+(d-d0)*204/Math.max(1,d1-d0)
 const h=(d:number)=>{
  if(t.sections?.length&&m.stockOrigin!=null)return stockAt(t.sections,d+m.stockOrigin).h
  const i=m.stations.findIndex(s=>s.d>=d)
  if(i<0)return m.stations.at(-1)!.h
  if(!i)return m.stations[0].h
  const f=m.stations[i-1],g=m.stations[i]
  return f.h+(g.h-f.h)*(d-f.d)/Math.max(.000001,g.d-f.d)
 }
 const keyX=[...(t.sections||[]).map(s=>s.at-(m.stockOrigin??0)),d0,d1,m.trim_a,m.length-m.trim_b,plan.zone_a,plan.zone_a+t.ta,m.length-plan.zone_b,m.length-plan.zone_b-t.tb,plan.deep_a,m.length-plan.deep_b]
 const stations=[...new Set([...keyX,...m.stations.map(s=>s.d),...keyX.flatMap(v=>[v-.001,v+.001])])].filter(d=>d>=d0&&d<=d1).sort((a,b)=>a-b)
 const y=29,mag=Math.min(4,Math.max(1,Math.min(...heights)/2.65/Math.max(t.wa,t.wall,t.wb)))
 const v=22/maxH
 const outside=(s:number)=>stations.map(d=>pt(x(d),y+s*h(d)*v/2))
 const inside=(s:number)=>stations.map(d=>pt(x(d),y+s*(h(d)/2-mag*gauge(t,m,d))*v))
 q.layer='PROFILE'
 for(const sign of [-1,1])q.lines([...outside(sign),...inside(sign).reverse()],.28,C.dark,[],true,'#92B7E7')
 q.line(30,y,238,y,.17,C.line,[4,1.5,.8,1.5])
 const fit=run?.placement
 const marked=crop&&fit?.status==='ready'&&fit.roughA>=-1e-6&&fit.roughB>=-1e-6
 const cutA=marked?d0+fit.roughA:m.trim_a,cutB=marked?d1-fit.roughB:m.length-m.trim_b
 for(const [left,right] of [[d0,cutA],[cutB,d1]]){
  if(crop&&right>left){
   for(let i=0;i<x(right)-x(left);i+=1.65)q.line(x(left)+i,y-10.5,x(left)+i,y+10.5,.18,C.line)
  }
 }
 for(const [d,color,weight] of [[m.trim_a,C.blue,.32],[m.length-m.trim_b,C.blue,.32],[plan.deep_a,C.orange,.23],[m.length-plan.deep_b,C.orange,.23]] as const){
    if(d>=d0&&d<=d1)q.line(x(d),y-12,x(d),y+12,weight,color,color===C.orange?[.9,.75]:[])
 }
 if(marked)for(const at of [x(cutA),x(cutB)]){
    q.line(at,y-11.8,at,y+11.8,.33,C.green)
    q.lines([pt(at-1.6,y+12.9),pt(at,y+10.5),pt(at+1.6,y+12.9)],.25,C.green,[],true,C.green)
 }
 const showCross=(xx:number,at:number,g:number,name:string)=>{
    const sec=sectionAt(m,at)
    const factor=22/Math.max(sec.h,sec.w)
    const edge=(inset:number)=>crossLoop(sec,inset).map(([h,w])=>pt(xx+w*factor,y-h*factor))
    q.lines(edge(0),.3,C.navy,[],true,'#92B7E7')
    q.lines(edge(g*mag),.26,C.navy,[],true,C.paper)
    q.cross(xx,y,2,C.line)
    q.text(xx,11,name,3.2,C.ink,'bold','middle',29)
    q.num(xx,47,crossSize(sec),3.06,C.ink,'middle',29)
    q.num(xx,52,compact(g,3)+' wall',2.8,C.muted,'middle',29)
 }
 showCross(15.5,plan.deep_a,plan.at_a,'A · '+a)
 showCross(252.5,m.length-plan.deep_b,plan.at_b,'B · '+b)
 const joinA=x(m.trim_a),joinB=x(m.length-m.trim_b)
 q.dim(pt(joinA,16),pt(joinB,16),-6,m.pattern_ok?fmt(m.blank,2)+' mm  ·  tip to tip':'Verify joint geometry',C.dark,3.2)
 q.text(134,y+1.05,compact(t.wall,3)+' center',3,C.navy,'bold','middle',73)
 q.text(32,47,`A butt  ${compact(t.la)} mm   /   ${compact(t.wa,3)} wall`,3,C.muted,'plain','start',67)
 q.text(236,47,`B butt  ${compact(t.lb)} mm   /   ${compact(t.wb,3)} wall`,3,C.muted,'plain','end',67)
 q.text(134,47,'Wall ×'+compact(mag,1)+'  ·  schematic',2.9,C.muted,'plain','middle',65)
 q.text(134,56,'Blue · longest tip       /       Orange · deepest cut'+(marked?'       /       Green · blank ends       /       Gray · outside blank':crop?'       /       Gray · outside finished tips':''),2.95,C.muted,'plain','middle')
 return q
}
const tipOffset=(n:number)=>Math.abs(n)<.005?'0.00':fmt(Math.abs(n),2)+(n<0?' past':' inside')
export function cutList(ctx:PrintCtx&{runs:Record<string,import('../types').Schedule>},only?:string[]){
 const q=newSheet(ctx,'Cut list',true),m=pageMargin(ctx),w=q.w-m*2
 const all=activeIds(ctx.doc.design,ctx.s)
 const ids=only??all,subset=all.length!==ids.length
 const arms=only?[]:ctx.s.motion?.armTubes??[]
 const mixed=arms.length>0
 const y=head(q,ctx,subset?'Tube cut list · selected tubes':'Tube cut list','Tips and miters span the longest and deepest edges. A single cut uses the opposite end. Rough includes allowances, rounded up to 0.01 mm. HT and BB use finished lengths.','mm   /   g')
 const rows=ids.map(id=>{
   const model=ctx.s.tubes[id],p=profile(ctx.doc.design,id)
   const [a,b]=endNames(ctx,id)
   const dims=tubeLengths(ctx,id,ctx.runs[id])
   const sc=ctx.runs[id],n=checkProfile(p,model)||(sc?.stockWarning?'Short':sc?.cropWarning?'Crop':needsMove(sc?.placement)?'Shift':sc?.error?'Review':'')
   const valid=model.form_ok&&model.pattern_ok&&model.blank>0
   return [shortName(id),p.material,diameters(p),gageText(p),fmt(model.chord),model.form_ok?fmt(model.length,2):'Hold',
    valid?tipOffset(model.trim_a):'—',valid?tipOffset(model.trim_b):'—',valid?fmt(model.blank,2):'Hold',
    dims.count?(dims.span==null?'Hold':fmt(dims.span,2)):'—',valid&&sc&&!sc.error&&!sc.provisional?fmt(roughLength(sc),2):'Hold',p.stock>0?fmt(p.stock-p.loss,1):'—',fmt(model.mass,0),n||(dims.datum?'Datum':'')]
 })
 for(const arm of arms){
   const d=armLengths(arm)
   const value=(x:number|null)=>x==null?'Hold':fmt(x,2)
   rows.push([d.id,arm.material||'—','Ø'+compact(arm.od,3),compact(arm.wall,3),fmt(arm.chord),value(d.developed),
     d.trimA==null?'—':tipOffset(d.trimA),d.trimB==null?'—':tipOffset(d.trimB),value(d.tips),value(d.span),
     value(d.rough),'—',arm.grams==null?'—':fmt(arm.grams,0),d.warning?'Hold':''])
 }
 let end=table(q,m,y,w,[['Tube',-17],['Material',-24],['OD · H × W',-44],['Walls',-34],['Chord',19],['Developed',23],[mixed?'First tip':'A tip',23],[mixed?'Last tip':'B tip',23],['Tip to tip',23],['Miters',21],['Rough',21],['Usable',18],['Mass',15],['Check',-17]],rows,
 {warn:rows.flatMap((a,i)=>a.at(-1)?[i]:[]),accent:[10],size:3.05,h:Math.min(7.8,(q.h-2*m-70)/(rows.length+1))})
 end+=6
 q.text(m,end+1,'End references',3.65,C.ink,'bold')
 const listed=ids.reduce((n,id)=>n+ctx.s.tubes[id].mass,0)+arms.reduce((n,t)=>n+(t.grams??0),0)
 q.text(m+w,end+1,mixed?(arms.some(t=>t.grams==null)?'Listed mass incomplete':'Listed tubes '+fmt(listed/1000,3)+' kg'):subset||ids.includes('fb')?`Selected tube mass  ${fmt(ids.reduce((n,id)=>n+ctx.s.tubes[id].mass,0)/1000,3)} kg`:`Tube mass estimate  ${fmt(ctx.s.m.frameMass/1000,3)} kg`,3.5,C.navy,'bold','end')
 end+=5
 const forkLine='Fork   Blades run from axle ends to crown. Crown tubes run from steerer to blade. Steerer runs from base to stem end.'
 const lines:string[]=ids.every(k=>k.startsWith('f'))?[forkLine,'Right is the drive side. Read the lettered ends before turning either blade. Use the jig sheet to locate the crown.']:[
 'TT   Seat to head      /      DT   BB to head      /      ST   BB to collar      /      HT   Lower to upper      /      BB   Non-drive to drive',
 mixed?'Use the first two letters of each arm code as its start and finish. The suffix D is drive and N is non-drive. Verify the arm templates.':'CS   Dropout to BB or yoke      /      SS   Dropout to seat cluster or TT      /      Cross brace   ST to DT      /      Bridges   Drive to left',
 ...ids.includes('fb')?[forkLine]:[]
 ]
 if(q.h-m-end>49+(lines.length-2)*5.5){
  lines.forEach((l,i)=>q.text(m,end+3+i*5.5,l,3.03,C.muted,'plain','start',w))
  end+=3+lines.length*5.5
 }
 note(q,{x:m,y:end,w,h:22},'Before cutting',[
  mixed?'For moving arms, feed and measure from the first letter even when milling the other end first. Leave rounding at the tail.':'Read A and B separately in mm. “Inside” points toward the other end. “Past” extends beyond the joint datum. Keep that material.',
  'Hold indicates a bend or contour conflict. Datum uses an unmodeled end. Check dropouts, tabs and yokes. Usable stock excludes the stated loss.',
  'Tube mass uses the modeled profiles before notching and excludes dropouts, bosses, welds and paint. Verify butt positions on the actual stock.'
 ])
 foot(q,ctx,'Velodraft   /   Cut list   /   Review flagged rows before use')
 return q
}
export function stockCard(ctx:import('./book').Batch,id:string){
 const q=newSheet(ctx,'Tube stock · '+shopName(id)),m=pageMargin(ctx),w=q.w-2*m
 const t=profile(ctx.doc.design,id),tube=ctx.s.tubes[id],p=tube.stock_plan
 const [a,b]=endNames(ctx,id),ok=tube.pattern_ok&&tube.form_ok
 const f=(n:number)=>fmt(n,2),n=(v:number)=>ok?f(v):'Hold'
 let y=head(q,ctx,q.name,`${t.material}   /   ${t.spec||'Custom stock'}   /   A at ${a}   /   B at ${b}`,'Bench record   /   mm')
 summary(q,m,y,w,[['3D chord',f(tube.chord)],['Developed',tube.form_ok?f(tube.length):'Hold'],['Tip to tip',n(tube.blank)],['Estimated mass',fmt(tube.mass,1)+' g']])
 y+=19
 const art=stockArt(ctx,id,ctx.runs[id]),k=w/art.w
 q.place(art,m,y,k)
 y+=art.h*k+7
 q.text(m,y,'Butts and transition lengths',3.9,C.ink,'bold')
 q.text(m+w,y,t.rawButts?'Measured from usable blank ends':'Measured from joint datums',2.92,C.muted,'plain','end')
 y=table(q,m,y+3,w,[['End',-26],['H × W',32],['Wall',17],['Butt',20],['Transition',23],['Tip offset',24],['Deep cut',22],['Retained',25]],[
  ['A · '+a,t.sections?.length?crossSize(stationCross(t.sections[0])):formatOD(t.h,t.w),compact(t.wa,3),f(t.la),f(t.ta),ok?tipOffset(tube.trim_a):'Hold',n(p.deep_a),t.la>0?n(p.kept_a):'—'],
  ['B · '+b,t.sections?.length?crossSize(stationCross(t.sections.at(-1)!)):formatOD(t.h2,t.w2),compact(t.wb,3),f(t.lb),f(t.tb),ok?tipOffset(tube.trim_b):'Hold',n(p.deep_b),t.lb>0?n(p.kept_b):'—']
 ],{accent:[7],h:8})
 y+=7
 q.text(m,y,'Blank placement',3.85,C.ink,'bold')
 y+=4
 const rows=[['Stock length',t.stock?f(t.stock):'Unspecified'],['Loss allowance',f(t.loss)],['Usable length',t.stock?f(p.usable):'—'],['A end crop',t.stock?n(p.crop_a):'—'],['B end crop',t.stock?n(p.crop_b):'—']]
 const other=[['A at deepest cut',compact(p.at_a,3)],['Center gauge',compact(t.wall,3)],['B at deepest cut',compact(p.at_b,3)],['Taper starts',f(t.taperStart)],['Taper length',f((t.taper||tube.length-t.taperStart))]]
 if(t.sections?.length){
    other[3]=['Measured sections',String(t.sections.length)]
    other[4]=['Source zero',t.sectionRef?.from?'End '+t.sectionRef.from:'End A']
 }
 for(let i=0;i<rows.length;i++){
   keyRow(q,m,y+i*6+3,w*.46,rows[i][0],rows[i][1])
   keyRow(q,m+w*.52,y+i*6+3,w*.48,other[i][0],other[i][1])
 }
 y+=37
 const sc=ctx.runs[id],fit=sc?.placement,common=commonCrop(ctx.runs,id,ctx.doc.design.g.asymmetric)
 if(fit){
   q.text(m,y,'Rough blank · '+f(roughLength(sc))+' mm',3.8,C.ink,'bold')
   q.text(m+w,y,stateName(fit)+'   /   '+f(fit.margin)+' mm minimum retained butt',3.06,needsMove(fit)?C.red:C.muted,'plain','end',w*.55)
   y+=3
   y=table(q,m,y,w,[['A to blank',30],['B to blank',30],['Allowed A crop',42],['Proposed A',30],['Reserve A',28],['Reserve B',28]],[
     [t.stock?edgeText(fit.roughA):'—',t.stock?edgeText(fit.roughB):'—',common?cropRange(common):'—',common?f(common.balance):'—',common?.a!=null?f(common.a):'—',common?.b!=null?f(common.b):'—']
   ],{h:7.5,accent:[3],warn:needsMove(fit)?[0]:[]})
   q.text(m,y+4.5,common?.pair?'Shared crop for the pair. Proposed reserves show the smaller value per end.':'A and B are measured from the usable ends. Proposed reserves use the suggested A crop.',2.95,C.muted,'plain','start',w)
   y+=9
 }
 const flag=checkProfile(t,tube)||(sc?.error?'Feed':needsMove(fit)?'Position':fit?.status==='datum'?'Butts':'')
 note(q,{x:m,y,w,h:23},flag?'Review · '+flag:'Stock check',[
  'Retained is the distance from the deepest notch to the end of the full butt. A negative value means the cut enters thinner stock.',
  fit?.balance!=null&&!common?'A shared crop does not fit these stays. Check both ends or model the left stay independently.':planNote(t,tube,sc),
  'Tip offset is in mm from the joint datum. “Inside” points toward the other end. “Past” extends beyond this joint.'
 ],!!flag)
 foot(q,ctx,'Velodraft   /   '+shortName(id)+'   /   Stock planning   /   Dimensions govern')
 return q
}

// One measured stock table follows the planning card. Pages stay with
// their tube in both the single export and the indexed workshop packet.
export function stockPages(ctx:import('./book').Batch,id:string){
 const pages=[stockCard(ctx,id)]
 const t=profile(ctx.doc.design,id),rows=t.sections,ref=t.sectionRef,tube=ctx.s.tubes[id]
 if(!rows?.length)return pages
 const [a,b]=endNames(ctx,id),m=pageMargin(ctx)
 const size=(n:number)=>compact(n,3)
 const usable=t.stock-t.loss
 const tip=t.crop+(tube.pattern_ok?tube.blank:0)
 const total=rows.length
 const perPage=Math.max(4,Math.min(11,Math.floor((pages[0].h-2*m-135)/10)))
 for(let offset=0;offset<total;offset+=perPage){
   const name='Sections · '+shopName(id)+(total>perPage?' · '+(1+offset/perPage):'')
   const q=newSheet(ctx,name),w=q.w-2*m
   pages.push(q)
   let y=head(q,ctx,q.name,[t.spec||t.material,'A at '+a,'B at '+b,size(usable)+' mm usable'].join('   /   '),'Stock   /   mm')
   const x=(d:number)=>m+22+(w-24)*d/usable
   const height=Math.max(...rows.flatMap(r=>[r.h,r.w]))
   const factor=12/height
   for(const key of ['h','w'] as const){
      const mid=y+10
      const edge=(s:number)=>rows.map(r=>pt(x(r.at),mid+s*r[key]*factor*.5))
      q.text(m,mid+1,key==='h'?'Side · H':'Plan · W',3.2,C.ink,'bold')
      q.lines([...edge(-1),...edge(1).reverse()],.28,C.navy,[],true,C.pale)
      q.line(x(0)-1,mid,x(usable)+1,mid,.17,C.line,[3,1.5])
      for(const r of rows)q.line(x(r.at),mid-7,x(r.at),mid+7,.16,C.muted)
      if(tube.pattern_ok)for(const pos of [t.crop,tip])if(pos>=0&&pos<=usable)q.line(x(pos),mid-8,x(pos),mid+8,.34,C.green,[1.4,.75])
      y+=20
   }
   q.text(m,y+4,'A · '+a,3.03,C.navy,'bold','start',w*.27)
   q.text(m+w*.5,y+4,tube.pattern_ok?'Dashed · finished tips at '+size(t.crop)+' and '+size(tip)+' mm':'HOLD · check end cuts',3.03,tube.pattern_ok&&tip<=usable+.000001?C.green:C.red,'bold','middle',w*.45)
   q.text(m+w,y+4,'B · '+b,3.03,C.navy,'bold','end',w*.27)
   y+=9
   const group=rows.slice(offset,offset+perPage)
   const h=10
   const start=y
   y=table(q,m,y,w,[['Section',-24],['From A',25],['From B',25],['Shape',-31],['Side H',23],['Across W',23],['Outside R',28]],
     group.map((row,i)=>['#'+(offset+i+1),size(row.at),size(usable-row.at),crossName(stationCross(row)),size(row.h),size(row.w),row.radius==null?'—':size(row.radius)]),
     {h,accent:[1]})
   group.forEach((row,i)=>{
      const k=7/Math.max(row.h,row.w)
      q.lines(crossLoop(stationCross(row),0,64).map(([a,b])=>pt(m+w*.093+b*k,start+(i+1.5)*h-a*k)),.32,C.blue,[],true,C.pale)
   })
   y+=5
   const from=ref?.from||'A'
   note(q,{x:m,y,w,h:23},'Read from the usable stock ends before bending',[
      'H lies in the side view. W runs across the bike. Match both before marking the bends. R is the outside corner radius.',
      'Repeat a size for a constant section. Intermediate dimensions change linearly. The sketch is schematic.',
      (from==='B'?'Source runs from B. The table and butt ends are reversed. ':'Source runs from A. ')+
      (tube.stock_plan.stock_ok?'Check actual stock, wall and crop before cutting.':'HOLD · check stock position and end cuts.')
   ],!tube.stock_plan.stock_ok)
   y+=29
   if(ref){
      q.text(m,y,[ref.name,ref.page,ref.edited?'edited':ref.basis].filter(Boolean).join('   /   '),3.2,C.ink,'bold','start',w)
      q.text(m,y+5,ref.source,2.95,C.muted,'plain','start',w)
      if(ref.notes)q.text(m,y+10,ref.notes,2.95,C.ink,'plain','start',w)
   }
   foot(q,ctx,'Velodraft   /   '+shortName(id)+'   /   Measured stock   /   Dimensions govern')
 }
 return pages
}

