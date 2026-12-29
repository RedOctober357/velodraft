import {hostName} from '../yoke/placement'
import React,{useState,useMemo,useEffect} from 'react'
import {Button,Hint,Switch,Segment,NumberBox,Select} from '../Controls'
import {mid,compact,angle} from '../math'
import {Gap,Kit,val,xyz,Pair,held} from './model'
import {useStudy} from './session'
import {useV} from '../studio'
import {tubeRuns} from './members'
import {bdims} from './plates'
import {Section,Metric,ShockControls} from './Design'
import {Diagram} from './Diagram'
import {Viewer} from '../scene/Viewer'
import {assembly,viewCamera,Viewpoint} from '../scene/assembly'
import {frameAt} from './Art'
import {ShockSummary} from './ShockDesk'
import {fitting,modelName,shortName} from './fit'
import {Plot} from './Plot'

type Scalar={[K in keyof Kit]-?:Kit[K] extends number?K:never}[keyof Kit]
function Dim({id,label,min=0,max=500,unit='mm',step=1}:{id:Scalar,label:string,min?:number,max?:number,unit?:string,step?:number}){
 const {a,change}=useStudy(),percent=id==='bridgeAt'||id==='flareAt'
 return <NumberBox label={label} v={a.hardware[id]*(percent?100:1)} min={min} max={max} unit={percent?'%':unit} step={step}
  set={n=>change({hardware:{[id]:percent?n/100:id==='bearingCount'?Math.round(n):n}})}/>
}
function PairInput({id,station}:{id:'spread'|'upperSpread'|'hoseAnchor'|'hoseEnd'|'offsets',station:string}){
 const {a,change}=useStudy(),offset=id==='offsets',hose=id.startsWith('hose')
 const values=offset?a.hardware.offsets[station]:a.hardware[id]
 return <div className="motionPair"><span>{station}</span>
 {([0,1] as const).map(i=><NumberBox key={i} label={station+' '+(hose?['X','Y']:['drive','non-drive'])[i]} v={values[i]} min={offset?0:hose?-3000:-100} max={offset?250:hose?3000:100} set={n=>{
    const q:Pair=[...values];q[i]=n
    change({hardware:offset?{offsets:{[station]:q}}:{[id]:q}})
 }}/>)}</div>
}
function Structure(){
 const {a,change,r,show}=useStudy(),h=a.hardware
 return <>
 <Section title="Moving links">
  <Dim label="Tube OD" id="od" min={4} max={120}/>
  <Dim label="Tube wall" id="wall" step={.1} min={.1} max={20}/>
  <Dim label="Rocker plate" id="rocker" min={1} max={45}/>
  <Dim label="Density" id="density" unit="g/cm³" step={.1} min={.1} max={30}/>
  <Dim label="Flare from inboard" id="flareAt" min={5} max={95}/>
  <div className="motionPair pairhead"><span>Flare</span><b>Drive</b><b>Non-drive</b></div>
  <PairInput id="spread" station="Lower"/><PairInput id="upperSpread" station="Upper"/>
  <small>Positive flare moves each tube outward.{h.members&&' Custom arms use their own bends instead. Shared stock applies unless overridden.'}</small>
  <Button onClick={()=>show('Arms')}>Edit arm bends & ends</Button>
  <Switch label="Upper bridge" value={h.bridge} set={bridge=>change({hardware:{bridge}})}/>
  {h.bridge&&<><Dim id="bridgeAt" label="From outer joint" max={100}/><Dim label="Bridge OD" id="bridgeOd" min={5} max={75}/></>}
 </Section>
 <Section title="Joint planes">
  <div className="motionPair pairhead"><span>From CL</span><b>Drive</b><b>Non-drive</b></div>
  {Object.keys(h.offsets).filter(key=>r.setup.points[key]&&(!h.plates?.enabled||!"DGF".includes(key))).map(key=><PairInput key={key} id="offsets" station={key}/>)}
  {h.plates?.enabled&&<small>Matched plates control D, G and F. C, J and H locate the connected arms.</small>}
  <small>Plane offsets in mm from frame center. R follows the hub. The centerline of the shock stays in the frame plane.</small>
 </Section>
 <Section title="Rear hose" closed={!h.hose}>
  <Switch label="Check hose allowance" value={h.hose} set={hose=>change({hardware:{hose}})}/>
  {h.hose&&<>
   <Dim label="Free length" id="hoseFree" max={5000}/>
   <Dim label="Lateral Z" id="hoseSide" min={-250} max={250}/>
   <div className="motionPair pairhead"><span>Origin</span><b>X</b><b>Y</b></div>
   <PairInput id="hoseAnchor" station="BB"/><PairInput id="hoseEnd" station="Axle"/>
   <small>Straight chord between anchors only. Check bend radius, routing and slack on the bike.</small>
  </>}
 </Section>
 </>
}
function ShockKit(){
 const {a,r,change,show}=useStudy(),h=a.hardware
 const [name,setName]=useState(h.shock)
 useEffect(()=>{setName(h.shock)},[h.shock])
 return <>
  <Section title="Shock envelope">
   {r.hardware.shockFit?<><b>{shortName(r.hardware.shockFit.spec)}</b><Button className="wideButton" onClick={()=>show('Shock fit')}>Edit shock fit</Button></>:<label className="fieldLabel">Shock model<input className="field" maxLength={90} value={name} onChange={e=>setName(e.target.value)} onBlur={()=>{if(name.trim()&&name.trim()!==h.shock)change({hardware:{shock:name.trim()}});else setName(h.shock)}}/></label>}
   <ShockControls/>
   <Select label={h.shockFit?"Reservoir end":"Body end"} value={h.bodyAtF?'F':'E'} set={id=>change({hardware:{bodyAtF:id==='F'}})} options={['E','F']}/>
   {!h.shockFit&&<><Dim label="Body OD" id="bodyDia" min={1} max={160}/><Dim label="Body length" id="bodyLen" min={5} max={550}/>
   <Dim label="Shaft OD" id="shaftDia" min={1} max={120}/>
   <Switch label="Piggyback reservoir" value={h.piggy} set={piggy=>change({hardware:{piggy}})}/>
   {h.piggy&&<>
    <Dim label="Reservoir OD" id="canDia" min={1} max={150}/><Dim label="Reservoir length" id="canLen" min={1} max={300}/>
    <Dim label="Normal offset" id="canOffset" min={-300} max={300}/><Dim label="Lateral Z" id="canSide" min={-200} max={200}/>
   </>}</>}
  </Section>
  <Section title="Eye hardware">
   {h.shockFit?<Metric label="Mount" value={fitting(h)?(h.bodyAtF?"Trunnion F":"Trunnion E"):"Eyelets"}/>:<Switch label="Trunnion at body" value={h.trunnion} set={trunnion=>change({hardware:{trunnion}})}/>}
   <Dim label="Tab thickness" id="tab" min={1} max={45}/>
   {(['E','F'] as const).map(id=><div key={id}>
    <Dim label={id+' · tab gap'} id={`gap${id}`} min={1} max={200}/>
    <Dim label={id+' · mount width'} id={`width${id}`} min={1} max={150}/>
    <Dim label={id+' · each spacer'} id={`spacer${id}`} step={.5} max={100}/>
    <Dim label={id+' · bolt OD'} id={`bolt${id}`} min={2} max={50}/>
   </div>)}
  </Section>
  <Section title="Shared bearings">
   <Dim label="Bearing ID" id="bearingId" min={2} max={80}/><Dim label="Bearing OD" id="bearingOd" min={5} max={130}/>
   <Dim label="Bearing width" id="bearingWidth" min={1} max={75}/><Dim label="Per pivot" id="bearingCount" min={1} max={8} unit="pcs"/>
   <small>Defaults for pivots with no override. Set the individual sizes in Rockers.</small>
  </Section>
 </>
}

function Spring(){
 const {a,r,change}=useStudy()
 const [table,update]=useState(''),[err,fail]=useState('')
 useEffect(()=>{update(a.curve.map(q=>q.join(', ')).join('\n'));fail('')},[JSON.stringify(a.curve)])
 const apply=()=>{
   const points=table.trim().split(/\r?\n/).map(row=>row.trim().split(/[,;\s]+/).map(Number))
   if(points.length<2||points.some(q=>q.length!==2||!q.every(Number.isFinite))){fail('Enter two or more rows, one compression and force pair per line.');return}
   fail('');change({spring:'table',curve:points as Pair[]})
 }
 return <Section title="Spring & force data">
  <Metric label="Current model" value={a.spring==='coil'?'Linear coil':'Force table'}/>
  <NumberBox label="Spring rate" v={a.rate} min={.1} max={1500} unit="N/mm" set={rate=>change({rate,spring:'coil'})}/>
  <NumberBox label="Coil rate" v={a.rate*5.71014716} min={1} max={8500} unit="lb/in" digits={1} set={rate=>change({rate:rate/5.71014716,spring:'coil'})}/>
  <NumberBox label="Preload" v={a.preload} min={0} max={100} step={.25} set={preload=>change({preload,spring:'coil'})}/>
  {a.spring!=='coil'&&<Button onClick={()=>change({spring:'coil'})}>Use coil</Button>}
  <label className="fieldLabel">Compression (mm), force (N)
   <textarea aria-label="Shock force table" rows={4} value={table} onChange={e=>update(e.target.value)} placeholder={'0, 120\n20, 1500\n'+compact(a.stroke)+', 5000'}/>
  </label>
  <small>Use measured force from zero to full stroke. Linear interpolation includes preload in the table. Changing a coil input returns to coil mode.</small>
  {err&&<Hint warning>{err}</Hint>}
  <Button onClick={apply}>Use force table</Button>
 </Section>
}
function SpatialCheck(){
 const {scene,witness,gap}=useStudy()
 const [pose,orient]=useState<Viewpoint>('orbit'),[box,outline]=useState(true)
 const {parts}=useMemo(()=>{
   if(!gap||!witness)return {parts:[]}
   const {s}=scene,p={...s.p,rear:xyz(witness.points.R)}
   const view={...scene,s:{...s,p,pose:witness}}
   const crank=angle(gap.start)+(gap.side==='Non-drive'?180:0)
   return assembly(view,[],{group:'bike',tires:true,drive:/Crank|Ring/.test(gap.check),spokes:false,labels:false,travel:gap.fork,angle:0,crank,active:''})
 },[scene,witness,gap])
 const camera=useMemo(()=>viewCamera(parts,pose,gap?{point:mid(gap.start,gap.end),span:Math.max(220,Math.abs(gap.value)*4)}:undefined),[parts,pose,gap])
 if(!gap||!witness)return null
 const env=/reservoir/i.test(gap.check)?witness.reservoir:null
 return <div className="motionSpatial">
  <Viewer camera={camera} parts={parts} label="Suspension gap" ground={false} orientation={pose+gap.check+gap.side}
   markers={[{at:gap.start,text:'1',dx:-33,dy:28},{at:gap.end,text:'2',dx:31,dy:-24}]}
   overlay={project=>{
    const a=project(gap.start),b=project(gap.end)
    const ends=env&&box?[env.lo,env.hi].map(z=>env.corners.map(q=>project({...q,z}))):null
    return <g stroke="#e56834" strokeWidth={2.5} fill="white">
     {ends&&<g data-envelope="bounds" stroke="#159889" strokeDasharray="5 3" strokeWidth={1.6} fill="#4cdec218">
       {ends.map((pts,i)=><polygon key={i} points={pts.map(q=>[q.x,q.y].join(',')).join(' ')}/>)}
       {ends[0].map((p,i)=><line key={i} x1={p.x} y1={p.y} x2={ends[1][i].x} y2={ends[1][i].y}/>)}
     </g>}
     <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/><circle cx={a.x} cy={a.y} r={4}/><circle cx={b.x} cy={b.y} r={4}/></g>
   }}/>
  {env&&<button className="sfBounds" aria-pressed={box} onClick={()=>outline(!box)}>{box?'Hide':'Show'} reservoir box</button>}
  <div className="motionViewSwitcher"><Segment value={pose} onChange={orient} options={[['orbit','Orbit'],['top','Top'],['back','Rear'],['drive','Side']]}/></div>
 </div>
}

export function Clearances(){
 const v=useV(),c=useStudy(),{r,gap,selectGap,show}=c
 const [mode,toggle]=useState('Side')
 return <div className="motionColumns sweep">
  <div className="motionSidebar">
   <Section title="Sweep settings">
    <Dim label="Minimum gap" id="minimum" max={100}/>
    <small>61 rear positions with refinement near each minimum. Front travel varies separately. A sampled gap can miss contact between positions.</small>
   </Section>
   {(v.g.bbPresent||v.doc.drawing.suspensionYoke)&&<div className="ycHost">
    <Button kind="subtle" onClick={()=>v.setModal('yokeClearance')}>Yoke clearance</Button>
    <small>{v.s.suspensionYoke?.error||(v.doc.drawing.suspensionYoke?'Attached · '+hostName(v.doc.drawing.suspensionYoke,v.doc.design.linkage?.layout==='direct'):'Attach a yoke and check it through travel.')}</small>
   </div>}
   <Structure/>
   <Button onClick={()=>show('Hardware')}>Edit shock & bearings</Button>
  </div>
  <div className="motionScroll motionSweep">
   {gap&&<>
     <div className="motionSweepHead"><div><h3>{gap.check} · {gap.side}</h3><small>{gap.detail}</small></div>
      <div className="grow"/><b className={gap.value<gap.minimum?'flagged':''}>{val(gap.value,2,' mm')}</b>
      <Segment label="Review view" options={['Side','3D'].map(q=>[q,q] as [string,string])} value={mode} onChange={toggle}/>
     </div>
     <div className="motionInspect">{mode==='Side'?<Diagram check/>:<SpatialCheck/>}</div>
     <div className="motionGapData">
      <div>
       <Metric label="At shock" value={val(gap.compression,3,' mm')}/>
       <Metric label="Rear travel" value={val(gap.travel,2,' mm')}/>
       <Metric label="Fork travel" value={val(gap.fork,2,' mm')}/>
      </div>
      <table className="motionTable"><thead><tr><th>Point</th><th>X</th><th>Y</th><th>Z</th></tr></thead><tbody>
       {[gap.start,gap.end].map((p,i)=><tr key={i}><td>{i+1}</td><td>{val(p.x,2)}</td><td>{val(p.y,2)}</td><td>{val(p.z,2)}</td></tr>)}
      </tbody></table>
     </div>
     <div className="motionPaper"><h3>Review the physical assembly</h3>
      <p>Points use the BB frame in mm, +Z toward the drivetrain. The result comes from the clearance envelopes. The artwork shows approximate parts. The drawn supports connect to the closest tube for illustration only. Design and verify the actual mount tabs separately. Overlap is a hold, and a positive gap below your minimum needs review.</p>
      <p>Tires use round sections. Link tubes use rounded envelopes. {r.hardware.shockFit?'Drawing-based shocks use flat ends and a reservoir box. Crank and ring checks use bounding boxes for the shock.':'Generic shock parts have rounded envelopes.'} Cranks use the rotating arm envelope. A hose check reports free length left after spanning the two anchors. Allow for tolerances, mud, deflection, cables and actual fasteners.</p>
     </div>
   </>}
  </div>
  <div className="motionSidebar motionRight">
    <div className="motionLead"><h3>Minimum gaps</h3><b>{held(r).length} to review</b></div>
    <small>Each row has its own position. Select a pair to inspect.</small>
    <div className="motionPairs">{r.gaps.map((g,i)=><button key={g.check+g.side} onClick={()=>selectGap(i)} aria-pressed={g===gap}>
     <span>{g.check}<small>{g.side} · {g.status}</small></span><b className={g.value<g.minimum?'flagged':''}>{val(g.value,2)}</b>
    </button>)}</div>
  </div>
 </div>
}
export function Hardware(){
 const {a,r,row,show}=useStudy(),h=r.hardware,k=a.hardware
 return <div className="motionColumns hardware">
  <div className="motionSidebar"><ShockKit/></div>
  <div className="motionScroll motionKit">
   <ShockSummary/>
   {h.holds.map(q=><Hint warning key={q}>{q}</Hint>)}
   <div className="motionKitArt"><Diagram/></div>
   <div className="motionPaper">
    <h3>{modelName(k)} · {val(r.eye,1)} × {val(r.stroke,1)}</h3>
    <small>At bottom-out · {val(h.bottom,2)} mm between eyes · {val(h.room,2)} mm remaining after {h.shockFit?'the selected stack and end allowances':'body and 20 mm eye allowance'}.</small>
    <table className="motionTable"><thead><tr><th>End</th><th>Gap</th><th>Width</th><th>Each spacer</th><th>Bolt Ø</th><th>Grip</th><th>Residual</th></tr></thead>
     <tbody>{h.eyes.map(q=><tr key={q.eye}><td>{q.eye}{q.trunnion?' · trunnion':''}</td>
      {[q.gap,q.width,q.spacer,q.bolt,q.grip,q.residual].map((n,i)=><td key={i}>{val(n,2)}</td>)}</tr>)}</tbody></table>
    <small>Grip spans tabs and gap on through-bolts. Verify threads and engagement with the hardware supplier.</small>
   </div>
   <div className="motionPaper">
    <div className="rpSpread"><h3>{h.bearings} bearings</h3>
    <Button onClick={()=>show('Rockers')}>{a.layout==='direct'?'Edit pivot':'Rockers & bearings'}</Button></div>
    <table className="motionTable"><thead><tr><th>Pivot</th><th>Bore × OD × width</th><th>Count</th><th>Bank</th><th>Inner gap</th><th>Outer span</th></tr></thead>
     <tbody>{h.pivots.map(q=><tr key={q.id}><td>{q.id}</td><td>{bdims(q.bearing)}</td><td>{q.count}</td><td>{val(q.bank,2)}</td><td>{val(q.inner,2)}</td><td>{val(q.outer,2)}</td></tr>)}</tbody></table>
    <small>Planning dimensions from bearing center planes. Verify seats, spacers, seals, shoulders and fasteners.</small>
    {h.rockers.length>0&&<p>F grip spans both plates and any end caps. Check the stand-offs and measured stack in Rockers.</p>}
   </div>
   <div className="motionPaper">
    <div className="rpSpread"><h3>Link envelopes · {val(h.tubeMass,0)} g tubing · {val(h.plateMass,0)} g plates</h3><Button onClick={()=>show('Arms')}>Moving arms</Button></div>
    <small>Developed centerlines in mm. Rocker edges describe the same plate. Use Arms to review individual sides and cut holds.</small>
    <table className="motionTable"><thead><tr><th>ID</th><th>Side</th><th>Part</th><th>Run</th><th>Z start</th><th>Z end</th></tr></thead>
    <tbody>{tubeRuns(h.bars).map((q,i)=><tr key={i}><td>{q.code}</td><td>{q.side}</td><td>{q.part}</td><td>{val(q.length,2)}</td><td>{val(q.start.z,2)}</td><td>{val(q.end.z,2)}</td></tr>)}</tbody></table>
   </div>
   <Button onClick={()=>show('Clearances')}>Edit tube stock, joint offsets & bridge</Button>
  </div>
  <div className="motionSidebar motionRight">
   <Spring/>
   <Plot id="wheel" mini/><Plot id="rate" mini/>
   <small>Horizontal axis in % shock stroke. Quasi-static forces use local leverage in the selected ground reference. No damping or friction.</small>
   <Metric label="Shock force" value={val(row.force.shockForce,1,' N')}/>
   <Metric label="Wheel force" value={val(row.force.wheelForce,1,' N')}/>
  </div>
 </div>
}
