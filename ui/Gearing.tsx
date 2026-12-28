import React,{useEffect,useState} from 'react'
import {useV} from './studio'
import {Button,Stat,NumberBox,Segment,Switch,ModalBox,Metric,Hint} from './Controls'
import {compact,fmt,signed,clamp} from './math'
import {gearData,rings,cogList,centerForLoop,loopPitches} from './partData'
import {Check,ArrowRight,Settings} from 'lucide-react'
import {G} from './types'
export function GearDialog(){
 const v=useV(),{g,m}=v,geared=g.drive==='derailleur',belt=g.drive==='belt'
 const cogs=cogList(g)
 const [cadence,spin]=useState(90),[mph,units]=useState(v.prefs.unit==='in')
 const [ring,change]=useState(g.ring),[cog,choose]=useState(cogs.includes(g.sprocket)?g.sprocket:cogs[0])
 const [show,setShow]=useState('ratio')
 const nearest=Math.round(loopPitches(m.chainstay,ring,cog,g.chainPitch)/(belt?1:2))*(belt?1:2)
 const [pitches,links]=useState(nearest),[move,apply]=useState(false)
 useEffect(()=>{links(nearest);apply(false)},[ring,cog])
 const target=centerForLoop(pitches,ring,cog,g.chainPitch)
 const moveOK=Number.isFinite(target)&&target>Math.abs(m.drop)+.01&&target>=40&&target<2000
 const a=gearData(g,ring,cog,cadence),now=gearData(g,g.ring,cog,cadence),max=gearData(g,ring,cogs[0],cadence),min=gearData(g,ring,cogs.at(-1)!,cadence)
 const speed=(x:number)=>x*(mph?.621371192:1)
 const unit=mph?'mph':'km/h',display=show==='ratio'
 const accept=async()=>{
   const changes:Partial<G>={ring,sprocket:cog}
   if(!geared){Object.assign(changes,{smallCog:cog,bigCog:cog,cassette:String(cog)})}
   if(move&&moveOK&&!geared){Object.assign(changes,{rearMode:'length',chainstay:target,seatOffset:m.seatOffset})}
   await v.geo(changes);v.dismiss()
 }
 const invalid=!Number.isInteger(ring)||ring<5||!Number.isInteger(cog)||cog<5||move&&!moveOK
 return <ModalBox units wide extra="gearDialog" title={geared?'Gear chart & cadence':'Gearing & axle position'} tag={geared?g.gearCount+' speed · '+g.freehub:belt?'Single ratio · belt':'Single speed · chain'} foot={<>
   <span className="minor">{ring}T × {cog}T · {fmt(a.ratio,3)} : 1 {move&&moveOK?' · rear center '+fmt(target)+' mm':''}</span><span className="grow"/>
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button icon={Check} kind="primary" onClick={accept} disabled={invalid}>{move?'Apply gear and rear center':'Apply gear'}</Button></>}>
  <div className="gearlayout">
   <div className="gearconfig">
     <NumberBox label="Main ring" unit="T" v={ring} set={n=>change(Math.round(n))} min={5} max={220} digits={0}/>
     <div className="quickValues">{[...new Set([...rings(g),28,30,32,34,36,38])].sort((a,b)=>a-b).map(n=><button key={n} className={ring===n?'active':''} onClick={()=>change(n)}>{n}</button>)}</div>
     {g.ring2>0&&<Hint>Applying a new main ring keeps your other rings. Use this chart to preview a single ring at a time.</Hint>}
     {!geared&&<NumberBox label="Rear sprocket" unit="T" v={cog} set={n=>choose(Math.round(n))} min={5} max={120} digits={0}/>}
     <NumberBox label="Cadence" unit="rpm" v={cadence} set={spin} min={1} max={250}/>
     <input type="range" aria-label="Rider cadence" value={cadence} min={30} max={150} onChange={e=>spin(+e.target.value)}/>
     <Segment label="Speed units" value={mph?'mph':'km/h'} options={['km/h','mph'].map(s=>[s,s] as const)} onChange={s=>units(s==='mph')}/>
     <Stat label="Tire OD" n={g.rearDia}/>
     <Stat label="Crank" n={g.crank}/>
     <Stat label="Rear center" n={m.chainstay}/>
     {geared?<><Stat label="Range on this ring" n={100*max.ratio/min.ratio} u="%"/>
      <Stat label="Low gear" n={speed(min.speed)} u={unit}/>
      <Stat label="High gear" n={speed(max.speed)} u={unit}/>
      <Hint>Pick a row to preview a cog. Speed uses nominal rolling diameter. Actual rollout varies with tire pressure and load.</Hint></>:<>
       <Stat label="Pitch" n={g.chainPitch}/><Stat label="Loop pitches" n={loopPitches(m.chainstay,ring,cog,g.chainPitch)} u="" d={3}/>
       <Hint>Idealized pitch circles for two sprockets. Allow for adjustment, tension and actual component dimensions.</Hint>
      </>}
   </div>
   <div className="gearbody">
    <div className="postmetrics">
     <Metric name="Gear inches" value={a.gear} unit="in"/>
     <Metric name="Gain ratio" value={a.gain} unit="" digits={2}/>
     <Metric name="Rollout" value={a.rollout/1000} unit="m" digits={2}/>
     <Metric name={compact(cadence)+' rpm'} value={speed(a.speed)} unit={unit} highlight/>
    </div>
    {geared?<>
      <div className="gearhead"><span className="overline">Selected ring · {ring} teeth</span>
       <Segment value={show} options={[['ratio','Ratios'],['cadence','Speed by cadence']]} onChange={setShow}/></div>
      <div className="gearlist"><table className="table geartable"><thead><tr>
       <th>Cog</th>{(display?['Step','Ratio','Gear in','m / rev','Gain']:[45,60,75,90,105].map(x=>x+' rpm')).map(key=><th key={key}>{key}</th>)}<th>{unit}</th><th>{compact(cadence)} rpm</th>
      </tr></thead>
      <tbody>{cogs.map((n,i)=>{
       const a=gearData(g,ring,n,cadence)
       return <tr key={n} className={n===cog?'hot':''} tabIndex={0} onClick={()=>choose(n)} onKeyDown={e=>{if(e.key==='Enter')choose(n)}}>
        <td>{n}T</td>
        {display?<><td>{i?fmt(100*(n/cogs[i-1]-1))+'%':'–'}</td><td>{fmt(a.ratio,2)}</td><td>{fmt(a.gear)}</td><td>{fmt(a.rollout/1000,2)}</td><td>{fmt(a.gain,2)}</td></>:
         [45,60,75,90,105].map(rpm=><td key={rpm}>{fmt(speed(a.speed)*rpm/cadence)}</td>)}
        <td>{fmt(speed(a.speed))}</td><td className="gearbar"><div style={{width:100*a.speed/max.speed+'%'}}/></td>
       </tr>
      })}</tbody></table></div>
      {cogs.length!==g.gearCount&&<Hint warning>Only the selected cog is shown. Check the ordered tooth list and cog count in Drivetrain.</Hint>}
      <Hint>Step is the percent increase in teeth over the previous cog. Gain ratio uses rolling radius and crank length. Speed bars use the selected cadence.</Hint>
    </>:<>
     <div className="gearhead"><span className="overline">Axle adjustment · mm</span><NumberBox v={pitches} label={belt?'Belt teeth':'Links'} unit="" set={n=>links(Math.round(n))} min={1} max={500} digits={0} step={belt?1:2}/></div>
     <div className="gearlist"><table className="table geartable">
      <thead><tr><th>{belt?'Teeth':'Pitches'}</th><th>Loop length</th><th>Rear center</th><th>Change</th><th>Horizontal X</th></tr></thead>
      <tbody>{Array.from({length:7},(_,i)=>pitches+(i-3)*(belt?1:2)).filter(n=>n>0).map(n=>{
        const cc=centerForLoop(n,ring,cog,g.chainPitch)
        return <tr key={n} tabIndex={0} className={pitches===n?'hot':''} onClick={()=>links(n)} onKeyDown={e=>{if(e.key==='Enter')links(n)}}>
         <td>{n}</td><td>{fmt(n*g.chainPitch)}</td><td>{fmt(cc,2)}</td><td>{signed(cc-m.chainstay,2)}</td><td>{fmt(Math.sqrt(cc*cc-m.drop*m.drop),2)}</td>
        </tr>
      })}</tbody>
     </table></div>
     {!belt&&pitches%2!==0&&<Hint warning>Odd pitch count. Check half-link availability and compatibility.</Hint>}
     {!moveOK&&<Hint warning>Loop length or center distance is outside this layout range.</Hint>}
     <Switch label="Also set the rear center" sub="Changes the rear constraint to direct length when you apply. Recheck both stays." value={move} set={apply}/>
     <Hint>Choose a length you can source. A belt may need a frame split. Check installation allowance and sliding dropout range separately.</Hint>
    </>}
    {ring!==g.ring&&<Hint warning>Main ring changes by {signed(ring-g.ring,0)} teeth. Check the chainstay envelope again after applying.</Hint>}
   </div>
  </div>
 </ModalBox>
}
