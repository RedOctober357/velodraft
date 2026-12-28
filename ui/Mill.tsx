import {SheetPreview} from './print/svg'
import {spindleDrawing} from './print/spindle'
import {patternCross,crossLoop,formed} from './sections'
import {stripePosition,finishedTips,tipLabels} from './sawProjection'
import {markingCard} from './fork/marks'
import {useSchedule} from './Bends'
import {endNames} from './stock'
import './mill.css'
import {HeldEnd} from './Rim'
import React,{useState} from 'react'
import {ArrowUpRight,ArrowDownRight,ArrowRight,ChevronRight,RotateCw,RotateCcw,MoveHorizontal,TriangleAlert,Check,Info,CircleCheck,Eye,Settings2,ArrowRightLeft,ArrowUp,ChevronDown} from 'lucide-react'
import {Pattern,Setup,TubeModel,Scene,profile,Tube,V,shortName} from './types'
import {useV} from './studio'
import {Hint,Button,IconButton,Segment,Metric,Stat} from './Controls'
import {pt,polar,fmtU,signed,compact,cos,sin,linePath,clock,mid,rad,times,off} from './math'
import {hasCutter,sawSize,sawRange,sawNote,receive,turnWords,swapInstruction,tiltWords,angleLabel,angleValue,receiverOffset,tipAngle,stripeWord,doubleWord,faceCue,clockAt,passCode,passReceiver,passName,materialToAxis,opposite,ang,sideWord,CutView,finishedLength,validBlank} from './shop'

const blue='#2066da',orange='#d55c19',metal='#394f68'
export function ClockFace({pat:p,setup:s,tip=false,faces=false}:{pat:Pattern,setup:Setup,tip?:boolean,faces?:boolean}){
 const c=pt(70,69),at=(angle:number,r:number)=>polar(c,angle-90,r)
 const ray=(a:number,r1:number,r2:number,col:string,sw=2.3)=>{const v=at(a,r1),w=at(a,r2);return <line x1={v.x} y1={v.y} x2={w.x} y2={w.y} stroke={col} strokeWidth={sw} strokeLinecap="round"/>}
 const label=(a:number,r:number,text:string,col=metal)=>{let p=at(a,r);return <text x={p.x} y={p.y+3.5} textAnchor="middle" fontSize={11} fill={col} fontWeight="600">{text}</text>}
 const tips=finishedTips(p,s)
 const cross=patternCross(p),scale=(formed(cross)?32:34)/Math.max(cross.h,cross.w)
 const rim=(k:number)=>linePath(crossLoop(cross).map(([h,w])=>pt(70+w*scale*k*2,69-h*scale*k*2)),true)
 return <svg viewBox={faces?"-16 -3 172 146":"0 0 140 140"} className="clockface" aria-label={`Single stripe at ${clock(s.stripe)}, double stripe at ${clock(s.drive)}`}>
  <circle cx="70" cy="69" r="49" fill="#f6f9fe" stroke="#dbe4ed"/>
  {times(12).map(i=><g key={i}>{ray(i*30,i%3===0?42:45,48,'#8ea0b5',i%3===0?1.7:1)}{i%3===0&&label(i*30,faces?(i%6?68:61):60,faces?['Top','You','Table','Away'][i/3]:''+(i||12))}</g>)}
  <g transform={`rotate(${s.stripe},70,69)`}>
   <path d={rim(1)} fill="#e8eff7" stroke="#a0b1c3" strokeWidth="1.5"/>
   <path d={rim(.85)} fill="white" stroke="#c4d0df" strokeWidth="1"/>
  </g>
  <text x="70" y="73" textAnchor="middle" fontWeight={690} fontSize={14} fill={metal}>{p.end}</text>
  {ray(s.stripe,20,48,blue,4.3)}
  {[-5,5].map(v=><g key={v}>{ray(s.drive+v,20,48,orange,3.3)}</g>)}
  {tip&&!p.issue&&tips.map(a=><path key={a} d={linePath([at(a,18),at(a-17,11),at(a+17,11)],true)} fill="#1b3146"/>)}
 </svg>
}
export function Spindle({pat:p,setup:s}:{pat:Pattern,setup:Setup}){
 const [clear,hide]=useState(false)
 const q=React.useMemo(()=>spindleDrawing(p,s,true,clear),[p,s,clear])
 return <button className="mill-art" type="button" aria-pressed={clear} onClick={()=>hide(!clear)} aria-label={clear?'Show hole saw':'Hide hole saw'} title="Click to show or hide the saw">
   <SheetPreview sheet={q}/>
 </button>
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
  {sawRange(s)&&<span>{sawRange(s,v.prefs.unit,v.prefs.digits)}</span>}
  <Hint warning>{sawNote(p,s,false,v.prefs.unit,v.prefs.digits)||'No matching round cutter for this profile.'}</Hint>
  <span>Compare the finished outline with the installed marks and actual receiver. Check on an offcut.</span>
  <Button icon={Eye} onClick={view}>Review outline at {p.end}</Button>
 </div>
}
function SetupCard({p,pass,setPass}:{p:Pattern,pass:number,setPass:(n:number)=>void}){
 const v=useV(),{shop,unit,digits}=v.prefs,off=shop.angle==='off'
 const s=p.setups[pass]||p.setups[0],other=opposite(p.end)
 const [useClock,clockMode]=useState(false)
 const tips=finishedTips(p,s)
 const ends=endNames(v.data,p.id),free=ends[p.end==='A'?1:0]
 const level=Math.abs(s.tilt)<.005
 const Icon=Math.abs(s.tilt)<.005?ArrowRight:s.rise?ArrowUpRight:ArrowDownRight
 const swap=()=>v.setShop({angle:off?'included':'off'})
 if(p.issue)return <HeldEnd p={p}/>
 return <section className="shopcard setupCard" data-feedback-setup={p.end}>
  <div className="setupTitle"><b className="endkey">{passCode(p,pass)}</b><h3>{passReceiver(p,pass)}</h3><span className="grow"/>
   {p.setups.length>1&&<Segment value={String(pass)} onChange={n=>setPass(+n)} label="Cutter pass" options={p.setups.map((s,i)=>[String(i),passCode(p,i)+' · '+passReceiver(p,i)] as const)}/>}
   {p.setups.length===1&&<span className="badge">End {p.end} · 1 pass</span>}
  </div>
  {!hasCutter(p,s)?<ProfileOnly p={p} s={s}/>:<>
  <div className="angleline sawAngle">
   <button type="button" className="angleMain" onClick={swap} title="Switch angle reference">
    <b>{angleValue(s,off)}</b>
    <span>{p.trial?.diameter?'Effective · ':''}{angleLabel(off)} <small>{angleValue(s,!off)} {angleLabel(!off)}</small></span>
   </button>
   <span className={'updown '+(Math.abs(s.tilt)<.005?'level':s.rise?'rise':'fall')}><Icon size={19}/>{tiltWords(s)}</span>
   <div className="sawBar"><span>Hole saw</span><b>{sawSize(p,s)}</b>{sawRange(s)&&<span>{sawRange(s,unit,digits)}</span>}</div>
   <div className="stockDirection"><b>{p.end} · {ends[p.end==='A'?0:1]} at saw</b><ArrowRight size={14}/><span>{other} · {free} {level?'level':(s.rise?'up ':'down ')+angleValue(s,true)}</span></div>
  </div>
  <div className="millview">
   <Spindle pat={p} setup={s}/>
   <div className="clockPanel">
    <b>From {p.end} toward {other}</b><ClockFace pat={p} setup={s} tip faces={!useClock}/>
    <button type="button" className="viewClock" onClick={()=>clockMode(!useClock)}>{useClock?'Show faces':'Show clock'}</button>
   </div>
  </div>
  <div className="axes operatorMarks">
   {([['Single stripe',s.stripe,'single'],['Double stripe',s.drive,'double'],[tips.length>1?'Long tips':'Long tip',tipAngle(p,s),'lip']] as const).map(([name,deg,key])=>
    <div key={key}><span><i className={'stripe '+key}/>{name}</span><strong>{key==='lip'?tipLabels(tips):stripePosition(deg)}</strong>{useClock&&<b>{key==='lip'?tips.map(a=>clock(a)).join(' / '):clock(deg)+' · '+ang(deg,2)+'°'}</b>}</div>)}
  </div>
  <div className="carddetail">
   {p.trial?.diameter&&<span>Midpoint <b>{fmtU(p.trial.midpoint,unit,digits)} {unit}</b></span>}
   <span>{receiverOffset(s,unit,digits)}</span>
   <span>{materialToAxis(p,s,'joint',unit,digits)}</span>
  </div>
  {!p.issue&&(s.shaped||p.approximation)&&<div className="notice"><TriangleAlert size={14}/><span>{sawNote(p,s,false,unit,digits)} {p.approximation?'Local section estimate. Verify on the actual part.':'Check the wrap.'}</span></div>}
  {p.setups.length>1&&p.setups.every(r=>hasCutter(p,r))&&<div className="passNote"><ArrowRightLeft size={14}/>{!pass?<>Next at this end · {passCode(p,1)} · {passReceiver(p,1)}.</>:<>Same end. Roll {turnWords(s.stripe-p.setups[0].stripe)} from {passCode(p,0)}.</>}</div>}
  </>}
 </section>
}
function ForkReference({cut}:{cut:CutView}){
 const v=useV(),id=cut.tube.id,run=useSchedule()[id],bent=!!cut.tube.bends.length
 return <div className="shopcard stockcard">
   <div className="forkRefs">
    <div><h3>Mark on the jig</h3>
      <p>Steerer vertical. Up is toward the stem, rear faces the frame. Drive is the rider’s right.</p>
      <p>Hold the named end nearest you with the single on top to check the pair. Use the cards below for mill settings.{v.prefs.unit==='in'&&' Jig drawing in mm.'}</p>
    </div>
    <SheetPreview className="fbMark" sheet={markingCard(v.data,id,run)}/>
   </div>
   <div className="swaptext"><ArrowRightLeft size={16}/><span>{swapInstruction(cut.pats,bent)}</span></div>
 </div>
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
   {tube.form_ok?<span>{fmtU(tube.length,v.prefs.unit,v.prefs.digits)} {v.prefs.unit} {bent?'developed':'joint to joint'}</span>:<span>Check bend positions</span>}
  </div>
  </div>
  <div className="swaptext"><ArrowRightLeft size={16}/><span>{swapInstruction(pats,bent)}</span></div>
 </div>
}
export function Mill({cut}:{cut:CutView}){
 const {unit,digits}=useV().prefs
 const [pass,show]=useState<Record<string,number>>({})
 const {tube,pats}=cut
 const axial=pats.map(p=>p.setups[pass[p.end]||0]||p.setups[0])
 const distance=tube.length-axial.reduce((total,s)=>total+s.along,0)
 return <>
  {tube.id.startsWith('f')?<ForkReference cut={cut}/>:<ReferenceStock cut={cut}/>}
  <div className={'cutpair'+(pats.length===1?' solo':'')}>
   {pats.map(p=><SetupCard key={p.end} p={p} pass={pass[p.end]&&pass[p.end]<p.setups.length?pass[p.end]:0} setPass={i=>show({...pass,[p.end]:i})}/>)}
  </div>
  <div className="shopcard axisNote"><Eye size={17}/>{pats.some(p=>p.issue)?<span>Resolve the hold first. Use the mill setup on the revised sheet to orient the tube.</span>:pats.some(p=>p.setups.some(s=>!hasCutter(p,s)))?<span>No spindle setting is supplied for a profile cut. Check against the finished outline.</span>:<span><b>Stand facing the mill.</b> The saw is on your left. Dashed stripes face away from you. Click the drawing to hide the saw.</span>}
  {pats.every(p=>!p.issue&&p.setups.every(s=>hasCutter(p,s)))&&pats.length===2&&!tube.bends.length&&<div className="axisRead">Spindle axes <b>{fmtU(distance,unit,digits)} {unit}</b></div>}</div>
 </>
}

