import type {Doc,Patch,G} from './types'
import groups from '../src/component_fields.json'

export type CustomPart={
 group:keyof typeof groups, category:string, name:string, partNumber:string,
 basis:'manufacturer'|'measured'|'estimate', source:string, notes:string, patch:Patch,
 checks:string[], omitted:string[]
}
export const references={manufacturer:'Manufacturer reference',measured:'Shop measurement',estimate:'Estimate'}
export function customTitle(doc:Doc,key:string){
 const c=doc.hardware.components?.[key]
 if(!c||typeof c.name!=='string')return ''
 const edited=Object.entries(c.patch?.g||{}).some(([k,n])=>JSON.stringify(doc.design.g[k as keyof G])!==JSON.stringify(n))||
   Object.entries(c.patch?.weights||{}).some(([k,n])=>doc.design.weights?.[k]!==n)
 return c.name+(edited?' · edited':'')
}
export function retained(part:CustomPart){
 return groups[part.group].g.split(' ').filter(k=>!Object.hasOwn(part.patch.g!,k)) as (keyof G)[]
}
export function componentChecks(part:CustomPart,doc:Doc){
 const out:string[]=[]
 if(part.group==='headset'){
   const dim=part.patch.g!
   const changed=(['upperBore','lowerBore','steerer','crownRace'] as const).some(k=>dim[k]!=null&&dim[k]!==doc.design.g[k])
   if(changed)out.push('Interface sizes change. Check both frame seats, steerer and crown race against this fork and head tube.')
 }
 return out
}
// Rebuild exclusively from scoped fields on the open drawing. Never install the
// proposal's entire document, including any unrelated edits or drawing marks.
export async function applyComponent(doc:Doc,c:CustomPart,rpc:typeof import('./bridge').rpc){
 const info=groups[c.group]
 const g=c.patch?.g, weights=c.patch?.weights
 const text=[c.name,c.source,c.category,c.notes,c.partNumber]
 if(!Object.hasOwn(groups,c.group)||!Object.hasOwn(references,c.basis)||c.category!==info.category||
    text.some(v=>typeof v!=='string')||!c.name.trim()||!c.source.trim()||!g||
    !Object.keys(g).length||Object.keys(c.patch).some(k=>k!=='g'&&k!=='weights')||
    Object.entries(g).some(([k,v])=>k==='headset'?c.group!=='headset'||v!==c.name:
      !info.g.split(' ').includes(k)||v==null)||
    (weights&&Object.entries(weights).some(([k,n])=>k!==info.mass||typeof n!=='number'||!(n>0&&n<=100000))))throw Error('This part contains unsupported fields. Request a new preview.')
 const next=await rpc<Doc>('update',{doc,patch:c.patch})
 next.hardware={...next.hardware,components:{...doc.hardware.components,[c.group]:c}}
 return next
}
