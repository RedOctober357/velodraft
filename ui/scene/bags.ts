// Solved bag outlines are in the frame's XY plane. Both renderers use
// these panel details. Stitching, fasteners and strap wrap are illustrative.
import earcut,{deviation} from 'earcut'
import type {Scene,V} from '../types'
import type {BagKind,BagPlan} from '../bagModel'
import type {Shell} from './model'
import {O,pt,off,add,sub,dot,dist,unit,mul,mid,perp,clamp,xy,sin,cos,vec} from '../math'

export const bagName:Record<BagKind,string>={
 partial:'Partial frame bag',full:'Full triangle bag',top:'Top tube bag',bar:'Handlebar roll',saddle:'Saddle pack'
}
const fabric:Record<BagKind,string>={partial:'#45635F',full:'#435E5A',top:'#43536A',bar:'#4A605F',saddle:'#4B5568'}
export const trim='#263443',binding='#344354',pull='#ED8F32'

function closest(p:V,a:V,b:V){
 const d=sub(b,a)
 return clamp(dot(sub(p,a),d)/Math.max(.00001,dot(d,d)),0,1)
}
function seam(points:V[]){
 // Round cut corners inwards. Reducing the radius at short spans keeps
 // the fitted edge aligned to sampled curves and small seat gussets.
 const panel:V[]=[]
 for(let i=0;i<points.length;i++){
    const a=points[(i+points.length-1)%points.length],b=points[i],c=points[(i+1)%points.length]
    const u=unit(sub(a,b)),v=unit(sub(c,b))
    const radius=Math.min(11,.32*dist(a,b),.32*dist(b,c))
    if(radius<.12||dot(u,v)<-.992||(u.x*v.y-u.y*v.x)>0){panel.push(b);continue}
    const p=add(b,mul(u,radius)),q=add(b,mul(v,radius))
    for(let j=0;j<=4;j++)panel.push(mid(mid(p,b,j/4),mid(b,q,j/4),j/4))
 }
 return panel
}
function zipper(points:V[],axis:V){
 // Clip a zipper run to the interior near the upper panel. A clipped
 // wedge or a curved top tube can have several intervals at that height.
 const normal=perp(axis),heights=points.map(p=>dot(p,normal))
 const top=Math.max(...heights),bottom=Math.min(...heights)
 const height=top-Math.min((top-bottom)*.36,20)
 const cuts:number[]=[]
 points.forEach((p,i)=>{
   const j=(i+1)%points.length
   if((heights[i]>height)===(heights[j]>height))return
   const f=(height-heights[i])/(heights[j]-heights[i])
   cuts.push(dot(mid(p,points[j],f),axis))
 })
 cuts.sort((a,b)=>a-b)
 let a=0,b=0
 for(let i=0;i+1<cuts.length;i+=2)if(cuts[i+1]-cuts[i]>b-a){a=cuts[i];b=cuts[i+1]}
 if(b-a<38||top-bottom<21)return
 const from=add(mul(normal,height),mul(axis,a+Math.min(14,.17*(b-a))))
 const to=add(mul(normal,height),mul(axis,b-Math.min(17,.19*(b-a))))
 const slider=sub(to,mul(axis,4)),end=sub(sub(slider,mul(normal,8)),mul(axis,8))
 return {from,to,slider,end}
}

type Strap={center:V,into:V,reach:number,side:number,at:V,width:number}
function strap(scene:Scene,plan:BagPlan,anchor:V,index:number,outline:V[],center:V):Strap{
 const kind=plan.spec.kind,{g}=scene.doc.design
 // Rail and post straps use the clamp and seatpost center. The frame
 // straps are anchored on the skin, so recover the local oval section.
 let hub=xy(anchor),reach=index?g.postDia*.5:10,side=index?reach:22
 if(kind!=='saddle'){
   const tube=scene.s.tubes[index===2?'st':index===3?'dt':'tt']
   let gap=Infinity
   for(let j=1;j<(tube?.stations.length??0);j++){
      const a=tube.stations[j-1],b=tube.stations[j],f=closest(anchor,a.p,b.p)
      const p=mid(a.p,b.p,f),err=dist(anchor,p)
      if(err>=gap)continue
      hub=xy(p);gap=err
      reach=(a.h+(b.h-a.h)*f)/2
      side=(a.w+(b.w-a.w)*f)/2
   }
 }
 let target=center,nearest=Infinity
 for(let j=0;j<outline.length;j++){
   const a=outline[j],b=outline[(j+1)%outline.length]
   const hit=mid(a,b,closest(hub,a,b)),gap=dist(hub,hit)
   if(gap<nearest){target=hit;nearest=gap}
 }
 const into=unit(sub(dist(target,hub)>.01?target:center,hub))
 const at=mid(target,center,Math.min(.28,10/Math.max(1,dist(target,center))))
 return {center:hub,into,reach:reach+1.4,side:side+1.5,at,width:Math.min(16,Math.max(6,plan.length*.063))}
}
export function bagDetail(scene:Scene,plan:BagPlan){
 const kind=plan.spec.kind,roll=kind==='bar'
 const outline=roll?plan.outline:seam(plan.outline)
 // A bent tube can have many more stations than a straight tube. Use
 // area instead of averaging the vertices to locate the fabric panel.
 let twiceArea=0,sum=O
 const turn=(a:V,b:V)=>a.x*b.y-a.y*b.x
 outline.forEach((a,i)=>{
   const b=outline[(i+1)%outline.length],s=turn(a,b)
   twiceArea+=s;sum=add(sum,mul(add(a,b),s))
 })
 const center=Math.abs(twiceArea)>.0001?mul(sum,1/(3*twiceArea)):mul(outline.reduce(add,O),1/Math.max(1,outline.length))
 const half=plan.spec.width/2
 // Insetting towards the centroid is safe only when every boundary
 // segment can see it. Keep a flat panel on re-entrant profiles.
 const inset=outline.every((a,i)=>turn(sub(outline[(i+1)%outline.length],a),sub(center,a))>=-1e-6)
 const panel=inset?outline.map(p=>mid(p,center,.065)):outline
 const tt=scene.s.tubes.tt
 const axis=kind==='saddle'?vec(scene.doc.design.g.saddleTilt):tt?unit(xy(sub(tt.b,tt.a))):pt(1,0)
 const straps=roll?[]:plan.anchors.map((p,i)=>strap(scene,plan,p,i,outline,center))
 return {outline,center,panel,half,roll,tone:fabric[kind],straps,zip:roll?undefined:zipper(panel,axis)}
}

// A solid ribbon around the outward half of each host extends onto
// the bag wall on both sides. Keep every strap with its bag in GLB.
function ribbon(shell:Shell,s:Strap,half:number){
 const across=mul(perp(s.into),s.width/2)
 const path=[off(s.at,0,0,-half-1)]
 for(let j=0;j<=12;j++){
   path.push(off(sub(s.center,mul(s.into,s.reach*sin(j*15))),0,0,-s.side*cos(j*15)))
 }
 path.push(off(s.at,0,0,half+1))
 let previous:V[]|undefined
 path.forEach((p,i)=>{
   const t=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(i-1,0)]))
   const n=mul(add(mul(s.into,-t.z),pt(0,0,dot(t,s.into))),1.1)
   const ring=[sub(sub(p,across),n),sub(add(p,across),n),add(add(p,across),n),add(sub(p,across),n)]
   if(previous)shell.join(previous,ring,trim)
   if(!i)shell.quad(trim,ring[3],ring[2],ring[1],ring[0])
   if(i===path.length-1)shell.quad(trim,ring[0],ring[1],ring[2],ring[3])
   previous=ring
 })
}
type Move=(p:V)=>V
function rollMesh(shell:Shell,scene:Scene,plan:BagPlan,center:V,move:Move){
 const {width,depth}=plan.spec,r=depth/2,w=width/2
 const edge=Math.min(w*.18,r*.32),body=w-edge,at=(z:number)=>move(off(center,0,0,z))
 const loop=Math.min(7,r*.09,edge*.42),surface=w-loop,lip=Math.min(.28,edge*.05)
 const axis=(a:number,b:number,r0:number,r1:number,tone:string)=>shell.cylinder(at(a),at(b),r0,tone,44,r1)
 axis(-body,body,r,r,fabric.bar)
 for(const sign of [-1,1]){
    axis(sign*body,sign*(surface-edge*.29),r,r*.94,binding)
    axis(sign*(surface-edge*.29),sign*(surface-lip),r*.94,r*.81,trim)
    // Include the end flap and loop in the specified roll width.
    axis(sign*(surface-lip),sign*surface,r*.67,r*.66,fabric.bar)
    const face=(u:number,v:number)=>move(off(center,u*r,v*r,sign*surface))
    shell.cylinder(face(-.55,.2),face(.55,-.2),Math.min(6,r*.07,loop*.87),trim,12)
    shell.cylinder(face(-.13,.04),face(.13,-.04),loop,pull,12)
 }
 for(const p of plan.anchors){
    const z=clamp(p.z,-body*.85,body*.85),b=Math.min(9,w*.08)
    axis(z-b,z+b,r+1,r+1,trim)
    const q=unit(sub(center,xy(p)))
    const radial=(origin:V,offset:number)=>move(add(origin,mul(q,offset)))
    const anchor=pt(p.x,p.y,z),grip=scene.doc.design.g.barClamp*.5
    shell.cylinder(move(off(anchor,0,0,-b)),move(off(anchor,0,0,b)),grip+1.3,trim,20)
    shell.cylinder(radial(anchor,grip*.7),radial(off(center,0,0,z),-r*.89),Math.min(6,b),binding,12)
 }
}
export function bagMesh(shell:Shell,scene:Scene,move:Move){
 for(const [i,plan] of (scene.s.bags??[]).entries()){
   if(!plan.spec.enabled||plan.outline.length<3)continue
   const {outline,center,panel,half,tone,roll,straps,zip}=bagDetail(scene,plan)
   shell.part('Bags / '+bagName[plan.spec.kind]+' · '+(i+1))
   if(roll){rollMesh(shell,scene,plan,center,move);continue}
   const points=panel.flatMap(p=>[p.x,p.y]),indices=earcut(points,[],2)
   if(!indices.length||!(deviation(points,[],2,indices)<1e-6))continue
   const edge=Math.min(half*.28,9)
   const cap=(arr:V[],z:number)=>arr.map(v=>pt(v.x,v.y,z))
   const rings=[cap(panel,-half),cap(outline,-half+edge),cap(outline,half-edge),cap(panel,half)]
   for(let j=0;j<rings.length-1;j++)shell.join(rings[j],rings[j+1],j===1?binding:tone)
   for(let j=0;j<indices.length;j+=3){
      const a=indices[j],b=indices[j+1],c=indices[j+2]
      shell.tri(tone,rings[0][a],rings[0][c],rings[0][b])
      shell.tri(tone,rings[3][a],rings[3][b],rings[3][c])
   }
   for(const s of straps)ribbon(shell,s,half)
   if(zip){
      const at=(v:V,h:number)=>off(v,0,0,half+h)
      shell.cylinder(at(zip.from,.2),at(zip.to,.2),2.4,trim,10)
      shell.cylinder(at(zip.slider,2.5),at(zip.end,3.5),1.7,pull,10)
   }
 }
}
