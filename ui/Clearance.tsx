import React,{useMemo,useState} from 'react'
import {ArrowRight,Route,ScanLine,ChartLine,Settings2,TriangleAlert,CircleDot,Ruler,Layers3,Focus,ChevronRight,PanelLeft,SlidersHorizontal} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,Hint,Num,Stat,Segment,Metric,Section,Select,NumberBox} from './Controls'
import {Contact,Scene,shopName,shortName,profile} from './types'
import {WorkPrint,WorkHeader,WorkReveal} from './Stays'
import {gapKey,gapMap,gapLocation,hardware,condition,gapColor,ringName} from './print/gaps'
import {SheetPreview} from './print/svg'
import {compactU,fmtU} from './math'

function EnvelopeControls({active:q}:{active:Contact}){
 const v=useV(),{m,g,geo}=v
 const {unit,digits}=v.prefs,length=(n:number)=>compactU(n,unit,digits)+' '+unit
 const [tab,focus]=useState('auto')
 const key=tab==='auto'?q.kind:tab
 const input=(id:string)=>{focus(id);const match=v.s.gaps.find(c=>c.kind===id);if(match&&q.kind!==id)v.selectGap(gapKey(match))}
 const names=[['tire','Tire'],['ring','Rings'],['arm','Cranks']] as const
 return <aside className="inspector shopcol">
   <WorkHeader title="Clearance"/>
   <div className="pinControls">
     <Num k="minGap" label="Target gap" min={0} max={99}/>
     {g.bbPresent&&<Button icon={ScanLine} kind="subtle" onClick={()=>v.setModal('yokeClearance')}>Yoke clearance</Button>}
     <Segment value={key} options={names} onChange={input} label="Clearance inputs"/>
   </div>
   <div className="scroll" key={key}>
    {key!=='tire'&&g.referenceCrank&&<Section name="Reference crank">
       <Hint warning>The source drawing hid the crankset. Confirm the actual chainline, tooth count, arm shape and Q factor before relying on these gaps.</Hint>
       <Button onClick={()=>v.pick('drive')}>Choose installed crank</Button>
       <Button onClick={()=>geo({referenceCrank:false})}>I checked these dimensions</Button>
     </Section>}
    {key==='tire'?<>
     <Section name="Mounted rear tire">
      <Num k="rearTire" label="Actual width" min={1}/>
      <Num k="rearDia" label="Outside diameter" min={g.rearBsd+1}/>
      <Stat label="Bead diameter" n={g.rearBsd}/>
      <Stat label="Height above bead" n={(g.rearDia-g.rearBsd)/2}/>
      <Hint>Use the inflated tire on the intended rim, including its widest knobs. This view uses a round tire section.</Hint>
     </Section>
     <Section name="Other tire gaps">
      <Stat label="Seat tube" n={m.seatTireGap} d={2} warn={m.seatTireGap<g.minGap}/>
      {g.bbPresent&&<Stat label="BB shell" n={m.bbTireGap} d={2} warn={m.bbTireGap<g.minGap}/>}
      {g.enableCSBridge&&<Stat label="Chainstay bridge" n={m.bridgeCSClear} d={2} warn={m.bridgeCSClear<g.minGap}/>}
      {g.enableSSBridge&&<Stat label="Seatstay bridge" n={m.bridgeSSClear} d={2} warn={m.bridgeSSClear<g.minGap}/>}
      <Button onClick={()=>{v.inspect('Wheels');v.setTopic('Rear')}}>Rear wheel settings</Button>
     </Section>
    </>:!g.bbPresent?<Hint>This design has no BB. Enable it to check crank and ring spacing.</Hint>:key==='ring'?<>
     <Section name="Chainring position">
      {(g.ring2>0||g.ring3>0)&&<Select label="Chainline to" inline value={g.chainlineMid?'mid':'outer'} set={v=>geo({chainlineMid:v==='mid',chainLine:m.outerRingLine-(v==='mid'?g.ringSpacing*((g.ring2>0?1:0)+(g.ring3>0?1:0))/2:0)})} options={[['mid','Set midpoint'],['outer','Outer ring']]}/>}
      <Num k="chainLine" label="Chainline" min={1}/>
      <Num k="ringThick" label="Ring thickness" min={.1} max={60}/>
      <Select label="OD estimate" inline value={g.legacyRingProfile?'import':'shop'} set={v=>geo({legacyRingProfile:v==='import'})} options={[['shop','Pitch + '+length(8)],['import','Imported profile']]}/>
      {(g.ring2>0||g.ring3>0)&&<Num k="ringSpacing" label="Center spacing" min={0}/>}
     </Section>
     {v.s.gaps.filter(c=>c.kind==='ring').map(c=><Section key={c.index} name={ringName(c)}>
      <Num k={c.index===0?'ring':c.index===1?'ring2':'ring3'} label="Teeth" min={5} max={220} unit="T" digits={0}/>
      <Num k={c.index===0?'ringDia':c.index===1?'innerRingDia':'thirdRingDia'} label="Measured OD" min={0} max={1200}/>
      <Stat label={c.measured?'Using measured OD':'Estimated OD'} n={2*c.high} d={2}/>
      <Stat label="Inboard face" n={c.face} d={2}/>
     </Section>)}
     <Section name="Assumptions"><Hint>{g.legacyRingProfile?'Zero OD uses the imported tooth profile estimate.':'Zero OD uses pitch diameter plus '+length(8)+'.'} The check uses the outer {length(14)} band. Changing tooth count clears the measured OD. Confirm chain, spider, bolts and ring profile separately.</Hint></Section>
    </>:<>
     <Section name="Crank arms">
      <Num k="crank" label="Crank length" min={1}/>
      <Num k="qFactor" label="Q factor" min={1}/>
      <Button onClick={()=>v.setModal('arms')}>Arm shape & boots</Button>
      {q.origin&&<Hint>{q.origin} · {compactU(q.low,unit,digits)}–{length(q.high)} from the BB axis. {q.origin.startsWith('SRAM')?'Confirm the drive root and guard separately.':''}</Hint>}
      {v.s.issues.filter(i=>i.area==='crank').map((p,i)=><Hint key={i} warning>{p.text}</Hint>)}
      {q.origin==='Flat estimate'&&<>
      <Num k="crankThick" label="Arm thickness" min={1}/>
      <Stat label="Inside face to center" n={g.qFactor/2-g.crankThick} d={2}/>
      <Hint>Models a symmetric pair with a flat inside face over the selected radius range. Use the thickest section within that range.</Hint>
      <Num k="crankCheckStart" label="Start radius" min={0}/>
      <Num k="crankCheckEnd" label="End radius" min={0}/>
      <Stat label="Effective start" n={g.crankCheckStart||g.crank*.65}/>
      <Stat label="Effective end" n={g.crankCheckEnd||g.crank+15}/>
      <Hint warning={(g.crankCheckStart||g.crank*.65)>=(g.crankCheckEnd||g.crank+15)}>Set a radius to zero for defaults of 65% of crank length through {length(15)} past the pedal axis. Check the actual crank shape.</Hint>
      </>}
     </Section>
    </>}
    {g.yoke&&<Section name="Yoke"><Hint warning>The yoke is a joint datum. Check its actual shape against the tire, ring and crank separately.</Hint></Section>}
   </div>
 </aside>
}
export function Clearance(){
 const v=useV(),{g,doc,s,gapSelection,selectGap}=v
 const {unit,digits}=v.prefs,length=(n:number)=>fmtU(n,unit,digits),span=(n:number)=>compactU(n,unit,digits)
 const gaps=s.gaps
 const c=gaps.find(a=>gapKey(a)===gapSelection)??gaps.reduce((a,b)=>!a.valid?a:!b.valid||b.gap<a.gap?b:a)
 const [wide,fit]=useState(false)
 const {map,location}=useMemo(()=>({map:gapMap(v.data,c,wide),location:gapLocation(v.data,c)}),[v.data,c,wide])
 const edit=()=>{v.setStay(c.id);v.go('Stays')}
 const color=gapColor(v.data,c)
 const marker=c.kind==='tire'?'Tire section':c.kind==='ring'?c.measured?'Measured ring OD':'Estimated ring OD':'Arm sweep'
 return <>
  {!v.collapsed&&<EnvelopeControls key={c.kind} active={c}/>}
  <div className="shopspace">
   <div className="shopbar">
    <WorkReveal/>
    <h2>{hardware(v.data,c)}<span className="sep">/</span><span className="minor">{shopName(c.id)}</span></h2>
    <div className="grow"/>
    <Button icon={ChartLine} onClick={()=>{if(c.kind==='arm'){v.setModal('arms');return}v.setSub(c.kind==='ring'?'Rings':'Tires');v.setModal('limits')}}>{c.kind==='arm'?'Arm measurements':'Compare sizes'}</Button>
    <Button icon={Route} onClick={edit}>Edit stay</Button>
    <WorkPrint what="Clearance" label="Clearance PDF"/>
   </div>
   <div className="shopdeck gapDeck">
    <div className="shopmetrics">
     <div style={{color:c.gap<g.minGap||!c.valid?'var(--error)':'var(--success)'}}><Metric name={condition(v.data,c)} value={c.valid?c.gap:'Hold'} unit={c.valid?'mm':''} digits={2}/></div>
     <Metric name="From dropout A" value={c.valid?c.station:'—'} digits={2}/>
     <Metric name="Stay H × W" value={span(c.h)+' × '+span(c.w)} unit={unit}/>
     <Metric name={marker} value={c.kind==='tire'?span(c.thickness)+' × Ø'+span(c.high*2):c.kind==='ring'?span(c.high*2):span(c.low)+' – '+span(c.high)} unit={unit}/>
    </div>
    <div className="shopcard gapCard">
     <div className="runTitle gapHead">
      <b>Closest approach{unit==='in'&&' · Maps in mm'}</b>
      <div className="gapLegend"><i/>Stay<i/>Part<i/>Target</div>
      <span className="grow"/>
      <Segment label="Map extent" value={wide?'wide':'detail'} onChange={s=>fit(s==='wide')} options={[['detail','Detail'],['wide','Wider view']]}/>
     </div>
     <div className="gapPictures">
      <SheetPreview sheet={map}/>
      <SheetPreview sheet={location}/>
     </div>
     <div className="gapCaption">
       <span>{c.valid?'Follow the tube centerline from A. The colored line shows the shortest gap.':'Resolve the stay bends before relying on this estimate.'}</span>
       <strong>{c.valid?length(Math.abs(c.gap-g.minGap))+' '+unit+' '+(c.gap<g.minGap?'below':'above')+' target':'Hold'}</strong>
     </div>
    </div>
    <section className="shopcard">
      <div className="runTitle"><b>Rear triangle</b><span className="minor">Select a row to inspect</span><div className="grow"/><button className="textlink" onClick={()=>selectGap('')}>Show limiting gap</button></div>
      <div className="gapTable">
       <table className="table">
        <thead><tr><th>Part</th><th>Stay</th><th>From A ({unit})</th><th>Clearance</th><th>Target margin ({unit})</th><th>Review</th></tr></thead>
        <tbody>{gaps.map(a=>{
         const key=gapKey(a),active=key===gapKey(c),bad=!a.valid||a.gap<g.minGap
         return <tr className={active?'active':''} key={key} onClick={()=>selectGap(key)}>
          <td><button aria-label={hardware(v.data,a)+' · '+shopName(a.id)} aria-pressed={active}>{hardware(v.data,a)}</button></td>
          <td>{shopName(a.id)}</td>
          <td>{a.valid?length(a.station):'—'}</td>
          <td><b>{a.valid?length(a.gap)+' '+unit:'HOLD'}</b></td>
          <td>{a.valid?(a.gap>g.minGap?'+':'')+length(a.gap-g.minGap):'—'}</td>
          <td className={bad?'warn':'good'}>{condition(v.data,a)}</td>
         </tr>
        })}</tbody>
       </table>
      </div>
    </section>
    <div className="gapFine">Static radial projection. Verify the built frame with the actual components, allowing for flex, movement and mud.</div>
   </div>
  </div>
 </>
}

