import type {Print} from '../types'
import {compact,fmt,clock} from '../math'
import {withDir} from '../jig'
import {C,Sheet,newSheet,pageMargin,table,head,foot,note,type PrintCtx} from '../print/draft'
import {operation} from '../print/mill'
import {summary} from '../print/stays'
import {wrapDrawing} from '../print/wraps'
import {tile} from '../print/tile'
import {turnWords,swapInstruction,stripeWord,doubleWord} from '../shop'
import {inside,quality,ready,stations,tagged,tdId,warnings,type Part,type Run} from './shop'
import {layoutSheet} from './partsView'
import {station} from './drawing'

const f=(x:number)=>fmt(x,2)
const id=(p:Part)=>p.code+' · '+p.name
const stamped=(r:Run)=>station(r.origin)+' BB zero'
function page(ctx:PrintCtx,title:string,subtitle:string,caption='Tandem   /   mm',wide=false){
 const q=newSheet(ctx,'Tandem · '+title,wide)
 const m=pageMargin(ctx),w=q.w-m*2
 const y=head(q,ctx,title,subtitle,caption)
 foot(q,ctx,'Tandem   /   '+title+'   /   '+ctx.doc.name)
 return {q,m,w,y,limit:q.h-m-11}
}
function chunks<T>(rows:T[],n:number){
 const out:T[][]=[]
 for(let i=0;i<rows.length;i+=n)out.push(rows.slice(i,i+n))
 return out
}
function cover(ctx:PrintCtx,r:Run){
 const all=r.work.parts,held=all.filter(p=>!ready(p)),caption=stamped(r)
 const {q,m,w,y,limit}=page(ctx,'Two-shell fabrication',r.jig.style.name+'   /   '+caption+'   /   '+(held.length?held.length+' on hold · dashed in orange':'Review measurements on the jig'), 'Tandem   /   mm',true)
 const view=layoutSheet({...r,unit:'mm',digits:2},w,limit-y-37)
 q.place(view,m,y)
 summary(q,m,limit-37,w,[['BB span X',f(r.plan.o.span)],['Stoker rise',f(r.plan.o.rise)],['BB centers',f(r.plan.chain.center)],['Rear center',f(r.plan.o.rear)]],14)
 note(q,{x:m,y:limit-20,w,h:20},'Side projection   /   R and F mark axles, SB and CB mark shell centers',[
    held.length?'Cut lengths and operations withheld for '+held.map(p=>p.code).join(', ')+'. Review the hold list.':'Check the joint order, all stock dimensions and wall transitions against the measured frame.',
    'Each end uses its own named receiving tube. Verify clearances, weld access, fixture capacity and strength separately.'
 ],!!held.length)
 return q
}
function fixturePage(ctx:PrintCtx,r:Run){
 const jig=r.jig
 const {q,m,w,y,limit}=page(ctx,'Fixture · '+stamped(r),jig.style.name+'   /   '+jig.axes+'   /   '+jig.jigWord+'   /   '+jig.orientation)
 const bottom=limit-(jig.rows.length+1)*7.8-45
 q.place(layoutSheet({...r,unit:'mm',digits:2},w,bottom-y,'',true),m,y)
 const ref=station(r.origin==='captain'?'stoker':'captain')
 const sign=(x:number)=>(x>=.005?'+':'')+f(x)
 note(q,{x:m,y:bottom,w,h:18},ref+' BB   /   Raw jig X '+sign(jig.second.x)+' mm    Y '+sign(jig.second.y)+' mm',[
    'Forward X and up Y are positive on these axes. Apply the second holder offsets separately.',
    'Calibrated readings below include the selected jig zeros. Recheck after re-clamping.'
 ])
 const end=table(q,m,bottom+21,w,[['Control',-34],['Datum',26],['With zero',28],['Scale check',25]],jig.rows.map(d=>[d.code+' · '+d.title,withDir(d,false,'mm',2),withDir(d,true,'mm',2),d.warning||'—']),{h:7.8,accent:[2],warn:jig.rows.flatMap((d,i)=>d.warning?[i]:[])})
 note(q,{x:m,y:end+3,w,h:20},jig.warnings.length?'Check jig limits before setting the fixture':'Verify both shell tools before loading the frame',[
    jig.warnings[0]||'Measure axis heights and tower reach on this jig. Head and axle coordinates use the same shell origin.',
    'Seat angle and post offset refer to '+station(r.origin).toLowerCase()+'. Confirm both post axes against the station map.'
 ],!!jig.warnings.length)
 return q
}
function stockPages(ctx:PrintCtx,r:Run){
 return chunks(r.work.parts,19).map((group,i)=>{
   const {q,m,w,y,limit}=page(ctx,'Cut list'+(i?' · continued':''),'In fit order. All blanks include the allowance on both tips except for the two BB shells and head tube.')
   const rows=group.map(p=>[p.code,p.name,p.a,p.b,f(p.model.length),...(ready(p)?[f(p.model.blank),f(inside(p)),f(p.schedule!.cutLength!)]:['—','—','HOLD'])])
   const end=table(q,m,y,w,[['ID',-13],['Tube',-32],['End A',-28],['End B',-26],['Developed',23],['Tip–tip',20],['Root–root',23],['Blank',18]],rows,{size:2.91,h:Math.min(8,(limit-y-32)/(group.length+1)),warn:group.flatMap((p,i)=>ready(p)?[]:[i]),accent:[7]})
   note(q,{x:m,y:Math.min(limit-28,end+4),w,h:28},'A is the first end. Mark both ends before bending.',[
    'Developed follows the centerline between the joint datums. Tip–tip connects the two longest points.',
    'Root–root subtracts both deepest cuts. A square end uses its cut face. The printed blank rounds up to 0.01 mm.',
    'Allowance at each tip   '+compact(r.scene.doc.drawing.tandem?.fabrication?.allowance??2)+' mm. Check the actual grip length, kerf and stock position.',
    'Fit the first listed receiver before the additional reliefs. A profile cut requires the finished contour.'
   ])
   return q
 })
}
function profilePages(ctx:PrintCtx,r:Run){
 return chunks(r.work.parts,16).map(group=>{
   const {q,m,w,y}=page(ctx,'Stock and wall schedule','Nominal height × width at A and B. Confirm every section, material and allowance on the actual tube.')
   const rows=group.map(p=>{
     const m=p.model,t=p.profile,a=m.stations[0],b=m.stations.at(-1)!
     return [p.code,t.material,[a.h,a.w].map(x=>compact(x)).join(' × '),[b.h,b.w].map(x=>compact(x)).join(' × '),
        [m.stock_plan.at_a||t.wall,t.wall,m.stock_plan.at_b||t.wall].map(x=>compact(x)).join(' / '),
        t.stock?compact(t.stock-t.loss):'—',p.grams!=null?f(p.grams):'HOLD']
   })
   const end=table(q,m,y,w,[['ID',-14],['Material',-27],['End A',27],['End B',27],['Wall A / mid / B',38],['Usable',21],['Est. g',19]],rows,{h:8,size:2.95,warn:group.flatMap((p,i)=>ready(p)?[]:[i])})
   note(q,{x:m,y:end+4,w,h:24},'Measured inventory takes precedence',[
    'A dash in Usable means no stock length was entered. Check the blank against inventory before cutting.',
    'A and B wall values are at the deepest miter. Mid is the nominal main wall. Weights exclude hardware and welds.',
    'Review the master’s taper, butt and bend details for inherited tubing. Verify both bores and seatpost clearances.'
   ])
   return q
 })
}
function coordinatePages(ctx:PrintCtx,r:Run){
 return chunks(stations(r),18).map((group,i)=>{
   const {q,m,w,y}=page(ctx,'Joint stations · '+(i+1),stamped(r)+'   /   Z positive to drive side. Raw jig coordinates exclude individual scale zeros.')
   const end=table(q,m,y,w,[['End',-17],['Receiver / face',-35],['Level X',25],['Level Y',24],['Z',18],['Jig X',25],['Jig Y',25]],
     group.map(j=>[j.id,j.ref,f(j.level.x),f(j.level.y),f(j.level.z),f(j.raw.x),f(j.raw.y)]),{h:7.7,accent:[5,6]})
   note(q,{x:m,y:end+4,w,h:19},'Joint datums on the tube axis',[
      'Each point is measured from '+station(r.origin).toLowerCase()+' BB. For tube lengths use the cut list.',
      'For named plug and socket joints the station already includes the end cut shift. Check the actual engagement.'
   ])
   return q
 })
}
function reviewPages(ctx:PrintCtx,r:Run){
 const rows:[string,string,string][]=[]
 for(const p of r.work.parts){
   p.holds.forEach(n=>rows.push([p.code,'HOLD',n]))
   p.notes.forEach(n=>rows.push([p.code,'Review',n]))
   if(quality(p)==='Profile')rows.push([p.code,'Contour','A cutter would overcut or miss part of the receiver. Fit the profile to the actual part.'])
   if(p.patterns.some(q=>q.approximation))rows.push([p.code,'Estimate','Changing oval. Paper development is approximate. Verify the actual rim.'])
 }
 warnings(r).forEach(n=>rows.push(['Jig / fit','Check',n]))
 return chunks(rows,20).map(group=>{
   const {q,m,w,y}=page(ctx,'Before cutting','Resolve held joints and regenerate the packet. A held tube has no usable blank, feed, mill setup or wrap.')
   table(q,m,y,w,[['ID',-17],['Status',-21],['What to check',-140]],group,{h:8,size:2.85,warn:group.flatMap((v,i)=>v[1]==='HOLD'?[i]:[])})
   return q
 })
}
function bends(ctx:PrintCtx,parts:Part[]){
 const rows=parts.flatMap(p=>p.schedule?.rows.map(b=>[p.code,String(b.i),f(b.feed),f(b.mark),f(b.finish),turnWords(b.stockTurn,2),f(b.turn)+'°',f(b.radius),f(b.arc)])??[])
 return chunks(rows,16).map(group=>{
   const {q,m,w,y}=page(ctx,'Bend sequence','From the raw A edge, feed toward B   /   Die clock '+clock(ctx.shop.dieClock)+'   /   Geometric targets, no springback correction')
   const end=table(q,m,y,w,[['ID',14],['Step',11],['Straight',18],['Start',18],['End',18],['Turn stock',27],['Bend',18],['CLR',16],['Arc',17]],group,{h:8,accent:[3,5]})
   note(q,{x:m,y:end+4,w,h:23},'Sight from A toward B',[
     'Start and end are cumulative. Straight is the feed since the last bend ended. Mark from one edge.',
     'The first stock rotation indexes the single stripe to the selected die. Later turns are relative.',
     'Check tangent grip, tooling radius, die calibration, compensation and remaining tail on a test piece.'
   ])
   return q
 })
}
function shopCards(ctx:PrintCtx,p:Part){
 const {patterns}=tagged(p)
 const rows=patterns.flatMap(pat=>pat.setups.map((_,i)=>({pat,i})))
 const stripe='Single on '+stripeWord(tdId(p))+' face   /   Double toward '+doubleWord(tdId(p))
 return chunks(rows,2).map((g,i)=>{
    const {q,m,w,y,limit}=page(ctx,id(p)+'   /   Mill'+(rows.length>2?' '+(i+1)+' of '+Math.ceil(rows.length/2):''),stripe+'   /   Vertical spindle   /   From saw toward free stock')
    summary(q,m,y,w,[['End A',p.a],['End B',p.b],['Between datums',f(p.model.length)],['Longest tips',f(p.model.blank)]],14)
    const h=Math.min(85,(limit-y-48)/g.length-2)
    g.forEach(({pat,i},j)=>operation(q,ctx,pat,i,m,y+18+j*(h+2),w,h))
    note(q,{x:m,y:limit-27,w,h:27},'Check the single and double stripes before every operation',[
      swapInstruction(patterns,!!p.model.bends.length),
      '12 is top, 3 faces you, 6 faces the table and 9 faces away. Triangles indicate the longest tips.',
      'Cut A before B. Keep the same end in the vise for a numbered relief. Hand fit any profile-only portion.',
      'These are local tangents. Check a bent or tapered part against the installed marks and the finished wrap.'
    ])
    return q
 })
}
export function tubeWrap(ctx:PrintCtx,p:Part){
 if(!ready(p)||!p.patterns.length)return []
 const {member,patterns}=tagged(p)
 const wrap=wrapDrawing(patterns,member,37,'Tandem · '+p.code)
 return tile(wrap,ctx,'Tandem   /   '+id(p),'A   /   '+p.a+'      B   /   '+p.b+'      ·      Printed side out. Check scale and both stripes.')
}
export type SectionId='all'|'layout'|'mill'|'wrap'
export function shopSheets(r:Run,print:Print,mode:SectionId='all',one?:string){
 if(r.plan.problems.length)throw Error(r.plan.problems[0])
 const ctx={...r.scene,shop:r.shop,print}
 const parts=r.work.parts.filter(p=>ready(p)&&(!one||one===p.code))
 const out:Sheet[]=[]
 if(mode==='all'||mode==='layout')out.push(cover(ctx,r),fixturePage(ctx,r),...stockPages(ctx,r),...reviewPages(ctx,r),...profilePages(ctx,r),...coordinatePages(ctx,r))
 if(mode==='all'||mode==='mill')out.push(...bends(ctx,parts))
 for(const p of parts){
    if(mode==='all'||mode==='mill')out.push(...shopCards(ctx,p))
    if(mode==='all'||mode==='wrap')out.push(...tubeWrap(ctx,p))
 }
 if(!out.length)throw Error('No available operations in this selection. Review the cut list.')
 return out
}
