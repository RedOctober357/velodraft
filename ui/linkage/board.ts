import type {LinkCard,Pair,Points,Report,Axis} from './model'
import {C} from '../print/draft'
import type {DataTable} from '../output/csv'
import {pt} from '../math'
import {arc,tau} from '../print/circleArc'
export type PinReading={point:string,axis:Axis|'eye',at:number,measured?:Pair}
export type PinResult=PinReading&{expected:Pair,shock:number,travel:number,length:number,delta?:Pair,distance?:number}
export const boardStops=(r:Report)=>[
 {name:'Extension',row:r.rows[0],code:'1',color:C.navy},
 {name:'Shock sag',row:r.sag,code:'2',color:C.orange},
 {name:'Bottom-out',row:r.rows.at(-1)!,code:'3',color:C.green}
]
export const boardPalette=['#275ab3','#168171','#bf4c17','#6555b1','#3d6f94','#7c5d60','#8d7336']
export function span(a:Pair,b:Pair){return Math.hypot(b[0]-a[0],b[1]-a[1])}
export function bounds(points:Pair[],pad=0){
 const xs=points.map(q=>q[0]),ys=points.map(q=>q[1])
 const left=Math.min(...xs)-pad,right=Math.max(...xs)+pad,top=Math.max(...ys)+pad,bottom=Math.min(...ys)-pad
 return {left,right,top,bottom,w:right-left,h:top-bottom}
}
export function boardBounds(r:Report,pad=18){
 const all:Pair[]=[[0,0]]
 for(const q of [...r.rows,r.sag])all.push(...Object.values(q.points))
 return bounds(all,pad)
}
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
// Coordinates in the array are Y up. The caller supplies the origin on
// the page and the positive scale, converting to page Y exactly once.
export function cardPath(points:Pair[],radius:number,x=0,y=0,scale=1){
 const hull=pinHull(points)
 const normal=(a:Pair,b:Pair)=>Math.atan2(a[0]-b[0],b[1]-a[1])
 return hull.map((p,i)=>{
    const a=normal(hull[(i+hull.length-1)%hull.length],p),b=normal(p,hull[(i+1)%hull.length])
    return arc(pt(x+scale*p[0],y-scale*p[1]),radius*scale,a,hull.length===1?tau:(b-a+tau)%tau,!i)
 }).join('')+' Z'
}
export function labels(pins:string[],points:Points,radius:number){
 const used:Pair[]=[]
 // Exact coaxial markers share a crosshair and two distinct text labels.
 return pins.map((id,i)=>{
   const p=points[id]
   const dirs=[-Math.PI/2,Math.PI/2,Math.PI,0,-3*Math.PI/4,-Math.PI/4,3*Math.PI/4,Math.PI/4]
   let best=-Infinity,at=p
   for(const a of dirs){
     const c:Pair=[p[0]+radius*Math.cos(a),p[1]+radius*Math.sin(a)]
     const near=(q:Pair)=>span(q,c)/radius
     const score=Math.min(1.25,...pins.filter((_,j)=>j!==i).map(k=>near(points[k])),...used.map(q=>near(q)*.8))
     if(score>best+.001){best=score;at=c}
   }
   used.push(at)
   return {id,at}
 })
}
export const pinPairs=(card:LinkCard)=>card.pins.flatMap((a,i)=>card.pins.slice(i+1).map(b=>({pair:a+b,length:span(card.centers[a],card.centers[b])})))
export function paperWarnings(r:Report){
 const notes:string[]=[]
 const seen=new Set<string>()
 for(const pins of [r.board.fixed,...r.board.cards.map(k=>k.pins)]){
  for(let i=0;i<pins.length;i++)for(const k of pins.slice(i+1)){
    const j=pins[i],dist=span(r.setup.points[j],r.setup.points[k]),key=j+k
    if(dist<5&&!seen.has(key)){
      seen.add(key)
      notes.push(dist<.001&&key.includes('I')?key+' share a projected center. Mark the idler only.':
       key+' are '+dist.toFixed(2)+' mm apart. Check overlapping marks on the paper model.')
    }
  }
 }
 return notes
}
export function boardTable(r:Report):DataTable{
 const columns=['Part','Pins','Point','Reference','Along +X','Pose','Shock compression mm','Eye spacing mm','Wheel rise mm','X mm','Y mm','Use']
 const rows:DataTable['rows']=[]
 rows.push(['Board',r.board.fixed.join(''),'BB','BB','Forward','Fixed',null,null,null,0,0,'Datum'])
 for(const id of r.board.fixed)rows.push(['Board',r.board.fixed.join(''),id,'BB','Forward','Fixed',null,null,null,...r.setup.points[id],id==='I'?'Idler mark':'Anchor'])
 for(const c of r.board.cards)for(const id of c.pins){
    rows.push([c.name,c.pins.join(''),id,c.pins[0],c.pins[1],'Rigid card',null,null,null,...c.centers[id],id==='I'?'Idler mark':'Pin'])
 }
 for(const t of boardStops(r)){
   const {s,eye,travel,points}=t.row
   for(const {id} of r.nodes)rows.push(['Assembly','',id,'BB','Forward',t.name,s,eye,travel,...points[id],r.board.fixed.includes(id)?'Fixed':'Moving'])
 }
 return {title:'Pivot board',columns,rows}
}
export function readingTable(rows:PinResult[]):DataTable{
 return {title:'Pivot readings',columns:['Point','Axis','At','Shock mm','Eye mm','Wheel rise mm','Expected X','Expected Y','Measured X','Measured Y','Delta X','Delta Y','Distance mm'],
   rows:rows.map(t=>[t.point,t.axis,t.at,t.shock,t.length,t.travel,...t.expected,t.measured?.[0],t.measured?.[1],t.delta?.[0],t.delta?.[1],t.distance])}
}
