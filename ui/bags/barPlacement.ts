import type {Attachment,Bag,BagPlan} from '../bagModel'
import type {G} from '../types'

import {available,footprint,intersect,widest,type Band} from './attachmentSpace'
type Position={at:number,half:number,row:number,gap:number}
type Suggestion={at:number|null,warning:string}

function positions(rows:readonly Attachment[],gap=0):Position[]{
 return rows.flatMap((a,i)=>a.tube!=='bar'?[]:footprint(a).map(([l,h])=>({at:(l+h)/2,half:(h-l)/2,row:i+1,gap})))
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
 const linked=pending.kind==='lace'
 const adjust='This lacing run won’t fit. Reduce the new loop count or spacing, move attachments or choose a single wrap.'
 if(count>1&&pitch<width)return stop('The new loops overlap. Increase their spacing or choose a narrower attachment.')
 const bands:Band[]=[[-outer,-clamp],[clamp,outer]]
 const limits=bands.map(([a,b]):Band=>[Math.max(a,low),Math.min(b,high)])
 if(!available(limits,[],pending).length)return stop(linked?adjust:'No room for this attachment between the stem and controls. Check the bar dimensions or widen the bag.')

 const gap=q.attachmentGap??0
 const own=positions(rows,gap)
 const taken=others.flatMap(p=>{
   if(!p.spec.enabled||p.spec.kind!=='bar'&&p.spec.kind!=='handlebar')return []
   const groups=p.spec.attachments??[...new Map((p.ties??[]).map(t=>[t.row,t.spec])).values()]
   return positions(groups,p.spec.attachmentGap)
 })
 let warning=''
 for(const pos of own){
   const {at,half,row}=pos
   if(!warning){
     const prefix='Group '+row+' '
     if(Math.abs(at)<clamp+half)warning=prefix+'reaches the stem clamp. Move its first position farther from center.'
     else if(Math.abs(at)+half>outer)warning=prefix+'reaches the grip or controls. Move it toward the stem.'
     else if(at-half<low||at+half>high)warning=prefix+'extends past the bag. Move it inside the bag edges.'
     else if(taken.some(p=>Math.abs(at-p.at)<half+p.half+Math.max(p.gap,gap)-1e-6))warning=prefix+'overlaps another attachment or its minimum gap. Adjust its first position or spacing.'
   }
   taken.push(pos)
 }
 // Choose in midpoint coordinates so mirrored groups retain their pitch.
 const blocked=taken.map((p):Band=>{
   const radius=p.half+Math.max(gap,p.gap)
   return [p.at-radius,p.at+radius]
 })
 if(pending.mirrored){
   const at=widest(available(limits,blocked,pending,gap))
   if(at===null)return stop('No matching spaces on both sides of the stem. Try one strap or move another group.')
   return {at,warning}
 }
 const centers=available(limits,blocked,pending,gap)
   .map(([a,b]):Band=>[a+reach,b+reach])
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
