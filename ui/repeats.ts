import {type BendLog,type Rig,badSample,lotOf,rigKey,stamp} from './bench'
import {csv} from './output/csv'

export const repeatMetrics={
 released:{label:'Released angle',u:'°',value:(r:BendLog)=>r.released},
 spring:{label:'Springback',u:'°',value:(r:BendLog)=>r.loaded-r.released},
 radius:{label:'Released CLR',u:' mm',value:(r:BendLog)=>r.radius},
 pointer:{label:'Mark − lead',u:' mm',value:(r:BendLog)=>r.pointer-r.lead}
}
export type RepeatMetric=keyof typeof repeatMetrics
export const metrics=Object.keys(repeatMetrics) as RepeatMetric[]
export function distribution(values:number[]){
 if(!values.length||!values.every(Number.isFinite))throw Error('Use finite measurements.')
 const n=values.length
 const min=values.reduce((a,b)=>a<b?a:b),max=values.reduce((a,b)=>a>b?a:b)
 const mean=values.reduce((a,b)=>a+b,0)/n
 // One reading shows position only. Zero spread requires actual repeats.
 const deviation=n>1?Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(n-1)):null
 return {values,n,min,max,mean,spread:n>1?max-min:null,deviation}
}
type Spread=ReturnType<typeof distribution>
export type Samples={lot:string,list:BendLog[],measures:Record<RepeatMetric,Spread>}
export type Setting={key:string,loaded:number,pointer:number,method:string,
 exact:BendLog[],lots:Samples[],repeated:number,checks:number}
const sameSetting=(r:BendLog)=>stamp([r.loaded,r.pointer,r.method.trim()])
export function repeatGroups(log:BendLog[],rig:Rig){
 const id=rigKey(rig),sets=new Map<string,BendLog[]>()
 const related=log.filter(r=>rigKey(r)===id)
 const valid=related.filter(r=>!r.retired&&!badSample(r)).sort((a,b)=>b.recorded.localeCompare(a.recorded))
 for(const s of valid){
   const key=sameSetting(s)
   const list=sets.get(key)
   if(list)list.push(s)
   else sets.set(key,[s])
 }
 const settings:Setting[]=[]
 for(const [key,exact] of sets){
   const {loaded,pointer,method}=exact[0]
   const groups=new Map<string,BendLog[]>()
   for(const s of exact){
     const lot=lotOf(s),rows=groups.get(lot)
     if(rows)rows.push(s)
     else groups.set(lot,[s])
   }
   const lots=[...groups.entries()].map(([lot,list])=>{
     const measures=Object.fromEntries(metrics.map(m=>[m,distribution(list.map(repeatMetrics[m].value))])) as Samples['measures']
     return {lot,list,measures}
   })
   const repeated=lots.filter(l=>l.list.length>1).length
   settings.push({key,exact,loaded,pointer,method:method.trim(),lots,repeated,checks:exact.filter(s=>s.check).length})
 }
 // Prefer a repeated test over a single observation when first opening the view.
 settings.sort((a,b)=>Number(b.repeated>0)-Number(a.repeated>0)||b.lots.length-a.lots.length||b.exact.length-a.exact.length)
 return {settings,related,valid,excluded:related.length-valid.length}
}
export function relativeMean(lot:Samples,reference:Samples|undefined,metric:RepeatMetric){
 if(!reference||!reference.lot||!lot.lot||reference.lot===lot.lot||reference.list.length<2||lot.list.length<2)return null
 if(sameSetting(lot.list[0])!==sameSetting(reference.list[0])||rigKey(lot.list[0])!==rigKey(reference.list[0]))return null
 return lot.measures[metric].mean-reference.measures[metric].mean
}
const columns=['Machine','Die ID','Groove','Nominal CLR mm','Material','Height mm','Width mm','Wall mm','Clock deg','From','Plane deg']
const configuration=(r:Rig)=>[r.machine,r.die,r.groove,r.nominal,r.material,r.height,r.width,r.wall,r.clock,r.from,r.plane]
export function repeatsCsv(setting:Setting,reference?:Samples){
 const s=setting,config=configuration(s.exact[0])
 return csv({title:'Private repeatability',columns:[...columns,'Method','Loaded deg','Pointer mm','Stock lot','Readings','Check readings',
  'Measure','Unit','Mean','Min','Max','Range','Sample SD','Reference lot','Mean minus reference'],
  rows:s.lots.flatMap(l=>metrics.map(m=>{
    const d=l.measures[m],meta=repeatMetrics[m],delta=relativeMean(l,reference,m)
    return [...config,s.method,s.loaded,s.pointer,l.lot,d.n,l.list.filter(r=>r.check).length,meta.label,meta.u.trim(),
       d.mean,d.min,d.max,d.spread,d.deviation,delta!=null?reference?.lot:null,delta]
  }))})
}
export function setupReadingsCsv(rows:BendLog[]){
 return csv({title:'Private setup observations',columns:[...columns,'Method','Loaded deg','Pointer mm','Stock lot','Date','Purpose',
    'Released deg','Springback deg','Released CLR mm','Measured lead mm','Mark minus lead mm','Status','Retired','Note','Recorded at'],
    rows:rows.map(r=>[...configuration(r),r.method,r.loaded,r.pointer,lotOf(r),r.date,r.check?'Check':'Fit',r.released,
       r.loaded-r.released,r.radius,r.lead,r.pointer-r.lead,r.retired?'Retired':badSample(r)?'Excluded':'Included',r.retired,r.note,r.recorded])})
}
