import type {Print} from './types'
import type {Sheet} from './print/draft'
import {compact} from './math'

export type PageSetup=Pick<Print,'paper'|'margin'|'overlap'>
export type Direction='portrait'|'landscape'
export type Reading={day:string,x:number,y:number,d1?:number,d2?:number}
export type Printer=PageSetup&{name:string,key:string,note:string,portrait?:Reading,landscape?:Reading}
export type Printers={active:string,items:Printer[]}
export const noPrinters:Printers={active:'',items:[]}
export const pageSetup=(p:PageSetup):PageSetup=>({paper:p.paper,margin:p.margin,overlap:p.overlap})
export const sameSetup=(a:PageSetup,b:PageSetup)=>a.paper===b.paper&&a.margin===b.margin&&a.overlap===b.overlap
export const selectedPrinter=(data?:Printers)=>data?.items.find(p=>p.key===data.active)
export const newPrinter=(p:Print):Printer=>({
  name:'',key:globalThis.crypto?.randomUUID?.()||'printer-'+Date.now().toString(36),note:'',...pageSetup(p)
})
export const today=()=>{
 const dt=new Date()
 return [dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-')
}
export const directions:Direction[]=['portrait','landscape']
export function directionsFor(pages:Sheet[]){
 const seen=new Set<Direction>()
 for(const q of pages)if(q.tile||q.scaleLabel.includes('1:1'))seen.add(q.w>q.h?'landscape':'portrait')
 return directions.filter(d=>seen.has(d))
}
export const directionName=(d:Direction)=>d==='landscape'?'Landscape':'Portrait'
export const drift=(measured:number,length=100)=>Math.abs(measured-100)*length/100
export function deviation(measured:number,length=100){
 if(Math.abs(measured-100)<1e-7)return 'On size'
 const n=drift(measured,length)
 return (n<.001?'<0.001':compact(n,3))+' mm '+(measured>100?'long':'short')
}
// Measurements are evidence about a previous print. They never scale
// the actual drawings and never select a Windows device.
export function readingIssue(r:Reading){
 return Math.abs(r.x-100)>1e-7||Math.abs(r.y-100)>1e-7||
  (r.d1!=null&&r.d2!=null&&(Math.abs(r.d1-141.42)>.005||Math.abs(r.d2-141.42)>.005))
}
export function printerState(p:Print,shelf:Printers|undefined,selected:Direction[]){
 const printer=selectedPrinter(shelf)
 if(!printer)return {short:'Printer profiles',detail:'Save page setups and record actual print measurements.',warn:false,printer}
 const label=printer.name+' · '+printer.paper
 if(!sameSetup(printer,p))return {short:'Setup changed',detail:label+' has different paper, margin or overlap. Retest before marking.',warn:true,printer}
 const err=selected.find(d=>printer[d]&&readingIssue(printer[d]!))
 if(err){
    const r=printer[err]!
    return {short:'Scale differs',detail:label+' · '+directionName(err)+' on '+r.day+' · X '+compact(r.x,3)+' / Y '+compact(r.y,3)+' mm. Check both axes and diagonals before use.',warn:true,printer}
 }
 const pending=selected.filter(d=>!printer[d])
 if(pending.length)return {short:'Check print scale',detail:label+' · No '+pending.join(' or ')+' reading. Measure the 100 mm square.',warn:true,printer}
 return {short:label,detail:label+' · '+(selected.length?selected.map(d=>directionName(d)+' '+printer[d]!.day).join(' / ')+'. Measure the current print.':printer.margin+' mm margin. Choose the printer separately in Windows.'),warn:false,printer}
}
export type ReadFields={x:string,y:string,d1:string,d2:string}
export const fieldsFor=(r?:Reading):ReadFields=>({x:r?String(r.x):'',y:r?String(r.y):'',d1:r?.d1==null?'':String(r.d1),d2:r?.d2==null?'':String(r.d2)})
export function parseReading(fields:ReadFields,saved?:Reading):{reading?:Reading,problem?:string}{
 const values=[fields.x,fields.y,fields.d1,fields.d2].map(f=>f.trim().replace(',','.'))
 if(!values.some(Boolean))return {}
 const valid=(s:string)=>/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(s)&&Number(s)>0&&Number(s)<=500
 const [x,y,d1,d2]=values
 if(!valid(x)||!valid(y))return {problem:'Enter both 100 mm measurements, or leave the readings blank.'}
 if((d1||d2)&&(!valid(d1)||!valid(d2)))return {problem:'Record both diagonals or leave both blank.'}
 const r:Reading={x:Number(x),y:Number(y),day:today(),...d1?{d1:Number(d1),d2:Number(d2)}:{}}
 if(saved&&saved.x===r.x&&saved.y===r.y&&saved.d1===r.d1&&saved.d2===r.d2)return {reading:saved}
 return {reading:r}
}
