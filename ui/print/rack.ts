import {shopName,shortName,activeIds} from '../types'
import {fmt,compact} from '../math'
import {edgeText} from '../stockFit'
import {rackLength,rackPlan,sourceName,sectionText,Bar,Plan,feedEdge,edgeNames} from '../rack'
import {C,head,foot,Sheet,table,note,pageMargin,newSheet} from './draft'
import type {Batch} from './book'

function layoutBar(q:Sheet,m:number,y:number,w:number,b:Bar,n:number,offset:number,count:number){
 const f=(a:number)=>fmt(a,2)
 const bar=b.lot,total=bar.length-bar.loss
 const mixed=b.parts.some(x=>x.item.arm)
 const span=count<b.parts.length?'   /   '+(offset+1)+'–'+(offset+count)+' of '+b.parts.length:''
 const tag=(b.trial?'Trial cut ':'Cut ')+n+'   /   '+bar.name+' #'+b.number+span
 q.text(m,y+4,tag,3.98,C.ink,'bold','start',w*.58)
 q.text(m+w,y+4,(bar.spec?bar.spec+' · ':'')+sectionText(bar),3.25,C.navy,'bold','end',w*.4)
 q.text(m,y+10,'Raw '+compact(bar.length,3)+'   −   loss '+compact(bar.loss,3)+'   =   usable '+compact(total,3),3,C.muted,'mono','start',w*.48)
 q.text(m+w,y+10,'Blanks '+f(b.used)+'   /   Kerf loss '+f(b.waste)+'   /   Remnant '+f(b.left),3,C.muted,'mono','end',w*.5)
 const x=(a:number)=>m+a/total*w
 q.fill(m,y+14,w,11,C.soft)
 b.parts.forEach(({item,at,end},i)=>{
   const size=x(end)-x(at)
   q.fill(x(at),y+14,size,11,i%2?C.navy:C.blue)
   if(i>0)q.line(x(at),y+14,x(at),y+25,.35,C.paper)
   if(size>9)q.text(x(at)+size/2,y+21.1,shortName(item.id),3.4,C.paper,'bold','middle',size-2)
 })
 if(w*b.left/total>20)q.text(x(total-b.left/2),y+21.1,'Remnant',3,C.muted,'bold','middle',b.left*w/total-2)
 return table(q,m,y+27,w,[['Order',-15],['Tube',-45],['Feed',-21],[mixed?'Start':'Start A',27],[mixed?'Finish':'End B',27],['Blank',27],[mixed?'After cut':'After B',28]],
  b.parts.slice(offset,offset+count).map(({item,at,end},index)=>{
    const i=index+offset,[a,c]=edgeNames(item)
    return [String(i+1),shopName(item.id),feedEdge(item),(mixed?a+' ':'')+f(at),(mixed?c+' ':'')+f(end),f(rackLength(item.length)),i<b.parts.length-1?'Kerf to '+f(b.parts[i+1].at):b.left?'Save tail':'End']
  }),
  {h:6.9,accent:[3,4]})+7
}

export function rackSheets(ctx:Batch,selection?:string[],plan:Plan=rackPlan(ctx,selection)){
 if(!plan.needs.length)return []
 const first=newSheet(ctx,'Tube stock planner',true),pages=[first]
 const m=pageMargin(ctx),w=first.w-2*m
 const f=(a:number)=>fmt(a,2)
 const anyShared=plan.bars.length>0
 const barN=plan.bars.reduce((s,b)=>s+b.parts.length,0)
 const suggestions=plan.needs.filter(r=>r.source?.proposal).length
 const moving=plan.needs.some(r=>r.arm)
 const label=selection&&(selection.length<activeIds(ctx.doc.design,ctx.s).length||!!ctx.s.motion?.armTubes?.length&&!moving)?'Selected tubes only':'Whole frame'
 let y=head(first,ctx,first.name,moving?'Follow the two joint letters on each moving arm. Reset zero at the feed edge after separating the blank. Unspecified arms need separate stock.':'A and B follow the drawing even when feeding from B. Distances to the rough blank start at the usable ends after preparation.',label+'   /   mm')
 first.text(m,y+4.5,plan.needs.length+' tubes    /    '+plan.assigned+' in drawing    /    '+suggestions+' to try    /    '+barN+' from bars',3.66,C.navy,'bold','start',w*.65)
 first.text(m+w,y+4.5,plan.unmatched+' unresolved    /    '+plan.held+' held',3.5,plan.unmatched||plan.held?C.orange:C.green,'bold','end',w*.33)
 y+=8
 const warn:number[]=[]
 const rows=plan.needs.map((r,i)=>{
   const p=r.assigned&&!r.blocked?r.sc?.placement:undefined
   if(r.message!=='Fits'&&!r.group)warn.push(i)
   return [shopName(r.id),sectionText(r.t),r.blocked?'Hold':f(rackLength(r.length)),r.message,r.arm?.spec&&!r.source?'ID '+r.arm.spec:sourceName(r),
      p?edgeText(p.roughA):'—',p?edgeText(p.roughB):'—',p?.retainedA!=null?f(p.retainedA):'—',p?.retainedB!=null?f(p.retainedB):'—']
 })
 const h=Math.min(9.2,(first.h-m-y-53)/(rows.length+1))
 y=table(first,m,y,w,[['Tube',-32],['Section · mm',-48],['Blank',20],['Status',-25],['Stock source',-38],['A to cut',22],['B to cut',22],['Butt A',19],['Butt B',19]],rows,{h,size:3.1,warn,accent:[2]})
 y+=6
 const reserve=ctx.shop.schedule.reserve??0
 first.text(m,y+2,'Minimum retained butt   /   '+compact(reserve,3)+' mm',3.55,C.ink,'bold')
 first.text(m+w,y+2,'Saw kerf   /   '+(!plan.kerf?'Enter measured width':compact(plan.kerf,3)+' mm'),3.5,plan.kerf?C.ink:C.orange,'bold','end')
 note(first,{x:m,y:y+6,w,h:29},plan.bars.some(b=>b.trial)?'Trial layout. Check other arrangements for a better yield.':anyShared?'See the bar layouts for numbered cuts':'Review the drawing and rack before marking',[
   'Blank includes the current feed allowances. A to cut and B to cut measure material outside the rough blank. “Short” means the blank crosses the usable edge.',
   'Butt A and B measure the full wall left beyond the deepest notch. Try blank is a candidate only. Apply the measurements, check the position and reprint.',
   'Allow for the saw, grip and cleanup. Verify tapered and butted stock by hand. Resolve all highlighted rows before using those blanks.',
   'Head tube and BB shell are separate. Check their stock reports. This plan does not reserve inventory between projects or separate print jobs.'
 ],!!warn.length)
 foot(first,ctx,'Velodraft   /   Stock planner   /   Blanks rounded up to 0.01 mm   /   Confirm material, section, gauge and stock identification')
 let q:Sheet|undefined
 plan.bars.forEach((b,i)=>{
   let offset=0
   while(offset<b.parts.length){
   if(!q||offset||y+27+(b.parts.length+1)*6.9>q.h-m-35){
     q=newSheet(ctx,'Bar layout · '+pages.length,true);pages.push(q)
     y=head(q,ctx,q.name,moving?'One zero at the usable start. Preserve the blank between the two marks. Write both end letters and the hand on each piece.':'Measure A and B from one zero at the usable start of each bar. Preserve the blank between A and B. Read the feed letter separately.',label+'   /   mm')
     note(q,{x:m,y:q.h-m-32,w,h:21},'Layout kerf '+compact(rackLength(plan.kerf),2)+' mm   /   Confirm the saw and usable ends',[
      'Leave the kerf outside each marked blank, on the waste side. Allowances are included. The remnant is after the final separating cut.',
      moving?'Reset zero at the feed letter when marking bends. Leave rounding at the other end. The first joint milled does not change this zero.':'Mark the tube name and A and B on each piece before separating it. Transfer bend marks from the specified feed end of that blank.'
     ],plan.kerf<=0)
     foot(q,ctx,'Velodraft   /   Bar layout   /   Dimensions govern   /   Diagram for reference')
   }
   const count=Math.min(b.parts.length-offset,Math.max(1,Math.floor((q.h-m-35-y-27)/6.9)-1))
   y=layoutBar(q,m,y,w,b,i+1,offset,count)
   offset+=count
   }
 })
 return pages
}
