import {V,Bend,Issue,Patch,shopName} from './types'
import {EndCheck,contactPanel} from './print/contact'
import {C,PrintCtx,newSheet,head,foot,pageMargin,note} from './print/draft'
import {compact,fmt} from './math'
export type Amount=number|null
export type PairEnd=EndCheck&{straight:Amount,depth:Amount,land:Amount,face:Amount}
export type SideCheck={
 axis:V[],tangents:V[],ring:Amount,arm:Amount,marks:{label:string,point:V|null,at:Amount,holds:string[]}[],
 id:string,ends:PairEnd[],attached:boolean,form:boolean,closed:boolean,profile:string,bends:Bend[],turns:number[],stock:boolean,
 tail:Amount,clear:Amount,blank:Amount,overrun:number,edge:Amount,tire:Amount
}
export type JointOption={
 bridge:{id:string,a:V,b:V,gap:Amount,blank:Amount,ok:boolean}|null,
 kind:string,patch:Patch,affected:string[],applicable:boolean,blocks:string[],issues:Issue[],root:number,
 station:Amount,ring:Amount,crank:Amount,minGap:Amount,meetsGap:boolean,rows:SideCheck[]
}
export type JointTrials={tube:string,current:JointOption,options:JointOption[],tried:number,already:boolean,clear:number,
 target:number,step:number,range:number,attached:boolean,linked:boolean,note:string}
export const side=(id:string)=>id.endsWith('L')?'Non-drive':'Drive'
export const formatCheck=(v:Amount,d=2)=>v==null?'—':fmt(v,d)
export const checkMM=(v:Amount)=>v==null?'—':formatCheck(v)+' mm'
export const sideOf=(o:JointOption,id:string)=>o.rows.find(r=>r.id===id)!
export const bEnd=(o:JointOption,id:string)=>sideOf(o,id).ends.find(p=>p.end==='B')
export const labelOf=(o:JointOption)=>({
 current:'Current joint',bends:'Move bends',inward:'Move inward',farther:'Increase distance',nearer:'Reduce distance',
 target:'Meet gap target',gap:'More clearance',custom:'Custom position'
} as Record<string,string>)[o.kind]||'Alternative'
export const differences=(o:JointOption,top:boolean)=>{
 const g=o.patch.g
 return [g?.csRoot!=null||g?.ssRoot!=null?compact(o.root)+' mm from center':'',
  g?.ssDrop!=null?compact(g.ssDrop)+' mm'+(top?' forward':' drop'):'',o.patch.tubes?'Move bends':''].filter(Boolean).join(' · ')
}
export type Measure=[string,Amount,Amount,number?,string?]
export function compareJoint(r:JointTrials,o:JointOption,id:string,top:boolean){
 const a=r.current,b=o,x=sideOf(a,id),y=sideOf(b,id)
 const list:Measure[]=[
  ['From center plane',a.root,b.root],
  ...a.station==null?[]:[[top?'Forward on top tube':'Drop from reference',a.station,b.station] as Measure],
  ['Last bend to B',x.bends.length?x.tail:null,y.bends.length?y.tail:null],
  ['Straight after cut',x.clear,y.clear,r.clear],
  ['Finished length¹',x.blank,y.blank],
  ['Drive tire gap',a.rows[0].tire,b.rows[0].tire,r.target],
  ['Non-drive tire gap',a.rows[1].tire,b.rows[1].tire,r.target],
  ...id.startsWith('cs')?[['Ring gap',a.ring,b.ring,r.target],['Crank gap',a.crank,b.crank,r.target]] as Measure[]:[],
  ['Edge to center plane²',x.edge,y.edge,0]
 ]
 for(const [i,b] of y.bends.entries()){
   const p=x.bends[i]
   if(!p)continue
   if(y.profile==='feed'&&Math.abs(p.straight-b.straight)>1e-6)list.push(['Straight into bend '+(i+1),p.straight,b.straight])
   if(y.profile!=='feed'&&Math.abs(p.at-b.at)>1e-6)list.push(['Bend '+(i+1)+' station',p.at,b.at,undefined,'%'])
   if(y.turns[i]!=null&&Math.abs((x.turns[i]??-1)-y.turns[i])>1e-6)list.push(['Bend '+(i+1)+' angle',x.turns[i]??null,y.turns[i],undefined,'°'])
 }
 return list.filter(([,a,b])=>a!=null||b!=null)
}
export function sideIssues(r:JointTrials,o:JointOption){
 const blocks=new Set(o.blocks)
 if(o.bridge&&!o.bridge.ok)blocks.add('Resolve the bridge and its clearance before fabrication.')
 if(o.bridge?.gap!=null&&o.bridge.gap<r.target)blocks.add('Bridge tire gap '+checkMM(o.bridge.gap)+' is below target.')
 for(const row of o.rows)for(const m of row.marks)if(m.holds.length)blocks.add(side(row.id)+' · '+m.label+' · '+m.holds.join(' '))
 if(o.minGap!=null&&o.minGap<r.target)blocks.add('Lowest gap '+checkMM(o.minGap)+' is below '+compact(r.target)+' mm.')
 if(o.rows.some(a=>a.closed&&!a.stock&&o.affected.includes(a.id)))blocks.add('Recheck tube stock for the proposed lengths.')
 if(o.rows.some(a=>a.attached&&!a.closed&&!o.affected.includes(a.id)))blocks.add('The opposite stay remains on hold.')
 return [...blocks]
}
export function trialSheet(ctx:PrintCtx,r:JointTrials,o:JointOption,id:string){
 const q=newSheet(ctx,'Compare · '+shopName(id)),m=pageMargin(ctx),w=q.w-2*m,top=ctx.doc.design.g.ssMount==='topTube'
 const y=head(q,ctx,'Stay comparison   /   '+shopName(id),'Current and proposed B joints. Look into end B with the single stripe up. Dashed arcs show flagged regions.','Design trial   /   mm')
 const list=compareJoint(r,o,id,top)
 const issues=sideIssues(r,o),a=bEnd(r.current,id),b=bEnd(o,id)
 const row=Math.min(6.85,(q.h-y-m-134)/(list.length+1))
 const h=Math.min(90,(q.h-m-46-y-(list.length+1)*row)/2-4)
 if(!a||!b)throw Error('Choose a stay with a modeled B joint.')
 const left=w*.42
 for(const [i,p] of [a,b].entries()){
   const at=y+i*(h+4)
   q.fill(m,at,22,h,C.sheet)
   q.text(m+11,at+h*.5+.9,i?'TRIAL':'CURRENT',3.2,C.navy,'bold','middle',19)
   contactPanel(q,m+22,at,w-22,h,p)
 }
 const pos=y+(h+4)*2
 const col=[3,left+w*.13,left+w*.34,w-3]
 q.fill(m,pos,w,row,C.dark)
 for(const [j,t] of ['Measure','Current','Trial','Minimum'].entries())q.text(m+col[j],pos+.71*row,t,3.13,C.paper,'bold',j?'end':'start')
 for(const [i,[title,before,after,min,unit]] of list.entries()){
   const t=pos+(i+1)*row
   if(i%2===0)q.fill(m,t,w,row,C.sheet)
   q.text(m+3,t+.73*row,title,3.08,C.ink,'plain','start',left)
   for(const [j,v] of [before,after,min].entries()){
     const color=v!=null&&min!=null&&v<min-1e-5?C.red:j===1?C.blue:C.ink
     q.num(m+col[j+1],t+.73*row,v==null?'—':fmt(v,2)+(unit||''),3.12,color,'end',w*.184)
   }
 }
 const notes=q.h-m-38
 const desc=issues.length?issues.slice(0,2).join(' '):'Compare the real tire, crank, dropouts and die grip in the fixture before applying changes.'
 note(q,{x:m,y:notes,w,h:27},'DESIGN ONLY    /    '+(o.applicable?'Proposed edit':'HOLD')+'    /    '+differences(o,top),[
   desc,'1. Length runs between tips or to the other datum. Add stock for end preparation and workholding.',
   '2. Edge estimate uses the full width before notching. Missing entries are unavailable.',
   'Check both sides and every held joint in the design. Regenerate bend records and setup sheets after changes.'
 ],!o.applicable||!!issues.length)
 foot(q,ctx,'Velodraft    /    Stay comparison    /    '+side(id)+'    /    Do not use as a cut sheet')
 return q
}
