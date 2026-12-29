import type {Panel,Page,Prefs} from './types'

export const destinations={
  design:'Design',stays:'Stays',notching:'Notching',fixture:'Fixture',fit:'Fit',clearance:'Clearance',
  asBuilt:'As built',family:'Size run',tandem:'Tandem',
  suspension:'Suspension',cables:'Cable routing',fork:'Fork builder',bags:'Frame Bags',overview:'Overview'
} as const satisfies Record<string,Page>
export const panels={geo:'Geometry',frame:'Tubes',dropouts:'Dropouts',yokes:'Yokes',wheels:'Wheels',parts:'Parts',finish:'Finish',drawing:'Drawing',library:'Library'} as const satisfies Record<string,Panel>
export const keyGroups={
  Drawing:{zoom:'Fit drawing',dims:'Dimensions',grid:'Grid',measure:'Measure point to point',pan:'Pan',spatial:'Inspect frame in 3D'},
  Pages:{...destinations,design:'Design workspace',fit:'Rider fit'},
  Inspectors:{...panels,frame:'Frame tubes',parts:'Components'}
}
export const names={...keyGroups.Drawing,...keyGroups.Pages,...keyGroups.Inspectors}
export type Action=keyof typeof names
export type Keys=Partial<Record<Action,string>>
const actions=Object.keys(names) as Action[]
export const defaults:Keys={zoom:'F',dims:'D',grid:'G',measure:'M',design:'1',stays:'2',notching:'3',fixture:'4',fit:'5',clearance:'6',suspension:'7',cables:'8',fork:'9'}
const valid=/^(?:[1-9A-Z]|Shift\+[A-Z])$/
export function shortcuts(saved?:Keys){
 const ordered:Keys={},used=new Set<string>()
 // Reserve explicit bindings first. A preference saved by an older version
 // wins over a newly introduced default. Unknown commands are ignored.
 for(const source of [saved,defaults]){
  for(const key of actions){
    const value=source?.[key]
    if(key in ordered||typeof value!=='string'||(value!==''&&(!valid.test(value)||used.has(value))))continue
    ordered[key]=value;used.add(value)
  }
 }
 return ordered
}
export function keyPress(e:Pick<KeyboardEvent,'ctrlKey'|'metaKey'|'altKey'|'shiftKey'|'key'>){
 if(e.ctrlKey||e.metaKey||e.altKey)return ''
 const combo=(e.shiftKey?'Shift+':'')+e.key.toUpperCase()
 return valid.test(combo)?combo:''
}
export function match(keys:Keys,combo:string){
 return combo?actions.find(k=>keys[k]===combo):undefined
}
export function bind(keys:Keys,action:Action,value:string){
 const conflict=match(keys,value)
 if(conflict&&conflict!==action)throw Error('Already used by '+names[conflict]+'. Clear or change it first.')
 if(value&&!valid.test(value))throw Error('Press A–Z, 1–9 or Shift with a letter.')
 return {...keys,[action]:value}
}
export function hint(prefs:Prefs,key:Action,label:string){
 const value=shortcuts(prefs.shortcuts)[key]
 return value?label+' ('+value+')':label
}
