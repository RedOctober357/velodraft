import React from 'react'
import type {Layers,Scene,V} from '../types'
import {angle,pt} from '../math'
import {At,Bolt,Disc} from '../vectorParts'
import {caliper} from './anchors'
import {allowed,buildRuns,pathData} from './paths'

export function Brake({scene,front,isFront=false}:{scene:Scene,front:V,isFront?:boolean}){
 const {g}=scene.doc.design
 if(g.brakes==='none'||g.brakes==='disc'&&(isFront||g.rearRotor<=0))return null
 const c=caliper(scene,front,isFront)
 return <At p={c.p} a={c.angle} data-caliper={isFront?'front':'rear'}>
   {g.brakes==='rim'?<>
    <path d="M-7 -15H2Q19 -16 28 -1L19 17H14L11 5L-8 1Z" fill="#333f4c" stroke="#121d29" strokeWidth={2}/>
    <rect x={-6} y={-24} width={10} height={47} fill="#1b242c" rx={3}/>
    <Bolt p={pt(1,0)} r={4.5}/><Bolt p={pt(19,2)} r={4.5}/>
   </>:<>
    <path d="M-27 -17L-14 -20L22 -14L33 -3L32 10L16 15H-20L-33 6L-32 -9Z" fill="#273342" stroke="#111a26" strokeWidth={2}/>
    <path d="M-24 -10L9 -9L26 -4L-24 -5Z" fill="#556372"/>
    <Bolt p={pt(-18,2)} r={5}/><Bolt p={pt(17,2)} r={5}/>
   </>}
 </At>
}

// Paper and line art deliberately omit this optional illustration layer.
// A suggested entry is just a dark trim ring. Only real fittings have IDs.
export function CableArt({scene,front,layers}:{scene:Scene,front:V,layers:Layers}){
 return <g fill="none" strokeLinecap="round" pointerEvents="none">
  {buildRuns(scene,front).map(run=>{
    const {line,reason,electrical,key}=run
    if(reason||line.hidden||!allowed(key,layers,electrical))return null
    const outer=run.spans.filter(s=>!s.inside)
    if(!outer.length)return null
    const d=outer.map(pathData).join(' ')
    return <g key={key} data-cable={key==='frontBrake'?'brake':key} data-run={key}>
      {run.stops.map((q,i)=>q.p&&q.pin&&q.port&&!q.problem&&q.axis?
        <At key={i} p={q.p} a={angle(q.axis)}><ellipse rx={8} ry={4.2} fill="#202937" stroke="#5b6674" strokeWidth={1.2}/></At>:null)}
      <path d={d} stroke="#171f2a" strokeWidth={electrical||key==='power'?2.4:key==='dropper'?3.6:4.3}/>
      <path d={d} stroke="#505e6c" strokeWidth={electrical?.65:1.1}/>
      {key==='frontBrake'&&run.stops[0]?.p&&run.stops[0].pin?.target==='fork'&&<Disc p={run.stops[0].p} r={4.5} fill="#293546" stroke="#677482" w={1.2}/>}
    </g>
  })}
 </g>
}
