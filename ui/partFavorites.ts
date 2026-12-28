import type {Prefs,Choices,Preset} from './types'
import type {LibraryRow} from './presets'
export type Favorites={starred:string[],recent:string[]}
export const validList=(value:unknown)=>Array.isArray(value)?Array.from(new Set(value.filter(k=>typeof k==='string'&&k.length<800))) as string[]:[]
export function lists(prefs:Prefs):Favorites{
 return {starred:validList(prefs.componentLists?.starred),recent:validList(prefs.componentLists?.recent).slice(0,40)}
}
export function presetKey(category:keyof Choices,id:string){return 'preset/'+(category==='wheel'?'front':category)+'/'+id}
export function rowKey(q:LibraryRow){
 // A saved part may change array position when a different item is removed.
 // The library enforces a unique name within each custom category.
 if(q.type==='custom')return JSON.stringify(['custom',q.category,q.label])
 if(q.type==='template')return JSON.stringify(['template',q.label])
 return q.key
}
export function mark(l:Favorites,id:string):Favorites{
 return {...l,starred:l.starred.includes(id)?l.starred.filter(n=>n!==id):[id,...l.starred]}
}
export function used(l:Favorites,id:string):Favorites{
 return {...l,recent:[id,...l.recent.filter(n=>n!==id)].slice(0,40)}
}
export function arranged(list:Preset[],category:keyof Choices,l:Favorites){
 const map=new Map(list.map(p=>[presetKey(category,p.id),p]))
 const pick=(keys:string[],limit:number)=>{
   const result:Preset[]=[]
   for(const k of keys){
     const row=map.get(k)
     if(!row)continue
     map.delete(k);result.push(row)
     if(result.length===limit)break
   }
   return result
 }
 const favorite=pick(l.starred,Infinity),recent=pick(l.recent,4)
 return {favorite,recent,rest:[...map.values()]}
}
