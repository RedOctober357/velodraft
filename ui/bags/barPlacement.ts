import type {Attachment,Bag,BagPlan} from '../bagModel'
import type {G} from '../types'

type Band=[number,number]
type Position={at:number,half:number,row:number}
type Suggestion={at:number|null,warning:string}

// Intervals are sorted and closed. A strap can fit exactly between two edges.
function intersect(a:Band[],b:Band[]){
 const result:Band[]=[]
 for(let i=0,j=0;i<a.length&&j<b.length;){
   const low=Math.max(a[i][0],b[j][0]),high=Math.min(a[i][1],b[j][1])
   if(low<=high)result.push([low,high])
   if(a[i][1]<b[j][1])i++
   else j++
 }
 return result
}

function positions(rows:readonly Attachment[]):Position[]{
 return rows.flatMap((a,i)=>a.tube!=='bar'?[]:a.kind==='lace'?
    [{at:a.at+(a.count-1)*a.pitch/2,half:(a.width+(a.count-1)*a.pitch)/2,row:i+1}]:
    Array.from({length:a.count},(_,j)=>({at:a.at+j*a.pitch,half:a.width/2,row:i+1})))
}

// Work in signed bar stations (positive toward the rider's right). The
// handlebar panel faces the rider, so its local x is the negative station.
export function barPlacement(g:G,q:Bag,plan:BagPlan|undefined,rows:readonly Attachment[],
 pending:Attachment,others:readonly BagPlan[]=[]):Suggestion{
 const stop=(warning:string):Suggestion=>({at:null,warning})
 if(!q.enabled)return stop('Enable this bag to place bar attachments.')
 const panel=plan?.profile??[]
 if(q.kind==='handlebar'&&panel.length<3)return stop('Finish the handlebar panel to place attachments.')
 const low=q.kind==='bar'?-q.width/2:-Math.max(...panel.map(p=>p.x))
 const high=q.kind==='bar'?q.width/2:-Math.min(...panel.map(p=>p.x))
 // Match fixings.rs at the stem and grips. On flat and BMX bars the
 // control collar in Front extends 18 + 32/2 mm inboard of each grip.
 const flat=g.barStyle==='flat'||g.barStyle==='bmx'
 const clamp=g.stemFace/2,grip=g.barWidth/2-g.gripWidth
 const outer=flat?grip-34:Math.min(grip,g.barWidth*.35)
 const {count,pitch,width}=pending,reach=(count-1)*pitch/2
 if(!Number.isInteger(count)||count<1||count>32)return stop('Use a whole number of positions from 1 to 32.')
 // One lacing run occupies the entire space from the first loop to the
 // last one. Fitting individual cords into gaps weaves groups together.
 const linked=pending.kind==='lace',half=width/2+(linked?reach:0)
 const adjust='This lacing run won’t fit. Reduce the new loop count or spacing, move attachments or choose a single wrap.'
 if(count>1&&pitch<width)return stop('The new loops overlap. Increase their spacing or choose a narrower attachment.')
 const bands:Band[]=[[-outer,-clamp],[clamp,outer]]
 let free:Band[]=bands.map(([a,b]):Band=>[Math.max(a,low)+half,Math.min(b,high)-half]).filter(([a,b])=>a<=b)
 if(!free.length)return stop(linked?adjust:'No room for this attachment between the stem and controls. Check the bar dimensions or widen the bag.')

 const own=positions(rows)
 const taken=others.flatMap(p=>{
   if(!p.spec.enabled||p.spec.kind!=='bar'&&p.spec.kind!=='handlebar')return []
   const groups=p.spec.attachments??[...new Map((p.ties??[]).map(t=>[t.row,t.spec])).values()]
   return positions(groups)
 })
 let warning=''
 for(const pos of own){
   const {at,half,row}=pos
   if(!warning){
     const prefix='Group '+row+' '
     if(Math.abs(at)<clamp+half)warning=prefix+'reaches the stem clamp. Move its first position farther from center.'
     else if(Math.abs(at)+half>outer)warning=prefix+'reaches the grip or controls. Move it toward the stem.'
     else if(at-half<low||at+half>high)warning=prefix+'extends past the bag. Move it inside the bag edges.'
     else if(taken.some(p=>Math.abs(at-p.at)<half+p.half))warning=prefix+'overlaps another attachment. Adjust its first position or spacing.'
   }
   taken.push(pos)
 }
 for(const pos of taken){
   const space=pos.half+half,left=pos.at-space,right=pos.at+space
   free=free.flatMap(([a,b]):Band[]=>{
     if(left>=b||right<=a)return [[a,b]]
     const pieces:Band[]=[]
     if(a<=left)pieces.push([a,left])
     if(right<=b)pieces.push([right,b])
     return pieces
   })
 }

 // Intersect the legal positions of every loop in the group, expressed
 // relative to its midpoint. Mirroring then works for positive pitch too.
 let centers:Band[]=linked?free:free.map(([a,b])=>[a+reach,b+reach])
 for(let i=1;!linked&&i<count&&centers.length;i++){
   const delta=reach-i*pitch
   centers=intersect(centers,free.map(([a,b])=>[a+delta,b+delta]))
 }
 if(!centers.length)return stop(linked?adjust:count>1?
    'This group won’t fit between the stem and controls. Choose a single wrap or move existing attachments.':
    'No clear space for another bar attachment. Move, narrow or remove an existing group on this or another bag.')

 const balance=own.reduce((n,p)=>n+Math.sign(p.at),0)
 const preferred=intersect(centers,balance<0?[[0,Infinity]]:[[-Infinity,0]])
 const choices=preferred.length?preferred:centers
 const suggestion=(mid:number):Suggestion=>({at:mid-reach,warning})
 // A single wrap may mirror one strap of a repeated row. A whole group
 // should mirror the complete pattern, including pitch and loop count.
 const targets=count===1?own.map(p=>-p.at):rows
    .filter(row=>row.tube==='bar'&&row.count===count&&row.pitch===pitch)
    .map(row=>-row.at-reach)
 for(const target of targets.reverse()){
   if((balance?choices:centers).some(([a,b])=>target>=a&&target<=b))return suggestion(target)
 }
 const mirrored=intersect(choices,centers.map(([a,b]):Band=>[-b,-a]).reverse())
 const [a,b]=(mirrored.length?mirrored:choices).reduce((best,v)=>v[1]-v[0]>best[1]-best[0]?v:best)
 const mid=(a+b)/2
 return suggestion(Math.max(a,Math.min(b,Math.round(mid))))
}
