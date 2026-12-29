import React,{useMemo,useState} from 'react'
import {Download} from 'lucide-react'
import {Button,Select,Switch} from '../Controls'
import {useV} from '../studio'
import {saveOutput} from '../bridge'
import {compact} from '../math'
import {Axis,val} from './model'
import {compareFields,comparisonCsv,Diff,fieldKeys,summarizeDeltas} from './compare'
import {useStudy} from './session'

const verySmall=(n:number)=>n!==0&&Math.abs(n)<.00001
const signed=(v:number,digits=5)=>(v>=.5*10**-digits?'+':'')+compact(Math.abs(v)<.5*10**-digits?0:v,digits)
function ChannelSummary({axis,items,channel,pick}:{axis:Axis,items:Diff[],channel:string,pick:(id:string)=>void}){
 const totals=useMemo(()=>summarizeDeltas(items),[items])
 const posUnit=axis.endsWith('Percent')?'%':' mm'
 const xs=items.map(q=>q.at),lo=Math.min(...xs),hi=Math.max(...xs)
 return <>
   <div className={'deltaCards'+(totals.length===4?' four':'')} data-testid="channel-summary">
    {totals.map(({id,peak,mean,valid,total,review,missing})=>{
     const f=compareFields[id],unit=f.unit==='%'?'pp':f.unit
     const span=Math.max(f.tol*1.35,Math.abs(peak?.delta||0)),band=15*f.tol/span
     const marks=(outside:boolean)=>valid.filter(q=>q.outside===outside).map(q=>{
       const x=lo===hi?90:3+174*((q.at-lo)/(hi-lo)),y=18-15*(q.delta/span)
       return `M${x.toFixed(2)},${y.toFixed(2)}v.01`
     }).join('')
     return <button key={id} type="button" aria-label={'Filter '+f.label} aria-pressed={id===channel} onClick={()=>pick(id===channel?'':id)}>
       <div><b>{f.label}</b><span className={review?'trWarn':''}>{review?review+' / '+total+' review':total+' within'}</span></div>
       <svg viewBox="0 0 180 36" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0" width="180" y={18-band} height={2*band} fill="#eaf1fa"/>
        <path d="M0 18h180" stroke="#9caec5" strokeWidth=".8"/>
        {valid.length>0&&[false,true].map(outside=><path key={String(outside)} strokeLinecap="round" d={marks(outside)} strokeWidth={outside?4:3} stroke={outside?'#b5470d':'#235990'}/>)}
       </svg>
       <div>{peak?<><strong>Peak {verySmall(peak.delta)?'<0.00001':signed(peak.delta)} {unit}</strong>{!verySmall(peak.delta)&&peak.delta!==0&&<span>at {compact(peak.at,4)}{posUnit}</span>}</>:'No calculated values'}</div>
       <div>{mean!=null&&<span>Mean |Δ| {verySmall(mean)?'<0.00001':compact(mean,5)} {unit}</span>}{!!missing&&<span className="trWarn">{missing} missing</span>}</div>
     </button>
    })}
   </div>
   <small>All readings by {axis.startsWith('shock')?'shock compression':'wheel travel'} ({compact(lo,4)}{posUnit}{hi!==lo?' to '+compact(hi,4)+posUnit:''}). Each band shows its own review threshold. Peak gives the signed difference of greatest magnitude. Select a card to filter the table.</small>
 </>
}

type Results={axis:Axis,rows:number,items:Diff[],unknown:string[],normcalc:boolean}
export function CheckResults({current}:{current:Results}){
 const {scene}=useStudy(),v=useV()
 const {axis,normcalc}=current
 const [review,filter]=useState(false),[channel,pick]=useState(''),[show,setShow]=useState(80)
 const save=async()=>{
  try{
   const name=await saveOutput(scene.doc.name+' - Comparison','csv',comparisonCsv(axis,current.items,normcalc))
   if(name)v.say('Saved '+name,'ok')
  }catch(e){v.problem(e)}
 }
 const items=current.items
 const diff=items.filter(q=>(!channel||q.id===channel)&&(!review||q.outside))
 const bad=items.filter(q=>q.outside).length
 return <div className="motionPaper">
      <div className="motionTrialHead"><h3>{current.rows} {current.rows===1?'row':'rows'} · {items.length} {items.length===1?'reading':'readings'} · {bad} to review</h3><div className="grow"/><Button icon={Download} onClick={save}>Differences CSV</Button></div>
      {current.unknown.length>0&&<small>{current.unknown.length} unrecognized columns skipped, including {current.unknown.slice(0,5).join(', ')}. Verify the channel names below.</small>}
      <p>Δ = Velodraft minus reference. Percentage differences are percentage points (pp). An unavailable value needs review.</p>
      <ChannelSummary items={items} axis={axis} channel={channel} pick={k=>{pick(k);filter(false);setShow(80)}}/>
      <div className="motionTools">
       <Select label="Channel" inline value={channel} set={pick} options={[['','All channels'],...fieldKeys.filter(id=>items.some(q=>q.id===id)).map(id=>[id,compareFields[id].label] as const)]}/>
       <Switch label="Review only" value={review} set={filter}/>
      </div>
      <table className="motionTable" data-testid="deltas"><thead><tr><th>At</th><th>Channel</th><th>Reference</th><th>Velodraft</th><th>Δ</th></tr></thead>
      <tbody>{diff.slice(0,show).map((q,i)=><tr key={i} className={q.outside?'flagged':''}>
       <td>{compact(q.at,4)}</td><td>{compareFields[q.id].label}</td><td>{val(q.given,4)}</td><td>{val(q.calc,4)}</td><td>{val(q.delta,5)}</td>
      </tr>)}</tbody></table>
      {!diff.length&&<small>No readings match this filter.</small>}
      {diff.length>show&&<Button onClick={()=>setShow(show+100)}>Show more</Button>}
    </div>
}
