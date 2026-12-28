import React,{useMemo,useState} from 'react'
import {Copy,Printer,ScanLine,ArrowRightLeft,ZoomIn,ZoomOut,Maximize2,MoveHorizontal,Eye,AlertTriangle,ChevronDown,ChevronRight,Check,RotateCcw} from 'lucide-react'
import {Button,Hint,Metric,NumberBox,Segment,Section,Select,Stat,Switch,IconButton} from './Controls'
import {useV} from './studio'
import {bladeRib,CutView,angleLabel,passName,receive,stripeWord,doubleWord,opposite,tipAngle,ang,finishedLength} from './shop'
import {fmt,fmtU,clamp,clock} from './math'
import {continuous} from './print/sleeve'
import {Development} from './fullWrap'
import {fullDrawing} from './print/fullWrap'
import {registration} from './print/registration'
import {wrapDrawing} from './print/wraps'
import {atEnd,wrapIssue,wrapLand} from './endStock'
import {SheetPreview} from './print/svg'
import {shortName} from './types'
export function WrapControls({cut}:{cut:CutView}){
 const {prefs}=useV(),p=cut.selected,land=wrapLand(p),issue=wrapIssue(p),back=p.hi+land
 return <>
  <Section name={'End '+p.end+' · '+receive(p.into)}>
   <Stat label={p.cone?'Wrap at joint':'Circumference'} n={p.width} d={2}/>
   {!!p.cone&&!issue&&<><Stat label="Back diameter" n={atEnd(p,back).h} d={2}/><Hint>This tube is tapered. The curved paper sector follows its changing diameter. Measure placement along the tube axis.</Hint></>}
   <Stat label="Notch depth" n={p.issue?'—':p.hi-p.lo} d={2}/>
   {continuous(cut.pats,cut.tube)?<Stat label="One piece · tip length" n={finishedLength(cut.tube,cut.pats)} d={2}/>:<><Stat label={back<0?'Back beyond joint':'Back from joint'} n={issue?'—':Math.abs(back)} d={2}/>
   <Stat label="Back from tip" n={issue?'—':back-p.lo} d={2}/></>}
   {!issue&&land<36.999&&<Hint>Back shortened to {fmtU(land,prefs.unit,prefs.digits)} {prefs.unit} of grip to stay before the next bend or profile change.</Hint>}
   {!issue&&p.approximation&&<Hint warning>Changing oval. The paper outline is approximate. The 3D guide follows both dimensions.</Hint>}
   {issue?<Hint warning>{issue}</Hint>:<Hint>Keep the printed side out. {p.id.startsWith('fb')?'Align both blue edges at the single stripe. '+bladeRib(p.end):`Align both blue edges at the single ${stripeWord(p.id)} stripe and match the double mark to ${doubleWord(p.id)}.`}</Hint>}
  </Section>
  <Section name="Print check">
   <div className="rig"><Printer size={18}/><div><b>{prefs.print.paper} · actual size</b><small>Disable Fit, Scale to fit and Shrink</small></div></div>
   <div className="rig"><MoveHorizontal size={18}/><div><b>Measure the 100 mm line</b><small>Then verify the tube circumference</small></div></div>
   <div className="rig"><ScanLine size={18}/><div><b>Match, tape & trace</b><small>Keep the shaded material</small></div></div>
  </Section>
 </>
}
export function FullWrapControls({d}:{d:Development}){
 const {prefs}=useV()
 return <>
  <Section name="One continuous strip">
    <Stat label="End A" n={d.start.name} u=""/>
    <Stat label="End B" n={d.finish.name} u=""/>
    <Stat label="Tip to tip" n={d.span} d={2}/>
    <Stat label="Circumference" n={d.circ} d={2}/>
    <Stat label="Paper seam · from A" n={clock(d.seam)} u=""/>
    <Hint>Look into A with the single stripe at 12. The paper seam {d.offset<.001?'meets that stripe.':'moves away from the fitting centers. Both stripes stay fixed.'}</Hint>
    {d.local&&<Hint warning>One or both contours use a local section estimate. Verify on scrap.</Hint>}
  </Section>
  <Section name="Print check">
    <div className="rig"><Printer size={18}/><div><b>{prefs.print.paper} · actual size</b><small>Match the crosses before trimming the outline. Keep the print facing out.</small></div></div>
    <div className="rig"><MoveHorizontal size={18}/><div><b>Check the assembled length</b><small>Measure the 100 mm test line on every page and both tips after taping.</small></div></div>
  </Section>
 </>
}
export function Wrap({cut,dev}:{cut:CutView,dev:Development|null}){
 const {doc,prefs:{unit,digits}}=useV(),{pats,tube,selected:p}=cut
 const [factor,zoom]=useState(1)
 const [id,set]=useState('')
 const selected=dev?.marks.find(p=>p.name===id)??dev?.marks.find(p=>Math.abs(Math.sin(p.cw*Math.PI/180))>.1)??dev?.marks[0]
 const good=pats.filter(p=>!wrapIssue(p))
 const art=useMemo(()=>{
   if(!dev)return good.length?wrapDrawing(pats,tube,37,doc.name+' · '+shortName(p.id)):null
   const q=fullDrawing(dev,doc.name)
   if(selected){
     const x=(q.w-dev.span)/2+selected.x,y=11+selected.y
     q.circle(x,y,8.2,.95,'#2563eb','',[2.7,.9])
   }
   return q
 },[pats,tube,dev,doc.name,selected])
 if(!art||!dev&&wrapIssue(p))return <Hint warning>End {p.end} excluded. {wrapIssue(p)}</Hint>
 return <>
   <div className={'shopcard flatwrap'+(dev?' longwrap':'')}>
    <div className="runTitle"><h3>{dev?'Full-length wrap':good.length===1?'Paper template · End '+good[0].end+' only':continuous(pats,tube)?'One-piece template':'Paper template'}</h3><span>Print 1:1 · screen preview to fit{unit==='in'&&' · Drawing in mm'}</span><span className="grow"/>
    <IconButton title="Zoom in on wrap" icon={ZoomIn} onClick={()=>zoom(clamp(factor+.3,1,3.5))}/>
    <IconButton title="Zoom out of wrap" icon={ZoomOut} onClick={()=>zoom(clamp(factor-.3,1,3.5))}/>
    <IconButton title="Fit both wraps" icon={Maximize2} onClick={()=>zoom(1)}/></div>
    <div className="wrapscroll">
     <div style={{width:(factor*100)+'%',height:(factor*100)+'%'}}><SheetPreview sheet={art}/></div>
    </div>
   </div>
   {pats.filter(wrapIssue).map(q=><Hint key={q.end} warning>End {q.end} excluded. {wrapIssue(q)}</Hint>)}
   {dev?<FullKey d={dev} active={selected?.name} pick={set}/>:<div className="shopcard axisNote"><ArrowRightLeft size={17}/><span>Cut along the contour. The numbered end on the paper must point toward the matching joint on the bike.</span>
    {good.length===2&&<div className="axisRead">Finished tip to tip <b>{fmtU(finishedLength(tube,pats),unit,digits)} {unit}</b></div>}</div>}
 </>
}
function FullKey({d,active,pick}:{d:Development,active?:string,pick:(n:string)=>void}){
 const {unit,digits}=useV().prefs,length=(n:number)=>fmtU(n,unit,digits)
 const reg=registration(d,d.marks.find(m=>m.name===active))
 return <div className="shopcard fullKey">
   <div className="fullEnds"><strong>A · {d.start.name}</strong><span/><b>{length(d.span)} {unit}</b><span/><strong>{d.finish.name} · B</strong></div>
   <div className="fullClocks"><SheetPreview sheet={reg}/></div>
   {d.omitted.length>0&&<Hint warning>Held centers are excluded. {d.omitted.join(' ')}</Hint>}
   {d.marks.length?<><small>Choose a mark to see it from both ends. Table distances in {unit}.</small><table>
     <thead><tr><th>Mark</th><th>Item</th><th>Tip A</th><th>Tip B</th><th>From seam</th><th>CW at A</th><th>Into A</th><th>Into B</th></tr></thead>
     <tbody>{d.marks.map(p=><tr key={p.name} className={p.name===active?'chosen':''} onClick={()=>pick(p.name)}><td><button aria-label={'Show mark '+p.name} aria-pressed={p.name===active}>{p.name}</button></td><td>{p.type}</td><td>{length(p.x)}</td><td>{length(d.span-p.x)}</td><td>{length(p.y)}</td><td>{fmt(p.cw,2)}°</td><td>{clock(p.cw)}</td><td>{clock(-p.cw)}</td></tr>)}</tbody>
    </table><small>M = cargo row and boss. F = fitting. Centers only. Confirm hole size and reinforcement separately.</small></>:<small>Check both stripes and both end letters. Cut around the outside of the blue area.</small>}
 </div>
}

