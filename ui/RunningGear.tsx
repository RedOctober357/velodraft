import React,{memo} from 'react'
import {CrankArt} from './CrankArt'
import {Jockeys,Derailleur} from './MechArt'
import {armStyle,mechFamily} from './driveParts'
import {transmission,pitchRadius} from './chain'
import {V,G,Style,Solution} from './types'
import {pt,off,add,sub,polar,vec,angle,dist,mid,unit,perp,mul,cos,sin,shade,times,linePath,O,clamp} from './math'

import {At,Line,Disc,Bolt,ringPts} from './vectorParts'
export {At,Line,Disc,Bolt,ringPts} from './vectorParts'
function Rotor({size,bolts,uid}:{size:number,bolts:number,uid:string}){
 const r=size/2
 const arm=`M-9 -17 Q${-r*.83} ${-r*.08} ${-r*.19} ${r-8} L${-r*.01} ${r-10} Q${-r*.53} ${r*.18} -6 -6Z`
 return <g>
  <defs><linearGradient id={uid+'steel'} x1="0%" y1="0%" x2="100%" y2="100%"><stop stopColor="#8b96a0"/><stop stopColor="#e6edf3" offset=".4"/><stop stopColor="#a8b4bd" offset=".67"/><stop stopColor="#dce3e9" offset="1"/></linearGradient></defs>
  <Disc r={r-6} stroke="#818b99" w={14}/><Disc r={r-6} stroke={`url(#${uid}steel)`} w={11}/>
  <Disc r={r-6} stroke="#535d68" strokeDasharray="2.4 7" w={4} strokeLinecap="round"/>
  {times(6).map(i=><g key={i} transform={`rotate(${60*i})`}>
   <path d={arm} fill="#606c78" stroke="#424e5a" strokeWidth={1.4}/>
   <Disc p={pt(0,r-11)} r={3.2} fill="#c8d3df"/>
  </g>)}
  {bolts>0?ringPts(21,Math.min(12,bolts)).map((p,i)=><Bolt key={i} p={p} r={4.5}/>):<Disc r={20} stroke="#323d49" w={6} strokeDasharray="3 2"/>}
 </g>
}
type WheelProps={front:boolean,g:G,style:Style,uid:string,brakes:boolean}
export const Wheel=memo(function Wheel({front,g,style:k,uid,brakes}:WheelProps){
 let r=(front?g.frontDia:g.rearDia)/2,b=(front?g.frontBsd:g.rearBsd)/2
 let count=clamp(Math.round(front?g.frontSpokes:g.rearSpokes),2,144),rim=clamp(front?g.frontRim:g.rearRim,2,b-15)
 let disc=front?g.frontRotor:g.rearRotor, pattern=front?g.frontPattern:g.rearPattern
 let cross=front?g.frontCross:g.rearCross, flange=(front?g.frontPd:g.rearPd)/2
 let thickness=r-b, knob=thickness>49?6:thickness>35?3:0, sidewall=(thickness-knob)*.56
 let inner=b-rim
 const holes=times(count)
 const back=shade(k.tire,-.34)
 return <g>
  <defs>
   <linearGradient id={uid+'tyre'} x1=".05" y1=".08" x2=".66" y2=".85">
    {[.14,-.08,.04,-.15,.01].map((s,i)=><stop key={i} offset={i/4} stopColor={shade(k.tire,s)}/>)}
   </linearGradient>
   <linearGradient id={uid+'rim'} x1=".25" y1="0" x2=".8" y2="1">
    {[.08,-.04,.14,-.09].map((s,i)=><stop key={i} offset={i/3} stopColor={shade(k.rim,s)}/>)}
   </linearGradient>
  </defs>
  {brakes&&g.brakes==='disc'&&disc>0&&<Rotor size={disc} bolts={front?g.frontRotorBolts:g.rearRotorBolts} uid={uid}/>}
  {pattern==='disc'?<Disc r={b} fill={k.rim}/>:pattern==='composite'?times(3).map(i=>
   <path key={i} transform={`rotate(${i*120})`} d={`M-26 -45 L-42 ${b} H37 L16 12Z`} fill={k.rim}/>):holes.map(i=>{
    const near=i%2===0,a=i*360/count
    const ndCross=front?g.frontCrossNd:g.rearCrossNd
    const ang=a+(i%4<2?1:-1)*(near||ndCross<0?cross:ndCross)*720/count
    const start=vec(ang,near?flange:(front?g.frontPn:g.rearPn)/2),end=vec(a,inner+6)
    return <g key={i}>
     <Line a={start} b={end} w={near?1.95:1.55} c={near?k.spoke:shade(k.spoke,.22)} opacity={.87}/>
     <Line a={mid(start,end,.947)} b={end} w={3.4} c="#46505d"/>
    </g>})}
  <Disc r={b+(thickness-knob)/2} stroke={`url(#${uid}tyre)`} w={thickness-knob+2}/>
  {knob>0&&<><Disc r={r-knob*.58} stroke={back} w={knob*1.1} strokeDasharray={knob>4?'11 5':'6 3'}/>
   <Disc r={r-knob*1.6} stroke={shade(k.tire,.13)} w={knob*.55} strokeDasharray={knob>4?'6 5 11 5':'4 6'}/>
   <Disc r={r-knob*2.4} stroke={back} w={knob*.34} strokeDasharray="13 9"/>
  </>}
  <Disc r={b+sidewall/2+1} stroke={k.sidewall} w={sidewall}/>
  <Disc r={b+sidewall+.5} stroke={shade(k.sidewall,-.42)} w={2}/>
  <Disc r={b+6} stroke={shade(k.sidewall,-.25)} w={1.8}/>
  <Disc r={b+sidewall-4} stroke={shade(k.sidewall,.12)} w={1.6}/>
  <Disc r={b+sidewall*.45} stroke={shade(k.sidewall,-.27)} strokeDasharray="1 3" opacity=".32" w={sidewall*.62}/>
  <Disc r={b-rim/2+1} stroke={`url(#${uid}rim)`} w={rim+2}/>
  <Disc r={b-2} stroke={shade(k.rim,.3)} w={1.7}/>
  <Disc r={inner} stroke={shade(k.rim,-.3)} w={2.2}/>
  <Disc r={inner+5} stroke={shade(k.rim,.13)} w={1.2}/>
  {times(3).map(i=><g key={i} transform={`rotate(${i*120+(front?19:48)})`}>
   <path d={`M-46 ${b-rim*.5-3} l8 7 h24 l-8 -7z M-17 ${b-rim*.5-3} l8 7 h8 l-8 -7z M-4 ${b-rim*.5-3} l8 7 h7 l-8 -7z`} fill="#b9c4ce" opacity=".74"/>
  </g>)}
  <path d={`M3 -${inner} v20 h-6 v-20`} fill="#1f242b"/>
  <Disc r={flange+4} fill="#37424e" stroke="#212935" w={2}/>
  <Disc r={flange-2} stroke="#8995a0" w={3}/>
  <Disc r={flange} stroke="#101820" w={3.8} strokeDasharray="1.5 6"/>
  <Bolt r={11}/>
 </g>
})
type GearProps={teeth:number,r:number,color:string,wide?:boolean,spokes?:number}
const Gear=memo(function Gear({teeth,r,color,wide=false,spokes=6}:GearProps){
 const n=clamp(Math.round(teeth),5,220)
 const profile=times(n).flatMap(i=>{const a=360*i/n;return [vec(a,r-2.85),vec(a+94/n,r+3.17),vec(a+217/n,r+3.12),vec(a+298/n,r-2.85)]})
 const inner=Math.max(3,r-(wide?12:7.5)),hub=Math.min(inner*.74,wide?22:14)
 const step=360/spokes
 const voids=times(spokes).map(i=>{
    const a=i*step
    const upper=times(8).map(j=>vec(a+step*(.19+j*.094),inner))
    return linePath([vec(a+.18*step,hub),...upper,vec(a+.57*step,hub)],true)
 }).join(' ')
 const holes=!wide&&r>=45?times(Math.min(32,n)).map(i=>linePath(ringPts(1.65,6).map(p=>add(p,vec(360*i/Math.min(32,n),r-5))),true)).join(' '):''
 return <g data-sprocket={n}>
  <path d={linePath(profile,true)+' '+voids+' '+holes} fill={color} stroke={shade(color,-.57)} strokeWidth={.8} fillRule="evenodd"/>
  <Disc r={r-3} stroke={shade(color,.31)} w={.7}/>
  {wide&&<Disc r={inner+2.5} stroke="#090e15" w={1.4}/>}
 </g>
})
export const RearGears=memo(function RearGears({g,s}:{g:G,s:Solution}){
 const {stack}=transmission(g,s)
 const shim=mechFamily(g)==='shimano'||g.freehub==='Micro Spline',dark=g.freehub==='XD',xx=g.mechModel.startsWith('XX')
 return <At p={s.p.rear} data-cassette={stack.length}>{[...stack].reverse().map(({tooth,r},i)=>{
    const base=shim&&i===0?'#474f58':xx||shim?'#abb4bc':dark?i===0?'#505c69':'#394049':'#8e99a3'
    return <g key={i} transform={`rotate(${i*2.8})`}><Gear r={r} teeth={tooth} spokes={r>60?9:6} color={i%2?shade(base,-.2):base}/></g>
 })}<Disc r={15} fill="#252c32" stroke="#818b96" w={1.2}/><Bolt r={10}/></At>
})
// A pair of outer plates and two pins repeats every two chain pitches.
function RollerChain({d,g}:{d:string,g:G}){
 const belt=g.drive==='belt'
 const pitch=g.chainPitch
 if(belt)return <g>
   <path d={d} fill="none" stroke="#1c272f" strokeWidth="8"/>
   <path d={d} fill="none" stroke="#546470" strokeWidth="5.8" strokeDasharray={`${pitch*.72} ${pitch*.28}`}/>
 </g>
 const outer=`${pitch} ${pitch}`
 const dots=`.04 ${Math.max(.05,pitch-.04)}`
 return <g strokeLinejoin="round" fill="none" strokeLinecap="round">
  <path d={d} stroke="#11171f" strokeWidth={8.3}/>
  <path d={d} stroke="#757f88" strokeWidth={6.1}/>
  <path d={d} stroke="#393f44" strokeWidth={8.1} strokeDasharray={outer}/>
  <path d={d} stroke="#d5d9d9" strokeWidth={6.9} strokeDasharray={outer}/>
  <path d={d} stroke="#383f45" strokeWidth={3.9} strokeDasharray={dots}/>
  <path d={d} stroke="#a1a7ac" strokeWidth={2.7} strokeDasharray={dots}/>
 </g>
}
export const Drivetrain=memo(function Drivetrain({g,s,back=false,uid='drive',portrait=false}:{g:G,s:Solution,back?:boolean,uid?:string,portrait?:boolean}){
 const pedal=back?s.p.pedalL:s.p.pedal
 const t=transmission(g,s),{route,r}=t,style=armStyle(g)
 const chain=linePath(route.flat(),true)
 const silver=style==='classic'||style==='xtr'||style==='xx'
 return <g>
 {!back&&<>
  {t.geared&&<Jockeys g={g} t={t}/>}
  {g.ring3>0&&<Gear teeth={g.ring3} r={pitchRadius(g.ring3,g.chainPitch)} color="#555d67"/>}
  {g.ring2>0&&<Gear teeth={g.ring2} r={pitchRadius(g.ring2,g.chainPitch)} color="#808893"/>}
  <At p={O} a={angle(pedal)}>
   <Gear teeth={g.ring} r={r} color={silver?'#929aa2':style==='gx'?'#343d47':'#252b32'} spokes={g.crankBcd?Math.max(3,g.crankBolts):5} wide/>
  </At>
  {!!route.length&&<RollerChain g={g} d={chain}/>}
  {t.geared&&<Derailleur t={t} g={g} uid={uid} portrait={portrait}/>}
 </>}
 <CrankArt g={g} pedal={pedal} ringRadius={r} uid={uid} back={back} pedals={!portrait}/>
 </g>
})
