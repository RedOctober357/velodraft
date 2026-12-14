import React,{useEffect,useState} from 'react'
import {LocateFixed,MousePointer2} from 'lucide-react'
import type {Scene,V} from './types'
import {rpc,errorText} from './bridge'
import {Button} from './Controls'
import {angle,delta,dist,dot,fmt,linePath,mul,polar,pt,sub,xy,add} from './math'
import {measuredDesign,landingText,type HardwareTrial,type Goal,axlePoint,contactMargin} from './hardwareFit'
import {asAxle,onPage,type Calibration,type Role} from './hoodTrace'

type Report={scene:Scene,study?:HardwareTrial,issue?:string}
export function useLandings(scene:Scene|undefined,enabled:boolean){
 const [current,report]=useState<Report>()
 useEffect(()=>{
    if(!enabled||!scene)return
    let live=true
    rpc<HardwareTrial>('hardware_fit',{design:measuredDesign(scene.doc.design)}).then(
      study=>{if(live)report({scene,study})},e=>{if(live)report({scene,issue:errorText(e)})})
    return ()=>{live=false}
 },[scene,enabled])
 return enabled&&current?.scene===scene?current:undefined
}

export function targetAngle(study:HardwareTrial,id:string,cal:Calibration,click:V,pickTolerance:number){
 const row=study.rows[id]?.hood
 if(!row)throw Error('Pick a measured hood first.')
 const {fit}=row
 const p=pt(...asAxle(click,cal))
 const center=xy(sub(fit.center,study.rear))
 const offset=delta(angle(sub(p,center))-fit.axis-fit.spec.clock)
 const closest=Math.min(Math.max(offset,-fit.spec.arc/2),fit.spec.arc/2)+fit.spec.clock
 const foot=polar(center,closest+fit.axis,fit.spec.od/2)
 if(dist(foot,p)>pickTolerance||dist(p,center)<fit.spec.od/8)
    throw Error('Click the highlighted arc to place the centerline. Zoom in for a closer pick.')
 return closest
}

export async function solvePlacement(scene:Scene,goal:Goal){
 const d=scene.doc.design
 const result=await rpc<HardwareTrial>('hardware_fit',{design:measuredDesign(d),landing:goal})
 if(!result.patch?.g||!result.rows[goal.id]?.hood?.landing)throw Error('No landing found. Check the straight before the first bend.')
 return axlePoint({...d.g,...result.patch.g},goal.id)
}

// Show the actual intersection. The cut edge is sampled on the cylinder.
// Close the short visible section at a plane normal to the initial tube axis,
// stopping before the first bend. Never invent a square end for a missing cut.
export function LandingSketch({study,id,r,cal,placing,scene}:{study:HardwareTrial,id:string,r:number,cal:Calibration,placing:boolean,scene:Scene}){
 const row=study.rows[id],hood=row?.hood
 if(!hood)return null
 const {fit,landing}=hood
 const cs=id.startsWith('cs'),ink=cs?'#0069be':'#b64517'
 const world=(p:V)=>onPage(sub(p,study.rear),cal)
 const surface=(a:number)=>polar(fit.center,fit.axis+a,fit.spec.od/2)
 const pad=Array.from({length:121},(_,i)=>world(surface(fit.spec.clock+fit.spec.arc*(i/120-.5))))
 const cut=fit.contacts.map(([index,z,a])=>{
    const arc=fit.spec.arc===360?Infinity:(fit.spec.arc/2-Math.abs(delta(a-fit.spec.clock)))*Math.PI*fit.spec.od/360
    const short=Math.min(arc,z-fit.from,fit.to-z)<(fit.spec.reserve??0)-1e-6
    return {a,index,short,p:{...surface(a),z:id.endsWith('L')?-z:z}}
 })
 const outside=cut.map((q,i)=>{
    const next=cut[(i+1)%cut.length]
    return q.short||next.short?linePath([world(q.p),world(next.p)]):''
 }).join('')
 const valid=fit.count===720&&row.form
 const at=landing?world(landing.point):null
 const end=scene.s.tubes[id].bends[0]?.run??scene.s.tubes[id].length
 const section=Math.min(end,(landing?.back??0)+fit.spec.od*.9)
 const center=world(add(row.a,mul(row.tangent,section)))
 const edge:V[]=[],side:V[]=[]
 if(valid&&landing){
   // An angle close to ±180° can straddle the reporting seam.
   cut.sort((a,b)=>delta(a.a-landing.angle)-delta(b.a-landing.angle))
   const extreme=[cut[0],cut[cut.length-1]]
   const far=extreme.map(({p})=>world(add(p,mul(row.tangent,section-dot(sub(p,row.a),row.tangent)))))
   if(cut.every(({p})=>dot(sub(p,row.a),row.tangent)<section)){
      edge.push(...cut.map(({p})=>world(p)))
      side.push(...edge,far[1],far[0])
   }
 }
 const shade=hood.issue||fit.coverage!==720?'#c43114':'#007863'
 return <g pointerEvents="none" data-landing={id} fill="none" strokeLinejoin="round">
    {side.length>0&&<path d={linePath(side,true)} stroke={ink} fill={ink} fillOpacity=".11" strokeWidth={r*.31}/>}
    {at&&side.length>0&&<line x1={at.x} y1={at.y} x2={center.x} y2={center.y} stroke={ink} strokeWidth={r*.24} strokeDasharray={r*1.65+' '+r*.8}/>}
    {edge.length>0&&<><path d={linePath(edge)} stroke="white" strokeWidth={r*1.32}/>
       <path d={linePath(edge)} stroke={outside?'#007863':shade} strokeWidth={r*.83}/>
       {outside&&<path d={outside} stroke="#cd3213" strokeWidth={r*.95}/>}</>}
    {placing&&<><path d={linePath(pad)} stroke="#fff" strokeWidth={r*2.4}/>
       <path d={linePath(pad)} stroke={ink} strokeWidth={r*1.55}/></>}
    {at&&<g transform={`translate(${at.x} ${at.y})`}>
       <circle stroke="white" strokeWidth={r*.66} r={r*1.42} fill={shade}/>
       <circle r={r*.48} fill="white"/>
    </g>}
 </g>
}

export const longRole=(k:Role)=>k==='cs'?'chainstay':'seatstay'

export function LandingControls({study,id,k,moving,place,center,busy}:{
 study:HardwareTrial,id:string,k:Role,moving:boolean,busy:boolean,place:()=>void,center:()=>void
}){
 const row=study.rows[id],h=row?.hood
 if(!h)return null
 const margin=h.fit.count===720?contactMargin(h.fit):undefined
 const good=!h.issue&&h.fit.coverage===720
 return <div className="landingActions" data-ok={good} data-result={id}>
   <div title={h.issue||'Check all edges, clearance and the actual hardware.'}>
      <b>{k==='cs'?'Chainstay':'Seatstay'}</b>
      <span>{margin===undefined?'Check cut':margin<0?fmt(-margin,2)+' mm past edge':fmt(margin,2)+' mm to edge'}</span>
   </div>
   <small title="Angle from the forward body axis. In is toward the wheel from the hub face. Last number counts edge samples inside the limits.">{h.landing?landingText(h.landing.angle,h.landing.out)+' · ':'No centerline contact · '}{h.fit.coverage} / 720</small>
   <section><Button icon={MousePointer2} disabled={busy} aria-label={(moving?'Cancel ':'Place ')+longRole(k)+' landing'} onClick={place}>{moving?'Cancel pick':'Place on arc'}</Button>
    <Button icon={LocateFixed} disabled={busy||!row.form} aria-label={'Center '+longRole(k)+' landing'} onClick={center}>Center</Button></section>
 </div>
}
