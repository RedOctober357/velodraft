import type {Doc,Patch,Prefs} from './types'
import type {PartModel} from './partModels'
import {placeModel} from './partModels'
import {rpc} from './bridge'
import {transplant} from './presets'
export type Reference={key:string,count:number}
const matches=(group:string,p:PartModel)=>group==='Stay set'||(p.mount==='yoke'?group==='Chainstay yoke':group==='Dropout pair')
export const modelSet=(doc:Doc|undefined,group:string)=>doc?.drawing.models?.filter(p=>matches(group,p))||[]
export async function keepModels(models:PartModel[]){
 return models.length?rpc<Reference>('keepHardware',{models}):undefined
}
// The local index only stores a short key. A choice to include the model
// in a new bicycle is explicit every time. The original STEP stays local.
export async function saveParts(prefs:Prefs,parts:Prefs['parts'],pref:(p:Partial<Prefs>)=>void,old?:Reference){
 if(old){
    await rpc('prefs',{prefs:{...prefs,parts}})
 }
 pref({parts})
 if(old&&!parts.some(p=>p.reference?.key===old.key))await rpc('retireHardware',{key:old.key})
}
export async function transferPart(doc:Doc,category:string,patch?:Patch,from?:Reference|PartModel[]){
 const result=await rpc<Doc>('update',{doc,patch:transplant(doc,category,patch)})
 if(!from)return result
 const items=Array.isArray(from)?from:await rpc<PartModel[]>('readHardware',{key:from.key})
 if(items.some(p=>!matches(category,p)))throw Error('The saved model is for a different part. Use the dimensions only.')
 let models=result.drawing.models||[]
 for(const item of items)models=placeModel(models,item)
 return {...result,drawing:{...result.drawing,models}}
}
export const modelDelta=(a:Doc,b:Doc)=>{
 const left=a.drawing.models||[],right=b.drawing.models||[]
 if(left===right||left.length===right.length&&left.every((p,i)=>p.data===right[i].data&&p.mount===right[i].mount&&p.side===right[i].side&&p.x===right[i].x&&p.y===right[i].y&&p.z===right[i].z&&p.turn===right[i].turn&&p.flip===right[i].flip&&p.visible===right[i].visible))return []
 const list=(models:PartModel[])=>models.length?models.map(p=>p.mount+' · '+p.side).join(', '):'—'
 return [{name:'Hardware references',a:list(left),b:list(right)}]
}
