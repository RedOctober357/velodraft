import {rpc} from '../bridge'
import type {Studio} from '../studio'
import spec from '../../src/feedback-options.json'
export {spec}
export type Context={area:string,tool:string,end:string,units:string,scale:number}
export type Content={kind:string,sender?:string,note:string,expected:string,context:Context|null,priority:boolean,ai:boolean,version:string,image:string|null}
export type Report={id:string,sender?:string,created:number,updated:number,state:string,kind:string,version:string,rev:number,priority:boolean,ai:boolean,area:string,picture:boolean,
 removed?:number|null,release?:string|null,history?:{at:number,state:string,release?:string|null}[],issue?:number|null,duplicate?:string|null,
 trackerPending?:boolean,preview?:string,imported?:boolean,pending?:boolean,sent?:boolean,unread?:boolean}
export type Entry={payload:Content,report:Report}
export type Index={cloud?:boolean,items:Report[],skipped:number,alerts:boolean,owner:boolean}
export type Lease={ticket:string,expires:number,ids:string[]}
export const code=(id:string)=>'VD-'+id.slice(0,10).toUpperCase()
export const version=(s:string)=>s.startsWith('1.0.0-rc.')?'RC'+s.slice(9):s
export const when=(n:number)=>new Date(n).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
export const place=(c:Context|null)=>c?[c.area,c.tool,c.end?'End '+c.end:'',c.units,c.scale+'% display'].filter(Boolean).join(' · '):'No screen details'
export function context(v:Studio):Context{
 let area:string=v.page,tool:string='Other',end=''
 const tubes:Record<string,string>={tt:'Top tube',dt:'Down tube',ht:'Head tube',st:'Seat tube',cs:'Chainstay',ss:'Seatstay',fb:'Fork blade'}
 if(area==='Design'||area==='Fit')tool=v.view==='spatial'?'3D view':v.panel
 // Keep the existing feedback service's stable area and tool identifiers.
 if(area==='Frame Bags'){area='Design';tool='Parts'}
 if(area==='Tandem'||area==='Size run'){area='Design';tool='Geometry'}
 if(area==='As built')area='Fixture'
 if(tool==='Dropouts'||tool==='Yokes')tool='Hardware'
 if(area==='Notching'){
  const panel=document.querySelector<HTMLElement>('.notching[data-feedback-tube]')
  tool=tubes[(panel?.dataset.feedbackTube||v.notch).replace(/L$/,'')]??'Mill setup'
  const shown=panel?.dataset.feedbackEnd
  if(!v.modal&&(shown==='A'||shown==='B'))end=shown
 }
 if(area==='Stays')tool=tubes[v.stay.replace(/L$/,'')]??'Other'
 if(area==='Fixture')tool='Jig setup'
 if(v.modal){
  const dialog:Partial<Record<NonNullable<Studio['modal']>,[string,string]>>={
   new:['Projects','New bike'],export:['Print & export','Print packet'],print:['Print & export','Setup PDF'],updates:['Settings','Updates'],projects:['Projects','Other'],
   'recover-bends':['Stays','Bender'],finishPlan:['Design','Finish'],shortcuts:['Settings','Other'],
   settings:['Settings','Other'],help:['Help','Other'],share:['AI access','Other'],connectAI:['AI access','Other'],components:['AI access','Component review'],
   stemFit:['Design','Stem comparison'],lengths:['Design','Tube lengths'],hardwareFit:['Stays','Hardware'],dies:['Stays','Bender']
  }
  const pair=dialog[v.modal]
  if(pair){[area,tool]=pair;end=''}
 }
 // The UI can gain panels independently of the deployed feedback service.
 // Do not let a new view block local saves or leak custom panel names.
 if(!spec.areas.includes(area)){area='Design';tool='Other';end=''}
 if(!spec.tools.includes(tool))tool='Other'
 const ratio=Number.isFinite(devicePixelRatio)?devicePixelRatio:1
 return {area,tool,end,units:v.prefs.unit,scale:Math.max(25,Math.min(1000,Math.round(ratio*100)))}
}
// On the mill page both ends can be visible at once. Never infer the end
// from the last paper wrap selection. Only use a single intersected card.
export function millEnd(clip:DOMRect):string{
 const deck=document.querySelector('.notching .shopdeck')?.getBoundingClientRect()
 if(!deck)return ''
 const ends=new Set<string>()
 for(const card of document.querySelectorAll<HTMLElement>('.notching [data-feedback-setup]')){
  const box=card.getBoundingClientRect(),end=card.dataset.feedbackSetup
  const w=Math.min(box.right,deck.right,clip.right)-Math.max(box.left,deck.left,clip.left)
  const h=Math.min(box.bottom,deck.bottom,clip.bottom)-Math.max(box.top,deck.top,clip.top)
  if(w>1&&h>1&&(end==='A'||end==='B'))ends.add(end)
 }
 return ends.size===1?[...ends][0]:''
}
export const openFeedback=(mode:'new'|'inbox'='new')=>window.dispatchEvent(new CustomEvent('vd:feedback',{detail:mode}))
export const listLocal=()=>rpc<Index>('feedbackList')
export function defaultNote(v:Studio):Content{return {kind:'Bug',note:'',expected:'',context:context(v),version:v.state.version,priority:false,ai:false,image:null}}
export const recheck=(r:Report)=>!r.removed&&['Released','Fixed','Verified','Closed'].includes(r.state)
export function filterReports(items:Report[],q:string,status:string,area:string,priority:boolean){
 const lower=q.trim().toLowerCase()
 return items.filter(r=>(!priority||r.priority)&&(!status||r.state===status||status==='open'&&!['Closed','Released','Duplicate'].includes(r.state))&&(!area||r.area===area)&&[r.preview,r.sender,r.kind,code(r.id),r.area,r.release,r.version,version(r.version),r.state,r.issue?'#'+r.issue:''].join(' ').toLowerCase().includes(lower))
 .sort((a,b)=>Number(b.priority)-Number(a.priority)||Number(!!b.unread)-Number(!!a.unread)||b.updated-a.updated)
}
