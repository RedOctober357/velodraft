import React from 'react'
import {ArrowRightLeft,ChevronRight,Cylinder,Printer,ScanLine,TriangleAlert} from 'lucide-react'
import {useV} from './studio'
import {Metric,Button,NumberBox,Num,Stat,Section,Switch,Select,Hint} from './Controls'
import {SheetPreview} from './print/svg'
import {bridgeInfo,bridgeDiagram} from './print/bridges'
import {fmt,compact} from './math'
import {shopName} from './types'

export function BridgeControls(){
 const v=useV(),cs=v.stay.startsWith('cs')
 const {g,id,key,t,mode,drilled,hole,gap,value,enabled}=bridgeInfo(v.data,cs)
 const gapKey=cs?'csBridgeFromTyre':'ssBridgeFromTyre'
 const leftKey=cs?'bridgeCSLeft':'bridgeSSLeft'
 const pick=(next:string)=>{
   // Preserve the location on the drive stay when switching references.
   const run=value('Run'),axle=value('DriveAxle'),face=value('DriveFace')
   v.geo({[key+'Mode']:next,[key+'Hole']:next==='hole'||drilled,...(next==='gap'?{[gapKey]:Math.max(0,axle-g.rearDia/2-t.h/2)}:{[key]:Math.max(0,next==='run'?run:next==='axle'?axle:face)})})
 }
 return <>
  <Section name="Bridge location">
    <Switch label={'Use '+(cs?'chainstay':'seatstay')+' bridge'} value={enabled} set={e=>v.geo(cs?{enableCSBridge:e}:{enableSSBridge:e})}/>
    <Select aria="Bridge reference" value={mode} set={pick} options={[['gap','Tire gap at crown'],['axle','Axle to bridge center'],['run','Along stay from dropout'],['hole','Axle to drilled face']]}/>
    {mode==='gap'?<Num k={gapKey} label="Crown gap" min={0}/>:<Num k={key} label={mode==='run'?'From dropout A':mode==='axle'?'From axle':cs?'To lower face':'To upper face'} min={0}/>}
    <Num k={leftKey} label="Left adjustment" help="Extra distance along the non-drive stay, positive toward the front of the bike."/>
    <small>{mode==='gap'?'Follows tire size. Use an axle reference to keep the bridge fixed.':mode==='run'?'Centerline distance along each formed stay from its own dropout.':'Radial distance in the frame side view. The leveled top view shows both stays.'}</small>
    <Stat label="Drive station" n={value('Run')} d={2}/>
    <Stat label="Non-drive station" n={value('LeftRun')} d={2}/>
    <Stat label="Skew from square" n={value('Skew')} u="°" d={2}/>
  </Section>
  <Section name="Round stock">
   <NumberBox v={t.h} label="Bridge OD" set={h=>v.tube(id,{h,h2:h,w:h,w2:h})} min={2} max={120} digits={3} convert={v.prefs.unit}/>
   <NumberBox v={t.wall} label="Wall" set={wall=>v.tube(id,{wall,wa:wall,wb:wall})} min={.1} max={t.h/2-.01} digits={3} convert={v.prefs.unit}/>
   <Switch label="Center hole" value={drilled} set={on=>v.geo({[key+'Hole']:on,...!on&&mode==='hole'?{[key+'Mode']:'axle',[key]:value('DriveAxle')}:{}})}/>
   {drilled&&<>
     <Num k={cs?'bridgeCSDrill':'bridgeSSDrill'} label="Hole diameter" min={.1}/>
     <Stat label="From A joint" n={value('DrillAt')} d={2}/>
     <Stat label="Axle to drilled face" n={value('Hole')} d={2}/>
   </>}
   {enabled&&<Button icon={Cylinder} onClick={()=>{v.setId(id);v.inspect('Tubes')}}>Material & stock</Button>}
  </Section>
 </>
}

export function BridgeBoard(){
 const v=useV(),cs=v.stay.startsWith('cs')
 const {g,id,key,t,enabled,drilled,gap,value,valid}=bridgeInfo(v.data,cs)
 const tube=v.s.tubes[id],ok=valid&&tube?.pattern_ok
 const notes=v.s.issues.filter(i=>i.area===id)
 return <div className="shopdeck bridgeDeck">
  <div className="shopmetrics">
   <div style={{color:gap<g.minGap?'var(--error)':'var(--success)'}}><Metric name="Tire clearance" value={gap} digits={2}/></div>
   <Metric name="Center to center" value={value('Length')} digits={2}/>
   <Metric name="Inside span on axis" value={value('Width')} digits={2}/>
   <Metric name="Finished tip to tip" value={ok?tube.blank:enabled?'Hold':'—'} unit={ok?'mm':''} digits={2} highlight/>
  </div>
  <section className="shopcard bridgeCard">
    <div className="runTitle">
     <h3>{shopName(id)}</h3><span>Ø {compact(t.h)} × {compact(t.wall)} mm</span><span className="grow"/>
     {enabled?<Button icon={ScanLine} onClick={()=>{v.setNotch(id);v.setEnd('A');v.go('Notching')}}>Notches & wrap</Button>:
     <Button kind="primary" onClick={()=>v.geo(cs?{enableCSBridge:true}:{enableSSBridge:true})}>Add bridge</Button>}
    </div>
    <SheetPreview sheet={bridgeDiagram(v.data,cs)}/>
    <div className="stepcaption">
      <b>Axle to center</b><span>{fmt(value('Axle'),2)} mm</span>
      <b>From dropout</b><span>A  {fmt(value('Run'),2)} mm</span><span>B  {fmt(value('LeftRun'),2)} mm</span>
      <span className="grow"/>{drilled&&<span>Hole {fmt(value('DrillAt'),2)} mm from A joint</span>}
    </div>
  </section>
  {notes.map((a,k)=><Hint key={k} warning>{a.text}</Hint>)}
  {enabled&&valid&&!ok&&<Hint warning>An end has no complete contour. Check both receivers in Notching.</Hint>}
  <section className="shopcard axisNote"><ArrowRightLeft size={18}/><span><b>A at drive, B at left.</b> Mark the top with one line and the side facing the front wheel with two. Measure each station along the formed stay, starting at its dropout.</span></section>
 </div>
}

