import {activeIds,profile,type Unit} from './types'
import type {Batch} from './print/book'
import type {Comparison,Difference} from './revisions'
import {tubeLengths,armLengths,type LengthRow} from './lengths'
import {pathKey,type Arm} from './linkage/members'
import {fixture} from './jig'
import {angleValue,angleLabel,tiltWords,sawSize,hasCutter} from './shop'
import {fmt,fmtU,mm,delta} from './math'

// Compare shop quantities before display rounding. Identical blanks can have
// different contours, cut faces, bend sequences or fitting positions.
const tolerance=.0005
export const differs=(a?:number|null,b?:number|null)=>a==null||b==null?a!=b:Math.abs(a-b)>=tolerance
function same(a:unknown,b:unknown):boolean{
 if(a===b)return true
 if(typeof a==='number'&&typeof b==='number')return !differs(a,b)
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>same(v,b[i]))
 const left=a as Record<string,unknown>,right=b as Record<string,unknown>
 const keys=Object.keys(a)
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(left[k],right[k]))
}
export const dimensions=[['rough','Rough cut'],['tips','Tip to tip'],['span','Miter to miter'],['developed','Developed'],['chord','3D chord']] as const
export type Dimension=typeof dimensions[number][0]
type End={code:string,title:string,shape:unknown,passes:string[],roll:number[],up:(boolean|null)[]}
type Part={len:LengthRow,stock:unknown,bends:unknown,ends:End[],review:string,held:boolean}
type Parts=Map<string,Part>
function tubeEnd(ctx:Batch,len:LengthRow,i:number):End{
 const id=len.id,code=i?'B':'A',m=ctx.s.tubes[id],off=ctx.shop.angle==='off'
 const joint=ctx.s.stayJoints?.find(j=>j.spec.id===id&&j.spec.end===code)
 const target=i?m.target_b:m.target_a
 const pat=ctx.pats.find(p=>p.id===id&&p.end===code)
 const setups=pat?.setups??[]
 const shape=[target,i?len.trimB:len.trimA,i?len.deepB:len.deepA,pat?.issue,pat?.approximation,pat?.width,
    pat?.points,pat?.trial,
    setups.map(s=>[s.receiver,s.holeSaw,s.angle,s.tilt,s.rise,s.stripe,s.drive,s.offset,s.along,s.diameter,s.shaped]),
    joint&&[joint.spec,joint.holds,joint.angles,joint.engagement,joint.shift,joint.gauge,joint.deviation,joint.drift],
    pat?.hood&&[pat.hood.spec,pat.hood.landing,pat.hood.complete,pat.hood.arcMargin,pat.hood.edge]]
 const passes=pat?.issue?['Hold · '+pat.issue]:setups.map(s=>!hasCutter(pat!,s)?sawSize(pat!,s):
    [sawSize(pat!,s),angleValue(s,off)+' '+angleLabel(off),tiltWords(s)].join(' · '))
 if(joint)passes.push(joint.spec.name+' · '+joint.spec.kind+' · '+fmt(joint.engagement,2)+' mm engagement')
 return {code,title:len.ends[i],shape,passes,roll:setups.map(s=>s.stripe),up:setups.map(s=>Math.abs(s.tilt)<.005?null:s.rise)}
}
function framePart(ctx:Batch,id:string):Part{
 const {s,doc}=ctx,m=s.tubes[id],run=ctx.runs[id]
 const t=profile(doc.design,id),len=tubeLengths(ctx,id,run)
 const joints=s.stayJoints?.filter(q=>q.spec.id===id)||[],pats=ctx.pats.filter(p=>p.id===id)
 const held=!len.valid||len.span==null||!run||!!run.error||run.provisional||joints.some(j=>j.holds.length)||pats.some(p=>p.issue)
 const flags=[len.warning,run?.error,joints.flatMap(j=>j.holds)[0],pats.find(p=>p.issue)?.issue,
   joints.some(j=>j.spec.draft)||pats.some(p=>p.hood?.spec.draft)?'Draft joint':'',len.datum?'Joint datum':'',
   pats.some(p=>p.approximation)?'Shaped surface':''].filter(Boolean)
 const review=(held?'Hold · ':'')+([...new Set(flags)].join(' · ')||(held?'Check setup':''))
 const {bends:inputs,label,customDensity,sectionRef,...stock}=t
 const shape=m.bends.map(q=>[q.run,q.radius,q.turn,q.rotation,q.arc])
 const bends=shape.length||inputs.length?[shape,inputs,run?.from,run?.dieClock,
   run?.rows.map(q=>[q.mark,q.finish,q.feed,q.radius,q.turn,q.stockTurn,q.stripeClock])]:[]
 return {len,stock,bends,ends:[tubeEnd(ctx,len,0),tubeEnd(ctx,len,1)],review,held}
}
function armPart(m:Arm):Part{
 const len=armLengths(m),held=!len.valid||!m.wrapReady||!!m.holds.length||m.cuts.some(c=>c.holds.length)
 const stock=[m.od,m.wall,m.material,m.spec,m.lead,m.tail]
 const bends=m.bends.map(q=>[q.feed,q.mark,q.endMark,q.stockTurn,q.stripeClock,q.geometry.turn,q.geometry.radius,q.die])
 const ends=m.cuts.map((c,i):End=>({
   code:m.code[i],title:len.ends[i],shape:[c.joint,c.included,c.rise,c.singleClock,c.doubleClock,c.contact,c.holds],
   passes:c.holds.length?['Hold · '+c.holds.join(' / ')]:c.contact?[fmt(c.contact.diameter,2)+' mm · '+fmt(c.included,2)+'° included · '+(Math.abs(c.tilt)<.005?'Level':c.rise?'Free end up':'Free end down')]:[],
   roll:[c.singleClock],up:[Math.abs(c.tilt)<.005?null:c.rise]
 }))
 return {len,stock,bends,ends,held,review:(held?'Hold · ':'')+(len.warning||m.holds[0]||'Suspension mock-up')}
}
function parts(ctx:Batch):Parts{
 const parts:Parts=new Map()
 for(const id of activeIds(ctx.doc.design,ctx.s))parts.set(id,framePart(ctx,id))
 for(const m of ctx.motion?.armTubes??ctx.s.motion?.armTubes??[])parts.set(pathKey(m),armPart(m))
 return parts
}
export function value(p:Part|undefined,d:Dimension){
 if(!p||p.held&&d!=='chord'&&d!=='developed')return null
 return p.len[d]
}
export function change(item:Pick<CutItem,'a'|'b'>,d:Dimension){
 const a=value(item.a,d),b=value(item.b,d)
 return a==null||b==null?null:differs(a,b)?b-a:0
}
export type CutItem={id:string,name:string,a?:Part,b?:Part,action:'Added'|'Removed'|'Changed'|'Same',tags:string[],rows:Difference[],turned:boolean,turns:number[],ends:number[]}
function item(id:string,a:Part|undefined,b:Part|undefined,all:Difference[]):CutItem{
 const rows=all.filter(r=>r.id===id&&['Tubes','Bends','Miters','Fittings'].includes(r.area)&&r.label!=='Estimated mass')
 const tags:string[]=[],ends:number[]=[],turns:number[]=[]
 if(a&&b){
   const changed=(d:Dimension)=>differs(value(a,d),value(b,d))
   if(changed('rough'))tags.push('Blank')
   if(changed('tips')||changed('span')||changed('developed')||changed('chord'))tags.push('Length')
   if(!same(a.stock,b.stock))tags.push('Stock')
   if(!same(a.bends,b.bends)||rows.some(r=>r.area==='Bends'))tags.push('Bends')
   for(const i of [0,1]){
     const l=a.ends[i],r=b.ends[i],diff=rows.filter(row=>row.area==='Miters'&&row.group.startsWith('End '+r.code))
     if(l.title===r.title&&same(l.shape,r.shape)&&!diff.length)continue
     ends.push(i)
     const turnedEnd=diff.some(r=>r.flip)||l.roll.some((v,j)=>r.roll[j]!=null&&Math.abs(delta(r.roll[j]-v))>=90)||
       l.up.some((v,j)=>r.up[j]!=null&&v!=null&&v!==r.up[j])
     if(turnedEnd)turns.push(i)
     tags.push('End '+r.code+(turnedEnd?' · reorient':''))
   }
   if(rows.some(r=>r.area==='Fittings'))tags.push('Fittings')
   if(a.review!==b.review||a.held!==b.held)tags.push('Checks')
   if(rows.length&&!tags.length)tags.push('Layout')
 }
 const action=!a?'Added':!b?'Removed':tags.length?'Changed':'Same'
 return {id,name:(b??a)!.len.name,a,b,action,tags,rows,turned:!!turns.length,turns,ends}
}

export type Setting={label:string,code:string,before:number|null,after:number|null,unit:string,positive:string,negative:string,warning:string}
export function jigReview(a:Batch,b:Batch){
 const old=fixture(a,a.shop),now=fixture(b,b.shop),settings:Setting[]=[]
 const compare=(r:Setting)=>{if(differs(r.before,r.after)||r.warning)settings.push(r)}
 for(const r of now.rows){
   const was=old.rows.find(q=>q.key===r.key)
   compare({label:r.title,code:r.code,before:was?.read??null,after:r.read,unit:r.unit,positive:r.positive,negative:r.negative,warning:r.warning})
 }
 for(const [key,label] of [['opening','Rear opening'],['span','Adapter span'],['diagonal','Head to axle'],['shell','Shell blank'],['spacer','Shell spacer per side'],['allowance','Facing per side']] as const){
   const bb=key==='shell'||key==='spacer'||key==='allowance'
   compare({label,code:'',before:bb&&!a.doc.design.g.bbPresent?null:old[key],after:bb&&!b.doc.design.g.bbPresent?null:now[key],unit:'mm',positive:'Increase',negative:'Decrease',warning:''})
 }
 for(const [key,label] of [['footrestWidth','Footrest width'],['footrestLength','Footrest length'],['footrestDepth','Footrest depth']] as const){
   compare({label,code:'',before:old.footrest?a.doc.design.g[key]:null,after:now.footrest?b.doc.design.g[key]:null,unit:'mm',positive:'Increase',negative:'Decrease',warning:''})
 }
 const warnings=[...now.warnings]
 if(old.zero!==now.zero)warnings.unshift('Origin changed from '+old.zero+' to '+now.zero+'. Re-establish the datum before using any moves.')
 return {name:now.style.name,axes:now.axes,vertical:now.vertical,settings,warnings,face:now.jigWord}
}
export function cutReview(info:Comparison){
 const left=parts(info.a),right=parts(info.b)
 const ids=[...new Set([...left.keys(),...right.keys()])]
 const tubes=ids.map(id=>item(id,left.get(id),right.get(id),info.rows))
 const jig=jigReview(info.a,info.b)
 const tools=info.rows.filter(r=>r.area==='Stay Slayer'||r.area==='Fixture'&&r.group==='Fork jig')
 const changed=tubes.filter(r=>r.action!=='Same')
 return {tubes,changed,jig,tools,held:tubes.filter(r=>r.b?.held).length,turned:changed.filter(r=>r.turned).length}
}
export type CutReview=ReturnType<typeof cutReview>

export function amount(n:number|null,unit:Unit,digits:number,signed=false){
 if(n==null)return '—'
 if(signed&&n!==0&&Math.abs(mm(n,unit))<.5*10**-digits)return (n<0?'−':'+')+'<'+fmt(10**-digits,digits)
 return (signed&&n>0?'+':'')+fmtU(n,unit,digits)
}
export function scaleLabels(r:Setting,unit:Unit='mm',digits=2){
 const deg=r.unit==='°',u=deg?'mm':unit,d=deg?2:digits,ext=deg?'°':' '+unit
 const read=(n:number|null)=>n==null?'—':amount(n,u,d)+ext
 const diff=r.before==null||r.after==null?null:r.after-r.before
 const adjust=diff==null?r.after==null?'Removed':'New':Math.abs(diff)<tolerance?'Check':deg&&(r.positive==='From level')?
    (diff>0?'Increase':'Decrease'):(diff>0?r.positive:r.negative)
 const move=diff==null||Math.abs(diff)<tolerance?adjust:adjust+' '+amount(Math.abs(diff),u,d,true).replace(/^\+/,'')+ext
 return {before:read(r.before),after:read(r.after),move,diff}
}
