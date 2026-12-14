import React,{useMemo,useState} from 'react'
import {Download,RotateCcw} from 'lucide-react'
import {Button,Hint,Select,Segment} from './Controls'
import {saveOutput} from './bridge'
import {useV} from './studio'
import {compact,fmt,signed} from './math'
import {type BendLog,type Rig,lotOf} from './bench'
import {type RepeatMetric,type Samples,type Setting,metrics,repeatMetrics,repeatGroups,relativeMean,repeatsCsv,setupReadingsCsv} from './repeats'
import './repeats.css'

type Props={rig:Rig,log:BendLog[],die:string,recall:(s:BendLog)=>void}
const count=(n:number,item:string)=>n+' '+item+(n===1?'':'s')
const name=(s:string)=>s||'No lot recorded'
const value=(n:number|null)=>n==null?'—':compact(n,3)
const sign=(n:number|null)=>n==null?'—':Math.abs(n)<.0005?'0.000':signed(n,3)
const texts=(s:Setting)=>compact(s.loaded,3)+'° loaded · '+compact(s.pointer,3)+' mm · '+s.method+' · '+count(s.exact.length,'reading')
const explain={released:'Angle measured after releasing the load.',spring:'Loaded angle minus released angle.',radius:'Centerline radius after release.',pointer:'Pointer mark minus measured lead from the same end.'}

function RangePlot({s,m,refLot}:{s:Setting,m:RepeatMetric,refLot?:Samples}){
 const [start,offset]=useState(0)
 const maxRows=8,first=Math.min(start,maxRows*Math.floor((s.lots.length-1)/maxRows)),rows=s.lots.slice(first,first+maxRows)
 const low=s.lots.reduce((min,l)=>Math.min(min,l.measures[m].min),Infinity)
 const high=s.lots.reduce((max,l)=>Math.max(max,l.measures[m].max),-Infinity)
 const head=20,bottom=head+rows.length*47,pad=Math.max(.005,(high-low)*.12),min=low-pad,max=high+pad
 const scale=(n:number)=>150+455*(n-min)/(max-min)
 const caption=repeatMetrics[m].label
 const reference=refLot?.measures[m].mean
 return <div className="repeatChart">
    <svg width="100%" viewBox={'0 0 730 '+(bottom+34)} role="img" aria-label={caption+' · measured ranges by stock lot'}>
      {[0,.25,.5,.75,1].map(p=>{
        const n=min+(max-min)*p,x=scale(n)
        return <g key={p}><path d={'M'+x+' 7 V'+bottom} stroke="var(--stroke)" strokeDasharray="3 4"/><text x={x} y={bottom+18} textAnchor="middle">{fmt(n,3)}</text></g>
      })}
      {reference!=null&&<path d={'M'+scale(reference)+' 5 V'+bottom} stroke="var(--brand)" strokeDasharray="5 4" opacity=".65"/>}
      {rows.map((l,i)=>{
        const d=l.measures[m],a=scale(d.min),b=scale(d.max),mid=scale(d.mean)
        const lab=name(l.lot),isRef=l===refLot
        return <g key={l.lot} transform={'translate(0 '+(head+47*i+10)+')'}>
         <title>{lab} · {d.n} readings · {value(d.mean)}{repeatMetrics[m].u}</title>
         <text x="6" y="-2" textLength={lab.length>15?124:undefined} lengthAdjust="spacingAndGlyphs" style={{fontWeight:600,fill:isRef?'var(--brand)':'var(--ink)'}}>{lab.length>18?lab.slice(0,17)+'…':lab}</text>
         <text x="6" y="13" className="plotSub">{d.n} reading{d.n!==1?'s':''}{isRef?' · Reference':''}</text>
         {d.n>1&&<path d={'M'+a+' 0 H'+b} stroke="var(--ink)" strokeWidth="2" opacity=".42"/>}
         {d.values.length<=100&&d.values.map((n,j)=><circle key={j} cx={scale(n)} cy={0} r={4} fill="var(--base)" stroke="var(--ink)" strokeWidth="1.4"/>)}
         <path d={'M'+mid+' -7 l7 7 -7 7 -7 -7Z'} stroke="var(--base)" fill="var(--brand)" strokeWidth="1.4"/>
         <text x="719" y="4" textAnchor="end" style={{fill:'var(--ink)',fontWeight:640}}>{fmt(d.mean,3)}{repeatMetrics[m].u}</text>
        </g>
      })}
    </svg>
    <div className="benchHead"><small>◆ Mean · Line from lowest to highest{reference!=null?' · Dashed line at reference mean':''}</small>
    {s.lots.length>maxRows&&<div className="benchBtns"><Button disabled={!first} onClick={()=>offset(first-maxRows)}>Previous</Button>
      <small>{first+1}–{first+rows.length} of {s.lots.length}</small><Button disabled={first+rows.length===s.lots.length} onClick={()=>offset(first+maxRows)}>Next</Button></div>}</div>
 </div>
}

export function Repeatability({rig,log,die,recall}:Props){
 const v=useV()
 const [setting,choose]=useState(''),[lot,reference]=useState(''),[m,metric]=useState<RepeatMetric>('released')
 const [limit,more]=useState(32)
 const {settings,related,valid,excluded}=useMemo(()=>repeatGroups(log,rig),[log,rig])
 const s=settings.find(o=>o.key===setting)??settings[0]
 const comparable=s?.lots.filter(l=>l.lot&&l.list.length>1)??[]
 const ref=comparable.length>1?comparable.find(l=>l.lot===lot)??comparable[0]:undefined
 const meta=repeatMetrics[m]
 const save=async(summary:boolean)=>{
   try{
      const data=summary?repeatsCsv(s,ref):setupReadingsCsv(related)
      if(await saveOutput(summary?'Private offcut comparison':'Private setup readings','csv',data))v.say('Saved offcut data','ok')
   }catch(e){v.problem(e)}
 }
 return <div className="repeatPanel">
  <section className="benchCard">
   <div className="benchHead">
     <h3>{die} · {rig.material} {compact(rig.height,3)} × {compact(rig.width,3)} × {compact(rig.wall,3)} mm</h3>
     <Button icon={Download} disabled={!related.length} onClick={()=>save(false)}>Setup CSV</Button>
   </div>
   <small>{rig.machine} · {rig.groove} · from {rig.from} · clock {rig.clock}° · plane {rig.plane}°. {count(valid.length,'usable reading')} at {count(settings.length,'setting')} · {excluded} excluded. The setup CSV includes retired readings.</small>
   {s?<div className="repeatSelect">
    <Select label="Load, mark and measurement method" value={s.key} set={k=>{choose(k);reference('');more(32)}} options={settings.map(q=>[q.key,texts(q)] as const)}/>
    {ref&&<Select label="Reference lot" value={ref.lot} set={reference} options={comparable.map(l=>[l.lot,l.lot] as const)}/>}
   </div>:<Hint>Record offcuts on this setup first. To compare batches, repeat the same loaded angle, pointer mark and measurement method on each lot. Recall earlier settings from the offcut log.</Hint>}
  </section>
  {s&&<>
    <section className="benchCard">
     <div className="benchHead">
      <Segment label="Compare measure" value={m} onChange={metric} options={metrics.map(k=>[k,repeatMetrics[k].label] as const)}/>
      <Button icon={Download} onClick={()=>save(true)}>Comparison CSV</Button>
     </div>
     <small>{explain[m]} {count(s.exact.length,'reading')} including {count(s.checks,'independent check')}. Checks stay out of the fitted correction.</small>
     <RangePlot s={s} key={s.key} m={m} refLot={ref}/>
     <div className="benchRows"><table className="benchTable" aria-label="Spread by stock lot">
       <thead><tr><th>Stock lot</th><th>Count</th><th>Low</th><th>High</th><th>Mean</th><th>Range</th><th>Sample SD</th>{ref&&<th>vs reference</th>}</tr></thead>
       <tbody>{s.lots.map(l=>{
         const d=l.measures[m]
         return <tr key={l.lot} data-ref={l===ref}>
           <td><b>{name(l.lot)}</b><small>{l===ref?'Reference · ':''}{l.list[0].date}</small></td>
           <td>{d.n}</td><td>{value(d.min)}</td><td>{value(d.max)}</td><td><b>{fmt(d.mean,3)}{meta.u}</b></td>
           <td>{value(d.spread)}</td><td>{value(d.deviation)}</td>{ref&&<td>{l===ref?'Reference':sign(relativeMean(l,ref,m))}</td>}
         </tr>
       })}</tbody>
     </table></div>
     <small>Range and sample standard deviation need two readings. Differences compare named lot means at the same setting. These observations describe your offcuts. They do not change a die or set an acceptance limit.</small>
     {s.lots.some(l=>!l.lot)&&<Hint>Unlabeled readings may include several batches. They stay out of comparisons between named lots.</Hint>}
    </section>
    <section className="benchCard">
     <div className="benchHead"><h3>Individual readings</h3><small>{compact(s.loaded,3)}° loaded · {compact(s.pointer,3)} mm mark · {s.method}</small></div>
     <div className="benchRows"><table className="benchTable">
      <thead><tr><th>Stock lot</th><th>Released</th><th>Springback</th><th>CLR</th><th>Mark − lead</th><th/></tr></thead>
      <tbody>{s.exact.slice(0,limit).map(r=><tr key={r.key}>
       <td><b>{name(lotOf(r))}</b><small>{r.date} · {r.check?'Check':'Fit'}{r.note?' · '+r.note:''}</small></td>
       <td>{value(r.released)}°</td><td>{value(r.loaded-r.released)}°</td><td>{value(r.radius)} mm</td>
       <td>{value(r.pointer-r.lead)} mm</td>
       <td><Button kind="subtle" icon={RotateCcw} onClick={()=>recall(r)}>Repeat setup</Button></td>
      </tr>)}</tbody>
     </table></div>
     {limit<s.exact.length&&<Button onClick={()=>more(n=>n+32)}>More readings</Button>}
     <small>Repeat setup restores the tooling, lot, measurement method, load and pointer mark. Enter fresh results for the new sample.</small>
    </section>
  </>}
 </div>
}
