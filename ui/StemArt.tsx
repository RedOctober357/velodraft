import React from 'react'
import {At,Bolt,Disc} from './vectorParts'
import {Scene} from './types'
import {pt,add,mul,angle,linePath,shade} from './math'
import {stemShape} from './stemShape'

export function StemArt({scene}:{scene:Scene}){
 const {g}=scene.doc.design,{p}=scene.s,k=scene.doc.style
 const {up,forward,stations}=stemShape(p,g)
 const edge=(f:number)=>stations.map(s=>add(s.center,mul(up,s.h*f)))
 const strip=(a:number,b:number)=>linePath([...edge(a),...edge(b).reverse()],true)
 const radius=g.stemClamp/2
 return <g data-stem-profile={g.stemAngle>0?'rise':'aero'}>
    <path d={strip(1,-1)} fill={k.bar} stroke={shade(k.bar,-.3)} strokeWidth="1"/>
    <path d={strip(.65,.91)} fill={shade(k.bar,.14)}/>
    <path d={strip(-.5,-.97)} fill={shade(k.bar,-.21)}/>
    <path d={strip(.37,.41)} fill={shade(k.bar,.24)}/>
    <At p={p.stemFoot} a={180-g.headAngle}>
      {[.28,.72].map(q=><Bolt key={q} p={pt(q*g.collar,g.collarDia*.25)} r={3.65} c="#8d9aa6"/>)}
    </At>
    <At p={p.bar} a={angle(forward)}>
      <Disc r={radius+4} fill={k.bar} stroke="#141e26" w={1.1}/>
      <path d={`M1 ${radius+4} A${radius+4} ${radius+4} 0 0 0 1 ${-radius-4}`} stroke="#738394" strokeWidth="1.6" fill="none"/>
      {[-1,1].map(side=><rect key={side} x="-5.8" y={side*(radius+2)-3} width="15" height="6" rx="1.5" stroke="#131c25" fill="#2b3641"/>)}
      <Disc r={radius} fill={shade(k.bar,.2)} stroke="#141e26" w={1.2}/>
    </At>
 </g>
}
