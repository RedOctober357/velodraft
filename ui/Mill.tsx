import {HeldEnd} from './Rim'
import React,{useState} from 'react'
import {ArrowUpRight,ArrowDownRight,ArrowRight,ChevronRight,RotateCw,RotateCcw,MoveHorizontal,TriangleAlert,Check,Info,CircleCheck,Eye,Settings2,ArrowRightLeft,ArrowUp,ChevronDown} from 'lucide-react'
import {Pattern,Setup,TubeModel,Scene,profile,Tube,V,shortName} from './types'
import {useV} from './studio'
import {Hint,Button,IconButton,Segment,Metric,Stat} from './Controls'
import {pt,polar,fmt,signed,compact,cos,sin,linePath,clock,mid,rad,times,off} from './math'
import {hasCutter,sawSize,sawRange,sawNote,receive,turnWords,swapInstruction,tiltWords,angleLabel,angleValue,receiverOffset,tipAngle,stripeWord,doubleWord,faceCue,clockAt,passName,materialToAxis,opposite,ang,sideWord,CutView,finishedLength,validBlank} from './shop'

const blue='#2066da',orange='#d55c19',metal='#394f68'
export function ClockFace({pat:p,setup:s,tip=false}:{pat:Pattern,setup:Setup,tip?:boolean}){
 const c=pt(70,69),at=(angle:number,r:number)=>polar(c,angle-90,r)
 const ray=(a:number,r1:number,r2:number,col:string,sw=2.3)=>{const v=at(a,r1),w=at(a,r2);return <line x1={v.x} y1={v.y} x2={w.x} y2={w.y} stroke={col} strokeWidth={sw} strokeLinecap="round"/>}
 const label=(a:number,r:number,text:string,col=metal)=>{let p=at(a,r);return <text x={p.x} y={p.y+3.5} textAnchor="middle" fontSize={11} fill={col} fontWeight="600">{text}</text>}
 const longest=tipAngle(p,s)
 return <svg viewBox="0 0 140 140" className="clockface" aria-label={`Single stripe at ${clock(s.stripe)}, double stripe at ${clock(s.drive)}`}>
  <circle cx="70" cy="69" r="49" fill="#f6f9fe" stroke="#dbe4ed"/>
  {times(12).map(i=><g key={i}>{ray(i*30,i%3===0?42:45,48,'#8ea0b5',i%3===0?1.7:1)}{i%3===0&&label(i*30,60,''+(i||12))}</g>)}
  <g transform={`rotate(${s.stripe},70,69)`}>
   <ellipse cx="70" cy="69" rx={34*p.breadth/Math.max(p.height,p.breadth)} ry={34*p.height/Math.max(p.height,p.breadth)} fill="#e8eff7" stroke="#a0b1c3" strokeWidth="1.5"/>
   <ellipse cx="70" cy="69" rx={29*p.breadth/Math.max(p.height,p.breadth)} ry={29*p.height/Math.max(p.height,p.breadth)} fill="white" stroke="#c4d0df" strokeWidth="1"/>
  </g>
  <text x="70" y="73" textAnchor="middle" fontWeight={690} fontSize={14} fill={metal}>{p.end}</text>
  {ray(s.stripe,20,48,blue,4.3)}
  {[-5,5].map(v=><g key={v}>{ray(s.drive+v,20,48,orange,3.3)}</g>)}
  {tip&&!p.issue&&<path d={linePath([at(longest,18),at(longest-17,11),at(longest+17,11)],true)} fill="#1b3146"/>}
 </svg>
}
export function Spindle({pat:p,setup:s}:{pat:Pattern,setup:Setup}){
 const tilt=(s.rise?-1:1)*s.tilt,level=Math.abs(tilt)<.005
 const end=opposite(p.end),sign=s.rise?-1:1
 const l=Math.max(112,Math.min(202,114/Math.max(.05,Math.abs(sin(tilt)))))
 const spread=sin(tilt)*l
 const x0=44,y0=99-spread*.46
 const x1=x0+cos(tilt)*l,y1=y0+spread
 const flagX=Math.min(260,Math.max(100,x1+7)),flagY=Math.min(179,Math.max(21,y1+sign*5))
 const tubeLength=l-9
 const arrow=pt(x1+4*cos(tilt),y1+4*sin(tilt))
 const arc=times(25).map(i=>polar(pt(x0,y0),42,tilt*i/24))
 return <svg viewBox="0 0 294 202" className="mill-art" aria-label={`Vertical spindle at ${p.end} on left. ${tiltWords(s)} to right.`}>
  <g transform={`translate(${x0} 0)`}>
    <rect x="-20" y="6" width="40" height="15" fill="#2f465e" rx="2"/>
    <rect x="-11" y="21" width="22" height="10" fill="#8193a8"/>
    <rect x="-6" y="31" width="12" height={Math.max(1,y0-58)} fill="#61778d"/>
    <rect x="-15" y={y0-28} width="30" height="54" rx="1" fill="#dae2eb" stroke={metal} strokeWidth="1.1"/>
    <path d={times(4).map(i=>`M-15 ${y0+23-i*13}l30 -10`).join(' ')} stroke="#879aaf" strokeWidth={3}/>
    <path d={`M-15 ${y0+25}l6 4v-4l6 4v-4l6 4v-4l6 4v-4l6 4v-4`} fill={metal}/>
    <path d="M0 2V197" stroke="#8c9bae" strokeDasharray="6 3 1 3"/>
  </g>
  <line x1={x0} x2={284} y1={y0} y2={y0} stroke="#8d9ba9" strokeDasharray="5 4"/>
  {!level&&<path d={linePath([pt(x0,y0),...arc],true)} fill="#fce8d7" stroke="#d37837" strokeWidth="1.2"/>}
  <g transform={`translate(${x0},${y0}) rotate(${tilt})`}>
   <path d={`M8 -10H${tubeLength}v20H8Q23 0 8 -10Z`} fill="#cee2ff" stroke={blue} strokeWidth={1.35}/>
   <path d={`M19 0H${l+3}`} stroke={blue} strokeWidth={1.25} strokeDasharray="7 2 1 2"/>
   <rect x={l*.45} y="-7" width={l*.21} height="24" rx="2" fill="#60778e" stroke="#324b65"/>
   <rect x={l*.45-6} y="17" width={l*.21+12} height="5" rx="1.5" fill="#324b65"/>
   {[0,1].map(i=><circle key={i} cx={l*.45+8+i*(l*.21-16)} cy={5} r="2.7" stroke="#4d6379" fill="#d4e0ed"/>)}
   <path d={`M${l*.69} -18H${l-6}m-7 -5l7 5 -7 5`} fill="none" stroke={blue} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
  </g>
  <circle cx={x0} cy={y0} r={3} fill="white" stroke={metal} strokeWidth={1.5}/>
  <g fontSize={11} fontWeight={640}><rect x={flagX} y={flagY-12} width="23" height="23" rx="5" fill="#2066da"/>
  <text x={flagX+11.5} y={flagY+3.6} fill="white" textAnchor="middle">{end}</text>
  <text x={x0-24} y={y0+4} textAnchor="end" fill="#21374d">{p.end}</text></g>
  <text x="73" y="16" fontSize="10.7" fontWeight="550" fill="#667991">Vertical spindle</text>
  <text x="65" y="192" fontSize="10.7" fill="#667991">{s.shaped?'Local section shown':'Operator view'} · schematic</text>
 </svg>
}
export function StripeKey({s}:{s?:Setup}){
 return <div className="stripekey">
  <span><i className="stripe single"/>Single {s?<b>{clock(s.stripe)}</b>:<b>Top</b>}</span>
  <span><i className="stripe double"/>Double {s?<b>{clock(s.drive)}</b>:<b>Drive</b>}</span>
 </div>
}



export function ProfileOnly({p,s}:{p:Pattern,s:Setup}){
 const v=useV()
 const view=()=>{
    v.go('Notching');v.setNotch(p.id);v.setEnd(p.end);v.setSub('find-notch/wrap')
 }
 return <div className="profileOnly">
  <b>Profile cut only</b>
  {sawRange(s)&&<span>{sawRange(s)}</span>}
  <Hint warning>{sawNote(p,s)||'No matching round cutter for this profile.'}</Hint>
  <span>Compare the finished outline with the installed marks and actual receiver. Check on an offcut.</span>
  <Button icon={Eye} onClick={view}>Review outline at {p.end}</Button>
 </div>
}
function SetupCard({p,pass,setPass}:{p:Pattern,pass:number,setPass:(n:number)=>void}){
 const v=useV(),shop=v.prefs.shop,off=shop.angle==='off'
 const s=p.setups[pass]||p.setups[0],other=opposite(p.end)
 const Icon=Math.abs(s.tilt)<.005?ArrowRight:s.rise?ArrowUpRight:ArrowDownRight
 const swap=()=>v.setShop({angle:off?'included':'off'})
 if(p.issue)return <HeldEnd p={p}/>
 return <section className="shopcard setupCard">
  <div className="setupTitle"><b className="endkey">{p.end}</b><h3>{receive(s.receiver)}{pass?' relief':''}</h3><span className="grow"/>
   {p.setups.length>1&&<Segment value={String(pass)} onChange={n=>setPass(+n)} label="Cutter pass" options={p.setups.map((s,i)=>[String(i),i?'Relief':'1st pass'] as const)}/>}
   {p.setups.length===1&&<span className="badge">End {p.end} · 1 pass</span>}
  </div>
  {!hasCutter(p,s)?<ProfileOnly p={p} s={s}/>:<>
  <div className="angleline sawAngle">
   <button type="button" className="angleMain" onClick={swap} title="Switch angle reference">
    <b>{angleValue(s,off)}</b>
    <span>{p.trial?.diameter?'Effective · ':''}{angleLabel(off)} <small>{angleValue(s,!off)} {angleLabel(!off)}</small></span>
   </button>
   <span className={'updown '+(Math.abs(s.tilt)<.005?'level':s.rise?'rise':'fall')}><Icon size={19}/>{tiltWords(s)}</span>
   <div className="sawBar"><span>Hole saw</span><b>{sawSize(p,s)}</b>{sawRange(s)&&<span>{sawRange(s)}</span>}</div>
  </div>
  <div className="millview">
   <Spindle pat={p} setup={s}/>
   <div className="clockPanel">
    <b>Look into {p.end}</b><ClockFace pat={p} setup={s} tip/>
    <StripeKey s={s}/>
   </div>
  </div>
  <div className="axes">
   <div><span>Single stripe</span><b>{ang(s.stripe,2)}°</b><strong className="faceCue">{faceCue(s.stripe)}</strong></div>
   <div><span>Double stripe</span><b>{ang(s.drive,2)}°</b><strong className="faceCue pair">{faceCue(s.drive)}</strong></div>
   <div><span>Long tip ▴</span><b>{p.issue?'—':clock(tipAngle(p,s))}</b><strong className="faceCue">{p.issue?'Hold':faceCue(tipAngle(p,s))}</strong></div>
  </div>
  <div className="carddetail">
   {p.trial?.diameter&&<span>Midpoint <b>{fmt(p.trial.midpoint,2)} mm</b></span>}
   <span>{receiverOffset(s)}</span>
   <span>{materialToAxis(p,s,'joint')}</span>
  </div>
  {!p.issue&&(s.shaped||p.approximation)&&<div className="notice"><TriangleAlert size={14}/><span>{sawNote(p,s)} {p.approximation?'Local section estimate. Verify on the actual part.':'Check the wrap.'}</span></div>}
  {p.setups.length>1&&p.setups.every(r=>hasCutter(p,r))&&<div className="passNote"><ArrowRightLeft size={14}/>{!pass?<>Two cuts at {p.end}. Check the {receive(p.setups[1].receiver).toLowerCase()} relief next.</>:<>Same end. Roll {turnWords(s.stripe-p.setups[0].stripe)} from the first pass.</>}</div>}
  </>}
 </section>
}
function ReferenceStock({cut}:{cut:CutView}){
 const {pats,tube}=cut,v=useV(),t=profile(v.doc.design,tube.id)
 const a=pats.find(p=>p.end==='A'),b=pats.find(p=>p.end==='B')
 const bent=!!tube.bends.length
 const name=(p:Pattern|undefined,first:boolean)=>p?receive(p.into):first?'Dropout':tube.id==='st'?'Seat cluster':'Open'
 const from=(p:Pattern|undefined,first:boolean)=><div className="stockend"><b>{first?'A':'B'}</b><span>{name(p,first)}</span></div>
 const ok=validBlank(tube,pats)
 return <div className="shopcard stockcard">
  <div className="stockstory"><div className="stockCopy">
   <h3>Mark before cutting</h3>
   <span>One line on the {stripeWord(tube.id)} face.</span>
   <span>Two lines toward the {doubleWord(tube.id)} side.</span>
  </div>
  <div className="stockArt">
    {from(a,true)}
    <div className="stocktube"><span>Single · {stripeWord(tube.id)}</span><div className="upper"/><div className="doublemark"/><span>Double · {doubleWord(tube.id)}</span></div>
    {from(b,false)}
  </div>
  <div className="trimReads">
   <Metric name={bent?'Developed tip to tip':'Longest tip to tip'} value={ok?finishedLength(tube,pats):'—'} digits={2}/>
   {tube.form_ok?<span>{fmt(tube.length,2)} mm {bent?'developed':'joint to joint'}</span>:<span>Check bend positions</span>}
  </div>
  </div>
  <div className="swaptext"><ArrowRightLeft size={16}/><span>{swapInstruction(pats,bent)}</span></div>
 </div>
}
export function Mill({cut}:{cut:CutView}){
 const [pass,show]=useState<Record<string,number>>({})
 const {tube,pats}=cut
 const axial=pats.map(p=>p.setups[pass[p.end]||0]||p.setups[0])
 const distance=tube.length-axial.reduce((total,s)=>total+s.along,0)
 return <>
  <ReferenceStock cut={cut}/>
  <div className={'cutpair'+(pats.length===1?' solo':'')}>
   {pats.map(p=><SetupCard key={p.end} p={p} pass={pass[p.end]&&pass[p.end]<p.setups.length?pass[p.end]:0} setPass={i=>show({...pass,[p.end]:i})}/>)}
  </div>
  <div className="shopcard axisNote"><Eye size={17}/>{pats.some(p=>p.issue)?<span>Resolve the hold first. Use the mill setup on the revised sheet to orient the tube.</span>:pats.some(p=>p.setups.some(s=>!hasCutter(p,s)))?<span>No spindle setting is supplied for a profile cut. Check against the finished outline.</span>:<span>Look from the cutter into the end being notched. The clock runs clockwise from 12. Align <b>both</b> stripes before each pass.</span>}
  {pats.every(p=>!p.issue&&p.setups.every(s=>hasCutter(p,s)))&&pats.length===2&&!tube.bends.length&&<div className="axisRead">Spindle axes <b>{fmt(distance,2)} mm</b></div>}</div>
 </>
}

