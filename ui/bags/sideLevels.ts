import type {BagPlan,SideStation} from '../bagModel'
import {clamp,pt} from '../math'

export const maxLevels=12
export const step=.01
export const minDepth=.05
export type Edge='back'|'front'
const station=(level:number,back:number,front:number):SideStation=>({level,back,front})
export const profiles={
 uniform:[station(0,0,1),station(1,0,1)],
 taper:[station(0,.14,.76),station(1,0,1)],
 lid:[station(0,0,1),station(.72,0,1),station(1,0,.46)]
}
export type Profile=keyof typeof profiles|'custom'
export function profileName(rows:SideStation[]):Profile{
 return (Object.keys(profiles) as (keyof typeof profiles)[]).find(k=>{
   const a=profiles[k]
   return a.length===rows.length&&a.every((s,i)=>s.level===rows[i].level&&s.back===rows[i].back&&s.front===rows[i].front)
 })??'custom'
}
export const storedProfile=(rows?:SideStation[])=>rows&&profileName(rows)!=='uniform'?rows:undefined
export function profileBox(plan:BagPlan|undefined,width:number){
 const origin=plan?.poses?.[0]?.origin,outline=plan?.profile
 if(!origin||!outline?.length||!(width>0))return
 const ys=outline.map(p=>p.y),low=Math.min(...ys),height=Math.max(...ys)-low
 if(!(height>0))return
 const x=origin.x-width/2,y=origin.y+low
 return {width,height,at:(fraction:number,level:number)=>pt(x+width*fraction,y+height*level)}
}
export function levelRange(rows:SideStation[],i:number){
 return !i?[0,0]:i===rows.length-1?[1,1]:[rows[i-1].level+step,rows[i+1].level-step]
}
// Keep the opposite edge fixed and the two end heights anchored. Editing
// one dimension must not round any of the other normalized measurements.
export function movedLevel(rows:SideStation[],i:number,edge:Edge,position:number,level=rows[i].level){
 if(!Number.isFinite(position)||!Number.isFinite(level))return rows
 const row=rows[i],[low,high]=levelRange(rows,i)
 const value=edge==='back'?clamp(position,0,row.front-minDepth):clamp(position,Math.min(1,row.back+minDepth),1)
 const next={...row,[edge]:value,level:high<low?row.level:clamp(level,low,high)}
 if(Math.abs(row[edge]-next[edge])<1e-12&&Math.abs(row.level-next.level)<1e-12)return rows
 return rows.map((s,j)=>i===j?next:s)
}
// Split a neighboring interval by linear interpolation, leaving the
// silhouette unchanged. Prefer the interval immediately above the selection.
export function addLevel(rows:SideStation[],index:number){
 if(rows.length>=maxLevels)return
 const gaps=rows.slice(1).map((s,i)=>s.level-rows[i].level)
 const i=[index,index-1,gaps.indexOf(Math.max(...gaps))].find(j=>gaps[j]>=step*2-1e-10)
 if(i===undefined)return
 const a=rows[i],b=rows[i+1]
 const p=station((a.level+b.level)/2,(a.back+b.back)/2,(a.front+b.front)/2)
 return {rows:[...rows.slice(0,i+1),p,...rows.slice(i+1)],index:i+1}
}
