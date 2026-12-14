import {roughLength} from '../stockFit'
import {Scene,TubeModel,Schedule,Row,Shop,Pattern,Doc,profile,tubeLabel,shortName,V} from '../types'
import {pair,stayEnd,stayOutline,dieInfo,bendOrder,stripeWord,turnWords,markDescription,extendedEnds,blankAlert,localViews,lengthWords,sideWord} from '../shop'
import {tile,tilePlan} from './tile'
import {C,Sheet,head,foot,table,note,newSheet,pageMargin,sheetSize,keyRow,PrintCtx} from './draft'
import {sub,pt,off,along,clamp,dot,dist,len,mid,linePath,xy,unit,perp,angle,fmt,compact,clock,times,polar,add,mul} from '../math'

export type StayMode='both'|'side'|'plan'|'pair'|'bare'
export function stayTitle(id:string){
 return tubeLabel[id.slice(0,2)]+(id.endsWith('L')?' · Non-drive':' · Drive')
}
export function layout(ctx:PrintCtx,id:string,mode:StayMode,reverse=false){
 const tube=ctx.s.tubes[id],other=ctx.s.tubes[pair(id)]
 if(!tube?.form_ok)throw Error(tubeLabel[id]+' has unresolved bends. Review its shape before printing.')
 const {side,plan,sideOutline,topOutline,s,z,run}=localViews(tube)
 const ghost=mode==='pair'?stayOutline(tube,other,plan):[]
 const sideY=sideOutline.map(p=>p.y),planY=[...topOutline,...ghost].map(p=>p.y)
 const fullWidth=[...sideOutline,...topOutline,...ghost].map(p=>p.x)
 const minX=Math.min(0,...fullWidth),maxX=Math.max(...fullWidth)
 const both=mode==='both'||mode==='bare',sideOn=both||mode==='side',auxOn=mode!=='side',bare=mode==='bare'
 const maxSide=Math.max(0,...sideY),minSide=Math.min(0,...sideY),maxPlan=Math.max(0,...planY),minPlan=Math.min(0,...planY)
 const left=id.endsWith('L'),dy=bare?7:13
 const sideBase=dy+maxSide,sideHeight=sideOn?sideBase-minSide+(bare?4:8):0
 const planBase=sideHeight+dy+maxPlan,planHeight=auxOn?dy+maxPlan-minPlan+(bare?4:left?5:8):0
 const pad=10-minX
 const q=new Sheet(maxX+pad+10,sideHeight+planHeight,tubeLabel[id])
 const draw=(p:V,y:number)=>pt(p.x+pad,y-p.y)
 const sides=(p:V)=>draw(p,sideBase),tops=(p:V)=>draw(p,planBase)
 const ends=(a:V,b:V,show=true)=>{
  q.circle(a.x,a.y,1,.23,C.ink,C.paper);q.cross(a.x,a.y,2.2,C.ink)
  q.circle(b.x,b.y,1,.23,C.ink,C.paper);q.cross(b.x,b.y,2.2,C.ink)
  if(show){q.tag(a.x-5.6,a.y,'A',2.4,C.ink);q.tag(b.x+5.6,b.y,'B',2.4,C.ink)}
 }
 const outline=(a:V[],axis:V[])=>{
   q.layer='OUTLINE'
   q.lines(a,.28,C.black,[],true)
   q.layer='CENTER'
   q.lines(axis,.18,C.muted,[5,1.5,1,1.5])
 }
 const layoutLabel=(start:number,label:string,right:string)=>{
  if(bare)return
  q.text(pad,start+3.3,label,3.05,C.navy,'bold','start',q.w*.32)
  q.text(q.w-pad,start+3.3,right,3,C.muted,'mono','end',q.w*.42)
 }
 const br=ctx.s.tubes[id.startsWith('cs')?'cbr':'sbr']
 const bridge=br?.form_ok?(left?br.b:br.a):null
 const station=(p:V)=>{
   q.layer='BRIDGE'
   q.circle(p.x,p.y,1.75,.26,C.orange,C.paper)
   q.cross(p.x,p.y,3.2,C.orange)
 }
 const showBends=(pos:(p:V)=>V,base:number,high:number,low:number,up:boolean)=>{
  let taken:number[]=[]
  tube.bends.forEach((b,i)=>{
   const idx=reverse?tube.bends.length-i:i+1
   const x=pos(plan(b.start)),end=pos(plan(b.end))
   const outline0=pos===sides?pos(side(b.start)):x,outline1=pos===sides?pos(side(b.end)):end
   const men=mid(outline0,outline1)
   q.layer='TANGENT'
   q.lines(tube.stations.filter(v=>v.d>=b.run-.0001&&v.d<=b.run+b.arc+.0001).map(v=>pos(pos===sides?side(v.p):plan(v.p))),.43,C.blue)
   for(const p of [outline0,outline1])q.circle(p.x,p.y,.82,.23,C.blue,C.paper)
   if(bare)return
   let tx=men.x
   while(taken.some(t=>Math.abs(tx-t)<7))tx+=7
   taken.push(tx)
   const ty=up?base-high-4:base-low+4
   q.lines([outline0,pt(tx,ty),outline1],.14,C.blue,[1.4,1])
   q.tag(tx,ty,idx,2.55,C.blue)
  })
 }
 if(sideOn){
  layoutLabel(0,'SIDE   /   Leveled A to B',`${fmt(run,2)} mm projected  ·  ${fmt(Math.abs(tube.angle),2)}° ${tube.angle<0?'fall':'rise'} on bike`)
  outline(sideOutline.map(sides),s.map(sides))
  showBends(sides,sideBase,maxSide,minSide,true)
  if(bridge)station(sides(side(bridge)))
  ends(sides(side(tube.a)),sides(side(tube.b)))
  if(auxOn&&!bare)q.line(1,sideHeight-1,q.w-1,sideHeight-1,.18,C.soft)
 }
 if(auxOn){
  layoutLabel(sideHeight,'LEVELED TOP   /   Drive side below',`A  Dropout   /   B  ${stayEnd(ctx,id)}   /   ${fmt(tube.chord,2)} mm chord`)
  q.layer='DATUM'
  q.line(pad-1,planBase,q.w-9,planBase,.16,C.muted,[6,2,1,2])
  if(!bare)q.text(q.w-7,planBase+1,'CL',2.7,C.muted,'bold')
  if(mode==='pair'){
    if(!other.form_ok)throw Error('The opposite stay has unresolved bends.')
    q.layer='MATE'
    q.lines(ghost.map(tops),.24,C.muted,[],true)
    q.lines(other.stations.map(v=>tops(plan(v.p))),.14,C.muted,[4,2])
    ends(tops(plan(other.a)),tops(plan(other.b)),false)
    const g=ctx.doc.design.g,rr=g.rearDia/2-g.rearTire/2,a=side(ctx.s.p.rear)
    const tireX=a.x+Math.sqrt(Math.max(0,rr*rr-a.y*a.y))
    const rad=g.rearTire/2
    if(tireX+rad<=maxX+6&&maxPlan>rad&&minPlan< -rad){
      q.layer='CLEARANCE'
      q.circle(pad+tireX,planBase,rad,.2,C.line,'',[3,2])
      if(!bare)q.text(pad+tireX,planBase-2,`Tire ${compact(rad*2)}`,2.7,C.muted,'plain','middle')
    }
   }
  outline(topOutline.map(tops),z.map(tops))
  showBends(tops,planBase,maxPlan,minPlan,left)
  if(bridge)station(tops(plan(bridge)))
  ends(tops(plan(tube.a)),tops(plan(tube.b)))
 }
 return q
}
function bridgeMark(ctx:PrintCtx,id:string){
 if(ctx.s.reliefs?.some(r=>r.spec.enabled&&r.spec.tube===id))return '  /  Unmodified stay. See the separate relief layout.'
 const cs=id.startsWith('cs'),br=ctx.s.tubes[cs?'cbr':'sbr']
 if(!br?.form_ok)return ''
 const key=(cs?'bridgeCS':'bridgeSS')+(id.endsWith('L')?'LeftRun':'Run')
 return '  /  Orange cross · bridge '+fmt(ctx.s.m[key],2)+' mm along stay from A'
}
export function stayTemplates(ctx:PrintCtx,id:string,mode:StayMode){
 const rev=ctx.shop.schedule.reverse,q=layout(ctx,id,mode,rev)
 const title=stayTitle(id)+'  /  '+({both:'Two views',side:'Side view',plan:'Leveled top',pair:'Pair on centerline',bare:'Clean profiles'}[mode])
 const desc=`A at dropout  /  B at ${stayEnd(ctx,id)}  /  Bend order from ${rev?'B':'A'}`+(bridgeMark(ctx,id)||'  /  Black outline · blue tangencies')
 const pages=tile(q,ctx,title,desc)
 // Never break the side and auxiliary elevations across each other when the
 // two drawings can have independent strips with fewer page joins.
 if((mode==='both'||mode==='bare')&&pages[0].tile!.down>1&&mode!=='bare'){
    const separate=[...stayTemplatesSingle(ctx,id,'side'),...stayTemplatesSingle(ctx,id,'plan')]
    if(separate.length<=pages.length)return separate
 }
 return pages
}
function stayTemplatesSingle(ctx:PrintCtx,id:string,mode:'side'|'plan'){
 const q=layout(ctx,id,mode,ctx.shop.schedule.reverse)
 return tile(q,ctx,stayTitle(id)+'  /  '+(mode==='side'?'Side':'Leveled top'),'A at dropout  /  B at '+stayEnd(ctx,id)+'  /  Bend order from '+(ctx.shop.schedule.reverse?'B':'A')+bridgeMark(ctx,id))
}
export function summary(q:Sheet,x:number,y:number,width:number,items:[string,string][],height=16){
 const cell=width/items.length
 q.fill(x,y,width,height,C.sheet)
 items.forEach(([title,val],i)=>{
   const at=x+i*cell
   if(i)q.line(at,y+2,at,y+height-2,.21,C.soft)
   q.text(at+3,y+height*.36,title,2.8,C.muted,'plain','start',cell-6)
   q.num(at+3,y+height*.78,val,3.8,C.ink,'start',cell-6)
 })
}



// Bench sheet with all stage marks taken from a single reference end.
import {bendSketch} from '../fork/bends'
import {carryLine} from '../fork/marks'
// Run lengths, angles, and corrections are never taken from a projection.
export function runCard(ctx:PrintCtx,sc:Schedule){
 const {doc,shop}=ctx,id=sc.id
 if(sc.error)throw Error(tubeLabel[id]+' · '+sc.error)
 const tube=ctx.s.tubes[id],t=profile(doc.design,id),isStay=/^(cs|ss)/.test(id)
 const title=isStay?stayTitle(id):tubeLabel[id]
 const q=newSheet(ctx,'Bend record · '+title)
 const m=pageMargin(ctx),r=q.w-m,w=r-m
 const start= head(q,ctx,q.name,`${markDescription(sc)}   /   ${t.material}   /   ${compact(t.h)} × ${compact(t.w)} to ${compact(t.h2)} × ${compact(t.w2)} mm`,'Bench record   /   mm')
 const f=(n:number)=>fmt(n,ctx.print.precision)
 summary(q,m,start,w,[['3D chord',f(sc.chord)],['Developed',f(sc.developed)],['Blank to mark',sc.provisional?'Hold':fmt(roughLength(sc),2)],['Straight tail',f(sc.remaining)]])
 let y=start+23
 const art=isStay?layout(ctx,id,'both',sc.from==='B'):id.startsWith('fb')&&tube.bends.length?bendSketch(tube,sc.reverse):tubeElevation(ctx,id,sc.from==='B')
 const available=q.h-2*m-202
 const scale=Math.max(.001,Math.min((w-2)/art.w,Math.max(22,available)/art.h))
 q.place(art,m+(w-art.w*scale)/2,y,scale)
 y+=art.h*scale+5
 q.text(m,y,sc.provisional?'HOLD   /   Provisional geometry only':'Mark from the '+sc.from+' blank edge',3.65,sc.provisional?C.red:C.ink,'bold','start',w*.6)
 q.text(r,y,'Reference sketch  /  dimensions govern',2.85,C.muted,'plain','end')
 y+=10
 const a=m+8,b=r-8,width=w-16
 const mark=(d:number)=>a+width*d/Math.max(sc.total,.1)
 q.box(a,y,width,7,.23,C.dark,C.sheet)
 q.tag(a-4.3,y+3.5,sc.from,2.7,C.dark)
 q.tag(b+4.3,y+3.5,sc.to,2.7,C.dark)
 q.line(a,y+3.5,b,y+3.5,.14,C.muted,[3,1.6])
 const rows=sc.rows.map(v=>({...v,...dieInfo(shop,t,v,tube,sc)}))
 let last=-100
 for(const row of rows){
  const x=mark(row.mark),end=mark(row.finish)
  q.fill(x,y+.1,end-x,6.8,C.pale)
  q.line(x,y-1,x,y+8,.4,C.blue)
  q.line(end,y,end,y+7,.23,C.blue,[.7,.5])
  const pos=Math.max(last+6.3,(x+end)*.5)
  q.lines([pt(x,y),pt(pos,y-4.6),pt(end,y)],.17,C.blue)
  q.tag(pos,y-4.6,row.i,2.4,C.blue);last=pos
 }
 q.text(m,y+13.5,'Lead  '+fmt(sc.lead,2)+' mm    /    Tail  '+fmt(sc.extra,2)+' mm'+(extendedEnds(sc)?'    /    '+extendedEnds(sc)+' extended to cover tip':''),3.01,extendedEnds(sc)?C.navy:C.muted,'bold','start',w-40)
 q.text(r,y+13.5,sc.provisional?'HOLD':'Total  '+fmt(roughLength(sc),2)+' mm',3.25,sc.provisional?C.red:C.navy,'bold','end')
 y+=19
 if(rows.length){
   y=table(q,m,y,w,[['Step',11],['Straight',20],['Start',19],['End',19],['Turn stock',28],['Bend',17],['CLR',17],['Arc',16]],
    rows.map(b=>[String(b.i),f(b.feed),f(b.mark),f(b.finish),turnWords(b.stockTurn,2),fmt(b.turn,2)+'°',compact(b.radius,3),f(b.arc)]),{accent:[2,4],h:8.25,size:3.25})
   y+=6
   q.text(m,y,'Die and pointer settings',3.6,C.ink,'bold')
   q.text(r,y,'Corrections apply only to explicitly linked dies',2.8,C.muted,'plain','end')
   y+=3
   y=table(q,m,y,w,[['Step',12],['Selected die',-46],['Pointer',23],['Set angle',23],['Status',-48]],
     rows.map(b=>[String(b.i),b.die?.name||'Design radius',b.warn?'Verify':f(b.pointer),b.warn?'Verify':fmt(b.adjusted,2)+'°',b.warn||b.review||(b.pointer!==b.mark||b.adjusted!==b.turn?'Correction applied':'No correction')]),{h:7,size:3.05,warn:rows.flatMap((b,i)=>b.warn||b.review?[i]:[])})
   y+=5
 }else{
   q.text(m,y+5,'Straight stock. No bends are required.',3.6,C.ink,'bold')
   y+=13
 }
 const clockName=clock(shop.dieClock)
 note(q,{x:m,y,w,h:23},`Look from ${sc.from} toward ${sc.to}   /   Start stripe up   /   Fixed die center at ${clockName}`,[
  'Mark starts and ends from the same edge. Straight is the feed after the previous arc. CLR is centerline radius.',
  'Turn the stock as seen from the starting end. CW is clockwise. CCW is counterclockwise. Flip is a half turn.',
  id.startsWith('fb')?carryLine(sc):Math.abs(sc.farEndRoll)>=.05?`At ${sc.to}, look into ${sc.to} and mark the ${stripeWord(id)} face ${turnWords(sc.farEndRoll,2)} from the carried stripe. Check on scrap.`:
  'Use a test piece to confirm springback, take-up and minimum clamp length. Compare with the full-size layout.'
 ])
 y+=28
 if(blankAlert(sc)){q.text(m,y,blankAlert(sc),3.1,C.red,'bold','start',w);y+=6}
 if(q.h-m-12-y>9){
  q.text(m,y+3.5,'Checked by',2.95,C.muted);q.line(m+21,y+4,m+w*.42,y+4,.2,C.line)
  q.text(m+w*.46,y+3.5,'Test result / correction',2.95,C.muted);q.line(m+w*.46+39,y+4,r,y+4,.2,C.line)
 }
 foot(q,ctx,'Velodraft   /   Bend record   /   '+shortName(id)+'   /   Use separate 1:1 profiles for checking')
 return q
}
export function tubeElevation(ctx:PrintCtx,id:string,reverse=false){
 const tube=ctx.s.tubes[id]
 const {side,s,sideOutline,run}=localViews(tube)
 const y0=16+Math.max(...sideOutline.map(p=>p.y)),dy=16+y0-Math.min(...sideOutline.map(p=>p.y))
 const q=new Sheet(run+28,dy,tubeLabel[id])
 const map=(p:V)=>pt(14+p.x,y0-p.y)
 q.layer='OUTLINE'
 q.lines(sideOutline.map(map),.36,C.ink,[],true)
 q.layer='CENTER'
 q.lines(s.map(map),.24,C.muted,[5,2,1,2])
 q.tag(7,y0,'A',4,C.ink);q.tag(run+21,y0,'B',4,C.ink)
 for(const [i,b] of tube.bends.entries()){
  const a=map(side(b.start)),z=map(side(b.end)),n=reverse?tube.bends.length-i:i+1,c=(a.x+z.x)/2
  q.lines([a,pt(c,6),z],.26,C.blue)
  q.tag(c,6,n,4)
 }
 return q
}

