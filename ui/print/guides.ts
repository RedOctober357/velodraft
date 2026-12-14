import {roughLength} from '../stockFit'
import {Pattern,GuideOptions,shopName,Schedule} from '../types'
import {pt,fmt,compact,clock} from '../math'
import {guideFit,stampLabel,needsSplit,outlineSize,usableGrip,fromBlank} from '../endStock'
import {doubleWord,stripeWord,receive,sawLine,wrap} from '../shop'
import {C,Sheet,head,foot,note,pageMargin,newSheet} from './draft'
import {endClock} from './mill'
import type {Batch} from './book'

export type GuidePlan={
 p:Pattern,opt:GuideOptions,hold:string,changes:string[],fit:ReturnType<typeof guideFit>,
 sc?:Schedule,edge:number|null,station:number|null
}
export function planGuide(p:Pattern,settings:GuideOptions,sc?:Schedule):GuidePlan{
 const max=Math.min(180,Math.floor((usableGrip(p)+1e-7)*100)/100)
 const opt={...settings,ring:false,split:settings.split||needsSplit(p),body:Math.min(settings.body,max)}
 const hold=p.issue||(max<5?'Less than 5 mm of matching stock remains after the cut. Review the bend or taper.':'')
 const changes=[]
 if(settings.body>max)changes.push('Grip shortened to '+compact(max,2)+' mm')
 if(!settings.split&&opt.split)changes.push('Split to clear taper')
 if(!stampLabel(p,opt))changes.push('Mark ID by hand')
 const fit=guideFit(p,opt)
 const edge=hold?null:fromBlank(sc,p.end,fit.size)
 const station=edge===null||!sc?null:sc.from===p.end?edge:sc.total-edge
 return {p,opt,hold,changes,fit,sc,edge,station}
}
const plans=(sheets:Sheet[])=>sheets.flatMap(q=>[...(q.guides??[]),...(q.armGuides??[])])
export const includedGuides=(sheets:Sheet[])=>plans(sheets).filter(g=>!g.hold)
export function kitSummary(sheets:Sheet[]){
 const all=plans(sheets),list=includedGuides(sheets)
 return {count:list.length,files:list.reduce((n,g)=>n+(('opt' in g?g.opt:g.query.options).split?2:1),0),held:all.length-list.length,adjusted:list.filter(g=>g.changes.length).length}
}

function guideRow(q:Sheet,g:GuidePlan|undefined,key:'A'|'B',x:number,y:number,w:number,h:number){
 const half=key==='A',r=x+w
 q.fill(x,y,w,h,C.sheet)
 q.fill(x,y,w,9,g?.hold?C.red:!g?C.muted:C.dark)
 const cap=g?receive(g.p.into):'No modeled notch'
 q.text(x+3,y+6.05,key+'    /    '+cap,3.9,C.paper,'bold','start',w*.56)
 q.text(r-3,y+6.05,!g?'NO STL':g.hold?'HOLD    /    NO STL':(half?'1 base band':'2 base bands')+(g.opt.split?'    /    Split pair':'    /    Sleeve'),3.16,C.paper,'bold','end',w*.4)
 if(!g||g.hold){
   const msg=g?.hold||'Check the actual end detail and any hardware or trimming before cutting.'
   q.text(x+4,y+21,g?'Resolve this end first':'No tracing guide for this end',4.55,g?C.red:C.ink,'bold')
   q.text(x+4,y+30,msg,3.35,C.ink,'plain','start',w-8)
   q.text(x+4,y+38,g?'Refresh this card and export the guides again after correcting the joint.':'This card lists only the modeled intersections.',3.06,C.muted,'plain','start',w-8)
   return
 }
 const {p,opt,fit,changes}=g,stamp=stampLabel(p,opt)
 const diag=Math.min(49,w*.295),cx=x+diag*.5,left=x+diag+2,dy=y+10
 const max=w-diag-5,space=max/2
 const mill={...p.setups[0],stripe:0,drive:half?90:270}
 q.text(cx,dy+5.7,'LOOK INTO '+key,2.85,C.navy,'bold','middle')
 endClock(q,cx,dy+25,13.1,p,mill)
 q.text(cx,dy+45,half?'Double at 3:00':'Double at 9:00',3.05,C.orange,'bold','middle',diag-2)
 q.text(cx,dy+50.3,'Tip at '+clock(wrap((half?1:-1)*p.longest)),3.08,C.ink,'bold','middle',diag-2)
 q.line(left-2,dy+3,left-2,dy+52,.2,C.soft)
 const header=stamp?'RAISED ID':'HAND LABEL'
 q.fill(left+1,dy+2,max-1,10,C.pale)
 q.text(left+4,dy+8.5,header,2.82,C.navy,'bold')
 q.text(left+29,dy+9,p.guideId,5.05,C.blue,'bold','start',23)
 q.text(r-6,dy+8.5,(fit.varies?'Tapered':'Parallel')+'   /   '+compact(opt.body,2)+' mm grip',3.03,C.navy,'bold','end',max-56)
 const field=(col:number,i:number,name:string,value:string)=>{
    const a=left+2+col*space,b=dy+18+i*13.1
    q.text(a,b,name,2.8,C.muted,'plain','start',space-3)
    q.text(a,b+5.2,value,3.82,i===0?C.navy:C.ink,'bold','start',space-3)
 }
 field(0,0,'Flat back behind longest tip',fmt(fit.size,2)+' mm')
 field(1,0,fit.back<0?'Back beyond joint datum':'Back in from joint datum',fmt(Math.abs(fit.back),2)+' mm')
 field(0,1,'Tube at back  /  H × W',outlineSize(fit.at)+' mm')
 field(1,1,'Bore at back  /  H × W',outlineSize(fit.at,opt.clearance)+' mm')
 field(0,2,'Notch depth',fmt(p.hi-p.lo,2)+' mm')
 field(1,2,'Back from '+key+' blank edge',g.edge===null?'Review blank':fmt(g.edge,2)+' mm')
 const bottom=y+h
 q.line(x+3,bottom-11.2,r-3,bottom-11.2,.2,C.line)
 const note=changes.join('  ·  ')||(p.approximation?'Changing oval. Check both axes on the actual tube.':'Read ID with the flat back on the left. Trace the inside lip.')
 q.text(x+3,bottom-6.7,note,3.07,changes.length||p.approximation?C.orange:C.ink,changes.length?'bold':'plain','start',w-6)
 q.text(x+3,bottom-2.25,sawLine([p]),2.82,C.navy,'bold','start',w-6)
}
export function guideCard(ctx:Batch,id:string){
 const settings=ctx.shop.guide
 const list=ctx.pats.filter(p=>p.id===id).sort((a,b)=>a.end.localeCompare(b.end)).map(p=>planGuide(p,settings,ctx.runs[p.id]))
 if(!list.length)throw Error('No guide ends are modeled for this tube.')
 const q=newSheet(ctx,'Tracing guides · '+shopName(id))
 q.guides=list
 q.tube=id
 q.operation='guide'
 const m=pageMargin(ctx),w=q.w-m*2
 const y=head(q,ctx,q.name,id.startsWith('fb')?'Single rib on top. Pair on your right with A nearest you, left with B nearest you. Match both to the local jig marks.':'Hold the single '+stripeWord(id)+' rib at 12. Double marks face '+doubleWord(id)+'. These clocks show the guide before tilting or rolling at the mill.','Reference   /   mm')
 const t=ctx.s.tubes[id]
 const pair=list.length===2&&list.every(g=>!g.hold)
 const delta=pair?t.length-list.reduce((s,g)=>s+g.fit.back,0):0
 const status=kitSummary([q])
 const sc=ctx.runs[id]
 const raw=sc&&!sc.error&&!sc.provisional?'Blank '+fmt(roughLength(sc),2)+' mm':'Review blank'
 const settingsLine=raw+'   /   '+compact(settings.wall,2)+' wall   /   '+compact(settings.clearance,3)+' radial gap   /   '+compact(settings.body,2)+' requested grip'
 q.text(m+1,y+4.3,settingsLine,3.04,C.ink,'bold','start',w*.75)
 q.text(q.w-m-1,y+4.3,status.files+' STL'+(status.files===1?'':'s')+(status.held?'   /   '+status.held+' held':''),3.35,status.held?C.red:C.navy,'bold','end',w*.24)
 const noteY=q.h-m-36,top=y+9,block=Math.min(97,(noteY-top-8)/2)
 for(const [i,key] of (['A','B'] as const).entries())guideRow(q,list.find(g=>g.p.end===key),key,m,top+(block+4)*i,w,block)
 const title=pair?delta<0?'Guides overlap. Fit one end at a time.':(t.bends.length?'Developed distance':'Distance')+' between flat backs   /   '+fmt(delta,2)+' mm':'Match both stripes before tracing'
 note(q,{x:m,y:noteY,w,h:25},title,[
  t.bends.length?'Use the local stripe for each end from the bend record. Measure along the tube axis.':'The rim faces the joint. Keep the same single stripe on both ends. Measure along the tube axis.',
  'Print at 100% with the flat back down. Check fit on scrap. Tape split halves clear of the rim.',
  'Match ID and bands. Trace the inner lip and remove before machining. Use one guide at a time.'
 ],pair&&delta<0)
 foot(q,ctx,'Tracing only   /   '+shopName(id)+'   /   '+ctx.doc.name+'   /   Rev '+ctx.doc.revision)
 return q
}
