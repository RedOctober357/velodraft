import React,{useEffect,useState} from 'react'
import {Download,Lock,RotateCcw,AlertTriangle} from 'lucide-react'
import {useV} from './studio'
import {ModalBox,Segment,Hint,Section,Button,Select,Metric,Stat,NumberBox} from './Controls'
import {shopName,shortName,library} from './types'
import {fmt,compact,clamp,signed} from './math'
import {csv} from './output/tables'
import {rpc,saveOutput,errorText} from './bridge'

type SizeRow={width:number,gap:number,against:string,cs:number,ss:number}
type RingRow={teeth:number,diameter:number,measured:boolean,gap:number,station:number}
type Report={width:number,diameter:number,chainLine:number,target:number,limiting:string,gap:number,gaps:Record<string,number>,held:string[],maxWidth:number|null,maxFeature:string,capped:boolean,tires:SizeRow[],rings:RingRow[]}
const label=(id:string)=>({bridgeCS:'Chainstay bridge',bridgeSS:'Seatstay bridge',bb:'BB shell',st:'Seat tube'} as Record<string,string>)[id]??shopName(id)
const short=(id:string)=>/^(cs|ss)/.test(id)?shortName(id):label(id)
export function Limits(){
 const v=useV(),{doc,g}=v
 const [tab,select]=useState(v.sub==='Rings'?'ring':'tire')
 const initial={width:g.rearTire,diameter:g.rearDia,target:g.minGap,chainLine:g.chainLine}
 const [input,update]=useState(initial)
 const [report,ready]=useState<Report>()
 const [error,fail]=useState('')
 const set=(values:Partial<typeof initial>)=>update(old=>({...old,...values}))
 const tire=tab==='tire',wheels=library.wheel.filter(w=>w.bsd===g.rearBsd)
 useEffect(()=>{
   let active=true
   fail('');ready(undefined)
   const t=setTimeout(()=>{
     rpc<Report>('fit_limits',{design:doc.design,...input}).then(data=>{if(active)ready(data)}).catch(e=>{if(active)fail(errorText(e))})
   },85)
   return()=>{clearTimeout(t);active=false}
 },[doc.design,input])
 const q=report,hold=tire?!!q?.held.length:q?.held.includes('cs')
 const csvOut=async()=>{
   if(!q||hold)return
   const title=tire?'Tire trials':'Chainring trials'
   const columns=tire?['Outside diameter mm','Width mm','Target mm','Tire to chainstays mm','Tire to seatstays mm','Smallest gap mm','Against']:['Main ring T','Outside diameter mm','OD source','Chainline reference','Chainline mm','Target mm','From dropout A mm','Gap mm']
   const rows=tire?q.tires.map(r=>[q.diameter,r.width,q.target,r.cs,r.ss,r.gap,label(r.against)]):q.rings.map(r=>[r.teeth,r.diameter,r.measured?'Measured':'Estimate',g.chainlineMid?'Set midpoint':'Outer ring',q.chainLine,q.target,r.station,r.gap])
   const record=csv({title,columns:['Design','Revision','Model',...columns],rows:rows.map(row=>[doc.name,doc.revision,tire?'Fixed frame, round section':'Fixed frame, outer ring only',...row])})
   try{if(await saveOutput(doc.name+' '+title,'csv',record))v.say('Saved trial sizes.','ok')}catch(e){v.problem(e)}
 }
 const bar=(gap:number)=>{
  const d=gap-input.target
  return <div className={'sizeBar '+(d<0?'miss':'')}><div><i style={{width:clamp(Math.abs(d)*4,1,50)+'%',...(d>=0?{left:'50%'}:{right:'50%'})}}/></div><span>{signed(d,2)}</span></div>
 }
 const current=q?.rings.find(r=>r.teeth===g.ring)
 const best=q?.rings.filter(r=>r.gap>=q.target).at(-1)
 return <ModalBox units wide extra="limitModal" title="Compare sizes" tag="Fixed frame · read only" foot={<>
   <Button icon={RotateCcw} onClick={()=>update(initial)}>Reset</Button>
   <span className="grow"/>
   <Button icon={Download} onClick={csvOut} disabled={!q||hold}>Save CSV</Button>
   <Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
  <div className="limitBody">
   <div className="scroll">
    <Section name="Trial dimensions">
     {g.bbPresent&&<Segment label="Compare component" value={tab} onChange={select} options={[['tire','Rear tire'],['ring','Chainring']]}/>}
     {tire?<>
      <Select label="Tire presets" value={wheels.find(w=>w.dia===input.diameter&&w.tire===input.width)?.id||''}
       set={id=>{const x=wheels.find(w=>w.id===id);if(x)set({diameter:x.dia,width:x.tire})}}
       options={[['','Measured size'],...wheels.map(w=>[w.id,w.title] as [string,string])]}/>
      <NumberBox label="Mounted OD" v={input.diameter} set={diameter=>set({diameter})} min={g.rearBsd+1} max={2500}/>
      <NumberBox label="Mounted width" v={input.width} set={width=>set({width})} min={1} max={240}/>
     </>:<>
      <NumberBox label="Trial chainline" v={input.chainLine} set={chainLine=>set({chainLine})} min={1} max={240}/>
      <Stat label="Reference" n={g.chainlineMid?'Set midpoint':'Outer ring'} u=""/>
      <Stat label="Ring thickness" n={g.ringThick}/>
     </>}
     <NumberBox label="Trial gap" v={input.target} set={target=>set({target})} min={0} max={150}/>
     <Hint>These values leave the frame and saved dimensions unchanged.</Hint>
    </Section>
    <Section name={tire?'What limits the width':'Ring assumptions'}>
     {tire?<><Hint>The scan holds outside diameter fixed. Each row uses a wider or narrower round tire. Enter the actual OD for each tire and rim you want to compare.</Hint>
       {q&&!hold&&Object.entries(q.gaps).filter(([k])=>!/^cs|^ss/.test(k)).map(([k,n])=><Stat key={k} label={label(k)} n={n} warn={n<q.target} d={2}/>)}
     </>:<Hint>Only the main ring is varied. {g.legacyRingProfile?'The estimate uses the imported tooth profile.':'Estimated OD is pitch diameter plus 8 mm.'} The installed tooth count uses the measured OD if available. Verify inner rings, spider and chain.</Hint>}
     {g.yoke&&<Hint warning>The yoke itself needs a separate fit check.</Hint>}
    </Section>
   </div>
   <div className="scroll limitResult">
    {error?<div className="guideError"><AlertTriangle/>{error}</div>:!q?<div className="pending">Checking the stays…</div>:hold?<div className="guideError"><AlertTriangle/><h3>Resolve the stay bends first</h3><p>{q.held.map(shopName).join(', ')}</p></div>:<>
     <div className="shopmetrics">
      {tire?<><Metric name={'Width limit at Ø'+compact(q.diameter)} value={q.maxWidth==null?'No fit':(q.capped?'≥ ':'')+fmt(q.maxWidth,1)} unit={q.maxWidth==null?'':'mm'}/>
       <Metric name="Limited by" value={short(q.maxFeature)} unit=""/>
       <Metric name="Trial tire gap" value={q.gap} digits={2}/>
      </>:<>
       <Metric name="Largest passing here" value={best?.teeth??'None'} unit={best?'T':''} digits={0}/>
       <Metric name="Main ring" value={g.ring} unit="T" digits={0}/>
       <Metric name="Main ring gap" value={current?.gap??'—'} digits={2}/>
      </>}
     </div>
     <div className="limitTitle"><b>{tire?'Same outside diameter · different widths':'Same chainline · different tooth counts'}</b><span>mm</span></div>
     <div className="limitScroll">
      {tire?<table className="table rangeTable">
       <thead><tr><th>Width</th><th>CS</th><th>SS</th><th>Limiting part</th><th>Gap</th><th>vs target</th></tr></thead>
       <tbody>{q.tires.map(r=><tr key={r.width} className={Math.abs(r.width-q.width)<.005?'current':''}>
        <td>{compact(r.width)}</td><td>{fmt(r.cs,2)}</td><td>{fmt(r.ss,2)}</td><td>{short(r.against)}</td>
        <td className={r.gap>=q.target?'pass':'miss'}>{fmt(r.gap,2)}</td><td>{bar(r.gap)}</td>
       </tr>)}</tbody>
      </table>:<table className="table rangeTable">
        <thead><tr><th>Ring</th><th>OD</th><th>Source</th><th>From A</th><th>Gap</th><th>vs target</th></tr></thead>
        <tbody>{q.rings.map(r=><tr key={r.teeth} className={r.teeth===g.ring?'current':''}>
         <td>{compact(r.teeth)}T</td><td>{fmt(r.diameter,2)}</td><td>{r.measured?'Measured':'Estimate'}</td>
         <td>{fmt(r.station,2)}</td><td className={r.gap>=q.target?'pass':'miss'}>{fmt(r.gap,2)}</td><td>{bar(r.gap)}</td>
        </tr>)}</tbody>
       </table>}
     </div>
     <Hint>{tire?'CS and SS show the smaller gap across both sides. Width is limited by the closest modeled part, including enabled bridges.':'From A measures the closest point along the drive-side chainstay from the dropout.'} Check the actual parts and allow for flex, knobs, runout and buildup.</Hint>
    </>}
   </div>
  </div>
 </ModalBox>
}

