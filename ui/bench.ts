import type {Doc,Die,Prefs} from './types'

// Opaque record IDs. These deliberately carry no file paths or client names.
export const uid=():string=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
export const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}

// Stable across JSON key ordering, Rust float round trips and region settings.
// For detecting changes within one PC. Not a signature or a security check.
export function stamp(value:unknown){
 const sorted=JSON.stringify(value,(_,v)=>typeof v==='number'?Number(v.toPrecision(13)):v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)??''
 let a=2166136261,b=2654435761
 for(let i=0;i<sorted.length;i++){
   const c=sorted.charCodeAt(i)
   a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)
 }
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')
}
export const fileKey=(doc:Doc,path?:string)=>path?stamp(['file',path.toLowerCase().replaceAll('\\','/')]):stamp(['draft',doc.name,doc.revision])
export const frameKey=(doc:Doc)=>{
 const {weights,...design}=doc.design
 return stamp(design)
}
export type BendRange={low:number,high:number,clock:number,from:'A'|'B',plane:number,width:number,retired?:boolean}
export type Rig={
 machine:string,die:string,groove:string,nominal:number,material:string,height:number,width:number,wall:number,clock:number,from:'A'|'B',plane:number
}
export type BendLog=Rig&{
 key:string,date:string,loaded:number,released:number,radius:number,pointer:number,lead:number,method:string,note:string,
 check:boolean,retired?:string,recorded:string,lot?:string
}
export type Calibration={key:string,date:string,samples:string[],prior:Die,profile:Die,at:string}
export const inclusions=['Dropouts','Axles','Hanger','Cable fittings','Bottle bolts','Bearings','Collar','Link hardware','Shock']
export type ScaleLog={
 key:string,date:string,serial:string,bike:string,frame:string,revision:string,stage:'metal'|'finished'|'complete',grams:number,
 items:string[],note:string,retired?:string,estimate:number,scaleId?:string,process?:string,allowance?:number
}
export type Book={
 version:1,bends:BendLog[],scale:ScaleLog[],calibrations:Calibration[],
 rates?:import('./rateHistory').RateSample[]
 floor?:import('./floor/cards').FloorReading[],issued?:import('./floor/cards').Issued[],
 jobs?:import('./jobs').WorkOrder[],drafts?:import('./cost').Estimate[],quotes?:import('./cost').Quote[]
}
export const emptyBook:Book={version:1,bends:[],scale:[],calibrations:[]}
export const journal=(p:Prefs)=>p.book??emptyBook
export const rigKey=(r:Rig)=>stamp([r.machine.trim(),r.die,r.groove.trim(),r.nominal,r.material,r.height,r.width,r.wall,r.clock,r.from,r.plane%360])
const average=(v:number[])=>v.reduce((a,b)=>a+b,0)/v.length
const round=(n:number)=>Number(n.toFixed(6))
export const extent=(v:number[])=>[Math.min(...v),Math.max(...v)] as const

export function badSample(s:BendLog){
 if(lotOf(s).length>120||/[\u0000-\u001f\u007f-\u009f]/.test(s.lot??''))return 'Use a short lot number on one line.'
 if(!s.machine.trim()||!s.die||!s.groove.trim()||!s.date||!s.method.trim()||!s.material.trim()||s.material==='Any')return 'Include the machine, tool, groove, date, material and measurement method.'
 if(![s.height,s.width,s.wall,s.radius,s.nominal,s.loaded,s.released,s.lead,s.pointer,s.plane].every(Number.isFinite)||
   Math.min(s.height,s.width)<=s.wall*2||s.wall<=0||Math.max(s.height,s.width)>=2*s.radius||s.lead<0||s.pointer<0||
   s.loaded<=0||s.loaded>=180||s.released<=0||s.released>=180||Math.abs(s.pointer-s.lead)>300)return 'Check the tube section, measured radius, angles and pointer distances.'
 return ''
}
export const lotOf=(s:Pick<BendLog,'lot'>)=>s.lot?.trim()??''
export const fitGroup=(s:Pick<BendLog,'lot'|'method'>)=>JSON.stringify([lotOf(s),s.method.trim()])
export function fitRig(observations:BendLog[],r:Rig,scope?:Pick<BendLog,'lot'|'method'>){
 const key=rigKey(r),group=scope?fitGroup(scope):undefined
 const related=observations.filter(o=>!o.retired&&rigKey(o)===key&&(group==null||fitGroup(o)===group))
 // Never pool a different tube lot or measurement method in a correction.
 if(!scope&&new Set(related.map(fitGroup)).size>1)return
 const training=related.filter(o=>!o.check)
 if(training.length<2)return
 const angles=training.map(o=>o.released),[low,high]=extent(angles)
 const origin=average(angles),mean=average(training.map(o=>o.loaded))
 const centered=training.map(o=>o.released-origin)
 const xx=centered.reduce((s,x)=>s+x*x,0)
 // Repeats at one setting estimate an offset only. Never extrapolate it.
 const gain=high-low>=1&&xx>1e-9?centered.reduce((s,x,i)=>s+x*(training[i].loaded-mean),0)/xx:1
 const comp=round(mean-gain*origin),percent=round((gain-1)*100)
 const radius=round(average(training.map(o=>o.radius)))
 const adjust=round(average(training.map(o=>o.pointer-o.lead)))
 const error=comp< -30||comp>30||percent< -50||percent>80||Math.abs(adjust)>300?'Fit exceeds the correction range. Check your readings.':''
 const predict=(turn:number)=>turn*(1+percent/100)+comp
 const deviations=training.map(s=>Math.abs(predict(s.released)-s.loaded))
 const latest=training.map(s=>s.recorded).sort().at(-1)!
 const lastDate=training.map(s=>s.date).sort().at(-1)!
 const test=related.filter(s=>s.check&&s.recorded>latest&&s.date>=lastDate&&s.released>=low-1e-5&&s.released<=high+1e-5)
   .sort((a,b)=>b.recorded.localeCompare(a.recorded))[0]
 return {training,low,high,percent,comp,adjust,radius,error,predict,test,max:Math.max(...deviations),
   prediction:test?{turn:(test.loaded-comp)/(1+percent/100),lead:test.pointer-adjust,radius}:undefined}
}
export function correction(die:Die,r:Rig,fit:NonNullable<ReturnType<typeof fitRig>>,key:string):Die{
 const {low,high,percent,comp,adjust,radius}=fit
 return {id:key,name:(die.name.slice(0,24)+' · '+today()+' · '+key.slice(-4)),material:r.material,radius,diameter:r.height,
    before:die.before,after:die.after,limit:die.limit,wall:r.wall,percent,comp,adjust,
    window:{low,high,clock:r.clock,from:r.from,plane:r.plane,width:r.width}}
}
export const matching=(a:ScaleLog,b:ScaleLog)=>!a.retired&&!b.retired&&a.stage==='metal'&&b.stage==='finished'&&
 a.frame===b.frame&&(a.scaleId?.trim()??'')===(b.scaleId?.trim()??'')&&a.serial.trim()!==''&&a.serial.trim()===b.serial.trim()&&a.date<=b.date&&
 stamp([...a.items].sort())===stamp([...b.items].sort())&&b.grams>=a.grams
export function retireBend(prefs:Prefs,k:string){
 const book=journal(prefs),shop=prefs.shop
 const bends=book.bends.map(b=>b.key===k?{...b,retired:today()}:b)
 const retired=new Set(book.calibrations.filter(c=>c.samples.includes(k)).map(c=>c.profile.id))
 const dies=shop.dies.map(d=>retired.has(d.id)&&d.window?{...d,window:{...d.window,retired:true}}:d)
 const chosen=Object.fromEntries(Object.entries(shop.chosen).filter(([,id])=>!retired.has(id)))
 return {book:{...book,bends},shop:{...shop,dies,chosen}}
}
