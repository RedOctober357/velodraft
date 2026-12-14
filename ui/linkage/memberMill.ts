import {pt,polar} from '../math'
import type {Pattern,Setup} from '../types'
import {spindleDrawing} from '../print/spindle'
import {C,Sheet} from '../print/draft'
import {Arm,deg,EndCut,riseText} from './members'
import {stripePlace,clockLabel} from './memberShop'

export type EndIndex=0|1
export const ends:EndIndex[]=[0,1]
export function endPattern(m:Arm,i:EndIndex){
 const c=m.cuts[i],d=c.contact
 if(!m.wrapReady||!d?.wrap?.length)return
 const width=Math.PI*m.od,angle=c.included,diameter=d.diameter,opposite=m.code[1-i]
 const setup:Setup={angle,tilt:c.tilt,rise:c.rise,stripe:c.singleClock,drive:c.doubleClock,
   receiver:c.joint,offset:0,along:0,axis:pt(0,0,1),direction:c.direction,diameter,shaped:false,holeSaw:{kind:'exact',diameter}}
 const stock={heightRate:0,widthRate:0,run:c.straight}
 // The shared saw projection samples uniform generators. Native wraps
 // include extra extrema. Retain the one-degree samples for this view.
 const samples=d.wrap
 let cursor=0
 const points=Array.from({length:361},(_,i)=>{
   const at=width*i/360
   while(cursor+1<samples.length&&Math.abs(samples[cursor+1][0]-at)<Math.abs(samples[cursor][0]-at))cursor++
   return samples[cursor]
 })
 if(points.some(([x],i)=>Math.abs(x-width*i/360)>1e-6))return
 const pattern:Pattern={guideId:'',id:m.code,end:i?'B':'A',into:c.joint,width,stock,lo:d.tip,hi:d.root,
   angle,points,issue:null,approximation:false,height:m.od,breadth:m.od,setups:[setup],
   longest:0,shortest:0,straight:c.straight,taper:0,parallel:0,source:[],cone:0}
 return {pattern,setup,opposite}
}

export function memberSpindle(m:Arm,index:EndIndex,clear=false){
 const result=endPattern(m,index)
 if(!result)return
 const {pattern,setup,opposite}=result
 return spindleDrawing(pattern,setup,true,clear,[m.code[index],opposite])
}

export function stripeArt(c:EndCut,clock=false){
 const q=new Sheet(150,132),center=pt(75,66)
 const at=(deg:number,r:number)=>polar(center,deg-90,r)
 q.circle(75,66,45,.85,C.soft,C.sheet)
 for(let i=0;i<12;i++)q.lines([at(i*30,i%3?40:37),at(i*30,44)],i%3?.88:1.5,C.line)
 for(const [index,name] of (clock?['12','3','6','9']:['Top','You','Vise','Away']).entries()){
    const p=at(index*90,index%2?60:55)
    q.text(p.x,p.y+3.6,name,10.1,C.navy,'bold','middle',29)
 }
 q.circle(75,66,30,1,C.line,'#e4ecf7');q.circle(75,66,25,1,C.soft,C.paper)
 q.text(75,70,c.joint,13,C.ink,'bold','middle')
 q.lines([at(c.singleClock,19),at(c.singleClock,44)],4.3,C.blue)
 for(const a of [-5,5])q.lines([at(c.doubleClock+a,19),at(c.doubleClock+a,44)],3.4,'#c84b14')
 return q
}
export const angleText=(c:EndCut,off:boolean)=>deg(off?c.tilt:c.included)+(off?' off square':' included')
export function clockText(c:EndCut,marks:boolean){
 const label=marks?clockLabel:stripePlace
 return [label(c.singleClock),label(c.doubleClock)]
}
export const cue=(m:Arm,i:EndIndex)=>m.code[i]+' at saw · '+m.code[1-i]+' to right · '+riseText(m.cuts[i])
