import type {Pattern,Scene,Schedule,Shop,Tube,TubeModel,V,Unit} from '../types'
import {add,sub,clamp,dist,mid,pt,dot,compact} from '../math'
import {rpc} from '../bridge'
import {wrapIssue} from '../endStock'
import {Drawing} from '../output/dxf'
import {csv,type Cell} from '../output/csv'
import {hasCutter,tiltWords} from '../shop'
import {relative,type Plan,type Station,type rig} from './geometry'
import {station} from './drawing'

export type Fabrication={
 stock?:Record<string,{od?:number,material?:string,length?:number,wall?:number}>
 allowance?:number,width?:number,squareDrops?:boolean,splitBrace?:boolean,splitLateral?:boolean
}
export type Part={code:string,name:string,bay:string,origin:V,a:string,b:string,model:TubeModel,profile:Tube,patterns:Pattern[],
  holds:string[],notes:string[],schedule:Schedule|null,grams:number|null}
export type Work={stoker:V,stokerTop:V,rear:V,front:V,parts:Part[],notes:string[]}
export type Jig=ReturnType<typeof rig>
export type Run={scene:Scene,plan:Plan,work:Work,origin:Station,jig:Jig,shop:Shop,unit:Unit,digits:number}
export const ready=(p:Part)=>p.holds.length===0&&p.schedule?.cutLength!=null
export const endAt=(p:Part,b=false)=>add(p.origin,b?p.model.b:p.model.a)
export const stockKey=(code:string)=>code.replace(/^(X|LT)[12]$/,'$1')
export const factoryStock=(code:string)=>['K','RT','RD','X','ST','SB','LT'].includes(stockKey(code))
export const inside=(p:Part)=>p.model.length-p.model.stock_plan.deep_a-p.model.stock_plan.deep_b
export const tdId=(p:Part)=>'TD-'+p.code
export function tagged(p:Part){
 const id=tdId(p)
 return {member:{...p.model,id},patterns:p.patterns.map(q=>({...q,id}))}
}
export function passes(p:Part){
 return p.patterns.flatMap(pat=>pat.setups.map((s,i)=>({pat,s,i,label:pat.end+(pat.setups.length>1?String(i+1):'')+' · '+s.receiver})))
}
export const quality=(p:Part)=>!ready(p)?'Hold':passes(p).some(a=>!hasCutter(a.pat,a.s))?'Profile':p.patterns.some(p=>p.approximation)?'Estimate':p.patterns.length?'Miter':'Square'
export const size=(p:Part)=>{
 const section=(s:TubeModel['stations'][number])=>compact(s.h)+(Math.abs(s.h-s.w)>.001?' × '+compact(s.w):'')
 const a=section(p.model.stations[0]),b=section(p.model.stations.at(-1)!)
 return a+(a===b?'':' → '+b)
}
export async function solveWork(scene:Scene,plan:Plan,shop:Shop){
 const {doc}=scene
 const fabrication=doc.drawing.tandem?.fabrication
 const work=await rpc<Work>('tandem_shop',{design:doc.design,layout:{...plan.o,fabrication},saws:shop.saws,dieClock:shop.dieClock})
 if(dist(plan.back,work.stoker)>.001||dist(plan.rear,work.rear)>.001||dist(plan.bt,work.stokerTop)>.001||dist(plan.front,work.front)>.001){
   throw Error('The two-shell stations do not agree with the layout. Recheck the master before exporting.')
 }
 for(const p of work.parts){
    const why=p.patterns.map(wrapIssue).find(Boolean)
    if(why){p.holds.push(why);p.patterns=[];p.schedule=null;p.grams=null}
 }
 return work
}
export function stations(r:Run){
 const {work,jig,plan,origin}=r
 const row=(id:string,ref:string,p:V)=>{
   const local=relative(plan,origin,p)
   return {id,ref,level:local,raw:jig.proj(local)}
 }
 return [row('CB','Captain BB',plan.cap),row('SB','Stoker BB',plan.back),row('R','Rear axle',work.rear),row('F','Front axle',work.front),
  ...work.parts.flatMap(p=>[row(p.code+'.A',p.a,endAt(p)),row(p.code+'.B',p.b,endAt(p,true))])]
}
// From host A, along the actual developed stations, not the end chord.
export function onReceiver(p:Part,to:V){
 let best=Infinity,at=0
 for(let i=1;i<p.model.stations.length;i++){
   const a=p.model.stations[i-1],b=p.model.stations[i]
   const u=sub(b.p,a.p),point=sub(to,p.origin)
   const f=clamp(dot(sub(point,a.p),u)/Math.max(.0000001,dot(u,u)),0,1)
   const delta=dist(mid(a.p,b.p,f),point)
   if(delta<best){best=delta;at=a.d+(b.d-a.d)*f}
 }
 return at
}
export function shopCsv(r:Run){
 const rows:Cell[][]=[]
 const columns=['Tandem / '+station(r.origin)+' BB','ID','Item','A joint','B joint','Level X mm','Level Y mm','Z mm','Raw jig X mm','Raw jig Y mm',
 'Material','A height mm','A width mm','B height mm','B width mm','Wall mm','Chord mm','Developed mm','Tip-tip mm','Root-root mm','Blank mm','Tube g',
 'From edge mm','Bend deg','Radius mm','Turn stock deg','Included deg','Off square deg','Free end','Hole saw mm','Single deg','Double deg','Cutter offset mm','Axis along mm','Value','Unit','Review']
 const addRow=(kind:string,id:string,item:string,head:Cell[],offset:number,values:Cell[],reason='')=>{
  const row:Cell[]=Array(columns.length).fill('')
  row.splice(0,3+head.length,kind,id,item,...head)
  row.splice(offset,values.length,...values)
  row[row.length-1]=reason
  rows.push(row)
 }
 for(const p of r.work.parts){
    const {model:m,profile:t}=p,a=m.stations[0],b=m.stations.at(-1)!
    addRow(quality(p),p.code,p.name,[p.a,p.b],10,[t.material,a.h,a.w,b.h,b.w,t.wall,m.chord,m.length,...(ready(p)?[m.blank,inside(p),p.schedule?.cutLength,p.grams]:[])],[...p.holds,...p.notes].join(' '))
    if(!ready(p))continue
    for(const b of p.schedule!.rows)addRow('Bend',p.code,String(b.i),[],22,[b.mark,b.turn,b.radius,b.stockTurn],'From raw A edge, die clock '+p.schedule!.dieClock+'°')
    for(const {pat,s,label} of passes(p)){
      const saw=s.holeSaw,diameter=saw?.kind==='exact'?saw.diameter:pat.trial?.diameter
      addRow('Cut',p.code,label,[],26,hasCutter(pat,s)?[s.angle,s.tilt,tiltWords(s),diameter,s.stripe,s.drive,s.offset,s.along]:[],
       !hasCutter(pat,s)?'Profile only':saw?.kind==='taper'?'Taper '+saw.min+' to '+saw.max+' mm. File to the profile.':'')
    }
 }
 for(const s of stations(r))addRow('Station',s.id,s.ref,[],5,[s.level.x,s.level.y,s.level.z,s.raw.x,s.raw.y])
 for(const d of r.jig.rows)addRow('Jig',d.code,d.title,[],34,[d.read,d.unit],[r.jig.style.name,d.positive+' positive',d.negative+' negative',d.warning].filter(Boolean).join(' · '))
 for(const n of warnings(r))addRow('Review','','',[],0,[],n)
 return csv({title:'Tandem fabrication',columns,rows},4)
}
export function warnings({jig,plan,work}:Run){
 return [...jig.warnings,...work.notes,...plan.notes.filter(n=>!n.startsWith('The crossing brace')),
  'The second BB is a raw jig coordinate. Apply the measured secondary holder offsets separately.',
  ...(!plan.o.headTravel||!plan.o.rearTravel?['Jig travel limits are incomplete. Check tower and arm reach before setting the fixture.']:[])]
}
export function axesDxf(r:Run,mode:'level'|'fixture'='level'){
 const label=station(r.origin)+' BB'
 const file=new Drawing('Tandem · '+label,'Side projection · millimetres')
 const position=(p:V)=>{
   const v=relative(r.plan,r.origin,p)
   return mode==='level'?v:r.jig.proj(v)
 }
 const control=position(r.origin==='captain'?r.plan.cap:r.plan.back)
 file.label('NOTES',add(control,pt(0,-120)),label+' origin / '+(mode==='level'?'level':'raw jig axes')+' / mm / projected datums only',9)
 for(const p of r.work.parts){
    const key=p.code.toUpperCase(),layer=(ready(p)?'AXIS_':'HOLD_')+key
    const a=position(endAt(p)),b=position(endAt(p,true))
    const color=ready(p)?p.bay==='Captain'?5:p.bay==='Between'?4:7:1
    const points=p.model.stations.map(s=>position(add(s.p,p.origin)))
    file.poly(layer,points,false,color)
    for(const d of [a,b])file.cross('JOINTS_'+key,d,2,color)
    if(p.code==='CB'||p.code==='SB')file.ring('SHELLS',a,p.profile.h/2,color)
    const tag=add(mid(a,b),pt(5,p.code==='CN'||p.code==='SN'?-21:9))
    file.label('IDENTITY',tag,key+(ready(p)?'':' HOLD'),9,color)
 }
 for(const [name,axle] of [['R',r.plan.rear],['F',r.plan.front]] as const){
   const point=position(axle)
   file.ring('AXLES',point,7);file.cross('AXLES',point,12)
   file.label('IDENTITY',add(point,pt(3,-30)),name,9)
 }
 return file.file()
}
