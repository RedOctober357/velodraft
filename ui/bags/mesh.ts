// Both GLB and the live 3D view consume the fitted panel in its local plane.
// Texture coordinates are normalized only after the pattern is laid out in mm.
import earcut,{deviation} from 'earcut'
import type {Scene,V} from '../types'
import type {BagPlan,BagPose} from '../bagModel'
import {bagName} from '../bagModel'
import {add,sub,dot,mul,dist,len,unit,mid,clamp,pt,O,sin,cos} from '../math'
import {cross,RGB,Shell} from '../scene/model'
import {bounds,defaultFinish,pixels,surface,visiblePiping,type Face} from './finish'
import {pipingInset} from './piping'
import {profileMesh} from './profileMesh'
import {ties,type Tie} from './mounts'
import {run} from './zipper'
type Move=(p:V)=>V
export const world=(o:BagPose,p:V,z:number)=>add(add(o.origin,mul(o.u,p.x)),add(mul(o.v,p.y),mul(o.n,z)))
type UV=[number,number]
type Vertex=[V,UV]
type Shaping={profile:ReturnType<typeof profileMesh>,place:Move}
export type BagRender={art?:boolean,attachments?:boolean,separate?:boolean,side?:'left'|'right'|'both'}

// The same station cuts apply to every joined ring and cylinder, before
// moving the panel into its mounted pose. Hardware on the bike stays put.
class ShapedTrim extends Shell{
 constructor(private target:Shell,private shape:Shaping){super()}
 override tri(color:string,a:V,b:V,c:V){
   const {profile,place}=this.shape
   profile.triangle(a,b,c,(x,y,z)=>this.target.tri(color,place(x),place(y),place(z)))
 }
}

// Work in winding order even on a left-handed copy so the diffuse light,
// UVs and exported normals all follow the displayed outside of the bag.
function skin(shell:Shell,scene:Scene,plan:BagPlan,pose:BagPose,art:boolean,face:Face,color:string,shape?:Shaping){
 const left=pose.side==='left',back=face==='inner'
 const image=art&&surface(scene,plan,face,left!==back)
 const data:number[]=[],coords:number[]=[]
 function draw(a:Vertex,b:Vertex,c:Vertex){
    const point=left!==back?[a,c,b]:[a,b,c]
    const [u,v,w]=point.map(x=>x[0])
    const normal=unit(cross(sub(v,u),sub(w,u)))
    if(len(normal)<.9)return
    if(!image){shell.tri(color,u,v,w);return}
    for(const [p,uv] of point){data.push(p.x,p.y,p.z,normal.x,normal.y,normal.z);coords.push(...uv)}
 }
 function tri(a:Vertex,b:Vertex,c:Vertex){
    if(!shape)return draw(a,b,c)
    shape.profile.triangle({...a[0],uv:a[1]},{...b[0],uv:b[1]},{...c[0],uv:c[1]},(x,y,z)=>
      draw([shape.place(x),x.uv!],[shape.place(y),y.uv!],[shape.place(z),z.uv!]))
 }
 function end(){
   if(!data.length||!image)return
   shell.surface({shift:O,data:new Float32Array(data),ink:RGB(color),art:{uv:new Float32Array(coords),texture:pixels(image)}})
 }
 return {tri,end}
}
function panel(shell:Shell,scene:Scene,p:BagPlan,o:BagPose,move:Move,art:boolean){
 const q=p.spec,half=q.width/2,pts=p.profile??p.outline
 const pipe=visiblePiping(q)
 const cap=pipe?pipingInset(pts,pipe.diameter):pts
 const flat=cap.flatMap(v=>[v.x,v.y]),indices=earcut(flat,[],2)
 if(!indices.length||!(deviation(flat,[],2,indices)<1e-6))return false
 const finish=q.finish??defaultFinish(q)
 const {x0,y0,y1,w,h}=bounds(pts)
 const shape:Shaping|undefined=q.kind==='handlebar'&&q.sideProfile&&q.sideProfile.length>=2?{
    profile:profileMesh(q.width,y0,y1,q.sideProfile,pipe?.diameter),place:p=>move(world(o,p,p.z))
 }:undefined
 const trim=shape?new ShapedTrim(shell,shape):shell
 const at=(v:V,z:number)=>shape?pt(v.x,v.y,z):move(world(o,v,z))
 const ring=(points:V[],z:number)=>points.map(v=>at(v,z))
 const outer=ring(cap,half),inner=ring(cap,-half)
 for(const name of ['outer','inner'] as const){
    const pts3=name==='outer'?outer:inner
    const uv:Vertex[]=cap.map((v,i)=>[pts3[i],[(v.x-x0)/w,(y1-v.y)/h]])
    const f=skin(shell,scene,p,o,art,name,finish.face.color,shape)
    for(let i=0;i<indices.length;i+=3)f.tri(uv[indices[i]],uv[indices[i+1]],uv[indices[i+2]])
    f.end()
 }
 const margin=pipe?pipe.diameter/q.width:0
 const front=pipe?ring(pts,half-pipe.diameter):outer
 const back=pipe?ring(pts,-half+pipe.diameter):inner
 if(pipe){
   // Sweep the exposed semicircle of each cord, joining its ends to
   // the panel and gusset with narrow strips of binding. Both crowns
   // touch the finished envelope. No cylinder protrudes through it.
   for(const side of [1,-1]){
      let prev=side>0?outer:inner
      const join=(next:V[],color:string)=>{
        if((side>0)!==(o.side==='left'))trim.join(next,prev,color)
        else trim.join(prev,next,color)
        prev=next
      }
      for(let k=0;k<=12;k++){
         const angle=135-15*k,inset=(1-cos(angle))/2
         const z=side*(half-pipe.diameter*(1-sin(angle))/2)
         join(pts.map((p,i)=>at(mid(p,cap[i],inset),z)),k?pipe.color:finish.trim)
      }
      join(side>0?front:back,finish.trim)
   }
 }
 const edge=skin(shell,scene,p,o,art,'edge',finish.edge.color,shape)
 const lengths=pts.map((v,j)=>dist(v,pts[(j+1)%pts.length]))
 const total=lengths.reduce((a,b)=>a+b,0)
 let atD=0
 for(let i=0;i<pts.length;i++){
   // Handlebar rolls start at the front. Put the texture seam on the
   // rear facet, opposite the center of the visible print.
   const shift=q.kind==='bar'?(i<pts.length/2?.5:-.5):0
   const j=(i+1)%pts.length,u=atD/total+shift,v=(atD+lengths[i])/total+shift
   edge.tri([back[i],[u,1-margin]],[back[j],[v,1-margin]],[front[j],[v,margin]])
   edge.tri([front[j],[v,margin]],[front[i],[u,margin]],[back[i],[u,1-margin]])
   atD+=lengths[i]
   if(!pipe&&(q.kind!=='bar'||i%2===0)){
      const next=q.kind==='bar'?(i+2)%pts.length:j
      for(const ring of [outer,inner])trim.cylinder(ring[i],ring[next],Math.min(1.35,half*.1),finish.trim,6)
   }
 }
 edge.end()
 for(const z of p.zippers??[]){
   const {a,b,slider,end}=run(z),side=z.face==='outer'?1:-1
   if(dist(a,b)<.01)continue
   const dir=unit(sub(b,a)),t=mul(pt(-dir.y,dir.x),z.width/2)
   const atZ=(v:V,d:number)=>at(v,side*(half+d))
   const l=atZ(sub(a,t),.45),r=atZ(add(a,t),.45),u=atZ(sub(b,t),.45),v=atZ(add(b,t),.45)
   if((side>0)!==(o.side==='left'))trim.quad(finish.trim,l,u,v,r)
   else trim.quad(finish.trim,r,v,u,l)
   const radius=Math.min(1,z.width*.22)
   trim.cylinder(atZ(a,.75),atZ(b,.75),radius,z.color,8)
   trim.cylinder(atZ(slider,1),atZ(end,3.6),1.7,z.color,9)
 }
 return true
}

function fasteners(shell:Shell,scene:Scene,p:BagPlan,o:BagPose,move:Move){
 const list=ties(scene,p,o),f=p.spec.finish??defaultFinish(p.spec),half=p.spec.width*.5
 const pin=(a:V,b:V,r:number,c:string,n=12)=>shell.cylinder(move(a),move(b),r,c,n)
 // A closed, constant-width web follows a polyline. Transport each narrow
 // section with the local tangent to avoid twisted or disappearing bands.
 const web=(path:V[],across:V,w:number,h:number,col:string)=>{
   let prev:V[]|undefined
   for(let k=0;k<path.length;k++){
      const t=unit(sub(path[Math.min(path.length-1,k+1)],path[Math.max(0,k-1)]))
      const n=unit(cross(across,t))
      if(len(n)<.9)continue
      const u=mul(unit(cross(t,n)),w/2),v=mul(n,h/2),x=path[k]
      const ring=[add(sub(x,u),v),add(add(x,u),v),sub(add(x,u),v),sub(sub(x,u),v)].map(move)
      if(!prev)shell.quad(col,ring[3],ring[2],ring[1],ring[0])
      else shell.join(prev,ring,col)
      prev=ring
   }
   if(prev)shell.quad(col,prev[0],prev[1],prev[2],prev[3])
 }
 const rail=(t:Tie,extra:number)=>add(t.skin,mul(t.normal,extra))
 const material=(point:V)=>clamp(dot(sub(point,o.origin),o.n),-half,half)
 // Tabs on a frame panel finish on opposite lateral faces. A roll or fork
 // bag returns around the narrower host, in the host's own normal plane.
 for(const [i,t] of list.entries()){
   const a=t.spec,across=unit(cross(t.axis,t.normal)),soft=a.kind!=='bolts'&&a.kind!=='cage'
   const same=list.filter(q=>q.row===t.row)
   const drive=p.spec.kind==='bar'||p.spec.kind==='handlebar'||p.spec.kind==='fork'
   const at=(k:number)=>add(t.at,drive?mul(across,k*(t.span/2+1)):mul(o.n,k*(half+1)-material(t.at)))
   if(!soft){
      const mark=scene.s.mounts.find(r=>r.spec.enabled&&!r.spec.mockup&&t.status==='Boss row '+(scene.s.mounts.indexOf(r)+1))
      const shim=mark?.marks.find(m=>Math.abs(m.a-t.station)<.02)?.shim??0
      const lift=(mark?.spec.height??2)+shim+1.6
      const seat=rail(t,lift),base=add(seat,mul(t.axis,a.offset??0))
      const end=(v:V,z:number)=>add(v,mul(across,z))
      // Mounting slot and bolt head stay centered on the tube while
      // the outer carrier and its ties shift with the specified offset.
      pin(t.skin,rail(t,lift+.7),4.2,'#8e9ca9')
      pin(rail(t,lift+.7),rail(t,lift+2.6),3,'#364252',6)
      if(i===0||list[i-1].row!==t.row){
         const low=add(base,mul(t.axis,-12)),high=add(base,mul(t.axis,(same.length-1)*a.pitch+12))
         web([low,high],across,a.kind==='cage'?Math.min(28,a.width):a.width,2.7,a.color)
         if(a.kind==='cage'){
            for(const sign of [-1,1]){
               const z=sign*a.width*.48
               pin(low,end(low,z),2.2,a.color)
               pin(end(low,z),end(high,z),2.3,a.color)
               pin(end(high,z),high,2.2,a.color)
               pin(end(low,z),add(end(low,z),mul(t.normal,Math.min(42,a.width*.5))),2.5,a.color)
            }
         }
      }
      if(Math.abs(a.offset??0)>0)web([seat,base],across,14,2,a.color)
      pin(base,t.at,2.6,a.color)
      continue
   }
   const arc:V[]=[]
   for(let k=0;k<=12;k++)arc.push(sub(t.hub,add(mul(across,(t.span/2+1)*cos(15*k)),mul(t.normal,(t.radius+1)*sin(15*k)))))
   if(a.kind==='lace'){
     const next=list[i+1]?.row===t.row?list[i+1]:t
     const cord=[at(-1),...arc,next.at]
     for(let k=1;k<cord.length;k++)pin(cord[k-1],cord[k],a.width*.5,a.color,8)
     pin(sub(t.at,mul(t.normal,2)),add(t.at,mul(t.normal,2)),a.width*.82,'#96a4ac',10)
   }else{
     web([at(-1),...arc,at(1)],t.axis,a.width,2,a.color)
     const buckle=mid(arc.at(-1)!,at(1),.7)
     pin(add(buckle,mul(t.axis,-a.width*.56)),add(buckle,mul(t.axis,a.width*.56)),a.kind==='webbing'?3.4:1.6,'#8896a0',8)
     if(p.spec.kind==='bar'){
        const box=bounds(p.profile!),center=world(o,pt(box.x0+box.w/2,box.y0+box.h/2),material(t.at))
        const loop=Array.from({length:41},(_,i)=>add(center,pt((box.w/2+1)*cos(9*i),(box.h/2+1)*sin(9*i))))
        web(loop,o.n,a.width,1.8,a.color)
     }
   }
   if(f.patchArea>0){
     const r=Math.min(26,Math.sqrt(f.patchArea*100/(Math.PI*list.length)))
     pin(sub(t.at,mul(t.normal,.6)),add(t.at,mul(t.normal,.4)),r,f.reinforcement.color,20)
   }
 }
}

export function fittedBag(shell:Shell,scene:Scene,plan:BagPlan,i:number,move:Move,opt:BagRender={}){
 for(const pose of plan.poses??[]){
    if(opt.side&&opt.side!=='both'&&pose.side!=='center'&&pose.side!==opt.side)continue
    const title='Bags / '+bagName[plan.spec.kind]+' · '+(i+1)+(pose.side==='center'?'':pose.side==='left'?' · Left':' · Right')
    shell.part(title)
    if(!panel(shell,scene,plan,pose,move,opt.art!==false))throw Error('Check the outline of bag '+(i+1)+'.')
    if(opt.attachments!==false){
      if(opt.separate)shell.part(title+' · Attachments')
      fasteners(shell,scene,plan,pose,move)
    }
 }
}
