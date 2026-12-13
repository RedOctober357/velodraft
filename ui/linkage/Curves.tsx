import React,{useState} from 'react'
import {ArrowRight} from 'lucide-react'
import {Button,Hint,NumberBox,Select,Switch,Segment} from '../Controls'
import {compact} from '../math'
import {Axis,probes,Pair,Report,val,Ground} from './model'
import {Section,Metric,ShockControls} from './Design'
import {useStudy} from './session'
import {Plot,Var,keys,niceName,read,channels,axisVal,showVar} from './Plot'
import {Diagram} from './Diagram'

export function DriveSettings(){
 const {scene,a,r,change,apply}=useStudy()
 const g=scene.doc.design.g
 return <>
 <Section title="Drivetrain">
  <NumberBox label="Chainring" v={g.ring} unit="T" min={12} max={90} set={n=>apply({g:{ring:Math.round(n)}})}/>
  <Select label="Rear cog" value={String(a.cog)} options={r.gears.map(({cog})=>[String(cog),cog+' teeth'])} set={n=>change({cog:+n})}/>
  <NumberBox label="Trial cog" unit="T" v={a.cog} min={8} max={65} set={n=>change({cog:Math.round(n)})}/>
  <Select label="Chain path" value={a.chain} options={[['direct','Direct'],['fixed','Frame idler'],['arm','Arm idler'],...(a.layout==='direct'?[]:[['rocker','Rocker idler'] as const]),['none','No drive']]} set={s=>change({chain:s as typeof a.chain})}/>
  {r.setup.points.I&&<>
   <NumberBox label="Idler" unit="T" v={a.idlerTeeth} min={8} max={60} set={n=>change({idlerTeeth:Math.round(n)})}/>
   <Switch label="Chain below idler" value={a.under} set={under=>change({under})}/>
   <small>Move point I in Layout.</small>
  </>}
  <Select label="Freehub" value={a.hub} set={n=>change({hub:n as typeof a.hub})} options={[['fixed','Locked'],['rolling','Rolling'],['coasting','Coasting']]}/>
  <small>Positive kickback is backward crank motion. Rolling fixes the front contact along the ground. No engaged kickback is reported while coasting.</small>
 </Section>
 <Section title="Force references">
  <NumberBox label="CG height" v={a.cgHeight} set={cgHeight=>change({cgHeight})} min={100} max={3000}/>
  <Select label="Combined CG" value={a.center} set={n=>change({center:n as typeof a.center})} options={[['constant','Constant height'],['frame','Fixed to frame']]}/>
  {a.center==='frame'&&<NumberBox label="CG X from BB" v={a.cgX} set={cgX=>change({cgX})} min={-1200} max={1800}/>}
  <Select label="Ground" value={a.reference} set={n=>change({reference:n as typeof a.reference})} options={[['level','Level contacts'],['fixed','Fixed frame']]}/>
  <Select label="Fork" value={a.fork} set={n=>change({fork:n as typeof a.fork})} options={[['extended','Full extension'],['static','Fixed at sag'],['paired','Paired stroke']]}/>
  {g.forkType==='suspension'&&<NumberBox label="Fork sag" v={g.sag} min={0} max={g.travel} set={sag=>apply({g:{sag}})}/>}
  <Select label="Brake" value={a.brake} set={n=>change({brake:n as typeof a.brake})} options={[['carrier','On carrier'],['arm','Floating arm'],['none','No rear brake']]}/>
  <small>{a.brake==='arm'?'Move M and N in Layout. ':''}100% offsets the idealized rear suspension response to load transfer. Rider motion, friction, damping and impacts are excluded.</small>
 </Section>
 </>
}
export const geoRows:[keyof Omit<Ground,'front'>,string,string][]=[
 ['fork','Fork compression','mm'],['bb','BB height','mm'],['pedal','Pedal clearance','mm'],['head','Head angle','°'],['seat','Seat angle','°'],['reach','Reach','mm'],['stack','Stack','mm'],['wheelbase','Wheelbase','mm'],['trail','Trail','mm'],['pitch','Pitch','°']
]
export function RideTable({r}:{r:Report}){
 return <table className="motionTable">
 <thead><tr><th>Bike position</th><th>Top</th><th>Sag</th><th>Bottom</th></tr></thead>
 <tbody>{geoRows.map(([k,title,u])=><tr key={k}><td>{title} · {u}</td>{r.bike.map((q,i)=><td key={i}>{val(q[k],u==='°'?2:1)}</td>)}</tr>)}</tbody></table>
}
const groups:Record<string,Var[]>={
 Overview:['lr','dx','squat','rise','kick','growth'],
 Drive:['squat','kick','growth','center','rise','dx'],
 Spring:['lr','pathLr','shockForce','wheel','rate','groundLr'],
 Geometry:['bb','head','seat','trail','span','pedal'],
 Motion:['travel','path','dx','icx','icy','fork']
}
export function Curves(){
 const c=useStudy(),{a,r,row,pin,index}=c
 const [axis,changeAxis]=useState<Axis>('travel'),[gears,all]=useState(true)
 const [group,series]=useState('Overview'),[variable,plot]=useState<Var>('lr')
 const compare=pin?.r.rows[Math.round(index/(r.rows.length-1)*(pin.r.rows.length-1))]
 return <div className="motionColumns curves">
  <div className="motionSidebar">
   <DriveSettings/>
   <Section title="Shock & sag" closed><ShockControls/></Section>
  </div>
  <div className="motionScroll motionGraphs">
   <div className="motionTools">
    <Select label="Curves" inline value={group} set={series} options={[...Object.keys(groups),'Detail']}/>
    <Select label="Horizontal axis" inline value={axis} set={s=>changeAxis(s as Axis)} options={Object.entries(probes)}/>
    <Switch label="All cogs" value={gears} set={all}/>
   </div>
   {r.warnings.map(q=><Hint key={q} warning>{q}</Hint>)}
   <div className="motionKey"><b>{compact(r.setup.ring)} × {a.cog} T</b> · Drag a chart to move the cursor · Dashed vertical at sag{gears?' · Other cogs faded':''}{pin&&<strong> · Pinned in amber</strong>}</div>
   {group==='Detail'?<>
    <Select label="Channel" value={variable} options={keys.map(q=>[q,niceName(q)])} set={s=>plot(s as Var)}/>
    <Plot id={variable} axis={axis} gears={gears} wide/>
    <div className="motionPaper">
     <h3>At equal shock percentage</h3>
     <table className="motionTable"><thead><tr><th>Reading</th><th>Current</th><th>Pinned</th><th>Change</th></tr></thead>
     <tbody>{keys.map(id=>{
      const n=read(id,row),b=compare&&read(id,compare)
      return <tr key={id} className={id===variable?'active':''}><td><button onClick={()=>plot(id)}>{niceName(id)}</button></td><td>{val(n,channels[id][2])}</td><td>{val(b,channels[id][2])}</td><td>{n!=null&&b!=null?val(n-b,channels[id][2]):'—'}</td></tr>
     })}</tbody></table>
    </div>
   </>:<div className="motionPlots">{groups[group].map(id=><div key={id} onDoubleClick={()=>{plot(id);series('Detail')}} title="Double-click for a larger plot and data"><Plot id={id} axis={axis} gears={gears}/></div>)}</div>}
   <div className="motionPaper">
    <h3>Combined bike geometry</h3><small>Both ends at top, each at its set sag and both at full compression. These three poses use the actual fork and rear settings, independent of the force reference.</small>
    <RideTable r={r}/>
   </div>
  </div>
  <div className="motionSidebar motionRight">
   <div className="motionInset"><Diagram small initial="Bike"/></div>
   <Section title="At the cursor">
    <Metric label="Axle position" value={row.points.R.map(q=>val(q,2)).join(', ')}/>
    <Metric label="Instant center" value={row.ic?.map(q=>val(q,1)).join(', ')||'At infinity'}/>
    <Metric label="Anti-squat" value={showVar('squat',row)}/>
    <Metric label="Anti-rise" value={showVar('rise',row)}/>
    <Metric label="BB to axle Δ" value={showVar('center',row)}/>
    <Metric label="Tangent Δ" value={val(row.force.drive?.tangent,2,' mm')}/>
    <Metric label="Wrap Δ" value={val(row.force.drive?.wrap,2,' mm')}/>
    <Metric label="Chain growth" value={showVar('growth',row)}/>
    <Metric label="Hub rotation effect" value={val(row.force.drive?.wind,2,' mm')}/>
    <Metric label="Kickback" value={showVar('kick',row)}/>
    <Metric label="CG height" value={val(row.force.height,1,' mm')}/>
   </Section>
   <Section title="Gear comparison">
    <table className="motionTable"><thead><tr><th>Cog</th><th>Squat</th><th>Kick</th></tr></thead>
     <tbody>{r.gears.map(({cog,values})=><tr key={cog} className={a.cog===cog?'active':''}><td><button onClick={()=>c.change({cog})}>{cog} T</button></td>
       <td>{val(values[index][0],1,'%')}</td><td>{val(values[index][1],2,'°')}</td></tr>)}</tbody></table>
    <small>Nearest plotted sample. Select a cog to make it the active comparison gear.</small>
   </Section>
   <Section title="Motion summary">
     <Metric label="Vertical travel" value={val(r.travel,2,' mm')}/>
     <Metric label="Total path" value={val(r.path,2,' mm')}/>
     <Metric label="Max. rearward" value={val(r.rearward,2,' mm')}/>
     <Metric label="At shock" value={val(r.rearwardAt,2,' mm')}/>
     <Metric label="Start / end" value={val(r.start,3)+' / '+val(r.end,3)}/>
     <small>Progression uses the start-to-end decrease in vertical leverage, divided by starting leverage.</small>
   </Section>
  </div>
 </div>
}
