import type {Scene,V,CableKey} from '../types'
import {add,along,dist,mid,mul,off,pt,sub,unit,len} from '../math'
import {buildRuns,onSpan,type Run} from './paths'
import {locate,targets} from './anchors'
import {tubeRuns} from '../linkage/members'
import {motionScene,type Pose} from '../linkage/model'
import {steer} from '../scene/parts'

type Front=ReturnType<typeof steer>
type Piece={points:V[],inside:boolean,length:number}
const arc=(p:V[])=>p.slice(1).reduce((n,q,i)=>n+dist(p[i],q),0)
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
 for(let i=0;i<19;i++){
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
export function trace(scene:Scene,front:Front,run:Run,showLoop=true){
 const {g}=scene.doc.design,{s}=scene,{p}=s
 function place(run:Run,node:Run['nodes'][number]){
   const {key,nodes}=run,{stop}=node,q=node.p
   const frontHose=key==='frontBrake',sign=frontHose||key==='dropper'?-1:1
   if(node===nodes[0]&&key!=='power'&&!run.electrical){
     if(g.barStyle==='drop')return off(q,0,0,g.barWidth/2*sign)
     const w=g.barWidth/2,e=off(p.barEnd,0,0,w*sign)
     const m=off(p.hands,0,0,(w-g.gripWidth)*sign),dir=unit(sub(e,m))
     const lever=frontHose||key==='brake'
     return off(add(m,mul(dir,lever?-8:0)),lever?32:6,lever?-12:-23)
   }
   if(node===nodes.at(-1)&&key!=='power'){
     if(key==='shift')return off(q,0,0,g.hubWidth/2+12)
     if(key==='brake'||frontHose){
       const hub=(frontHose?g.frontHub:g.hubWidth)/2
       const end=off(q,0,0,g.brakes==='disc'?-hub+g.rotorOffset-7:-12)
       return end
     }
   }
   if(stop?.row!=null){
     const row=s.routes[stop.row],mark=row?.mark
     if(mark)return row.spec.kind==='guide'?add(mark.skin,mul(mark.ray,row.spec.width/2)):mark.skin
   }
   if(stop?.pin){
     const {target,at,offset,z,lower}=stop.pin
     if(target==='fork'){
       const t=s.tubes.fbL
       const rail=lower&&g.forkType==='suspension'?targets(scene,p.front).fork:undefined
       const location=rail?add(locate(rail,at,offset),sub(front.front,p.front)):q
       return pt(location.x,location.y,z??(t?along(t,(1-at)*t.length).z:-g.frontHub/2-8))
     }
     if(z!=null)return pt(q.x,q.y,z)
     const tube=s.tubes[target]
     if(tube){
        const u=at*tube.length,r=tube.stations.find(st=>st.d>=u)?.w??tube.stations.at(-1)!.w
        const side=target.endsWith('L')||key==='brake'||key==='dropper'?-1:1
        return off(q,0,0,along(tube,u).z+side*Math.sqrt(Math.max(0,(r/2)**2-offset**2)))
     }
     if(target!=='free')return off(q,0,0,armDepth(scene,target,at))
   }
   return q
 }
 const nodes=run.nodes.map((n,i)=>{
   const rotates=n.stop?.pin?.target==='fork'||i===0&&run.key!=='power'&&!run.electrical||i===run.nodes.length-1&&run.key==='frontBrake'
   const move=rotates?front.move:(p:V)=>p,rest=place(run,n)
   return {name:n.name,at:move(rest),rest,source:n.p,move}
 })
 const points=new Map(nodes.map(n=>[n.source,n]))
 const pieces:Piece[]=[]
 const alerts=[...run.warnings]
 let outside=0,total=0,extra=showLoop?run.line.serviceLoop??0:0
 for(const span of run.spans){
    const from=points.get(span.a),to=points.get(span.d)
    const a=from?.at??span.a,d=to?.at??span.d
    if(dist(a,d)<.1){alerts.push('Check coincident 3D guide positions.');continue}
    // Blend control depths in the neutral position before rotating.
    // A run fixed entirely to the fork must keep its length when steering.
    const b=add(from!.rest,sub(span.b,span.a)),c=add(to!.rest,sub(span.c,span.d))
    const curve={...span,a,b:from!.move(mid(b,pt(b.x,b.y,to!.rest.z),.24)),c:to!.move(mid(c,pt(c.x,c.y,from!.rest.z),.18)),d}
    let path=Array.from({length:33},(_,i)=>onSpan(curve,i/32))
    if(extra>0&&!span.inside){path=service(path,extra);extra=0}
    const length=arc(path)
    pieces.push({points:path,inside:span.inside,length})
    total+=length
    if(!span.inside)outside+=length
 }
 if(extra>0)alerts.push('No external span is available for the loop.')
 const valid=!run.reason&&pieces.length>0&&pieces.length===nodes.length-1&&!run.stops.some(s=>s.problem&&s.problem!=='Disabled')&&!extra
 return {pieces,nodes,total,outside,alerts,valid}
}
export const poseName:Record<Pose,string>={unloaded:'Extended',sagged:'Sag',bottomOut:'Bottom-out'}
export function envelope(base:Scene,key:CableKey,limit:number){
 const g=base.doc.design.g
 const poses:Pose[]=base.s.motion?['unloaded','sagged','bottomOut']:['unloaded']
 const forks=g.forkType==='suspension'?[...new Set([0,g.sag,g.travel/2,g.travel])]:[0]
 const turns=[...new Set([-limit,-limit/2,0,limit/2,limit])]
 const samples:{pose:Pose,travel:number,angle:number,length:number,outside:number,valid:boolean}[]=[]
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
 const max=samples.reduce<typeof samples[number]|undefined>((x,q)=>!x||q.length>x.length?q:x,undefined)
 const min=Math.min(...samples.map(x=>x.length))
 const valid=!!max&&samples.length===poses.length*forks.length*turns.length&&samples.every(x=>x.valid&&(!loop||x.outside>0))
 return {samples,max,min,valid,needed:valid?max!.length+loop:undefined}
}
