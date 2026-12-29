import {zipSync,strToU8} from 'fflate'
import {activeIds,type Doc,type Solution} from './types'
import {rpc,solveDesign,errorText,fileName} from './bridge'
import {csv} from './output/csv'

export const dimensions=[
 ['reach','Reach'],['stack','Stack'],['seatCT','Seat C–T'],['chainstay','Chainstay'],
 ['drop','BB drop'],['headAngle','Head angle'],['seatAngle','Seat angle'],['saddleHeight','BB to saddle']
] as const
export const outputs=[['headLength','Head tube'],['topLength','Effective top'],['frontCenter','Front-center'],['wheelbase','Wheelbase'],['standover','Standover'],['trail','Trail']] as const
export type Key=typeof dimensions[number][0]
type Values=Record<Key,number>
export type Member={label:string,enabled:boolean,overrides:Partial<Values>}
export type Family={source:number,step:Values,rows:Member[]}
export type Sized={label:string,targets:Values,doc?:Doc,s?:Solution,holds:string[],warnings:string[]}
export const angle=(key:string)=>key.endsWith('Angle')
export const defaultFamily=(moving=false):Family=>({
 source:2,step:{reach:20,stack:10,seatCT:25,chainstay:moving?0:4,drop:0,headAngle:0,seatAngle:0,saddleHeight:25},
 rows:['XS','S','M','L','XL'].map(label=>({label,enabled:true,overrides:{}}))
})
// Recipes are drawing metadata. Only known numeric fields may reach a patch.
export function familyFrom(doc:Doc):Family{
 const f=doc.drawing.family,b=defaultFamily(!!doc.design.linkage)
 if(!f||!Array.isArray(f.rows)||f.rows.length!==5||!Number.isInteger(f.source)||!f.rows[f.source])return b
 const numbers=(x?:Partial<Values>)=>Object.fromEntries(dimensions.flatMap(([k])=>typeof x?.[k]==='number'&&Number.isFinite(x[k])&&Math.abs(x[k])<=20000?[[k,x[k]]]:[]))
 return {
   source:f.source,step:{...b.step,...numbers(f.step)},
   rows:b.rows.map((r,i)=>{
     const row=f.rows[i],label=row?.label
     return {label:typeof label==='string'?label.trim().slice(0,20):r.label,enabled:row?.enabled!==false,overrides:numbers(row?.overrides)}
   })
 }
}
export function sizeTargets(m:Solution['m'],f:Family,i:number){
 return Object.fromEntries(dimensions.map(([k])=>[k,i===f.source?m[k]:f.rows[i].overrides[k]??(m[k]+(i-f.source)*f.step[k])])) as Values
}
export async function solveSize(master:Doc,s:Solution,f:Family,i:number):Promise<Sized>{
 const {label}=f.rows[i],t=sizeTargets(s.m,f,i),plan:Sized={label,targets:t,holds:[],warnings:[]}
 if(!label||f.rows.some((r,j)=>i!==j&&r.enabled&&r.label.toLowerCase()===label.toLowerCase())){
   plan.holds.push('Give each included size a unique name.');return plan
 }
 try{
   const {setups,drawing,...base}=master,{family,...art}=drawing
   const active={...base,drawing:art,version:base.version===11?1:base.version} as Doc
   const name=master.name+' · '+label
   // Always start with the master. A failed or overridden size cannot
   // influence any other size, including the two neighboring sizes.
   const patch=i===f.source?{name}:{name,g:{
     frontMode:'stack',reach:t.reach,stack:t.stack,headAngle:t.headAngle,
     seatMode:'ct',seatLength:t.seatCT,seatAngle:t.seatAngle,
     rearMode:'length',chainstay:t.chainstay,seatOffset:s.m.seatOffset,
     bbMode:'drop',drop:t.drop,saddleMode:'polar',saddleHeight:t.saddleHeight
   }}
   const doc=await rpc<Doc>('update',{doc:active,patch})
   const solved=await solveDesign(doc)
   for(const [k,label] of dimensions){
     const n=solved.m[k]
     if(!Number.isFinite(n)||Math.abs(t[k]-n)>0.005)plan.holds.push(label+' was constrained by another setting. Review this size.')
   }
   for(const issue of solved.issues)(issue.level==='error'?plan.holds:plan.warnings).push(issue.text)
   return {...plan,doc,s:solved}
 }catch(e){plan.holds.push(errorText(e));return plan}
}
export const sizeReady=(item?:Sized):item is Sized&{doc:Doc,s:Solution}=>!!item?.doc&&!!item.s&&!item.holds.length
// The solver keeps inactive reference tubes for future edits. Never pass
// those through as physical lengths or show standover over an absent tube.
export function sizeMetric(item:Sized,key:string){
 if(!item.doc?.design.g.topPresent&&(key==='topLength'||key==='standover'))return
 return item.s?.m[key]
}
export function familyCsv(plans:Sized[]){
 const fields=[...dimensions,...outputs]
 const tubes=[['tt','Top tube'],['dt','Down tube'],['st','Seat tube'],['cs','Drive chainstay'],['csL','Brake chainstay'],['ss','Drive seatstay'],['ssL','Brake seatstay']]
 return csv({
   title:'Frame sizes',columns:['Size','Status',...fields.map(([k,n])=>n+(angle(k)?' (deg)':' (mm)')),...tubes.map(([,n])=>n+' blank (mm)'),'Review'],
   rows:plans.map(p=>{
     const active=sizeReady(p)?activeIds(p.doc.design,p.s):[]
     const blanks=tubes.map(([id])=>{
       const t=p.s?.tubes[id]
       return active.includes(id)&&t?.form_ok&&t.pattern_ok&&t.blank>0?t.blank:undefined
     })
     return [p.label,p.holds.length?'Held':p.warnings.length?'Review':'Solved',...fields.map(([k])=>sizeMetric(p,k)),...blanks,[...p.holds,...p.warnings].join(' | ')]
   })
 },3)
}
export function sizeZip(plans:Sized[]){
 const files:Record<string,Uint8Array>={'Dimensions.csv':strToU8(familyCsv(plans))}
 let bytes=0,n=0
 for(const plan of plans){
   if(!sizeReady(plan))continue
   const data=strToU8(JSON.stringify(plan.doc))
   bytes+=data.byteLength
   if(data.byteLength>48*1024*1024||bytes>80*1024*1024)throw Error('This run has large artwork or models. Save one size at a time.')
   files[String(++n).padStart(2,'0')+' - '+fileName(plan.doc.name.slice(-85))+'.velo']=data
 }
 if(!n)throw Error('Resolve a held size or include a solved one first.')
 return zipSync(files,{level:4})
}
