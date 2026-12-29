// A is at the left and B at the right, with the printed side OUT. At the
// single stripe u points along A->B and page-down crosses toward the double
// mark. Both ends therefore have the same circumference coordinate and the
// same quarter stripe. Only the axial depth is reversed at B.
import {Pattern,Scene,TubeModel,profile,tubeLabel,shortName} from '../types'
import {shopName} from '../types'
import {Sheet,C,PrintCtx,table,head,foot,note} from './draft'
import {tile,tilePlan} from './tile'
import {pt,fmt,compact,linePath,times,cos,sin,off,clamp} from '../math'
import {referenceNames} from '../fullWrap'
import {sawLine,receive,doubleWord,wrapMark,opposite,sideWord,finishedLength,validBlank} from '../shop'

import {conePanel} from './cone'
import {wrapLand,wrapIssue} from '../endStock'
import {continuous,comboWrap} from './sleeve'
export const tab=8
const xDepth=(p:Pattern)=>p.hi-p.lo
export function wrapPanel(p:Pattern,land=37,identity=''){
 const issue=wrapIssue(p)
 if(issue)throw Error(p.end+' · '+issue)
 land=wrapLand(p,land)
 if(p.cone)return conePanel(p,land,identity)
 const b=p.end==='B',cut=xDepth(p),width=cut+land
 const q=new Sheet(width,p.width+tab+24,p.end+' · '+receive(p.into))
 const y=12,drive=y+p.width*.25,nondrive=y+p.width*.75,bottom=y+p.width
 const x=(u:number)=>b?width-u:u
 const rim=p.points.map(([w,d])=>pt(x(d-p.lo),y+w))
 const back=x(width),center=x(cut+land/2),labelW=land-3.6
 const line=(i:number)=>pt(x(p.points[i][1]-p.lo),y+p.points[i][0])
 q.layer='KEEP'
 q.lines([...rim,pt(back,bottom),pt(back,y)],.2,C.ink,[],true,C.sheet)
 const a=x(cut+1),near=Math.min(back,a),far=Math.max(back,a)
 q.fill(near,bottom,far-near,tab,C.pale)
 q.lines([pt(near,bottom),pt(near,bottom+tab),pt(far,bottom+tab),pt(far,bottom)],.22,C.dark)
 q.layer='REFERENCE'
 q.line(back,y,back,bottom+tab,.25,C.black)
 q.line(rim[0].x,y,back,y,.38,C.blue)
 q.line(rim.at(-1)!.x,bottom,back,bottom,.35,C.blue,[3,1])
 q.text(center,bottom+5,`TAPE  /  ${p.end}`,2.7,C.blue,'bold','middle',labelW)
 for(const d of [-.54,.54]){
  q.line(line((p.points.length-1)/4).x,drive+d,back,drive+d,.28,C.orange)
 }
 q.line(line((p.points.length-1)*3/4).x,nondrive,back,nondrive,.17,C.muted,[2,2])
 q.line(line((p.points.length-1)/2).x,y+p.width*.5,back,y+p.width*.5,.15,C.line,[1,1.7])
 q.layer='CUT'
 q.lines(rim,.34,C.black)
 if(p.setups.length>1){
  for(let i=1;i<rim.length;i++){
   if(p.source[i]!==0)q.lines([rim[i-1],rim[i]],.45,C.orange)
  }
 }
 q.layer='NOTES'
 const base=y+p.width*.5
 const cap=`${p.end}   /   ${receive(p.into).toUpperCase()}`
 q.text(center,y-6.8,cap,3.1,C.ink,'bold','middle',labelW+Math.min(cut,4))
 q.text(center,y-2.2,wrapMark(p.id),2.55,C.blue,'bold','middle',labelW)
 q.text(center,drive-2.2,wrapMark(p.id,true),2.6,C.orange,'bold','middle',labelW)
 if(p.width>54)q.text(center,nondrive+4,referenceNames(p.id)[3].toUpperCase(),2.55,C.muted,'bold','middle',labelW)
 q.fill(near+.5,base-Math.min(10,p.width*.18),far-near-1,Math.min(20,p.width*.36),C.sheet)
 if(p.width>56){
  q.text(center,base-5.2,identity||shopName(p.id),2.6,C.muted,'plain','middle',labelW)
  q.text(center,base+1,`${p.end}  ·  KEEP`,3.8,C.ink,'bold','middle',labelW)
  q.num(center,base+6.7,`${fmt(p.hi+land,2)} mm${p.hi+land<0?' *':''}`,2.9,C.ink,'middle',labelW)
 }else{
  q.text(center,base+1,`${shortName(p.id)} ${p.end} · KEEP`,2.65,C.ink,'bold','middle',labelW)
 }
 q.text(width/2,bottom+tab+5,`${b?'Back to tip':'Tip to back'}  ${fmt(cut+land,2)} mm`,2.7,C.ink,'bold','middle',width-1)
 q.text(center,bottom+tab+9.3,`Wrap  ${fmt(p.width,2)} mm`,2.7,C.muted,'mono','middle',labelW)
 return q
}
export function wrapDrawing(pats:Pattern[],m:TubeModel,land=37,name=''){
 const good=pats.filter(p=>!wrapIssue(p))
 if(!good.length)throw Error(pats[0]?wrapIssue(pats[0]):'No valid wrap exists for this tube.')
 const list=good.slice().sort((a,b)=>a.end.localeCompare(b.end))
 if(continuous(list,m))return comboWrap(list,m,name)
 const panels=list.map(p=>wrapPanel(p,land,name||shopName(p.id)))
 const joint=finishedLength(m,good)
 const both=panels.length===2
 const gap=both?25:0,margin=4
 const innerW=panels.reduce((n,p)=>n+p.w,0)+gap
 const width=Math.max(132,innerW+margin*2)
 const center=width/2,start=(width-innerW)/2
 const y=7,tall=Math.max(...panels.map(p=>p.h))
 const notes=tall+y+6
 const isApprox=good.some(p=>p.approximation)
 const q=new Sheet(width,notes+28+(isApprox?6:0),shopName(m.id)+' · Wrap')
 let a=start
 for(let i=0;i<panels.length;i++){
  const panel=panels[i],pat=list[i]
  q.place(panel,a,y)
  const to=pat.end==='B'
  const x=to?a+panel.w:a,x2=to?x-12:x+12
  q.arrow(pt(x2,y-2),pt(x,y-2),C.blue,.3,2)
  q.text(to?x2-2:x2+2,y-1,pat.end+'  ·  CUT END',2.95,C.blue,'bold',to?'end':'start')
  a+=panel.w
  if(!i&&both){
   const base=y+12+Math.min(...good.map(p=>p.width))*.5
   q.arrow(pt(a+1,base),pt(a+gap-1,base),C.muted,.2,2,true)
   q.text(a+gap/2,base-2,'BACKS',2.45,C.muted,'bold','middle')
   q.text(a+gap/2,base+4,'FACE IN',2.45,C.muted,'bold','middle')
   if(good.every(p=>p.width>50)){
    q.line(a+gap*.5-1.5,base+8,a+gap*.5+.3,base+12,.3,C.line)
    q.line(a+gap*.5,base+8,a+gap*.5+1.8,base+12,.3,C.line)
   }
   a+=gap
  }
 }
 const back=(p:Pattern)=>p.hi+wrapLand(p,land)
 const middle=m.length-list.reduce((s,p)=>s+back(p),0)
 q.line(1,notes-3,width-1,notes-3,.25,C.line)
 q.text(2,notes+2,both?`${m.bends.length?'Developed distance':'Distance'} between back edges  ${fmt(middle,2)} mm`:'Place the back edge from the joint datum',3.5,C.ink,'bold','start',width-4)
 if(both&&middle<0)q.text(2,notes+7.8,'Short stock. Patterns overlap. Place and mark one end at a time.',2.95,C.red,'bold','start',width-4)
 else q.text(2,notes+7.8,list.map(p=>`${p.end}  ·  Back edge ${fmt(Math.abs(back(p)),2)} mm ${back(p)>=0?'in from':'beyond'} joint`).join('      /      '),3,C.navy,'mono','start',width-4)
 q.text(2,notes+13,m.id.startsWith('fb')?'Printed side out. Hold the single on top. Pair on your right with A nearest, left with B nearest.':'Printed side out. Match the single lines at the seam. Check both '+doubleWord(m.id)+' marks before taping.',3,C.ink,'plain','start',width-4)
 q.text(2,notes+18,list.some(p=>p.cone)?'Tapered sector. Match the seam. Take all stated distances along the tube axis.':'Cut the dark contour. Keep the tinted area. The gap on this sheet is compressed.',3,C.ink,'plain','start',width-4)
 const relief=list.find(p=>p.setups.length>1)
 const relieved=list.flatMap(p=>p.setups.slice(1).map(s=>p.end+' / '+receive(s.receiver)))
 q.text(2,notes+23,relief?m.id.startsWith('TD-')?'Orange marks the additional cuts on '+relieved.join(' · ')+'.':'The colored part of the contour includes the '+receive(relief.setups[1].receiver).toLowerCase()+' relief.':'Test on the actual diameter and verify against the receiver before cutting stock.',3,relief?C.orange:C.muted,'plain','start',width-4)
 if(isApprox)q.text(2,notes+29,'Changing oval. Flat outline is approximate. Check the fit with a shaped guide and actual stock.',3,C.orange,'bold','start',width-4)
 return q
}
// A tube can have a square or unmodeled end. An explicit request for
// that end must never fall back to a wrap for the other end.
export function wrapSelection(all:Pattern[],ids:string[],both:boolean,end:string){
 const omitted:{id:string,end:string,reason:string}[]=[]
 const rows=ids.flatMap(id=>{
   const requested=all.filter(p=>p.id===id&&(both||p.end===end))
   if(!requested.length){
     if(!both)omitted.push({id,end,reason:'No modeled notch at end '+end+'.'})
     return []
   }
   const valid=requested.filter(p=>{
      const reason=wrapIssue(p)
      if(reason)omitted.push({id,end:p.end,reason})
      return !reason
   })
   return valid.length?[{id,valid,held:valid.length<requested.length}]:[]
 })
 return {rows,omitted}
}

export function wrapPages(ctx:PrintCtx,all:Pattern[],ids:string[],both=true,end='A'){
 const {rows,omitted}=wrapSelection(all,ids,both,end)
 if(!rows.length&&omitted.length){
    const first=omitted[0]
    throw Error(shopName(first.id)+' · '+first.end+' · '+first.reason)
 }
 return rows.flatMap(({id,valid,held})=>{
  const model=ctx.s.tubes[id]
  const full=wrapDrawing(valid,model,37,ctx.doc.name+' · '+shortName(id))
  const caption=`${shopName(id)}  /  ${valid.map(p=>p.end+' to '+receive(p.into)).join('  ·  ')}`
  const header=valid.length===2?'Keep A on the left and B on the right. The printed side faces out.':
    'End '+valid[0].end+' only. '+(held?'End '+(valid[0].end==='A'?'B':'A')+' on hold. ':'')+'Printed side out.'
  return tile(full,ctx,caption,header+'    /    '+sawLine(valid))
 })
}

