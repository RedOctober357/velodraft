import React,{useMemo,useState} from 'react'
import {Copy,Printer,ScanLine,ArrowRightLeft,ZoomIn,ZoomOut,Maximize2,MoveHorizontal,Eye,AlertTriangle,ChevronDown,ChevronRight,Check,RotateCcw} from 'lucide-react'
import {Button,Hint,Metric,NumberBox,Segment,Section,Select,Stat,Switch,IconButton} from './Controls'
import {useV} from './studio'
import {CutView,angleLabel,passName,receive,stripeWord,doubleWord,opposite,tipAngle,ang,finishedLength} from './shop'
import {fmt,compact,clamp} from './math'
import {continuous} from './print/sleeve'
import {wrapDrawing} from './print/wraps'
import {SheetPreview} from './print/svg'
import {shortName} from './types'
export function WrapControls({cut}:{cut:CutView}){
 const {prefs}=useV(),p=cut.selected
 return <>
  <Section name={'End '+p.end+' · '+receive(p.into)}>
   <Stat label={p.cone?'Wrap at joint':'Circumference'} n={p.width} d={2}/>
   {!!p.cone&&<><Stat label="Back diameter" n={p.height+2*p.cone*(p.hi+37)} d={2}/><Hint>This tube is tapered. The curved paper sector follows its changing diameter. Measure placement along the tube axis.</Hint></>}
   <Stat label="Notch depth" n={p.issue?'—':p.hi-p.lo} d={2}/>
   {continuous(cut.pats,cut.tube)?<Stat label="One piece · tip length" n={finishedLength(cut.tube,cut.pats)} d={2}/>:<><Stat label="Back from joint" n={p.issue?'—':p.hi+37} d={2}/>
   <Stat label="Back from tip" n={p.issue?'—':p.hi-p.lo+37} d={2}/></>}
   {p.issue?<Hint warning>{p.issue}</Hint>:<Hint>Keep the printed side out. Align both blue edges at the single {stripeWord(p.id)} stripe and match the double mark to {doubleWord(p.id)}.</Hint>}
  </Section>
  <Section name="Print check">
   <div className="rig"><Printer size={18}/><div><b>{prefs.print.paper} · actual size</b><small>Disable Fit, Scale to fit and Shrink</small></div></div>
   <div className="rig"><MoveHorizontal size={18}/><div><b>Measure the 100 mm line</b><small>Then verify the tube circumference</small></div></div>
   <div className="rig"><ScanLine size={18}/><div><b>Match, tape & trace</b><small>Keep the shaded material</small></div></div>
  </Section>
 </>
}
export function Wrap({cut}:{cut:CutView}){
 const {doc}=useV(),{pats,tube,selected:p}=cut
 const [factor,zoom]=useState(1)
 const good=pats.filter(p=>!p.issue)
 const art=useMemo(()=>good.length?wrapDrawing(pats,tube,37,doc.name+' · '+shortName(p.id)):null,[pats,tube])
 if(!art)return <Hint warning>{p.issue}</Hint>
 return <>
   <div className="shopcard flatwrap">
    <div className="runTitle"><h3>{continuous(pats,tube)?'One-piece template':'Paper template'}</h3><span>Print 1:1 · screen preview to fit</span><span className="grow"/>
    <IconButton title="Zoom in on wrap" icon={ZoomIn} onClick={()=>zoom(clamp(factor+.3,1,3.5))}/>
    <IconButton title="Zoom out of wrap" icon={ZoomOut} onClick={()=>zoom(clamp(factor-.3,1,3.5))}/>
    <IconButton title="Fit both wraps" icon={Maximize2} onClick={()=>zoom(1)}/></div>
    <div className="wrapscroll">
     <div style={{width:(factor*100)+'%',height:(factor*100)+'%'}}><SheetPreview sheet={art}/></div>
    </div>
   </div>
   {pats.some(a=>a.issue)&&<Hint warning>Only valid ends are shown. Review the unavailable end in the inspector.</Hint>}
   <div className="shopcard axisNote"><ArrowRightLeft size={17}/><span>Cut along the contour. The numbered end on the paper must point toward the matching joint on the bike.</span>
    {good.length===2&&<div className="axisRead">Finished tip to tip <b>{fmt(finishedLength(tube,pats),2)} mm</b></div>}</div>
 </>
}

