import React from 'react'
import {CornerDownRight,ArrowUpRight,ArrowRight,Settings2,Plus,PenLine} from 'lucide-react'
import {useV} from './studio'
import {NumberKey,G} from './types'
import {Section,Select,Segment,Hint,Num,Stat,Switch,Button,IconButton,fieldPairs,frontMethods,NumberBox} from './Controls'
import {compact} from './math'
export function Geometry(){
 const {doc,g,m,s,go,geo,prefs,patch,inspect,setTopic,setId,setModal}=useV()
 const locked=!!doc.setups?.locked
 return <>
  {locked&&<Hint>Frame locked. Change wheels, fork or sag to see the new riding geometry. Unlock above the drawing to edit tubing.</Hint>}
  <Section name="Front triangle">
   <fieldset className="solidLock" disabled={locked}><div className="sectionbody">
   <Select aria="Front end method" accent value={g.frontMode} set={frontMode=>geo({frontMode})} options={frontMethods as [string,string][]}/>
   {fieldPairs[g.frontMode].map(([k,label,u])=><Num key={k} k={k} label={label} unit={u}/>)}
   <Num k="headAngle" label="Head angle" unit="°" min={30} max={115}/>
   <Num k="seatAngle" label="Seat angle" unit="°" value={m.seatAngle} disabled={g.saddleMode==='xy'} min={30} max={115}/>
   {g.saddleMode==='xy'&&<button className="textlink" onClick={()=>geo({saddleMode:'polar'})}>Drive by seat angle</button>}
   <div className="fieldpair"><label>Seat tube</label><Segment value={g.seatMode} onChange={seatMode=>geo({seatMode})} options={[['cc','C–C'],['ct','C–T']]} label="Seat tube measured to"/></div>
   <Num k="seatLength" label={g.seatMode==='cc'?'Center to center':'Center to top'}/>
   </div></fieldset>
  </Section>
  <Button icon={ArrowUpRight} onClick={()=>go('Size run')}>Frame family</Button>
  <Button icon={ArrowUpRight} onClick={()=>go('Tandem')}>Tandem layout</Button>
  <Section name="Rear triangle">
   <fieldset className="solidLock" disabled={locked}><div className="sectionbody">
   <Select aria="Rear end method" value={g.rearMode} set={rearMode=>geo({rearMode})} options={[['length','Chainstay length'],['horizontal','Horizontal rear-center'],['gap',g.bbPresent?'Tire gap to seat tube or BB':'Tire gap to seat tube'],['axle','Chainstay + axle to seat']]}/>
   {g.rearMode==='gap'?<Num k="wheelGap" label="Wheel gap"/>:g.rearMode==='horizontal'?<Num k="chainX" label="Horizontal rear"/>:<Num k="chainstay" label="Chainstay"/>}
   {g.rearMode==='axle'&&<Num k="axleToSeat" label="Axle to seat"/>}
   <Num k="hubWidth" label="Rear hub spacing" min={30}/>
   <Stat label={'Seat tube gap'+(!m.gapAtBB&&g.bbPresent?' · limit':'')} n={m.seatTireGap} warn={m.seatTireGap<g.minGap}/>
   {g.bbPresent&&<Stat label={'BB shell gap'+(m.gapAtBB?' · limit':'')} n={m.bbTireGap} warn={m.bbTireGap<g.minGap}/>}
   {g.rearMode==='gap'&&<Hint>{g.bbPresent?'The smaller of these gaps sets the chainstay length.':'The seat tube gap sets the chainstay length.'} Check the stays separately.</Hint>}
   </div></fieldset>
  </Section>
  <Section name={g.bbPresent?'Bottom bracket':'Footrest & datum'}>
   <fieldset className="solidLock" disabled={locked}><div className="sectionbody">
    {!g.bbPresent?<><Segment value={g.bbMode} onChange={bbMode=>geo({bbMode})} options={[['drop','Drop'],['height','Height']]} label="Frame datum"/>
     {g.bbMode==='drop'?<Num k="drop" label="Drop from axle"/>:<NumberBox label="Datum height" convert={prefs.unit} v={m.bbHeight} set={bbHeight=>geo({bbMode:'height',bbHeight})}/>}
     <Num k="footrestWidth" label="Footrest width" min={0} max={500}/>
     {g.footrestWidth>0&&<>
      <Num k="footrestLength" label="Length" min={1} max={500}/>
      <Num k="footrestDepth" label="Depth" min={1} max={100}/>
      <Stat label="Ground clearance" n={m.footrestClearance} warn={m.footrestClearance<=0}/>
      <Stat label="Rear tire gap" n={m.rearFootrestGap} warn={m.rearFootrestGap<g.minGap}/>
     </>}
     <Stat label="Saddle above ground" n={s.p.saddle.y+m.bbHeight}/>
     <Hint>Width zero hides the platform. The top face is centered at the frame origin. Check the joints and mounts separately.</Hint></>:<>
    <Segment value={g.bbMode} onChange={bbMode=>geo({bbMode})} options={[['drop','Drop'],['height','Height'],['pedal','Pedal']]} label="Bottom bracket reference"/>
    {g.bbMode==='drop'?<Num k="drop" label="BB drop"/>:g.bbMode==='height'?<Num k="bbHeight" label="BB height"/>:<Num k="pedalHeight" label="Pedal axis height"/>}
    <Num k="bbWidth" label="Shell width"/>
    <Stat label={g.bbMode==='height'?'BB drop':'BB height'} n={g.bbMode==='height'?m.drop:m.bbHeight}/>
    </>}
   </div></fieldset>
  </Section>
  <Section name="Fork & steering">
   <Select aria="Length reference" set={forkMode=>geo({forkMode})} value={g.forkMode} options={[['direct','Axle to crown · direct'],['axial','Along steering axis']]}/>
   <Num k="forkLength" label="Fork length"/><Num k="rake" label="Offset"/>
   {g.forkType==='suspension'&&<><Num k="travel" label="Travel"/><Num k="sag" label="Sag"/><Stat label="Sag" n={100*g.sag/g.travel} u="%"/></>}
   <Stat label="Mechanical trail" n={m.mechTrail}/>
   <button className="textlink" onClick={()=>{inspect('Parts');setTopic('Fork')}}>Fork & headset options <ArrowRight size={14}/></button>
  </Section>
  <Section name="Tube extensions">
   <fieldset className="solidLock" disabled={locked}><div className="sectionbody">
   <Segment value={g.extMode} onChange={extMode=>geo({extMode})} options={[['center','From center'],['edge','From edge']]}/>
   <Num k="seatExt" label="Seat tube"/>
   <Num k="upperExt" label="Upper head"/>
   <Num k="lowerExt" label="Lower head"/>
   <Num k="seatOffset" label={g.bbPresent?'ST offset at BB':'ST offset at datum'} disabled={g.rearMode==='axle'} value={m.seatOffset}/>
   <Num k="downOffset" label={g.bbPresent?'DT offset at BB':'DT offset at datum'}/>
   <Hint>Offsets are perpendicular to the tube axis. Switch references without moving the frame.</Hint>
   </div></fieldset>
  </Section>
  <Section name="Frame layout" open={false}>
   <fieldset className="solidLock" disabled={locked}><div className="sectionbody">
   <Switch label="Top tube" value={g.topPresent} set={topPresent=>geo({topPresent})}/>
   <Switch label="Down tube" value={g.downPresent} set={downPresent=>geo({downPresent})}/>
   <Switch label="Bottom bracket" value={g.bbPresent} set={bbPresent=>geo({bbPresent})}/>
   <Switch label="Cross brace" value={g.brace} set={brace=>geo({brace})}/>
   <Button onClick={()=>setModal('extraTubes')}>Extra tubes</Button>
   {g.brace&&<><Num k="braceA" label={g.bbPresent?'From BB on seat':'From datum on seat'}/><Num k="braceB" label={g.bbPresent?'From BB on down':'From datum on down'}/><Button onClick={()=>{inspect('Tubes');setId('brace')}}>Edit brace</Button></>}
   </div></fieldset>
   <Select label="Standover point" value={g.standoverMode} set={standoverMode=>geo({standoverMode})} options={[['percent','Along top tube'],['edges','Midpoint between edges'],['x',g.bbPresent?'Horizontal distance from BB':'Horizontal distance from datum']]}/>
   {g.standoverMode==='x'?<Num k="standoverX" label={g.bbPresent?'Distance from BB':'Distance from datum'}/>:g.standoverMode==='percent'?<Num k="standoverAt" min={0} max={100} label="From seat tube" unit="%"/>:null}
  </Section>
 </>
}

