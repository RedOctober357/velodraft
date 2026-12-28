import React from 'react'
import type {Scene,V} from './types'
import {add,sub,off,mul,perp,mid,linePath,polar,shade} from './math'
import {bagDetail,bagName,trim,binding,pull} from './scene/bags'
import {sidePath} from './saddleShape'
import {stemShape} from './stemShape'

type Props={
 scene:Scene,ink:boolean,selected?:number,cockpit?:boolean,
 onGrip?:(e:React.PointerEvent<SVGGElement>,index:number)=>void
}

// Line drawing normally omits cockpit hardware. Include the support for
// each installed off-frame bag so its position still has a visible datum.
function BagSupports({scene,bar,saddle}:{scene:Scene,bar:boolean,saddle:boolean}){
 const {p}=scene.s,{g}=scene.doc.design
 const line=(a:V,b:V,w:number)=><g fill="none">
   <path d={linePath([a,b])} strokeWidth={w+2.8}/>
   <path d={linePath([a,b])} strokeWidth={w} stroke="white"/>
 </g>
 const stem=bar&&g.stemReach>0?stemShape(p,g):null
 const upper=stem?.stations.map(s=>add(s.center,mul(stem.up,s.h)))
 const lower=stem?.stations.map(s=>sub(s.center,mul(stem.up,s.h)))
 const rail=(n:number)=>polar(p.clamp,g.saddleTilt+g.saddleRailAngle,n)
 const end=(n:number)=>polar(p.saddleBase,g.saddleTilt,n*g.saddleLength)
 return <g data-bag-supports="" stroke="#38475a" fill="white" strokeWidth={1.5}>
   {bar&&<>
      {line(p.htTop,p.steerTop,g.steerer)}
      {upper&&lower?<path d={linePath([...upper,...lower.reverse()],true)}/>:line(p.stemBase,p.bar,29)}
   </>}
   {saddle&&<>
     {line(p.stTop,p.post,g.postDia)}
     {line(p.post,p.clamp,20)}
     <path d={linePath([end(-.37),rail(-36),rail(36),end(.34)])} fill="none" strokeWidth={3}/>
     <path d={sidePath(g).outline} transform={'translate('+p.saddleBase.x+' '+p.saddleBase.y+') rotate('+g.saddleTilt+')'}/>
   </>}
 </g>
}
// The side elevation projects both roll straps onto the same spot.
// Draw their connector once here. The assembly shows the actual spacing.
export function BagArtwork({scene,ink,selected,onGrip,cockpit=true}:Props){
 const edge=ink?'#38475a':trim,cloth=ink?'white':binding
 const sorted=(scene.s.bags??[]).map((plan,i)=>({plan,i})).filter(({plan})=>plan.spec.enabled&&plan.outline.length>=3)
 if(!sorted.length)return null
 if(selected!=null)sorted.sort((a,b)=>Number(a.i===selected)-Number(b.i===selected))
 return <g data-bag-artwork="" strokeLinejoin="round" fill="none">
 {ink&&cockpit&&<BagSupports scene={scene} bar={sorted.some(p=>p.plan.spec.kind==='bar')} saddle={sorted.some(p=>p.plan.spec.kind==='saddle')}/>}
 {sorted.map(({plan,i})=>{
    const {outline,panel,center,tone,roll,straps,zip}=bagDetail(scene,plan)
    const active=selected===i,kind=plan.spec.kind,accent=ink?'white':pull
    const title=bagName[kind]+' · '+(i+1)
    const radius=plan.spec.depth/2,anchor=plan.anchors[0]
    const cap=(u:number,v:number)=>off(center,u*radius,v*radius)
    const loop=ink?'white':trim
    return <g key={i} data-bag={i+1} data-bag-kind={kind} role="img" aria-label={title}
       style={onGrip?{cursor:kind==='full'?'pointer':'grab',touchAction:'none'}:undefined}
       onPointerDown={onGrip?e=>onGrip(e,i):undefined} opacity={selected==null||active?1:.62}>
      <title>{title}</title>
      {roll&&anchor&&<>
         <path d={linePath([anchor,center])} stroke={edge} strokeWidth={14}/>
         <path d={linePath([anchor,center])} stroke={cloth} strokeWidth={11}/>
         <circle cx={anchor.x} cy={anchor.y} r={scene.doc.design.g.barClamp*.5+1.3} strokeWidth={2} stroke={edge} fill={cloth}/>
       </>}
      <path d={linePath(outline,true)} fill={cloth} stroke={edge} strokeWidth={1.8}/>
      {roll?<g>
         <circle cx={center.x} cy={center.y} r={radius*.82} fill={loop} stroke={edge} strokeWidth={1.5}/>
         <circle cx={center.x} cy={center.y} r={radius*.67} fill={ink?'white':tone} stroke={edge} strokeWidth={1.5}/>
         <path d={linePath([cap(-.55,.2),cap(.55,-.2)])} stroke={edge} strokeWidth={ink?1.8:Math.min(12,radius*.14)}/>
         <path d={linePath([cap(-.13,.04),cap(.13,-.04)])} stroke={accent} strokeWidth={Math.min(14,radius*.18)}/>
      </g>:<>
         <path d={linePath(panel,true)} fill={ink?'white':tone} stroke={edge} strokeWidth={1.5}/>
         {!ink&&<path d={linePath(panel.map(p=>mid(p,center,.058)),true)} stroke={shade(tone,.37)} strokeWidth={1} strokeDasharray="3 3"/>}
         {straps.map((s,j)=>{
           const a=sub(s.center,mul(s.into,s.reach)),d=linePath([a,s.at])
           const buckle=mid(a,s.at,.7),across=mul(perp(s.into),s.width*.38)
           return <g key={j}>
             <path d={d} stroke={edge} strokeWidth={s.width+2}/>
             <path d={d} stroke={cloth} strokeWidth={s.width-1}/>
             <path d={linePath([sub(buckle,across),add(buckle,across)])} stroke={ink?edge:'#8398a9'} strokeWidth={2}/>
           </g>
         })}
         {zip&&<g strokeLinecap="round">
           <path d={linePath([zip.from,zip.to])} stroke={edge} strokeWidth={ink?1.6:5}/>
           {!ink&&<path d={linePath([zip.from,zip.to])} stroke="#95a7ad" strokeWidth={1.3} strokeDasharray="1 3"/>}
           <path d={linePath([zip.slider,zip.end])} stroke={edge} strokeWidth={ink?2:6}/>
           {!ink&&<path d={linePath([zip.slider,zip.end])} stroke={accent} strokeWidth={3}/>}
         </g>}
      </>}
      {active&&!ink&&<path d={linePath(plan.outline,true)} stroke="#f17839" strokeWidth={1.7} strokeDasharray="6 3" vectorEffect="non-scaling-stroke"/>}
    </g>
 })}
 </g>
}
