import {LinkageArt} from './linkage/Art'
import {StemArt} from './StemArt'
import React,{memo} from 'react'
import {G,Style,V,TubeModel,Scene,Layers,ViewMode,activeIds} from './types'
import {add,angle,clamp,dist,fmt,len,linePath,mid,mul,off,perp,polar,pt,rot,shade,sub,times,unit,vec,xy,O,along} from './math'
import {seatCollar,SeatCollar} from './seatCollar'
import {Brake,CableArt} from './cables/Art'
import {FittingDrawing} from './FittingView'
import {envelope} from './fork/drawing'
import {ForkArt,ForkOutline,rigidProfile} from './ForkArt'
import {BagArtwork} from './BagArtwork'
import {MountDrawing} from './BossView'
import {At,Line,Disc,Wheel,Drivetrain,RearGears,Bolt} from './RunningGear'

import {tubePaint} from './paint'
import {PaintSkin} from './PaintSkin'
import {Wordmark} from './FinishArt'
import {Logo,hasLogo,hasBadge} from './Decal'
import {SideBadge} from './Badge'
import {fittedSide,sideOrder} from './scene/side'
import {RearParts,hasRearParts} from './RearParts'
import type {HoodRim,PreviewEdges} from './scene/drawingHoods'
function TubeSurface({t,c,id,mark,selected,mode,onPick,trial}:{t:TubeModel,trial?:HoodRim,c:string,id:string,mark:Style,selected?:boolean,mode:ViewMode,onPick?:(part:string)=>void}){
 const a=xy(t.a),b=xy(t.b),d=angle(sub(b,a)),v=unit(perp(sub(b,a))),av=mid(a,b)
 const height=Math.max(1,(t.stations[0].h+t.stations.at(-1)!.h)/2)
 const l=add(av,mul(v,-height*.5)),r=add(av,mul(v,height*.5))
 const preview=trial&&t.form_ok&&!t.rimA&&(!t.target_a||t.target_a==='hood')
 const skin=fittedSide(preview?{...t,rimA:trial}:t)
 const outline=linePath(skin.outline,true)
 const ink=mode==='print', fade=mark.finish==='fade'&&!mark.paintTubes?.[t.id.replace(/^(cs|ss)L$/,'$1')]&&!ink
 const bands=mode==='bike'&&t.id==='st'&&mark.stripeType!=='none'
 const masked=bands||!ink&&Array.isArray(mark.paintMasks)&&mark.paintMasks.some(m=>m?.tube===t.id)
 const metallic=t.bends.length===0&&!ink&&mark.surface!=='flat'
 const shades=mark.surface==='gloss'?[-.43,-.2,.05,.5,.02,-.23]:mark.surface==='matte'?[-.16,-.05,.01,.09,.01,-.09]:[-.32,-.1,.015,.2,.025,-.13]
 const logo=t.id==='dt'&&hasLogo(mark),badge=t.id==='ht'&&hasBadge(mark)
 const top=t.id==='tt',emblem=top?mark.topLabel:t.id==='dt'&&!logo?mark.wordmark:''
 const z=t.length*(top?mark.topAt:mark.decalOffset)/100, decal=xy(along(t,z))
 const tilt=angle(sub(xy(along(t,z+1)),xy(along(t,z-1))))+(top?0:mark.decalAngle)
 const painted=fade?`url(#${id}-fade)`:metallic&&!masked?`url(#${id})`:c
 return <g onClick={onPick?ev=>{ev.stopPropagation();onPick(t.id)}:undefined} className={onPick?'tubeSelectable':undefined} data-part={t.id} data-fitted={(skin.a.length&&!preview?'A':'')+(skin.b.length?'B':'')||undefined}>
  {metallic&&<defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={l.x} y1={l.y} x2={r.x} y2={r.y}>
   {shades.map((f,i)=><stop key={i} offset={[0,.19,.55,.77,.89,1][i]} stopColor={shade(c,f)}/>)}
  </linearGradient></defs>}
  {(fade||masked)&&<defs>
   <linearGradient id={id+'-fade'} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
    <stop offset={Math.max(0,mark.fadeAt/100-.23)} stopColor={c}/>
    <stop offset={Math.min(1,mark.fadeAt/100+.23)} stopColor={mark.accent}/>
   </linearGradient>
   <linearGradient id={id+'-sheen'} gradientUnits="userSpaceOnUse" x1={l.x} y1={l.y} x2={r.x} y2={r.y}>
    {shades.map((f,i)=><stop key={i} offset={[0,.19,.55,.77,.89,1][i]} stopColor={f<0?'black':'white'} stopOpacity={Math.abs(f)}/>)}
   </linearGradient></defs>}
  {selected&&<path d={outline} stroke="#3582fb" strokeOpacity=".27" strokeWidth="18" fill="none"/>}
  <path d={outline} strokeLinejoin="round" fill={ink?'white':painted} stroke={selected?'#1764e4':ink?'#38475a':shade(c,-.32)} strokeWidth={selected?3.5:1.5}/>
  {masked&&<PaintSkin t={t} mark={mark} id={id} outline={outline} bands={bands}/>}
  {(fade||masked)&&metallic&&<path d={outline} fill={`url(#${id}-sheen)`}/>}
  {!ink&&!metallic&&<path d={linePath(skin.top)} stroke={shade(c,.28)} strokeWidth={1.6} fill="none"/>}
  {!ink&&mode==='bike'&&(!!emblem||logo||badge)&&<>
   <defs><clipPath id={id+'-clip'}><path d={outline}/></clipPath></defs>
   <g clipPath={`url(#${id}-clip)`}>
    {badge&&<SideBadge t={t} k={mark} id={id+'-badge'}/>}
    {logo&&<At p={decal} a={tilt}><Logo id={id} style={mark}/></At>}
    {emblem&&<At p={decal} a={tilt}>
     <Wordmark k={mark} top={top}/>
    </At>}
   </g></>}
  {(['A','B'] as const).map(end=>{
    const b=end==='B',n=t.stations.length
    if(b?!t.target_b||t.rimB:(!t.target_a&&!preview)||t.rimA)return null
    if(!b&&preview&&skin.a.length)return <path key={end} data-held-end={end} data-draft-hood={t.id} data-hood-state={trial.kind} d={linePath(skin.a)} fill="none" stroke={ink?'#38475a':'#ad481a'} strokeWidth="1.35" strokeDasharray="3 1.5"><title>{trial.message} Cutting remains on hold.</title></path>
    const edge=[t.outlines[b?n-1:0],t.outlines[b?n:2*n-1]]
    return <path key={end} data-held-end={end} d={linePath(edge)} stroke={ink?'#38475a':'#B04A12'} strokeWidth={ink?2:3} strokeDasharray="4 2"><title>End {end} · Unresolved cut. Check Notching.</title></path>
  })}
  {onPick&&<path d={linePath(t.stations.map(v=>v.p))} stroke="transparent" strokeWidth={Math.max(36,height)} fill="none"/>}
 </g>
}
function RearHanger({g,k,ink}:{g:G,k:Style,ink:boolean}){
 const t=g.dropoutType,w=t==='slider'||t==='track'?26:0
 return <g>
  <path d={`M-18 -7 Q-24 19 8 24 L${Math.max(20,g.ssEndX+8)} ${Math.max(10,g.ssEndY)} L${Math.max(g.csEndX+10,26)+w} ${g.csEndY-5} L7 -17 Q-13 -24 -18 -7`} fill={ink?'white':k.frame} stroke={ink?'#38475a':shade(k.frame,-.44)} strokeWidth={ink?1.5:2}/>
  {ink?<g data-outline="dropout" fill="white" stroke="#38475a" strokeWidth={1.5}>
    {w>0&&<rect x={-15} y={-6} width={w+21} height={12} rx={6}/>}
    <circle r={15}/><circle r={g.rearAxle/2}/>
  </g>:<>
  {w>0&&<Line a={pt(-9,0)} b={pt(w,0)} c="#131b22" w={12}/>}
  <Disc r={15} fill="#35404b" stroke="#17222f" w={2}/>
  <Bolt r={9}/>
  </>}
 </g>
}
function Fork({scene,front,uid,mode,brake}:{scene:Scene,front:V,uid:string,mode:ViewMode,brake:boolean}){
 const {s,doc}=scene,{p}=s,g=doc.design.g,k=doc.style
 const f=doc.design.forkBuild
 if(f&&s.tubes.fb){
   const ink=mode==='print',tone=ink?'#38475a':shade(k.fork,-.4),fill=ink?'white':k.fork
   const t=s.tubes.fb,at=xy(t.a),r=f.dropout==='barrel'?f.bossDiameter/2:13.5
   return <g data-custom-fork={f.kind}>
      {['fs','fc','fb'].map(id=>{
        const member=s.tubes[id]
        if(!member)return null
        if(id==='fc'&&dist(xy(member.a),xy(member.b))<.5)return <Disc key={id} p={xy(member.a)} r={member.stations[0].h/2} fill={fill} stroke={tone} w={1.4}/>
        const data={...member,outlines:envelope(scene,member,xy)}
        return <TubeSurface key={id} t={data} c={id==='fs'?'#333e48':k.fork} id={uid+'-fork-'+id} mark={k} mode={mode}/>
      })}
      {f.kind==='socket'&&<At p={p.crown} a={-g.headAngle}><rect x="0" y={-g.crownRace*.64} width={g.crownDepth} height={g.crownRace*1.28} rx={4} fill={fill} stroke={tone} strokeWidth={1.5}/></At>}
      <Line a={p.htBottom} b={p.crown} w={g.crownRace+4} c={ink?'white':k.accent}/>
      {f.dropout==='socket'&&<><Line a={at} b={front} w={16} c={tone}/><Line a={at} b={front} w={13} c={fill}/></>}
      <Disc p={front} r={r} stroke={tone} fill={fill} w={1.6}/>
      <Disc p={front} r={g.frontAxle/2} stroke={ink?tone:'#242933'} fill={ink?'white':'#505e6d'} w={1.4}/>
   </g>
 }
 const c=k.fork,offset=g.rake,d=-g.headAngle
 const local=rot(sub(front,p.crown),-d),l=local.x
 if(mode==='print')return <At p={p.crown} a={d}><ForkOutline g={g} l={l} offset={local.y} steer={dist(p.crown,p.steerTop)} stack={s.m.headLength+g.upperStack+g.lowerStack}/></At>
 const forkid=uid+'fork'
 const detailed=g.forkType==='suspension'
 return <g>
  <defs>
   <linearGradient id={forkid} x1="0" y1="0" x2="0" y2="1">
    {[-.26,-.02,.18,-.03,-.28].map((a,i)=><stop stopColor={shade(c,a)} key={i} offset={i/4}/>)}
   </linearGradient>
  </defs>
  <Line a={p.crown} b={p.steerTop} w={g.steerer} c="#86929f"/>
  <At p={p.crown} a={d}>
    <rect x={-g.lowerStack-2} y={-27} width={g.lowerStack+4} height="54" rx="2" fill="#333c47"/>
    {detailed?<ForkArt g={g} l={l} uid={forkid} c={c} stack={s.m.headLength+g.upperStack+g.lowerStack} brake={brake}/>:<>
     <path d={rigidProfile(l,offset)} fill={`url(#${forkid})`} stroke={shade(c,-.4)} strokeWidth="2"/>
     <path d={`M0 18 L${l*.65} 22`} fill="none" stroke={shade(c,.24)} strokeWidth={3}/>
    </>}
    {!detailed&&brake&&g.brakes==='disc'&&g.frontRotor>0&&<g data-caliper="front" transform={`translate(${l-g.frontRotor*.34} ${offset-g.frontRotor*.30}) rotate(40)`}>
       <rect x="-33" y="-16" width="63" height="34" rx="12" fill="#262f3a" stroke="#111923" strokeWidth="2"/>
       <Bolt p={pt(-19,0)} r={5}/><Bolt p={pt(15,0)} r={5}/>
    </g>}
  </At>
  {!detailed&&<><Disc p={front} r={17} fill={c} stroke={shade(c,-.4)} w={2}/><Bolt p={front} r={9}/></>}
 </g>
}
function FrameCollar({c,uid}:{c:SeatCollar,uid:string}){
 const {depth,lip,h,mid,r,boltY,boltRadius:b}=c
 if(h<=0)return null
 const bevel=Math.min(1.1,h*.13),e=b*1.38
 const metal=uid+'-seat-band'
 return <At data-seat-collar="frame" p={c.at(0)} a={c.angle}>
  <defs>
   <linearGradient id={metal} x1="0" y1="0" x2="0" y2="1">
    {['#101720','#29333f','#394451','#222c38','#141b25','#39434f','#202934'].map((v,i)=>
      <stop key={i} offset={[0,.12,.26,.47,.77,.94,1][i]} stopColor={v}/>)}
   </linearGradient>
  </defs>
  <path d={`M${mid-e} ${r-2} V${boltY} a${e} ${e} 0 0 0 ${2*e} 0 V${r-2}Z`} fill="#222d39" stroke="#101720" strokeWidth={Math.min(.8,b*.2)}/>
  <rect data-band="true" x={-depth} width={h} y={-r} height={2*r} rx={bevel} fill={`url(#${metal})`} stroke="#101720" strokeWidth={Math.min(.7,bevel*.7)}/>
  <path d={`M${lip-bevel} ${1-r} V${r-1}`} stroke="#aebfca" strokeOpacity=".58" strokeWidth={bevel*.78}/>
  <path d={`M${-depth+1.6*bevel} ${1-r} V${r-1}`} stroke="#111a21" strokeWidth={bevel*.9}/>
  {h>=5&&<>
   <Disc p={pt(mid,boltY)} r={b*1.11} fill="#0e141d"/>
   <Disc p={pt(mid,boltY)} r={b*.9} fill="#8e9daa" stroke="#c7d0dc" w={b*.1}/>
   <path d={linePath(times(6).map(i=>polar(pt(mid,boltY),60*i+30,b*.53)),true)} fill="#202934"/>
  </>}
 </At>
}

import {sidePath} from './saddleShape'
export function Saddle({scene,c}:{scene:Scene,c:SeatCollar}){
 const {p}=scene.s,g=scene.doc.design.g,k=scene.doc.style
 const {angle,seal}=c
 const body=sidePath(g)
 const shaft=seal?Math.max(1,g.postDia-7):g.postDia
 return <g>
  <g data-drawing-only="post">
  <Line a={p.stTop} b={p.post} w={shaft} c={k.post} strokeLinecap="butt"/>
  {seal&&<>
   <Line a={p.stTop} b={seal.base} w={g.postDia} c={shade(k.post,-.2)} strokeLinecap="butt"/>
   <Line a={polar(seal.base,angle,seal.height)} b={polar(p.post,angle,-13)} w={2.4} c="#81909e" opacity=".58"/>
   <At data-seat-collar="dropper" p={seal.base} a={angle}>
    <rect width={seal.height} height={seal.r*2} y={-seal.r} rx={1.4} fill={shade(k.post,-.3)} stroke="#161e28" strokeWidth={.65}/>
    <rect x={seal.height-2.5} width={2.4} height={seal.r*2-1.6} y={.8-seal.r} fill="#11171f" rx={.7}/>
    <path d={`M1.6 ${1-seal.r}V${seal.r-1}`} stroke="#536170" strokeWidth={.85}/>
   </At>
  </>}
  <Line a={polar(p.post,angle,-13)} b={p.clamp} w={20} c={k.post}/>
  </g>
  {g.saddleRails&&(()=>{
    const at=(x:number)=>polar(p.clamp,g.saddleTilt+g.saddleRailAngle,x)
    const from=add(p.saddleBase,rot(pt(-.37*g.saddleLength,-.3*g.saddleDepth),g.saddleTilt))
    const to=add(p.saddleBase,rot(pt(.34*g.saddleLength,-.32*g.saddleDepth),g.saddleTilt))
    return <path data-drawing-part="saddle" d={`M${from.x} ${from.y} Q${at(-54).x} ${at(-54).y} ${at(-36).x} ${at(-36).y} L${at(36).x} ${at(36).y} Q${at(54).x} ${at(54).y} ${to.x} ${to.y}`} stroke="#78899c" strokeWidth="5.5" fill="none"/>
  })()}
  <At data-drawing-part="saddle" p={p.saddleBase} a={g.saddleTilt}>
   <g transform={`scale(${g.saddleLength/250} ${g.saddleDepth/46})`}>
    {!g.saddleRails&&<path d="M-91 -14 C-67 -20 -64 -45 -34 -46 H41 Q63 -46 82 -19" stroke="#7b8793" fill="none" strokeWidth="5.5" strokeLinecap="round"/>}
   </g>
   <path d={body.outline} fill={k.saddle} stroke={shade(k.saddle,-.62)} strokeLinejoin="round" strokeWidth="1.7"/>
   <path d={body.seam} stroke={shade(k.saddle,.28)} strokeWidth="2.4" fill="none"/>
  </At>
  <At data-drawing-only="post" p={p.clamp} a={g.saddleTilt+(g.saddleRails?g.saddleRailAngle:0)}><rect x="-22" y="-8" width="44" height="16" rx="5" fill={k.post}/><Bolt r={5}/></At>
 </g>
}

function Shifter({g}:{g:G}){
 if(g.drive!=='derailleur')return null
 const wireless=g.shiftControl==='wireless',di=g.derailleur==='Shimano Di2'
 return <g data-control={g.shiftControl}>
   <path d="M10 -5L18 -11L22 -29" stroke="#1e2730" strokeWidth={5} fill="none"/>
   {wireless?<At p={pt(19,-25)} a={di?10:-25}>
     <rect x={-9} y={-12} rx={6} width={19} height={26} fill="#171c21" stroke="#656c74" strokeWidth={1.5}/>
     {di?<path d="M-2 10h12l10 -7 -2 -4 -15 1 -2 -7 -14 -4 1 7 6 4Z" fill="#34404b"/>:
      [-6,6].map(y=><Disc key={y} p={pt(0,y)} r={5} fill="#444f5e" stroke="#697782" w={.8}/>)}
   </At>:<>
     <path d="M5 -20 Q9 -9 19 -11 L30 -16 L26 -25 L8 -29Z" fill="#242e38"/>
     <path d="M17 -21 L1 -32 L-8 -31 M13 -18 L3 -23 L-6 -20" stroke="#39414e" strokeWidth="4" fill="none" strokeLinecap="round"/>
   </>}
 </g>
}
function Cockpit({scene,shift,brakes}:{scene:Scene,shift:boolean,brakes:boolean}){
 let {doc,s}=scene,{p,m}=s,g=doc.design.g,k=doc.style
 const angle=180-g.headAngle,drop=g.barStyle==='drop'
 const end=p.barEnd
 const levers=brakes&&(g.brakes==='rim'||g.brakes==='disc'&&(g.frontRotor>0||g.rearRotor>0))
 return <g>
 <At data-drawing-part="headset" p={p.htTop} a={angle}>
  <path d={`M0 -24 L${g.upperStack} -19 H${g.upperStack+g.spacers} V19 H${g.upperStack} L0 24Z`} fill="#1e2b38"/>
  {times(Math.floor(g.spacers/5)).map(i=><path key={i} d={`M${g.upperStack+5*i} -19 v38`} stroke="#5f6976" strokeWidth="1.5"/>)}
  <rect x={g.spacers+g.upperStack} y={-g.collarDia/2} width={g.collar} height={g.collarDia} fill={k.bar} rx="4"/>
  <rect x={g.spacers+g.upperStack+g.collar-.8} y="-17" width="5" height="34" rx="2" fill="#151e26"/>
 </At>
 <g data-drawing-part="stem">
 {g.stemReach>0?<StemArt scene={scene}/>:<>
 <Line a={p.stemBase} b={p.bar} w={29} c={k.bar}/>
 <Line a={off(p.stemBase,1,8)} b={off(p.bar,0,9)} w={5} c={shade(k.bar,.19)}/>
 <Disc p={p.bar} r={g.barClamp/2+4} fill={k.bar} stroke="#151e26" w={2}/>
 <Bolt p={p.stemBase} r={5.5}/>
 </>}
 </g>
 {drop?<At p={p.bar} a={g.barAngle}>
  <path data-drawing-only="bar" d={`M0 0 C${g.barReach*.5} -11 ${g.barReach} 15 ${g.barReach} ${-g.barDrop*.37} S${g.barReach*.23} ${-g.barDrop} -42 ${-g.barDrop}`} stroke={k.tape} fill="none" strokeWidth="25" strokeLinecap="round"/>
  {levers&&<g data-drawing-part="levers"><path d={`M${g.barReach-15} -21 l18 27 20 22 16 -3 -7 -30 -30 -28Z`} fill={k.tape} stroke="#131c28" strokeWidth="3"/>
  <path d={`M${g.barReach+19} -13 q5 -40 -16 -76`} stroke="#232f39" fill="none" strokeWidth="7" strokeLinecap="round"/></g>}
 </At>:<>
  <Line data-drawing-only="bar" a={p.bar} b={end} w={20} c={k.bar}/>
  <Line data-drawing-only="bar" a={p.hands} b={end} w={29} c={k.tape}/>
  <At p={p.hands} a={g.barAngle}>
    {shift&&<Shifter g={g}/>}
    {levers&&<g data-drawing-part="levers"><path d="M2 -8 q10 -12 27 -24 l12 -2" stroke="#202935" fill="none" strokeWidth="5" strokeLinecap="round"/>
    <path d="M-3 5 l25 -3 2 -13 -21 -4Z" fill="#384351"/></g>}
  </At>
  <g data-drawing-only="bar">
  <Disc p={end} r={16} fill={k.tape} stroke="#111b25" w={1.9}/>
  <Disc p={end} r={10} stroke="#515d6c" w={1.7}/>
  <Bolt p={end} r={4} c="#66717e"/>
  </g>
 </>}
 </g>
}
function Extras({scene,axle}:{scene:Scene,axle:V}){
 const {s,doc}=scene,{p}=s,g=doc.design.g
 return <g>
  {(['front','rear'] as const).map(k=>{
    const front=k==='front',center=front?axle:p.rear,y=g[k+'Dia' as 'frontDia']/2
    const depth=front?g.frontFenderDepth:g.rearFenderDepth
    const r=y+(front?g.frontFenderGap:g.rearFenderGap)+depth/2,w=front?g.frontRackLength:g.rearRackLength
    const deck=y+(front?g.frontRackGap:g.rearRackGap)
    return <At key={k} p={center} data-extra={k}>
     {g.fenders&&<g data-drawing-extra={k+'-fender'} transform={front?'scale(-1 1)':''}><path d={linePath(times(58).map(i=>vec(16+i*3.35,r)))} stroke="#535f6a" fill="none" strokeWidth={depth}/>
      <Line a={O} b={vec(171,r)} c="#677481" w={3}/></g>}
     {(front?g.frontRack:g.rearRack)&&<g data-drawing-extra={k+'-rack'} stroke="#3b4958" strokeWidth="8" strokeLinecap="round" fill="none">
       <path d={`M${-w*.5} ${deck} h${w} M${-w*.45} ${deck} L0 4 L${w*.25} ${deck}`}/>
       <Line a={pt((front?-1:1)*w*.5,deck)} b={sub(front?p.crown:p.ttA,center)} c="#3b4958" w={6}/>
     </g>}
    </At>
  })}
 </g>
}
export const Bike=memo(function Bike({scene,layers,mode,uid='main',selected='',pick,crank,front:frontOverride,trial}:{scene:Scene,layers:Layers,mode:ViewMode,trial?:PreviewEdges,uid?:string,selected?:string,pick?:(key:string)=>void,crank?:number,front?:V}){
 const {s,doc}=scene,{p}=s,g=doc.design.g,k=doc.style
 const full=mode==='bike',ink=mode==='print'
 // A layout editor or a one-off export may explicitly include hidden gear.
 const gear=doc.design.loadout!=='bike'
 const bags=(full||ink)&&(layers.bags??gear),cargo=full&&(layers.bottles??gear)
 const collar=full&&layers.cockpit?seatCollar(scene):null
 const front=frontOverride||p.front
 const drive=full&&layers.drive&&g.bbPresent
 const ids=activeIds(doc.design,s).filter(k=>!k.startsWith('f')||layers.fork)
 const line='#607695'
 const measured=hasRearParts(scene)
 const crankSolution=crank==null?s:{...s,p:{...p,pedal:vec(crank,g.crank),pedalL:vec(crank+180,g.crank)}}
 const part=(key:string)=>pick?{onClick:(e:React.MouseEvent)=>{e.stopPropagation();pick(key)},className:'tubeSelectable','data-part':key}:{}
 const tube=(id:string)=>ids.includes(id)?<TubeSurface key={id} trial={trial?.[id]} t={s.tubes[id]} c={tubePaint(k,id)} id={uid+'-t-'+id} mark={k} selected={selected===id} onPick={pick} mode={mode}/>:null
 return <g data-bike-view={mode} fill="none" strokeLinejoin="round">
  {drive&&<g data-drawing-part="drive"><Drivetrain uid={uid} g={g} s={crankSolution} back/></g>}
  {layers.wheels&&(['rear','front'] as const).map(name=>{
    const isFront=name==='front',center=isFront?front:p.rear
    return <At key={name} p={center} {...part(name)}>
     {full?<Wheel front={isFront} g={g} style={k} uid={uid+'-'+name} brakes={layers.brakes}/>:<g>
      <Disc r={(isFront?g.frontDia:g.rearDia)/2} stroke={line} w={2}/>
      <Disc r={(isFront?g.frontBsd:g.rearBsd)/2} stroke={line} w={1.8} strokeDasharray="12 5"/>
      <Disc r={7} stroke={line} w={2}/></g>}
    </At>})}
  {full&&layers.frame&&layers.brakes&&<Brake scene={scene} front={front}/>}
  {drive&&<g data-drawing-part="rear-gears"><RearGears g={g} s={s}/></g>}
  {full&&layers.extras&&<Extras scene={scene} axle={front}/>}
  {layers.fork&&<g {...part('fork')}><Fork scene={scene} mode={mode} front={front} uid={uid} brake={full&&layers.brakes}/></g>}
  {full&&layers.fork&&layers.brakes&&<Brake scene={scene} front={front} isFront/>}
  {collar&&<g {...part('post')}><Saddle scene={scene} c={collar}/></g>}
  {layers.frame&&<>
   {(g.asymmetric||g.yokeSplit)&&!s.motion&&<g opacity=".55">{g.asymmetric&&tube('ssL')}{tube('csL')}</g>}
   {measured&&<g {...part('dropout')}><RearParts scene={scene} ink={ink}/></g>}
   {sideOrder(g,1,doc.design.extraTubes).slice(2).map(tube)}
   {!s.motion&&g.enableCSBridge&&<Disc data-drawing-part="cbr" p={p.bridgeCS} r={doc.design.tubes.cbr.h/2} fill={ink?'white':k.accent} stroke={ink?'#38475a':'none'} w={1.5}/>}
   {!s.motion&&g.enableSSBridge&&<Disc data-drawing-part="sbr" p={p.bridgeSS} r={doc.design.tubes.sbr.h/2} fill={ink?'white':k.accent} stroke={ink?'#38475a':'none'} w={1.5}/>}
   {layers.extras&&s.routes.map((r,i)=>r.spec.enabled&&<g key={i} data-fitting={i+1}><FittingDrawing p={r} ink={ink}/></g>)}
   {bags&&<BagArtwork scene={scene} ink={ink} cockpit={layers.cockpit}/>}
   {s.mounts.map((r,i)=>r.spec.enabled&&(layers.extras||cargo&&r.envelope)&&<MountDrawing key={i} plan={r} index={i} fittings={layers.extras} cargo={cargo} ink={ink}/>)}
   {!g.bbPresent&&g.footrestWidth>0&&<g data-drawing-part="footrest">
    <rect x={-g.footrestLength/2} y={-g.footrestDepth} width={g.footrestLength} height={g.footrestDepth} rx={Math.min(4,g.footrestDepth/3)} fill={ink?'white':k.accent} stroke={ink?line:'#142033'} strokeWidth={1.2}/>
    {full&&g.footrestDepth>=5&&<path d={`M${-g.footrestLength*.44} -2 h${g.footrestLength*.88}`} stroke="#77899c" strokeWidth={2} strokeDasharray="4 2"/>}
   </g>}
   {g.bbPresent&&<g {...part('bb')}>
    <Disc r={doc.design.tubes.bb.h/2} fill={ink?'#fff':tubePaint(k,'bb')} stroke={ink?line:shade(k.frame,-.34)} w={2.2}/>
    <Disc r={doc.design.tubes.bb.h/2-doc.design.tubes.bb.wall} stroke={ink?line:k.accent} w={2.4}/>
   </g>}
   {s.motion?<g {...part('linkage')}><LinkageArt scene={scene} ink={ink} uid={uid+'-link'}/></g>:measured?<g {...part('dropout')}><RearParts scene={scene} ink={ink} front/></g>:<At p={p.rear} {...part('dropout')}><RearHanger g={g} k={k} ink={ink}/></At>}
  </>}
  {collar&&layers.frame&&<g {...part('post')} data-drawing-only="post"><FrameCollar c={collar} uid={uid}/></g>}
  {full&&layers.cables&&<CableArt scene={scene} front={front} layers={layers}/>}
  {full&&layers.cockpit&&<g {...part('bar')}><Cockpit scene={scene} shift={drive} brakes={layers.brakes}/></g>}
  {drive&&<g {...part('drive')}><Drivetrain uid={uid} g={g} s={crankSolution}/></g>}
  {layers.center&&<g data-drawing-layer="center" stroke="#296eb1" opacity=".85" strokeWidth={1.6} strokeDasharray="20 5 3 5">
    {ids.map(id=><path key={id} d={linePath(s.tubes[id].stations.map(q=>q.p))}/>)}
    <path d={linePath([p.rear,front])}/><path d={linePath([p.steerTop,p.trail])}/>
    <path d={linePath([p.seatOrigin,p.saddle])}/>
    {[p.bb,p.rear,front,p.htTop,p.htBottom,p.ttA].map((v,i)=><At p={v} key={i}><path strokeDasharray="none" d="M-25 0h50M0 -25v50"/></At>)}
  </g>}
 </g>
})

