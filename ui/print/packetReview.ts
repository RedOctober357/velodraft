import {PrintCtx,C,Sheet,head,foot,newSheet,note,pageMargin} from './draft'
import {labelFor,type Status,type Topic} from './packetChecks'
export type Check=[Status,string,string,Topic?,string?,string?]
type Row={status:string,area:string,lines:string[],height:number,number:number}
const stripe=7.8
const lineGap=4.5
const statusOrder=['HOLD','Omitted','Review','Estimate','Import','End wraps']
function linesOf(note:string,width:number){
 const limit=Math.max(25,Math.floor(width/(3.04*.535)))
 let text=note.trim().replace(/\s+/g,' ')
 const lines:string[]=[]
 while(text.length>limit){
   let i=text.lastIndexOf(' ',limit)
   if(i<limit*.5)i=limit
   lines.push(text.slice(0,i))
   text=text.slice(i).trimStart()
 }
 lines.push(text)
 return lines
}
export function prepareReview(ctx:PrintCtx,q:Sheet,list:Sheet[],issues:Check[],sectionCount:number){
 const m=pageMargin(ctx),w=q.w-2*m,label=Math.max(24,Math.min(38,w*.16)),indent=label+21
 const unique=[...new Map(issues.map(i=>[JSON.stringify(i.slice(0,3)),i])).values()]
 unique.sort((a,b)=>statusOrder.indexOf(a[0])-statusOrder.indexOf(b[0]))
 const refs=q.checks=unique.map(([status,area,,topic,part,end])=>({status,page:1,...labelFor(status,area,topic,part,end)}))
 const count=unique.length,holds=unique.filter(i=>i[0]==='HOLD').length,omitted=unique.filter(i=>i[0]==='Omitted').length
 const summary=[holds?holds+' hold'+(holds===1?'':'s'):'',omitted?omitted+' omitted':'',count>holds+omitted?(count-holds-omitted)+' to review':''].filter(Boolean).join('  ·  ')
 const items:Row[]=unique.flatMap(([status,area,text],i)=>{
   const chunks=linesOf(text,w-indent-4)
   const out:Row[]=[]
   // Very long imported comments can span pages. Split only after a line.
   for(let j=0;j<chunks.length;j+=16){
     const lines=chunks.slice(j,j+16)
     out.push({status:j?'More':status,area,number:i+1,lines,height:stripe+lineGap*(lines.length-1)})
   }
   return out
 })
 const draw=(page:Sheet,y:number,rows:Row[])=>{
   page.fill(m,y,w,stripe,C.dark)
   const pageNumber=page===q?1:list.length+1
   for(const row of rows)if(row.status!=='More')refs[row.number-1].page=pageNumber
   const l=m+2,r=l+21,t=l+indent
   for(const [x,title] of [[l,'Status'],[r,'Area'],[t,'What to check']] as const)page.text(x,y+5,title,2.9,C.paper,'bold')
   y+=stripe
   for(const [i,{status,area,lines,height}] of rows.entries()){
     const hold=status==='HOLD',warn=hold||status==='Omitted'
     if(warn||i%2)page.fill(m,y,w,height,hold?'#FFF1E5':warn?'#FFF8E9':C.sheet)
     page.text(l,y+5,status,2.95,hold?C.red:warn?C.orange:C.muted,'bold','start',18)
     page.text(r,y+5,area,3.02,C.ink,'plain','start',label-3)
     for(const [j,line] of lines.entries())page.text(t,y+5+j*lineGap,line,3.04,C.ink,'plain','start',w-indent-4)
     y+=height
     page.line(m,y,m+w,y,.13,C.soft)
   }
 }
 const span=items.reduce((n,row)=>n+row.height,stripe)
 const inline=!!count&&count<=3&&span<=36&&q.h-2*m>195&&sectionCount<=12
 if(count&&!inline){
   let i=0
   while(i<items.length){
     const page=newSheet(ctx,'Checks · '+list.length)
     const y=head(page,ctx,'Workshop checks','Resolve each hold before using the affected setup. Review omitted sheets and verify estimates on the actual stock.',summary)
     const start=i
     let row=y+stripe
     while(i<items.length&&row+items[i].height<=page.h-m-39){row+=items[i].height;i++}
     if(i===start)throw Error('Increase the paper size or reduce the margin to fit the check list.')
     draw(page,y,items.slice(start,i))
     note(page,{x:m,y:q.h-m-35,w,h:21},'Before using these drawings',[
       'Match this revision to the current design. Check actual stock, joint order and tool datums on an offcut.',
       'These checks cover geometry. They do not assess structural strength, welds, clearances under flex or fatigue.'
     ])
     foot(page,ctx,'Checks    /    '+items[start].number+'–'+items[i-1].number+' of '+count)
     page.section='Review before use'
     list.push(page)
   }
 }
 if(count)q.review={count,holds,omitted,summary,page:inline?0:1}
 return {inline,summary,count,space:inline?span+3:0,draw:(top:number)=>draw(q,top,items)}
}
