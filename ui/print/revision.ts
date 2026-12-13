import {activeIds,Scene,shortName,V,Pattern,shopName} from '../types'
import {pt,clock} from '../math'
import {Comparison,Difference,Impact,rowName,changeText,display,sections,sheetRange,sheetReason} from '../revisions'
import {Sheet,C,newSheet,pageMargin,head,foot,note,table} from './draft'
import {pageRange} from './bench'

import {hasCutter,angleValue,opposite,passName,tiltWords,tipAngle} from '../shop'
import {millSide,endClock} from './mill'
export type Orientation={id:string,end:'A'|'B',pass:number,old:Pattern,now:Pattern}
export function orientations(info:Comparison,rows=info.rows):Orientation[]{
 const result=new Map<string,Orientation>()
 for(const r of rows){
   if(!r.flip||!r.cut)continue
   const {end,pass}=r.cut
   const match=(p:Pattern)=>p.id===r.id&&p.end===end
   const old=info.a.pats.find(match),now=info.b.pats.find(match)
   if(!old||!now||old.issue||now.issue||!old.setups[pass]||!now.setups[pass])continue
   if(!hasCutter(old,old.setups[pass])||!hasCutter(now,now.setups[pass]))continue
   result.set([r.id,end,pass].join('/'),{id:r.id,end,pass,old,now})
 }
 return [...result.values()]
}
export function turnDrawing(o:Orientation,proposal=false,w=186){
 const {old,now,pass,id,end}=o
 const q=new Sheet(w,60,'Orientation change · '+shopName(id)+' end '+end+' · pass '+(pass+1))
 q.box(.2,.2,w-.4,q.h-.4,.24,C.line)
 q.fill(.3,.3,w-.6,7.4,'#FFF1DE')
 const a=old.setups[pass],b=now.setups[pass]
 const title=tiltWords(a)!==tiltWords(b)?'CHECK TILT':'CHECK STRIPES'
 q.text(3,5.3,title+'   /   '+shopName(id)+' · end '+end,3.38,C.orange,'bold','start',w*.6)
 q.text(w-3,5.3,'View into '+end+'   /   Free end '+opposite(end)+' at right',2.95,C.ink,'bold','end',w*.39)
 q.line(w/2,8,w/2,q.h-.4,.23,C.soft)
 const cell=w/2
 ;[old,now].forEach((p,i)=>{
    const x=i*cell,s=p.setups[pass],label=proposal?(i?'Proposed':'Current'):(i?'After':'Before')
    const c=i?C.orange:C.navy
    q.text(x+3,13.1,label+' · '+passName(p,pass),3.1,C.ink,'bold','start',cell*.56)
    q.text(x+cell-3,13.1,tiltWords(s).toUpperCase(),3.48,c,'bold','end',cell*.41)
    millSide(q,x+1,16,cell-31,27,p,s)
    endClock(q,x+cell-15,29.2,9.35,p,s)
    q.text(x+cell/2,49,angleValue(s,false)+' included   /   '+angleValue(s,true)+' off square',3.18,c,'bold','middle',cell-4)
    q.text(x+cell/2,55.4,'Single '+clock(s.stripe)+'   ·   Double '+clock(s.drive)+'   ·   Tip '+clock(tipAngle(p,s)),2.98,C.ink,'plain','middle',cell-4)
 })
 return q
}

export function revisionArt(a:Scene,b:Scene,w=168,h=82){
 const q=new Sheet(w,h,'Frame centerlines aligned at the bottom bracket')
 const shapes=(scene:Scene)=>{
    const {s,doc}=scene,g=doc.design.g,p=s.p
    const rims=[{p:p.rear,r:g.rearDia/2},{p:p.front,r:g.frontDia/2}]
    const lines=activeIds(doc.design,s).filter(k=>k!=='bb').map(k=>{
       const t=s.tubes[k]
       return t.stations.length>1?t.stations.map(n=>n.p):[t.a,t.b]
    })
    lines.push([p.htBottom,p.crown,p.front])
    return {lines,rims,bb:p.bb}
 }
 const both=[shapes(a),shapes(b)]
 let left=0,right=0,bottom=0,top=0
 const extend=({x,y}:V,r=0)=>{left=Math.min(left,x-r);right=Math.max(right,x+r);top=Math.max(top,y+r);bottom=Math.min(bottom,y-r)}
 for(const {rims,lines} of both){
   for(const n of rims)extend(n.p,n.r)
   for(const path of lines)for(const p of path)extend(p)
 }
 const k=Math.min((w-8)/Math.max(1,right-left),(h-7)/Math.max(1,top-bottom))
 const pos=({x,y}:V)=>pt(w/2+(x-(left+right)/2)*k,h/2-(y-(top+bottom)/2)*k)
 const origin=pos(pt(0,0))
 q.line(2,origin.y,w-2,origin.y,.16,C.soft)
 q.line(origin.x,2,origin.x,h-2,.16,C.soft)
 for(const n of [1,0]){
   const current=n===1,c=current?'#B7451C':'#30496C',dash=current?[]:[2,1.45]
   const {rims,lines}=both[n]
   for(const r of rims){
     const t=pos(r.p)
     q.circle(t.x,t.y,k*r.r,.36,c,'',dash)
     q.circle(t.x,t.y,1.03,.46,c,C.paper)
   }
   for(const path of lines)q.lines(path.map(pos),current?1.12:.68,c,dash)
 }
 q.circle(origin.x,origin.y,1.75,.65,C.dark,C.paper)
 q.cross(origin.x,origin.y,.88,C.dark)
 return q
}
const wrap=(s:string,width:number)=>{
 const lines:string[]=[]
 let current=''
 for(let word of s.trim().split(/\s+/)){
   if(current&&current.length+word.length+1>width){lines.push(current);current=''}
   while(word.length>width){lines.push(word.slice(0,width));word=word.slice(width)}
   current+=(current?' ':'')+word
 }
 if(current)lines.push(current)
 return lines
}
type PrintRow={area:string,key:string,label:string,a:string,b:string,change:string,alert:boolean}
const asRow=(r:Difference):PrintRow=>({
 area:r.area,key:rowName(r),label:r.label+(r.unit?' · '+r.unit:''),a:display(r.before),b:display(r.after),
 change:changeText(r),alert:r.attention
})
const instructions='Comparison only   /   Confirm the full current setup, holds, stock and real parts before fabrication.'
const name=(s:Scene)=>s.doc.name+'   /   Rev '+s.doc.revision

export function revisionSheets(info:Comparison,rows=info.rows,scope='All changes',impact?:Impact,proposal=false){
 const {a,b}=info,m=pageMargin(b)
 const cover=newSheet(b,'Revision overview'),pages=[cover]
 const w=cover.w-2*m,h=cover.h-2*m
 const title=proposal?'Proposed changes':'Design changes'
 const lead=proposal?'Current':'Before',tail=proposal?'Proposed':'After'
 const entry=(q:Sheet,text:string,cap:string)=>head(q,b,text,lead+'   /   '+name(a)+'      →      '+tail+'   /   '+name(b),cap)
 const at=entry(cover,title,scope)
 const footer=(q:Sheet)=>foot(q,b,instructions)
 const stats=[[rows.length,'Changes shown'],[info.updated,'Tubes affected'],[info.swaps,'Reorientations'],[info.wasHeld+' → '+info.held,'Held ends']]
 stats.forEach(([v,label],i)=>{
   const x=m+w*i/4,col=(!i||i===1)?C.navy:i===2&&info.swaps||i===3&&info.held?C.orange:C.ink
   cover.fill(x,at,w/4-.65,16,C.sheet)
   cover.text(x+2.5,at+5.1,label,2.82,C.muted,'plain','start',w/4-5)
   cover.text(x+2.5,at+12.5,v,4.7,col,'bold')
 })
 const ah=Math.min(96,Math.max(55,h*.29))
 cover.place(revisionArt(a,b,w,ah),m,at+19)
 let y=at+ah+24
 const legend=(x:number,dashed:boolean,label:string)=>{
   const c=dashed?'#30496C':'#B7451C'
   cover.line(x,y-1.08,x+10,y-1.08,.72,c,dashed?[2,1.35]:[])
   cover.text(x+12,y,label,3.06,c,'bold','start',w/2-14)
 }
 legend(m,true,lead+' · '+name(a))
 legend(m+w/2,false,tail+' · '+name(b))
 y+=6.4
 cover.text(m,y,'Both frames share the BB origin. Only the first count above follows filters. Units are mm unless shown.',2.95,C.muted,'plain','start',w)
 y+=4.3
 const cards=orientations(info,rows)
 const ordering=(r:Difference)=>cards.length&&r.area==='Miters'?-1:sections.indexOf(r.area)
 const details:PrintRow[]=[...rows].sort((x,y)=>ordering(x)-ordering(y)).map(asRow)
 const refs=new Map<string,{start:number,end:number,count:number}>()
 let q:Sheet,top=0,band=0,current=''
 const widths=[.30,.28,.28,.14].map(r=>w*r)
 const cols=[m,m+widths[0],m+widths[0]+widths[1],m+w-widths[3]]
 let carry=false
 const open=(section:string)=>{
    current=section
    if(!carry){
      q=newSheet(b,'Change details · '+(pages.length+1))
      q.section='Changes'
      pages.push(q)
      top=entry(q,title+'   /   p. '+pages.length,'Changes   /   '+scope)
      footer(q)
      q.links.push({rect:{x:m,y:m,w,h:14},index:0,title:'Revision overview'})
    }
    carry=false
    q.fill(m,top,w,7.3,C.dark)
    ;['Setting',lead,tail,'Change'].forEach((s,i)=>q.text(cols[i]+2,top+4.8,s,2.92,C.paper,'bold','start',widths[i]-4))
    top+=7.3
    band=0
    sectionBand(section)
 }
 const sectionBand=(title:string)=>{
   current=title
   q.fill(m,top,w,7.55,C.pale)
   q.text(m+2,top+5.15,title,3.14,C.navy,'bold')
   top+=7.55
 }
 const limit=cover.h-m-10
 const record=(name:string,increment=1)=>{
   const prev=refs.get(name)
   refs.set(name,{start:prev?.start||pages.length,end:pages.length,count:(prev?.count??0)+increment})
 }
 const cardSlots=Math.max(1,Math.floor((h-63)/64))
 for(let i=0;i<cards.length;i+=cardSlots){
    const page=newSheet(b,'Orientation check · '+(Math.floor(i/cardSlots)+1))
    page.section='Orientation';pages.push(page)
    const y=entry(page,'Recheck orientation','Cut end at left')
    for(const [j,card] of cards.slice(i,i+cardSlots).entries()){
       page.place(turnDrawing(card,proposal,w),m,y+j*64)
       record('Orientation')
    }
    const y2=y+Math.min(cardSlots,cards.length-i)*64
    note(page,{x:m,y:y2,w,h:21},'Verify before setting the vise',[
      'The triangle marks the longest tip. Check both stripes looking into the named end. The spindle stays vertical.',
      proposal?'This proposal has not been applied. Check the final mill sheet before using any settings.':'Use the current mill sheet for the cutter, offset and any taper adjustments. Retire the earlier setup.'
    ],true)
    footer(page)
    page.links.push({rect:{x:m,y:m,w,h:14},index:0,title:'Revision overview'})
    if(i+cardSlots>=cards.length&&limit-y2>=70){carry=true;q=page;top=y2+24}
 }
 for(const row of details){
   const cell=(s:string,i:number)=>wrap(s,Math.max(9,Math.floor((widths[i]-4)/1.64)))
   const lines=[[...cell(row.key,0),...cell(row.label,0)],cell(row.a,1),cell(row.b,2),cell(row.change,3)]
   const count=Math.max(...lines.map(t=>t.length))
   // Split an unusually long imported note instead of clipping or shrinking
   // safety text. Repeat the section and column names at each page break.
   let i=0
   while(i<count){
      const height=3.7+4.22*(count-i),group=current!==row.area?7.55:0
      if(!current||top+height+group>limit)open(row.area)
      else if(group)sectionBand(row.area)
      record(row.area,i?0:1)
      const size=Math.min(count-i,Math.floor((limit-top-3.7)/4.22)),rh=3.7+size*4.22
      if(row.alert||band%2)q!.fill(m,top,w,rh,row.alert?'#FFF3E6':C.sheet)
      if(row.alert)q!.fill(m,top,.7,rh,C.orange)
      lines.forEach((list,j)=>{
         list.slice(i,i+size).forEach((text,n)=>{
           const col=j===0&&row.key&&!i&&!n?C.navy:j===1?C.muted:j===3?(row.alert?C.orange:C.blue):C.ink
           q!.text(cols[j]+2,top+5.06+n*4.22,text,3.02,col,(j===0&&!!row.key&&!n&&!i||j===3&&row.alert)?'bold':'plain','start',widths[j]-4)
         })
      })
      top+=rh;band++;i+=size
   }
 }
 if(impact){
   const {rows:list,scope,paper,refCode,newCode,kept,reprint,removed,total}=impact
   const per=Math.max(1,Math.floor((h-83)/7.4)-1)
   for(let pos=0;pos<list.length;pos+=per){
     const page=newSheet(b,'Packet estimate · '+(Math.floor(pos/per)+1))
     page.section='Packet estimate';pages.push(page)
     const batch=list.slice(pos,pos+per)
     record('Packet estimate',batch.length)
     const y=entry(page,'Estimated sheet changes',scope+'   /   '+paper)
     page.text(m,y+3.6,[reprint+' to print',kept+' matching',removed+' removed',total+' final'].join('    ·    '),3.55,C.navy,'bold','start',w)
     page.text(m,y+10,'Simulated packet codes   /   '+refCode+'   →   '+newCode+'   /   Today’s paper and shop settings on both designs.',3,C.muted,'plain','start',w)
     table(page,m,y+14,w,[['Binder',-26],['Sheet or set',-104],['Estimate',-44]],
        batch.map(k=>[sheetRange(k),k.title,sheetReason(k.action)]),{h:7.4,size:3.15,grey:[0],accent:[2]})
     note(page,{x:m,y:page.h-m-34,w,h:23},'Before replacing any paper',[
       'Open Reprint changes with the original PDF. This estimate cannot verify a previously printed sheet.',
       impact.differentName?'Different bike names force replacement of all sheets. Check the intended reference.':'Whole sets keep full-size templates together. Refresh checks include checklists and calibration sheets.'
     ],true)
     footer(page)
     page.links.push({rect:{x:m,y:m,w,h:14},index:0,title:'Revision overview'})
   }
 }
 const bottom=cover.h-m-10
 if(refs.size){
   const order=['Orientation',...sections,'Packet estimate'].filter(a=>refs.has(a)).sort((a,b)=>refs.get(a)!.start-refs.get(b)!.start)
   const half=Math.ceil(order.length/2),width=(w-4)/2
   cover.text(m,y+4.4,'Select a section',3.25,C.ink,'bold')
   cover.text(m+w,y+4.4,rows.length+' of '+info.rows.length+' changes   /   '+scope,2.85,C.muted,'plain','end',w*.6)
   y+=7.2
   const rh=Math.min(9.6,(bottom-29-y)/half)
   order.forEach((name,i)=>{
     const x=i<half?m:m+width+4,yy=y+i%half*rh,ref=refs.get(name)!
     cover.fill(x,yy,width,rh-.45,C.sheet)
     cover.text(x+2,yy+rh*.60,name,3.08,C.navy,'bold','start',width*.55)
     cover.num(x+width*.68,yy+rh*.60,name==='Packet estimate'?'':ref.count,3,C.muted,'end',width*.15)
     cover.text(x+width-2,yy+rh*.60,'p. '+pageRange(ref.start,ref.end),3.05,C.blue,'bold','end',width*.28)
     cover.links.push({rect:{x,y:yy,w:width,h:rh},index:ref.start-1,title:name})
   })
 }else{
   note(cover,{x:m,y:y+3,w,h:21},'No differences in this selection',[
     'Values are compared at the displayed precision. Check Inputs to see other project edits.'
   ])
 }
 const flag=!!(info.held||info.swaps||b.s.issues.some(i=>i.level==='error'))
 note(cover,{x:m,y:bottom-25,w,h:25},flag?'Check before returning to the bench':'Review before returning to the bench',[
    'Current shop settings apply to both. Read each end from the cut toward the free stock. Use the current drawings.',
    info.swaps?'Orientation changed. Check tilt, feed end and both stripes again. Resolve all holds before cutting.':
      'Check orange rows. A cleared warning no longer appears in the model. Verify fit on actual parts.',
    impact?impact.reprint+' estimated replacement sheets. Confirm with the original PDF in Reprint changes.':'Sheet impact omitted. Use Reprint changes with the original PDF for the replacement list.'
 ],flag)
 footer(cover)
 return pages
}
