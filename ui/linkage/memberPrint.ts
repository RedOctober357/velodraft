import {C,Sheet,PrintCtx} from '../print/draft'
import {tile,tilePlan} from '../print/tile'
import {Report as Book} from '../print/report'
import {pt,off,unit,mul,sub,add,perp,fmt,compact,times} from '../math'
import {held,Report} from './model'
import {Arm,armAxes,armTitle,armState,deg,mm,pathKey,pairName,riseText} from './members'
import {memberSetting,profileCheck,spin,clockLabel,stripePlace,limits,millHint} from './memberShop'
import {ends,EndIndex,memberSpindle,stripeArt,angleText} from './memberMill'
import {arrange,guideTicks,axisTitle} from './memberProfile'
import {movingGuideCard} from './memberGuidePlan'
import {requireArms} from './memberExchange'

export type ArmMode='guides'|'record'|'layout'|'marks'|'wrap'|'all'
const n=(x:number|null|undefined)=>x==null?'—':fmt(x,2)
const size=(m:Arm)=>'Ø'+compact(m.od,3)+' × '+compact(m.wall,3)+' mm'
const flow=(m:Arm)=>m.code[0]+' to '+m.code[1]
const title=(m:Arm)=>m.code+'  /  '+m.side
const info=(m:Arm)=>title(m)+'  /  '+size(m)+'  /  '+flow(m)+'  /  '+armState(m)

export function faceRow(book:Book,m:Arm,i:EndIndex,column=i,ordered=false){
 const c=m.cuts[i],d=c.contact,off=book.ctx.shop.angle==='off'
 const art=memberSpindle(m,i),dial=stripeArt(c)
 const space=book.w/2-2,x=book.m+column*(space+4),y=book.y
 const w=space*.665,k=w/326,h=202*k,q=book.q
 q.fill(x,y,space,h+24,C.sheet)
 q.text(x+2,y+4.2,(ordered?(column+1)+' · ':'')+c.joint+' at saw   /   '+m.code[1-i]+' to right   /   '+riseText(c),3.15,C.navy,'bold','start',space-4)
 if(art){
   q.place(art,x+.5,y+5.7,k)
   const scale=(space-w-1)/dial.w
   q.place(dial,x+w,y+5.7+(h-dial.h*scale)/2,scale)
 }else {
   q.text(x+3,y+12,'NO CUT TEMPLATE',3.7,C.red,'bold','start',space-6)
   q.text(x+3,y+18,'Check the joint, straight and both targets.',3,C.muted,'plain','start',space-6)
 }
 q.text(x+2,y+h+10,angleText(c,off)+'   /   '+angleText(c,!off)+(d?(m.wrapReady?'   /   Saw Ø':'   /   Target Ø')+compact(d.diameter,3):''),3.02,C.navy,'bold','start',space-4)
 q.text(x+2,y+h+15.6,'Single    '+stripePlace(c.singleClock)+'   /   '+clockLabel(c.singleClock),2.93,C.blue,'bold','start',space-4)
 q.text(x+2,y+h+20.7,'Double   '+stripePlace(c.doubleClock)+'   /   '+clockLabel(c.doubleClock),2.93,C.orange,'bold','start',space-4)
 return h+24
}

export function memberRecord(ctx:PrintCtx,r:Report,m:Arm,first?:string){
 const b=new Book(ctx,title(m)+'   /   '+armTitle(r,m.code),flow(m)+'   /   '+size(m)+'   /   '+(m.material||'Round tube')+'   /   '+compact(m.density,3)+' g/cm³   /   '+(m.shared?'Shared inputs':'Independent input'),
   armState(m)+'   /   mm','Check stock, tools and all joints with a mock-up. No strength assessment.')
 const shop=ctx.shop
 const gaps=held(r)
 if(m.spec)b.paragraph('Supplier / stock number   /   '+m.spec,C.navy)
 for(const text of m.holds)b.paragraph('HOLD   /   '+text,C.red)
 if(m.missing.length)b.paragraph('Layout only   /   Measure the outside diameter and width at '+m.missing.join(' and ')+'. Both ends are required for wraps.',C.orange)
 const related=r.hardware.holds.filter(s=>!s.startsWith(m.code+' '+m.side+' · '))
 if(gaps.length||related.length)b.paragraph('Review the suspension study before use   /   '+gaps.length+' gaps below target   /   '+related.length+' other hardware holds.',C.orange)
 b.table(['Pivot line','3D chord','Developed','Tip to tip','Root to root','Center trim','Rough cut','Gross g'],
   [17,17,20,19,21,20,18,17],[[m.projected,m.chord,m.developed,...m.wrapReady?[m.tipSpan,m.rootSpan,m.centerTrim]:[null,null,null],m.roughCut,m.grams].map(n)],7,[])
 b.paragraph('Developed runs between axes. Tip, root and center spans subtract the shortest, deepest and centerline trims. Mass is before trimming. Round up only at the '+m.code[1]+' tail.')
 if(m.developed!=null){
   b.ensure(m.bends.length?29+6.2*(1+m.bends.length):17)
   b.heading('Raw '+m.code[0]+' edge at zero   /   '+m.code[0]+' axis '+n(m.lead)+'   /   '+m.code[1]+' axis '+n(m.lead+m.developed)+'   /   tail '+n(m.tail))
   if(m.bends.length){
     b.paragraph('Look from '+flow(m)+'. Start with the single stripe on top. Die at '+clockLabel(m.dieClock)+'. Turn the stock at each step. Feed excludes the previous arc. Marks use the original raw edge.')
     b.table(['#','Feed','Start mark','End mark','Turn stock','Single CW','Angle','CLR','Arc'],[8,15,21,20,25,19,15,15,14],
       m.bends.map(({ordinal:i,feed,mark,endMark,stockTurn,stripeClock,geometry:g})=>[String(i),n(feed),n(mark),n(endMark),spin(stockTurn),deg(stripeClock),deg(g.turn),compact(g.radius,3),n(g.arc)]),6.4)
     const rows=m.bends.map(q=>memberSetting(shop,m,q))
     if(rows.some(s=>s.tool||s.warning))b.table(['Bend','Local die','Pointer','Stop','Check before loading'],[13,48,24,18,62],
        rows.map((s,i)=>[String(i+1),s.tool?.name??'Custom',n(s.pointer),s.advance!=null?deg(s.advance):'—',s.warning||(s.advance?'Verify on scrap':'Nominal only')]),6.2,[0,1,4])
     b.paragraph('Remaining '+mm(m.remaining)+'   /   Confirm springback and clamp room on scrap. Angles are finished targets.')
   }
 }
 if(m.developed!=null){
 b.ensure(34+202*(b.w/2-2)*.665/326)
 const sequence:EndIndex[]=first===m.code[1]?[1,0]:[0,1]
 const ordered=!!first&&m.wrapReady
 b.heading(ordered?'Mill '+first+' first   /   Feed stays '+flow(m)+'   /   Drive up, straight at right':(m.wrapReady?'Mill':'Layout only')+'   /   '+millHint)
 faceRow(b,m,sequence[0],0,ordered)
 b.y+=faceRow(b,m,sequence[1],1,ordered)+3
 b.table(['End','Target Ø','Width','Center*','Tip','Root','Axis trim','Inside','Outside','To bend'],[11,18,14,17,14,15,17,16,16,17],
   sequence.map(i=>{
      const c=m.cuts[i],d=c.contact
      return [c.joint,...[d?.diameter,d?.width,d?.center,d?.tip,d?.root,d?.axisTrim,d?.innerRoom,d?.outerRoom,d?.beforeBend].map(n)]
   }),6.25)
 b.paragraph('* Target center measured out from frame center. Tip and root from each axis. Inside and outside are face margins. To bend measures straight past the deepest cut.')
 }else b.paragraph('Mill setup on hold. Resolve the bend path to calculate the end tangents.',C.red)
 for(const issue of m.issues)b.paragraph(issue,C.orange)
 if(m.controls.length){
    const map=armAxes(m)
    b.ensure(11+6*(m.controls.length+1))
    b.heading('Tangent intersections   /   start at left with drive facing you')
    b.table(['Point','Along pivot line','Rise','From frame center','Bike X','Bike Y','Bike Z'],[14,32,18,37,18,18,18],
       m.controls.map((v,i)=>{const q=map(v);return [String(i+1),...[q.x,q.y,q.z,v.x,v.y,v.z].map(n)]}),6)
 }
 return b.pages
}

export function layoutArt(m:Arm){
 if(m.developed==null)throw Error('Correct the arm path first.')
 const {plots,x0,w}=arrange(m)
 const width=Math.max(w+14,120),x=7-x0
 const heights=plots.map(p=>Math.max(31,p.y1-p.y0+17))
 const q=new Sheet(width,heights[0]+heights[1]+3)
 for(const [j,p] of plots.entries()){
   const v=j?heights[0]+3:0
   const yy=v+9+p.y1
   const map=(a:ReturnType<typeof pt>)=>pt(a.x+x,yy-a.y)
   const start=map(p.ends[0]),end=map(p.ends[1])
   q.layer='AXES'
   q.text(2,v+4,axisTitle(p.view)+'   /   '+info(m),3.6,C.navy,'bold','start',width-4)
   q.lines([start,end],.2,C.line,[3,1.5])
   for(const i of ends){
     const t=p.targets[i]
     if(t){
       if(j)q.lines(t.corners.map(map),.24,C.navy,[],true,C.sheet)
       else q.circle(x+t.axis,yy,t.rad,.25,C.navy,C.sheet)
     }
   }
   q.layer='TUBE'
   for(const edge of p.edges)q.lines(edge.map(map),.37,C.ink)
   q.lines(p.chain.map(map),.22,C.blue,[4,1.5,1,1.5])
   for(const row of p.strips)q.lines(row.map(map),.32,C.navy)
   q.layer='TANGENTS'
   for(const [index,pair] of p.tangents.entries()){
     const c=map(p.controls[index])
     for(const u of pair)q.lines(guideTicks(map(u),c,m.od+4),.25,C.orange)
     q.cross(c.x,c.y,2,C.orange)
     if(index===0||p.controls[index].x-p.controls[index-1].x>7)
       q.text(c.x+1.3,c.y-1.2,index+1,2.9,C.orange,'bold')
   }
   for(const i of ends){
      const u=map(p.ends[i])
      q.cross(u.x,u.y,3,C.ink);q.circle(u.x,u.y,1,.21,C.ink)
      q.text(u.x+(i?-3.2:3.2),u.y-1.5,m.code[i],3.7,C.navy,'bold',i?'end':'start')
   }
   q.text(2,v+heights[j]-1,j?'Tube centers out from frame CL   /   '+m.cuts.map(c=>c.joint+'  '+n(Math.abs(c.pivot.z))).join('    /    '):'Projected pivot spacing  '+n(m.projected)+'     /     3D chord  '+n(m.chord)+'     /     Developed  '+n(m.developed),3.1,C.muted,'plain','start',width-4)
 }
 return q
}

export function blankArt(m:Arm,dense=false){
 if(m.blank==null||m.developed==null)throw Error('Check the arm bends first.')
 const total=m.blank,w=Math.max(132,total+12)
 const q=new Sheet(w,dense?26:52),x=6,base=dense?14:32
 if(!dense){
 q.text(2,4,'Bend strip   /   '+info(m)+'   /   '+(m.roughCut==null?'Cut on hold':'Rough cut '+n(m.roughCut)+' mm'),3.65,C.navy,'bold','start',w-4)
 q.text(2,10,'Zero at raw '+m.code[0]+' edge. Mark the single stripe under this line. Record both virtual pivot axes before bending.',3.15,C.ink,'plain','start',w-4)
 }
 q.layer='RAW'
 q.box(x,base-7,total,14,.27,C.navy)
 q.line(x,base,x+total,base,.22,C.blue,[4,2])
 for(let k=10;k<total-.001;k+=10){
    const u=x+k
    q.line(u,base+7,u,base+(k%50===0?4:5.5),.18,C.ink)
    if(k%50===0&&total-k>14)q.num(u,base+11,k,2.8,C.ink,'middle')
 }
 for(const [i,d] of [m.lead,m.lead+m.developed].entries()){
    const u=x+d
    q.line(u,base-9,u,base+9,.28,C.green,[3,1])
    q.text(u,base-9.65,m.code[i],3.1,C.green,'bold','middle')
 }
 q.text(x,base+11,'0',3.2,C.navy,'bold')
 q.num(x+total,base+11,n(total),3.2,C.navy,'end')
 q.layer='BENDS'
 for(const [j,b] of m.bends.entries()){
   const u=x+b.mark,v=x+b.endMark
   q.fill(u,base-6.8,v-u,13.6,'#fbebdf')
   q.line(u,base-10,u,base+8,.28,C.orange)
   q.line(v,base-8,v,base+7,.25,C.orange,[2,.85])
   const space=Math.min(22,2*u-1,2*(w-u)-1,b.mark-(m.bends[j-1]?.mark??-999)-.8,(m.bends[j+1]?.mark??1e5)-b.mark-.8)
   if(space>=4)q.text(u,base-(dense?10:14.2),space>=13?b.ordinal+'  /  '+n(b.mark):b.ordinal,2.9,C.orange,'bold','middle',space)
 }
 const start=[0,...m.bends.map(b=>b.endMark)],until=[...m.bends.map(b=>b.mark),total]
 let j=0
 for(let k=1;k<start.length;k++)if(until[k]-start[k]>until[j]-start[j])j=k
 const mid=x+(start[j]+until[j])*.5,space=until[j]-start[j]-4
 if(space>24){
   q.fill(mid-Math.min(51,space/2),base-4.4,Math.min(102,space),8.8,C.paper)
   q.text(mid,base-.85,'BEND STRIP   /   '+title(m)+'   /   '+flow(m),2.95,C.navy,'bold','middle',space)
   q.text(mid,base+3,space>=50?'Solid start   /   Dashed finish   /   Green pivots':size(m),2.7,C.muted,'plain','middle',space)
 }
 if(!dense)q.text(2,50,'Solid  start bend     /     Dashed  end bend     /     Green  pivot axes     /     Measure every mark from zero.',2.85,C.muted,'plain','start',w-4)
 return q
}

export function wrapArt(m:Arm,i:EndIndex){
 const c=m.cuts[i],d=c.contact
 if(!m.wrapReady||!d?.wrap?.length||m.tipSpan==null||m.rootSpan==null||m.developed==null)
    throw Error('Check both measured targets before preparing these wraps.')
 const around=m.od*Math.PI
 // The undistorted keeper lies entirely on the adjacent tangent. Keep
 // each end separate on a very short piece. No mirrored paper on end 2.
 const land=Math.max(0,Math.min(28,d.beforeBend,m.rootSpan/2))
 const extent=d.root+land
 const w=Math.max(155,extent+96),h=around+31
 const q=new Sheet(w,h,'Wrap '+title(m)+' '+c.joint)
 const left=(w-extent)/2,top=14,x=(trim:number)=>left+(i?extent-trim:trim)
 const raw=m.lead+(i?m.developed-extent:extent)
 const axial=x(0),keep=x(extent),edge=i?left-6:left+extent+6,align=i?'end':'start'
 q.text(2,4,info(m)+'   /   Wrap '+c.joint+'   /   Saw Ø'+compact(d.diameter,3),3.55,C.navy,'bold','start',w-4)
 q.text(2,9.7,flow(m)+'  →   Print facing out. Match the two single lines. Keep double marks one quarter turn below the top seam.',2.8,C.muted,'plain','start',w-4)
 q.layer='AXIS'
 q.box(left,top,extent,around,.19,C.line)
 q.line(axial,top-1,axial,top+around+1,.3,C.green,[2,.7])
 q.line(keep,top,keep,top+around,.35,C.ink)
 q.text(edge,top+around*.39,'KEEP   /   '+c.joint,3.05,C.ink,'bold',align,40)
 q.text(edge,top+around*.39+5.3,'Line at '+n(raw)+' from raw '+m.code[0],2.8,C.navy,'plain',align,42)
 q.lines([pt(edge,top+around*.61),pt(keep,top+around*.61)],.21,C.ink)
 if(land>=12&&around>=29){
   const badge=x(d.root+land/2)
   q.text(badge,top+around*.4+.8,m.code+' · '+m.side,2.75,C.navy,'bold','middle',land-2)
   q.text(badge,top+around*.625+.9,'END '+c.joint+' · Ø'+compact(d.diameter,2),2.82,C.ink,'bold','middle',land-2)
   q.text(badge,top+around*.86+.8,m.code[0]+'   →   '+m.code[1],2.7,C.blue,'bold','middle',land-2)
 }else if(land>4){
   q.text(x(d.root+land/2),top+around*.62+1,c.joint,2.85,C.ink,'bold','middle',land-1)
 }
 const out=i?left+extent+5:left-5
 q.text(out,top+around*.45,c.joint+' AXIS',3.1,C.green,'bold',i?'start':'end')
 q.text(out,top+around*.45+5.2,'Discard',2.85,C.muted,'plain',i?'start':'end')
 q.layer='STRIPES'
 for(const j of [0,.25,.5,.75,1]){
    const y=top+around*j,single=j===0||j===1,pair=j===.25
    for(const d of pair?[-.58,.58]:[0])q.line(left-1.8,y+d,left+extent+1.8,y+d,single?.37:pair?.28:.17,single?C.blue:pair?C.orange:C.line,pair||single?[]:[2,1.1])
    if(pair||single)q.text(edge,y+.92,pair?'DOUBLE':'SINGLE   /   seam',2.6,pair?C.orange:C.blue,'bold',align,41)
 }
 q.layer='CUT'
 q.lines(d.wrap.map(([s,t])=>pt(x(t),top+s)),.32,C.black)
 q.text(2,top+around+6.8,'Keep edge   /   '+n(extent)+' from '+c.joint+' axis into stock      •      Seam to seam  '+n(around)+' mm      •      Butt seams. Tape on keeper.',2.9,C.ink,'plain','start',w-4)
 q.text(2,top+around+12,land<6?'Short straight after the cut. Register from the pivot line on the blank. Verify the actual grip.':'Trace the black curve. Both paper pieces read from '+m.code[0]+' on the left to '+m.code[1]+' on the right. Use on a test piece first.',2.9,land<6?C.red:C.muted,'plain','start',w-4)
 return q
}

const count=(q:Sheet,ctx:PrintCtx)=>{const p=tilePlan(q,ctx);return p.across*p.down}
function assembled(ctx:PrintCtx,parts:Sheet[],title:string,caption:string){
 const w=Math.max(...parts.map(q=>q.w)),h=parts.reduce((d,q)=>d+q.h+3,0)-3
 const combined=new Sheet(w,h)
 let y=0
 for(const part of parts){
   combined.place(part,(w-part.w)/2,y)
   y+=part.h+3
 }
 if(parts.length>1&&count(combined,ctx)<parts.reduce((n,p)=>n+count(p,ctx),0))
    return tile(combined,ctx,title,caption)
 return parts.flatMap((q,i)=>tile(q,ctx,title+(parts.length>1?'   /   '+(i?'Finish':'Start'):''),caption))
}
export function pairedArt(ctx:PrintCtx,m:Arm){
 const layout=layoutArt(m),strip=blankArt(m,true),w=Math.max(layout.w,strip.w)
 const q=new Sheet(w,layout.h+strip.h+2)
 q.place(layout,(w-layout.w)/2,0)
 q.place(strip,(w-strip.w)/2,layout.h+2)
 if(count(q,ctx)>=count(layout,ctx)+count(strip,ctx))return
 return tile(q,ctx,title(m)+'   /   Layout & strip',info(m)+'   /   Start at raw '+m.code[0]+' edge. Mark both axes before bending. Check each projection separately.')
}
export function memberTemplates(ctx:PrintCtx,m:Arm,mode:ArmMode|'pair'){
 if(m.developed==null)return []
 const merged:Sheet[]=[]
 const id=title(m)
 const pair=(mode==='all'||mode==='pair')&&m.bends.length?pairedArt(ctx,m):undefined
 if(pair)merged.push(...pair)
 if(!pair&&(mode==='all'||mode==='pair'||mode==='layout')){
   merged.push(...tile(layoutArt(m),ctx,id+'   /   Arm layout',info(m)+'   /   Projected centerlines and OD. Verify pivot spacing and face widths.'))
 }
 if(!pair&&(mode==='all'||mode==='pair'||mode==='marks')&&m.bends.length){
   merged.push(...tile(blankArt(m),ctx,id+'   /   Bend strip',info(m)+'   /   Mark the straight blank from the raw '+m.code[0]+' edge. Confirm marks numerically.'))
 }
 if((mode==='all'||mode==='wrap')&&m.wrapReady){
   merged.push(...assembled(ctx,ends.map(i=>wrapArt(m,i)),id+'   /   End wraps',info(m)+'   /   Align at actual size. Keep the printed face outward on both ends.'))
 }
 return merged
}
export function movingSheets(ctx:PrintCtx,r:Report,mode:ArmMode='all',pick='all'){
 const arms=requireArms(r).filter(m=>pick==='all'||pick===pathKey(m)||pick===m.code)
 if(!arms.length)throw Error('Choose an active arm.')
 if(mode==='guides')return arms.map(m=>movingGuideCard(ctx,m))
 const pages=arms.flatMap(m=>{
   const sheets=memberTemplates(ctx,m,mode)
   const hold=(mode==='wrap'&&!m.wrapReady)||(mode==='marks'&&!m.bends.length)||(mode==='layout'&&m.developed==null)
   return [...mode==='all'||mode==='record'||hold?memberRecord(ctx,r,m):[],...sheets]
 })
 return pages
}
