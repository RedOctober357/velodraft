import React,{useState,useMemo} from 'react'
import {ArrowRight,AlertTriangle,ChevronRight,Plus,X,Layers,Download} from 'lucide-react'
import {Button,NumberBox,Segment,Select,Switch,Hint} from '../Controls'
import {useV} from '../studio'
import {parseField} from '../math'
import {useStudy} from './session'
import {nodeName} from './model'
import {Section,Metric} from './Design'
import {StackDrawing} from './RockerDrawing'
import {BoltCard} from './BoltCard'
import {Plate,Hole} from './plates'
import {End,Trial,Plan,Pack,packFor,dimension,mmText,stackDelta,matchShims,shimText} from './axles'
import './axles.css'

type Optional={label:string,value:number|null|undefined,set:(n:number|null)=>void,min?:number,max:number,unit?:string}
function OptionalField({label,value,set,min=0,max,unit='mm'}:Optional){
 const v=useV()
 const text=value==null?'':mmText(value)
 const [draft,edit]=useState<string>()
 return <label className="numeric">
   <span>{label}</span>
   <div className="well">
    <input type="text" inputMode="decimal" aria-label={label} placeholder="—" value={draft??text}
     onKeyDown={e=>{
       if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
       if(e.key==='Escape'){e.stopPropagation();edit(undefined);e.currentTarget.value=text;e.currentTarget.blur()}
     }}
     onFocus={e=>e.target.select()} onChange={e=>edit(e.target.value)}
     onBlur={e=>{
       const s=e.target.value.trim();edit(undefined)
       if(s===text)return
       if(!s){set(null);return}
       const n=parseField(s)
       if(!Number.isFinite(n)||n<min||n>max){v.say(label+' needs '+min+' to '+max+' '+unit+'.','error');return}
       set(n)
     }}/>
    <small>{unit}</small>
   </div>
 </label>
}

function Shims({part,update,end,paired}:{part:Pack,update:(v:Partial<Pack>)=>void,end:End,paired:boolean}){
 const live=part.shims
 const [n,input]=useState(.1)
 const [stock,edit]=useState('')
 const result=useMemo(()=>matchShims(stock,end.residual,16-live.length),[stock,end.residual,live.length])
 return <div className="axShims">
   <div className="rpSpread"><b>Shims · {live.length} of 16</b>
    {live.length>0&&<button className="rpLink" onClick={()=>update({shims:[]})}>Clear shims</button>}
   </div>
   {live.length>0&&<div className="axChips">{live.map((s,i)=><button key={i} aria-label={'Remove shim '+(i+1)}
     onClick={()=>update({shims:live.filter((_,j)=>j!==i)})}>{mmText(s)}<X size={11}/></button>)}</div>}
   <NumberBox label="Shim thickness" v={n} min={.001} max={25} step={.05} set={input} digits={3}/>
   <Button icon={Plus} disabled={live.length>=16} onClick={()=>update({shims:[...live,n]})}>Add {dimension(n)}</Button>
   <details><summary>Find a combination</summary>
    <small>Enter each spare thickness once, separated by spaces. {paired?'Enter a thickness only if you have a matching pair.':'List unused pieces for this side.'}</small>
    <input aria-label="Spare shims" className="axStock" value={stock} placeholder="0.05 0.1 0.1 0.25" maxLength={460} onChange={e=>edit(e.target.value)}/>
    {result.error?<small className="flagged">{result.error}</small>:result.pieces.length>0&&<>
      <b>{shimText(result.pieces)} mm</b>
      <small>{dimension(result.used)} added · {dimension(result.left)} left. Closest without going over.</small>
      <Button kind="primary" onClick={()=>{update({shims:[...live,...result.pieces]});edit('')}}>Use combination</Button>
    </>}
   </details>
 </div>
}
function HardwareFields({plan,h,update}:{plan:Plan,h:Hole,update:(v:Partial<Trial>)=>void}){
 const t=plan.spec
 const [side,choose]=useState('0')
 const selected=t.left?Number(side):0
 const end=plan.ends[selected],pack=packFor(t,selected)
 const write=(v:Partial<Pack>)=>update(selected===1?{left:{...pack,...v}}:{drive:{...pack,...v}})
 const label=h.stack?'Spacer':'Stand-off'
 const [matching,request]=useState(false)
 const mirror=(on:boolean)=>{
   if(on&&JSON.stringify(t.left)!==JSON.stringify(t.drive)){request(true);return}
   choose('0');request(false);update({left:on?null:{...t.drive}})
 }
 return <>
   <Section title={h.id+' · '+label+' and shims'}>
     <Switch label="Match both sides" value={!t.left} set={mirror} sub={t.left?'Edit each side independently':'Changes apply to both sides'}/>
     {matching&&t.left&&<div className="axAction">
       <small>Replace the non-drive measurements with the drive stack?</small>
       <div className="rpSpread"><button className="rpLink" onClick={()=>request(false)}>Cancel</button>
         <Button onClick={()=>{choose('0');request(false);update({left:null})}}>Mirror drive</Button></div>
     </div>}
     {t.left&&<Segment label="Side to measure" value={side} onChange={choose} options={[[ '0','Drive'],['1','Non-drive']]}/>}
     {t.left?<Metric label="Required" value={dimension(end.required)} bad={end.required<0}/>:
       <Metric label="Drive / non-drive" value={plan.ends.map(d=>mmText(d.required)).join(' / ')+' mm'}/>}
     <OptionalField label={label+' length'} value={pack.spacer} max={360} set={spacer=>write({spacer,...spacer==null?{shims:[]}:{}})}/>
     <OptionalField label={label+' OD'} value={pack.spacerOd} min={1} max={180} set={spacerOd=>write({spacerOd})}/>
     {pack.spacer==null?<small>Enter a measured length or zero for shims alone. Clearing the length also clears its shims.</small>:
      <>
       <Metric label="With shims" value={dimension(end.spacer+end.shims)}/>
       <Metric label={t.left?'Difference':'Drive difference'} value={stackDelta(end)} bad={Math.abs(end.residual)>t.tolerance+1e-7}/>
       {!t.left&&plan.ends[1].required!==end.required&&<Metric label="Non-drive" value={stackDelta(plan.ends[1])} bad={Math.abs(plan.ends[1].residual)>t.tolerance+1e-7}/>}
       <Shims key={selected} part={pack} update={write} end={end} paired={!t.left}/>
      </>}
   </Section>
   <Section title={h.stack?'End cap':'Outer washer'}>
     <NumberBox label="Cap thickness" v={pack.cap} min={0} max={100} digits={3} step={.1} set={cap=>write({cap,...!cap?{capOd:null}:{}})}/>
     {pack.cap>0&&<OptionalField label="Cap OD" value={pack.capOd} min={1} max={180} set={capOd=>write({capOd})}/>}
     <Metric label={end.capClearance<0?'Below face':'Beyond face'} value={dimension(Math.abs(end.capClearance))} bad={end.capClearance< -1e-7}/>
     <small>{h.stack?'Between the free inner-ring face and bolt head or receiver. Include all washers.':'Sits on the outer face of the plate. Eye spacers are separate.'}</small>
   </Section>
   <Section title="Trial settings">
     {!plan.split&&<Select label="Head on" value={t.headOnDrive?'drive':'left'} set={k=>update({headOnDrive:k==='drive'})} options={[[ 'drive','Drive side'],['left','Non-drive side']]}/>}
     <NumberBox label="Spacer tolerance ±" v={t.tolerance} min={0} max={5} step={.01} digits={3} set={tolerance=>update({tolerance})}/>
     <OptionalField label="Hardware set" unit="g" value={t.grams} min={.01} max={5000} set={grams=>update({grams})}/>
     <small>Weigh all hardware for this pivot together, both sides, without bearings, plates or shock. Replaces the {h.id==='F'?21:16} g allowance. Changing parts clears this reading.</small>
   </Section>
 </>
}

function StackTable({h,plan}:{h:Hole,plan:Plan}){
 const t=plan.spec
 return <div className="motionPaper">
   <div className="rpSpread"><h3>{h.stack?'Spacer':'Stand-off'} check</h3><small>Per side · ±{dimension(t.tolerance)}</small></div>
   <div className="axScroll"><table className="motionTable"><thead><tr>
    <th>Side</th><th>Required</th><th>Base</th><th>Shims</th><th>Total</th><th>Difference</th><th>Cap</th>
   </tr></thead><tbody>
    {plan.ends.map((d,i)=><tr key={i}>
     <td>{d.side}</td><td>{mmText(d.required)}</td><td>{d.measured?mmText(d.spacer):'—'}</td>
     <td title={shimText(packFor(t,i).shims)}>{d.measured?mmText(d.shims):'—'}</td><td>{d.measured?mmText(d.spacer+d.shims):'—'}</td>
     <td className={d.measured&&Math.abs(d.residual)>t.tolerance+1e-7?'flagged':''}>{stackDelta(d)}</td><td>{mmText(packFor(t,i).cap)}</td>
    </tr>)}
   </tbody></table></div>
   <small>Positive space needs more thickness. An overlength stack interferes. The drawing stays at its required size. Caps count toward grip separately.</small>
 </div>
}

function GripReadings({plan}:{plan:Plan}){
 return <div className="axGrip">
   {plan.paths.map(path=><div key={path.side}>
     <span>{plan.split?path.side+' grip':'Required grip'}</span>
     <strong>{mmText(path.grip)} <small>mm</small></strong>
     <small>{path.measuredGrip==null?'Stack unmeasured':'Measured stack '+dimension(path.measuredGrip)}</small>
   </div>)}
   {!plan.split&&<div><span>Head side</span><strong>{plan.spec.headOnDrive?'Drive':'Non-drive'}</strong><small>Single through bolt</small></div>}
   <div><span>Set weight</span><strong>{plan.spec.grams?mmText(plan.spec.grams):'—'} <small>g</small></strong><small>{plan.spec.grams?'Both sides together':'Using allowance'}</small></div>
 </div>
}

export function AxleDesk({focus,pick,back}:{focus:string,pick:(id:string)=>void,back:()=>void}){
 const study=useStudy(),{r,a,change}=study,v=useV()
 const list=r.hardware.rockers
 const stations=list.flatMap(p=>p.holes.map(h=>({h,p})))
 const [remove,ask]=useState('')
 if(!stations.length)return <div className="motionScroll">
   <div className="motionPaper axStart">
     <h2>Start with a matched pair</h2>
     <p>Use the plate pair to set the position of each bearing and support. Then compare measured spacers, shims and an external receiver with that drawing.</p>
     <Button onClick={back} icon={Layers}>Open plate pair</Button>
   </div>
 </div>
 const {h,p}=stations.find(({h})=>h.id===focus)??stations[0]
 const plan=h.axle
 const update=(v:Partial<Trial>|null)=>change({hardware:{plates:{axles:{[h.id]:v}}}})
 const gaps=r.gaps.filter(g=>/hardware/i.test(g.check))
 const title=h.id+' · '+nodeName(a,h.id)
 return <div className="axleDesk motionColumns" data-testid="axle-desk">
  <div className="motionSidebar" key={h.id}>
   <Select label="Pivot to check" value={h.id} set={id=>{ask('');pick(id)}} options={stations.map(({h,p})=>
     [h.id,h.id+' · '+nodeName(a,h.id)+(list.length>1?' · '+p.key:'')] as const)}/>
   <button className="rpLink" onClick={back}>Edit seat and support <ArrowRight size={13}/></button>
   {plan?<><HardwareFields plan={plan} h={h} update={update}/>
    {remove===h.id?<div className="axAction">
     <small>Remove only this pivot’s measurements and bolt?</small>
     <div className="rpSpread"><button className="rpLink" onClick={()=>ask('')}>Cancel</button>
       <Button onClick={()=>{update(null);ask('')}}>Remove trial</Button></div>
    </div>:<button onClick={()=>ask(h.id)} className="rpLink">Clear {h.id} trial…</button>}
   </>:<div className="rpSavings"><b>Before you start</b><small>Choose the bearing, projection direction and plate gap on the plate drawing. Measured spacers stay at their entered lengths when the drawing changes.</small></div>}
  </div>
  <div className="motionScroll" key={'card'+h.id}>
    <div className="axNav">
      {stations.map(({h:v,p:target})=><button key={v.id} onClick={()=>{ask('');pick(v.id)}} aria-pressed={v===h} aria-label={'Check axle '+v.id}>
       <span className="rpBadge">{v.id}</span>
       <span><b>{nodeName(a,v.id)}</b><small>{v.axle?.holds.length?'Review stack':v.axle?v.axle.split?'Two bolts':'Through bolt':target.key+' · no trial'}</small></span>
      </button>)}
    </div>
    <div className="motionPaper axMain">
      <div className="rpSpread">
        <h2>{title}</h2>
        <div className="axleActions"><b className={'axState'+(plan?.holds.length?' flagged':'')}>{plan?.holds.length?'Check dimensions':plan?'Nominal study':'Drawing only'}</b>
          {plan&&<Button icon={Download} onClick={()=>{v.setSub('data|axles');v.setModal('export')}}>Axle CSV</Button>}</div>
      </div>
      {plan&&<GripReadings plan={plan}/>}
      <div className="axSection">
        <StackDrawing plate={p} hole={h}/>
      </div>
      {!plan?<div className="axWelcome">
        <p>{h.stack&&!h.stack.boss?'Compare one bolt per lug. The head sits against the free bearing face on each side.':'Compare a single bolt running across both plates.'} Enter spacers and end caps first, then a bolt and an external receiver if available.</p>
        {h.id==='F'&&p.eye?.trunnion?<Hint warning>Trunnions need a different mounting check.</Hint>:<Button onClick={()=>update({})} kind="primary" icon={Plus}>Start {h.id} trial</Button>}
      </div>:<p>Rear view · required positions. {plan.split?'One bolt per lug, heads at the bearing ends.':'One bolt across the assembly.'} {plan.spec.bolt?'The shaft ends at the measured tip.':'Shaft length is illustrative.'} Unmeasured contact diameters are schematic.</p>}
    </div>
    {plan&&<>
     {plan.holds.length>0&&<div className="rpWarnings"><h3><AlertTriangle size={15}/>Review this trial</h3>{plan.holds.map(msg=><p key={msg}>{msg}</p>)}</div>}
     <StackTable h={h} plan={plan}/>
     <BoltCard plan={plan} update={update}/>
     <div className="motionPaper axSweep">
      <h3>External hardware through travel</h3>
      <small>All pivots. Checks include measured projecting rings, spacers, stand-offs, caps, heads, receivers and exposed tips. Unmeasured ODs and buried shafts are excluded. The sweep uses the drawing dimensions.</small>
      {gaps.length?<div className="axGaps">{gaps.map(g=><button key={g.check+g.side}
        className={'rpGap'+(g.value<g.minimum?' flagged':'')} onClick={()=>{study.selectGap(r.gaps.indexOf(g));study.show('Clearances')}}>
        <span>{g.check}<small>{g.side} · {g.detail}</small></span><b>{dimension(g.value)}</b><ChevronRight size={13}/></button>)}</div>:
       <p>No measured external parts to check yet.</p>}
      {plan.notes.map(n=><Hint key={n}>{n}</Hint>)}
      <p>Check all other plate and shock holds on their drawings before making a mock-up. This comparison covers nominal dimensions only.</p>
     </div>
    </>}
  </div>
 </div>
}
