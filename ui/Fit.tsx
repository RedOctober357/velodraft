import React,{useState,useRef,useEffect,useMemo} from 'react'
import {Play,Pause,RotateCcw,BookmarkPlus,Trash2,ArrowRight,ArrowUpRight,UserRound,ScanLine,Orbit,Move,Activity,Check,Ruler,ClipboardList,Download} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,Stat,Metric,Section,Hint,Segment,NumberBox,Num,Select,Switch,fieldPairs,frontMethods} from './Controls'
import {SaddleControls,StemControls,Jump} from './Parts'
import {FamilySelect} from './Tubes'
import {bodyFields,legAt,FitOptions,scaledBody,checks} from './fitMath'
import {compact,fmt,fmtU,clamp,signed} from './math'
import {Doc,G,NumberKey} from './types'
import {RailTarget,PostStop,SaddleGroundTarget} from './PostFit'
function Profiles(){
 const v=useV(),{prefs,pref,g,geo}=v,riders=prefs.riders
 const [name,set]=useState(''),[confirm,warn]=useState('')
 const key=name.trim(),exists=riders.find(q=>q.name===key)
 const load=(value:string)=>{
    const q=riders.find(q=>q.name===value)
    if(q){set(q.name);geo(q.fields)}
 }
 const save=()=>{
   if(!key)return
   if(exists&&confirm!=='save'){warn('save');return}
   pref({riders:[{name:key,fields:bodyFields(g)},...riders.filter(p=>p.name!==key)]})
   v.say('Saved a local rider profile.','ok');warn('')
 }
 const remove=()=>{
   if(confirm!=='delete'){warn('delete');return}
   pref({riders:riders.filter(p=>p.name!==key)});set('');warn('')
 }
 return <>
  {riders.length>0&&<Select aria="Saved rider profiles" value="" set={load} options={[['','Load rider profile…'],...riders.map(r=>r.name)]}/>}
  <label className="fitname"><span>Rider profile</span><input type="text" placeholder="Name or shop code" value={name} onChange={e=>{set(e.target.value);warn('')}} maxLength={90}/></label>
  <div className="row">
   <Button icon={BookmarkPlus} disabled={!key} onClick={save}>{exists?(confirm==='save'?'Confirm update':'Update profile'):'Save profile'}</Button>
   {exists&&<Button icon={Trash2} kind="quiet" onClick={remove}>{confirm==='delete'?'Confirm':'Remove'}</Button>}
  </div>
  <Hint>Profiles stay on this computer. Stores measurements, position angles and shoe settings. The bike keeps its own contact points and cranks.</Hint>
 </>
}
function Body(){
 const v=useV(),{g,m,geo}=v
 const valid=g.height>g.inseam+200&&g.inseam>120&&g.foot>=70
 return <>
  <Section name="Rider measurements">
   <Num k="height" label="Height" min={300} max={3000}/>
   <Num k="inseam" label="Inseam" min={100} max={2000}/>
   <Num k="foot" label="Foot length" min={70} max={500}/>
   <Num k="riderMass" label="Rider mass" unit="kg" min={1}/>
   <Button icon={UserRound} disabled={!valid} onClick={()=>geo(scaledBody(g))}>Estimate segments</Button>
   <Hint warning={!valid}>{valid?'Scales the sample rider to height, inseam and foot length. Adjust joint-to-joint lengths below for the individual rider.':'Check height, foot length and inseam.'}</Hint>
   <Num k="femur" label="Hip to knee" min={10}/>
   <Num k="tibia" label="Knee to ankle" min={10}/>
   <Num k="torso" label="Hip to shoulder" min={10}/>
   <Num k="arm" label="Shoulder to wrist" min={20} help="Full straight arm length from shoulder joint to wrist center."/>
   <Num k="forearm" label="Elbow to wrist" min={10}/>
   <Num k="shoulders" label="Shoulder width" min={10}/>
   <Switch label="Include hand spacing" sub="Account for lateral reach" value={g.fitWidth} set={fitWidth=>geo({fitWidth})}/>
   <Stat label="Reach per side" n={m.armLateral}/>
  </Section>
  <Section name="Save & reuse"><Profiles/></Section>
  <Section name="Shoes & offsets" open={false}>
   <Num k="shoeLength" label="Shoe length" min={5}/>
   {g.bbPresent&&<Num k="cleat" label="Toe to pedal" min={0} max={g.shoeLength}/>}
   {g.bbPresent&&<Num k="pedalStack" label="Pedal stack" min={0}/>}
   <Num k="ankleFromHeel" label="Heel to ankle" min={0}/>
   <Num k="ankleAbove" label="Ankle height" min={0}/>
   <Num k="hipSetback" label="Saddle to hip X" help="Positive moves the hip back from the saddle reference."/>
   <Num k="hipRise" label="Saddle to hip Y"/>
   <Num k="wristBack" label="Wrist setback"/>
   <Num k="wristRise" label="Wrist rise"/>
  </Section>
 </>
}
function Contacts(){
 const v=useV(),{g,m,p,geo}=v
 const drive=['hands','bar','triangle'].includes(g.frontMode)
 return <>
  <Section name="Saddle">
   <SaddleControls/>
   <Button onClick={()=>v.setModal('rails')}>Saddle rail layout</Button>
   <Stat label="Effective seat angle" n={m.effectiveSeatAngle} d={2} u="°"/>
   <Num k="saddleShift" label="Rail adjustment"/>
   <Num k="saddleDepth" label="Top to rails" min={0}/>
   <RailTarget/>
   <Stat label="Post insertion" n={m.postInsertion} warn={m.postMinimumMargin<0}/>
   {g.postType==='dropper'&&<>
    <Stat label="Collar room" n={m.dropperExtension} warn={m.dropperExtension<0}/>
    <Button onClick={()=>v.setModal('post')}>OneUp V3 fit check</Button>
   </>}
   <Jump part="Seatpost">Post & clamp limits</Jump>
  </Section>
  <Section name="Bars & hands">
   <Select label="Frame driven by" value={g.frontMode} options={frontMethods as [string,string][]} set={frontMode=>geo({frontMode})}/>
   {fieldPairs[g.frontMode].map(([k,label,u])=><Num key={k} k={k} label={label} unit={u}/>)}
   {drive&&<Hint>Changing the cockpit can move the head tube in this mode.</Hint>}
   {g.stemReach>0&&<Hint>Bar position uses {g.stemReach} mm reach and {g.stemStack} mm stack. Editing length or angle switches back to nominal geometry.</Hint>}
   <Num k="stem" label="Stem length" min={0}/>
   <Num k="stemAngle" label="Stem angle" unit="°"/>
   <Num k="spacers" label="Spacers" min={0}/>
   <Num k="barAngle" label="Roll" unit="°"/>
   {g.barStyle==='drop'?<Segment label="Hand position" options={[['tops','Tops'],['hoods','Hoods'],['drops','Drops']]} value={g.handPosition} onChange={handPosition=>geo({handPosition})}/>:<>
    <Num k="barWidth" label="Width" min={1}/>
    <Num k="barRise" label="Rise"/>
    {g.barMethod==='sweep'&&<Button onClick={()=>v.setModal('bars')}>Compare bars & cuts</Button>}
   </>}
   <Stat label={g.bbPresent?'BB to grip X':'Datum to grip X'} n={m.gripX}/><Stat label={g.bbPresent?'BB to grip Y':'Datum to grip Y'} n={m.gripY}/>
   <Stat label="Hand spacing" n={m.gripSpan}/><Stat label="Saddle to bar" n={m.compartment}/>
   <Jump part="Cockpit">Cockpit details</Jump>
  </Section>
 </>
}
export function Fit(){
 const v=useV(),{g,m,geo,riding:q,fitPrefs:f,layer,layers}=v
 const [tab,switchTab]=useState('ride'),issues=checks(v.data)
 return <>
  <div className="partselect"><Segment value={tab} options={[['ride',g.bbPresent?'Posture':'Ground'],['body','Rider'],['contacts','Bike']]} onChange={switchTab} label="Rider settings"/></div>
  <div key={tab}>{tab==='body'?<Body/>:tab==='contacts'?<Contacts/>:<>
   <Section name="Riding position">
    <Num k="torsoAngle" label="Torso angle" unit="°" min={-10} max={115} help="Hip to shoulder, above horizontal."/>
    {!g.bbPresent?<><Num k="inseam" label="Inseam" min={100} max={2000}/>
     <SaddleGroundTarget/>
     <Stat label="Inseam less saddle" n={g.inseam-m.saddleAboveGround} warn={g.inseam<m.saddleAboveGround}/>
     <Stat label="Standover room" n={m.standGap} warn={m.standGap<0}/>
     <Stat label="Knee angle" n={m.fitLegs?m.kneeAngle:'Out'} u={m.fitLegs?'°':''} warn={!m.fitLegs}/>
     <Stat label="Post insertion" n={m.postInsertion} warn={m.postMinimumMargin<0}/>
     <Hint>Both feet flat with ankles below the hips. Inseam less saddle compares two vertical measurements. Check the actual rider, saddle width and shoes.</Hint>
    </>:<>
    <Num k="ankleAngle" label="Foot angle" unit="°" min={-80} max={80} help="Positive points the toe down."/>
    <Num k="crank" label="Crank length" min={5} max={600} step={2.5}/>
    <Num k="saddleHeight" label="Saddle height" value={m.saddleHeight} disabled={g.saddleMode==='xy'} min={1}/>
    {g.barStyle==='drop'&&<Segment label="Hand position" options={[['tops','Tops'],['hoods','Hoods'],['drops','Drops']]} value={g.handPosition} onChange={handPosition=>geo({handPosition})}/>}
    <Stat label="Standover room" n={m.standGap} warn={m.standGap<0}/>
    <Stat label="Knee at 3 o’clock" n={m.kneeToAxle}/>
    <Stat label="Knee range" n={fmt(m.minKnee)+' – '+fmt(m.maxKnee)} u="°" warn={!m.fitLegs}/>
    </>}
    <Stat label="Elbow angle" n={m.elbowAngle} u="°" warn={!m.fitArms}/>
    <Stat label="Leg reach left" n={m.legReserve} warn={!m.fitLegs}/>
    <Stat label="Arm reach left" n={m.armReserve} warn={!m.fitArms}/>
    {issues.map(i=><Hint key={i} warning>{i}</Hint>)}
    <button className="textlink" onClick={()=>switchTab('body')}>Rider measurements <ArrowRight size={13}/></button>
    <button className="textlink" onClick={()=>switchTab('contacts')}>Contact points <ArrowRight size={13}/></button>
   </Section>
   <Section name="Display">
     <Switch label="Show rider" value={layer.rider} set={rider=>layers({rider})}/>
     <Segment label="Appearance" options={[['body','Body'],['joints','Joints'],['both','Both']]} value={q.mode} onChange={mode=>f({mode})}/>
     {q.mode!=='joints'&&<label className="simpleRange">Opacity<input type="range" min=".1" step=".01" max="1" value={q.alpha} onChange={e=>f({alpha:+e.target.value})}/></label>}
     <Switch label="Joint angles" value={q.angles} set={angles=>f({angles})}/>
     {g.bbPresent&&<><Switch label="Knee & crank paths" value={q.track} set={track=>f({track})}/>
     <Switch label="Knee plumb line" value={q.plumb} set={plumb=>f({plumb})}/>
     <Hint>Included joint angles. Knee position is forward of the pedal spindle when positive. Uses a fixed hip and foot pitch. Treat as a geometric estimate.</Hint></>}
   </Section>
   {g.bbPresent&&<Section name="Static load estimate" open={false}>
     <Switch label="Balance point" value={q.load} set={load=>f({load})}/>
     <Num k="bikeMass" label="Bike mass" unit="kg" min={0}/>
     <button className="textlink" onClick={()=>v.setModal('weights')}>Estimated bike · {fmt(m.completeBikeMass/1000,2)} kg <ArrowUpRight size={13}/></button>
     <Num k="riderMass" label="Rider mass" unit="kg" min={1}/>
     <Num k="frontMass" label="Bike front load" unit="%" min={0} max={100}/>
     <Stat label="Total on front" n={m.frontLoad} u="%"/>
     <Stat label="Total on rear" n={100-m.frontLoad} u="%"/>
     <Hint>Approximate segment weights and the saved crank position on level ground. Check with scales.</Hint>
   </Section>}
  </>}</div>
 </>
}
export function FitTray(){
 const v=useV(),{g,m,riding:q,fitPrefs:f,angle,play,playing,setAngle,prefs}=v
 const a=angle??g.crankAngle,phase=((a%360)+360)%360
 const {kneeAngle,hipAngle,knee,pedal,reachable}=legAt(v.data,a)
 const current=useRef(a);current.current=a
 const active=g.bbPresent&&playing&&!v.modal
 useEffect(()=>{
   if(!active)return
   let frame=0,last=-1,origin=performance.now(),base=current.current
   const tick=(t:number)=>{
     if(t-last>25){setAngle((base-(t-origin)*q.speed*.006)%360);last=t}
     frame=requestAnimationFrame(tick)
   }
   frame=requestAnimationFrame(tick)
   return()=>cancelAnimationFrame(frame)
 },[active,q.speed])
 const preview=(n:number)=>{play(false);setAngle(n)}
 if(!g.bbPresent){
    const size=(name:string,n:number)=><Metric name={name} value={fmtU(n,prefs.unit,prefs.digits)} unit={prefs.unit}/>
    return <div className="fittray"><div className="overview">
      {size('Saddle above ground',m.saddleAboveGround)}
      {size('Inseam',g.inseam)}
      {size('Standover room',m.standGap)}
      {size('Saddle to hands X',m.gripX-m.saddleX)}
      {size('Drop to hands',m.saddleY-m.gripY)}
      <Metric name="Elbow" value={m.fitArms?m.elbowAngle:'Out'} unit={m.fitArms?'°':''}/>
    </div></div>
 }
 return <div className="fittray">
   <div className="fitcontrols">
    <IconButton title={playing?'Pause pedaling':'Play pedaling'} icon={playing?Pause:Play} active={playing} onClick={()=>play(!playing)}/>
    <span className="anglelabel">{fmt(phase,0)}°</span>
    <input type="range" aria-label="Crank position" min="0" max="360" value={phase} onChange={e=>preview(+e.target.value)}/>
    <Segment label="Pedal clock position" value={String(phase)} options={[['90','12'],['0','3'],['270','6'],['180','9']]} onChange={n=>preview(+n)}/>
    <Select inline aria="Playback speed" value={String(q.speed)} set={n=>f({speed:+n})} options={[15,30,50,60,75,90,110].map(n=>[String(n),n+' rpm'] as const)}/>
    <Button onClick={()=>preview(m.peakKneeAngleAt)}>Max extension</Button>
    <IconButton title="Restore saved crank angle" icon={RotateCcw} onClick={()=>{play(false);setAngle(undefined)}}/>
    <Button icon={Check} onClick={()=>{play(false);v.geo({crankAngle:phase});setAngle(undefined)}} disabled={angle==null}>Set pose</Button>
   </div>
   <div className="overview">
    <Metric name="Knee" value={reachable?kneeAngle:'Out'} unit={reachable?'°':''} highlight/>
    <Metric name="Hip" value={hipAngle} unit="°"/>
    <Metric name="Elbow" value={m.fitArms?m.elbowAngle:'Out'} unit={m.fitArms?'°':''}/>
    <Metric name="Knee vs pedal" value={fmtU(knee.x-pedal.x,prefs.unit,prefs.digits)} unit={prefs.unit}/>
    <Metric name="Saddle to hands X" value={fmtU(m.gripX-m.saddleX,prefs.unit,prefs.digits)} unit={prefs.unit}/>
    <Metric name="Drop to hands" value={fmtU(m.saddleY-m.gripY,prefs.unit,prefs.digits)} unit={prefs.unit}/>
   </div>
 </div>
}
