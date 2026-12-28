import {Doc,Design,G,Tube,Choices,Standard,series,profile} from './types'
export type Family=Exclude<keyof Choices,'wheel'>
export const titles:Record<Family,string>={front:'Front wheel',rear:'Rear wheel',hub:'Hub spacing',hanger:'Hanger',shell:'Bottom bracket',fork:'Fork',headset:'Headset',crank:'Cranks',brake:'Brakes',gearing:'Drivetrain',post:'Seatpost',saddle:'Saddle',stem:'Stem',bar:'Handlebar'}
export function selectedPart(doc:Doc,category:Family){
 const id=doc.hardware.choices?.[category]
 const wheel=category==='rear'||category==='front'
 const part=series(wheel?'wheel':category).find(q=>q.id===id)
 const fields:string[]=[]
 const g=doc.design.g as Record<string,unknown>
 if(part){
   const settings:Record<string,unknown>=wheel?{[category+'RimOffset']:0,[category+'Pattern']:'spokes',...Object.fromEntries(['Bsd','Tire','Dia','Rim','Spokes','Erd','RimWidth'].map(n=>[category+n,(part as Record<string,unknown>)[n[0].toLowerCase()+n.slice(1)]]))}:part.g||{}
   for(const [key,value] of Object.entries(settings))if(value!==g[key])fields.push(key)
   for(const [key,attr] of Object.entries(part.tubes||{})){
     for(const [prop,value] of Object.entries(attr))if(JSON.stringify(value)!==JSON.stringify((doc.design.tubes[key] as any)?.[prop]))fields.push(key+'.'+prop)
   }
 }
 return {id,part,fields,changed:!!fields.length,label:category==='fork'&&doc.design.forkBuild?'Custom '+(doc.design.forkBuild.kind==='socket'?'socket crown':doc.design.forkBuild.kind):part?part.title+(fields.length?' · edited':''):'Custom'}
}
export const partTabs=['Cockpit','Seatpost','Saddle','Drivetrain','Fork','Headset','Brakes','Cargo','Bags','Cable guides','Weight'] as const
export function currentTab(topic:string){return (partTabs as readonly string[]).includes(topic)?topic:'Cockpit'}
export function gearTeeth(value:string){return value.trim().split(/[\s\/,;–-]+/).map(x=>+x)}
export const validCogs=(cogs:number[])=>cogs.length>0&&cogs.length<=20&&cogs.every((x,i)=>Number.isInteger(x)&&x>=5&&x<=120&&(!i||x>cogs[i-1]))
export function cogList(g:G){const cogs=gearTeeth(g.cassette);return g.drive==='derailleur'&&validCogs(cogs)&&cogs.length===g.gearCount?cogs:[g.sprocket]}
export const rings=(g:G)=>[g.ring,g.ring2,g.ring3].filter(n=>n>0)
export const gearData=(g:G,ring:number,cog:number,cadence=90)=>{
 const ratio=ring/cog,rollout=Math.PI*g.rearDia*ratio,gear=ratio*g.rearDia/25.4
 return {ratio,gear,rollout,speed:rollout*cadence*.00006,gain:ratio*g.rearDia/2/g.crank}
}
export const spokeSides=[['DS','Drive'],['ND','Non-drive']]
export type WheelSide='front'|'rear'


export function loopPitches(cc:number,a:number,b:number,pitch:number){
 const delta=(a-b)*pitch/(2*Math.PI)
 if(cc<=Math.abs(delta)||pitch<=0)return NaN
 return (a+b)/2+2*(Math.sqrt(cc*cc-delta*delta)+delta*Math.asin(delta/cc))/pitch
}
export function centerForLoop(n:number,a:number,b:number,pitch:number){
 if(!(pitch>0&&a>0&&b>0&&n>Math.max(a,b)))return NaN
 let l=Math.abs(a-b)*pitch/(2*Math.PI),r=n*pitch/2
 for(let i=0;i<55;i++){
   const mid=(l+r)/2
   if(loopPitches(mid,a,b,pitch)<n)l=mid
   else r=mid
 }
 return (l+r)/2
}
