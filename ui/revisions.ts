// Compute both designs with today's shop. Never mix a new shop offset
// with presumed historical data that is not stored in a .velo file.
import {activeIds,profile,shopName,shortName,tubeLabel} from './types'
import {Batch,produce} from './print/book'
import {packDefault,PackOptions} from './print/packet'
import {packetProof,packetLayout,revisionPlan,sheetCode,PageAction} from './print/changes'
import {scopeName,pageRange} from './print/bench'
import {tableData,csv} from './output/tables'
import {buildSpec} from './print/spec'
import {fixture,withDir} from './jig'
import {condition,ringName,hardware} from './print/gaps'
import {slayerReadout,slayerName} from './slayer'
import {compact,fmt,signed,clock,delta} from './math'
import {hasCutter,turnWords,tiltWords,sawSize,sawRange,tipAngle,materialToAxis,receiverOffset,dieInfo,passName,blankAlert,ang,angleLabel,angleValue} from './shop'
import {roughLength,stateName,needsMove} from './stockFit'
import {face,loadName} from './mountModel'
import {action} from './review'

// Offer a revision label without changing or saving anything automatically.
export function nextRevision(value:string){
 if(!value)return 'A'
 const numeric=/^(.*?)([0-9]+)$/.exec(value)
 if(numeric){
   const next=numeric[1]+(BigInt(numeric[2])+1n).toString().padStart(numeric[2].length,'0')
   return next.length<=25?next:''
 }
 if(!/^[A-Z]{1,3}$/.test(value))return ''
 const t=value.split('')
 for(let i=t.length-1;i>=0;i--){
    if(t[i]!=='Z'){t[i]=String.fromCharCode(t[i].charCodeAt(0)+1);return t.join('')}
    t[i]='A'
 }
 return 'A'+t.join('')
}
export const sections=['Checks','Geometry','Components','Clearance','Tubes','Bends','Miters','Stay Slayer','Fixture','Fittings'] as const
export type Area=typeof sections[number]
type Reading=number|string
type Item={area:Area,id:string,group:string,label:string,value:Reading,unit:string,attention:boolean,orientation?:boolean,cut?:{end:'A'|'B',pass:number},stripe?:number}
export type Difference=Omit<Item,'value'|'orientation'>&{before?:Reading,after?:Reading,change?:number,reason:string,flip:boolean}
export type Comparison={a:Batch,b:Batch,rows:Difference[],swaps:number,ends:number,wasHeld:number,held:number,alerts:number,updated:number}
export const display=(v:Reading|undefined)=>v==null?'—':typeof v==='number'?compact(v,2):v
export const changeText=(r:Difference)=>r.change===undefined?r.reason:signed(r.change,2)
export const rowName=(r:Difference)=>[r.id&&shortName(r.id),r.group].filter(Boolean).join(' · ')
export const itemName=(r:Difference)=>[rowName(r),r.label].filter(Boolean).join(' / ')
const stripe=(n:number)=>clock(n)+' · '+ang(n,2)+'°'
const present=(n:number)=>Number.isFinite(n)&&n!==999?n:undefined
function readings(ctx:Batch){
 const dict=new Map<string,Item>(),{s,doc,shop}=ctx,g=doc.design.g,m=s.m
 // Keys refer to the tube, physical end and pass. Insertion of an
 // unrelated tube must not move the remaining comparisons by a row.
 function group(area:Area,name='',id='',token=name,cut?:Item['cut']){
   return (label:string,value:Reading|null|undefined,unit='',attention=false,orientation=false,stripe?:number)=>{
     if(value==null||value===''||typeof value==='number'&&!Number.isFinite(value))return
     const key=JSON.stringify([area,id,token,label])
     dict.set(key,{area,id,group:name,label,value:typeof value==='number'?Number(fmt(value,2)):value,unit,attention,orientation,cut,stripe})
   }
 }
 const mm=(put:ReturnType<typeof group>,label:string,value?:number|null,warn=false)=>put(label,value,'mm',warn)
 const geo=group('Geometry')
 for(const [,,name,num,unit] of tableData(ctx,'geometry').rows){
   if(typeof name!=='string'||typeof num!=='number'||name.endsWith(' gap')||name.startsWith('Rear tire to'))continue
   geo(name,num,unit==='deg'?'°':String(unit))
 }
 for(const [key,label] of Object.entries({mechTrail:'Mechanical trail',wheelFlop:'Wheel flop',seatExt:'Seat extension',upperExt:'Upper head extension',lowerExt:'Lower head extension',downLength:'Down tube',gripX:'Grip X',gripY:'Grip Y',saddleX:'Saddle X',saddleY:'Saddle Y',postInsertion:'Post insertion'})){
   mm(geo,label,m[key])
 }
 for(const p of buildSpec(ctx)){
   const put=group('Components',p.part)
   put('Selection',p.name)
   put('Dimensions & fit',p.detail)
 }
 for(const side of ['front','rear'] as const){
   if(g[`${side}Pattern`]!=='spokes')continue
   const put=group('Components',(side==='front'?'Front':'Rear')+' wheel')
   mm(put,'ERD',g[`${side}Erd`])
   for(const code of ['DS','ND']){
      mm(put,(code==='DS'?'Drive':'Non-drive')+' spoke',m[side+'AdjustedSpoke'+code])
   }
 }
 if(doc.design.forkBuild){
    const f=doc.design.forkBuild,geo=group('Geometry','Custom fork')
    geo('Crown',f.kind);geo('End fitting',f.dropout)
    for(const [key,label] of Object.entries({forkAxial:'Parallel length',forkAC:'Direct length',forkSeatSpan:'Blade centers A',forkShoulderSpan:'Shoulder centers',steererAboveRace:'Steerer above race',steererCut:'Steerer cut',forkOpening:'Opening'}))mm(geo,label,m[key])
    mm(group('Clearance','Custom fork'),'Front tire to fork',m.forkTireGap,m.forkTireGap<g.minGap)
    const jig=group('Fixture','Fork jig')
    for(const [,,kind,key,val] of tableData(ctx,'fork').rows)if(kind==='Dimension'&&typeof key==='string'&&key.startsWith('Jig')&&typeof val==='number')mm(jig,key,val)
 }
 const weight=group('Components','Estimated weight')
 weight('Bare frame',s.weights.frame,'g')
 weight('Complete bike',s.weights.complete,'g')
 for(const row of s.weights.items){
   if(row.frame&&s.weights.weighedFrame)continue
   group('Components',row.group,'','weight-'+row.key)(row.label,row.grams,'g')
 }
 const clearance=group('Clearance')
 if(ctx.motion&&doc.design.linkage){
   const a=doc.design.linkage,r=ctx.motion
   const info=group('Geometry','Rear suspension')
   info('Layout',r.name)
   info('Rear sag',a.sag,'%')
   info('Cog',a.cog,'T')
   info('Motion reference',a.reference+' / '+a.fork)
   info('Drive and brake',a.chain+' / '+a.hub+' / '+a.brake)
   mm(info,'CG height',a.cgHeight)
   info('Anti-squat at sag',r.sag.force.drive?.squat,'%')
   info('Anti-rise at sag',r.sag.force.rise,'%')
   info('Kickback at sag',r.sag.force.drive?.kick,'°')
   for(const [id,[x,y]] of Object.entries(r.setup.points)){
     mm(info,id+' X',x);mm(info,id+' Y',y)
   }
   mm(clearance,'Swept gap target',a.hardware.minimum)
   for(const q of r.gaps)mm(clearance,q.check+' · '+q.side,q.value,q.value<q.minimum)
 }else mm(clearance,'Stay gap target',g.minGap)
 for(const [key,name] of Object.entries({seatTireGap:'Rear tire to seat tube',bbTireGap:'Rear tire to BB',frontGap:'Front tire to down tube',crownGap:'Crown clearance',compressionGap:'Down tube at bottom-out',toeClearance:'Toe projection',standGap:'Standover clearance'})){
   if(key==='bbTireGap'&&!g.bbPresent||key==='frontGap'&&!g.downPresent)continue
   mm(clearance,name,present(m[key]),m[key]<0)
 }
 for(const c of s.gaps){
   const part=c.kind==='ring'?ringName(c):hardware(ctx,c)
   const put=group('Clearance',part,c.id,c.kind+'-'+c.index)
   const warn=!c.valid||c.gap<g.minGap
   put('Check',condition(ctx,c),'',warn)
   if(c.valid){
     mm(put,'Gap',c.gap,warn)
     mm(put,'Nearest from A',c.station)
   }
 }
 const ids=activeIds(doc.design,s)
 for(const id of ids){
   const t=profile(doc.design,id),model=s.tubes[id],run=ctx.runs[id]
   const put=group('Tubes','',id)
   const valid=model.form_ok&&model.pattern_ok&&model.blank>0
   const ready=valid&&run&&!run.error&&!run.provisional
   put('Tube',t.label||shopName(id))
   const extra=doc.design.extraTubes?.find(t=>t.id===id)
   if(extra)for(const side of ['a','b'] as const){
     const end=extra[side],letter=side.toUpperCase()
     put(letter+' host',end.tube==='free'?'Free end':shopName(end.tube))
     if(end.tube==='free'){
       mm(put,'Free chord',end.at)
       put('Free angle',end.angle,'°')
     }else{
       put(letter+' measured from',end.fromB?'B':'A')
       mm(put,letter+' station',end.at)
     }
   }
   put('Material',t.material)
   put('Stock ID',t.spec)
   const dims=(h:number,w:number)=>compact(h)+' × '+compact(w)
   put('Section A',dims(t.h,t.w),'mm')
   put('Section B',dims(t.h2,t.w2),'mm')
   put('Wall A / mid / B',[t.la?t.wa:t.wall,t.wall,t.lb?t.wb:t.wall].map(n=>compact(n,3)).join(' / '),'mm')
   put('Butt A / B',compact(t.la)+' / '+compact(t.lb),'mm')
   if(t.sections?.length){
     t.sections.forEach((r,n)=>put('Stock station '+(n+1),compact(r.at,3)+' · '+r.shape+' '+compact(r.h,3)+' × '+compact(r.w,3)+(r.radius==null?'':' R'+compact(r.radius,3)),'mm'))
     if(t.sectionRef)put('Drawing reference',[t.sectionRef.name,t.sectionRef.page,t.sectionRef.edited?'edited':t.sectionRef.basis].filter(Boolean).join(' · '))
   }else if(t.h!==t.h2||t.w!==t.w2){
     mm(put,'Taper start',t.taperStart)
     mm(put,'Taper length',t.taper)
   }
   if(t.stock>0)mm(put,'Stock length',t.stock)
   mm(put,'Chord',model.chord)
   if(model.form_ok){
     mm(put,'Developed',model.length)
     put('Estimated mass',model.mass,'g')
   }
   const issue=run?.error||(!model.form_ok?'Check bends':!valid?'Check ends':run?.provisional?'Provisional':run?blankAlert(run):'')
   put('Blank review',issue||'Review stock','',!!issue)
   if(valid)mm(put,'Tip to tip',model.blank)
   if(ready){
     mm(put,'Rough cut',roughLength(run))
     mm(put,'Tip A from edge',run.tipAFromEdge)
     mm(put,'Tip B from edge',run.tipBFromEdge)
     const pos=run.placement
     if(pos){
       put('Placement',stateName(pos),'',!!needsMove(pos))
       if(t.stock>0){
         mm(put,'Crop A',pos.roughA);mm(put,'Crop B',pos.roughB)
         mm(put,'Retained A',pos.retainedA);mm(put,'Retained B',pos.retainedB)
       }
     }
   }
   if(!model.bends.length)continue
   const bends=group('Bends','',id)
   bends('Layout',!ready?'Hold':run.rows.length+' bend'+(run.rows.length===1?'':'s'),'',!ready)
   if(!ready)continue
   bends('Feed from',run.from,'',false,true)
   mm(bends,'Tail after bends',run.remaining)
   for(const r of run.rows){
      const k=group('Bends','Bend '+r.i+' from '+run.from,id,'bend-'+r.i)
      const d=dieInfo(shop,t,r,model,run)
      mm(k,'Start mark',r.mark)
      mm(k,'Finish mark',r.finish)
      mm(k,'Straight feed',r.feed)
      mm(k,'Die radius',r.radius)
      k('Target bend',Math.abs(r.turn),'°')
      k('Rotate stock',turnWords(d.stockTurn,2))
      k('Stripe after turn',stripe(d.stripeClock))
      k('Die',d.die?.name||d.warn||'Nominal radius','',!!d.warn)
      k('Tool check',d.warn||d.review,'',true)
      if(d.die&&!d.warn){
         mm(k,'Pointer',d.pointer)
         k('Set angle',d.adjusted,'°')
      }
   }
 }
 for(const p of ctx.pats){
   if(!ids.includes(p.id))continue
   const end=group('Miters','End '+p.end,p.id)
   end('Joint',p.issue?'Hold · '+p.issue:p.approximation?'Check shaped surface':'Closed outline','',!!p.issue||p.approximation)
   if(p.issue){
     if(p.coverage)end('Rim outside',(1-p.coverage.fraction)*100,'%')
     continue
   }
   mm(end,'Cut depth',p.hi-p.lo)
   p.setups.forEach((u,i)=>{
     const k=group('Miters','End '+p.end+(p.setups.length>1?' · pass '+(i+1):''),p.id,p.end+'-'+i,{end:p.end,pass:i})
     const off=shop.angle==='off'
     k('Receiver',passName(p,i))
     k('Hole saw',sawSize(p,u))
     k('Taper range',sawRange(u))
     if(!hasCutter(p,u)){
       k('Profile',p.trial?.reason||'Check the finished outline.','',true)
       return
     }
     if(p.trial?.diameter)mm(k,'Hand file up to',p.trial.maxFile,true)
     k('Angle · '+angleLabel(off),angleValue(u,off))
     k('Free end',tiltWords(u),'',false,true)
     k('Single stripe',stripe(u.stripe),'',false,false,u.stripe)
     k('Double stripe',stripe(u.drive))
     k('Longest tip',stripe(tipAngle(p,u)))
     k('Offset',receiverOffset(u))
     k('Cutter axis',materialToAxis(p,u))
   })
 }
 for(const p of ctx.slayer??[]){
   for(const tips of p.sides.some(t=>t.tip)?[false,true]:[false]){
     const r=slayerReadout(shop,p,tips)
     const k=group('Stay Slayer',slayerName(p)+' · '+(tips?'A':'B'))
     k('Receiver',r.first)
     k('Check',r.held?'Hold · '+r.holds.join(' / '):r.status,'',r.held)
     if(r.held)continue
     k('Scale',r.scale)
     k('Hole saw',r.saw)
     k('Vise',r.angle)
     k('Orientation',r.align,'',false,true)
     k('From pointer',r.fromZero)
     k('Table travel',r.table)
     k('Offset',r.offset)
     if(!tips&&p.spacer)mm(k,'Inside span',p.spacer.gap)
   }
 }
 const f=fixture(ctx,shop)
 for(const r of f.rows){
   const put=group('Fixture',r.code)
   put(r.title,withDir(r),r.unit==='mm'?'mm':'')
   put('Scale check',r.warning,'',true)
 }
 const jig=group('Fixture')
 jig('Axes',f.axes)
 jig('System',f.style.name)
 mm(jig,'Rear opening',f.opening)
 mm(jig,'Adapter span',f.span)
 mm(jig,'Head to axle',f.diagonal)
 jig('Origin',f.zero)
 if(g.bbPresent)mm(jig,'Shell blank',f.shell)
 if(f.footrest){mm(jig,'Footrest width',g.footrestWidth);mm(jig,'Footrest length',g.footrestLength);mm(jig,'Depth below datum',g.footrestDepth)}
 jig('Check',f.warnings.join(' / '),'',true)
 s.mounts.forEach(({spec:t,holds,marks,gap,stop},index)=>{
   if(!t.enabled||t.mockup)return
   const put=group('Fittings','Boss row '+(index+1),t.tube)
   put('Face',face(t,s.mounts[index]))
   put('Boss count',t.count)
   mm(put,'Outside diameter',t.diameter)
   mm(put,'Projection',t.height)
   put('Check',holds.join(' / '),'',true)
   if(!holds.length)for(const mark of marks)mm(put,'Mark '+mark.number+' from A',mark.a)
   put('Load',loadName(t))
   if(t.cargo){
     put('Top toward',t.reverse?'A':'B')
     mm(put,'Load diameter',t.width)
     mm(put,'Load length',t.length)
     mm(put,'Bottom to boss',t.base)
     mm(put,'Cage lift',t.lift)
     mm(put,'Removal space',t.extract)
     put('Carrier',t.rail?'B-RAD '+t.rail:'Direct')
     mm(put,'Shift toward B',t.slide??0)
     put('Load incl. mount',s.mounts[index].loadGrams??0,'g')
   }
   mm(put,'Envelope gap',gap,gap!=null&&gap<=0)
   mm(put,'Post stop',stop)
 })
 s.routes.forEach(({spec:t,mark,holds,stop},index)=>{
   if(!t.enabled)return
   const put=group('Fittings','Fitting '+(index+1),t.tube)
   put('Part',t.service+' · '+t.kind)
   put('Check',holds.join(' / '),'',true)
   put('Size',compact(t.length)+' × '+compact(t.width),'mm')
   mm(put,'Post stop',stop)
   if(mark&&!holds.length){
     mm(put,'From A',mark.a)
     put('At A',stripe(mark.clockA))
     put('Flat from A',stripe(mark.blankA))
   }
 })
 s.reliefs.forEach(({spec:t,mark,holds,diameter,width},index)=>{
   if(!t.enabled)return
   const put=group('Fittings','Relief '+(index+1),t.tube)
   put('Face',t.outside?'Outside':'Inside')
   put('Check',holds.join(' / '),'',true)
   mm(put,'Depth',t.depth)
   if(mark&&!holds.length){
     mm(put,'Station from A',mark.station)
     mm(put,'Width',width);mm(put,'Diameter',diameter)
   }
 })
 for(const i of s.issues){
   if(i.target?.startsWith('cut/'))continue
   const id=tubeLabel[i.area]?i.area:''
   const label=i.level==='error'?'Hold':'Review'
   const tool=action(i)
   // Match a finding by text, including when another check is inserted.
   group('Checks',tool,id,JSON.stringify([i.target,i.area,i.text]))(label,i.text,'',true)
 }
 for(const t of doc.sourceWarnings||[])group('Checks','Import','',t)('Review',t,'',true)
 return dict
}
const heldEnds=(c:Batch)=>c.pats.filter(p=>p.issue&&activeIds(c.doc.design,c.s).includes(p.id)).length
export function revisionData(a:Batch,b:Batch):Comparison{
 const left=readings(a),right=readings(b)
 const rows:Difference[]=[]
 for(const key of new Set([...left.keys(),...right.keys()])){
   const prev=left.get(key),now=right.get(key),before=prev?.value,after=now?.value
   if(before===after)continue
   const item=(now||prev)!
   const {area,id,group,label,unit}=item
   const change=typeof before==='number'&&typeof after==='number'?Number(fmt(after-before,2)):undefined
   const turned=now?.stripe!=null&&prev?.stripe!=null&&Math.abs(delta(now.stripe-prev.stripe))>=90
   const flip=!!prev&&!!now&&(!!item.orientation||turned)
   const reason=flip?'Recheck':area==='Checks'?now?'New':'Cleared':!prev?'Added':!now?'Removed':'Changed'
   rows.push({area,id,group,label,before,after,unit,change,reason,flip,cut:item.cut,attention:flip||!!now?.attention})
 }
 // Keep the sequence of the setup sheet, with reorientation changes
 // and checks first. Removed rows stay with the same operation.
 rows.sort((p,q)=>Number(q.flip)-Number(p.flip)||sections.indexOf(p.area)-sections.indexOf(q.area)||
     p.id.localeCompare(q.id)||p.group.localeCompare(q.group,undefined,{numeric:true}))
 return {a,b,rows,swaps:new Set(rows.filter(r=>r.flip).map(r=>JSON.stringify([r.area,r.id,r.group,r.cut]))).size,ends:b.pats.length,wasHeld:heldEnds(a),held:heldEnds(b),
   alerts:rows.filter(r=>r.attention).length,updated:new Set(rows.filter(r=>r.id).map(r=>r.id)).size}
}

export type SheetGroup={start:number,end:number,title:string,action:PageAction|'Remove'}
export type Impact={scope:string,paper:string,refId:string,refCode:string,newCode:string,kept:number,reprint:number,removed:number,total:number,differentName:boolean,rows:SheetGroup[]}
export const sheetRange=(r:SheetGroup)=>pageRange(r.start,r.end)
export const sheetReason=(action:SheetGroup['action'])=>({
   Reference:'Refresh check',Set:'Whole set',New:'Add',Replace:'Replace',Keep:'Same',Remove:'Remove'
})[action]
export async function sheetChanges(data:Comparison,pack:PackOptions=packDefault,gap=''):Promise<Impact>{
 const scope=scopeName(pack.scope||'all')
 const proof=async(b:Batch)=>{
   const pages=produce(b,{kind:'Pack',id:'all',mode:'both',end:'A',record:true,both:true,onlyRecord:false,notch:false,pack,gap})
   return packetProof(pages,b.doc,scope,packetLayout(pack,b.print))
 }
 const old=(await proof(data.a)).record
 const current=await proof(data.b)
 const plan=await revisionPlan(data.b,old,current)
 const rows:SheetGroup[]=[]
 current.pages.forEach((page,i)=>{
    const action=plan.actions[i],prev=rows.at(-1)
    const title=page.tile?(page.tube?shortName(page.tube)+' · ':'')+(({art:'Stay drawings',relief:'Relief template',strip:'Blank strips',wrap:'Wraps'} as Record<string,string>)[page.operation||'']||page.section||page.name):page.name
    if(prev&&prev.action===action&&prev.title===title)prev.end=i+1
    else rows.push({start:i+1,end:i+1,action,title})
 })
 if(plan.removed)rows.push({start:current.pages.length+1,end:old.sheets.length,title:'End of old packet',action:'Remove'})
 return {scope,paper:data.b.print.paper,refId:old.id,refCode:sheetCode(old.id),newCode:sheetCode(current.record.id),kept:plan.kept,
      reprint:plan.reprint,removed:plan.removed,total:current.pages.length,differentName:plan.differentName,rows}
}
export function changesCSV(info:Comparison,rows:Difference[],impact?:Impact){
 const {a,b}=info
 const id=[a.doc.name,a.doc.revision,b.doc.name,b.doc.revision]
 const entries=rows.map(r=>[...id,r.area,r.id?shopName(r.id):'',r.group,r.label,r.unit,r.before,r.after,r.change,r.reason,r.attention?'Review':''])
 return csv({title:'Design changes',
    columns:['Reference','Old revision','Comparison','New revision','Area','Tube','Group','Measure','Unit','Before','After','Difference','Change','Check'],
    rows:[...entries,...impact?.rows.map(r=>[...id,'Packet estimate',impact.scope,impact.paper,r.title,'Page',null,sheetRange(r),null,sheetReason(r.action),'Verify original PDF'])??[]]})
}
