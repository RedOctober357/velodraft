import React,{useState} from 'react'
import {ArrowRight,Check,ExternalLink,Search} from 'lucide-react'
import {Button,Select,NumberBox,Hint} from '../Controls'
import {rpc} from '../bridge'
import {useV} from '../studio'
import {useStudy} from './session'
import {Section,Metric} from './Design'
import {nodeName,val} from './model'
import {RaceEditor} from './RaceEditor'
import {Bank,Joint,Size,bdims,partName,autoBank,envelope} from './plates'
import {bearingByCode,raceByCode,surveyedFamily,dimensions,sample,upper,flatPresets,kinds,areas,evidence,title,survey} from '../../research/pivots'

export function Citation({url,children}:{url:string,children:React.ReactNode}){
 const {problem}=useV()
 return <button type="button" className="rpLink" title={url} onClick={()=>void rpc('openBearingSource',{url}).catch(problem)}>{children} <ExternalLink size={12}/></button>
}
export function BankFields({q,browse}:{q:Joint,browse:()=>void}){
 const {a,change}=useStudy(),k=a.hardware,id=q.id
 const bank=k.banks?.[id],b=bank?.bearing
 const update=(at:Bank)=>change({hardware:{banks:{[id]:at}}})
 const measure=(key:keyof Size,v:number)=>update({bearing:{...q.bearing,[key]:v},...q.extension?{extension:q.extension}:{}})
 const selected=!b?'':typeof b==='string'?b:'measured'
 const example=q.code&&bearingByCode.get(q.code)
 const special=q.code&&raceByCode.get(q.code)
 return <div className="rpBank">
   <Select label="Bearing family" value={selected} set={v=>update({bearing:v==='measured'?{...q.bearing}:v||null,extension:v==='measured'?q.extension??null:null})}
    options={[[ '',q.paired?'Plate default · '+autoBank(id):'Shared · '+bdims({id:k.bearingId,od:k.bearingOd,width:k.bearingWidth})],...flatPresets.map(s=>[s.code,s.code+' · '+dimensions(s)] as const),...special?[[special.code,special.part] as const]:[],['measured','Custom dimensions']]}/>
   {selected==='measured'?<>
    <NumberBox label="Bearing bore" v={q.bearing.id} min={2} max={80} set={v=>measure('id',v)}/>
    <NumberBox label="Outside diameter" v={q.bearing.od} min={5} max={130} set={v=>measure('od',v)}/>
    <NumberBox label="Bearing width" v={q.bearing.width} min={1} max={75} set={v=>measure('width',v)}/>
   </>:<div className="rpSize"><b>{envelope(q)} mm</b><small>Bore × OD × {q.extension?'body / span':'width'}</small></div>}
   <RaceEditor key={JSON.stringify([id,q.bearing,q.code,q.extension])} q={q} update={update}/>
   {q.paired||q.extension?<Metric label="Bearings" value={q.paired?'1 per plate':'1 per side'}/>:<>
     <NumberBox label="Total at pivot" unit="pcs" min={1} max={8} v={q.count} step={1} set={v=>update({count:Math.round(v)})}/>
     {bank?.count!=null&&<button className="rpLink" onClick={()=>update({count:null})}>Reset to {k.bearingCount} per pivot</button>}
   </>}
   <NumberBox label="Weight each" unit="g" v={q.gramsEach} min={.01} max={5000} step={.1} set={gramsEach=>update({gramsEach})}/>
   {q.massSource==='entered'?<button className="rpLink" onClick={()=>update({gramsEach:null})}>Clear measured weight</button>:
    <small>{q.massSource==='Enduro'?'Enduro part weight':'Estimate scaled from 11 g at 12 × 24 × 6 mm'}. Enter the measured weight of one bearing.</small>}
   {special&&<div className="rpSource"><Citation url={special.source}>Enduro · {special.part}</Citation>{!special.innerConfirmed&&<small>Verify which ring projects. Choose Custom dimensions for a confirmed bearing.</small>}</div>}
   {example&&<div className="rpSource"><Citation url={example.source}>Enduro · {title(example)}</Citation><small>{example.note}</small></div>}
   <button className="rpLink" onClick={browse}>Compare sizes &amp; frame examples <ArrowRight size={13}/></button>
 </div>
}
type PivotsProps={id:string,pick:(id:string)=>void,browse:(code?:string|null)=>void}
export function Pivots({id,pick,browse}:PivotsProps){
 const {a,r,show}=useStudy(),h=r.hardware,q=h.pivots.find(j=>j.id===id)??h.pivots[0]
 const k=a.hardware,{change}=useStudy(),v=useV()
 const mass=h.hardwareMass,override=v.doc.design.weights?.pivotHardware
 return <div className="rpPivots motionColumns">
  <div className="motionSidebar">
   <Section title={q.id+' · '+nodeName(a,q.id)}>
    <BankFields q={q} browse={()=>browse(surveyedFamily(q.code))}/>
   </Section>
   <Section title="Shared values" closed>
    {(['bearingId','bearingOd','bearingWidth','bearingCount'] as const).map((key,i)=>
     <NumberBox key={key} label={['Bearing bore','Outside diameter','Width','Total per pivot'][i]} v={k[key]} min={[2,5,1,1][i]} max={[80,130,75,8][i]} unit={i===3?'pcs':'mm'}
     set={n=>change({hardware:{[key]:i===3?Math.round(n):n}})}/>)}
    <small>Used by ordinary pivots without an override. A matched rocker uses its own seat sizes and two bearings per pivot.</small>
   </Section>
  </div>
  <div className="motionScroll">
    <div className="motionPaper">
     <div className="rpSpread"><h2>Pivot bearings</h2><strong>{h.bearings} total · {val(mass.bearings,1)} g</strong>
     <Button onClick={()=>{v.setSub('data|bearings');v.setModal('export')}}>Bearing CSV</Button></div>
     <p>Select a pivot to change its bearing. All distances in millimeters.</p>
     <div className="rpJointList">{h.pivots.map(j=><button key={j.id} aria-pressed={q.id===j.id} onClick={()=>pick(j.id)}>
      <b className="rpBadge">{j.id}</b>
      <span><b>{nodeName(a,j.id)}</b><small>{j.paired?'One per plate':k.banks?.[j.id]?.bearing?'Individual size':'Shared size'}</small></span>
      <span><b>{j.code?partName(j):k.banks?.[j.id]?.bearing?'Custom':'Shared'}</b><small>{envelope(j)} mm</small></span>
      <span className="rpWeight"><b>{j.count} × {val(j.gramsEach,2)} g</b><small>{j.massSource==='Enduro'?'Catalog':j.massSource==='entered'?'Measured':'Estimated'}</small></span>
      <span className="rpWeight"><b>{val(j.count*j.gramsEach,1)} g</b><small>Total</small></span>
     </button>)}</div>
     <div className="rpWeightTotal">
      <div className="rpSpread"><b>Pivot and shock hardware</b><b>{val(mass.total,1)} g</b></div>
      {mass.legacy?<small>Shared setup keeps the original 38 g per pivot and 42 g for both shock mounts. Set a bearing, count or reading at one pivot to use the individual estimates.</small>:
       <small>{val(mass.bearings,1)} g of bearings plus {val(mass.pivots,1)} g for axles and spacers and {val(mass.eyes,1)} g for both shock mounts. Unweighed positions use allowances. Plates and damper are separate.</small>}
      {override!=null&&<small>Weights uses your {val(override,1)} g entry for this group.</small>}
     </div>
    </div>
    <div className="motionPaper">
     <h3>Across the frame</h3>
     <table className="motionTable">
      <thead><tr><th>Pivot</th><th>Drive</th><th>Non-drive</th><th>Per side</th><th>Inside gap</th><th>Overall</th></tr></thead>
      <tbody>{h.pivots.map(j=><tr key={j.id}><td>{j.id}</td>{[j.drive,j.left,j.bank,j.inner,j.outer].map((n,i)=><td key={i} className={n<0?'flagged':''}>{val(n,2)}</td>)}</tr>)}</tbody>
     </table>
     <small>Drive and non-drive are center distances to each bearing bank. Per side is the combined body width. Inside gap and overall include projecting inner rings. Check both shoulders on the plate.</small>
     {h.holds.map((msg,i)=><Hint key={i} warning>{msg}</Hint>)}
    </div>
    <div className="rpSpread"><Button onClick={()=>show('Hardware')}>Shock hardware</Button><Button onClick={()=>show('Clearances')}>Position the pivots across the frame</Button></div>
  </div>
 </div>
}

export function BearingStudy({id,pick,code,setCode,applied}:Omit<PivotsProps,'browse'>&{code:string,setCode:(c:string)=>void,applied:()=>void}){
 const {a,r,change}=useStudy()
 const [term,search]=useState(''),[from,setFrom]=useState('all')
 const p=r.hardware.pivots,q=p.find(j=>j.id===id)??p[0]
 const zone=from==='upper'?'upper':''
 const data=zone?upper:sample
 const tokens=(s:string)=>s.toLowerCase().replace(/(\d)\s*[×x]\s*(?=\d)/g,'$1 ').replace(/[^a-z0-9.]+/g,' ').trim()
 const dims=/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)(?:\s*[×x]\s*(\d+(?:\.\d+)?))?\s*(?:mm\b)?/i
 const size=term.match(dims)
 const test=tokens(term.replace(dims,' ')).split(' ').filter(Boolean)
 const filtered=!!size||test.length>0
 // Match a single frame and its own seats. Text from another brand or a
 // different assembly must never make a record appear to match this one.
 const rows=data.rows.filter(({b})=>!size||b.id===Number(size[1])&&b.od===Number(size[2])&&
   (!size[3]||b.width===Number(size[3])||b.span===Number(size[3]))).map(v=>{
   const common=[v.b.code,dimensions(v.b),title(v.b)]
   const groups=v.groups.map(g=>{
     const uses=areas(g,v.b.code).filter(u=>!zone||u.zone===zone)
     const prefix=[...common,g.brand,...uses.map(u=>u.position+' '+u.spec)]
     const frames=g.frames.filter(f=>{
       const s=tokens([...prefix,f.model].join(' '))
       return test.every(t=>s.includes(t))
     })
     return {...g,frames}
   }).filter(g=>g.frames.length)
   return {...v,groups}
 }).filter(v=>v.groups.length)
 const scope=rows.find(v=>v.b.code===code)??rows[0],b=scope?.b
 const available=b&&flatPresets.includes(b)
 const apply=()=>{
   if(!available)return
   change({hardware:{banks:{[q.id]:{bearing:b.code,extension:null}}}})
   applied()
 }
 return <div className="rpCatalog">
  <div className="rpMenu motionScroll">
   <h3>Bearing families</h3>
   <label className="rpFind"><Search size={15}/><input value={term} onChange={e=>search(e.target.value)} placeholder="Size, brand or frame" aria-label="Filter bearing families"/></label>
   <Select value={from} aria="Count positions" options={[[ 'all','All frame positions'],['upper','Upper links & rockers']]} set={setFrom}/>
   <div className="rpCounts">Family · bore × OD × width <span>of {data.builds}</span></div>
   <div className="rpResults">{rows.map(v=><button key={v.b.code} onClick={()=>setCode(v.b.code)} aria-pressed={b.code===v.b.code}>
       <b>{v.b.code}</b><span>{dimensions(v.b)}</span><strong>{v.builds}</strong></button>)}</div>
   {(filtered||!rows.length)&&<Button onClick={()=>{search('');setFrom('all')}}>Clear filters</Button>}
  </div>
  {!b?<div className="motionLoading">No size matches that search.</div>:<div className="motionScroll" key={b.code+from+term}>
   <div className="motionPaper rpProduct">
    <div className="rpSpread"><div><h2>{title(b)}</h2><p>{dimensions(b)} mm · {kinds[b.kind]}{b.gramsEach!=null?' · '+b.gramsEach+' g each':''}</p></div>
     <Citation url={b.source}>{b.kind==='reference'?'Frame specification':'Enduro reference'}</Citation>
    </div>
    <p>{b.note}</p>
    <div className="rpApply"><Select value={q.id} aria="Apply size at pivot" set={pick} options={p.map(j=>[j.id,j.id+' · '+nodeName(a,j.id)] as const)}/>
     <Button kind="primary" disabled={!available||q.code===b.code} icon={q.code===b.code?Check:undefined} onClick={apply}>{!available?'Reference only':q.code===b.code?'Already at '+q.id:'Use '+b.code+' at '+q.id}</Button></div>
    <small>{available?'Sets size and catalog weight at this pivot. Check the actual part, seats and retention.':'Check the exact drawing. This listing has no automatic seat preset.'}</small>
   </div>
   <div className="rpEvidence">
    <div className="rpSpread"><h3>{scope.builds} of {data.builds} {zone?'upper assemblies':'builds'}</h3><b>{scope.lists} of {data.lists} distinct lists · {scope.brands} brands</b></div>
    <p>{filtered?'Totals cover the full sample. Frame examples below match your search. ':''}Counts each size once per build. Lists group matching sizes and quantities. {zone?'Upper assemblies can include shock hardware. Four Transition entries have no assigned positions.':'The sample favors Yeti and Santa Cruz.'}</p>
    <Citation url={survey.references.supplier}>Enduro’s manufacturer list</Citation>
   </div>
   {scope.groups.map(g=><div className="motionPaper rpRecord" key={g.key}>
     <div className="rpSpread"><h3>{g.brand}</h3><small>{g.frames.length} {g.frames.length===1?'build':'builds'}</small></div>
     <div className="rpUses">{areas(g,b.code).filter(u=>!zone||u.zone===zone).map((u,i)=><span key={i}>{u.position} · <b>{u.qty} × {u.code}</b> {u.spec}</span>)}</div>
     {g.frames.map(f=><div className="rpModel" key={f.model}><Citation url={f.url}>{f.model}</Citation>
      {f.support?<Citation url={f.support}>{evidence[f.evidence]}</Citation>:<small>{evidence[f.evidence]}</small>}</div>)}
     <p>{g.note}</p><small>{g.location}</small>
   </div>)}
  </div>}
 </div>
}
