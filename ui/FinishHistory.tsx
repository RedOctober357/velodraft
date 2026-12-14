import React,{useState} from 'react'
import {Download} from 'lucide-react'
import {Button,Hint,Select,Segment} from './Controls'
import {saveOutput} from './bridge'
import {useV} from './studio'
import {fmt,signed} from './math'
import {type FinishStatus,finishComparison,finishCsv,finishMethod,instrument} from './finishStudy'
import {Tiles} from './BenchFields'

const g=(v:number|undefined|null)=>v==null?'—':fmt(v,1)+' g'
const delta=(v:number|undefined|null)=>v==null?'—':signed(v,1)+' g'
const filters=(keys:string[],label:string)=>[['','All '+label] as const,...[...new Set(keys)].sort().map(k=>['='+k,k||'Unspecified'] as const)]
export function FinishHistory({history,frame,allowance}:{history:FinishStatus[],frame:string,allowance:number}){
 const v=useV()
 const [scope,view]=useState('current'),[coating,pick]=useState(''),[scale,set]=useState('')
 const {latest,pairs,stats,median,unmatched,repeated,scales,processes}=finishComparison(history,{
    frame:scope==='current'?frame:undefined,process:coating?coating.slice(1):undefined,scale:scale?scale.slice(1):undefined
 })
 const exportPairs=async()=>{
    try{
      if(await saveOutput('Private finish pairs','csv',finishCsv(latest)))v.say('Saved private finish comparison','ok')
    }catch(e){v.problem(e)}
 }
 return <>
  <section className="benchCard">
    <div className="benchHead"><h3>Compare finish weight</h3>
      <Segment label="Designs to compare" value={scope} onChange={view} options={[[ 'current','This design'],['all','All designs']]}/>
      <Button icon={Download} disabled={!latest.length} onClick={exportPairs}>Finish CSV</Button>
    </div>
    <div className="finishChoices">
      <Select label="Finish type" value={coating} set={pick} options={filters(history.map(h=>finishMethod(h.f)),'finishes')}/>
      <Select label="Weighing scale" value={scale} set={set} options={filters(history.map(h=>instrument(h.f)),'scales')}/>
    </div>
    <Tiles cells={[
       ['Matched frames',pairs.length,unmatched+' without a match'],
       ['Median gain',g(median),stats?'Mean '+g(stats.mean):'No pairs'],
       ['Range',stats&&stats.n>1?g(stats.spread):'—',stats&&stats.n>1?fmt(stats.min,1)+' to '+g(stats.max):'Two frames needed'],
       ['Drawing allowance',g(allowance),median!=null?'Median − drawing '+delta(median-allowance):'Current drawing']
    ]}/>
    <small>The latest finished reading per serial in this selection counts once. {repeated} earlier readings stay in the scale log. Each match needs an earlier bare reading of the same design and serial, with the same hardware and scale ID.</small>
    {pairs.length>0&&(scales.size>1||processes.size>1||scales.has('')||processes.has(''))&&<Hint>Scale IDs or finish types are mixed or missing. Use the filters to isolate a process and check the conditions before comparing gains.</Hint>}
  </section>
  <section className="benchCard">
    <div className="benchHead"><h3>Finished minus bare metal</h3><small>Only the open frame’s matched pair can update its drawing.</small></div>
    {latest.length>0?<div className="benchRows">
      <table className="benchTable" aria-label="Matched frame weights">
       <thead><tr><th>Serial · drawing</th><th>Bare</th><th>Finished</th><th>Gain</th><th>At weigh-in</th><th>Gain − plan</th></tr></thead>
       <tbody>{latest.map(({f,a,diff,issue})=><tr key={f.key}>
        <td><b>{f.serial}</b> · {f.bike} · {f.revision}
         <small>{finishMethod(f)||'Unspecified finish'} · {instrument(f)||'No scale ID'} · {f.items.join(', ')||'No hardware listed'}</small>
         {issue&&<small className="benchAmber">{issue}</small>}
        </td>
        <td>{g(a?.grams)}<small>{a?.date}</small></td>
        <td>{g(f.grams)}<small>{f.date}</small></td>
        <td><b>{g(diff)}</b></td>
        <td>{g(f.allowance)}<small>Allowance</small></td>
        <td>{delta(diff!=null&&f.allowance!=null?diff-f.allowance:null)}</td>
       </tr>)}</tbody>
      </table>
    </div>:<p>Record bare and finished weights under one serial or choose another set of frames.</p>}
    <small>Hardware changes, different scale IDs, lower finished weights and complete bikes cannot establish a finish allowance. No coating weight is taken from another bike.</small>
  </section>
 </>
}
