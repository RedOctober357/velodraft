import {csv,type Cell} from '../output/csv'
import {display,itemName,type Comparison} from '../revisions'
import {amount,change,dimensions,scaleLabels,value,type CutReview,type CutItem,type Dimension} from '../cutReview'
import {type Sheet,newSheet,head,foot,pageMargin,table,C} from './draft'

export function cutCsv(info:Comparison,run:CutReview,proposal=false){
 const {a,b}=info,from=proposal?'Current':'Before',to=proposal?'Proposed':'After'
 const columns=[from+' design',from+' rev',to+' design',to+' rev','Group','ID','Description','Check','Unit',from,to,'Delta','Direction or flag',
    ...dimensions.flatMap(([,label])=>[from+' '+label+' mm',to+' '+label+' mm',label+' delta mm']),
    from+' review',to+' review',from+' first end',to+' first end',from+' second end',to+' second end']
 const rows:Cell[][]=[]
 const line=(...cells:Cell[])=>{const row:Cell[]=[a.doc.name,a.doc.revision,b.doc.name,b.doc.revision,...cells];rows.push([...row,...Array(columns.length-row.length).fill(null)])}
 for(const r of run.tubes){
   const end=(s:'a'|'b',i:number)=>{
     const part=r[s],e=part?.ends[i]
     return e?[e.code,e.title,...part?.held?['Hold']:e.passes].join(' · '):null
   }
   line('Member',r.id,r.name,r.action,'mm',null,null,null,r.tags.join(' / '),
      ...dimensions.flatMap(([d])=>[value(r.a,d),value(r.b,d),change(r,d)]),
      r.a?.review,r.b?.review,end('a',0),end('b',0),end('a',1),end('b',1))
 }
 for(const r of run.jig.settings){
   const {diff,move}=scaleLabels(r)
   line(run.jig.name,r.code,r.label,run.jig.axes,r.unit,r.before,r.after,diff,[move,r.warning].filter(Boolean).join(' · '))
 }
 for(const text of run.jig.warnings)line(run.jig.name,'','Check fixture',text)
 for(const r of run.tools)line(r.area,'',itemName(r),r.reason,r.unit,r.before,r.after,r.change,r.attention?'Review':'')
 return csv({title:'Cut list changes',columns,rows})
}

type Row={cells:string[],flag?:boolean}
export function cutSheets(info:Comparison,run:CutReview,proposal=false){
 const {a,b}=info,pages:Sheet[]=[]
 const m=pageMargin(b),lead=proposal?'Current':'Before',tail=proposal?'Proposed':'After'
 const desc=[lead,a.doc.name,'Rev '+a.doc.revision,'→',tail,b.doc.name,'Rev '+b.doc.revision].join('   ')
 let q:Sheet,y=0,w=0,bottom=0
 const page=()=>{
    q=newSheet(b,'Cut list changes')
    pages.push(q);w=q.w-2*m;bottom=q.h-m-11
    y=head(q,b,'Cut list changes',desc,'Review · mm')
 }
 const label=(text:string,warn=false)=>{
   if(y+6>bottom)page()
   q.text(m,y+3.8,text,3.04,warn?C.orange:C.ink,warn?'bold':'plain','start',w)
   y+=6
 }
 const block=(title:string,cols:[string,number][],items:Row[],size=2.92)=>{
    const h=7
    for(let i=0;i<items.length;){
      if(y+7+h*2>bottom)page()
      q.text(m,y+4.2,title+(i?' · continued':''),3.45,C.navy,'bold','start',w)
      y+=7
      const chunk=items.slice(i,i+Math.max(1,Math.floor((bottom-y)/h)-1))
      y=table(q,m,y,w,cols,chunk.map(q=>q.cells),{h,size,warn:chunk.flatMap((r,j)=>r.flag?[j]:[])})+3
      i+=chunk.length
    }
 }
 page()
 label(run.changed.length+' of '+run.tubes.length+' members changed     /     '+run.turned+' to reorient     /     '+run.held+' currently held     /     '+run.jig.name)
 label((proposal?'Proposed':'Current')+' lengths with signed change. Positive means longer. Review new patterns even when lengths match.')
 const length=(r:CutItem,d:Dimension)=>{
   const diff=change(r,d),n=value(r.b,d)
   return n==null?'—':amount(n,'mm',2)+(diff?'  ('+amount(diff,'mm',2,true)+')':'')
 }
 const rows=run.changed.map(r=>({flag:!!r.b?.held||r.turned,cells:[
   r.name,length(r,'rough'),length(r,'tips'),length(r,'span'),r.tags.length?r.tags.join(' / '):r.action]}))
 if(!rows.length)label('No member changes found in the checked readings.')
 block('Members to review',[['Member',-36],['Rough cut',32],['Tip to tip',32],['Miter to miter',32],['Check',-47]],rows)
 const cautions=run.changed.flatMap(r=>r.b?.review||r.a?.review?[{flag:!!r.b?.held,cells:[r.name,r.a?.review||'—',r.b?.review||'—']}]:[])
 block('Length limits',[['Member',-38],[lead,-70],[tail,-70]],cautions)
 const jig=run.jig
 block(jig.name+'   /   '+jig.axes+'   /   '+jig.face,[['Scale',-51],[lead,38],[tail,38],['Move',-51]],jig.settings.map(r=>{
    const v=scaleLabels(r)
    return {cells:[[r.code,r.label].filter(Boolean).join(' · '),v.before,v.after,v.move],flag:!!r.warning}
 }))
 if(!jig.settings.length)label('Frame jig readings match on the current fixture.')
 else label('Moves use unrounded measurements. Set the jig to the '+(proposal?'proposed':'new')+' reading.')
 for(const t of jig.warnings)label(t,true)
 block('Other fixtures',[['Setting',-70],[lead,-54],[tail,-54]],run.tools.map(r=>({cells:[itemName(r),display(r.before),display(r.after)],flag:r.attention})))
 const ends=run.changed.flatMap(r=>r.ends.flatMap(i=>{
    const a=r.a!,b=r.b!,l=a.ends[i],v=b.ends[i]
    const before=a.held?['Hold']:l.passes.length?l.passes:[l.title]
    const after=b.held?['Hold']:v.passes.length?v.passes:[v.title]
    const n=Math.max(before.length,after.length)
    return Array.from({length:n},(_,j)=>({flag:r.turns.includes(i)||b.held,cells:[r.name+' · '+v.code+(n>1?' · '+(j+1):''),
       before[j]||'—',after[j]||'—']}))
 }))
 block('Changed ends   /   Recheck the complete contour, orientation and offsets',[['Member · End',-42],[lead,-68],[tail,-68]],ends,2.84)
 label('Both designs use the current shop settings. Check held work, joint datums and actual hardware before cutting.',true)
 pages.forEach((q,i)=>foot(q,b,'Cut list changes   /   Use current setup sheets for fabrication   /   '+(i+1)+' of '+pages.length))
 return pages
}
