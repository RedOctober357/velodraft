import {Die,Tube,Row,Schedule,Design,Shop,TubeModel,DieReading,profile,shortName,Unit} from './types'
import {sectionAt,formed} from './sections'
import {compact,compactU} from './math'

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
export function fitCalibration(first:DieReading,second?:DieReading,pointer?:DieReading,u:Unit='mm',digits=2):Response{
 const bad=(error:string)=>({error,percent:0,comp:0})
 const data=second?[first,second]:[first]
 if(data.some(r=>![r.set,r.measured].every(n=>Number.isFinite(n)&&n>0&&n<180)))return bad('Enter scale and released angles between 0° and 180°.')
 if(second&&Math.abs(second.measured-first.measured)<1)return bad('Separate the two released angles by at least 1° for this fit.')
 if(pointer&&![pointer.set,pointer.measured].every(n=>Number.isFinite(n)&&n>=0&&n<10000))return bad('Enter both pointer readings in '+(u==='in'?'inches':'mm')+' from the same end.')
 const gain=second?(second.set-first.set)/(second.measured-first.measured):1
 const comp=first.set-first.measured*gain
 const percent=round((gain-1)*100)
 if(comp<-30||comp>30||percent<-50||percent>80)return bad('The fitted correction is outside the die settings range. Check the order of the readings.')
 const adjust=pointer?round(pointer.set-pointer.measured):undefined
 if(adjust!=null&&Math.abs(adjust)>300)return bad('Pointer offset exceeds '+compactU(300,u,digits)+' '+u+'. Check the datum.')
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
 return shop.dies.find(d=>d.id===selected&&!d.window?.retired)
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
 for(const id of [...defaultKeys,...(design.extraTubes??[]).map(t=>t.id),...(design.g.asymmetric?['csL','ssL']:[])]){
   const p=tubes[id]
   if(p?.bends.length)tubes[id]={...p,bends:linked(shop,id,p)}
 }
 return {...design,tubes}
}
export function appliedNames(design:Design,shop:Shop){
 return [...defaultKeys,...(design.extraTubes??[]).map(t=>t.id)].flatMap(id=>{
   const t=design.tubes[id]
   if(!t?.bends.length)return []
   const list=t.bends.map((_,i)=>savedDie(shop,id,i))
   return list.some(Boolean)?[shortName(id)+' '+list.map(d=>d?'R'+compact(d.radius,3):'as drawn').join(' / ')]:[]
 })
}
export function toolCheck(die:Die,t:Tube,row:Row,m?:TubeModel,run?:Schedule,clock?:number,u:Unit='mm',digits=2){
 if(m&&m.bends.length!==(m.forkDies||t.bends).length)return 'Check skipped bend'
 if(Math.abs(die.radius-row.radius)>.001)return 'Die radius changed'
 if(die.material!=='Any'&&die.material!==t.material)return 'Different material'
 const bend=m?.bends[row.index]
 const sections=m&&bend?[sectionAt(m,bend.run),...m.stations.filter(a=>a.d>bend.run&&a.d<bend.run+bend.arc),sectionAt(m,bend.run+bend.arc)]:[]
 if(sections.some(formed))return 'Check rectangular stock against the die'
 const diameters=sections.length?sections.flatMap(q=>[q.h,q.w]):[t.h,t.w,t.h2,t.w2]
 const proof=die.window
 if(proof){
   if(proof.retired)return 'Retired test profile'
   if(!run||!m||!bend)return 'Check the full bend schedule'
   if(clock!==proof.clock||run.from!==proof.from||Math.abs((row.blankClock-proof.plane+540)%360-180)>.01)return 'Different bend orientation'
   if(row.turn<proof.low-1e-5||row.turn>proof.high+1e-5)return 'Outside tested angles'
   const a=m.stock_plan.zone_a,b=m.length-m.stock_plan.zone_b
   const wall=(x:number)=>x<a?t.wa:x>b?t.wb:t.ta>0&&x<a+t.ta?t.wa+(t.wall-t.wa)*(x-a)/t.ta:
     t.tb>0&&x>b-t.tb?t.wb+(t.wall-t.wb)*(b-x)/t.tb:t.wall
   if([bend.run,bend.run+bend.arc,a,a+t.ta,b,b-t.tb].some(x=>x>=bend.run&&x<=bend.run+bend.arc&&Math.abs(wall(x)-(die.wall||0))>.01))return 'Check measured wall'
 }
 if(die.diameter>0&&diameters.some((n,i)=>Math.abs((i%2&&proof?proof.width:die.diameter)-n)>.02))return 'Check OD at bend'
 const wall=die.wall||0
 if(wall>0&&m&&bend){
   const a=m.stock_plan.zone_a,b=m.length-m.stock_plan.zone_b
   const end=bend.run+bend.arc
   if(bend.run<a&&Math.abs(wall-t.wa)>.01||end>b&&Math.abs(wall-t.wb)>.01
       ||end>a&&bend.run<b&&Math.abs(wall-t.wall)>.01)return 'Check wall at bend'
 }
 if(run){
   const after=run.rows[row.i]?.feed??run.remaining
   if((die.before||0)>row.feed+.001)return 'Need '+compactU(die.before!-row.feed,u,digits)+' '+u+' before'
   if((die.after||0)>after+.001)return 'Need '+compactU(die.after!-after,u,digits)+' '+u+' after'
 }
 return ''
}
