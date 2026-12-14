import {cutGroups} from './rackSearch'
import {Arm,pathKey,armCodes} from './linkage/members'
import {pairedStock,Tube,Scene,Schedule,profile,activeIds,shopName} from './types'
import {commonCrop,endButts,variableOD,stateName} from './stockFit'
import {formatOD,diameters} from './stock'
import {compact} from './math'
import {stockError,crossSize,stationCross} from './sections'
import {csv} from './output/csv'

export type Section=Pick<Tube,'material'|'spec'|'customDensity'|'h'|'w'|'h2'|'w2'|'wall'|'wa'|'wb'|'la'|'lb'|'ta'|'tb'|'sections'>
export type Lot=Section&{key:string,name:string,length:number,loss:number,qty:number}
export type StockRack={kerf:number,items:Lot[]}
export const emptyRack:StockRack={kerf:0,items:[]}
export const isSingle=(v:Section)=>endButts(v)||variableOD(v)
export const rackProfile=(t:Section):Section=>{
 const {material,spec,customDensity,h,w,h2,w2,wall,wa,wb,la,lb,ta,tb}=t
 return {material,spec,customDensity,h,w,h2,w2,wall,wa,wb,la,lb,ta,tb,...t.sections?.length?{sections:t.sections}:{}}
}
export const newLot=(t:Tube):Lot=>({
 ...rackProfile(t),key:globalThis.crypto?.randomUUID?.()||'rack-'+Date.now().toString(36),
 name:(t.spec||t.material+' '+diameters(t)+' · '+compact(t.wall,3)+' wall').slice(0,78),
 qty:1,length:t.stock,loss:t.loss
})
export const ident=(v:Section)=>{
 // Keep oval orientation, material, spec and nominal butt wall gauges.
 // Permit a measured butt length to differ from a design datum length.
 const normal=(s:string)=>s.trim().toLowerCase()
 return JSON.stringify([normal(v.material),normal(v.spec),v.customDensity||baseDensity(v.material),v.h,v.w,v.h2,v.w2,v.wall,
    v.la||v.ta?v.wa:null,v.lb||v.tb?v.wb:null,v.sections?.map(s=>[s.at,s.shape,s.h,s.w,s.radius??null])??null])
}
export function validateLot(l:Lot){
 if(!l.name.trim()||l.name.length>100||!l.material.trim()||l.material.length>48||new TextEncoder().encode(l.spec).length>240||!l.key.trim()||l.key.length>80||
   [l.name,l.material,l.spec,l.key].some(s=>/[\x00-\x1F\x7F-\x9F]/.test(s)))return 'Enter a name, material and optional stock ID.'
 if(l.sections?.length){
    const issue=stockError(l.sections,l.length-l.loss,l)
    if(issue)return issue
 }
 if(l.length<=0||l.length>50000||l.loss<0||l.loss>=l.length)return 'Usable length must be positive.'
 if(!Number.isInteger(l.qty)||l.qty<0||l.qty>999)return 'Enter a whole quantity between 0 and 999.'
 if([l.h,l.w,l.h2,l.w2].some(s=>s<2||s>300)||[l.wall,l.wa,l.wb].some(s=>s<.0001||s>30))return 'Check outside dimensions and wall thicknesses.'
 if(2*l.wall>=Math.min(l.h,l.h2,l.w,l.w2)||2*l.wa>=Math.min(l.h,l.w)||2*l.wb>=Math.min(l.h2,l.w2))return 'These walls leave no opening.'
 if([l.la,l.lb,l.ta,l.tb].some(s=>s<0)||l.la+l.lb+l.ta+l.tb>l.length-l.loss+.000001)return 'Butts and transitions must fit in the usable length.'
 if(typeof l.customDensity!=='number'||l.customDensity<0||l.customDensity>40||Object.values(l).some(n=>typeof n==='number'&&!Number.isFinite(n)))return 'Check the numeric fields.'
 return ''
}
export const match=(t:Tube,l:Lot)=>ident(t)===ident(l)&&isSingle(t)===isSingle(l)
export const follows=(t:Tube,l:Lot)=>match(t,l)&&t.stock===l.length&&t.loss===l.loss&&
 (!endButts(t)||t.rawButts&&l.la===t.la&&l.lb===t.lb&&l.ta===t.ta&&l.tb===t.tb)
export const takeLot=(l:Lot):Partial<Tube>=>({
 stock:l.length,loss:l.loss,rawButts:endButts(l),crop:0,
 la:l.la,lb:l.lb,ta:l.ta,tb:l.tb,...l.la||l.ta?{wa:l.wa}:{},...l.lb||l.tb?{wb:l.wb}:{}
})
export type Requirement={
 id:string,t:Tube,sc?:Schedule,arm?:Arm,reason?:string,length:number,single:boolean,assigned:boolean,blocked:boolean,
 message:string,pair?:ReturnType<typeof commonCrop>,source?:{lot:Lot,number:number,proposal:boolean},group?:number,
}
export type Piece={item:Requirement,at:number,end:number}
export type Bar={trial?:boolean,lot:Lot,number:number,used:number,waste:number,left:number,parts:Piece[]}
export type Use=Scene&{runs:Record<string,Schedule>,rack?:StockRack}
export type Plan={needs:Requirement[],bars:Bar[],assigned:number,unmatched:number,held:number,sourceCount:number,kerf:number,offcut:number,used:number}

// Match the engine's Tube::density default in g/cm³. An explicitly
// measured gauge can use the same rack profile as the nominal value.
function baseDensity(k:string){
 return ({Steel:7.85,Stainless:7.95,Aluminium:2.70,Aluminum:2.70,Titanium:4.51,Carbon:1.55} as Record<string,number>)[k]??0
}
export const edgeNames=(r:Requirement)=>r.arm?.code||'AB'
export const feedEdge=(r:Requirement)=>r.arm?.code[0]??r.sc?.from??'—'
export function armNeed(arm:Arm):Requirement{
 const id=pathKey(arm),{material,od,wall,density,spec}=arm
 const t:Tube={label:shopName(id),material,spec:spec??'',customDensity:density===baseDensity(material)?0:density,
   h:od,w:od,h2:od,w2:od,wall,wa:wall,wb:wall,ta:0,tb:0,la:0,lb:0,taper:0,taperStart:0,crop:0,
   stock:0,loss:0,rawButts:false,reverse:false,mode:'',bends:[]}
 const reason=arm.holds[0]||(arm.missing.length?'Measure targets at '+arm.missing.join(' and ')+'.':'')||
   (!arm.wrapReady||!arm.blank?'Check the tube path and both end setups.':
   !material.trim()||material.length>48?'Set a material on this arm (up to 48 characters).':
   material==='Custom'&&!t.spec.trim()?'Name the custom stock in Supplier / stock number.':'')
 return {id,arm,t,length:arm.blank||0,assigned:false,single:false,blocked:!!reason,reason,message:reason?'Hold':'Need stock'}
}
// Covered arms are already priced as separate blanks or shares of a bar.
// The remaining basic members have no independently verified blank yet.
export function unplannedLinks(doc:Use['doc'],needs:Requirement[]){
 const a=doc.design.linkage
 if(!a)return []
 const pairs=armCodes(a.layout).filter(code=>!needs.some(r=>r.arm?.code===code))
 return [...pairs.map(p=>p+' pair'),...a.hardware.bridge?['Bridge']:[],...a.brake==='arm'?['Brake arm + rod']:[]]
}

// Start with a measured blank and the same physical tip offsets as
// the native schedule. Nothing in the project changes during review.
export function positionLot(ctx:Use,r:Requirement,l:Lot){
 if(r.arm)return
 const {doc,s,runs}=ctx
 const linked=pairedStock(r.id,doc.design.g.asymmetric)
 const ids=linked?[r.id.slice(0,2),r.id.slice(0,2)+'L']:[r.id]
 if(!match(r.t,l)||validateLot(l))return
 const usable=l.length-l.loss
 let lo=0,hi=usable,a=Infinity,b=Infinity,center=0
 for(const id of ids){
   const sc=runs[id],p=sc?.placement,m=s.tubes[id]
   if(!p||sc.error||sc.provisional||!m?.pattern_ok||!m.form_ok||sc.tipAFromEdge==null||sc.tipBFromEdge==null)return
   const spare=usable-m.blank
   const tail=spare-sc.tipBFromEdge
   lo=Math.max(lo,sc.tipAFromEdge)
   hi=Math.min(hi,tail)
   center+=(sc.tipAFromEdge+tail)/(2*ids.length)
   if(l.la||l.ta){
      const wall=l.la-(m.stock_plan.deep_a-m.trim_a)
      a=Math.min(a,wall)
      hi=Math.min(hi,wall-p.margin)
   }
   if(l.lb||l.tb){
      const wall=l.lb-(m.stock_plan.deep_b-m.trim_b)-spare
      b=Math.min(b,wall)
      lo=Math.max(lo,p.margin-wall)
   }
 }
 if(lo>hi+1e-6)return
 const best=isFinite(a)?isFinite(b)?(a-b)/2:lo:isFinite(b)?hi:center
 const crop=Math.max(lo,Math.min(hi,best))
 return {lo,hi,crop,linked,a:isFinite(a)?a-crop:null,b:isFinite(b)?b+crop:null}
}

const up=(mm:number)=>Math.ceil(mm*100-1e-6),down=(mm:number)=>Math.floor(mm*100+1e-6)
const usable=(l:Lot)=>down(l.length-l.loss)
type Choice={bars:number,total:number,prev?:Choice,lot?:Lot,subset?:number,number?:number}
// Exact subset DP for short lists. For large lists use a bounded
// search of interchangeable bar groups and mark any unproven result.
// Each physical length may be used once. With the same coverage prefer
// fewer full lengths and then consume the smallest usable total.
export function packUniform(needs:Requirement[],lots:Lot[],saw:number){
 const n=needs.length,kerf=up(saw)
 if(!n||!lots.length)return []
 function layout(lot:Lot,number:number,work:Requirement[]):Bar{
   let x=0,used=0
   const parts=work.sort((a,b)=>b.length-a.length).map(item=>{
     const at=x,len=up(item.length),end=x+len
     used+=len;x=end+kerf
     return {item,at:at/100,end:end/100}
   })
   const left=Math.max(0,usable(lot)-x)
   return {lot,number,used:used/100,waste:(usable(lot)-used-left)/100,left:left/100,parts}
 }
 const sizes=needs.map(r=>up(r.length))
 if(n>10){
    const stock=lots.flatMap(lot=>Array.from({length:Math.min(n,lot.qty)},(_,j)=>({lot,number:j+1})))
    const {groups,complete}=cutGroups(sizes,stock.map(s=>usable(s.lot)),kerf)
    return groups.map(({bar,parts})=>{
       const {lot,number}=stock[bar]
       const out=layout(lot,number,parts.map(j=>needs[j]))
       if(!complete)out.trial=true
       return out
    })
 }
 const top=(1<<n)-1
 const count=[0],length=[0]
 for(let j=1;j<=top;j++){
   const bit=j&-j,i=31-Math.clz32(bit)
   count[j]=count[j^bit]+1
   length[j]=length[j^bit]+sizes[i]
 }
 const dp:(Choice|undefined)[]=Array(top+1);dp[0]={bars:0,total:0}
 const inventory=[...lots].sort((a,b)=>usable(a)-usable(b))
 const one=inventory.find(lot=>lot.qty>0&&usable(lot)>=length[top]+(n-1)*kerf)
 if(one)dp[top]={bars:1,total:usable(one),prev:dp[0],lot:one,number:1,subset:top}
 for(const lot of one?[]:inventory){
    const size=usable(lot)
    const fits=sizes.reduce((bits,x,i)=>x<=size?bits|(1<<i):bits,0)
    if(!fits)continue
    for(let number=1;number<=Math.min(n,lot.qty);number++){
       let improved=false
       for(let mask=top-1;mask>=0;mask--){
         const before=dp[mask];if(!before)continue
         const free=(top^mask)&fits
         for(let add=free;add;add=(add-1)&free){
            if(length[add]+(count[add]-1)*kerf>size)continue
            const old=dp[mask|add],bars=before.bars+1,total=before.total+size
            if(old&&(bars>old.bars||bars===old.bars&&total>=old.total))continue
            improved=true;dp[mask|add]={bars,total,prev:before,lot,number,subset:add}
         }
       }
       if(!improved)break
    }
 }
 let best=0
 for(let key=1;key<=top;key++){
   if(!dp[key])continue
   const a=dp[key]!,b=dp[best]!
   if(count[key]>count[best]||count[key]===count[best]&&(
     length[key]>length[best]||length[key]===length[best]&&(a.bars<b.bars||a.bars===b.bars&&a.total<b.total)))best=key
 }
 const out:Bar[]=[]
 let cursor=dp[best]
 while(cursor?.lot&&cursor.subset){
    const {lot,subset}=cursor
    out.push(layout(lot,cursor.number!,needs.filter((_,i)=>subset&(1<<i))))
    cursor=cursor.prev
 }
 return out.reverse()
}

export function rackPlan(ctx:Use,selection?:string[]):Plan{
 const rack=ctx.rack??emptyRack
 const {doc,s,runs}=ctx
 const all=activeIds(doc.design,s).filter(id=>id!=='ht'&&id!=='bb'&&(!selection||selection.includes(id)))
 const needs:Requirement[]=all.map(id=>{
   const t=profile(doc.design,id),m=s.tubes[id],sc=runs[id],p=sc?.placement
   const blocked=!sc||!!sc.error||sc.provisional||!m.form_ok||!m.pattern_ok||!p||sc.total<=0
   const single=isSingle(t),assigned=t.stock>0
   const pair=commonCrop(runs,id,doc.design.g.asymmetric)
   const message=blocked?'Hold':p?.balance!=null&&!pair?'Check pair':assigned&&p?stateName(p):single?'Need blank':'Need stock'
   return {id,t,sc,blocked,message,single,assigned,pair,length:blocked?0:sc.total}
 })
 for(const m of s.motion?.armTubes??[])if(!selection||selection.includes(pathKey(m)))needs.push(armNeed(m))
 const items=rack.items.filter(l=>!validateLot(l)).sort((a,b)=>usable(a)-usable(b))
 const used=new Map<Lot,number>()
 // A stock length already entered on the drawing is a dedicated blank.
 // Associate exact measured matches first, before unassigned candidates.
 const reserve=(r:Requirement,lot:Lot,proposal:boolean)=>{
   const number=(used.get(lot)||0)+1
   used.set(lot,number);r.source={lot,number,proposal}
 }
 const free=(l:Lot)=>(used.get(l)||0)<l.qty
 for(const r of needs.filter(v=>v.assigned)){
    const l=items.find(l=>free(l)&&follows(r.t,l))
    if(l)reserve(r,l,false)
    else if(!r.blocked&&items.some(l=>follows(r.t,l)))r.message='Check quantity'
 }
 // A linked pair needs two copies of one measured profile and one
 // crop that works for both ends on both sides. Never split a butted
 // blank into several tubes, even when its total length is sufficient.
 const bySize=needs.filter(v=>!v.blocked&&v.single&&!v.assigned).sort((a,b)=>b.length-a.length)
 for(const r of bySize){
   if(r.source)continue
   const linked=pairedStock(r.id,doc.design.g.asymmetric)
   const together=linked?bySize.filter(v=>v.id.slice(0,2)===r.id.slice(0,2)):[r]
   const lot=items.find(l=>l.qty-(used.get(l)||0)>=(linked?2:1)&&positionLot(ctx,r,l))
   if(lot){
      for(const x of together){reserve(x,lot,true);x.message='Try blank'}
   }else if(items.some(l=>positionLot(ctx,r,l)))r.message='Check quantity'
   else if(items.some(l=>l.qty&&match(r.t,l)))r.message='Check fit'
 }
 const groups=new Map<string,Requirement[]>()
 for(const r of needs.filter(v=>!v.blocked&&!v.single&&!v.assigned)){
   const key=ident(r.t)
   groups.set(key,[...groups.get(key)??[],r])
 }
 const bars:Bar[]=[]
 for(const [key,members] of groups){
   const remaining=items.filter(l=>!isSingle(l)&&free(l)&&ident(l)===key).map(l=>({...l,qty:l.qty-(used.get(l)||0)}))
   if(rack.kerf<=0){
      for(const r of members)if(remaining.some(l=>usable(l)>=up(r.length)))r.message='Set kerf'
      continue
   }
   const result=packUniform(members,remaining,rack.kerf)
   for(const bar of result){
     const original=items.find(l=>l.key===bar.lot.key)!
     bar.number+=used.get(original)||0
     bar.lot=original
     bars.push(bar)
     for(const {item} of bar.parts){
       item.group=bars.length;item.source={lot:bar.lot,number:bar.number,proposal:false};item.message='Cut '+bars.length
     }
   }
 }
 return {needs,bars,kerf:rack.kerf,assigned:needs.filter(v=>v.assigned&&v.message!=='Check quantity'&&!v.blocked).length,
   held:needs.filter(v=>v.blocked).length,unmatched:needs.filter(v=>!v.blocked&&(!v.assigned&&!v.source||v.message==='Check quantity')).length,
   sourceCount:bars.length+needs.filter(v=>v.source&&!v.group).length,
   offcut:bars.reduce((a,b)=>a+b.left,0),used:bars.reduce((a,b)=>a+b.used,0)}
}
export const sectionText=(t:Section)=>[t.material,t.sections?.length?crossSize(stationCross(t.sections[0]))+' → '+crossSize(stationCross(t.sections.at(-1)!))+' · '+t.sections.length+' sections':formatOD(t.h,t.w)+(variableOD(t)?' → '+formatOD(t.h2,t.w2):''),compact(t.wall,3)+' wall'].join('  ·  ')
export const sourceName=(r:Requirement)=>r.source?r.source.lot.name+' #'+r.source.number:r.assigned?'In drawing':'—'
export const rackLength=(mm:number)=>up(mm)/100
export function stockCSV(plan:Plan){
 const moving=plan.needs.some(r=>r.arm)
 return csv({title:'Stock planner',columns:['Tube','Status','Source','Material','Stock ID','Section','Blank mm',moving?'Start on bar mm':'A from start of bar mm',moving?'Finish on bar mm':'B from start of bar mm','Feed end','Kerf mm','Crop A to tip mm','Crop B to tip mm','Usable A to blank mm','Usable B to blank mm','Proposed A crop mm','Minimum butt mm','Check',...moving?['Start letter','Finish letter']:[],'Layout kerf mm'],
  rows:plan.needs.map(r=>{
    const p=r.assigned&&!r.blocked?r.sc?.placement:null
    const part=r.group?plan.bars[r.group-1].parts.find(x=>x.item===r):undefined
    return [shopName(r.id),r.message,sourceName(r),r.t.material,r.t.spec,sectionText(r.t),!r.blocked?rackLength(r.length):null,part?.at,part?.end,feedEdge(r),part?plan.kerf:null,
     p?.current,p?.cropB,p?.roughA,p?.roughB,r.pair?.balance,p?.margin,r.blocked?r.reason||r.sc?.error||'Resolve contours':r.group&&plan.bars[r.group-1].trial?'Trial layout. Check other stock combinations.':r.source?.proposal?'Confirm actual profile and position before use.':p?.note||'Verify material and stock.',...moving?[...edgeNames(r)]:[],part?rackLength(plan.kerf):null]
  })})
}