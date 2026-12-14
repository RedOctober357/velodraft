import {compact,delta,clock} from '../math'
import {turnWords,wrap} from '../shop'
import type {Shop,Die} from '../types'
import {Arm,Corner,Stock,mm,deg} from './members'

export const nominalMaterials:Record<string,number>={Steel:7.85,Stainless:7.95,Titanium:4.51,Aluminium:2.7}
export function dieChoices(shop:Shop,od:number){
 return shop.dies.filter(d=>!d.window?.retired&&(!d.diameter||Math.abs(d.diameter-od)<=.02))
}
export const dieName=(d:Die)=>d.name+' · R'+compact(d.radius,3)
export const eligible=(b:Stock)=>b.bends.length<6
export const spin=(a:number)=>turnWords(a,2)
export const clockLabel=(a:number)=>clock(wrap(a))+' · '+compact(wrap(Math.round(a*100)/100),2)+'°'
// Give the nearest physical landmark first. These words remain meaningful
// at the second end, with the saw at left and the free stock to the right.
export function stripePlace(n:number){
 const a=wrap(n),i=Math.round(a/90),gap=delta(a-i*90)
 const name=['Top','You','Vise','Away']
 const base=name[i%4]
 if(Math.abs(gap)<.5)return base
 return base+' · '+deg(gap)+' toward '+name[(i+(gap>0?1:3))%4].toLowerCase()
}
export const extra=(n:number)=>n<.005?'At axis':mm(n)+' beyond axis'
export type Setting={tool?:Die,warning:string,pointer?:number,advance?:number}
export function memberSetting(shop:Shop,m:Arm,b:Corner):Setting{
 const tool=b.die?shop.dies.find(d=>d.id===b.die):undefined
 const review=(warning:string)=>({warning,tool})
 if(!tool)return review(b.die?'Die unavailable in this shop':'')
 if(m.developed==null||m.blank==null||m.remaining==null)return review('Invalid bend path')
 const k=b.geometry
 if(Math.abs(tool.radius-k.radius)>.001)return review('Saved radius changed')
 const proof=tool.window
 if(proof?.retired)return review('Retired test profile')
 if(tool.diameter&&Math.abs(tool.diameter-m.od)>.02||proof&&Math.abs(proof.width-m.od)>.02)return review('Check OD')
 if((tool.wall||proof)&&Math.abs((tool.wall||0)-m.wall)>.01)return review('Check wall')
 if(tool.material!=='Any'&&tool.material!==m.material)return review('Check material')
 if(proof){
   if(proof.from!=='A'||Math.abs(delta(m.dieClock-proof.clock))>.01||Math.abs(delta(b.plane-proof.plane))>.01)return review('Check test orientation')
   if(k.turn<proof.low-1e-5||k.turn>proof.high+1e-5)return review('Outside tested range')
 }
 const test=tool.test
 if(test?.second&&(k.turn<Math.min(test.first.measured,test.second.measured)-1e-5||
   k.turn>Math.max(test.first.measured,test.second.measured)+1e-5))return review('Outside test angles')
 const shortageBefore=(tool.before||0)-b.feed,shortageAfter=(tool.after||0)-(m.bends[b.ordinal]?.feed??m.remaining)
 if(shortageBefore>.001)return review('Need '+mm(shortageBefore)+' before')
 if(shortageAfter>.001)return review('Need '+mm(shortageAfter)+' after')
 const advance=k.turn*(1+tool.percent/100)+tool.comp
 const pointer=b.mark+tool.adjust
 if(advance<=0||advance>=180||pointer<0||pointer>m.blank)return review('Check correction')
 if(tool.limit&&advance>tool.limit)return review('Past scale limit')
 if(m.holds.length)return review('Resolve arm holds first')
 // Uncalibrated library entries supply a radius only.
 if(!tool.comp&&!tool.percent&&!tool.adjust&&!tool.test&&!proof)return review('')
 return {tool,advance,pointer,warning:''}
}
export const profileCheck=(shop:Shop,m:Arm)=>m.bends.flatMap(b=>{
 const error=memberSetting(shop,m,b).warning
 return error?['Bend '+b.ordinal+' · '+error]:[]
})
export const visibility=(m:Arm)=>m.holds.length?'Hold':m.wrapReady?'Both wraps':'Layout only'
export const bendHint='Feed from the start end with the single stripe on top. Look along the tube toward the finish. Turn the stock at each mark. Positive is clockwise.'
export const millHint='Saw at left. Drive side up. Use the straight beside the saw for the vise angle. Check both stripes after swapping ends.'
export const limits='Nominal round stock. Check the real tools, joint faces and assembly through travel. No strength or weld assessment.'
