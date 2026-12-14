import type {Pair} from './model'
export function span(a:Pair,b:Pair){return Math.hypot(b[0]-a[0],b[1]-a[1])}

const turn=(a:Pair,b:Pair,c:Pair)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
// Disks around pin centers joined by common tangents, even on two-pin
// bars and when the projected idler coincides with another pin.
export function pinHull(points:Pair[]){
 const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const unique=sorted.filter((p,i)=>!i||span(p,sorted[i-1])>1e-8)
 if(unique.length<=2)return unique
 function chain(list:Pair[]){
   const out:Pair[]=[]
   for(const p of list){
     while(out.length>=2&&turn(out.at(-2)!,out.at(-1)!,p)<=1e-8)out.pop()
     out.push(p)
   }
   return out.slice(0,-1)
 }
 return [...chain(unique),...chain([...unique].reverse())]
}
