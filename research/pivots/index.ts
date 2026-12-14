// Sourced suspension bearing records. Dimensions describe the bearing envelope only.
import survey from './survey.json'
import races from './races.json'

export {races}
export type ExtendedRace=typeof races[number]
export const raceByCode=new Map(races.map(r=>[r.code,r]))
// Supplier examples and actual build counts must stay separate.
export const surveyedFamily=(code?:string|null)=>code&&raceByCode.has(code)?code.split('-')[0].replace(/^DR/,''):code

export {survey}
export type Bearing = typeof survey.bearings[number]
export type Inventory = typeof survey.groups[number]
export type Use = Inventory['uses'][number]
export const zones: Record<string,string> = {
  upper:'Upper link / rocker assembly', main:'Main pivot', lower:'Lower / switch link',
  rear:'Rear triangle', horst:'Horst pivot', coupler:'Timing links', shock:'Shock hardware',
  other:'Unassigned / grouped'
}
export const evidence: Record<string,string> = {
  part:'Enduro in parts list', model:'Enduro in model spec',
  platform:'Brand named by Enduro', listed:'No supplier confirmed'
}
export const kinds: Record<string,string> = {
  radial:'Radial', double:'Two rows', angular:'Angular contact', special:'Unequal widths',reference:'Size only'
}
export function dimensions(b:Bearing) {
  return `${b.id} × ${b.od} × ${b.width}${b.span===b.width?'':'/'+b.span}`
}
export const bearingByCode = new Map(survey.bearings.map(b=>[b.code,b]))
export const flatPresets = survey.bearings.filter(b=>b.width===b.span && b.kind!=='reference' && b.code!=='608')
export const title = (b:Bearing)=>b.variant.startsWith('DR ')?`DR ${b.code} ${b.variant.slice(3)}`:`${b.code} ${b.variant}`
export const areas = (g:Inventory,code:string)=>g.uses.filter(u=>u.code===code)
// A distinct list is a multiset of family codes only. Two frames may distribute
// that inventory across different joints, seals or brands. Keep the source rows.
export function population(groups:Inventory[], zone='') {
  const lists=new Set(groups.map(g=>{
    const tally=new Map<string,number>()
    for(const u of g.uses)if(!zone||u.zone===zone)tally.set(u.code,(tally.get(u.code)||0)+u.qty)
    return JSON.stringify([...tally].sort())
  }))
  return {builds:groups.reduce((n,g)=>n+g.frames.length,0),lists:lists.size,brands:new Set(groups.map(g=>g.brand)).size}
}
// One hit per configuration irrespective of how many times it uses a family.
// The denominator includes only inventories reporting the requested zone.
export function frequency(groups=survey.groups,zone='') {
  const eligible=groups.filter(g=>!zone||g.uses.some(u=>u.zone===zone))
  const rows=survey.bearings.map(b=>{
    const found=eligible.filter(g=>g.uses.some(u=>u.code===b.code&&(!zone||u.zone===zone)))
    return {b,groups:found,...population(found,zone)}
  }).filter(v=>v.builds>0).sort((a,b)=>b.builds-a.builds||b.brands-a.brands||a.b.code.localeCompare(b.b.code))
  return {rows,...population(eligible,zone)}
}
export const sample=frequency()
export const upper=frequency(survey.groups,'upper')
