import type {Scene,V,CableKey,Pin} from '../types'
import {add,along,dist,mid,mul,off,pt,sub,unit,len} from '../math'
import {buildRuns,onSpan,type Run} from './paths'
import {brakeDepth,gripMount,hoodMount,railRadius} from './anchors'
import {tubeRuns} from '../linkage/members'
import {motionScene,type Pose} from '../linkage/model'
import {steer} from '../scene/parts'

type Front=ReturnType<typeof steer>
type Piece={points:V[],inside:boolean,length:number}
// Uniform samples on each span. Richardson extrapolation from 16 and 32
// chords removes the leading shortfall on bends without a denser mesh.
function arc(p:V[]){
 let fine=0,coarse=0
 for(let i=1;i<p.length;i++){
   fine+=dist(p[i-1],p[i])
   if(i%2===0)coarse+=dist(p[i-2],p[i])
 }
 return fine+(fine-coarse)/3
}
// Add developed length without displacing or changing the tangent at
// either guide. The bow is a planning envelope for the extra housing.
function service(points:V[],extra:number){
 const a=points[0],b=points.at(-1)!,bow=sub(points[points.length>>1],mid(a,b))
 const d=unit(sub(b,a))
 const normal=len(bow)>.01?unit(bow):Math.hypot(d.x,d.y)>.001?unit(pt(d.y,-d.x)):pt(1,0,0)
 const target=arc(points)+extra
 const shape=(height:number)=>points.map((p,i)=>{
    const t=i/(points.length-1)
    return add(p,mul(normal,16*t*t*(1-t)*(1-t)*height))
 })
 let lo=0,hi=target
 for(let i=0;i<28;i++){
    const h=(lo+hi)/2
    if(arc(shape(h))<target)lo=h;else hi=h
 }
 return shape((lo+hi)/2)
}
function armDepth(scene:Scene,target:string,at:number){
 const frame=scene.s.pose||scene.s.motion?.unloaded
 if(!frame)return 0
 const bar=tubeRuns(frame.bars).find(b=>b.code+(b.side==='Non-drive'&&b.class==='tube'?'L':'')===target)
 if(!bar)return 0
 const d=at*bar.length
 const i=bar.runs.findIndex((x,i)=>i>0&&x>=d)
 if(i<1)return bar.chain.at(-1)?.z||0
 return mid(bar.chain[i-1],bar.chain[i],(d-bar.runs[i-1])/Math.max(.0001,bar.runs[i]-bar.runs[i-1])).z
}
export function guideDepth(scene:Scene,key:CableKey,{target,at,offset,z}:Pin){
 const {g}=scene.doc.design,{s}=scene
 if(z!=null)return z
 if(target==='fork'){
   const t=s.tubes.fbL
   return t?along(t,(1-at)*t.length).z:-(g.forkHub||g.frontHub)/2-8
 }
 const tube=s.tubes[target]
 if(tube){
    const u=at*tube.length,r=railRadius(tube,u,'w'),h=railRadius(tube,u)
    const side=target.endsWith('L')||key==='brake'||key==='dropper'?-1:1
    return along(tube,u).z+side*r*Math.sqrt(Math.max(0,1-(offset/Math.max(.001,h))**2))
 }
 return target==='free'?0:armDepth(scene,target,at)
}
export function trace(scene:Scene,front:Front,run:Run,showLoop=true){
 const {g}=scene.doc.design,{s}=scene
 function place(run:Run,node:Run['nodes'][number]){
   const {key,nodes}=run,{stop}=node,q=node.p
   const frontHose=key==='frontBrake',sign=frontHose||key==='dropper'?-1:1
   if(node===nodes[0]&&key!=='power'&&!run.electrical){
     if(g.barStyle==='drop')return hoodMount(scene,sign)
     const {at}=gripMount(scene,sign)
     return frontHose||key==='brake'?at(35,-12,-8):at(5,-25,0)
   }
   if(node===nodes.at(-1)&&key!=='power'){
     if(key==='shift')return off(q,0,0,g.hubWidth/2+12)
     if(key==='brake'||frontHose)return off(q,0,0,brakeDepth(g,frontHose))
   }
   if(stop?.row!=null){
     const row=s.routes[stop.row],mark=row?.mark
     if(mark)return row.spec.kind==='guide'?add(mark.skin,mul(mark.ray,row.spec.width/2)):mark.skin
   }
   return stop?.pin?pt(q.x,q.y,guideDepth(scene,key,stop.pin)):q
 }
 const nodes=run.nodes.map((n,i)=>{
   const rotates=n.stop?.pin?.target==='fork'||i===0&&run.key!=='power'&&!run.electrical||i===run.nodes.length-1&&run.key==='frontBrake'
   const move=rotates?front.move:(p:V)=>p,rest=place(run,n)
   return {name:n.name,at:move(rest),rest,source:n.p,move}
 })
 const points=new Map(nodes.map(n=>[n.source,n]))
 const pieces:Piece[]=[]
 const alerts=[...run.warnings]
 let outside=0,total=0,baseLength=0,baseOutside=0,extra=showLoop?run.line.serviceLoop??0:0
 for(const span of run.spans){
    const from=points.get(span.a),to=points.get(span.d)
    const a=from?.at??span.a,d=to?.at??span.d
    if(dist(a,d)<.1){alerts.push('Check coincident 3D guide positions.');continue}
    // Blend control depths in the neutral position before rotating.
    // A run fixed entirely to the fork must keep its length when steering.
    const b=add(from!.rest,sub(span.b,span.a)),c=add(to!.rest,sub(span.c,span.d))
    const curve={...span,a,b:from!.move(mid(b,pt(b.x,b.y,to!.rest.z),.24)),c:to!.move(mid(c,pt(c.x,c.y,from!.rest.z),.18)),d}
    let path=Array.from({length:33},(_,i)=>onSpan(curve,i/32))
    const raw=arc(path)
    baseLength+=raw
    if(!span.inside)baseOutside+=raw
    let length=raw
    if(extra>0&&!span.inside){path=service(path,extra);length=arc(path);extra=0}
    pieces.push({points:path,inside:span.inside,length})
    total+=length
    if(!span.inside)outside+=length
 }
 if(extra>0)alerts.push('No external span is available for the loop.')
 const valid=!run.reason&&!run.blocked&&pieces.length>0&&pieces.length===nodes.length-1&&!extra
 return {pieces,nodes,total,outside,baseLength,baseOutside,alerts,valid}
}
export const poseName:Record<Pose,string>={unloaded:'Extended',sagged:'Sag',bottomOut:'Bottom-out'}
type Position={pose:Pose,travel:number,angle:number}
type Sample=Position&{length:number,outside:number,valid:boolean}
function summary(samples:Sample[],complete:boolean,loop:number){
 // Prefer straight ahead if the complete hose steers as a rigid body.
 const max=samples.reduce<Sample|undefined>((x,q)=>!x||q.length>x.length+1e-7||
   Math.abs(q.length-x.length)<1e-7&&Math.abs(q.angle)<Math.abs(x.angle)?q:x,undefined)
 const min=samples.length?Math.min(...samples.map(x=>x.length)):0
 const valid=!!max&&complete&&samples.every(x=>x.valid&&(!loop||x.outside>0))
 return {samples,max,min,valid,needed:valid?max!.length+loop:undefined}
}
// Include an intermediate slider position in the displayed stock check
// and CSV. Keep the regular grid cached while dragging the controls.
export function includePose(grid:ReturnType<typeof summary>,position:Position,info:ReturnType<typeof trace>,loop:number){
 const {pose,travel,angle}=position
 if(grid.samples.some(s=>s.pose===pose&&s.travel===travel&&s.angle===angle))return grid
 const current={...position,length:info.baseLength,outside:info.baseOutside,valid:info.valid}
 return summary([...grid.samples,current],grid.valid,loop)
}
export function envelope(base:Scene,key:CableKey,limit:number){
 const g=base.doc.design.g
 const poses:Pose[]=base.s.motion?['unloaded','sagged','bottomOut']:['unloaded']
 const forks=g.forkType==='suspension'?[...new Set([0,g.sag,g.travel/2,g.travel])]:[0]
 const turns=[...new Set([-limit,-limit/2,0,limit/2,limit])]
 const samples:Sample[]=[]
 for(const pose of poses){
    const scene=motionScene(base,pose)
    for(const travel of forks){
      const run=buildRuns(scene,steer(scene,travel,0).front).find(r=>r.key===key)!
      if(run.reason||!run.spans.length)continue
      for(const angle of turns){
         const info=trace(scene,steer(scene,travel,angle),run,false)
         samples.push({pose,angle,travel,length:info.total,outside:info.outside,valid:info.valid})
      }
    }
 }
 const loop=base.doc.design.cables?.[key]?.serviceLoop||0
 return summary(samples,samples.length===poses.length*forks.length*turns.length,loop)
}
