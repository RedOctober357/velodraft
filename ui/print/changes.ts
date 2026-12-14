// A packet reference contains hashes of the actual sheet artwork, plus the
// inputs to each matching tracer. It carries no source file or design data.
import type {Doc} from '../types'
import {Sheet,C,head,foot,note,table,newSheet,pageMargin,PrintCtx} from './draft'
import {pageRange} from './bench'
import {packDefault,sectionDefaults,PackKey,PackOptions} from './packet'
import {tubeLabel,Print} from '../types'
import {scopes} from './bench'
export type PacketLayout={scope:string,sections:PackKey[],byTube:boolean,longWraps:boolean,paper:Print['paper'],margin:number,overlap:number}
const names=Object.keys(sectionDefaults) as PackKey[]
export function packetLayout(p:PackOptions,print:Print):PacketLayout{
 const opts={...packDefault,...p}
 return {scope:opts.scope,sections:names.filter(k=>opts[k]),byTube:opts.byTube,longWraps:opts.longWraps,paper:print.paper,margin:print.margin,overlap:print.overlap}
}
function checkLayout(t:PacketLayout){
 const within=(v:number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max
 return t&&Object.keys(t).length===7&&typeof t.scope==='string'&&(Object.hasOwn(scopes,t.scope)||Object.hasOwn(tubeLabel,t.scope))&&
   Array.isArray(t.sections)&&t.sections.length>0&&t.sections.length<=names.length&&t.sections.every(k=>names.includes(k))&&
   new Set(t.sections).size===t.sections.length&&typeof t.byTube==='boolean'&&typeof t.longWraps==='boolean'&&
   ['Letter','A4','A3','Tabloid','Roll'].includes(t.paper)&&within(t.margin,5,22)&&within(t.overlap,6,30)
}
// Only previously validated presentation options are copied across. In
// particular, a file can never overwrite a die, jig or model dimension.
export function copyLayout(t:PacketLayout){
 if(!checkLayout(t))throw Error('Check the packet selection.')
 const {scope,byTube,longWraps,paper,margin,overlap}=t
 const pack:PackOptions={scope,byTube,longWraps}
 for(const k of names)pack[k]=t.sections.includes(k)
 return {pack,print:{paper,margin,overlap}}
}
export type PacketRecord={
 version:1,name:string,revision:string,scope:string,at:number,sheets:string[],
 id:string,pages:number,mode:'full'|'update',layout?:PacketLayout
}
export type PacketProof={record:PacketRecord,pages:Sheet[]}
export type PageAction='New'|'Replace'|'Set'|'Reference'|'Keep'
export type RevisionPlan={
 actions:PageAction[],removed:number,changed:number,kept:number,reprint:number,updated:boolean,
 differentName:boolean,reference:PacketRecord,proof:PacketProof,indexes:number
}
export const sheetCode=(hash:string)=>hash.substring(0,4).toUpperCase()+'-'+hash.substring(4,8).toUpperCase()
const encoder=new TextEncoder()
async function digest(data:unknown){
 const text=JSON.stringify(data)
 const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(text))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
const recordId=(data:Pick<PacketRecord,'sheets'|'name'|'revision'|'scope'|'layout'>)=>digest(['Velodraft packet · 1',data.name,data.revision,data.scope,data.layout,data.sheets])
const isHash=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
export function validRecord(value:unknown):value is PacketRecord{
 if(!value||typeof value!=='object')return false
 const v=value as PacketRecord
 return v.version===1&&(v.layout===undefined||checkLayout(v.layout))&&['full','update'].includes(v.mode)&&[v.name,v.revision,v.scope].every(s=>typeof s==='string'&&s.length<=340)&&
  Number.isSafeInteger(v.at)&&v.at>0&&v.at<8640000000000000&&isHash(v.id)&&Number.isSafeInteger(v.pages)&&v.pages>0&&v.pages<=6000&&
  Array.isArray(v.sheets)&&v.sheets.length>=2&&v.sheets.length<=5000&&v.sheets.every(isHash)&&
  (v.mode==='update'||v.pages===v.sheets.length)
}
export async function verifyRecord(input:unknown,count?:number){
 if(!validRecord(input)||count!==undefined&&input.pages!==count||await recordId(input)!==input.id)
   throw Error('This packet record is incomplete. Use an original full or update PDF from Velodraft.')
 return input
}
function cloneSheet(s:Sheet){
 return Object.assign(new Sheet(s.w,s.h,s.name),s,{items:[...s.items],links:[...s.links]})
}
function addCode(s:Sheet,code:string){
 const q=cloneSheet(s)
 const i=s.heading?.stamp
 if(i===undefined)throw Error('Missing title block for '+s.name+'.')
 const item=q.items[i]
 if(item.type!=='text')throw Error('Missing label for '+s.name+'.')
 // Leave room for long studio names. Use a fixed-width tag even if the
 // studio name must shrink. One-to-one geometry is never transformed.
 q.items[i]={...item,max:item.max-26}
 q.text(item.x+item.max-24,item.y,code,2.78,C.navy,'mono','start',24)
 return q
}
export async function packetProof(sheets:Sheet[],doc:Doc,scope='All tubes',layout?:PacketLayout):Promise<PacketProof>{
 if(sheets[0]?.name!=='Workshop packet'||sheets.length<2)throw Error('Select a full workshop packet first.')
 const drawings=new WeakMap<Sheet,Promise<string>>()
 const fingerprint=async(q:Sheet):Promise<string>=>{
   const items=[]
   for(let i=0;i<q.items.length;i++){
     const item=q.items[i]
     if(item.type==='group'){
       // Hash a nested drawing once, even when it spans dozens of tiles.
       let key=drawings.get(item.drawing)
       if(!key){key=fingerprint(item.drawing);drawings.set(item.drawing,key)}
       items.push({...item,drawing:await key})
     }else if(item.type==='text'&&i===q.heading?.revision){
       items.push({...item,value:doc.name})
     }else if(item.type==='text'&&q.guides&&i===q.items.length-1&&item.value.endsWith('   /   Rev '+doc.revision)){
       items.push({...item,value:item.value.slice(0,-('   /   Rev '+doc.revision).length)})
     }else items.push(item)
   }
   // Reversed tapers, split bores and contour changes can alter an STL
   // without changing a single rounded number on its placement sheet.
   const guides=q.guides?.map(({p,opt,hold})=>[p.guideId,p.stock,p.height,p.breadth,p.hi,p.lo,p.points,
     opt.body,opt.wall,opt.clearance,opt.split,hold])
   return digest(['sheet-1',q.w,q.h,q.name,q.tube,q.operation,q.tile,q.links,items,guides,...(q.armGuides?[q.armGuides]:[])])
 }
 const hashes=await Promise.all(sheets.map(fingerprint))
 const data={name:doc.name,revision:doc.revision,sheets:hashes,scope,layout}
 const record:PacketRecord={...data,id:await recordId(data),at:Date.now(),version:1,pages:sheets.length,mode:'full'}
 // The cover identifies the whole packet, even if its drawing is unchanged.
 const pages=sheets.map((s,i)=>addCode(s,sheetCode(i?hashes[i]:record.id)))
 return {record,pages}
}

// A physical binder uses fixed page positions. A sheet which moved, or
// whose destinations moved, is a replacement even when geometry matches.
const family=(q:Sheet)=>q.tile||q.scaleLabel.startsWith('1:1')?[q.operation||q.section,q.tube].join('/'):undefined
export async function revisionPlan(ctx:PrintCtx,ref:PacketRecord,now:PacketProof):Promise<RevisionPlan>{
 await verifyRecord(ref)
 const {record,pages}=now,removed=Math.max(0,ref.sheets.length-pages.length)
 const differentName=ref.name!==record.name
 const actions:PageAction[]=record.sheets.map((s,i)=>i>=ref.sheets.length?'New':differentName||s!==ref.sheets[i]?'Replace':'Keep')
 const changed=actions.filter(a=>a!=='Keep').length
 const updated=changed>0||removed>0||record.id!==ref.id
 const sets=new Set(pages.map((q,i)=>actions[i]==='Keep'?undefined:family(q)).filter(Boolean))
 if(updated)for(let i=0;i<pages.length;i++){
   const q=pages[i]
   if(actions[i]!=='Keep')continue
   if(i===0){actions[i]='Replace';continue}
   if(q.name==='Bench checklist'||q.section==='Review before use'||q.section==='Printer check'&&sets.size)actions[i]='Reference'
   else if(sets.has(family(q)))actions[i]='Set'
 }
 const kept=actions.filter(k=>k==='Keep').length,reprint=pages.length-kept
 const summary={actions,removed,changed,kept,reprint,updated,differentName,reference:ref}
 if(!updated)return {...summary,proof:{record,pages:[]},indexes:0}
 const m=pageMargin(ctx),w=pages[0].w-m*2
 const rowH=7.25
 const per=Math.floor((pages[0].h-2*m-26-20-38)/rowH)-1
 const indexes=Math.ceil(pages.length/per)
 const dest=new Map<number,number>()
 for(const [i,a] of actions.entries())if(a!=='Keep')dest.set(i,indexes+dest.size)
 const output:Sheet[]=[]
 for(let k=0;k<indexes;k++){
   const start=k*per,end=Math.min(start+per,pages.length)
   const q=newSheet(ctx,'Replacement list · '+pageRange(start+1,end))
   const old='Rev '+ref.revision+' · '+sheetCode(ref.id)
   const current='Rev '+record.revision+' · '+sheetCode(record.id)
   const y=head(q,ctx,'Replacement list',ref.name+'   /   '+old+'   →   '+current+'     /     Match the short code above the title on each sheet.','List '+(k+1)+' of '+indexes)
   const stats=[[reprint,'Insert or replace'],[kept,'Keep if codes match'],[removed,'Remove from end'],[pages.length,'Final set']]
   stats.forEach(([v,label],j)=>{
     const x=m+w*j/4
     q.fill(x,y,w/4-.6,16,C.sheet)
     q.text(x+2,y+5,label,2.98,C.muted,'plain','start',w/4-4)
     q.text(x+2,y+12.5,v,4.7,C.navy,'bold')
   })
   const tableY=y+19
   const rows=pages.slice(start,end).map((q,j)=>{
     const i=start+j
     const link=dest.get(i)
     return [String(i+1),q.name,sheetCode(i?record.sheets[i]:record.id),actions[i],link==null?'—':String(link+1)]
   })
   table(q,m,tableY,w,[['Binder',16],['Sheet',-91],['Code',25],['Action',-27],['PDF page',22]],rows,{h:rowH,accent:[4],size:3.06})
   for(let i=start;i<end;i++)if(dest.has(i))q.links.push({rect:{x:m,y:tableY+(i-start+1)*rowH,w,h:rowH},index:dest.get(i)!,title:'Insert p. '+(i+1)+' · '+pages[i].name})
   const discard=removed?'Remove old pages '+pageRange(pages.length+1,ref.sheets.length)+'. ':''
   note(q,{x:m,y:q.h-m-36,w,h:25},'File by binder number    /    '+(indexes===1?'One list page':indexes+' list pages')+' plus '+reprint+' sheets',[
    discard+'Replace the listed slots. Keep an earlier sheet only if its code matches. Discard superseded sheets.',
    'Set means the whole template stays together. Reference includes updated covers, checks and printer gauges.',
    'Start with the reference set shown above. Check all holds, match IDs and measure both axes on 1:1 pages.'
   ],!!removed||!!pages[0].review?.holds)
   foot(q,ctx,'Update list   /   '+sheetCode(record.id)+'   /   Print at actual size   /   Keep this list with the current revision')
   q.section='Replacement list'
   output.push(q)
 }
 for(const [i] of dest){
   const q=cloneSheet(pages[i])
   q.binderPage=i+1
   // Only link to pages present in this file. Header links jump to the
   // corresponding row of the insert list. Binder labels stay unchanged.
   q.links=q.links.flatMap(l=>{
     const index=l.index===0?Math.floor(i/per):dest.get(l.index)
     return index==null?[]:[{...l,index,title:l.index===0?'Replacement list':l.title}]
   })
   if(i===0)q.links.push({rect:{x:m,y:m,w,h:13},index:0,title:'Replacement list'})
   q.section=q.section||'Updated sheets'
   output.push(q)
 }
 return {...summary,indexes,proof:{record:{...record,mode:'update',pages:output.length},pages:output}}
}