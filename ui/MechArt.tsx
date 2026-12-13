import React from 'react'
import {G,V} from './types'
import {At,Disc,Line,Bolt,ringPts} from './vectorParts'
import {transmission} from './chain'
import {tensionParts} from './driveParts'
import {pt,vec,angle,len,sub,off,dist,polar,times,shade,linePath,mid,clamp,O} from './math'

type Loop=ReturnType<typeof transmission>
function Jockey({p,r,n,solid}:{p:V,r:number,n:number,solid:boolean}){
 const bore=Math.max(5,r*.32),rays=times(n).flatMap(i=>{
    const a=i*360/n
    return [vec(a,r-2.7),vec(a+98/n,r+2.9),vec(a+211/n,r+2.9),vec(a+270/n,r-2.7)]
 })
 return <At p={p}>
   <path d={linePath(rays,true)+' '+linePath(ringPts(r*.69,36),true)} fillRule="evenodd" fill="#171d23" stroke="#0f1319" strokeWidth={1}/>
   {solid?<Disc r={r*.81} fill="#1d2328" stroke="#464e57" w={1.3}/>:times(6).map(i=><path key={i} transform={`rotate(${i*60})`} d={`M2 1 Q3 ${r*.55} ${r*.28} ${r*.77} L-1 ${r*.76}L-4 4Z`} fill="#232830"/>)}
   <Disc r={r*.78} stroke="#59616b" w={.6}/>
   <Disc r={bore} fill="#333941" stroke="#0f1219" w={2.2}/>
   <Bolt r={4.2}/>
 </At>
}
export function Jockeys({g,t}:{g:G,t:Loop}){
 const {pivot,shield}=tensionParts(g,t)
 return <g>
   <Line a={pivot} b={t.c2} w={10} c="#1a2028"/>
   <Jockey p={t.c1} r={t.guideRadius} n={t.guideTeeth} solid={shield}/>
   <Jockey p={t.c2} r={t.tensionRadius} n={t.tensionTeeth} solid={shield}/>
 </g>
}
function Plate({a,b,w,id,windows=0}:{a:V,b:V,w:number,id:string,windows?:number}){
 const l=dist(a,b),u=(l-w*2.5)/Math.max(1,windows)
 if(l<3)return null
 return <At p={a} a={angle(sub(b,a))}>
   <path d={`M0 ${w} Q${l*.48} ${w*.64} ${l} ${w} A${w} ${w} 0 0 0 ${l} ${-w} Q${l*.46} ${-w*.72} 0 ${-w} A${w} ${w} 0 0 0 0 ${w}Z`+
       (u>8?times(windows).map(i=>`M${1.2*w+i*u} ${-w*.47}h${u-5}l2 ${w*.8}h${4-u}Z`).join(' '):'')}
       fill={`url(#${id})`} stroke="#0f1319" fillRule="evenodd" strokeWidth="1.4"/>
   <path d={`M0 ${w-1.4}Q${l*.5} ${w*.62} ${l-4} ${w-1.6}`} stroke="#d1d9e2" strokeWidth=".84" opacity=".44" fill="none"/>
 </At>
}
export function Derailleur({g,t,uid,portrait}:{g:G,t:Loop,uid:string,portrait:boolean}){
 const {family,pivot,hanger,full,shield,xx,gx,motor,elbow,finish,rotation}=tensionParts(g,t)
 const id=uid+'-mech'
 const topName=full?g.mechModel.split(' ')[0]:shield?(g.mechModel.split(' ')[0]||'Di2'):motor?'AXS':''
 const battery=full?off(elbow,-9,7):off(elbow,-16,4)
 const l=dist(elbow,pivot),rot=angle(sub(pivot,elbow)),wide=full||motor
 const lower=angle(sub(t.c2,pivot))
 return <g data-mechanism={family} data-power={g.shiftControl}>
   <defs>
    {['', '-cage'].map((suffix,i)=>{
     const body=i?(xx?finish:'#262d36'):finish
     return <linearGradient key={i} id={id+suffix} x1="0" y1="0" x2="0" y2="1">
       <stop offset="0" stopColor={shade(body,-.54)}/><stop offset=".33" stopColor={body}/><stop offset=".76" stopColor={shade(body,.12)}/><stop offset=".93" stopColor={shade(body,.45)}/><stop offset="1" stopColor={shade(body,-.21)}/>
     </linearGradient>
    })}
   </defs>
   <Plate a={pivot} b={t.c2} w={full?9:7.8} id={id+'-cage'} windows={xx?2:full&&!gx?1:0}/>
   {(full||shield)&&<At p={t.c2} a={lower}>
      <g transform={`scale(${t.tensionRadius/28})`}>
       <path d="M-10 7L0 32Q21 36 31 17L41 -20L34 -24L-4 -6L-10 7Z M-1 6L4 25 Q23 23 25 8L9 2Z M11 -4L32 -14L28 1L14 0Z" fill={`url(#${id}-cage)`} fillRule="evenodd" stroke="#111720" strokeWidth="1.6"/>
       <path d="M2 32Q19 36 31 18L40 -15" stroke="#151b20" strokeWidth="3.6" fill="none"/>
      </g>
   </At>}
   <Bolt p={t.c2} r={4.5} c={xx?'#d6dce2':'#515b65'}/>
   <Line a={pivot} b={t.c1} w={12} c="#191e25"/>
   <Disc p={t.c1} r={9} fill="#222b35" stroke="#10151a" w={1.5}/>
   <Bolt p={t.c1} r={4.1}/>
   <Line a={elbow} b={pivot} w={wide?26:18} c="#11151b"/>
   {!full&&<>
     <Line a={t.rear} b={hanger} w={15} c="#444c55"/>
     <Line a={off(t.rear,-3,-5)} b={off(hanger,-2,3)} w={3} c="#7f8791"/>
     <Line a={hanger} b={elbow} w={19} c="#1b2026"/>
   </>}
   {motor&&!shield&&<At p={battery} a={full?-34:-18} data-mech-battery="external">
     <rect x="-15" y="-22" width="29" height="44" rx="4" fill="#161b21" stroke="#080d14" strokeWidth="1.4"/>
     <path d="M-14 -17V17L-8 21H11L7 8V-14L-4 -21Z" fill={gx?'#282f38':'#2b3138'}/>
     <path d="M-10 -10V8L-6 13" stroke="#4b535c" strokeWidth="1.7" fill="none"/>
     <path d="M-15 -6V11L-12 14" stroke={gx?'#6b747e':'#c82f34'} strokeWidth="3.5" fill="none"/>
   </At>}
   {g.shiftControl==='mechanical'&&<At p={elbow} a={-13} data-mech-cable="housing">
     {portrait&&<path d="M-16 -2C-72 -4 -47 30 -24 33C-6 35 25 35 54 34" stroke="#161e27" fill="none" strokeWidth="4.2" strokeLinecap="round"/>}
     <rect x="-21" y="-5" width="14" height="8" rx="1" fill="#353f48" stroke="#0d141b" strokeWidth="1"/>
     <path d="M-7 -1L22 -14l11 -5" stroke="#a7aeb5" strokeWidth="1"/>
   </At>}
   <At p={elbow} a={rot}>
     <path d={`M-12 5 L1 17H${l-10}L${l+6} 9V-9L${l-14} -15H-2Z`} fill="#11161d" stroke="#0a1016" strokeWidth="1.25"/>
     <path d={`M12 -10L${l-7} -11L${l} -6L${l-7} -4H12Z`} fill="#3a424b"/>
     {shield&&<g data-mech-battery={motor?'enclosed':'none'}>
       <path d={`M-7 14H${l*.51} Q${l*.9} 17 ${l-4} 8 L${l*.69} -5H4L-11 4Z`} fill={`url(#${id})`} stroke="#131820" strokeWidth="1.55"/>
       <path d="M-3 10H18L10 0H-2Z" fill="#121920"/>
       <path d="M-1 6H10" stroke="#6d7883" strokeWidth="1.2"/>
     </g>}
   </At>
   <Plate a={polar(elbow,rot+90,9)} b={polar(pivot,rot+90,9)} w={shield?6:8.3} id={id} windows={full?2:0}/>
   <At p={pivot} a={rot}>
     <path d="M-13 -12L-2 -16L11 -14Q23 0 9 15L-8 15L-14 6Z" fill="#1b222a" stroke="#0d151c" strokeWidth="1.8"/>
     <Disc r={12} fill="#232932" stroke="#404956" w={1.3}/>
     <Disc r={6} fill="#11161a" stroke={full?'#984154':'#47525e'} w={1.5}/>
     <Bolt r={3.6} c="#3d4854"/>
   </At>
   {full?<At p={t.rear}>
      <path d="M9 -6L-5 -43L-22 -62L-43 -51L-46 -28L-9 9Q4 19 12 4Z M-3 -13L-11 -34L-24 -40L-33 -29L-14 -10Z" fillRule="evenodd" fill={`url(#${id})`} stroke="#161c22" strokeWidth="1.4"/>
      {(gx||!motor)&&<path d="M-3 -14L-11 -33L-24 -43L-34 -29L-14 -10Z" fill="#252e37" stroke="#1b2026" strokeWidth="1.7"/>}
      <path d="M-40 -28L-8 8" stroke="#b0bcc7" opacity=".54" strokeWidth=".9"/>
      <path d="M-41 -32L-28 -34L-19 -57L-29 -61L-41 -50Z" fill="#20262e" stroke="#10141a" strokeWidth="1.6"/>
      <Disc p={pt(-35,-37)} r={3.3} fill="#141a20"/><Disc p={pt(-35,-37)} r={1.5} fill={motor?'#6884bc':'#828994'}/>
      <Disc p={pt(-5,-29)} r={3.3} fill="#333c45" stroke="#1a2025" w={.75}/>
      <Disc p={pt(-13,-44)} r={3.85} fill="#202831"/>
      <Disc r={12.5} fill="#46515d" stroke="#181b23" w={1.2}/><Disc r={10.9} fill="#171d25"/>
      <Bolt r={7.5} c="#49505a"/>
      {!!topName&&<At p={pt(-19,-27)} a={-37}><text transform="scale(1 -1)" y={2.3} textAnchor="middle" fill="#d3dbe1" fontWeight={800} fontStyle="italic" fontSize={6.8}>{topName==='Eagle'?g.mechModel.split(' ')[1]:topName}</text></At>}
   </At>:<At p={hanger}>
     <path d="M4 8Q-3 14 -21 8L-48 2Q-56 -8 -43 -27L-12 -31L-4 -12Z M-20 3L-38 -3L-36 -15L-17 -19Z" fillRule="evenodd" fill={`url(#${id})`} stroke="#11171e" strokeWidth="1.6"/>
     <path d="M-19 2L-37 -3L-34 -10L-21 -13Z" fill="#303842"/>
     <Bolt r={6.3}/><Bolt p={pt(-43,-8)} r={4.5} c="#45505a"/>
     {topName&&<At p={pt(-25,-23)} a={-6}><text transform="scale(1 -1)" y={2} textAnchor="middle" fill="#c0cad3" fontWeight={720} fontSize={6.8}>{topName}</text></At>}
   </At>}
 </g>
}
