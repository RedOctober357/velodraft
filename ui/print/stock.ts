import {Scene,V,Tube,TubeModel,profile,tubeLabel,shortName,activeIds} from '../types'
import {shopName} from '../types'
import {fmt,compact,pt,clamp,mid,times} from '../math'
import {tubeLengths} from '../lengths'
import {roughLength,commonCrop,cropRange,edgeText,needsMove,planNote,stateName} from '../stockFit'
import {endNames,gauge,checkProfile,formatOD,diameters,gageText} from '../stock'
import {PrintCtx,Sheet,C,head,foot,newSheet,pageMargin,note,keyRow,table} from './draft'
import {summary,tubeElevation} from './stays'
import {stayTitle} from './stays'
export function stockArt(scene:Scene,id:string,run?:import('../types').Schedule){
 const m=scene.s.tubes[id],t=profile(scene.doc.design,id),plan=m.stock_plan
 const q=new Sheet(268,60,'Wall section · '+shopName(id))
 const [a,b]=endNames(scene,id)
 const heights=m.stations.map(s=>s.h),maxH=Math.max(...heights)
 const crop=plan.usable>0&&plan.crop_b>=0&&m.pattern_ok&&m.form_ok
 const d0=crop?m.trim_a-plan.crop_a:Math.min(0,m.trim_a)
 const d1=crop?m.length-m.trim_b+plan.crop_b:Math.max(m.length,m.length-m.trim_b)
 const x=(d:number)=>32+(d-d0)*204/Math.max(1,d1-d0)
 const h=(d:number)=>{
  const i=m.stations.findIndex(s=>s.d>=d)
  if(i<0)return m.stations.at(-1)!.h
  if(!i)return m.stations[0].h
  const f=m.stations[i-1],g=m.stations[i]
  return f.h+(g.h-f.h)*(d-f.d)/Math.max(.000001,g.d-f.d)
 }
 const keyX=[d0,d1,m.trim_a,m.length-m.trim_b,plan.zone_a,plan.zone_a+t.ta,m.length-plan.zone_b,m.length-plan.zone_b-t.tb,plan.deep_a,m.length-plan.deep_b]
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
 const showCross=(xx:number,h:number,w:number,g:number,name:string,cap:string)=>{
    const factor=11/Math.max(h,w)
    q.ellipse(xx,y,w*factor,h*factor,.3,C.navy,'#92B7E7')
    q.ellipse(xx,y,Math.max(.6,(w-2*g*mag)*factor),Math.max(.6,(h-2*g*mag)*factor),.26,C.navy,C.paper)
    q.cross(xx,y,2,C.line)
    q.text(xx,11,name,3.2,C.ink,'bold','middle',29)
    q.num(xx,47,formatOD(h,w),3.06,C.ink,'middle',29)
    q.num(xx,52,compact(g,3)+' wall',2.8,C.muted,'middle',29)
 }
 showCross(15.5,t.h,t.w,plan.at_a,'A · '+a,'A')
 showCross(252.5,t.h2,t.w2,plan.at_b,'B · '+b,'B')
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
 let end=table(q,m,y,w,[['Tube',-17],['Material',-24],['OD · H × W',-44],['Walls',-34],['Chord',19],['Developed',23],['A tip',23],['B tip',23],['Tip to tip',23],['Miters',21],['Rough',21],['Usable',18],['Mass',15],['Check',-17]],rows,
 {warn:rows.flatMap((a,i)=>a.at(-1)?[i]:[]),accent:[10],size:3.05,h:Math.min(7.8,(q.h-2*m-70)/(rows.length+1))})
 end+=6
 q.text(m,end+1,'End references',3.65,C.ink,'bold')
 q.text(m+w,end+1,subset?`Selected tube mass  ${fmt(ids.reduce((n,id)=>n+ctx.s.tubes[id].mass,0)/1000,3)} kg`:`Tube mass estimate  ${fmt(ctx.s.m.frameMass/1000,3)} kg`,3.5,C.navy,'bold','end')
 end+=5
 const lines:string[]=[
 'TT   Seat to head      /      DT   BB to head      /      ST   BB to collar      /      HT   Lower to upper      /      BB   Non-drive to drive',
 'CS   Dropout to BB or yoke      /      SS   Dropout to seat cluster or TT      /      Cross brace   ST to DT      /      Bridges   Drive to left'
 ]
 if(q.h-m-end>49){
  lines.forEach((l,i)=>q.text(m,end+3+i*5.5,l,3.03,C.muted,'plain','start',w))
  end+=14
 }
 note(q,{x:m,y:end,w,h:22},'Before cutting',[
  'Read A and B separately in mm. “Inside” points toward the other end. “Past” extends beyond the joint datum. Keep that material.',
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
  ['A · '+a,formatOD(t.h,t.w),compact(t.wa,3),f(t.la),f(t.ta),ok?tipOffset(tube.trim_a):'Hold',n(p.deep_a),t.la>0?n(p.kept_a):'—'],
  ['B · '+b,formatOD(t.h2,t.w2),compact(t.wb,3),f(t.lb),f(t.tb),ok?tipOffset(tube.trim_b):'Hold',n(p.deep_b),t.lb>0?n(p.kept_b):'—']
 ],{accent:[7],h:8})
 y+=7
 q.text(m,y,'Blank placement',3.85,C.ink,'bold')
 y+=4
 const rows=[['Stock length',t.stock?f(t.stock):'Unspecified'],['Loss allowance',f(t.loss)],['Usable length',t.stock?f(p.usable):'—'],['A end crop',t.stock?n(p.crop_a):'—'],['B end crop',t.stock?n(p.crop_b):'—']]
 const other=[['A at deepest cut',compact(p.at_a,3)],['Center gauge',compact(t.wall,3)],['B at deepest cut',compact(p.at_b,3)],['Taper starts',f(t.taperStart)],['Taper length',f((t.taper||tube.length-t.taperStart))]]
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

