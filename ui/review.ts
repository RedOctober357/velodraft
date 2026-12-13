import type {Card} from './Projects'
import {Issue,shortName} from './types'
import {fmt,compact} from './math'
import {csv} from './output/tables'

type Limit={tube:string,gap:number,station:number,measured:boolean}
export const pairReasons={layout:'Failed bend layout',bend:'Notch enters bend',receiver:'Receiver or contour hold',bridge:'Bridge check'}
export type PairFlag={id:string,end?:string,reason:keyof typeof pairReasons}
export const pairFlagText=(f:PairFlag)=>[shortName(f.id),f.end,pairReasons[f.reason]].filter(Boolean).join(' · ')
export type Audit={
 pairFlags?:PairFlag[],
 issues:Issue[],imports:string[],post:string,travel:number,postInsertion:number,postAvailable:number,allowance:number,
 postMargin:number,postMinimum:number,collar:number,bossStop:number|null,fittingStop:number|null,
 fittings:number,off:number,gapTarget:number,referenceCrank?:boolean,tire:Limit|null,ring:Limit|null,arm:Limit|null,heldStays:string[]
}
export type ReviewItem=Omit<Issue,'level'>&{level:'error'|'warning'|'note'}
export type Result={c:Card,items:ReviewItem[],count:number,info:number}
export const categories=[['all','All files'],['holds','Holds'],['bend','Stay layouts'],['cut','Miters'],['gap','Clearance'],['post','Seatpost'],['parts','Fittings'],['import','Import notes']] as const
export function topic(i:ReviewItem){
 const target=i.target||'',area=i.area
 if(target.startsWith('cut/'))return 'cut'
 if(target.startsWith('fitting/')||target==='mounts')return 'parts'
 if(target==='post'||target==='saddle')return 'post'
 if(target==='clearance'||target==='ringGap'||target==='armGap'||target==='fork'||target==='bridgeGap')return 'gap'
 if(target==='bend'||target.startsWith('relief/')||area==='cbr'||area==='sbr')return 'bend'
 if(target==='import')return 'import'
 return 'other'
}
export function action(i:ReviewItem){
 const key=i.target||''
 if(key.startsWith('cut/'))return 'Notching · '+shortName(i.area)+' · '+key.slice(-1)
 if(key.startsWith('relief/'))return 'Stay relief · '+key.split('/')[1]
 if(key.startsWith('fitting/'))return 'Cable guides · '+key.split('/')[1]
 if(key==='mounts')return 'Cargo'
 if(key==='post')return 'Seatpost'
 if(key==='saddle')return 'Saddle'
 if(key==='fork'||i.area==='fork')return 'Fork'
 if(i.area==='cbr'||i.area==='sbr')return 'Stay bridge'
 if(key==='ringGap')return 'Chainring'
 if(key==='armGap')return 'Crank arms'
 if(key==='clearance')return 'Clearance'
 if(key==='bend')return /^(cs|ss)/.test(i.area)?'Stays · '+shortName(i.area):'Tubes · '+shortName(i.area)
 if(key==='stock')return 'Tube stock'
 if(key==='import')return 'Source notes'
 if(i.area==='wheels')return 'Wheels'
 if(i.area==='open')return 'Read error'
 return 'Design checks'
}
export function rank(i:ReviewItem){
 const k=i.target||''
 return (i.level==='note'?40:i.level==='warning'?20:0)+(k.startsWith('fitting/')?0:k==='post'?1:k==='bend'?2:k.startsWith('cut/')?3:topic(i)==='gap'?4:5)
}
export function result(c:Card):Result{
 const r=c.review
 const rows:ReviewItem[]=c.error?[{level:'error',area:'open',text:c.error}]:[
   ...r?.issues||[],...(r?.imports||[]).map(text=>({level:'note' as const,area:'source',target:'import',text}))
 ]
 const items=rows.sort((a,b)=>rank(a)-rank(b))
 return {c,items,count:items.filter(v=>v.level==='error').length,info:items.filter(v=>v.level==='note').length}
}
export const included=(r:Result,k:string)=>k==='all'||(k==='holds'?!!r.count:r.items.some(i=>topic(i)===k))
export const title=(k:string)=>categories.find(([id])=>id===k)?.[1]||'Review'
export const primary=(r:Result,k:string)=>r.items.find(i=>topic(i)===k)||r.items[0]
export const status=(r:Result)=>r.c.error?'Read error':r.count?'Hold':r.items.length>r.info?'Review':r.info?'Notes':'Clear'
export const gapText=(l:Limit|null)=>l?fmt(l.gap,2)+' · '+shortName(l.tube):'—'
export const files=(list:Card[])=>list.map(result).sort((a,b)=>(a.c.error?-1:a.count?0:a.items.length>a.info?1:a.info?2:3)-(b.c.error?-1:b.count?0:b.items.length>b.info?1:b.info?2:3)||
  (a.items.length&&b.items.length?rank(a.items[0])-rank(b.items[0]):0)||b.count-a.count||b.c.modified-a.c.modified)
export function reviewCSV(list:Result[]){
 return csv({title:'Workshop review',columns:['File','Design','Result','Level','Tool','Tube or area','Finding','Stays needing bend correction','Gap target mm',
   'Tire to valid stays mm','At stay','Station from A mm','Ring mm','Arm mm','Insertion mm (negative = short)','Stop mm','Routing mm','Post margin mm','Fitting stop mm','Active fittings','Fittings off','Hidden crank reference','Stay and bridge checks'],
   rows:list.flatMap(row=>{
     const {c,items}=row
     const r=c.review
     return (items.length?items:[undefined]).map(v=>[c.relative,c.name,status(row),
         v?.level,v?action(v):'',v?.area,v?.text,r?.heldStays.map(shortName).join(', '),r?.gapTarget,
         r?.tire?.gap,r?.tire?.tube,r?.tire?.station,r?.ring?.gap,r?.arm?.gap,r?.postInsertion,r?.postAvailable,r?.allowance,r&&r.postInsertion>0?r.postMargin:null,r?.fittingStop,r?.fittings,r?.off,r?.referenceCrank?'Check':'',r?.pairFlags?.map(pairFlagText).join(' | ')])
   })})
}
