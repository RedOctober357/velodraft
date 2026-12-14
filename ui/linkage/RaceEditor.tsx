import React,{useState} from 'react'
import {ArrowLeftRight,ExternalLink} from 'lucide-react'
import {Button,Select,NumberBox,Hint} from '../Controls'
import {useV} from '../studio'
import {rpc} from '../bridge'
import {compact} from '../math'
import {races,raceByCode} from '../../research/pivots'
import {Bank,Extension,Joint,Size,bdims,stackColors,projectionLabel,ringSpan} from './plates'
import {useStudy} from './session'

type Direction='inside'|'outside'|'split'|''
const mm=(x:number)=>compact(x,3)+' mm'
function RingSketch({b,inside,outside}:{b:Size,inside:number,outside:number}){
 const scale=68/(b.width+inside+outside)
 const w=b.width*scale,left=inside*scale,right=outside*scale
 return <svg viewBox="0 0 220 81" role="img" aria-label={`Mirrored bearings. ${mm(inside)} toward center, ${mm(outside)} outward on each side.`}>
   <path d="M110 2V63 M4 36H216" stroke="#7c8fa6" strokeDasharray="3 3"/>
   {[-1,1].map(sign=><g key={sign} transform={`translate(${110+sign*24},36) scale(${sign},1)`}>
     {[-1,1].map(t=><g transform={`scale(1,${t})`} key={t}>
       <rect x={left} y="6" width={w} height="17" rx=".9" fill={stackColors.bearing}/>
       <rect x="0" y="6" width={left} height="6" fill={stackColors.projection}/>
       <rect x={left+w} y="6" width={right} height="6" fill={stackColors.projection}/>
     </g>)}
   </g>)}
   {['Non-drive','Center','Drive'].map((l,i)=><text x={i*60+50} key={l} y="75" textAnchor="middle" fontSize="10" fill="currentColor">{l}</text>)}
 </svg>
}
export function RaceEditor({q,update}:{q:Joint,update:(b:Bank)=>void}){
 const e=q.extension
 const {problem}=useV()
 const {r}=useStudy()
 const hole=r.hardware.rockers.flatMap(p=>p.holes).find(h=>h.id===q.id)
 const [open,show]=useState(false)
 const [code,setCode]=useState(e?q.code??'custom':'')
 const initial:Direction=e?e.inside===0?'outside':e.outside===0?'inside':'split':''
 const [dir,setDir]=useState<Direction>(initial)
 const [datum,measure]=useState(e?.inside??0)
 const [od,size]=useState(e?.diameter??0)
 const [extra,add]=useState(e?ringSpan(q)-q.bearing.width:0)
 const part=raceByCode.get(code)
 const b=part??q.bearing,total=part?part.span-part.width:extra
 const inside=dir==='inside'?total:dir==='split'?datum:0
 const outside=dir==='outside'?total:dir==='split'?total-datum:0
 const ext:Extension={inside,outside,diameter:od||null}
 const valid=!!code&&!!dir&&total>0&&b.width+total<=100&&inside>=0&&outside>=0&&
    inside<=50&&outside<=50&&(!od||(od>b.id&&od<b.od))
 const close=()=>{
   setCode(e?q.code??'custom':'')
   setDir(initial);measure(e?.inside??0);size(e?.diameter??0);add(e?ringSpan(q)-q.bearing.width:0);show(false)
 }
 const pick=(id:string)=>{
   setCode(id);setDir('');measure(0);size(0);add(0)
 }
 const apply=()=>{
   if(!valid)return
   update({bearing:part?.code??{...q.bearing},count:2,extension:ext})
   show(false)
 }
 if(!open)return <div className="rpRingStart">
   {e&&<>
     <b>Inner ring · {mm(ringSpan(q))} total</b>
     <small>{projectionLabel(e)}<br/>All in mm per side</small>
     <RingSketch b={q.bearing} inside={e.inside} outside={e.outside}/>
   </>}
   <button className="rpLink" onClick={()=>show(true)}><ArrowLeftRight size={13}/>{e?'Edit projection':'Extended inner race'}</button>
   {e&&e.inside!==e.outside&&<button className="rpLink" onClick={()=>update({extension:{...e,inside:e.outside,outside:e.inside}})}>Flip both bearings</button>}
   {e&&!q.code&&<button className="rpLink" onClick={()=>update({extension:null})}>Use flush inner rings</button>}
 </div>
 const x=hole?.stack
 const face=hole?.face
 const nextSpacers=x&&hole?x.spacer.map(n=>{
   const change=b.width-q.bearing.width
   const shift=face==='inside'?0:face==='outside'?-change:-change/2
   return x.join==='inboard'?n+shift+(e?.inside??0)-inside:n-shift-change+(e?.outside??0)-outside
 }):null
 return <div className="rpRingForm">
   <Select label="Extended bearing" value={code} set={pick}
     options={[[ '', 'Choose a part'],['custom','Measured · current body'],...races.map(p=>[p.code,p.code+' · '+bdims(p)+'/'+p.span] as const)]}/>
   {part&&<>
     <button className="rpLink" title={part.source} onClick={()=>void rpc('openBearingSource',{url:part.source}).catch(problem)}>Enduro · {part.part}<ExternalLink size={12}/></button>
     <small>Seat width {mm(b.width)} · span {mm(part.span)}<br/>{compact(part.gramsEach,2)} g per bearing</small>
     {!part.innerConfirmed&&<Hint warning>Confirm which ring projects on this part. Fit stays on hold until you use measured dimensions.</Hint>}
   </>}
   {code==='custom'&&<>
     <small>Body {bdims(q.bearing)} mm. Enter the difference between the inner and outer ring widths.</small>
     <NumberBox label="Extra width" min={0} max={Math.min(100-q.bearing.width,100)} v={extra} step={.1} digits={3} set={n=>{add(n);measure(Math.min(datum,n))}}/>
   </>}
   {total>0&&<>
     <Select label="Projection on each side" value={dir} set={v=>{setDir(v as Direction);if(v==='split')measure(total/2)}}
       options={[['','Check orientation'],['inside','Toward bike center'],['outside','Away from bike center'],['split','Both faces · set split']]}/>
     {dir==='split'&&<NumberBox label="Toward center" min={0} max={total} digits={3} step={.1} v={datum} set={measure}/>}
     {dir&&inside>=0&&outside>=0&&<>
       <RingSketch b={b} inside={inside} outside={outside}/>
       <small>{mm(inside)} toward center · {mm(outside)} out</small>
       <NumberBox label="Projecting OD" min={0} max={b.od} digits={3} step={.1} v={od} set={size}/>
       {!od?<small>0 means unmeasured. Check the shoulder clearance.</small>:
         !(od>b.id&&od<b.od)&&<Hint warning>Enter an OD above {mm(b.id)} and below {mm(b.od)}.</Hint>}
       {nextSpacers&&<div className="rpRingTrial"><b>Trial spacers · mm</b>
        {nextSpacers.map((n,i)=><span key={i} className={n< -1e-7?'flagged':''}>{i?'Non-drive':'Drive'} <b>{compact(Math.abs(n),3)}{n< -1e-7?' overlap':''}</b></span>)}</div>}
     </>}
   </>}
   <small>One bearing per side, mirrored. Check the part in hand. The frame survey does not specify this orientation.</small>
   <div className="rpSpread"><Button onClick={close}>Cancel</Button><Button kind="dark" disabled={!valid} onClick={apply}>Use at {q.id}</Button></div>
 </div>
}
