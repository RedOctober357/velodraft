import {pairedStock,Placement,Schedule,Tube,TubeModel} from './types'
import {clamp,fmt} from './math'

// Only the physical cut is rounded up. Retain the exact model for
// geometry, mark coordinates and true-scale templates.
export const roughLength=(sc:Schedule)=>sc.cutLength??(['ht','bb'].includes(sc.id)?sc.total:Math.ceil(sc.total*100-1e-6)/100)

// A symmetric pair shares one profile and one crop. Check both fitted
// intervals, including the mate's possibly different dropout geometry.
export function commonCrop(runs:Record<string,Schedule>,id:string,asymmetric:boolean){
 const run=runs[id],p=run?.placement
 if(!p||p.balance==null)return
 const pair=pairedStock(id,asymmetric)
 const mate=pair?runs[id.endsWith('L')?id.slice(0,-1):id+'L']?.placement:undefined
 if(pair&&(!mate||mate.balance==null))return
 const all=mate?[p,mate]:[p]
 const lo=Math.max(...all.map(k=>k.minA)),hi=Math.min(...all.map(k=>k.maxA))
 if(hi<lo-1e-6)return
 const a=Math.min(...all.map(k=>k.retainedA==null?Infinity:k.retainedA+k.current))
 const b=Math.min(...all.map(k=>k.retainedB==null?Infinity:k.retainedB-k.current))
 const midpoint=all.reduce((n,k)=>n+(k.current+(k.roughB-k.roughA)/2)/all.length,0)
 const ideal=isFinite(a)?isFinite(b)?(a-b)/2:lo:isFinite(b)?hi:midpoint
 const at=(x:number)=>clamp(x,lo,Math.max(lo,hi))
 const balance=at(ideal)
 return {lo,hi,balance,center:at(midpoint),pair,
    a:isFinite(a)?a-balance:null,b:isFinite(b)?b+balance:null}
}
export const stateName=(p:Placement)=>({
 ready:'Fits',measure:'Set length',short:'Too short',datum:'Measure butts',overlap:'Overlap',
 reserve:'Butt limit',move:'Move cut',taper:'Check taper'
})[p.status]
export const needsMove=(p?:Placement|null)=>p&&['move','reserve','short','overlap'].includes(p.status)
export const wallHeld=(p?:Placement|null)=>!!p&&['reserve','overlap'].includes(p.status)
export const variableOD=(t:Pick<Tube,'h'|'h2'|'w'|'w2'|'sections'>)=>!!t.sections?.length||Math.abs(t.h-t.h2)>1e-6||Math.abs(t.w-t.w2)>1e-6
export const endButts=(t:Pick<Tube,'la'|'lb'|'ta'|'tb'>)=>!!(t.la||t.lb||t.ta||t.tb)
// Round lower bounds up and upper bounds down. Never display a feasible
// two-decimal endpoint that would cost stock or retained wall.
export function cropRange(p:{lo:number,hi:number},inch=false){
 const factor=inch?25.4:1,k=inch?10000:100,d=inch?4:2
 const a=Math.ceil(p.lo/factor*k-1e-6)/k,b=Math.floor(p.hi/factor*k+1e-6)/k
 return a>b?'Check exact position':Math.abs(a-b)<1e-7?fmt(a,d):fmt(a,d)+' – '+fmt(b,d)
}
export function edgeText(s:number,inch=false){
 const n=fmt(Math.abs(s)/(inch?25.4:1),inch?4:2)
 return s<-.000001?n+' short':n
}
export function planNote(t:Tube,m:TubeModel,sc?:Schedule){
 if(!sc||sc.error)return sc?.error||'Waiting for the bend schedule.'
 if(sc.provisional||!m.pattern_ok||!m.form_ok)return 'Resolve the contour before marking stock.'
 const p=sc.placement
 if(!p)return 'Use the finished shell length.'
 if(p.status==='measure')return 'Add the stock length. Allow for workholding and end preparation.'
 if(p.status==='short')return 'Need '+fmt(-p.room,2)+' mm more usable stock for this blank.'
 if(p.status==='move')return p.note+(p.variable?' Check the actual taper.':'')
 return p.note
}