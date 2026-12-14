// Private rates are independent, dated observations. A proposal is recalculated
// for the current bill before any value is copied into a working estimate.
import {stamp,today,uid} from './bench'
import {type Category,type CostLine,type Estimate,costSummary,formatCost,quantity,scoped} from './cost'
import {csv} from './output/csv'

export type RateSource='estimate'|'actual'|'manual'
export type RateSample={
 key:string,match:string,at:string,date:string,group:Category,label:string,unit:string,money:string,
 ref:string,source:string,note:string,kind:RateSource,rate:number|null,hours:number|null,retired?:string
}
export type RateInput=Pick<RateSample,'rate'|'hours'|'source'>
export type RateChoice={line:string,sample:string,rate:boolean,time:boolean}
export const rateKinds={estimate:'Estimate',actual:'Actual',manual:'Entered'}
export const usesHours=(l:Pick<CostLine,'group'|'unit'>)=>l.group==='Labor'&&l.unit==='h'
const clean=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ')
// A part carries a specification stamp. A custom expense has no CAD spec,
// so the user must match its description, category and unit deliberately.
export function rateMatch(l:CostLine){
 return stamp(['rates-v1',l.group,l.unit,l.custom?['custom',clean(l.label)]:l.match??['standard',l.identity]])
}
export function matchesRate(l:CostLine,r:RateSample,money:string){
 return r.money===money&&r.unit===l.unit&&r.group===l.group&&rateMatch(l)===r.match
}
export const dateValid=(date:string)=>{
 const time=Date.parse(date+'T00:00:00Z')
 return /^\d{4}-\d{2}-\d{2}$/.test(date)&&date>='1900-01-01'&&Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===date
}
export const ageInDays=(r:RateSample,asOf=today())=>Math.round((Date.parse(asOf)-Date.parse(r.date))/86400000)
export const newestFirst=(a:RateSample,b:RateSample)=>b.date.localeCompare(a.date)||b.at.localeCompare(a.at)
export const rateIndexKey=(l:Pick<RateSample,'match'|'money'|'group'|'unit'>)=>[l.money,l.group,l.unit,l.match].join('|')
export const priceKey=(l:CostLine,money:string)=>rateIndexKey({...l,money,match:rateMatch(l)})
export function rateIndex(rates:RateSample[],money:string,asOf=today()){
 const index=new Map<string,RateSample[]>()
 for(const row of rates){
    if(row.retired||row.date>asOf||row.money!==money)continue
    const key=rateIndexKey(row)
    const values=index.get(key)
    if(values)values.push(row)
    else index.set(key,[row])
 }
 for(const list of index.values())list.sort(newestFirst)
 return (line:CostLine)=>index.get(priceKey(line,money))??[]
}
export function ratesFor(row:CostLine,rates:RateSample[],money:string,asOf=today()){
 return rateIndex(rates,money,asOf)(row)
}
export function initialValues(l:CostLine,kind:RateSource):RateInput{
 if(kind==='manual')return {rate:null,hours:null,source:l.source}
 const actual=kind==='actual'
 // A missing receipt should not be presented as the paid rate.
 return {rate:actual?l.actualRate:l.rate,hours:usesHours(l)?actual?l.actualQty:l.qty||null:null,source:l.source}
}
export function sampleKey(p:RateSample){
 return stamp([p.group,p.match,p.date,p.unit,p.money,p.rate,p.hours,clean(p.source),clean(p.note)])
}
const amount=(n:number|null)=>n==null||Number.isSafeInteger(n)&&n>=0&&n<=1e9
export function makeSample(l:CostLine,money:string,date:string,kind:RateSource,input:RateInput,note:string):RateSample{
 if(!dateValid(date))throw Error('Enter a valid date for this rate.')
 if(!l.label.trim()||!input.source.trim())throw Error('Enter an item and supplier or shop name.')
 if(input.rate==null&&input.hours==null)throw Error('Give a rate or a labor time.')
 if(!amount(input.rate)||!amount(input.hours)||input.hours!=null&&!usesHours(l))throw Error('Check rate units and operation time.')
 return {key:uid(),match:rateMatch(l),at:new Date().toISOString(),date,money,kind,label:l.label.trim(),group:l.group,unit:l.unit,ref:l.ref,
    rate:input.rate,hours:input.hours,source:input.source.trim(),note:note.trim()}
}
export function addSamples(old:RateSample[],rows:RateSample[]){
 const known=new Set(old.filter(q=>!q.retired).map(sampleKey))
 const fresh=rows.filter(p=>{
    const k=sampleKey(p)
    if(known.has(k))return false
    known.add(k)
    return true
 })
 return {samples:[...fresh,...old],added:fresh.length,skipped:rows.length-fresh.length}
}
// The estimate's rate is also the default for actual costs. Preserve that
// effective rate once a real quantity has been entered, even at zero cost.
export function keepActual(l:CostLine):Pick<CostLine,'actualRate'>{
 return {actualRate:l.actualQty==null?l.actualRate:l.actualRate??l.rate}
}
export function priceChange(l:CostLine,p:RateSample,rate:boolean,time:boolean){
 return {...l,...rate&&p.rate!=null?{...keepActual(l),rate:p.rate,source:p.source}:{},
   ...time&&usesHours(l)&&p.hours!=null?{qty:p.hours}:{}}
}
export function applyRates(e:Estimate,samples:RateSample[],choices:RateChoice[],asOf=today()){
 const available=new Map(samples.map(r=>[r.key,r]))
 const byLine=new Map(choices.map(c=>[c.line,c]))
 if(byLine.size!==choices.length)throw Error('Choose one rate record per item.')
 const active=new Set(scoped(e))
 let changed=0
 const rows=e.rows.map(l=>{
   const c=byLine.get(l.key)
   if(!c)return l
   const p=available.get(c.sample)
   if(!p||p.retired||!active.has(l)||!matchesRate(l,p,e.money)||p.date>asOf)
      throw Error('The chosen rate no longer matches this bill. Review it again.')
   if((!c.rate&&!c.time)||(c.time&&(!usesHours(l)||p.hours==null))||(c.rate&&p.rate==null))
      throw Error('This rate record is missing the chosen amounts.')
   changed++
   return priceChange(l,p,c.rate,c.time)
 })
 if(changed!==choices.length)throw Error('The bill changed. Review your rates.')
 const next={...e,rows}
 if(costSummary(next).overflow)throw Error('One or more values exceed the supported range.')
 return next
}
export function historyCsv(entries:RateSample[]){
 return csv({title:'Private supplier prices and times',columns:['Effective date','Item','Category','Description','Supplier or shop','Kind','Currency','Unit','Rate','Planned or recorded hours','Note','Retired','Recorded at'],
 rows:entries.map(r=>[r.date,r.label,r.group,r.ref,r.source,rateKinds[r.kind],r.money,r.unit,r.rate==null?null:formatCost(r.rate),r.hours==null?null:quantity(r.hours),r.note,r.retired??'',r.at])})
}
