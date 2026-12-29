import {modelName,fitting} from './linkage/fit'
import type {Doc,Schedule,Scene} from './types'
import {profile,shopName} from './types'
import {fileKey,stamp,today,uid} from './bench'
import {Plan,rackPlan,rackProfile,unplannedLinks,sectionText,StockRack} from './rack'
import {compact} from './math'
import {bossPattern} from './mountModel'
import {csv} from './output/tables'
import {selectedPart,Family} from './partData'

// Monetary amounts are integer cents. Quantity is in thousandths (including
// mm when buying by the meter). Percentages use hundredths of a percent.
// Round once per extension, once for waste, then once at the selling price.
export type PriceMode='markup'|'margin'
export const currencyCodes=['USD','CAD','EUR','GBP','AUD','NZD']
export const groups=['Stock','Frame','Components','Labor','Services','Overhead'] as const
export type Category=typeof groups[number]
export const units=['each','m','h','lot','pair']
export type CostLine={
 key:string,identity:string,group:Category,label:string,unit:string,qty:number,rate:number|null,
 source:string,revision:string,ref:string,actualQty:number|null,actualRate:number|null,
 length?:number,allocated?:number,hold?:string,custom?:boolean,match?:string
}
export type Estimate={
 key:string,project:string,name:string,revision:string,basis:string,date:string,money:string,mode:PriceMode,
 stock:'purchased'|'allocated',scope:'frame'|'full',percent:number,waste:number,rows:CostLine[],
 title:string,client:string,shop:string,terms:string,privateNote:string
}
export type Quote={key:string,ref:string,date:string,record:Estimate,cost:number,price:number}
export const formatCost=(n:number|null)=>n==null?'—':(n/100).toFixed(2)
export const cash=(n:number|null,c:string)=>n==null?'—':c+' '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
export const quantity=(n:number)=>compact(n/1000,3)
export function numeric(text:string,digits:number,max=1e9){
 const cleaned=text.trim().replace(',','.')
 if(!cleaned)return null
 if(!new RegExp('^(?:[0-9]+(?:[.][0-9]{0,'+digits+'})?|[.][0-9]{1,'+digits+'})$').test(cleaned))return NaN
 const [a,b='']=cleaned.split('.')
 const n=Number(a||0)*10**digits+Number(b.padEnd(digits,'0'))
 return Number.isSafeInteger(n)&&n<=max?n:NaN
}
function extend(a:number,b:number,den:number):number|null{
 if(![a,b,den].every(n=>Number.isSafeInteger(n)&&n>=0)||den<=0)return null
 const n=Number((BigInt(a)*BigInt(b)*2n+BigInt(den))/(2n*BigInt(den)))
 return Number.isSafeInteger(n)?n:null
}
export const charge=(cost:number,mode:PriceMode,pct:number)=>pct<0?null:mode==='margin'?extend(cost,10000,10000-pct):extend(cost,10000+pct,10000)
export const scoped=(e:Estimate)=>e.rows.filter(l=>e.scope==='full'||l.group!=='Components')
export const lineCost=(row:CostLine,actual=false)=>{
 const qty=actual?row.actualQty:row.qty,rate=actual?(row.actualRate??row.rate):row.rate
 if(actual&&qty===0)return 0
 if(rate==null||qty==null)return null
 return extend(qty,rate,1000)
}
export function costSummary(e:Estimate){
 const lines=scoped(e),unpriced=lines.filter(l=>l.rate==null),unrecorded=lines.filter(l=>lineCost(l,true)==null)
 const add=(a:CostLine[],actual=false)=>a.reduce((n,r)=>n+(lineCost(r,actual)??0),0)
 const subtotal=add(lines),actual=add(lines,true),stock=add(lines.filter(l=>l.group==='Stock'))
 const waste=extend(stock,e.waste,10000)
 const overflow=lines.some(l=>l.rate!=null&&lineCost(l)===null)||!Number.isSafeInteger(subtotal)||!Number.isSafeInteger(actual)||waste==null||!Number.isSafeInteger(subtotal+waste)
 const cost=overflow?null:subtotal+waste
 const price=cost==null||unpriced.length?null:charge(cost,e.mode,e.percent)
 return {subtotal,actual,stock,waste,cost,price,overflow,unpriced,unrecorded,held:lines.filter(r=>r.hold),
   margin:price!=null&&cost!=null&&price>0?(price-cost)/price*100:null,markup:price!=null&&cost!=null&&cost>0?(price-cost)/cost*100:null}
}
const family:Record<string,Family>={fork:'fork',headset:'headset',stem:'stem',bar:'bar',grips:'bar',
   frontWheel:'front',frontTire:'front',rearWheel:'rear',rearTire:'rear',cranks:'crank',rings:'crank',bbUnit:'shell',
   cassette:'gearing',chain:'gearing',rearMech:'gearing',frontMech:'gearing',shift:'gearing',
   brakes:'brake',frontRotor:'brake',rearRotor:'brake',post:'post',saddle:'saddle',remote:'post',dropouts:'hanger'}
export function partKey(doc:Doc,slot:string){
 if(slot==='cargo'||slot==='bags'){
   const set=slot==='cargo'?(doc.design.mounts??[]).filter(m=>m.enabled&&!m.mockup&&m.cargo).map(m=>[m.load??'bottle',m.width,m.length,m.rail??0,m.count,m.pitch]):
     (doc.design.bags??[]).filter(b=>b.enabled).map(b=>[b.kind,b.width,b.length,b.depth])
   const inventory=set.map(x=>JSON.stringify(x)).sort()
   const counts=new Map<string,number>()
   for(const [item] of set)counts.set(String(item),(counts.get(String(item))??0)+1)
   const names=Array.from(counts,([name,count])=>(count>1?count+'× ':'')+(name==='pockethv'?'Pocket Drive HV':name==='brad'?'B-RAD':name))
   const ref=set.length+' '+(slot==='bags'?'bag':'mounted load')+(set.length===1?'':'s')+' · '+names.join(', ')
   return {identity:stamp([slot,inventory]),ref}
 }
 const group=family[slot]
 const id=group&&doc.hardware.choices?.[group]
 const g=doc.design.g
 const tuned:Record<string,unknown>={
  post:[g.postDia,g.postType,g.postTravel,g.postLength,g.postShim],
  cranks:[g.crank,g.spindle,g.crankMount,g.qFactor],rings:[g.ring,g.ring2,g.ring3,g.chainLine],
  fork:[g.forkLength,g.forkMode,g.travel,g.rake,g.forkModel,g.forkTrim,g.forkArch,g.forkHub,g.forkAxle],
  frontTire:[g.frontBsd,g.frontTire,g.frontDia],rearTire:[g.rearBsd,g.rearTire,g.rearDia],
  frontWheel:[g.frontBsd,g.frontHub,g.frontSpokes,g.frontRim,g.frontErd],rearWheel:[g.rearBsd,g.hubWidth,g.rearSpokes,g.rearRim,g.rearErd,g.freehub],
  bar:[g.barStock,g.barWidth,g.barClamp,g.barRise],stem:[g.stem,g.stemClamp],cassette:[g.cassette,g.freehub],
  rearRotor:[g.rearRotor,g.rearRotorMount],frontRotor:[g.frontRotor,g.frontRotorMount],bbUnit:[g.spindle,g.bbWidth],
  chain:[g.drive,g.chainPitch,g.cassette,g.ring],saddle:[g.saddleLength,g.saddleWidth,g.saddleDepth,g.saddleShape,g.saddleNose],dropouts:[g.hubWidth,g.sliderModel,g.rearAxle]
 }
 const f=doc.design.forkBuild
 if(slot==='fork'&&f){
   const hardware=[f.kind,f.dropout,g.frontHub,g.frontAxle,f.outset,f.rise,f.shift,f.bossWidth,f.bossDiameter,f.span,f.insertion]
   return {identity:stamp([slot,hardware]),ref:[f.dropout==='socket'?'Socket ends':'End barrels',f.kind==='socket'?'Socket crown':'',g.frontAxle+' × '+g.frontHub+' mm'].filter(Boolean).join(' · ')}
 }
 const a=doc.design.linkage
 if(a&&['linkStock','rockers','shock','pivotHardware','idler'].includes(slot)){
  const k=a.hardware
  const eye=Math.hypot(a.points.E[0]-a.points.F[0],a.points.E[1]-a.points.F[1])
  const matched=k.plates?.enabled,custom=matched||Object.keys(k.banks||{}).length>0
  const {window:opening,secondWindow,...stack}=k.plates??{}
  const windows=matched&&(opening||secondWindow)?[opening,secondWindow]:[]
  const components=custom?[k.banks,...matched?[stack,k.rocker,k.boltF,k.widthF,k.gapF,k.spacerF,k.od]:[]]:[]
  const rockerSeats=(matched||Object.keys(k.banks||{}).some(id=>'CDGHJ'.includes(id)))?
    ['CDGHJ'.split('').map(id=>k.banks?.[id]?.bearing),...matched?[k.plates!.edge,k.plates!.density,k.boltF,
      'CDGHJ'.split('').map(id=>{const v=k.plates!.seats[id];return v&&[v.face,v.land,v.recess]})]:[]]:[]
  const detail:Record<string,[string,unknown]>={
    linkStock:[k.members?`${a.layout} · moving tubes · see arm table`:`${a.layout} · ${k.od} × ${k.wall} mm · paired stock`,[a.layout,k.od,k.wall,k.density,a.points,g.chainX,g.drop,g.hubWidth,k.offsets,k.flareAt,k.spread,k.upperSpread,k.bridge,k.bridgeAt,k.bridgeOd,a.brake,...(k.members?[k.members]:[])]],
    rockers:[`${a.layout} · ${k.rocker} mm plate${matched?a.layout==='six'?' · two pairs':' · one pair':''}${windows.length?' · with openings':''}`,[a.layout,k.rocker,k.bearingOd,...rockerSeats,...windows,...'CDFGHJ'.split('').map(id=>a.points[id])]],
    shock:[`${modelName(k)} · ${compact(eye,2)} × ${a.stroke} mm`,[k.shock,compact(eye,4),a.stroke,k.piggy,fitting(k),k.bodyAtF,...k.shockFit?[k.shockFit.reference]:[],k.boltE,k.boltF,k.widthE,k.widthF]],
    pivotHardware:[custom?'Individual pivot sizes · see suspension sheet':`${k.bearingCount} per pivot · ${k.bearingId} × ${k.bearingOd} × ${k.bearingWidth} mm`,[a.layout,k.bearingCount,k.bearingId,k.bearingOd,k.bearingWidth,k.tab,fitting(k),k.gapE,k.gapF,k.spacerE,k.spacerF,k.offsets,...components]],
    idler:[`${a.idlerTeeth} T · ${a.chain}`,[a.chain,a.idlerTeeth,a.under]]
  }
  const [ref,item]=detail[slot]
  return {identity:stamp([slot,item]),ref}
 }
 const name=group?selectedPart(doc,group).label:''
 return {identity:stamp([slot,id,tuned[slot]]),ref:[id,name].filter(Boolean).join(' · ')}
}
export function emptyLine(group:Category,label:string,revision:string,key=uid(),source='Shop',unit='each',qty=1000):CostLine{
 return {key,identity:key,group,label,revision,unit,qty,rate:null,source,ref:'',actualQty:null,actualRate:null}
}
const labor=['Design & setup','Stock prep','Forming','Notching','Fit & tack','Joining','Inspection & assembly']
export function initialEstimate(doc:Doc,path:string|undefined):Estimate{
 return {key:uid(),project:fileKey(doc,path),name:doc.name,revision:doc.revision,basis:'',date:today(),money:'USD',
    mode:'markup',scope:'frame',percent:2500,waste:0,stock:'purchased',rows:[],title:'Custom bicycle frame',client:'',shop:'',terms:'',privateNote:''}
}
type CostContext=Scene&{runs:Record<string,Schedule>,rack?:StockRack}
export const basis=(ctx:CostContext)=>stamp([ctx.doc.design,ctx.doc.hardware.choices,ctx.rack,
 ...ctx.s.motion?.armTubes?.length?['individual moving stock 1']:[],
 Object.entries(ctx.runs).map(([id,sc])=>[id,sc.cutLength,sc.total,sc.provisional]).sort()])
const mm=(v:number)=>compact(v,2)+' mm'
const lengthQ=(n:number)=>Math.max(0,Math.ceil(n-1e-7))
// Price matching also guards edited specifications that share a catalog ID.
// Quantities, ride position and appearance are deliberately not SKU keys.
export function priceSpec(doc:Doc,slot:string,identity:string){
 const extra:Record<string,RegExp>={
  'tube.bb':/^(bbWidth|bbStandard)$/, 'tube.ht':/^(headLength|headProfile|upperBore|lowerBore|headWaist|headTransition)$/,
  headset:/^(headset|steerer|crownRace|lowerBore|upperBore|lowerStack|upperStack)$/,
  fork:/^(fork.*|steerer|stanchion|rake|travel|crownDepth)$/,
  stem:/^(stem.*|barClamp|steerer|collar|collarDia)$/,bar:/^bar(Stock|Clamp|Rise|Style|Drop|Reach|Sweep|Upsweep|Straight|Width)$/,
  grips:/^gripWidth$/,frontWheel:/^front(Bsd|Hub|Rim.*|Spokes|Erd|Axle|Pattern|Cross.*|NativeRotor|Pd|Pn|Fd|Fn)$/,
  rearWheel:/^(rear(Bsd|Rim.*|Spokes|Erd|Axle|Pattern|Cross.*|NativeRotor|Pd|Pn|Fd|Fn)|hubWidth|freehub)$/,
  frontTire:/^front(Bsd|Tire|Dia)$/,rearTire:/^rear(Bsd|Tire|Dia)$/,
  cranks:/^(crank|crankMount|crankBcd|crankBolts|spindle|qFactor|arm|pedalHoles)$/,
  rings:/^(crankMount|ring.*|innerRingDia|thirdRingDia|chainLine|chainPitch)$/,bbUnit:/^(bbStandard|bbWidth|spindle)$/,
  pedals:/^pedal(Height|Stack|Width)$/,cassette:/^(cassette|freehub|gearCount|bigCog|smallCog)$/,
  rearMech:/^(mechModel|derailleur|hanger|gearCount|bigCog|shiftControl)$/,shift:/^(shiftControl|mechModel|gearCount)$/,
  brakes:/^(brakes|rearBrakeMount|frontBrakeMount)$/,rearRotor:/^(rearRotor.*|rotorThick)$/,frontRotor:/^(frontRotor.*|rotorThick)$/,
  post:/^post(Dia|Type|Length|Shim|Travel|Stack|Setback)$/,remote:/^postType$/,clamp:/^seat(Clamp|Collar.*)$/,
  saddle:/^saddle(Depth|Length|Width|Shape|Nose|Rails)$/,dropouts:/^(dropoutType|sliderModel|rearAxle|axleThread|hanger|hubWidth|rearBrakeMount)$/
 }
 const filter=extra[slot],g=doc.design.g
 const detail=filter?Object.fromEntries(Object.entries(g).filter(([k])=>filter.test(k))):null
 const other=slot==='fittings'?[(doc.design.mounts??[]).filter(r=>r.enabled&&!r.mockup).map(bossPattern),doc.design.routes]:slot.startsWith('tube.')?rackProfile(profile(doc.design,slot.slice(5))):null
 return stamp([slot,identity,detail,other])
}
// A rider's packing choice should never remove paid parts from a job or
// introduce a billable line for water and other contents.
export function inventoryItems(s:Scene['s']){
 const items=s.weights.items.filter(i=>i.key!=='contents')
 for(const [index,item] of s.weights.unloaded??[])items.splice(index,0,item)
 return items
}
export function makeLines(ctx:CostContext,plan:Plan=rackPlan(ctx)){
 const {doc,s}=ctx,rev=doc.revision
 const output:CostLine[]=[]
 const stock=(key:string,description:string,ref:string,source:string,full:number,used:number,spec:unknown,profile:unknown,hold?:string)=>{
    const length=lengthQ(full),allocated=lengthQ(used)
    output.push({...emptyLine('Stock',description,rev,key,source,'m',length),identity:stamp([key,spec]),match:stamp(['stock',profile]),ref,length,allocated,hold})
 }
 for(const bar of plan.bars){
    const {lot,number}=bar
    stock('bar.'+lot.key+'.'+number,lot.name+' #'+number,bar.parts.map(p=>shopName(p.item.id)).join(' + ')+' · '+mm(bar.left)+' offcut',
      'Stock rack',lot.length,lot.length-bar.left,lot.key,rackProfile(lot))
 }
 for(const r of plan.needs){
    if(r.group)continue
    const stockLot=r.source?.lot
    const sc=ctx.runs[r.id],length=r.arm?r.length:r.length||sc?.cutLength||s.tubes[r.id].length
    const paid=stockLot?.length||r.t.stock||length
    const held=r.blocked?r.reason||'Unresolved drawing. Confirm the billable length.':paid+.001<length?'Purchased length is shorter than this blank.':
      !stockLot&&!r.t.stock?'No purchased length recorded. Using blank length.':r.source?.proposal?'Rack proposal. Confirm stock.':''
    const loss=stockLot?.loss??(r.t.stock?r.t.loss:0)
    stock('tube.'+r.id,shopName(r.id),sectionText(r.t)+(r.arm?.spec?' · '+r.arm.spec:'')+' · '+(length?mm(length):'Unknown')+' blank',stockLot?.name??(r.t.spec||'Drawing'),paid,length+loss,
       [sectionText(r.t),r.t.spec,stockLot?.key],rackProfile(stockLot??r.t),held)
 }
 for(const i of inventoryItems(s)){
    if(i.key.startsWith('tube.')&&!['tube.bb','tube.ht'].includes(i.key))continue
    if(i.key==='joining'||['frameExtra','extras'].includes(i.key)&&!i.grams)continue
    const part=partKey(doc,i.key)
    if(i.key==='linkStock'&&plan.needs.some(n=>n.arm)){
      const basic=unplannedLinks(doc,plan.needs)
      if(basic.length)output.push({...emptyLine('Frame','Other moving tubes',rev,i.key,'Drawing'),
        identity:stamp([part.identity,basic]),ref:basic.join(' · ')+' · Excludes blanks in Stock'})
      continue
    }
    const tube=i.key.startsWith('tube.')?profile(doc.design,i.key.slice(5)):undefined
    const group=i.frame?(i.key==='finish'?'Services':'Frame'):'Components'
    const line=emptyLine(group,i.key==='fork'&&doc.design.forkBuild?'Fork hardware':i.label,rev,i.key,tube?.spec||'Drawing')
    const item={...line,...part,...['bags','cargo'].includes(i.key)?{unit:'lot'}:{},...tube?{ref:sectionText(tube),identity:stamp([i.key,tube.spec,sectionText(tube)])}:{}}
    output.push({...item,match:priceSpec(doc,i.key,item.identity)})
 }
 for(const name of labor)output.push(emptyLine('Labor',name,rev,'labor.'+name,'Shop','h',0))
 for(const [group,key,name] of [['Frame','consumables','Joining supplies'],['Services','outside','Subcontract work'],['Overhead','overhead','Shop overhead'],['Overhead','freight','Freight']] as const){
    output.push(emptyLine(group,name,rev,key,'Shop','lot'))
 }
 return output
}
export function refresh(e:Estimate,ctx:CostContext):Estimate{
 const before=new Map(e.rows.map(r=>[r.key,r]))
 const next=makeLines(ctx).map(l=>{
   const old=before.get(l.key)
   const price=old?.identity===l.identity&&(!old.match||old.match===l.match)?old:undefined
   const qty=l.group==='Stock'?(e.stock==='allocated'?l.allocated!:l.length!):price?.qty??l.qty
   return {...l,qty,...price?{source:price.source,rate:price.rate,actualQty:price.actualQty,actualRate:price.actualRate}:{}}
 })
 return {...e,basis:basis(ctx),name:ctx.doc.name,revision:ctx.doc.revision,date:today(),
   rows:[...next,...e.rows.filter(l=>l.custom)]}
}
// Older drafts do not have the stricter price match. Enrich only a bill
// that still belongs to the exact drawing and stock plan.
export function enrichDraft(current?:Estimate,fresh?:Estimate){
  if(!current||!fresh||current.basis!==fresh.basis)return current
  const known=new Map(fresh.rows.map(l=>[l.key,l]))
  return {...current,rows:current.rows.map(l=>{
    const item=known.get(l.key)
    return !l.match&&item?.match&&item.identity===l.identity?{...l,match:item.match}:l
  })}
}

export const stockMode=(e:Estimate,stock:Estimate['stock'])=>({...e,stock,rows:e.rows.map(l=>l.length!=null?{...l,qty:stock==='allocated'?l.allocated!:l.length}:l)})
export function freeze(e:Estimate):Quote{
 const {cost,price}=costSummary(e)
 if(price==null||cost==null||!e.title.trim()||!e.date)throw Error('Resolve the missing prices or title before creating a quote.')
 const id=uid()
 return {record:structuredClone(e),cost,price,key:id,date:today(),ref:'Q-'+today().replaceAll('-','')+'-'+id.slice(-6).toUpperCase()}
}

export function estimateCsv(e:Estimate,q?:Quote){
 const t=costSummary(e),price=q?q.price:t.price,cost=q?q.cost:t.cost
 return csv({title:'Private estimate',columns:['Group','Item','Reference','Source','Design','Revision','Currency','Quantity','Unit','Rate','Estimated','Actual qty','Actual rate','Actual cost','Difference','Notes','Part ID','Record'],
  rows:[...scoped(e).map(l=>{
    const a=lineCost(l),b=lineCost(l,true)
    return [l.group,l.label,l.ref,l.source,e.name,l.revision,e.money,l.qty/1000,l.unit,l.rate==null?null:l.rate/100,a==null?null:a/100,
        l.actualQty==null?null:l.actualQty/1000,l.actualRate==null?null:l.actualRate/100,b==null?null:b/100,a==null||b==null?null:(b-a)/100,
        l.hold,l.key,q?.ref??'Working estimate']
  }),...[
    ['Subtotal',t.subtotal],['Stock waste '+e.waste/100+'%',t.waste],['Cost',cost],['Sale',price],['Recorded actual',t.actual],
  ].map(([key,c])=>['Summary',key,'',e.stock,e.name,e.revision,e.money,null,'',null,typeof c==='number'?c/100:null]),
   ['Summary','Status',e.scope,e.mode,e.name,e.revision,e.money,e.percent/100,'%',null,null,null,null,null,null,t.unpriced.length+' unpriced · '+t.unrecorded.length+' actuals missing'],
   ['Private','Shop notes',e.privateNote,'',e.name,e.revision,e.money]
  ]})
}
// Only the fields in this view may be passed into the customer renderer.
// Do not attach a packet, master document, private metadata or shop notes.
export const publicQuote=(q:Quote)=>({
 id:q.ref,date:q.date,money:q.record.money,price:q.price,revision:q.record.revision,scope:q.record.scope,
 title:q.record.title,client:q.record.client,brand:q.record.shop,terms:q.record.terms
})
