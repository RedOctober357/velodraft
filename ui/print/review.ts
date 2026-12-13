import {action,included,Result,status,title,ReviewItem,topic,rank} from '../review'
import {PrintCtx,newSheet,head,foot,note,pageMargin,C,Sheet} from './draft'
import {fmt,compact} from '../math'
import {shortName} from '../types'

// Summarize mirrored tube holds while retaining both joint names.
function grouped(rows:ReviewItem[]){
 const map=new Map<string,{row:ReviewItem,tool:string[],text:string}>()
 for(const row of rows){
   const txt=row.text.replace(/\s+/g,' ').trim()
   const split=row.target?.startsWith('cut/')||row.target==='bend'
   const text=split?txt.split(' · ').at(-1)!:txt
   const key=[row.level,row.target,split?row.area.replace(/L$/,''):row.area,text].join('|')
   const name=action(row)
   const group=map.get(key)
   if(!group)map.set(key,{row,tool:[name],text})
   else if(!group.tool.includes(name))group.tool.push(name)
 }
 return [...map.values()].map(p=>({...p,tool:p.tool.length<2?p.tool[0]:p.tool[0].replace('· R','· R+L').replace('· L','· R+L')}))
}
const fit=(v:string,width:number)=>{
 const lines:string[]=[]
 let row=''
 for(const part of v.split(' ')){
    if(row&&row.length+part.length>=width){lines.push(row);row=''}
    row+=(row?' ':'')+part
 }
 if(row)lines.push(row)
 return lines
}
export function reviewSheets(scene:PrintCtx,list:Result[],selected:string,name:string,reason?:string){
 if(!list.length)throw Error('No designs match the review filter.')
 const ctx={...scene,doc:{...scene.doc,name,revision:new Date().toLocaleDateString('en-US')}}
 const m=pageMargin(ctx)
 const groups=[['holds','Files with holds'],['bend','Stay layouts'],['cut','Miter reviews'],['gap','Gap reviews'],['post','Post or saddle'],['parts','Fittings']] as const
 const pages:Sheet[]=[]
 const start=()=>{
    const q=newSheet(ctx,'Folder review '+(pages.length+1))
    const y=head(q,ctx,'Workshop review','Filter   /   '+title(selected)+(reason?' / '+reason:'')+'    ·    '+list.length+(list.length===1?' design':' designs')+'    ·    Latest local scan. Refresh after editing.','Estimates   /   mm')
    pages.push(q)
    return {q,y}
 }
 let {q,y}=start()
 const w=q.w-2*m
 const width=w*.75
 const chars=Math.max(52,Math.floor(width/1.66))
 const n=groups.length
 groups.forEach(([key,label],i)=>{
   const x=m+i*w/n,amount=list.filter(x=>included(x,key)).length
   q.fill(x,y,w/n-.65,16,C.sheet)
   q.text(x+2,y+4.9,label,2.86,C.muted,'plain','start',w/n-4)
   q.text(x+2,y+12.5,amount,5.5,key==='holds'&&amount?C.orange:C.blue,'bold')
 })
 y+=19
 note(q,{x:m,y,w,h:24},'Start with the shape of the tube. Recheck the other dimensions after each edit.',[
    'Hold applies to a modeled check or shop output. An unresolved bend can also invalidate a miter. Confirm the actual parts.',
    'Only modeled, valid stay paths contribute to the listed tire, ring and arm minima. Check both sides before cutting.',
    'Post margin is insertion room after routing. Imported labels and inferred dimensions need confirmation. No strength assessment.'
 ])
 y+=28
 const bottom=q.h-m-11
 const next=()=>{const a=start();q=a.q;y=a.y}
 for(const [i,r] of list.entries()){
   const {c,items}=r,stats=c.review
   const lines=grouped([...items].sort((a,b)=>Number(topic(b)===selected)-Number(topic(a)===selected)||rank(a)-rank(b)))
   const wrap=lines.map(g=>({...g,rows:fit(g.text,chars)}))
   const height=20+wrap.reduce((n,w)=>n+w.rows.length*4.2+1.8,0)
   if(y+Math.min(height+3,bottom-m-27)>bottom)next()
   const banner=(cont=false)=>{
     q.fill(m,y,w,8,C.dark)
     q.text(m+2.5,y+5.3,(i+1)+'   /   '+c.relative+(cont?'   ·   cont.':''),3.15,C.paper,'bold','start',w-28)
     q.text(m+w-2.5,y+5.3,status(r).toUpperCase(),2.8,C.paper,'bold','end',24);y+=8
   }
   banner()
   const gap=(k:'tire'|'ring'|'arm')=>stats?.[k]?fmt(stats[k]!.gap,2)+' '+shortName(stats[k]!.tube):'—'
   const metrics=stats?['Tire '+gap('tire'),'Ring '+gap('ring'),'Arm '+gap('arm'),stats.postInsertion>0?'Post margin '+fmt(stats.postMargin,2):'Post short '+fmt(-stats.postInsertion,2),stats.heldStays.length?'Partial paths':'Target '+compact(stats.gapTarget),...stats.referenceCrank?['Check crank']:[]]:['Check file access or format.']
   q.fill(m,y,w,7.5,C.sheet)
   q.text(m+2.5,y+5.1,metrics.join('     /     '),2.94,C.navy,'mono','start',w-5)
   y+=9.5
   if(!wrap.length){
     q.text(m+2.5,y+3.1,'No issues in modeled checks. Review dimensions and actual stock before making the frame.',3,C.muted,'plain','start',w-5)
     y+=6
   }
   for(const line of wrap){
      const ink=line.row.level==='error'?C.orange:line.row.level==='note'?C.muted:C.navy
      const h=line.rows.length*4.2+1.8
      if(y+h>bottom) {next();banner(true);y+=2}
      q.text(m+2.5,y+3.3,line.tool,3,ink,'bold','start',w-width-5)
      line.rows.forEach((a,j)=>q.text(m+w-width,y+j*4.2+3.3,a,3.02,line.row.level==='note'?C.muted:C.ink,'plain','start',width-2))
      y+=h
   }
   y+=4
 }
 for(const [i,page] of pages.entries())foot(page,ctx,'Velodraft   /   Workshop review   /   '+(i+1)+' of '+pages.length+'    ·    Open the source design to confirm the full setup.')
 return pages
}
