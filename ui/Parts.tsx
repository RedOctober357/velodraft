import React,{useEffect,useState} from 'react'
import {MoveDown,ChevronRight,ArrowRight,ArrowDownToLine,ArrowUpFromLine,ExternalLink,Ruler,ArrowLeftRight,Table2,ChevronsDownUp,Activity,Check,Scissors,BookMarked,CircleDot,Settings2,ArrowDown,TriangleAlert,SlidersHorizontal} from 'lucide-react'
import {controls,shiftNote,pairing} from './driveParts'
import {SaddleGroundTarget} from './PostFit'
import {trimOptions,frontMatch,frontAction,hasArch,archOptions} from './forkParts'
import {FittingControls} from './Routes'
import {MountControls} from './Mounts'
import {LoadoutPanel} from './Loadout'
import {WeightPanel} from './Weights'
import {useV} from './studio'
import {Num,Select,Segment,NumberBox,Button,IconButton,Hint,Section,Switch,Metric,Stat,ModalBox,frontMethods} from './Controls'
import {FamilySelect,SeatCollarFields} from './Tubes'
import {RailTarget,PostStop,obstruction} from './PostFit'
import {G,NumberKey,profile,series} from './types'
import {mm,fmt,compact,fmtU,clamp,dist} from './math'
import {selectedPart,gearTeeth,gearData,cogList,validCogs,currentTab,partTabs,rings} from './partData'

export function Jump({part,children}:{part:string,children?:React.ReactNode}){
 const v=useV()
 return <button className="textlink" onClick={()=>{
   if(part==='Geometry')v.inspect('Geometry')
   else if(part==='Dropouts')v.inspect('Dropouts')
   else if(part==='Fit')v.go('Fit')
   else if(part==='Wheels'){v.inspect('Wheels');v.setTopic('Rear')}
   else if(['ht','bb','st','tt','cs'].includes(part)){v.inspect('Tubes');v.setId(part)}
   else {v.inspect('Parts');v.setTopic(part)}
 }}>{children||part} <ArrowRight size={14}/></button>
}
export function PartWarnings({areas}:{areas:string[]}){
 const v=useV()
 return <>{v.s.issues.filter(i=>areas.includes(i.area)).map((i,k)=><Hint key={k} warning>{i.text}</Hint>)}</>
}
export function Quick({k,values,suffix=''}:{k:NumberKey,values:number[],suffix?:string}){
 const {g,geo,prefs}=useV()
 const metric=prefs.unit==='in'&&!suffix&&['crank','barWidth','frontRotor','rearRotor','chainLine'].includes(k)
 return <div className="quickValues">{metric&&<small className="minor" style={{alignSelf:'center'}}>mm</small>}{values.map(value=><button key={value} className={g[k]===value?'active':''} onClick={()=>geo({[k]:value})}>{value}{suffix}</button>)}</div>
}
import {seatStyles,planPath} from './saddleShape'
export function SaddleControls(){
 const {g,m,geo}=useV()
 return <>
  {!g.bbPresent&&<SaddleGroundTarget/>}
  <Select value={g.saddleMode} label="Saddle reference" options={[['polar','Height + seat angle'],['xy','Saddle X + Y']]} set={saddleMode=>geo({saddleMode})}/>
  {g.saddleMode==='xy'?<><Num k="saddleX" label="Saddle X"/><Num k="saddleY" label="Saddle Y" min={0}/><Stat label="Seat angle" n={m.seatAngle} u="°"/><Stat label="Height" n={m.saddleHeight}/></>:<>
  <Num k="saddleHeight" label={g.bbPresent?'BB to saddle':'Datum to saddle'} min={0}/><Num k="seatAngle" label="Seat angle" unit="°" min={26} max={114}/>
  <Stat label="Saddle X" n={m.saddleX}/><Stat label="Saddle Y" n={m.saddleY}/></>}
 </>
}
function Saddle(){
 const {g,m,doc,geo,setModal}=useV()
 const {part,changed}=selectedPart(doc,'saddle')
 const rail=part?.height75
 return <>
  <Section name="Saddle model">
   <FamilySelect category="saddle" label="Choose saddle"/>
   <svg className="saddlePlan" aria-label="Saddle plan view" role="img" viewBox={[-g.saddleLength*.56,-g.saddleWidth*.6,g.saddleLength*1.12,g.saddleWidth*1.2].join(' ')}>
     <path d={planPath(g)} fill={doc.style.saddle} stroke="#687990" strokeWidth={1.1} strokeLinejoin="round"/>
     <path d={`M${-g.saddleLength*.55} 0 H${g.saddleLength*.55}`} stroke="#90a2b9" strokeDasharray="6 4"/>
   </svg>
   <div className="seatSummary"><b>{compact(g.saddleLength)} × {compact(g.saddleWidth)} mm</b><span>{part?.grams&&!changed?part.grams+' g':'Illustrated'}</span></div>
   {part&&<Hint>{rail&&!changed?'At the 75 mm wide section, '+part.nose75+' mm from the nose, the listed height is '+rail+' mm. ':''}Top to rail stays at {compact(g.saddleDepth)} mm. Verify the depth and rail settings on the saddle.</Hint>}
  </Section>
  <Section name="Riding position">
   <SaddleControls/>
   <Button icon={SlidersHorizontal} kind="subtle" onClick={()=>setModal('rails')}>Saddle rail layout</Button>
   <Stat label="Fit reference" n={g.saddleRails?'Measured rails':'Seat axis'} u=""/>
   <Stat label="Effective seat angle" n={m.effectiveSeatAngle} d={2} u="°"/>
   {!g.saddleRails&&Math.abs(g.saddleAxisPitch)>.001&&<Hint>Slide, setback and depth follow the original drawing, now pitched {fmt(g.saddleAxisPitch,2)}°. Use Saddle rail layout for measured offsets.</Hint>}
   {g.saddleRails&&g.saddleLimits&&<Stat label="Rail margin" n={m.railRemaining} d={2} warn={m.railRemaining<0}/>}
   <Num k="saddleShift" label="Rail adjustment" help={g.saddleRails?'Positive slides the saddle forward along the inclined rail. X + Y mode adjusts the seat angle.':'Positive moves the saddle forward with fixed seat angle. In X + Y mode the seat angle adjusts.'}/>
   <Num k="saddleTilt" label="Nose up" unit="°" min={-89} max={89}/>
   <Num k="postSetback" label="Clamp setback" help={g.saddleRails?'Measured perpendicular to the seatpost axis. Positive is behind the post.':'Horizontal shift of the clamp behind the post.'}/>
   <Stat label="Saddle to bar" n={m.compartment}/>
   <Stat label="Drop to bar" n={m.saddleDrop}/>
   <Jump part="Fit">Check the rider</Jump>
  </Section>
  <Section name="Saddle body">
   <Select label="Profile" inline value={g.saddleShape} set={saddleShape=>geo({saddleShape})} options={seatStyles}/>
   <Num k="saddleLength" label="Length" min={1}/>
   <Num k="saddleWidth" label="Width" min={30} max={500}/>
   <Num k="saddleNose" label="Nose width" min={0} max={g.saddleWidth} help="Overall nose width. Zero estimates a width from the profile. The outline and split are illustrative."/>
   <Num k="saddleDepth" label="Top to rail" min={1} help={g.saddleRails?'Distance from the level deck to the rail at zero slide.':'Vertical distance from the saddle reference to rail center.'}/>
   <Stat label="Clamp to rails" n={m.rideRailHeight}/>
   <Jump part="Seatpost">Post & insertion</Jump>
  </Section>
 </>
}
function Seatpost(){
 const {g,m,geo,setModal,prefs,doc,s}=useV(),drop=g.postType==='dropper'
 const room=m.postMargin,minRoom=m.postMinimumMargin,fit=room>=-.01&&minRoom>=-.01&&(!drop||m.dropperExtension>=-.01)
 const v3=doc.hardware.choices?.post?.startsWith('v3-')
 return <>
  <Section name="Post & travel">
   <FamilySelect category="post"/>
   {doc.hardware.sourcePost&&!doc.hardware.choices?.post&&!doc.hardware.installed?.SEATPOST&&<Hint>Source label · {doc.hardware.sourcePost}. Check the stored dimensions and insertion minimums.</Hint>}
   <Button icon={ChevronsDownUp} kind="primary" onClick={()=>setModal('post')}>Compare OneUp V3 sizes</Button>
   <Segment value={g.postType} label="Post type" onChange={postType=>geo(postType==='rigid'?{postType,postTravel:0,postShim:0}:{postType,postTravel:g.postTravel||150})} options={[['rigid','Fixed'],['dropper','Dropper']]}/>
   <Num k="postDia" label="Post OD" min={1} max={100}/>
   <Num k="postLength" label="Overall length" min={1} help="Center of rails to end of actuator with the post fully extended before shimming."/>
   {drop&&<>
    <Num k="postTravel" label="Rated travel" min={1}/>
    <Num k="postStack" label="Stack" min={0} help="Rail center to base of the moving assembly with the dropper compressed."/>
    {v3?<Select label="Travel reduction" inline value={String(g.postShim)} options={['0','10','20',...(g.postShim%10||g.postShim>20?[String(g.postShim)]:[])].map(n=>[n,n+' mm'] as const)} set={n=>geo({postShim:+n})}/>:<Num k="postShim" label="Travel reduction" min={0} max={Math.max(0,g.postTravel-1)}/>}
    <Stat label="Usable travel" n={g.postTravel-g.postShim}/>
    {g.postDia===34.9&&v3&&<Hint>Verify the rail-to-actuator length on your 34.9 mm post. Presets use the common chart and 25 mm stack.</Hint>}
   </>}
   <Num k="postSetback" label="Setback"/>
  </Section>
  <Section name="Riding height">
   {!g.bbPresent&&<SaddleGroundTarget/>}
   <Num k="saddleHeight" label={g.bbPresent?'BB to saddle':'Datum to saddle'} disabled={g.saddleMode==='xy'} value={m.saddleHeight} min={1}/>
   <RailTarget/>
   <Num k="saddleDepth" label="Saddle depth" min={1}/>
   <NumberBox label="Clamp lip" convert={prefs.unit} v={g.seatCollarLip} min={0} max={Math.min(50,obstruction(g)>0?obstruction(g)-.01:50)} help="Height of the frame clamp above the bare seat tube. Keeps your measured stop fixed." set={seatCollarLip=>geo({seatCollarLip,postClearDepth:g.postClearDepth?obstruction(g)-seatCollarLip:0})}/>
   <SeatCollarFields/>
   {drop&&<Stat label="Collar room" n={m.dropperExtension} warn={m.dropperExtension<-.01}/>}
   <Button icon={SlidersHorizontal} onClick={()=>setModal('rails')}>Saddle rail layout</Button>
   <Jump part="Saddle">Saddle position</Jump>
  </Section>
  <Section name="Insertion limits">
   <PostStop/>
   <Num k="postAllowance" label="Routing space" min={0} help="Extra room below the actuator for routing."/>
   <Num k="postMinimum" label="Post minimum" min={0}/>
   <Num k="frameMinimum" label="Frame minimum" min={0}/>
   <Num k="seatBore" label="Finished bore" min={0} help="Enter the nominal post size the seat tube accepts. Zero estimates bore from tube OD and wall."/>
   {g.seatBore<=0&&<Stat label="Tube ID estimate" n={m.nominalSeatBore} warn={m.nominalSeatBore<g.postDia-.05}/>}
   <Stat label="Straight depth" n={m.straightSeatDepth}/>
   {m.fittingStop!=null&&<Stat label="First cable fitting" n={m.fittingStop} warn={m.fittingStop<m.postInsertion+g.postAllowance}/>}
   {m.bossStop!=null&&<>
     <Stat label="First boss edge" n={m.bossStop} warn={m.bossStop<m.postInsertion+g.postAllowance}/>
     <Jump part="Cargo">Check bosses</Jump>
   </>}
   <Stat label="Inside tube" n={m.postInsertion} warn={minRoom<-.01}/>
   <Stat label="Past minimum" n={minRoom} warn={minRoom<-.01}/>
   <Stat label="Depth left" n={room} warn={room<-.01}/>
   <Hint warning={!fit}>Depth stops at the first bend, cut, protruding boss or measured obstruction. Verify the sleeve, cable path and bore.</Hint>
   <Jump part="st">Edit seat tube & bends</Jump>
  </Section>
 </>
}
export function StemControls(){
 const {g,m,geo,setModal,prefs,doc}=useV()
 const measured=g.stemReach>0
 const high=doc.hardware.choices?.stem?.startsWith('enve-high-')
 return <>
  <FamilySelect category="stem"/>
  <Button icon={ArrowLeftRight} onClick={()=>setModal('stemFit')}>Compare stems</Button>
  {measured&&<Hint>Using bar center coordinates. Editing length or angle returns to nominal geometry.</Hint>}
  <Num k="stem" label="Length" min={0}/>
  <Num k="stemAngle" label="Angle" unit="°"/>
  <Switch value={measured} label="Use stem reach & stack" set={yes=>geo(yes?{stemReach:Math.max(1,m.stemFitReach),stemStack:m.stemFitStack-g.stemOffset}:{stemReach:0,stemStack:0})}/>
  {measured&&<>
   <NumberBox label="Stem reach" v={g.stemReach} convert={prefs.unit} min={.01} max={500} digits={3} set={stemReach=>geo({stemReach,stemStack:g.stemStack})} help="Across the steerer to the bar center."/>
   <NumberBox label="Stem stack" v={g.stemStack} convert={prefs.unit} min={-500} max={500} digits={3} set={stemStack=>geo({stemStack,stemReach:g.stemReach})} help="Up the steerer from the base of the stem to the bar center, before rise offset."/>
  </>}
  <Num k="collar" label="Steerer stack" min={0}/>
  {measured&&high&&<Hint>Check the High Rise clamp before cutting. The default 39.5 mm is the family reference.</Hint>}
  <Num k="spacers" label="Spacers below" min={0}/>
  {measured&&doc.hardware.choices?.stem?.startsWith('enve-aero-')&&<Hint warning={g.spacers>40}>ENVE lists a 40 mm maximum spacer height for the Aero Road.</Hint>}
  <Num k="stemClamp" label="Bar clamp OD" min={1}/>
  <Num k="stemFace" label="Clamp width" min={1}/>
  <Num k="stemOffset" label="Rise offset"/>
  <Num k="collarDia" label="Stem collar OD" min={1}/>
  <Stat label="Steerer to top" n={m.steererLength}/>
 </>
}
function Cockpit(){
 const {g,m,geo,setModal}=useV()
 const drop=g.barStyle==='drop',swept=!drop&&g.barMethod==='sweep'
 const drive=['hands','bar','triangle'].includes(g.frontMode)
 return <>
  <Section name="Handlebar">
    <FamilySelect category="bar"/>
    <Select aria="Bar shape" value={g.barStyle} set={barStyle=>geo({barStyle,handPosition:barStyle==='drop'?'hoods':'tops'})} options={[['flat','Flat / riser'],['drop','Drop bar'],['bmx','BMX']]}/>
    {!drop&&<Segment value={g.barMethod} options={[['sweep','Sweep & cut'],['direct','Grip offsets']]} label="Grip reference" onChange={barMethod=>geo({barMethod})}/>}
    <Num k="barWidth" label={swept?'Cut width':'Width'} min={10}/>
    {swept&&<>
     <Quick k="barWidth" values={[680,700,720,730,740,750,760,770,780,790,800,810,820,840].filter(n=>n<=g.barStock&&n>=g.barMinWidth).slice(-8)}/>
     <Stat label="Remove each end" n={m.barCutEach} warn={m.barCutEach<0||g.barWidth<g.barMinWidth}/>
     <Button icon={SlidersHorizontal} onClick={()=>setModal('bars')}>Compare bars & cuts</Button>
    </>}
    <Num k="barClamp" label="Clamp OD" min={1}/>
    {drop?<><Num k="barReach" label="Reach" min={0}/><Num k="barDrop" label="Drop" min={0}/><Num k="flare" label="Flare" unit="°" min={-60} max={60}/>
      <Select label="Hand position" inline value={g.handPosition} set={handPosition=>geo({handPosition})} options={[['tops','Tops'],['hoods','Hoods'],['drops','Drops']]}/>
      {g.handPosition==='hoods'&&<><Num k="gripX" label="Hood reach"/><Num k="gripY" label="Hood rise"/></>}
    </>:<>
      <Num k="barRise" label={swept?'Stock rise':'Grip rise'}/>
      {swept?<><Num k="barSweep" label="Backsweep" unit="°" min={-80} max={80}/><Num k="barUpsweep" label="Upsweep" unit="°" min={-80} max={80}/></>:<Num k="barReach" label="Grip setback"/>}
      <Num k="gripWidth" label="Grip length" min={1}/>
    </>}
    <Num k="barAngle" label="Roll angle" unit="°" help="Positive roll raises the forward axis in side view."/>
    <PartWarnings areas={['cockpit']}/>
    <Stat label="Hand X" n={m.gripX}/><Stat label="Hand Y" n={m.gripY}/>
    <Stat label="Hand spacing" n={m.gripSpan}/>
    {drive&&<Hint>Front geometry follows the {g.frontMode==='hands'?'hands':'bar'}. Adjusting the cockpit can move the head tube.</Hint>}
  </Section>
  {swept&&<Section name="Bar blank" open={false}>
   <Num k="barStock" label="Original width" min={1}/>
   <Num k="barMinWidth" label="Minimum cut" min={0}/>
   <Num k="barClampMax" label="Max clamp width" min={0}/>
   <Num k="barStraight" label="Sweep starts at" min={0}/>
   <Hint>Grip locations use a straight sweep from this distance off center. Use grip offsets if you know the actual center of each hand.</Hint>
  </Section>}
  <Section name="Stem & spacers">
   <StemControls/><Jump part="Headset">Edit headset</Jump>
   <Jump part="Geometry">Geometry · {frontMethods.find(([key])=>g.frontMode===key)?.[1]}</Jump>
   <Jump part="Fit">Rider fit</Jump>
  </Section>
 </>
}


export function Parts(){
 const v=useV(),tab=currentTab(v.topic)
 return <>
 <div key={tab} className="partsFields">
 {tab==='Weight'?<WeightPanel/>:tab==='Seatpost'?<Seatpost/>:tab==='Saddle'?<Saddle/>:tab==='Drivetrain'?<Drivetrain/>:tab==='Fork'?<Fork/>:tab==='Headset'?<Headset/>:tab==='Brakes'?<Brakes/>:tab==='Cargo'?<Cargo/>:tab==='Cable guides'?<FittingControls/>:<Cockpit/>}
 </div></>
}


export function ListSetting({k,options,label,inline=false}:{k:keyof G,options:readonly(string|readonly [string,string])[],label:string,inline?:boolean}){
 const {g,geo}=useV(),value=String(g[k])
 const included=options.some(n=>(typeof n==='string'?n:n[0])===value)
 return <Select value={value} inline={inline} label={label} options={included?options:[value,...options]} set={s=>geo({[k]:s})}/>
}
export function DriveHubs({style=true}:{style?:boolean}={}){
 const {g,m,geo}=useV()
 return <>
  <FamilySelect category="hub" label="Hub pair"/>
  <Num k="frontHub" label="Front OLD" min={30}/>
  <Num k="frontAxle" label="Front axle OD" min={1}/>
  <Num k="hubWidth" label="Rear OLD" min={30}/>
  <Num k="rearAxle" label="Rear axle OD" min={1}/>
  {style&&<ListSetting k="dropoutType" label="Axle type" options={[['qr','Quick release'],['thru','Thru axle'],['solid','Nutted'],['slider','Sliding dropout'],['hooded','Hooded'],['socket','Socket'],['plate','Plate'],['track','Track']]}/>}
 </>
}
export function Dropouts(){
 const {g,m,geo,setSub,setModal,s,go}=useV(),udh=['full','udh'].includes(g.hanger)
 return <>
  <Section name="Hub spacing" open={false}><DriveHubs style={false}/>
   <Hint>OLD is the assembled hub width. The stay endpoints follow that dimension and their own insets.</Hint>
   <Jump part="Wheels">Wheel & hub dimensions</Jump>
  </Section>
  <Section name="Dropout interface" open={false}>
   <FamilySelect category="hanger"/>
   <Num k="axleThread" label="Axle pitch" min={0} step={.25}/>
   {udh&&<>
    <Num k="nonDriveFace" label="NDS face (D)" min={0} help="Non-drive thickness dimension D from the UDH frame drawing."/>
    <Stat label="Hub width" n={m.hubOLD}/>
    <Stat label="Bare frame min" n={m.bareFrameMin}/>
    <Stat label="Bare frame max" n={m.bareFrameMax}/>
    <Stat label="L1 nominal" n={m.udhAxleL1}/>
    <Stat label="L2 minimum" n={m.udhAxleL2Min}/>
    <Hint>UDH frame-only reference. L1 tolerance +0.1 / −1 mm. Confirm D, thread engagement, hanger and clearances on the current manufacturer drawing.</Hint>
    <Button onClick={()=>{setSub('udh');setModal('sources')}}>UDH drawing reference</Button>
   </>}
   <Jump part="Drivetrain">Chainline & cranks</Jump>
  </Section>
  <Section name="Wheel position" open={false}>
   {!s.motion&&<Button kind="subtle" icon={ArrowLeftRight} onClick={()=>setModal('slider')}>Sliding dropouts</Button>}
   {g.sliderModel!=='fixed'&&<Stat label="Aft of forward stop" n={g.sliderPosition} d={2}/>} 
   <Stat label="Rear center" n={m.chainstay}/>
   <Stat label="BB to axle X" n={m.chainX}/>
   <Num k="minGap" label="Target clearance" min={0}/>
   {s.motion?<Button onClick={()=>go('Suspension')}>Review rear suspension</Button>:<>
   <Stat label="Tire to chainstay" n={m.chainstayGap} warn={m.chainstayGap<g.minGap}/>
   <Stat label="Tire to seatstay" n={m.seatstayGap} warn={m.seatstayGap<g.minGap}/>
   <Jump part="cs">Edit ends, yoke & stays</Jump></>}
  </Section>
 </>
}
function Fork(){
 const v=useV(),{g,m,geo}=v,susp=g.forkType==='suspension'
 const percent=g.travel>0?g.sag/g.travel*100:0
 return <>
  <Section name="Fork dimensions">
   <Button icon={SlidersHorizontal} kind="primary" onClick={()=>v.go('Fork builder')}>{v.doc.design.forkBuild?'Open custom fork':'Build a custom fork'}</Button>
   {v.doc.design.forkBuild&&<Hint>Custom {v.doc.design.forkBuild.kind} fork. Selecting a catalog fork replaces the build. Undo restores it.</Hint>}
   <Button icon={SlidersHorizontal} onClick={()=>v.setModal('forks')}>Compare suspension forks</Button>
   <FamilySelect category="fork"/>
   {hasArch(g)&&<Select label="Fork arch" value={g.forkArch||'auto'} options={archOptions(g)} set={forkArch=>geo({forkArch})}/>}
   {susp&&<Select label="Stanchion finish" value={g.forkTrim||'Black'} set={forkTrim=>geo({forkTrim})} options={trimOptions(g)}/>}
   {!!frontAction(frontMatch(g))&&<Button className="hubQuick" onClick={()=>geo(frontMatch(g))}>Use {frontAction(frontMatch(g))}</Button>}
   <Segment value={g.forkType} options={[['rigid','Rigid'],['suspension','Suspension']]} onChange={forkType=>geo(forkType==='suspension'?{forkType,travel:g.travel||130}:{forkType})}/>
   <Select label="Length reference" value={g.forkMode} options={[['direct','Axle to crown · direct'],['axial','Parallel to steerer']]} set={forkMode=>geo({forkMode,forkLength:forkMode==='direct'?m.forkAC:m.forkAxial})}/>
   <Num k="forkLength" label="Unloaded length" min={1}/>
   <Num k="rake" label="Offset"/>
   {(!v.doc.design.forkBuild||v.doc.design.forkBuild.kind==='socket')&&<Num k="crownDepth" label="Crown depth" min={0}/>}
   {susp&&<Num k="stanchion" label="Stanchion OD" min={1}/>}
   <Stat label="Axle to crown" n={m.forkAC}/>
   <Stat label="Axial height" n={m.forkAxial}/>
   <Jump part="Headset">Headset stack</Jump>
   {!susp&&<Button icon={Activity} onClick={()=>v.setModal('sag')}>Try fork or wheel swap</Button>}
  </Section>
  {susp&&<Section name="Travel & sag">
   <Num k="travel" label="Travel" min={1}/>
   <Num k="sag" label="Design sag" min={0} max={g.travel}/>
   <NumberBox label="Percent sag" v={percent} unit="%" min={0} max={100} set={n=>geo({sag:n*g.travel/100})}/>
   <div className="quickValues">{[0,15,20,25,30].map(a=><button key={a} className={Math.abs(percent-a)<.01?'active':''} onClick={()=>geo({sag:g.travel*a/100})}>{a}%</button>)}</div>
   <Hint>{v.s.motion?'Geometry uses full extension. Sag moves the front and rear together. Set shock sag in Suspension.':'Design sag sets the fork length used to solve the frame. Preview positions below keep the frame fixed.'}</Hint>
   <Segment value={v.sim} onChange={v.setSim} label="Suspension preview" options={[['unloaded','Extended'],['sagged','Design'],['bottomOut','Bottom']]}/>
   <Stat label="Head angle" n={m[v.sim+'HeadAngle']} u="°" d={2}/>
   <Stat label={g.bbPresent?"BB height":"Datum height"} n={m[v.sim+'BbHeight']}/>
   <Stat label="Trail" n={m[v.sim+'Trail']}/>
   <Button icon={Activity} onClick={()=>{if(v.s.motion){v.go('Suspension');v.setSub('suspension-curves')}else v.setModal('sag')}}>Compare travel positions</Button>
  </Section>}
  <Section name="Compatibility">
   <Stat label="Tire to down tube" n={m.frontGap} warn={m.frontGap<g.minGap}/>
   <Stat label="Crown clearance" n={m.crownGap} warn={m.crownGap<g.minGap}/>
   {susp&&<Stat label="Compressed gap" n={m.compressionGap} warn={m.compressionGap<g.minGap}/>}
   <PartWarnings areas={['fork']}/>
   {g.forkBsd>0&&<Stat label="Fork wheel BSD" n={g.forkBsd}/>}
   {g.forkMaxEdge>0&&<><Stat label="Max tire edge OD" n={g.forkMaxEdge}/>
   <Hint>Compare the shoulder lugs by hand. The drawing checks peak diameter and width. Verify the crown at full compression and steering lock.</Hint></>}
   {g.forkModel==='fox40'&&<Stat label="Headset + head tube" n={m.forkHeadStack}/>}
   <Num k="forkMaxDiameter" label="Max tire OD" min={0}/>
   <Num k="forkMaxWidth" label="Max tire width" min={0}/>
   <Num k="forkMinBrake" label="Min rotor" min={0}/>
   <Num k="forkMaxBrake" label="Max rotor" min={0}/>
   <Num k="forkHub" label="Hub width" min={0}/>
   <Num k="forkAxle" label="Axle diameter" min={0}/>
   <Hint>Zero means an unspecified limit. Confirm the exact wheel, fork year and clearance at full travel.</Hint>
  </Section>
 </>
}
function Headset(){
 const v=useV(),{g,m}=v,ht=profile(v.doc.design,'ht')
 return <>
  <Section name="Bearing standard">
   <FamilySelect category="headset"/>
   <Hint>Choosing a headset can change both ends of the head tube and the bearing stack.</Hint>
   <Num k="upperBore" label="Upper bore" min={1}/>
   <Num k="lowerBore" label="Lower bore" min={1}/>
   <Num k="steerer" label="Steerer OD" min={1}/>
   <Num k="crownRace" label="Crown seat" min={1}/>
   <Stat label="Upper wall at bore" n={(Math.min(ht.h2,ht.w2)-g.upperBore)/2} d={2} warn={ht.h2<=g.upperBore}/>
   <Stat label="Lower wall at bore" n={(Math.min(ht.h,ht.w)-g.lowerBore)/2} d={2} warn={ht.h<=g.lowerBore}/>
   <Jump part="ht">Head tube profile</Jump>
  </Section>
  <Section name="Steerer stack">
   <Num k="upperStack" label="Upper stack" min={0}/>
   <Num k="lowerStack" label="Lower stack" min={0}/>
   <Num k="spacers" label="Spacers" min={0}/>
   <Num k="collar" label="Stem stack" min={0}/>
   <Stat label="Head tube" n={m.headLength}/>
   <Stat label="To stem top" n={m.steererLength}/>
   <Hint>Stack to the top of the stem excludes preload, any upper spacer and top-cap requirements.</Hint>
   <Jump part="Cockpit">Handlebar & stem</Jump>
   <Jump part="Fork">Fork dimensions</Jump>
  </Section>
 </>
}


function Cogs(){
 const {g,geo}=useV(),[value,edit]=useState(g.cassette),list=gearTeeth(value),valid=validCogs(list)
 useEffect(()=>edit(g.cassette),[g.cassette])
 const update=()=>{
   if(valid){
    const cog=list.reduce((best,n)=>Math.abs(g.sprocket-n)<Math.abs(g.sprocket-best)?n:best,list[0])
    geo({cassette:list.join(','),gearCount:list.length,smallCog:list[0],bigCog:list.at(-1)!,sprocket:cog})
    edit(list.join(','))
   }
 }
 return <>
  <label className="cogentry"><span>Cassette teeth · small to large</span><textarea value={value} rows={2} onChange={e=>edit(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();update()}}}/></label>
  {value!==g.cassette&&(valid?<Button icon={Check} onClick={update}>Apply {list.length} sprockets</Button>:<Hint warning>Enter increasing whole tooth counts from 5 to 120, separated by commas.</Hint>)}
  <div className="quickValues">{cogList(g).map(n=><button key={n} className={g.sprocket===n?'active':''} onClick={()=>geo({sprocket:n})}>{n}T</button>)}</div>
  <Stat label="Selected cog" n={g.sprocket} d={0} u="T"/>
 </>
}
function Shifting(){
 const v=useV(),{g,geo}=v
 const match=pairing(g,g.hanger),pres=selectedPart(v.doc,'gearing').part?.g
 const slots=v.s.routes.map(p=>p.spec),route=slots.filter(p=>p.service==='shift')
 const active=route.filter(p=>p.enabled).length,without=g.drive!=='derailleur'||g.shiftControl==='wireless'
 const toggle=(enabled:boolean)=>v.patch({routes:slots.map(p=>p.service==='shift'?{...p,enabled}:p)})
 return <>
   {g.drive==='derailleur'&&<>
    <Segment label="Rear shifting" options={controls} value={g.shiftControl} onChange={shiftControl=>geo({shiftControl,mechModel:pres?.shiftControl===shiftControl&&pres.derailleur===g.derailleur?pres.mechModel||'':''})}/>
    <Stat label="Model" n={g.mechModel||'Custom'} u=""/>
    <Select label="Rear derailleur" value={g.derailleur} options={['Conventional','Eagle Transmission','DH Transmission','XPLR Full Mount','Shimano Di2','None']} set={derailleur=>geo({derailleur,mechModel:pres?.derailleur===derailleur&&pres.shiftControl===g.shiftControl?pres.mechModel||'':''})}/>
    {match&&<>
     <Hint warning>{match==='full'?'Requires a UDH-compatible frame in Full Mount configuration.':match==='udh'?'Install the hanger on the UDH interface.':'Check dropout compatibility with a replaceable hanger.'}</Hint>
     <Button onClick={()=>v.patch({choices:{hanger:match}})}>{match==='full'?'Use Full Mount':match==='udh'?'Fit UDH hanger':'Use replaceable hanger'}</Button>
    </>}
   </>}
   <Hint warning={!!active&&without}>{shiftNote(g)} {route.length>0&&`${active} of ${route.length} saved shift fittings active.${active&&without?' Still included in shop output.':''}`}</Hint>
   {!!active&&without&&<Button onClick={()=>toggle(false)}>Disable shift fittings</Button>}
   {active<route.length&&!without&&<Button onClick={()=>toggle(true)}>Enable all shift fittings</Button>}
   <Button onClick={()=>{const at=slots.findIndex(f=>f.service==='shift');v.setSub(at<0?'shiftStart':'fitting/'+(at+1));v.setModal('routes')}}>{route.length?'Review shift fittings':without?'Review cable layout':'Place shift fittings'}</Button>
 </>
}
function Drivetrain(){
 const v=useV(),{g,m,geo}=v,multi=g.drive==='derailleur'
 if(!g.bbPresent)return <Section name="No drivetrain">
   <Hint>This layout has no bottom bracket. The pedals, cranks and chain are omitted from the bike and parts list.</Hint>
   <Button onClick={()=>v.inspect('Geometry')}>Frame layout & footrest</Button>
   <Jump part="Brakes">Brake setup</Jump>
 </Section>
 const change=(drive:string)=>{
   if(drive==='derailleur'){v.patch({choices:{gearing:'eagle'}});return}
   geo({drive,derailleur:'None',mechModel:'',shiftControl:'none',gearCount:1,bigCog:g.sprocket,smallCog:g.sprocket,chainPitch:drive==='belt'?11:12.7,driveWidth:drive==='belt'?11:6.6,cassette:String(g.sprocket),freehub:drive==='belt'?'Belt':'HG'})
 }
 return <>
  <Section name="Cranks & ring">
   <Button icon={SlidersHorizontal} onClick={()=>v.setModal('drivePicker')}>Compare drivetrains</Button>
   <FamilySelect category="crank"/>
   {g.referenceCrank&&<><Hint warning>Hidden crank in source. The gaps use its saved dimensions. Choose a crankset or confirm the numbers below.</Hint>
    <Button onClick={()=>geo({referenceCrank:false})}>I checked these dimensions</Button></>}
   <Num k="crank" label="Crank length" min={1} max={600} step={2.5}/>
   <Quick k="crank" values={[145,150,155,160,165,170,172.5,175]}/>
   <Num k="ring" label="Main ring" unit="T" min={5} max={220} digits={0}/>
   <Quick k="ring" values={[26,28,30,32,34,36,38]}/>
   {(g.ring2>0||g.ring3>0)&&<Select label="Reference" inline value={g.chainlineMid?'mid':'outer'} set={what=>geo({chainlineMid:what==='mid',chainLine:(m.outerRingLine??g.chainLine)-(what==='mid'?g.ringSpacing*((g.ring2>0?1:0)+(g.ring3>0?1:0))/2:0)})} options={[['mid','Set midpoint'],['outer','Outer ring']]}/>}
   <Num k="chainLine" label="Chainline" min={1} help="Measured from the frame center plane to the selected ring datum after any offset."/>
   <Quick k="chainLine" values={[47.5,49,52,55,56.5,57]}/>
   <Num k="qFactor" label="Q factor" min={1}/>
   {g.armMode==='flat'&&<Num k="crankThick" label="Arm thickness" min={1}/>}
   <Button icon={Ruler} onClick={()=>v.setModal('arms')}>Arm shape & boots</Button>
   <Switch label="Bash guards" sub="Illustration only · check fit on the bike" value={g.armGuard} set={armGuard=>geo({armGuard})}/>
   {v.s.motion?<Button onClick={()=>v.go('Clearance')}>Review moving link gaps</Button>:<>
   <Stat label="Arm to stay" n={m.crankGap===999?'Check':m.crankGap} u={m.crankGap===999?'':'mm'} warn={m.crankGap===999||m.crankGap<g.minGap}/>
   <PartWarnings areas={['crank']}/>
   <Stat label="Ring to stay" n={m.ringGap} warn={m.ringGap<g.minGap}/></>}
   <Button icon={Table2} onClick={()=>v.setModal('gears')}>Gear chart & cadence</Button>
  </Section>
  <Section name="Gearing">
   <FamilySelect category="gearing"/>
   <Segment label="Drive system" options={[['derailleur','Geared'],['single','Single'],['belt','Belt']]} value={g.drive} onChange={change}/>
   <Shifting/>
   {multi?<Cogs/>:<NumberBox label="Rear cog" v={g.sprocket} min={5} max={120} unit="T" digits={0} set={n=>{const sprocket=Math.round(n);geo({sprocket,smallCog:sprocket,bigCog:sprocket,cassette:String(sprocket)})}}/>}
   <ListSetting k="freehub" label="Driver" options={['HG','XD','XDR','Micro Spline','Micro Spline Lite','Fixed','Belt','Internal gear']}/>
   <Num k="chainPitch" label="Pitch" min={.1} max={100}/>
   <Num k="driveWidth" label={g.drive==='belt'?'Belt width':'Chain width'} min={.1} max={100}/>
   <Stat label="Gear ratio" n={m.gearRatio} u="×" d={3}/>
   <Stat label="Rollout" n={m.rollout}/>
   <Stat label="90 rpm" n={m.speed90} u="km/h"/>
   {multi&&<Stat label="Total range" n={m.gearRange} u="%"/>}
   <Stat label={g.drive==='belt'?'Belt pitches':'Loop pitches'} n={m.linkCount} u="" d={2}/>
   <Hint>Pitch-circle estimate {multi?'using the largest cog and main ring':''}. Check the installed drivetrain and the maker’s sizing method for final length.</Hint>
  </Section>
  <Section name="Mounting details" open={false}>
   <FamilySelect category="shell" label="BB shell"/>
   <Num k="bbWidth" label="Shell width" min={10}/>
   <Num k="spindle" label="Spindle OD" min={1}/>
   <Num k="crankBolts" label="Mount bolts" min={0} max={24} unit="" digits={0}/>
   <Num k="crankBcd" label="Bolt circle" min={0} help="Zero draws a direct mount."/>
   <Num k="ringOffset" label="Ring offset" help="Build note only. Enter the installed chainline above."/>
   <Num k="ringThick" label="Ring width" min={1}/>
   <Num k="ring2" label="Inner ring" unit="T" min={0} max={220} digits={0}/>
   <Num k="ring3" label="Third ring" unit="T" min={0} max={220} digits={0}/>
   <Num k="ringSpacing" label="Ring spacing" min={0}/>
   <Jump part="bb">Bottom bracket profile</Jump>
  </Section>
  <Section name="Pedals & shoes" open={false}>
   <Num k="pedalHoles" label="Pedal holes" min={1} max={12} unit="" digits={0}/>
   {g.pedalHoles>1&&<><Num k="holeStep" label="Hole spacing" min={.5}/><Stat label="Shortest position" n={g.crank-g.holeStep*(g.pedalHoles-1)}/></>}
   <Num k="crankAngle" label="Crank rotation" unit="°"/>
   <Num k="pedalStack" label="Pedal stack" min={0}/>
   <Num k="pedalWidth" label="Pedal width" min={1}/>
   <Num k="shoeLength" label="Shoe length" min={1}/>
   <Num k="cleat" label="Toe to cleat" min={0}/>
   <Stat label="Pedal to ground" n={m.pedalGround} warn={m.pedalGround<=0}/>
   <Stat label="Toe clearance" n={m.toeClearance} warn={m.toeClearance<g.minGap}/>
   <Jump part="Fit">Review pedaling position</Jump>
  </Section>
  <Section name="Rear interface" open={false}>
   <FamilySelect category="hanger"/><Jump part="Dropouts">Axle & frame spacing</Jump>
   <PartWarnings areas={['parts']}/>
  </Section>
 </>
}
function Brakes(){
 const v=useV(),{g,m,geo}=v
 return <>
   <Section name="Brake system">
     <FamilySelect category="brake"/>
     <ListSetting label="Type" inline k="brakes" options={[['disc','Disc'],['rim','Rim'],['none','None']]}/>
     {g.brakes==='disc'&&<>
      <Num k="rotorThick" label="Rotor thickness" min={.1} max={10} step={.1}/>
      <Num k="rotorOffset" label="Lateral offset" help="Non-drive hub face to rotor center. Used in the hub section drawing." min={0}/>
      <Hint>Rise is the difference in rotor radii. Confirm each mount, caliper, adapter and rotor combination.</Hint>
     </>}
   </Section>
   {g.brakes==='disc'&&(['front','rear'] as const).map(side=><Section name={side==='front'?'Front brake':'Rear brake'} key={side}>
     <Switch label={side==='front'?'Fit front brake':'Fit rear brake'} value={g[`${side}Rotor`]>0} set={on=>geo({[side+'Rotor']:on?(g[`${side}NativeRotor`]||140):0})}/>
     {g[`${side}Rotor`]>0&&<>
     <Num k={`${side}Rotor`} label="Rotor size" min={1}/>
     <Quick k={`${side}Rotor`} values={[140,160,180,183,200,203,220,223]}/>
     <ListSetting k={`${side}BrakeMount`} label="Caliper mount" options={['Post mount','Flat mount','IS','Direct','Other']}/>
     <Num k={`${side}NativeRotor`} label="Native rotor" min={0}/>
     <Stat label="Radial change" n={m[side+'RotorRise']} warn={m[side+'RotorRise']<0}/>
     <Select label="Rotor mount" value={g[`${side}RotorMount`]} options={['6-bolt','Center Lock','4-bolt']} set={n=>geo({[side+'RotorMount']:n,[side+'RotorBolts']:n==='6-bolt'?6:n==='4-bolt'?4:0})}/>
     </>}
     {side==='front'?<><PartWarnings areas={['fork']}/><Jump part="Fork">Review fork limits</Jump></>:<Jump part="Dropouts">Rear interface</Jump>}
   </Section>)}
 </>
}
function Cargo(){
 const v=useV(),{g,geo}=v
 return <>
  <LoadoutPanel/>
  <MountControls/>
  <Section name="Stay & offset mounts">
   <Button disabled={v.s.routes.length>62} onClick={()=>{v.setSub('bottleRow');v.setModal('routes')}}>Add a bottle boss row</Button>
   <Hint>Set the pitch and clock on any main tube, stay or brace. Use this for side, under-tube or mirrored rows. Check actual cage fit separately.</Hint>
  </Section>
  <Section name="Fenders">
   <Switch label="Show fenders" value={g.fenders} set={fenders=>geo({fenders})}/>
   {g.fenders&&<>
    <Num k="frontFenderGap" label="Front tire gap" min={0}/>
    <Num k="rearFenderGap" label="Rear tire gap" min={0}/>
    <Num k="frontFenderDepth" label="Front depth" min={1}/>
    <Num k="rearFenderDepth" label="Rear depth" min={1}/>
   </>}
  </Section>
  <Section name="Racks">
   <Switch label="Front platform" value={g.frontRack} set={frontRack=>geo({frontRack})}/>
   {g.frontRack&&<><Num k="frontRackLength" label="Length" min={1}/><Num k="frontRackGap" label="Tire gap"/></>}
   <Switch label="Rear platform" value={g.rearRack} set={rearRack=>geo({rearRack})}/>
   {g.rearRack&&<><Num k="rearRackLength" label="Length" min={1}/><Num k="rearRackGap" label="Tire gap"/></>}
   {!v.layer.extras&&<Button onClick={()=>v.layers({extras:true})}>Show accessory layer</Button>}
  </Section>
 </>
}
