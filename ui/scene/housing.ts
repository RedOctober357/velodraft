import type {Scene,V} from '../types'
import {add,along,dist,mid,mul,off,pt,sub,unit} from '../math'
import {buildRuns,onSpan,type Run} from '../cables/paths'
import {color,Shell} from './model'
import {pipe,type steer} from './parts'

type Front=ReturnType<typeof steer>

// Reuse the editor's actual outside spans. Side sketches carry no depth,
// so interpolate depth between their known guides, ports and controls.
export function cableHousing(shell:Shell,scene:Scene,front:Front,drive:boolean){
 const {g}=scene.doc.design,{s}=scene,{p}=s
 function place(run:Run,node:Run['nodes'][number]){
   const {key,nodes}=run,{stop}=node,q=node.p
   const frontHose=key==='frontBrake',sign=frontHose||key==='dropper'?-1:1
   if(node===nodes[0]&&key!=='power'&&!run.electrical){
     if(g.barStyle==='drop')return front.move(off(q,0,0,g.barWidth/2*sign))
     const w=g.barWidth/2,e=off(p.barEnd,0,0,w*sign)
     const m=off(p.hands,0,0,(w-g.gripWidth)*sign),dir=unit(sub(e,m))
     const lever=frontHose||key==='brake'
     return front.move(off(add(m,mul(dir,lever?-8:0)),lever?32:6,lever?-12:-23))
   }
   if(node===nodes.at(-1)&&key!=='power'){
     if(key==='shift')return off(q,0,0,g.hubWidth/2+12)
     if(key==='brake'||frontHose){
       const hub=(frontHose?g.frontHub:g.hubWidth)/2
       const end=off(q,0,0,g.brakes==='disc'?-hub+g.rotorOffset-7:-12)
       return frontHose?front.move(end):end
     }
   }
   if(stop?.row!=null){
     const row=s.routes[stop.row],mark=row?.mark
     if(mark)return row.spec.kind==='guide'?add(mark.skin,mul(mark.ray,row.spec.width/2)):mark.skin
   }
   if(stop?.pin){
     const {target,at,offset}=stop.pin
     if(target==='fork'){
       const t=s.tubes.fbL
       return front.move(off(q,0,0,t?along(t,(1-at)*t.length).z:-g.frontHub/2-8))
     }
     const tube=s.tubes[target]
     if(tube){
        const u=at*tube.length,r=tube.stations.find(st=>st.d>=u)?.w??tube.stations.at(-1)!.w
        const side=target.endsWith('L')||key==='brake'||key==='dropper'?-1:1
        return off(q,0,0,along(tube,u).z+side*Math.sqrt(Math.max(0,(r/2)**2-offset**2)))
     }
   }
   return q
 }
 for(const run of buildRuns(scene,front.front)){
    if(run.reason||run.line.hidden||!drive&&['shift','brake','frontBrake'].includes(run.key))continue
    shell.part('Cables / '+run.name)
    const endpoints=new Map(run.nodes.map(n=>[n.p,place(run,n)]))
    const radius=run.electrical||run.key==='power'?1.45:2.35
    for(const span of run.spans){
       if(span.inside)continue
       const a=endpoints.get(span.a)??span.a,d=endpoints.get(span.d)??span.d
       if(dist(a,d)<.1)continue
       const first=span.a===run.nodes[0]?.p&&!run.electrical&&run.key!=='power'
       const b=add(a,first?sub(front.move(span.b),front.move(span.a)):sub(span.b,span.a))
       const c=add(d,run.key==='frontBrake'?sub(front.move(span.c),front.move(span.d)):sub(span.c,span.d))
       const curve={...span,a,b:mid(b,pt(b.x,b.y,d.z),.24),c:mid(c,pt(c.x,c.y,a.z),.18),d}
       pipe(shell,Array.from({length:25},(_,i)=>[onSpan(curve,i/24),radius]),color.dark,10)
    }
 }
}
