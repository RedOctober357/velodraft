import {Die,Tube,Row,Schedule,Design,Shop,TubeModel,DieReading,profile,shortName} from './types'
import {clamp,compact} from './math'

// Nominal sizes as paired on the manufacturer's TOOB Bender page.
// Some actual inch conversions differ from the rounded metric labels.
export const cobra=[
 {inch:4.5,nominal:115,count:6},{inch:6.75,nominal:170,count:9},{inch:9,nominal:230,count:14}
]
export const grooves=[
 ['1/2',12.7,.5],['9/16',14.3,.5625],['5/8',16,.625],['3/4',19,.75],['7/8',22.2,.875],['1',25.4,1],
 ['1 1/8',28.6,1.125],['1 1/4',31.8,1.25],['1 3/8',34.9,1.375],['1 1/2',38.1,1.5],['1 5/8',41.3,1.625],
 ['',27.2,0],['',30.9,0],['',31.6,0]
] as const
const round=(n:number)=>Math.round(n*1e6)/1e6
export function cobraDie(group:number,index:number,exact:boolean){
 const r=cobra[group],g=grooves[index]
 const radius=exact?round(r.inch*25.4):r.nominal
 const diameter=exact&&g[2]?round(g[2]*25.4):g[1]
 const name='TOOB '+r.inch+'″ · '+(g[0]?g[0]+'″':'Ø'+g[1])+' · R'+compact(radius,3)
 return {radius,diameter,name}
}
type Response={error?:string,limits?:[number,number],percent:number,comp:number,adjust?:number}
export function fitCalibration(first:DieReading,second?:DieReading,pointer?:DieReading):Response{
 const bad=(error:string)=>({error,percent:0,comp:0})
 const data=second?[first,second]:[first]
 if(data.some(r=>![r.set,r.measured].every(n=>Number.isFinite(n)&&n>0&&n<180)))return bad('Enter scale and released angles between 0° and 180°.')
 if(second&&Math.abs(second.measured-first.measured)<1)return bad('Separate the two released angles by at least 1° for this fit.')
 if(pointer&&![pointer.set,pointer.measured].every(n=>Number.isFinite(n)&&n>=0&&n<10000))return bad('Enter both pointer readings in mm from the same end.')
 const gain=second?(second.set-first.set)/(second.measured-first.measured):1
 const comp=first.set-first.measured*gain
 const percent=round((gain-1)*100)
 if(comp<-30||comp>30||percent<-50||percent>80)return bad('The fitted correction is outside the die settings range. Check the order of the readings.')
 const adjust=pointer?round(pointer.set-pointer.measured):undefined
 if(adjust!=null&&Math.abs(adjust)>300)return bad('Pointer offset exceeds 300 mm. Check the datum.')
 return {comp:round(comp),percent,adjust,limits:second?[Math.min(first.measured,second.measured),Math.max(first.measured,second.measured)]:undefined}
}
export function radiusFromArc(chord:number,rise:number,surface:string,diameter:number){
 if(![chord,rise].every(a=>Number.isFinite(a)&&a>0)||rise>chord/2)return null
 if(surface!=='center'&&(!Number.isFinite(diameter)||diameter<=0))return null
 const raw=chord*chord/(8*rise)+rise/2
 const r=raw+(surface==='inside'?diameter/2:surface==='outside'?-diameter/2:0)
 return r>=1&&r<=20000&&r>diameter/2?r:null
}

export const defaultKeys=['cs','ss','tt','dt','st','brace']
export function savedDie(shop:Shop,id:string,index=0){
 const key=id.endsWith('L')?id.slice(0,-1):id
 const selected=shop.chosen[key+(index?String(index+1):'')]||shop.chosen[key]||shop.chosen.all
 return shop.dies.find(d=>d.id===selected)
}
export const linked=(shop:Shop,id:string,t:Tube)=>{
 const ordered=t.mode==='feed'?t.bends:[...t.bends].sort((a,b)=>a.at-b.at)
 return t.bends.map(b=>{
   const die=savedDie(shop,id,ordered.indexOf(b))
   return die?{...b,die:die.id,radius:die.radius}:b
 })
}
export function applyShop(design:Design,shop:Shop){
 const tubes={...design.tubes}
 for(const id of [...defaultKeys,...(design.g.asymmetric?['csL','ssL']:[])]){
   const p=tubes[id]
   if(p?.bends.length)tubes[id]={...p,bends:linked(shop,id,p)}
 }
 return {...design,tubes}
}
export function appliedNames(design:Design,shop:Shop){
 return defaultKeys.flatMap(id=>{
   const t=design.tubes[id]
   if(!t?.bends.length)return []
   const list=t.bends.map((_,i)=>savedDie(shop,id,i))
   return list.some(Boolean)?[shortName(id)+' '+list.map(d=>d?'R'+compact(d.radius,3):'as drawn').join(' / ')]:[]
 })
}
export function toolCheck(die:Die,t:Tube,row:Row,m?:TubeModel,run?:Schedule){
 if(m&&m.bends.length!==t.bends.length)return 'Check skipped bend'
 if(Math.abs(die.radius-row.radius)>.001)return 'Die radius changed'
 if(die.material!=='Any'&&die.material!==t.material)return 'Different material'
 const bend=m?.bends[row.index]
 const dimensions=(d:number)=>{
  const available=Math.max(.0001,m!.length-t.taperStart)
  const f=clamp((d-t.taperStart)/(t.taper>0?Math.min(t.taper,available):available),0,1)
  return [t.h+(t.h2-t.h)*f,t.w+(t.w2-t.w)*f]
 }
 const diameters=m&&bend?[...dimensions(bend.run),...dimensions(bend.run+bend.arc)]:[t.h,t.w,t.h2,t.w2]
 if(die.diameter>0&&diameters.some(n=>Math.abs(die.diameter-n)>.02))return 'Check OD at bend'
 const wall=die.wall||0
 if(wall>0&&m&&bend){
   const a=m.stock_plan.zone_a,b=m.length-m.stock_plan.zone_b
   const end=bend.run+bend.arc
   if(bend.run<a&&Math.abs(wall-t.wa)>.01||end>b&&Math.abs(wall-t.wb)>.01
       ||end>a&&bend.run<b&&Math.abs(wall-t.wall)>.01)return 'Check wall at bend'
 }
 if(run){
   const after=run.rows[row.i]?.feed??run.remaining
   if((die.before||0)>row.feed+.001)return 'Need '+compact(die.before!-row.feed)+' mm before'
   if((die.after||0)>after+.001)return 'Need '+compact(die.after!-after)+' mm after'
 }
 return ''
}
