import type {Bag,BagPlan,BagPoint} from '../bagModel'
import {clamp} from '../math'
import {after,editPoint,erase,maxPoints,mirrorHalf,partner,split,symmetric,type Details,type Update} from './panelMath'

export type PointEditor=ReturnType<typeof pointEditor>
export function pointEditor(q:Bag,flags:Details,update:Update,plan?:BagPlan){
 const a=q.points??[],n=a.length,open=flags.open
 const i=clamp(flags.point,0,Math.max(0,n-1)),mirror=!!flags.mirror&&symmetric(a)
 const pick=(point:number)=>update({},{point})
 const put=(points:BagPoint[],point:number,close=!open,keep=mirror)=>{
   update({points},{point,open:!close,mirror:keep&&symmetric(points)})
 }
 const set=(patch:Partial<BagPoint>,j=i,tag?:string)=>{
   if(a[j])update({points:editPoint(a,j,patch,mirror)},{point:j},tag)
 }
 const append=(point:BagPoint)=>{
    if(n<maxPoints)put([...a,point],n,false,false)
 }
 const pair=(j:number)=>mirror?partner(a,after(a,j)):-1
 const canSplit=(j=i)=>n>=2&&(!open||j<n-1)&&n+(mirror&&pair(j)!==j?2:1)<=maxPoints
 const insert=(j=i)=>{
    if(!canSplit(j))return
    // A straight section between fillets is shorter than its virtual edge.
    // Split that visible straight section. Split a cubic by de Casteljau.
    const center=(key:number)=>{
      const edge=plan?.path?.find(s=>s.kind==='line'&&s.i===key)
      return edge?{x:(edge.a.x+edge.b.x)/2,y:(edge.a.y+edge.b.y)/2,z:0}:undefined
    }
    const p=pair(j)
    if(p<0||p===j){put(split(a,j,center(j)),j+1);return}
    const high=Math.max(j,p),low=Math.min(j,p)
    put(split(split(a,high,center(high)),low,center(low)),j+1+(j>p?1:0))
 }
 const opposite=mirror?partner(a,i):-1
 const both=opposite!==i&&opposite>=0
 const canDelete=n>0&&(open||n>=(both?5:4))
 const remove=()=>{
   if(!canDelete)return
   const next=both?erase(erase(a,Math.max(i,opposite)),Math.min(i,opposite)):erase(a,i)
   put(next,Math.max(0,i-1-(both&&i>opposite?1:0)))
 }
 const reflect=(side:number)=>{
   const next=mirrorHalf(a,side)
   if(next)put(next,0,true,true)
 }
 const close=()=>{if(n>=3)update({points:a.slice()},{open:false,point:0})}
 return {a,n,i,open,mirror,pick,put,set,append,canSplit,insert,remove,canDelete,reflect,close}
}
