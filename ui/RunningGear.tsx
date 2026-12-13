import React,{memo} from 'react'
import {V,G,Style,Solution} from './types'
import {pt,off,add,sub,polar,vec,angle,dist,mid,unit,perp,mul,cos,sin,shade,times,linePath,O,clamp} from './math'

export const Line=({a,b,w,c,...props}:{a:V,b:V,w:number,c:string}&React.SVGProps<SVGLineElement>)=>
 <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={w} strokeLinecap="round" {...props}/>
export const Disc=({p=O,r,fill='none',stroke='none',w=0,...props}:{p?:V,r:number,fill?:string,stroke?:string,w?:number}&React.SVGProps<SVGCircleElement>)=>
 <circle cx={p.x} cy={p.y} r={Math.max(.01,r)} fill={fill} stroke={stroke} strokeWidth={w} {...props}/>
export const At=({p,a=0,children,...rest}:{p:V,a?:number}&React.SVGProps<SVGGElement>)=>
 <g transform={`translate(${p.x} ${p.y}) rotate(${a})`} {...rest}>{children}</g>
export const ringPts=(size:number,n:number,phase=0)=>times(n).map(i=>vec(360*i/n+phase,size))
export const Bolt=({p=O,r=7,c='#a5b2c0'}:{p?:V,r?:number,c?:string})=><g><Disc p={p} r={r} fill={c} stroke="#111d28" w={1.8}/><At p={p}><path d={linePath(ringPts(.52*r,6,30),true)} fill="#273341"/></At></g>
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
function Gear({teeth,r,color,center=O,wide=false}:{teeth:number,r:number,color:string,center?:V,wide?:boolean}){
 const n=clamp(Math.round(teeth),5,160)
 const path=times(n).flatMap(i=>{let a=360*i/n;return [vec(a,r-2.45),vec(a+93/n,r+3.6),vec(a+230/n,r+3.6),vec(a+300/n,r-2.45)]})
 return <At p={center}>
  <path d={linePath(path,true)+' '+linePath(ringPts(r*(wide?.78:.7),64),true)} fill={color} stroke={shade(color,-.4)} strokeWidth={1.1} fillRule="evenodd"/>
  {times(5).map(i=><g key={i} transform={`rotate(${i*72})`}>
   <path d={`M-17 5 L-5 ${r*.92} l${r*.23} -3 L15 8Z`} fill={color}/>
   <Disc p={pt(0,r*.83)} r={Math.min(2.4,r*.06)} fill={shade(color,.56)}/>
  </g>)}
  <Disc r={r*.93} stroke={shade(color,.35)} w={1}/>
 </At>
}
export function RearGears({g,s}:{g:G,s:Solution}){
 const n=Math.min(6,Math.max(1,g.gearCount)),r=g.chainPitch/(2*sin(180/Math.max(5,g.drive==='derailleur'?g.bigCog:g.sprocket)))
 return <At p={s.p.rear}>{times(n).map(i=>{
  const v=i/Math.max(n-1,1),ri=r-(r-21)*v
  return <Gear key={i} r={ri} teeth={ri*6.28/g.chainPitch} color={i%2?'#818d99':'#545f6a'}/>
 })}<Bolt r={13}/></At>
}
export function Drivetrain({g,s,back=false}:{g:G,s:Solution,back?:boolean}){
 const rear=s.p.rear,pedal=back?s.p.pedalL:s.p.pedal
 const r=s.m.ringRadius,rb=s.m.cogRadius
 const axis=angle(rear),lift=axis-90-Math.asin(clamp((r-rb)/s.m.chainstay,-1,1))*180/Math.PI
 const c1=off(rear,-28,-rb-33),c2=off(c1,68,-68)
 const a=polar(O,lift,r),b=polar(rear,lift,rb),c=polar(rear,lift+180,rb),d=polar(O,lift+180,r)
 const next=g.drive==='derailleur'?`Q${c1.x-48} ${c1.y+8} ${c1.x-3} ${c1.y-20} L${c2.x-18} ${c2.y-11} Q${c2.x-10} ${c2.y-29} ${c2.x+14} ${c2.y-19}`:''
 const chain=`M${a.x} ${a.y} L${b.x} ${b.y} A${rb} ${rb} 0 0 1 ${c.x} ${c.y} ${next} L${d.x} ${d.y} A${r} ${r} 0 0 1 ${a.x} ${a.y} Z`
 const arm=back?'#58636e':'#27303b'
 return <g>
 {!back&&<>
  {g.drive==='derailleur'&&<g>
    <Line a={rear} b={c1} w={22} c="#26313e"/><Line a={c1} b={c2} w={14} c="#394351"/>
    {[c1,c2].map((p,i)=><Gear key={i} center={p} r={22} teeth={12} color="#343d48"/>)}
    <Line a={c1} b={c2} w={12} c="#202a35"/><Bolt p={c1}/><Bolt p={c2}/>
    <At p={off(rear,-11,-rb*.74)} a={-20}><rect x={-37} y={-22} width={70} height={43} rx="12" fill="#414d58" stroke="#273545" strokeWidth="3"/><path d="M-29 14 h20 l12 -29 h-23Z" fill="#202b38"/><Bolt p={pt(19,4)}/></At>
  </g>}
  {g.ring2>0&&<Gear teeth={g.ring2} r={g.ring2*g.chainPitch/(2*Math.PI)} color="#687382"/>}
  <Gear teeth={g.ring} r={r} color="#2a3440" wide/>
  <path d={chain} fill="none" stroke="#252d38" strokeWidth="8" strokeLinejoin="round"/>
  <path d={chain} fill="none" stroke={g.drive==='belt'?'#52616f':'#9cabb7'} strokeWidth="5.6" strokeDasharray="8 4.7" strokeLinecap="round"/>
  <path d={chain} fill="none" stroke="#252d38" strokeWidth="2" strokeDasharray="1 11.7" strokeDashoffset="-4" strokeLinecap="round"/>
  {ringPts(g.crankBcd?g.crankBcd/2:21,Math.max(0,g.crankBolts),angle(s.p.pedal)+22.5).map((q,i)=><Bolt key={i} p={q} r={g.crankBcd?4.6:3.5}/>)}
 </>}
 <At p={O} a={angle(pedal)}>
  <path d={`M0 24 Q${g.crank*.46} 13 ${g.crank} 15 A15 15 0 1 0 ${g.crank} -15 Q${g.crank*.42} -14 0 -24 A24 24 0 0 0 0 24Z`} fill={arm} stroke="#171f28" strokeWidth="2"/>
  <path d={`M23 13 L${g.crank-12} 10 L48 3Z`} fill={shade(arm,.22)}/>
  {times(g.pedalHoles).slice(1).map(i=><Bolt key={i} p={pt(g.crank-i*g.holeStep,0)} r={3}/>)}
  <Bolt r={12} c="#657380"/>
 </At>
 <At p={pedal} a={-g.ankleAngle}>
  <rect x={-46} y={-9} width={92} height={18} rx={5} fill={arm} stroke="#131d27" strokeWidth={2}/>
  <path d="M-42 -9v-3m11 3v-4m61 4v-4m10 4v-4m-82 22v4m11 -4v4m60 -4v4m10 -4v4" stroke="#1d2734" strokeWidth="3"/>
  <Bolt r={6}/>
 </At>
 </g>
}

