import React from 'react'
import type {Scene,V} from './types'
import {add,sub,off,mul,perp,mid,linePath,polar,shade,pt,xy,dot,unit} from './math'
import {bagDetail,bagName,trim,binding,pull} from './scene/bags'
import {sidePath} from './saddleShape'
import {stemShape} from './stemShape'
import {run} from './bags/zipper'
import {laceRoute} from './bags/lacing'
import {bounds,defaultFinish,dataUrl,surface,useBagTextures,visiblePiping} from './bags/finish'
import {drawnBag,type BagPose,type BagPlan} from './bagModel'

// Local projection for both the editing face and the installed elevation.
function TieArt({plan,pose,ink,side=false}:{plan:BagPlan,pose:BagPose,ink:boolean,side?:boolean}){
 const at=(point:V)=>side?xy(point):pt(dot(sub(point,pose.origin),pose.u),dot(sub(point,pose.origin),pose.v))
 const list=plan.ties?.filter(t=>t.side===pose.side)??[]
 return <g data-bag-fixings="" fill="none" strokeLinejoin="round">
 {list.map((t,i)=>{
   const a=t.spec,hard=a.kind==='bolts'||a.kind==='cage',lace=a.kind==='lace'
   const host=at(sub(t.hub,mul(t.normal,t.radius+1))),tab=at(t.at)
   const skin=at(t.skin),next=list[i+1],tip=next?.row===t.row?next:undefined
   const color=ink?'#38475a':a.color,width=hard?5:a.width
   const path=hard?[skin,tab]:lace?laceRoute(t,tip).map(at):[host,tab]
   const w=ink?width+1.5:width
   const buckle=mid(host,tab,.72)
   const k=mul(unit(perp(sub(tab,host))),w*.5)
   const showTab=!side&&plan.spec.kind==='handlebar'&&!hard&&!lace
   const end=tip&&at(tip.skin)
   return <g key={i} stroke={color} data-fastener={a.kind}>
     {showTab&&<g>
       <rect x={tab.x-width/2} y={tab.y-17} width={width} height={34} rx={2} stroke={ink?color:'#192531'} fill={ink?'white':color}/>
       <rect x={tab.x-width/2-2} y={tab.y-6} width={width+4} height={12} rx={2.5} stroke={ink?color:'#adbdc6'} strokeWidth={2}/>
     </g>}
     {hard&&end&&<path d={linePath([skin,end])} strokeWidth={side?6:Math.min(80,a.width)} strokeLinecap="round" opacity={ink?.3:.8}/>}
     <path d={linePath(path)} strokeWidth={w} strokeLinecap={lace?'round':'butt'}/>
     {ink&&width>2&&<path d={linePath(path)} stroke="white" strokeWidth={width-1}/>}
     {showTab?null:hard?<circle cx={skin.x} cy={skin.y} r={4} fill={ink?'white':'#c3cbd0'} strokeWidth={1.6}/>:
       lace?<circle cx={tab.x} cy={tab.y} r={Math.max(2.5,width*.85)} fill={ink?'white':'#95acac'} strokeWidth={1.4}/>:
       <path d={linePath([sub(buckle,k),add(buckle,k)])} stroke={ink?color:'#8999a6'} strokeWidth={a.kind==='webbing'?6:2}/>}
   </g>
 })}
 </g>
}
export function BagRollFront({scene,plan}:{scene:Scene,plan:BagPlan}){
 useBagTextures(scene)
 const q=plan.spec,f=q.finish??defaultFinish(q),w=q.width,h=q.depth
 const id=React.useId().replace(/[^a-z0-9_-]/gi,'')+'-barrel'
 const img=surface(scene,plan,'edge',false)
 const shape=<rect x={-w/2} y={-h/2} width={w} height={h} rx={Math.min(20,h*.2,w*.1)}/>
 return <g data-bag-roll="" stroke={f.trim} strokeWidth={2} fill={q.finish?f.edge.color:'#4a605f'}>
    <defs><clipPath id={id}>{shape}</clipPath></defs>
    {shape}
    {img&&<g clipPath={'url(#'+id+')'}>
      <defs><image id={id+'-cloth'} href={dataUrl(img)} x={-Math.PI*h/2} y={-w/2} width={Math.PI*h} height={w} transform="scale(-1 1) rotate(90)" preserveAspectRatio="none"/></defs>
      {/* Project each front-facing facet of the round roll. Its seam faces the bar. */}
      {Array.from({length:24},(_,i)=>{
        const arc=Math.PI/24,lo=(i-12)*arc,hi=lo+arc,r=h/2
        const a=r*Math.sin(lo),b=r*Math.sin(hi)
        return <svg key={i} x={-w/2} y={a} width={w} height={b-a+.02}
             viewBox={[-w/2,r*lo,w,r*arc].join(' ')} preserveAspectRatio="none" overflow="hidden">
          <use href={'#'+id+'-cloth'}/>
        </svg>
      })}
    </g>}
    {(plan.ties??[]).map((t,j)=>{
      if(t.spec.kind==='lace'){
        const n=plan.ties?.[j+1]
        const hub=(point:V)=>pt(-point.z,point.y-scene.s.p.bar.y+q.offset)
        const tab=hub(t.at)
        return <g key={j} data-roll-lacing="" stroke={t.spec.color} fill="none" strokeLinecap="round">
          <path d={linePath(laceRoute(t,n).map(hub))} strokeWidth={t.spec.width}/>
          <circle cx={tab.x} cy={tab.y} r={Math.max(2.5,t.spec.width*.85)} fill="#aebcc1" strokeWidth={1.3}/>
        </g>
      }
      return <g key={j} stroke={t.spec.color}>
      <path d={linePath([pt(-t.at.z,-h/2),pt(-t.at.z,h/2)])} strokeWidth={t.spec.width}/>
      <path d={linePath([pt(-t.at.z-t.spec.width/2,0),pt(-t.at.z+t.spec.width/2,0)])} stroke="#afbbc3" strokeWidth={4}/>
    </g>})}
 </g>
}
// Only the inner half of these strokes survives the finished-outline clip.
// Vary the shading across that width to show the round bead at any zoom.
function Piping({d,color,diameter}:{d:string,color:string,diameter:number}){
 return <g data-bag-piping="" fill="none" strokeLinejoin="round" pointerEvents="none">
    <path d={d} stroke={shade(color,-.35)} strokeWidth={2*diameter}/>
    <path d={d} stroke={color} strokeWidth={1.76*diameter}/>
    <path d={d} stroke={shade(color,.26)} strokeWidth={1.26*diameter}/>
    <path d={d} stroke={color} strokeWidth={.92*diameter}/>
    <path d={d} stroke={shade(color,-.21)} strokeWidth={.46*diameter}/>
 </g>
}
function Fitted({scene,plan,ink}:{scene:Scene,plan:BagPlan,ink:boolean}){
 const id=React.useId().replace(/[^a-z0-9_-]/gi,'')+'-gusset'
 const pose=plan.poses?.find(p=>p.side==='right')??plan.poses?.[0]
 if(!pose)return null
 const q=plan.spec,f=q.finish??defaultFinish(q)
 const color=ink?'#38475a':f.trim
 const face=pose.n.z<0?'inner':'outer'
 const offset=add(pose.origin,mul(pose.n,Math.sign(pose.n.z)*q.width/2))
 const transform='matrix('+[pose.u.x,pose.u.y,pose.v.x,pose.v.y,offset.x,offset.y].join(' ')+')'
 const side=Math.abs(pose.n.z)<.99999
 const piping=!ink&&visiblePiping(q)
 return <>
   {side&&<path d={linePath(plan.outline,true)} fill={ink?'white':f.edge.color} stroke={color} strokeWidth={1.5}/>}
   {piping&&Math.abs(pose.n.z)<=.00001&&<>
      <defs><clipPath id={id}><path d={linePath(plan.outline,true)}/></clipPath></defs>
      <g clipPath={'url(#'+id+')'}>{[-1,1].map(sign=>{
        const panel=plan.profile??[]
        if(q.kind==='handlebar'&&q.sideProfile?.length&&panel.length){
          const {y0,h}=bounds(panel)
          const seam=q.sideProfile.map(s=>add(pose.origin,add(mul(pose.v,y0+s.level*h),
             mul(pose.n,((sign<0?s.back:s.front)-.5)*q.width))))
          return <Piping key={sign} d={linePath(seam)} {...piping}/>
        }
        const origin=add(pose.origin,mul(pose.n,sign*q.width/2))
        const seam=panel.map(p=>add(origin,add(mul(pose.u,p.x),mul(pose.v,p.y))))
        return <Piping key={sign} d={linePath(seam,true)} {...piping}/>
      })}</g>
   </>}
   {Math.abs(pose.n.z)>.00001&&<g transform={transform}><BagFace scene={scene} plan={plan} ink={ink} face={face} hideTies/></g>}
   <TieArt plan={plan} pose={pose} ink={ink} side/>
 </>
}


export function BagFace({scene,plan,ink,hideTies=false,face='outer'}:{scene:Scene,plan:BagPlan,ink:boolean,hideTies?:boolean,face?:'outer'|'inner'}){
 useBagTextures(scene)
 const id=React.useId().replace(/[^a-z0-9_-]/gi,'')+'-bag-cut'
 const points=plan.profile??plan.outline
 if(points.length<3)return null
 const {x0,y1,w,h}=bounds(points),clip=linePath(points,true)
 const f=plan.spec.finish??defaultFinish(plan.spec)
 const edge=ink?'#38475a':f.trim
 const piping=!ink&&visiblePiping(plan.spec)
 const image=!ink&&surface(scene,plan,face,(face==='inner')!==(plan.spec.kind==='fork'&&plan.spec.side==='left'))
 return <g data-bag-face="" strokeLinejoin="round" fill="none">
   <defs><clipPath id={id}><path d={clip}/></clipPath></defs>
   <path d={clip} fill={ink?'white':f.face.color} stroke={piping?'none':edge} strokeWidth={1.5}/>
   <g clipPath={'url(#'+id+')'}>
    {image&&<image href={dataUrl(image)} x={x0} y={-y1} width={w} height={h} transform="scale(1 -1)" preserveAspectRatio="none"/>}
    {piping?<Piping d={clip} {...piping}/>:!ink&&<path d={clip} stroke={edge} strokeWidth={5}/>}
    {plan.zippers?.map((z,i)=>{
       if(z.face!==face)return null
       const zip=run(z),d=linePath([zip.a,zip.b])
       return <g data-zipper={i+1} key={i} strokeLinecap="round">
         <path d={d} stroke={edge} strokeWidth={ink?1.5:z.width}/>
         {!ink&&<path d={d} stroke={z.color} strokeWidth={z.width*.46} strokeDasharray="2 1.3"/>}
         <path d={linePath([zip.slider,zip.end])} stroke={edge} strokeWidth={ink?1.5:5}/>
         {!ink&&<path d={linePath([zip.slider,zip.end])} stroke={z.color} strokeWidth={3}/>}
       </g>
    })}
   </g>
   {!hideTies&&plan.poses?.[0]&&<TieArt plan={plan} pose={plan.poses[0]} ink={ink}/>}
 </g>
}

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
 {ink&&cockpit&&<BagSupports scene={scene} bar={sorted.some(p=>['bar','handlebar'].includes(p.plan.spec.kind))} saddle={sorted.some(p=>p.plan.spec.kind==='saddle')}/>}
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
      {drawnBag(plan.spec)||plan.spec.finish||plan.spec.attachments||plan.spec.zippers?
        <Fitted scene={scene} plan={plan} ink={ink}/>:<>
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
           <path d={linePath([zip.a,zip.b])} stroke={edge} strokeWidth={ink?1.6:5}/>
           {!ink&&<path d={linePath([zip.a,zip.b])} stroke="#95a7ad" strokeWidth={1.3} strokeDasharray="1 3"/>}
           <path d={linePath([zip.slider,zip.end])} stroke={edge} strokeWidth={ink?2:6}/>
           {!ink&&<path d={linePath([zip.slider,zip.end])} stroke={accent} strokeWidth={3}/>}
         </g>}
      </>}
      </>}
      {active&&!ink&&<path d={linePath(plan.outline,true)} stroke="#f17839" strokeWidth={1.7} strokeDasharray="6 3" vectorEffect="non-scaling-stroke"/>}
    </g>
 })}
 </g>
}
