import type {WeightEstimate,WeightItem} from './types'
import {fmt} from './math'
export const weightText=(g:number)=>fmt(g/1000,2)+' kg / '+fmt(g/453.59237,2)+' lb'
export function weightGroups(w:WeightEstimate){
 const groups=new Map<string,{name:string,rows:WeightItem[],grams:number,frame:boolean}>()
 for(const r of w.items){
   const group=groups.get(r.group)??{name:r.group,rows:[],grams:0,frame:r.frame}
   group.rows.push(r)
   group.grams+=r.grams
   groups.set(r.group,group)
 }
 return [...groups.values()]
}
