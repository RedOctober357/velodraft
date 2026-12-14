import {compact} from '../math'

export type Pack={spacer:number|null,shims:number[],spacerOd:number|null,cap:number,capOd:number|null}
export type Bolt={diameter:number,headOd:number,headHeight:number,length:number,start:number,end:number,
 nutOd:number,nutHeight:number,inset:number,depth:number,bottom?:number|null,target?:number|null}
export type Trial={drive:Pack,left?:Pack|null,headOnDrive:boolean,tolerance:number,bolt?:Bolt|null,grams?:number|null}
export type End={side:string,required:number,face:number,capFace:number,capClearance:number,spacer:number,shims:number,measured:boolean,residual:number}
export type ThreadFit={overlap:number,shoulderRoom:number,tail:number,bottomRoom:number|null,targetMargin:number|null}
export type BoltPath={side:string,head:number,receiver:number,grip:number,measuredGrip:number|null,fit:ThreadFit|null,measuredFit:ThreadFit|null}
export type AxlePart={kind:'head'|'shaft'|'cap'|'receiver'|'tip',side:1|-1|0,z0:number,z1:number,od:number|null,bore:number}
export type Plan={spec:Trial,split:boolean,ends:[End,End],paths:BoltPath[],parts:AxlePart[],holds:string[],notes:string[]}
export const mmText=(v:number)=>compact(Math.abs(v)<1e-7?0:v,3)
export const dimension=(v:number)=>mmText(v)+' mm'
export const stackDelta=(end:End)=>!end.measured?'Unmeasured':Math.abs(end.residual)<1e-7?'On size':
 dimension(Math.abs(end.residual))+(end.residual>0?' short':' over')
export const packFor=(t:Trial,side:number)=>side===1&&t.left?t.left:t.drive
export const hand=(path:BoltPath)=>path.head>0?'Drive':'Non-drive'
export const shimText=(values:number[])=>{
 const groups=new Map<number,number>()
 for(const n of values)groups.set(n,1+(groups.get(n)??0))
 return [...groups].map(([t,k])=>(k===1?'':k+' × ')+mmText(t)).join(' + ')
}
export const failedThread=(f:ThreadFit)=>f.overlap<=1e-7||f.shoulderRoom < -1e-7||
  (f.bottomRoom!=null&&f.bottomRoom<=1e-7)||(f.targetMargin!=null&&f.targetMargin < -1e-7)

// A bounded subset sum. One physical piece per entry, each used at most
// once. For equal totals use fewer pieces. Do not round a gap upwards.
export function matchShims(spares:string,gap:number,slots:number){
 const tokens=spares.trim().split(/[,;\s]+/).filter(Boolean)
 const empty={pieces:[] as number[],used:0,left:gap,error:''}
 if(!tokens.length)return empty
 if(tokens.length>64)return {...empty,error:'List up to 64 individual shims.'}
 const stock=tokens.map(x=>Number(x))
 if(tokens.some(v=>!/^\d*\.?\d+$/.test(v))||stock.some(t=>t<.001||t>25||Math.abs(t*1000-Math.round(t*1000))>1e-7))
   return {...empty,error:'List individual thicknesses from 0.001 to 25 mm. Separate with spaces.'}
 if(gap<.001-1e-7||slots<1)return {...empty,error:'There is no room to add a shim.'}
 const max=Math.min(Math.floor(gap*1000+1e-6),slots*25000)
 const best=new Uint8Array(max+1).fill(255)
 const lo=new Uint32Array(max+1),hi=new Uint32Array(max+1)
 best[0]=0
 let top=0
 for(const [i,t] of stock.entries()){
   const step=Math.round(t*1000)
   for(let x=Math.min(top,max-step);x>=0;x--){
     if(best[x]>=slots||best[x]+1>=best[x+step])continue
     best[x+step]=best[x]+1
     lo[x+step]=lo[x]|(i<32?1<<i:0)
     hi[x+step]=hi[x]|(i>=32?1<<(i-32):0)
     if(x+step>top)top=x+step
   }
 }
 if(!top)return {...empty,error:'No listed shim fits the remaining gap.'}
 const pieces=stock.filter((_,i)=>i<32?lo[top]&(1<<i):hi[top]&(1<<(i-32)))
 return {pieces,used:top/1000,left:gap-top/1000,error:''}
}
