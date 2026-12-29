import {compact,compactU} from './math'
import type {Doc,Print,Unit,Scene} from './types'
import {shopName} from './types'
import {C,Sheet,sheetSize} from './print/draft'
import {tubeLengths} from './lengths'
import type {Reading} from './jig'
import {csv} from './output/csv'

export const stages={loose:'As mitered',front:'Front welded',complete:'As built'}
export const strategies:Record<string,string>={headAngle:'Keep head angle',drop:'Keep BB drop',reach:'Keep reach',closest:'Closest fit',actual:'As built'}
export type Values=Record<string,number>
export type Trial={values?:Values,doc?:Doc,policy:string,holds:string[],warnings:string[],errors:string[],checks:number,ok:boolean,rank:number,residuals?:Values}
export type Report={trials:Trial[],freeRear:boolean,fixture:string,nominal:Values,clampedAngle?:number}
export type Field={key:string,label:string,degree:boolean,base:number}
export type RecordRow={tube:boolean,label:string,unit:string,design:number,measured?:number,fit?:number,delta?:number,residual?:number}
export type Session={stage:keyof typeof stages,readings:Values,freeRear:boolean,levelDatum:boolean,tolerance:number,angleTolerance:number,delta:boolean}
export const initial=():Session=>({stage:'front',readings:{},freeRear:false,levelDatum:false,tolerance:.15,angleTolerance:.03,delta:false})
const metric:Record<string,string>={headAngle:'Head angle',seatAngle:'Seat angle',reach:'Reach',drop:'BB drop',stack:'Stack',chainstay:'Rear center',headLength:'Head length',seatCT:'Seat C–T',chainX:'Rear X back',bbHeight:'BB height',wheelbase:'Wheelbase',frontCenter:'Front center',trail:'Trail',saddleX:'Saddle X',saddleY:'Saddle Y',barX:'Bar X',barY:'Bar Y'}
export function fields(scene:Scene,jig:Reading[],vertical:boolean){
 const scale:Field[]=jig.map(r=>({key:r.code,label:r.code==='S1'&&vertical?'Seat − head':r.code==='H3'?'Head setting':r.title,base:r.read,degree:r.unit==='°'}))
 const geometry:Field[]=Object.entries(metric).map(([key,label])=>({key,label,base:scene.s.m[key],degree:key.endsWith('Angle')}))
 const tubes:Field[]=[]
 for(const id of ['tt','dt','cs','csL','ss','ssL']){
   if(!scene.s.tubes[id]||id==='tt'&&!scene.doc.design.g.topPresent||id==='dt'&&!scene.doc.design.g.downPresent)continue
   const t=tubeLengths(scene,id),m=scene.s.tubes[id],name=shopName(id)
   if(!t.bent&&t.tips!=null&&t.span!=null&&m.target_a&&m.target_b){
    tubes.push({key:id+'.tips',label:name+' · tip to tip',base:t.tips,degree:false},{key:id+'.roots',label:name+' · root to root',base:t.span,degree:false})
   }
   tubes.push({key:id+'.centers',label:name+' · center chord',base:t.chord,degree:false})
 }
 return {scale,geometry,tubes,all:[...scale,...geometry,...tubes]}
}
export const display=(n:number|undefined,degree:boolean,unit:Unit,digits:number,sign=false)=>{
 if(n==null)return '—'
 const value=degree?compact(n,2):compactU(n,unit,digits)
 return (sign&&Number(value)>0?'+':'')+value+(degree?'°':'')
}
export function resultRows(inputs:Field[],r:Session,t:Trial,unit:Unit):RecordRow[]{
 return inputs.map(f=>{
  const divisor=unit==='in'&&!f.degree?25.4:1
  const conv=(n?:number)=>n==null?undefined:n/divisor
  const fit=t.values?.[f.key]
  return {tube:f.key.includes('.'),label:(f.key.length===2?f.key+'  ':'')+f.label,unit:f.degree?'°':unit,design:f.base/divisor,measured:conv(r.readings[f.key]),fit:conv(fit),delta:conv(fit==null?undefined:fit-f.base),residual:conv(t.residuals?.[f.key])}
 })
}
const columns=['Dimension','Unit','Design','Entered','Result','Δ design','Fit error']
const cells=(r:RecordRow)=>[r.label,r.unit,r.design,r.measured,r.fit,r.delta,r.residual]
export const fitCsv=(rows:RecordRow[],status:string,flags:string[]=[])=>csv({title:'Frame measurements',columns:[...columns,'Study','Review'],rows:rows.map(r=>[...cells(r),status,flags.join(' · ')])})
export function fitSheets(pref:Print,doc:Doc,rows:RecordRow[],status:string,reference:string,flags:string[],digits:number){
 const {w,h,m}=sheetSize(pref),out:Sheet[]=[],width=w-2*m
 const line=(s:Sheet,x:number,y:number,text:string,max=width)=>s.text(x,y,text,3.1,C.muted,'plain','start',max)
 const step=7.25,n=Math.floor((h-2*m-62)/step),total=rows.length+flags.length
 // Start tube lengths together on the next sheet when they would straddle a page break.
 const tubes=rows.findIndex(r=>r.tube)
 const first=rows.length>n&&tubes>0&&tubes<n?tubes:n
 const count=1+Math.ceil(Math.max(0,total-first)/n)
 for(let k=0;k<count;k++){
   const s=new Sheet(w,h,'Frame measurements '+(k+1))
   out.push(s)
   s.text(m,m+5,'Frame measurements',5.2,C.ink,'bold')
   s.text(w-m,m+5,(k+1)+' / '+count,3.2,C.muted,'mono','end')
   line(s,m,m+12,doc.name+'   /   Rev '+doc.revision+'   /   '+status)
   line(s,m,m+18,reference)
   s.fill(m,m+23,width,8,C.navy)
   const ends=[0,.38,.5,.62,.74,.86,1]
   const row=(y:number,values:(string|number|undefined)[],header=false)=>{
    values.forEach((v,i)=>{
     const label=typeof v==='number'?compact(v,values[1]==='°'?2:digits):v??'—'
     s.text(i?m+width*ends[i]-2:m+2,y,label,header?2.8:3,header?C.paper:i===4?C.blue:C.ink,header?'bold':i>1?'mono':'plain',i?'end':'start',i===0?width*.31:width*(i===1?.05:.115)-2)
    })
   }
   row(m+28.5,columns,true)
   const start=k===0?0:first+(k-1)*n
   for(let i=0;i<(k===0?first:n);i++){
    const index=start+i,y=m+31+i*step
    if(index<rows.length){
     if(i%2===0)s.fill(m,y,width,step,C.sheet)
     row(y+5,cells(rows[index]))
    }else if(index-rows.length<flags.length)s.text(m+1,y+5,flags[index-rows.length],2.9,C.red,'bold','start',width-2)
   }
   line(s,m,h-m-17,'Read the jig scales in the clamped position and bike geometry in the riding position. Blank entries are unmeasured.')
   line(s,m,h-m-11,'Δ design compares the result with the drawing. Fit error compares the result with the entered measurement.')
   s.text(m,h-m-3,'Side-view inspection only. Verify alignment, contact and clearances separately. Reprint changed shop sheets.',3,C.orange,'bold','start',width)
 }
 return out
}
