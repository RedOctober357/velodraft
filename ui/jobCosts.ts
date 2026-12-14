import {uid} from './bench'
import {type CostLine,type Estimate,groups,lineCost,costSummary,scoped,numeric} from './cost'
import {type WorkOrder,type Edition,lastSetup} from './jobs'
import {rateMatch,usesHours} from './rateHistory'
import {csv} from './output/csv'

// Each reading is the new total for one bill row of a specific saved setup.
// Clearing or correcting a value appends another event. Physical step history
// and the estimate captured at setup never derive from these entries.
export type Usage={
 key:string,at:string,edition:string,line:string,identity:string,unit:string,
 qty:number|null,rate:number|null,source:string,note:string,planned?:boolean
}
type Observation=Pick<Usage,'qty'|'rate'|'source'|'note'|'planned'>
const amount=(n:number|null)=>n!=null&&Number.isSafeInteger(n)&&n>=0&&n<=1e9
export function readQuantity(text:string,hourly:boolean){
 const s=text.trim(),t=hourly&&s.match(/^(\d+):([0-5]\d)$/)
 if(!t)return numeric(s,3)
 const hours=Number(t[1]),minutes=Number(t[2])
 const n=1000*hours+Math.round(1000*minutes/60)
 return amount(n)?n:NaN
}
export function visibleUsage(list:UsageRow[],filter:string,query:string){
 const search=query.trim().toLowerCase()
 return list.filter(r=>(filter==='All'||filter==='Open'&&!r.current||filter==='Changed'&&(!!r.variance||!!r.qtyDelta||r.rate!=null&&r.rate!==r.line.rate)||filter===r.line.group)
   &&[r.line.label,r.line.ref,r.line.source,r.current?.source].join(' ').toLowerCase().includes(search))
}
export const signingDate=(s:string)=>!Number.isFinite(Date.parse(s))?'Unknown date':new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
export function pinEstimate(job:WorkOrder,e:Estimate,edition:string){
 const latest=lastSetup(job)
 if(latest.key!==edition||latest.estimate||e.project!==job.project||e.revision!==latest.record.revision)
    throw Error('Select the current setup without an estimate and the same saved revision.')
 const setup={...latest,estimate:structuredClone(e),pricedAt:new Date().toISOString()}
 return {...job,editions:[...job.editions.slice(0,-1),setup]}
}
export function recordUsage(job:WorkOrder,edition:string,line:CostLine,input:Observation){
 const setup=lastSetup(job),e=setup.estimate
 if(!e||edition!==setup.key||job.project!==e.project||e.revision!==setup.record.revision)
    throw Error('Open the current saved setup and its own estimate.')
 const l=scoped(e).find(q=>q.key===line.key)
 if(!l||l.identity!==line.identity||l.unit!==line.unit||rateMatch(l)!==rateMatch(line))throw Error('This line no longer matches the job.')
 const {qty,rate}=input,source=input.source.trim(),note=input.note.trim()
 const previous=job.usage?.findLast(r=>r.edition===edition&&r.line===l.key)
 if(qty==null){
   if(previous?.qty==null||!note||rate!=null||input.planned)throw Error('Choose an existing quantity and give a reason to clear it.')
 }else{
   if(!amount(qty)||rate!=null&&!amount(rate))throw Error('Use a nonnegative quantity and rate.')
   if(qty>0&&rate==null)throw Error('Enter a unit rate. Use zero only for a deliberate zero cost.')
   if(input.planned&&(rate==null||l.rate!==rate))throw Error('Use the unit rate saved with the setup.')
   if(previous?.qty===qty&&previous.rate===rate&&source===previous.source&&note===previous.note&&!!input.planned===!!previous.planned)
     throw Error('This total is already recorded.')
 }
 if(source.length>1000||note.length>300||/[\u0000-\u001f\u007f-\u009f]/.test(source+note))throw Error('Check the supplier and note.')
 const entry:Usage={key:uid(),at:new Date().toISOString(),edition,line:l.key,identity:l.identity,unit:l.unit,qty,rate,source,note,...input.planned?{planned:true}:{}}
 return {...job,usage:[...job.usage??[],entry]}
}
function gap(a:number|null,b:number|null){
 if(a==null||b==null||!Number.isSafeInteger(a-b))return null
 return a-b
}
function sum(values:(number|null)[]){
 if(values.some(v=>v==null||!Number.isSafeInteger(v)))return null
 const total=values.reduce<number>((s,v)=>s+v!,0)
 return Number.isSafeInteger(total)?total:null
}
export function usageRow(line:CostLine,seen?:Usage){
 const current=seen?.qty!=null?seen:null
 const qty=current?.qty??null,rate=current?.rate??null
 const expected=lineCost(line)
 const actual=lineCost({...line,actualQty:qty,actualRate:rate},true)
 const atPlan=qty==null?null:lineCost({...line,qty})
 return {line,current,qty,rate,expected,actual,qtyDelta:gap(qty,line.qty),variance:gap(actual,expected),
    amountChange:gap(atPlan,expected),rateChange:gap(actual,atPlan)}
}
export type UsageRow=ReturnType<typeof usageRow>
export function jobAmounts(job:WorkOrder,setup:Edition){
 const e=setup.estimate
 if(!e||e.project!==job.project||!job.editions.some(s=>s.key===setup.key))throw Error('No private estimate on this setup.')
 const journal=(job.usage??[]).filter(r=>r.edition===setup.key)
 const latest=new Map(journal.map(r=>[r.line,r]))
 const rows=scoped(e).map(l=>usageRow(l,latest.get(l.key)))
 const t=costSummary(e),estimate=t.unpriced.length||t.overflow||!Number.isSafeInteger(t.cost)?null:t.cost
 const seen=rows.filter(r=>r.current!=null)
 const recorded=sum(seen.map(q=>q.actual))
 const actual=seen.length===rows.length?recorded:null
 const byGroup=groups.flatMap(group=>{
    const items=rows.filter(r=>r.line.group===group)
    if(!items.length)return []
    const plan=sum(items.map(q=>q.expected)),cost=sum(items.map(q=>q.actual))
    const expected=group==='Stock'?sum([plan,t.waste]):plan
    return [{group,expected,actual:cost,delta:gap(cost,expected),
      count:items.length,open:items.filter(q=>!q.current).length}]
 })
 const labor=rows.filter(r=>usesHours(r.line))
 const plannedHours=sum(labor.map(r=>r.line.qty)),hours=sum(labor.map(r=>r.qty))
 const actualHours=sum(labor.map(r=>r.qty??0))
 return {job,setup,e,rows,seen,journal,byGroup,estimate,partial:t.cost,unpriced:t.unpriced.length,
    actual,recorded,delta:gap(actual,estimate),waste:t.waste,plannedHours,hours,actualHours,
    unrecorded:rows.length-seen.length,hoursDelta:gap(hours,plannedHours),openLabor:labor.filter(r=>r.qty==null).length,
    amountChange:sum(rows.map(r=>r.amountChange)),rateChange:sum(rows.map(r=>r.rateChange))}
}
export type JobAmounts=ReturnType<typeof jobAmounts>
export const costIdentity=(l:CostLine)=>[l.group,l.unit,l.custom?'custom':l.key,rateMatch(l)].join('|')
export function canCompare(a:Estimate,b:Estimate){
 if(a.money!==b.money)return 'Different currencies'
 if(a.scope!==b.scope)return 'Different quote scopes'
 if(a.stock!==b.stock)return 'Different stock accounting'
 return ''
}
function indexRows(a:JobAmounts,b:JobAmounts,side:string){
 const counts=(items:UsageRow[])=>{
   const result=new Map<string,number>()
   for(const r of items){
     const id=costIdentity(r.line)
     result.set(id,(result.get(id)??0)+1)
   }
   return result
 }
 const own=counts(a.rows),other=counts(b.rows)
 return new Map(a.rows.map((r,i)=>{
    const id=costIdentity(r.line)
    // A repeated custom description cannot safely be paired by list order.
    const ambiguous=own.get(id)!>1||(other.get(id)??0)>1
    return [ambiguous?side+'#'+i:id,{r,ambiguous}] as const
 }))
}
export function compareJobs(active:JobAmounts,previous:JobAmounts){
 const issue=canCompare(active.e,previous.e)
 if(issue)throw Error(issue)
 const a=indexRows(active,previous,'first'),b=indexRows(previous,active,'second')
 const rows=[...new Set([...a.keys(),...b.keys()])].map(id=>{
    const item=a.get(id)?.r,before=b.get(id)?.r,l=(item??before)!.line
    const status=(a.get(id)??b.get(id))!.ambiguous?'Repeated item':item&&before?'Matched':item?'Current only':'Previous only'
    return {id,item,before,l,status,delta:gap(item?.actual??null,before?.actual??null),qtyDelta:gap(item?.qty??null,before?.qty??null)}
 })
 return {rows,cost:gap(active.actual,previous.actual),time:gap(active.hours,previous.hours),variance:gap(active.delta,previous.delta)}
}

const money=(n:number|null|undefined)=>n==null?null:n/100
const units=(n:number|null|undefined)=>n==null?null:n/1000
const header=['Job','Setup','Drawing','Revision','Estimate date','Pinned at','Currency','Scope','Stock accounting']
const about=({job,setup,e}:JobAmounts)=>[job.ref,job.editions.findIndex(s=>s.key===setup.key)+1,e.name,e.revision,e.date,setup.pricedAt??setup.at,e.money,e.scope,e.stock]
const itemHeader=['Group','Item','Reference','Unit','Line key','Specification']
const detail=(l:CostLine)=>[l.group,l.label,l.ref,l.unit,l.key,rateMatch(l)]
export function costReport(a:JobAmounts){
 const data=about(a)
 const rows=a.rows.map(r=>[...data,...detail(r.line),r.current?'Recorded':'Open',units(r.line.qty),units(r.qty),units(r.qtyDelta),
   money(r.line.rate),money(r.rate),money(r.expected),money(r.actual),money(r.variance),money(r.amountChange),money(r.rateChange),
   r.current?.planned?'Planned':r.rate!=null?'Entered':'',r.current?.at,r.current?.source,r.current?.note,r.line.source])
 if(a.e.waste)rows.push([...data,'Stock','Stock allowance','','','','','Allowance',null,null,null,null,null,money(a.waste),0,
   a.waste!=null?-a.waste/100:null,null,null,'','','','',''])
 rows.push([...data,'','Setup total','','','','',a.unrecorded+' open',null,null,null,null,null,money(a.estimate),money(a.actual),money(a.delta),money(a.amountChange),money(a.rateChange),'','','','',''])
 rows.push([...data,'','Labor hours','','h','','',a.openLabor+' open',units(a.plannedHours),units(a.hours),units(a.hoursDelta),null,null,null,null,null,null,null,'','','','',''])
 return csv({title:'Job costs (private)',columns:[...header,...itemHeader,'Status','Planned quantity','Recorded quantity','Quantity change',
   'Planned rate','Recorded rate','Planned cost','Actual cost','Actual minus plan','Quantity effect','Rate effect','Rate basis','Recorded at','Source','Note','Planned source'],rows})
}
export function usageHistory(a:JobAmounts){
 const data=about(a),lines=new Map(a.rows.map(q=>[q.line.key,q.line]))
 return csv({title:'Cost history (private)',columns:[...header,...itemHeader,'Entry','Recorded at','Action','Total quantity','Rate','Rate basis','Extended cost','Source','Note'],
   rows:a.journal.map((r,i)=>{
     const l=lines.get(r.line)!
     return [...data,...detail(l),i+1,r.at,r.qty==null?'Clear':'Set',units(r.qty),money(r.rate),r.planned?'Planned':r.rate!=null?'Entered':'',
       money(usageRow(l,r).actual),r.source,r.note]
   })})
}
export function comparisonReport(a:JobAmounts,b:JobAmounts){
 const d=compareJobs(a,b)
 const data=[...about(a),...about(b)]
 const rows=d.rows.map(r=>[...data,...detail(r.l),r.status,r.item?'Yes':'',r.before?'Yes':'',units(r.item?.qty),units(r.before?.qty),
    units(r.qtyDelta),money(r.item?.actual),money(r.before?.actual),money(r.delta),r.item?.current?.source,r.before?.current?.source])
 rows.push([...data,'','Setup total','','','','','All items','','',null,null,null,money(a.actual),money(b.actual),money(d.cost),'',''])
 rows.push([...data,'','Labor hours','','h','','','All labor','','',units(a.hours),units(b.hours),units(d.time),null,null,null,'',''])
 return csv({title:'Job comparison (private)',columns:[...header, ...header.map(c=>'Reference '+c),...itemHeader,'Match','In job','In reference',
    'Quantity','Reference quantity','Quantity difference','Cost','Reference cost','Cost difference','Source','Reference source'],rows})
}
