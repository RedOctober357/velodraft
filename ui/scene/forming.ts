// Ideal no-twist bending. X is the incoming straight, Y is 12 o'clock,
// Z is 3 o'clock for an observer looking down that straight in the feed direction.
import {V,Row,Schedule,TubeModel} from '../types'
import {add,sub,mul,unit,dot,cos,sin,clamp,rad,pt,O,delta,times} from '../math'
import {wrap} from '../shop'
import {X,Y,Z,cross,Shell,Basis,axisCamera,turn,transform,fromBasis,section} from './model'
import type {Camera} from './Viewer'
export type Stage='angle'|'flat'|'from'
const circle=(a:number)=>pt(0,cos(a),sin(a))
// A forming plan describes the incoming local blank. The first raw end
// may carry any pivot letter. Its direction here is always forward.
type BendRow=Pick<Row,'i'|'start'|'corner'|'center'|'radius'|'turn'|'mark'|'finish'|'blankClock'|'roll'>&{indexTurn?:number}
export type BendPlan=Pick<Schedule,'from'|'total'|'lead'|'developed'|'trim'>&{rows:BendRow[]}
type BendStock=TubeModel|{od:number,wall:number}
const basis=(r:BendRow):Basis=>{
 const t=unit(sub(r.corner,r.start)),n=unit(sub(r.center,r.start))
 return [t,n,cross(t,n)]
}
const pair=(u:V,v:V,a:number)=>add(mul(u,cos(a)),mul(v,sin(a)))
const advance=(base:V,local:Basis,r:number,step:number,limit:number,clock:number)=>{
 const a=clamp(step/(r*rad),0,limit)
 const [u,n,w]=local
 const axis=pair(u,n,a),normal=pair(n,u,-a)
 // Beyond the last formed degree of arc, advance only along its tangent.
 const center=add(add(base,mul(sub(n,normal),r)),mul(axis,step-a*r*rad))
 const single=pair(normal,w,-clock)
 return {center,axis,single,edge:cross(axis,single)}
}
export const rotationAt=(die:number,row:BendRow)=>row.indexTurn??(row.i===1?delta(die-row.blankClock):row.roll)
export function forming(sc:BendPlan,index:number,die:number,progress:number){
 const row=sc.rows[index],sign=sc.from==='A'?1:-1
 const roll=rotationAt(die,row)
 const remain=(1-clamp(progress,0,1))*roll
 const theta=clamp(progress-1,0,1)*row.turn
 const local=basis(row)
 const N=circle(die),W=cross(X,N)
 const machine:Basis=[X,N,W]
 const stock:Basis=[X,circle(die-remain),circle(die-remain+90)]
 const carry=(v:V)=>fromBasis(stock,transform(local,v))
 const previous=sc.rows.slice(0,index).map(r=>({row:r,cs:basis(r)}))
 const stripe=wrap(die-row.blankClock-remain)
 const clockDouble=wrap(stripe+sign*90)
 const at=(mark:number)=>{
   const step=mark-row.mark
   if(step>=-1e-7||index===0)return advance(O,stock,row.radius,step,theta,row.blankClock)
   let b=previous[0]
   for(const ref of previous)if(ref.row.mark<=mark)b=ref
   const r=b.row
   const q=advance(r.start,b.cs,r.radius,mark-r.mark,r.turn,r.blankClock)
   return {center:carry(sub(q.center,row.start)),single:carry(q.single),edge:carry(q.edge),axis:carry(q.axis)}
 }
 const position=(m:number)=>sc.from==='A'?m+sc.trim-sc.lead:sc.developed-m-sc.trim+sc.lead
 return {row,sign,theta,roll,stripe,clockDouble,remain,at,position,N,W,machine}
}
import {crossPoint} from '../sections'
// Show the working arc plus a short lead-in and lead-out. A fixed
// angular extension would dwarf the entire tube on a large-radius bend.
function dieSpan(row:BendRow,total:number){
 const margin=Math.min(14,Math.max(18,total*.11)/(row.radius*rad))
 return {start:-margin,end:row.turn+Math.min(margin,Math.max(.01,180-row.turn))}
}
export function bendMesh(t:BendStock,sc:BendPlan,index:number,die:number,progress:number){
 const state=forming(sc,index,die,progress)
 const {row,sign,theta,at,position,N,W}=state
 const shell=new Shell(),blue='#1867D4',gold='#E87916',dark='#354D6D'
 const design=[0,sc.total]
 for(const r of sc.rows){
   if(r.i<=row.i){
     const limit=r.i<row.i?r.turn:theta
     const samples=Math.max(1,Math.ceil(limit/2))
     for(let i=0;i<=samples;i++)design.push(r.mark+limit*r.radius*rad*i/samples)
   }
   for(const m of [r.mark,r.finish])design.push(m-.85,m,m+.85)
 }
 if('stations' in t&&t.stockOrigin!=null)for(const s of t.stations)design.push(sc.from==='A'?s.d-sc.trim+sc.lead:sc.developed-s.d-sc.trim+sc.lead)
 const crossAt=(d:number)=>'stations' in t?section(t,d):{h:t.od,b:t.od,shape:{h:t.od,w:t.od}}
 // Include regularly spaced samples for changing cross sections.
 const n=clamp(Math.ceil(sc.total/22),1,160)
 for(let i=1;i<n;i++)design.push(sc.total*i/n)
 const steps=design.filter(d=>d>=0&&d<=sc.total).sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>.000001)
 const rings=times(56).map(i=>({y:cos(i*360/56),z:sin(i*360/56)}))
 let before:V[]|undefined,prev=0
 for(const m of steps){
   const q=at(m)
   const {h,b,shape}=crossAt(position(m))
   const outer=(wall:number)=>rings.map(v=>{
     const [u,w]=crossPoint(shape,v.y,v.z,wall)
     return add(add(q.center,mul(q.single,u)),mul(q.edge,w))
   })
   const circle=outer(0)
   if(before){
     const x=(m+prev)*.5
     const band=sc.rows.find(r=>Math.abs(x-r.mark)<.85||Math.abs(x-r.finish)<.85)
     const main=band?(band.i===row.i?gold:dark):x<row.mark?'#7795B3':x<row.finish?'#B6D7F7':'#ADC1D8'
     const side=sign>0?14:42
     shell.join(before,circle,i=>i===0||i===55?blue:i===side-2||i===side+1?gold:main)
   }
   if(m===0||m===sc.total){
     const inside=outer('wall' in t?t.wall:Math.min(1.4,Math.min(h,b)*.15))
     shell.join(circle,inside,'#E3EBF4')
     const q2=at(m===0?Math.min(16,sc.total/2):Math.max(0,sc.total-16))
     shell.join(inside,inside.map(v=>add(v,sub(q2.center,q.center))),'#344860')
   }
   before=circle;prev=m
 }
 const r=row.radius,d=crossAt(position(row.mark)),half=Math.max(d.h,d.b)*.5
 // A centerline reference segment only. No particular machine or clamp
 // envelope is implied. An outline continues to the release angle.
 const center=mul(N,r)
 const {start:aMin,end:aMax}=dieSpan(row,sc.total)
 const thickness=Math.min(r*.16,half*.95)
 const circlePoint=(a:number,radius:number,z:number)=>add(add(center,mul(pair(N,X,-a),-radius)),mul(W,z))
 const profile=(a:number)=>{
   const o=r-half-1
   return [[o,-half*.74],[o,half*.74],[o-thickness,half*.74],[o-thickness,-half*.74]].map(([radius,z])=>circlePoint(a,Math.max(0,radius),z))
 }
 const bounds=clamp(Math.ceil(aMax-aMin),18,100)
 let beforeDie=profile(aMin)
 shell.quad(dark,beforeDie[0],beforeDie[1],beforeDie[2],beforeDie[3])
 for(let i=1;i<=bounds;i++){
   const a=aMin+(aMax-aMin)*i/bounds
   const face=profile(a)
   shell.join(beforeDie,face,k=>k===0?'#758395':k===2?'#324D68':dark)
   beforeDie=face
 }
 shell.quad(dark,beforeDie[0],beforeDie[1],beforeDie[2],beforeDie[3])
 const graduation=(a:number,col:string,size:number)=>{
   const inner=r-half-1-thickness
   for(const k of [-1,1]){
    shell.cylinder(circlePoint(a,r-half-1,half*.78*k),circlePoint(a,Math.max(.1,inner),half*.78*k),size,col,10)
   }
 }
 for(let a=5;a<aMax;a+=5)graduation(a,'#AFBCCF',.36)
 graduation(0,gold,.8);graduation(row.turn,'#3AA58B',.65)
 return {state,parts:shell.parts(),start:at(0).center,end:at(sc.total).center,bendEnd:at(row.finish).center,center,O}
}

// Keep the die fixed on screen while the blank turns. Sample the
// incoming arm during the roll and the outgoing tangent during the bend.
// The view is independent of the playhead, including while scrubbing.
export function bendCamera(t:BendStock,sc:BendPlan,index:number,die:number,view:Stage):Camera{
 const pose=forming(sc,index,die,2),{machine,row}=pose
 const axes:Basis=view==='flat'?machine:view==='from'?axisCamera(mul(X,-1),Y):turn(machine,24,31)
 const lo=[0,0,0],hi=[0,0,0]
 const include=(p:V)=>{
   for(let i=0;i<3;i++){
     const d=dot(axes[i],p)
     lo[i]=Math.min(lo[i],d);hi[i]=Math.max(hi[i],d)
   }
 }
 const dmax='stations' in t?Math.max(...t.stations.map(p=>Math.max(p.h,p.w))):t.od
 const prior=[0,row.mark]
 for(const b of sc.rows.slice(0,index)){
   const samples=Math.max(2,Math.ceil(b.turn/4))
   for(let j=0;j<=samples;j++)prior.push(b.mark+(b.finish-b.mark)*j/samples)
 }
 const steps=Math.max(1,Math.ceil(Math.abs(pose.roll)/5))
 for(let j=0;j<=steps;j++){
   const before=forming(sc,index,die,j/steps)
   for(const station of prior)include(before.at(station).center)
 }
 const count=Math.max(2,Math.ceil(row.turn/4))
 for(let j=0;j<=count;j++){
   include(forming(sc,index,die,1+j/count).at(sc.total).center)
   include(pose.at(row.mark+(row.finish-row.mark)*j/count).center)
 }
 const r=row.radius,{start,end}=dieSpan(row,sc.total)
 for(let i=0;i<=60;i++){
   const a=start+(end-start)*i/60
   include(add(mul(X,r*sin(a)),mul(pose.N,r*(1-cos(a)))))
 }
 const mid=hi.map((v,i)=>(v+lo[i])/2)
 const span=(i:number)=>Math.max(dmax*3,hi[i]-lo[i]+dmax*1.4+17+sc.total*.003)
 return {basis:axes,width:span(0),height:span(1),origin:fromBasis(axes,pt(mid[0],mid[1],mid[2])),depth:Math.max(3000,sc.total*2.2)}
}
