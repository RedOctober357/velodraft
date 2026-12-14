import {matching,type ScaleLog} from './bench'
import {csv} from './output/csv'
import {distribution} from './repeats'

export const instrument=(r:ScaleLog)=>r.scaleId?.trim()||''
export const finishMethod=(r:ScaleLog)=>r.process?.trim()||''
const key=(r:ScaleLog)=>JSON.stringify([r.serial.trim(),r.frame,instrument(r),r.items.slice().sort()])
export type FinishPair={a:ScaleLog,f:ScaleLog,diff:number}
export type FinishStatus={f:ScaleLog,a?:ScaleLog,issue:string,diff?:number}

// Book entries are newest first. Use the nearest earlier bare weigh-in with
// identical hardware on this scale. Never hunt for a lighter reading.
export function finishLog(history:ScaleLog[]):FinishStatus[]{
 const timeline=history.filter(r=>!r.retired&&r.stage!=='complete').reverse().sort((a,b)=>a.date.localeCompare(b.date))
 const ready=new Map<string,ScaleLog>()
 const rows:FinishStatus[]=[]
 for(const f of timeline){
    if(f.stage==='metal'){ready.set(key(f),f);continue}
    const a=ready.get(key(f))
    if(!a)rows.push({f,issue:'No earlier bare reading on this design, scale and hardware list.'})
    else if(!matching(a,f))rows.push({a,f,issue:'Finished weight below bare weight. Check the assembly.'})
    else rows.push({a,f,diff:f.grams-a.grams,issue:''})
 }
 return rows.reverse()
}
export function pairsFrom(list:FinishStatus[]):FinishPair[]{
 return list.flatMap(({a,f,diff})=>a&&diff!=null?[{a,f,diff}]:[])
}
export type FinishFilter={frame?:string,process?:string,scale?:string}
export function finishComparison(history:FinishStatus[],filter:FinishFilter){
 const seen=new Set<string>()
 const candidates=history.filter(({f})=>(filter.frame==null||f.frame===filter.frame)&&
   (filter.process==null||finishMethod(f)===filter.process)&&(filter.scale==null||instrument(f)===filter.scale))
 const latest=candidates.filter(({f})=>{
   const serial=f.serial.trim()
   if(seen.has(serial))return false
   seen.add(serial)
   return true
 })
 const pairs=pairsFrom(latest)
 const values=pairs.map(p=>p.diff).sort((a,b)=>a-b)
 const n=values.length,stats=n?distribution(values):null
 const median=n?(values[Math.floor(n/2)]+values[Math.floor((n-1)/2)])/2:null
 return {latest,pairs,stats,median,repeated:candidates.length-latest.length,unmatched:latest.length-pairs.length,
   scales:new Set(pairs.map(p=>instrument(p.f))),processes:new Set(pairs.map(p=>finishMethod(p.f)))}
}
export function finishCsv(list:FinishStatus[]){
 return csv({title:'Private finish comparison',columns:['Serial','Drawing','Revision','Design ID','Scale','Finish','Included hardware',
  'Bare date','Bare g','Finished date','Finished g','Finish gain g','Allowance when finished g','Gain minus allowance g','Status','Bare note','Finished note'],
  rows:list.map(({a,f,diff,issue})=>[f.serial,f.bike,f.revision,f.frame,instrument(f),finishMethod(f),f.items.join(', '),
   a?.date,a?.grams,f.date,f.grams,diff,f.allowance,diff!=null&&f.allowance!=null?diff-f.allowance:null,issue||'Matched',a?.note,f.note])})
}
export function scalesCsv(list:ScaleLog[]){
 return csv({title:'Private scale log',columns:['Serial','Drawing','Revision','Design ID','Scale','Finish','Date','Stage','Included hardware',
   'Estimated g','Actual g','Actual minus estimated g','Note','Retired'],
   rows:list.map(f=>[f.serial,f.bike,f.revision,f.frame,instrument(f),finishMethod(f),f.date,f.stage,f.items.join(', '),
     f.estimate,f.grams,f.grams-f.estimate,f.note,f.retired])})
}
