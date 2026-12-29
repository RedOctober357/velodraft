import {csv} from '../output/csv'
import {C,Sheet,sheetSize} from '../print/draft'
import {compact,compactU} from '../math'
import type {Doc,Print,Unit} from '../types'
import {gaugeFields,modeNames,type Alignment,type AlignmentReport} from './model'

export function showReading(n:number|undefined,degree:boolean,unit:Unit,digits:number){
 if(n==null||!Number.isFinite(n))return '—'
 const value=degree?compact(n,2):compactU(n,unit,digits)
 if(n!==0&&Number(value)===0)return (n<0?'>−':'<')+(degree?'0.01':compact(10**-digits,digits))
 return value
}
export function alignmentCSV(a:Alignment,r:AlignmentReport,label:string){
 return csv({title:'Frame alignment',columns:['Stage','Reference','Kind','Quantity','Unit','Reading','Target','Difference','Review limit','Status'],
 rows:[...gaugeFields.filter(([key])=>key!=='zero'||a.mode!=='center').map(([key,name])=>
    [label,modeNames[a.mode],'Input',name,'mm',a.values[key],null,null,null,a.values[key]==null?'Unmeasured':'Measured']),
    ...r.findings.map(f=>[label,modeNames[a.mode],'Result',f.name,f.angle?'deg':'mm',f.value,f.target,f.delta,f.limit,f.status]),
    ...r.errors.map(e=>[label,modeNames[a.mode],'Hold',e])]})
}
export function alignmentSheet(print:Print,doc:Doc,a:Alignment,r:AlignmentReport,label:string,unit:Unit,digits:number){
 const {w,h,m}=sheetSize(print),W=w-2*m
 const q=new Sheet(w,h,'Frame alignment')
 const show=(n?:number,degree=false)=>showReading(n,degree,unit,digits)
 const line=(x:number,y:number,msg:string,size=3.1,color=C.ink,bold=false,width=W)=>q.text(x,y,msg,size,color,bold?'bold':'plain','start',width)
 const right=(x:number,y:number,msg:string,color=C.ink,max=22)=>q.text(x,y,msg,3,color,'mono','end',max)
 line(m,m+6,'Frame alignment',5.6,C.navy,true)
 right(w-m,m+6,unit+'  /  degrees',C.blue,W*.35)
 line(m,m+13,doc.name+'   /   Rev '+doc.revision+'   /   '+label)
 line(m,m+19,modeNames[a.mode]+'    ·    Z positive toward drive    ·    +X forward    ·    +Y up',3,C.muted)
 line(m,m+28,'Table readings',3.8,C.navy,true)
 const start=m+31,side=W*.5,step=6.5
 for(let i=0;i<gaugeFields.length;i++){
   const [k,name]=gaugeFields[i],at=m+(i>=6?side:0),top=start+i%6*step
   if(i%2===0)q.fill(at,top,side-1,step,C.sheet)
   line(at+2,top+4.7,name,3,C.ink,false,side-29)
   right(at+side-3,top+4.7,k==='zero'&&a.mode==='center'?'Datum':show(a.values[k]))
 }
 const origin=m+80
 line(m,origin,'Lateral offsets and projected angles',3.8,C.navy,true)
 const x=[.47,.60,.73,.85,1].map(t=>m+W*t-2)
 q.fill(m,origin+3,W,7,C.navy)
 line(m+2,origin+7.9,'Check',3,C.paper,true)
 ;['Result','Target','Change','Limit','Review'].forEach((t,i)=>right(x[i],origin+7.9,t,C.paper))
 r.findings.forEach((f,i)=>{
   const y=origin+10+i*7.3
   if(i%2===1)q.fill(m,y,W,7.3,C.sheet)
   line(m+2,y+5,f.name+(f.angle?' (°)':''),2.93,C.ink,false,W*.325)
   ;[f.value,f.target,f.delta,f.limit].forEach((v,j)=>right(x[j],y+5,show(v,f.angle),j===0?C.blue:C.ink,W*.116))
   right(x[4],y+5,f.status==='Unmeasured'?'—':f.status==='Check inputs'?'Hold':f.status,f.status==='Within'?C.green:C.red,W*.133)
 })
 let y=origin+104
 for(const msg of r.errors){line(m,y,msg,3.1,C.red,true);y+=5}
 line(m,y,'Gauge spans are projected between the actual centers. Positive lean points the upper center toward drive.',2.92,C.muted)
 line(m,y+5,'Yaw uses the fore/aft step. Roll uses the height step. Both compare drive end minus non-drive end.',2.92,C.muted)
 line(m,y+10,'Missing readings stay blank. Limits are shop preferences. Inspect hub faces with the intended inserts.',2.92,C.muted)
 line(m,h-m-2,'Inspection record only. Check the physical datums and contact surfaces. This report does not assess weld integrity.',2.96,C.orange,true)
 return q
}
