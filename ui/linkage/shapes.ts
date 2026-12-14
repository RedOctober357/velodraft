import {tubeRuns} from './members'
import {bearingAt,Plate} from './plates'
import type {Style,V} from '../types'
import {angle,dist,dot,len,off,sub,xy} from '../math'
import type {Bar,Frame,Kit,Pair} from './model'
import {tubePaint} from '../paint'

// The solver reports plate edges for measurements. Reconstruct the outer
// skin from those edges on each side, keeping the individual joint offsets.
export type Cheek={id:string,side:string,centers:V[],radius:number,thickness:number,ear:boolean}

export function cheeks(f:Frame,h:Kit){
 const out:Cheek[]=[]
 for(const side of ['Drive','Non-drive']){
   const bars=f.bars.filter(b=>b.side===side)
   for(const id of ['CDF','CDJ','GHF','BR']){
     const ear=id==='BR'
     const edges=bars.filter(b=>b.class===(ear?'ear':'plate')&&id.includes(b.code[0])&&id.includes(b.code[1]))
     if(edges.length!==(ear?1:3))continue
     const nodes=new Map<string,V>()
     for(const b of edges){
        nodes.set(b.code[0],b.start)
        nodes.set(b.code[1],b.end)
     }
     const centers=Array.from(id,k=>nodes.get(k)!)
     if(!centers.every(Boolean))continue
     // The ear's tab thickness is lateral. Its drawing spans the two
     // bosses, with a separate in-plane width.
     const radius=ear?Math.max(bearingAt(h,'B').od/2+1,edges[0].radius):edges[0].radius
     out.push({id,side,centers,radius,thickness:ear?h.tab:h.rocker,ear})
   }
 }
 return out
}

// Bars refer to CDF or CDJ. The physical datum is D to C, including
// on the left side. Only the view changes when the part is flipped.
export const pairFor=(f:Cheek,plates?:Plate[])=>f.ear?undefined:plates?.find(p=>p.holes.every(h=>f.id.includes(h.id)))
export function plateTransform(f:Cheek,p:Plate){
 const from=f.centers[f.id.indexOf(p.key[0])],to=f.centers[f.id.indexOf(p.key[1])]
 const axis=xy(sub(to,from)),l=len(axis),cx=axis.x/l,sy=axis.y/l
 return ([x,y]:Pair)=>off(from,cx*x-sy*y,sy*x+cx*y)
}
export function openingPath(f:Cheek,p?:Plate,step=6){
 if(!p?.window||p.cutHolds.length)return []
 return rim(p.window.centers.map(plateTransform(f,p)),p.window.radius,step)
}

// Convex rim around two or three centers or an ordered CCW core. Use the same ordered outline
// for the 2D fill, the paper outline and the sides of the 3D plate.
// All Z changes occur along a straight span between the two bosses.
export function rim(centers:V[],radius:number,step=9){
 const pts=centers.filter((v,i)=>centers.slice(0,i).every(a=>dist(xy(v),xy(a))>1e-7))
 if(pts.length===3){
   const u=sub(pts[1],pts[0]),v=sub(pts[2],pts[0])
   const area=u.x*v.y-u.y*v.x
   if(Math.abs(area)<1e-6){
     const axis=Math.abs(u.x)+Math.abs(v.x)>Math.abs(u.y)+Math.abs(v.y)?'x':'y'
     pts.sort((a,b)=>a[axis]-b[axis]);pts.splice(1,1)
   }else if(area<0)pts.reverse()
 }
 const outline:V[]=[]
 for(let i=0;i<pts.length;i++){
   const a=pts[(i+pts.length-1)%pts.length],b=pts[i],c=pts[(i+1)%pts.length]
   const start=angle(sub(b,a))-90
   const span=pts.length===1?360:pts.length===2?180:(angle(sub(c,b))-90-start+360)%360
   const n=Math.max(1,Math.ceil(span/step))
   for(let j=0;j<=n;j++){
     if(j===n&&pts.length===1)break
     const t=(start+span*j/n)*Math.PI/180
     outline.push(off(b,radius*Math.cos(t),radius*Math.sin(t)))
   }
 }
 return outline
}

// Outer side of the drive plate. The opening facing the viewer can be
// smaller than a race pressed from the far side. Keep the bolt bore
// distinct so the side elevation agrees with the section and plate print.
export function visibleJoint(h:Kit,id:string,plates?:Plate[]){
 const hole=plates?.flatMap(p=>p.holes).find(x=>x.id===id)
 const bearing=bearingAt(h,id)
 const eye=id==='E'||id==='F'
 const bolt=eye?(id==='E'?h.boltE:h.boltF):bearing.id
 if(hole){
   const dia=hole.face==='inside'?hole.through:hole.diameter
   const path=hole.axle?.paths[0],part=hole.axle?.spec.bolt
   if(path&&part){
     // A drive-side observer sees the positive Z end of this path.
     const head=path.head>path.receiver
     const hardware={head,radius:(head?part.headOd:part.nutOd)/2,
       open:!head&&part.bottom==null,bore:part.diameter/2}
     return {radius:Math.max(dia/2,bolt/2,hardware.radius),bore:bolt/2,matched:true,hardware}
   }
   return {radius:Math.max(dia,bolt)/2,bore:bolt/2,matched:true}
 }
 return {radius:eye?Math.max(10,bolt/2):bearing.od/2,bore:bolt/2,matched:false}
}

// Retain the far tube when its projected profile differs. A fixture
// drawing requests a single hand, even for coincident elevations.
export function elevation(f:Frame,side?:number){
 const runs=tubeRuns(f.bars.filter(b=>b.class!=='plate'&&b.class!=='ear'))
 for(const run of runs){
   const d=xy(sub(run.end,run.start)),l=len(d)
   if(l>.0001&&run.chain.length>2&&run.chain.every(p=>{
     const v=xy(sub(p,run.start)),n=dot(d,v)
     return n>=-1e-6&&n<=l*l+1e-6&&Math.abs(d.x*v.y-d.y*v.x)<1e-6*l
   })){run.chain=[run.start,run.end];run.runs=[0,run.length]}
 }
 return runs.filter(b=>{
    if(side)return b.side!==(side>0?'Non-drive':'Drive')
    if(b.side!=='Non-drive'||b.part.startsWith('Brake'))return true
    return !runs.some(r=>r.side==='Drive'&&r.code===b.code&&r.radius===b.radius&&r.chain.length===b.chain.length
       &&r.chain.every((v,i)=>dist(xy(v),xy(b.chain[i]))<1e-5))
 })
}

export const linkPaint=(k:Style,b:Bar)=>{
 if(b.code==='JH')return '#556780'
 if(b.part.startsWith('Brake'))return '#495668'
 if(b.code==='BRG')return tubePaint(k,'sbr')
 if(['BC','CR','RF'].includes(b.code))return tubePaint(k,'ss')
 return tubePaint(k,'cs')
}
