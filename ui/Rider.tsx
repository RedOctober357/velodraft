import React from 'react'
import {Scene,V,G} from './types'
import {pt,angle,vec,off,add,mul,mid,sub,cos,sin,fmt,compact,linePath,dist,clamp,unit,delta} from './math'
import {At,Line,Disc} from './RunningGear'
import {legAt,FitOptions} from './fitMath'
const ink='#142a42',fabric='#304e6e',boot='#1e3146',trim='#7696bb',shirt='#2270b0',light='#3d8ec6',skin='#e2b491'
function Bone({a,b,near,far,color,outline=ink,bulge=0}:{a:V,b:V,near:number,far:number,color:string,outline?:string,bulge?:number}){
 const l=dist(a,b)
 return <At p={a} a={angle(sub(b,a))}>
  <path d={`M0 ${-near} Q${l*.34} ${-near-bulge} ${l} ${-far} C${l+1.4*far} ${-far},${l+1.4*far} ${far},${l} ${far} Q${l*.34} ${near+bulge*.7} 0 ${near} C${-near*1.34} ${near},${-near*1.34} ${-near},0 ${-near}Z`} fill={color} stroke={outline} strokeWidth="2"/>
 </At>
}
function Profile({scene,scale:h}:{scene:Scene,scale:number}){
 const {p}=scene.s,l=dist(p.hip,p.shoulder),a=angle(sub(p.shoulder,p.hip))
 return <>
   <Bone a={p.shoulder} b={off(p.head,-24*h,-40*h)} near={58*h} far={45*h} color={skin}/>
   <At p={p.hip} a={a}>
    <g transform={`scale(${l/588} ${h})`}>
     <path d="M-58 -54 Q-116 37 8 97 Q81 126 228 139 C362 162 543 144 623 76 L580 -83 C500 -129 423 -131 321 -102 C198 -63 143 -67 59 -91 Q-6 -104 -58 -54Z" fill={shirt} stroke="#174772" strokeWidth="3"/>
     <path d="M149 113 Q318 152 454 122 Q486 102 472 85 Q293 99 167 76Z" fill={light}/>
     <path d="M-58 -54 Q-116 36 0 98 L145 130 Q181 0 145 -81 Q-11 -121 -58 -54Z" fill={ink}/>
     <path d="M147 -76 Q179 0 145 129 L161 131 Q198 -7 161 -81Z" fill="#89c7ef"/>
     <path d="M206 -66 Q271 -38 378 -71 C315 -68 254 -17 160 3Z" fill="#125286"/>
     <path d="M478 134 Q526 129 577 102" stroke="#d1eaf8" strokeWidth="11" strokeLinecap="round"/>
    </g>
   </At>
   <At p={p.head} a={clamp((a-46)*.5,-21,18)}>
    <g transform={`scale(${h})`}>
      <path d="M-77 -33 Q-105 22 -76 64 Q-4 111 66 60 Q88 22 83 -2 L101 -34 L84 -39 L76 -86 Q65 -103 22 -87 L-11 -59 L-41 -51Z" fill={skin} stroke={ink} strokeWidth="3"/>
      <path d="M-82 -43 Q-43 -52 -38 -13 C-16 33 -14 38 53 31 Q52 87 -24 78 Q-103 63 -82 -43" fill="#253548"/>
      <path d="M-32 8 Q-65 3 -44 -24 Q-27 -41 -25 -17" fill={skin} stroke="#865645" strokeWidth="2.5"/>
      <path d="M-33 -23 L16 -86 L22 -87 L38 39 M-39 -15 L-77 27" fill="none" stroke="#263b4b" strokeWidth="7"/>
      <path d="M15 15 L98 12 L90 -16 Q61 -24 41 4 L-32 10 L-33 17Z" fill="#153753"/>
      <path d="M52 7 L91 7 L88 -9 L76 -11Z" fill="#74b4c5"/>
      <path d="M-112 8 Q-101 104 -32 118 C32 138 95 111 109 57 L150 48 L155 39 L60 35 L-29 21 L-71 -14Z" fill="#203447" stroke="#182d40" strokeWidth="3"/>
      <path d="M-89 45 C-52 118 -8 126 52 104 Q-21 104 -57 37 Z M-33 43 L-3 46 Q37 91 58 85 Q5 104 -33 43 M18 47 L97 59 Q55 76 18 47" fill="#597594"/>
      <path d="M-84 28 Q-17 44 106 51" fill="none" stroke="#6eb2e1" strokeWidth="6"/>
    </g>
   </At>
 </>
}
function Leg({scene,crank,back=false,scale:h}:{scene:Scene,crank:number,back?:boolean,scale:number}){
 const {g}=scene.doc.design,{p}=scene.s
 const {ankle,knee,pedal}=legAt(scene,crank)
 const pitch=g.bbPresent?-g.ankleAngle:0,foot=vec(pitch)
 const origin=g.bbPresent?add(pedal,add(mul(foot,-g.shoeLength+g.cleat),vec(90+pitch,g.pedalStack))):off(pedal,-g.ankleFromHeel,0)
 return <g>
  <Bone a={knee} b={ankle} near={43*h} far={29*h} color={back?'#a0aebd':skin} bulge={24*h}/>
  <Bone a={mid(knee,ankle,.64)} b={ankle} near={40*h} far={30*h} color={back?'#49637d':'#557899'}/>
  <Bone a={p.hip} b={knee} near={78*h} far={47*h} color={back?'#758aa1':fabric} bulge={23*h}/>
  <Line a={mid(p.hip,knee,.82)} b={mid(p.hip,knee,.85)} c={back?'#62778d':'#223b55'} w={111*h}/>
  <At p={origin} a={pitch}>
   <g transform={`scale(${g.shoeLength/270} ${h})`}>
    <path d="M-5 45 Q-4 85 34 66 L81 61 Q116 46 163 32 Q251 28 270 11 Q278 -2 254 -2 L12 -2 Q-6 7 -5 45Z" fill={back?'#52667b':boot} stroke="#10243c" strokeWidth={3}/>
    <path d="M5 1 H260" stroke="#d8e2ee" strokeWidth="9" strokeLinecap="round"/>
    <path d="M113 48 L101 16 M148 34 L140 15 M190 27 L183 12" stroke="#7190ac" strokeWidth="9"/>
   </g>
  </At>
 </g>
}
function AngleBadge({a,b,c,u,dx,dy,label,tone}:{a:V,b:V,c:V,u:number,dx:number,dy:number,label:string,tone:string}){
 const base=angle(sub(a,b)),sweep=delta(angle(sub(c,b))-base)
 const arc=Array.from({length:20},(_,i)=>add(b,vec(base+i*sweep/19,18*u)))
 const q=off(b,dx*u,dy*u)
 return <g>
  <path d={linePath([b,...arc],true)} fill={tone} fillOpacity=".19"/>
  <path d={linePath(arc)} stroke={tone} strokeWidth={u*1.8} fill="none"/>
  <Line a={b} b={q} c={tone} w={u}/>
  <At p={q}>
    <g transform={`scale(${u} ${-u})`}>
      <rect x={-26} y={-10.5} width={52} height={21} rx={6} fill="white" stroke={tone}/>
      <text fill={tone} fontSize="11.5" textAnchor="middle" y="4.1" fontWeight="640">{label}°</text>
    </g>
  </At>
 </g>
}
export function Rider({scene,crank,u,options:q,back=false}:{scene:Scene,crank:number,u:number,options:FitOptions,back?:boolean}){
 const {p,m}=scene.s,g=scene.doc.design.g
 const pose=legAt(scene,crank),arm=m.fitArms>0,ok=pose.reachable,h=clamp(g.height/1780,.45,1.5)
 const tone='#0c5dbf',armcolor=arm?tone:'#b13d2c',legcolor=ok?tone:'#b13d2c'
 const body=q.mode!=='joints',rig=q.mode!=='body'
 const link=(list:V[],color:string)=><>
  <path d={linePath(list)} stroke="#f9fcff" strokeWidth={u*3.5} fill="none"/>
  <path d={linePath(list)} stroke={color} strokeWidth={u*1.9} fill="none"/>
  {list.map((p,i)=><Disc key={i} p={p} r={u*4.4} stroke={color} w={1.9*u} fill="white"/>)}
 </>
 if(back){
   const far=legAt(scene,crank+180)
   return <g pointerEvents="none" opacity={q.alpha*(body?.85:.44)}>
    {body?<Leg scene={scene} crank={crank+180} back scale={h}/>:link([p.hip,far.knee,far.ankle,far.pedal],'#627288')}
   </g>
 }
 const wrist=p.wrist
 return <g pointerEvents="none" strokeLinejoin="round">
   {body&&<g opacity={q.alpha}>
    <Profile scene={scene} scale={h}/>
    <Leg scene={scene} crank={crank} scale={h}/>
    <Bone a={p.elbow} b={wrist} near={33*h} far={21*h} color={skin} bulge={21*h}/>
    <Bone a={p.shoulder} b={p.elbow} near={57*h} far={36*h} color={light} bulge={4*h}/>
    <Line a={mid(p.shoulder,p.elbow,.81)} b={mid(p.shoulder,p.elbow,.84)} c="#185387" w={86*h}/>
    <Bone a={wrist} b={p.hands} near={25*h} far={31*h} color={boot}/>
   </g>}
   {g.bbPresent&&q.track&&<>
    <Disc r={g.crank} stroke={tone} w={u*1.3} strokeDasharray={`${4*u} ${3*u}`}/>
    <path d={linePath(Array.from({length:90},(_,i)=>legAt(scene,i*4).knee),true)} fill="none" stroke="#eb8a32" strokeWidth={u*1.8}/>
   </>}
   {g.bbPresent&&q.plumb&&<Line a={pose.knee} b={pt(pose.knee.x,Math.min(pose.pedal.y-48,p.bb.y)-50)} w={u*1.4} c="#dc6e2a" strokeDasharray={`${5*u} ${3*u}`}/>}
   {g.bbPresent&&q.load&&<g>
    <Line a={p.cg} b={pt(p.cg.x,-m.bbHeight)} c="#885aaf" w={1.5*u} strokeDasharray={`${4*u} ${3*u}`}/>
    <Disc p={p.cg} r={9*u} stroke="#714394" fill="#fff" w={2*u}/>
    <Disc p={p.cg} r={4*u} fill="#714394"/>
   </g>}
   {q.angles&&<>
    <AngleBadge a={p.hip} b={pose.knee} c={pose.ankle} dx={67} dy={4} tone={legcolor} label={fmt(pose.kneeAngle)} u={u}/>
    <AngleBadge a={p.shoulder} b={p.elbow} c={wrist} dx={64} dy={12} tone={armcolor} label={fmt(m.elbowAngle)} u={u}/>
    <AngleBadge a={pose.knee} b={p.hip} c={p.shoulder} dx={-70} dy={-8} tone={legcolor} label={fmt(pose.hipAngle)} u={u}/>
   </>}
   {rig&&<>
    {link([p.hip,p.shoulder,p.elbow,wrist,p.hands],armcolor)}
    {link([p.hip,pose.knee,pose.ankle,pose.pedal],legcolor)}
   </>}
 </g>
}
