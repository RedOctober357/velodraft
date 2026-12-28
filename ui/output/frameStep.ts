// Plan the exchange from solved tube sections only. No labels supplied by a
// customer, image layers, imported models, or private shop files cross IPC.
import type {V,Tube,TubeModel,Scene} from '../types'
import {activeIds,forkId,profile,shopName} from '../types'
import {section,tubeDir} from '../scene/model'
import {gauge} from '../stock'
import {dist,sub,pt} from '../math'

export type StepSection={p:V,axis:V,n:V,w:V,d:number,h:number,b:number,fh:number,fw:number}
export type StepBody={id:string,name:string,outside:StepSection[],bore:StepSection[],targets:string[],square:number}
export type FrameStep={bodies:StepBody[],tools:StepBody[],color:string}
export type StepResult={step:string,meshes:{id:string,data:Float32Array,volume:number}[],cuts:number,square:number}
export type StepSettings={scope:string,hollow:boolean,trim:boolean}
export const stepDefault:StepSettings={scope:'all',hollow:true,trim:true}

export function stepGroups(scene:Scene){
 const {doc,s}=scene
 const ids=activeIds(doc.design,s)
 const fixed=(id:string)=>!forkId(id)&&!['cs','csL','ss','ssL','cbr','sbr'].includes(id)
 const hasFork=ids.some(forkId),hasStays=ids.some(id=>!fixed(id)&&!forkId(id))
 const frame=s.motion?'Front triangle':'Frame tubes'
 const groups:[string,string][]=[['all',hasFork?s.motion?'Front triangle and fork':'Frame and custom fork':frame]]
 if(hasFork)groups.push(['frame',s.motion?frame:'Frame only'],['fork','Custom fork'])
 if(hasStays)groups.push(['front','Front triangle'],['rear','Stays and bridges'])
 for(const id of ids)groups.push([id,shopName(id)])
 const select=(scope:string)=>ids.filter(id=>scope==='all'||(scope==='frame'&&!forkId(id))||
    (scope==='front'&&fixed(id))||(scope==='rear'&&!fixed(id)&&!forkId(id))||
    (scope==='fork'&&forkId(id))||id===scope)
 return {ids,groups,select}
}

// Use a right-handed CAD frame with BB at the origin, front along +X,
// rider's left along +Y and up along +Z. Lengths are always millimeters.
const cad=(v:V)=>pt(v.x,-v.z,v.y)
function planTube(t:TubeModel,stock:Tube,bb:V,hollow:boolean,trim:boolean,ids:string[]):StepBody{
 const name=shopName(t.id).replaceAll('·','-')
 const fail=(why:string):never=>{throw Error(name+' — '+why)}
 if(!t.form_ok||t.overrun>.0001)fail('resolve the bend layout first, or choose other tubes.')
 if(t.stations.length<2||!(t.length>0))fail('check the tube length.')
 const shape=(d:number,wall=0):StepSection=>{
    const q=section(t,d)
    const rim=d<0?t.rimA:d>t.length?t.rimB:undefined
    const distance=d<0?d:d>t.length?t.length-d:0
    const h=q.h/2+(rim?.stock.heightRate??0)*distance-wall
    const b=q.b/2+(rim?.stock.widthRate??0)*distance-wall
    if(!(h>.001&&b>.001&&Number.isFinite(h+b)))fail('check the wall against the outside profile.')
    return {d,p:cad(sub(q.center,bb)),axis:cad(q.axis),n:cad(q.n),w:cad(q.w),h,b,
       fh:Math.min(h,q.shape.flatH||0),fw:Math.min(b,q.shape.flatW||0)}
 }
 // Straight constant or linear stretches need only their end sections.
 // Retain the solver's bend samples, tangent changes and section breaks.
 const sites=t.stations.filter((q,i,all)=>{
   if(!i||i===all.length-1)return true
   const a=all[i-1],b=all[i+1]
   if(dist(tubeDir(t,i-1),tubeDir(t,i+1))>1e-6)return true
   const f=(q.d-a.d)/(b.d-a.d)
   return (['h','w','flatH','flatW'] as const).some(k=>Math.abs((q[k]||0)-(a[k]||0)*(1-f)-(b[k]||0)*f)>1e-6)
 }).map(q=>q.d)
 if(sites.length>300)fail('simplify the bends or section transitions for STEP.')
 const targets:string[]=[]
 let square=0
 for(const [key,rim,depth,fromB] of [[t.target_a,t.rimA,t.trim_a,false],[t.target_b,t.rimB,t.trim_b,true]] as const){
    if(trim&&key&&key!==t.id&&ids.includes(key)&&rim){
       targets.push(key)
       if(rim.secondary&&ids.includes(rim.secondary)&&!targets.includes(rim.secondary))targets.push(rim.secondary)
       // An offset joint can leave one lip past the nominal intersection.
       // Continue along the local end tangent and carry the end taper.
       if(depth<-.00001){
          if(fromB)sites.push(t.length-depth+.025)
          else sites.unshift(depth-.025)
       }
    }else if(trim&&key)square++
 }
 const outside=sites.map(d=>shape(d))
 const bore:StepSection[]=[]
 if(hollow){
    const a=t.stock_plan.zone_a,b=t.length-t.stock_plan.zone_b
    const samples=[...sites,...[a,a+stock.ta,b-stock.tb,b].filter(d=>d>=0&&d<=t.length)].sort((a,b)=>a-b)
    for(const [i,d] of samples.entries()){
      if(i&&d-samples[i-1]<1e-6)continue
      if(d<0||d>t.length){
        const wall=gauge(stock,t,d<0?1e-7:t.length-1e-7)
        if(!(wall>0))fail('enter a wall thickness or switch to outside solids.')
        bore.push(shape(d,wall))
        continue
      }
      const before=d>0?gauge(stock,t,d-1e-7):gauge(stock,t,1e-7)
      const after=d<t.length?gauge(stock,t,d+1e-7):gauge(stock,t,t.length-1e-7)
      if(!(before>0&&after>0))fail('enter a wall thickness or switch to outside solids.')
      // A sharp butt is two concentric rings in the same plane.
      if(Math.abs(before-after)>1e-5)bore.push(shape(d,before),shape(d,after))
      else bore.push(shape(d,d===0?after:d===t.length?before:gauge(stock,t,d)))
    }
 }
 return {id:t.id,name,outside,bore,targets,square}
}
export function frameStep(scene:Scene,set:StepSettings):FrameStep{
 const {doc,s}=scene,{ids,select}=stepGroups(scene)
 const selected=select(set.scope)
 if(!selected.length)throw Error('Choose a frame member with solved geometry.')
 const body=(id:string,tool=false)=>planTube(s.tubes[id],profile(doc.design,id),s.p.bb,!tool&&set.hollow,!tool&&set.trim,ids)
 const bodies=selected.map(id=>body(id))
 const tools=Array.from(new Set(bodies.flatMap(q=>q.targets))).filter(id=>{
    const piece=bodies.find(b=>b.id===id)
    return !piece||piece.outside[0].d<0||piece.outside.at(-1)!.d>s.tubes[id].length
 }).map(id=>body(id,true))
 return {bodies,tools,color:doc.style.frame}
}
