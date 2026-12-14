import {compareFields,Key} from './compare'
import type {Axis,Pair,Report,Row} from './model'
import {csv} from '../output/csv'

export type Tick={value:string,at?:number}
export type Scale={a:number,b:number,first:number,last:number}
export type Chart={x:Scale,y:Scale}
export type Ticks=[Tick,Tick,Tick,Tick]
export type TraceSetup={axis:Axis,channel:Key,pixels:number,ticks:Ticks,dots:Pair[]}
export const tickNames=['X1','X2','Y1','Y2']
export const maxDots=128
export const chartEnd=(axis:Axis,r:Pick<Report,'stroke'|'travel'>)=>axis==='shock'?r.stroke:axis==='travel'?r.travel:100
export function axisAt(q:Row,r:Report,axis:Axis){
 return axis==='shock'?q.s:axis==='travel'?q.travel:axis==='shockPercent'?100*q.s/r.stroke:100*q.travel/r.travel
}
export const traceScale=(a:Tick,b:Tick,name:string):Scale=>{
 const number=(s:string)=>{
   const t=s.trim().replace(/^−/,'-').replace(',','.')
   return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)?Number(t):NaN
 }
 const first=number(a.value),last=number(b.value)
 if(![first,last].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e7))throw Error('Enter both '+name+' tick values as numbers.')
 if(Math.abs(last-first)<1e-9)throw Error('Choose two different '+name+' values.')
 if(a.at==null||b.at==null||![a.at,b.at].every(Number.isFinite))throw Error('Click both '+name+' ticks on the image.')
 if(Math.abs(b.at-a.at)<24)throw Error('Choose '+name+' ticks at least 24 image pixels apart.')
 return {first,last,a:a.at,b:b.at}
}
export function chart(t:Ticks):Chart{
 return {x:traceScale(t[0],t[1],'X'),y:traceScale(t[2],t[3],'Y')}
}
export function valueAt(s:Scale,p:number){
 return s.first+(s.last-s.first)*((p-s.a)/(s.b-s.a))
}
export function pixelAt(s:Scale,v:number){
 return s.a+(s.b-s.a)*((v-s.first)/(s.last-s.first))
}
export type TraceRow={
 x:number,y:number,at:number,given:number,horizontal:Pair,vertical:Pair,edge:boolean,issue:string|null,
 calc:number|null,delta:number|null,range:Pair|null,status:string
}
export function graphInput(setup:TraceSetup,normcalc=false){
 const {x,y}=chart(setup.ticks)
 return {normcalc,axis:setup.axis,channel:setup.channel,pixels:setup.pixels,points:setup.dots,
    xTicks:[[x.a,x.first],[x.b,x.last]],yTicks:[[y.a,y.first],[y.b,y.last]]}
}
export function traceCsv(setup:TraceSetup,values:TraceRow[],practice:boolean,width:number,height:number,normcalc=false){
 const f=compareFields[setup.channel],c=chart(setup.ticks)
 return csv({title:'Graph readings',columns:[setup.axis,setup.channel,'Point','Source','Image width px','Image height px',
   'Sample X px','Sample Y px','X1 px','X1 value','X2 px','X2 value','Y1 px','Y1 value','Y2 px','Y2 value','Pixel allowance',
   'X low','X high','Y low','Y high','Model','Difference','Difference unit','Review threshold','Sampled delta low','Sampled delta high','At travel limit','Readout','Force convention'],
   rows:values.map((v,i)=>[v.at,v.given,i+1,practice?'Practice chart':'Graph image',width,height,v.x,v.y,c.x.a,c.x.first,c.x.b,c.x.last,c.y.a,c.y.first,c.y.b,c.y.last,setup.pixels,
     ...v.horizontal,...v.vertical,v.calc,v.delta,f.unit==='%'?'pp':f.unit,f.tol,v.range?.[0],v.range?.[1],v.edge?'Yes':'',v.status,normcalc?'NormCalc':'Bike settings'])
 },9)
}
