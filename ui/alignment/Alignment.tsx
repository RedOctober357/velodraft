import React,{useState,useEffect,useRef} from 'react'
import {ArrowLeft,Bookmark,FileDown,FileSpreadsheet,RotateCcw,Trash2,X} from 'lucide-react'
import {useV} from '../studio'
import {WorkHeader,WorkReveal} from '../Stays'
import {Button,IconButton,NumberBox,Section,Select,Hint} from '../Controls'
import {fileKey,stamp,frameKey,uid} from '../bench'
import {pdfFile} from '../print/pdf'
import {saveOutput} from '../bridge'
import {compactU,parseLength,clamp} from '../math'
import type {Doc} from '../types'
import {initial,modeNames,gaugeFields,gaugeNames,isCenter,evaluateAlignment,validReading,validEntry,type GaugeKey,type Alignment,type AlignmentEntry,type AlignmentReport} from './model'
import {showReading,alignmentCSV,alignmentSheet} from './report'
import './alignment.css'

type Draft={data:Alignment,name:string}
const cache=new WeakMap<Doc,Draft>()
const fresh=():Draft=>({data:initial(),name:'As welded'})
function Input({id,session,set}:{id:GaugeKey,session:Alignment,set:(n?:number)=>void}){
 const {unit,digits}=useV().prefs
 const [typing,type]=useState<string>(),changed=useRef(false)
 const raw=session.values[id],ok=raw==null||validReading(id,raw,session.mode)
 const rendered=raw==null?'':compactU(raw,unit,digits)
 const current=raw==null?'':!Number.isFinite(raw)?'Invalid':raw!==0&&rendered==='0'?compactU(raw,unit,7):rendered
 return <div className={'ab-read'+(ok&&raw!=null?' recorded':'')}>
   <label><span>{gaugeNames[id]}</span><div><input aria-label={gaugeNames[id]} inputMode="decimal" aria-invalid={!ok}
     value={typing??current} placeholder="—" onChange={e=>{changed.current=true;type(e.target.value)}}
     onBlur={e=>{if(changed.current){const s=e.target.value.trim();set(s?parseLength(s,unit):undefined)}type(undefined);changed.current=false}}
     onFocus={e=>{changed.current=false;e.target.select()}}
     onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape'){e.stopPropagation();changed.current=false;e.currentTarget.blur()}}}/><small>{unit}</small></div>
   </label>
   <IconButton title={'Clear '+gaugeNames[id]} icon={X} size={13} disabled={raw==null} onClick={()=>set()}/>
 </div>
}

function Plot({r}:{r:AlignmentReport}){
 const colors=['#14669a','#ab481f'],axes=['Head','Seat']
 const pairs=[r.findings.slice(0,2),r.findings.slice(3,5)]
 const peak=Math.max(2,...pairs.flat().map(p=>Math.abs(p.value??0)),Math.abs(r.center??0))
 const pos=(v:number)=>clamp(v/peak,-1,1)*64
 return <div className="lateral-plot">
   <svg viewBox="0 0 540 176" role="img" aria-label="Axis offsets from the bottom bracket center plane">
    <rect x={1} y={1} width={538} height={174} rx={9} fill="#f6f9fc" stroke="#dce5ed"/>
    <g textAnchor="middle" fontSize="11" fill="#42556d">
     {pairs.map(([lo,hi],i)=>{
       const x=98+173*i,color=colors[i],l=lo.value,h=hi.value
       return <g key={x}>
        <text x={x} y={21} fontWeight="660" fill={color}>{axes[i]} axis</text>
        <path d={'M'+x+' 33v103'} stroke="#768499" strokeDasharray="4 3"/>
        {[46,126].map((y,j)=><g key={y}><path d={'M'+(x-70)+' '+y+'h140'} stroke="#dce5ed"/>
          {(j?l:h)!=null&&<circle cx={x+pos((j?l:h)!)} cy={y} r="5" fill={color}/>}</g>)}
        {l!=null&&h!=null?<line x1={x+pos(l)} y1="126" x2={x+pos(h)} y2="46" stroke={color} strokeWidth={3}/>:<text x={x} y={89}>Need centers</text>}
        <text x={x-47} y={157}>NDS</text><text x={x+47} y={157}>Drive</text>
       </g>
     })}
     <text x="444" y="21" fontWeight="660">Rear midpoint</text>
     <path d="M444 33v103" stroke="#768499" strokeDasharray="4 3"/>
     {r.center!=null&&r.usable!=null?<g>
       <rect x={444+pos(r.center)-11} y="46" width="22" height="80" rx="6" fill="#235477" opacity=".12"/>
       <path d={'M444 86h'+pos(r.center)} stroke="#a7461d" strokeWidth="2"/>
       <circle cx={444+pos(r.center)} cy="86" r="5" fill="#a7461d"/>
     </g>:<text x="444" y="89">{r.errors.length?'Check faces':'Need faces'}</text>}
     <text x="397" y={157}>NDS</text><text x="491" y={157}>Drive</text>
    </g>
   </svg>
   <p>From the rear · dashed lines mark the BB center. Offsets are exaggerated. Upper and lower points use the same scale.</p>
 </div>
}
export function AlignmentTable({back}:{back:()=>void}){
 const v=useV(),{doc,prefs,path}=v,{unit,digits}=prefs
 const [draft,setDraft]=useState(()=>cache.get(doc)??fresh())
 const {data:a,name}=draft
 const [choice,pick]=useState(''),[ask,confirm]=useState(''),[epoch,reset]=useState(0),[pending,wait]=useState(false)
 const [bad,block]=useState<Record<string,boolean>>({})
 const update=(patch:Partial<Alignment>)=>{setDraft(old=>({...old,data:{...old.data,...patch}}));confirm('')}
 const load=(d:Draft)=>{setDraft(d);reset(n=>n+1);confirm('');block({})}
 useEffect(()=>{cache.set(doc,draft)},[doc,draft])
 const r=evaluateAlignment(a,v.g.hubWidth)
 const previous=Array.isArray(prefs.alignmentSets)?prefs.alignmentSets:[]
 const bike=path?fileKey(doc,path):'',base=stamp([doc.revision,frameKey(doc)])
 const entries=previous.filter(e=>bike&&e?.bike===bike&&validEntry(e))
 const entry=entries.find(e=>e.id===choice)??entries[0]
 const linked=entry?.base===base
 const prior=linked?evaluateAlignment(entry.data,v.g.hubWidth):undefined
 const count=Object.keys(a.values).length
 const malformed=Object.values(bad).some(Boolean)||gaugeFields.some(([k])=>a.values[k]!=null&&!validReading(k,a.values[k]!,a.mode))
 const held=!count||malformed||!name.trim()
 const save=()=>{
   if(!bike||v.dirty||held)return
   const e:AlignmentEntry={id:uid(),base,bike,name:name.trim(),at:Date.now(),data:a}
   v.pref({alignmentSets:[e,...previous]});pick(e.id);confirm('')
 }
 const saveReport=async(ext:'pdf'|'csv')=>{
   if(held||pending)return
   wait(true)
   try{
    const label=name.trim()+'  /  '+new Date().toLocaleDateString()
    const data=ext==='csv'?alignmentCSV(a,r,label):await pdfFile([alignmentSheet(prefs.print,doc,a,r,label,unit,digits)],doc,'Frame alignment')
    if(await saveOutput(doc.name+' - Frame alignment',ext,data))v.say('Saved the alignment report.','ok')
   }catch(e){v.problem(e)}finally{wait(false)}
 }
 const fields=(...keys:GaugeKey[])=>keys.map(k=><Input key={k+epoch} id={k} session={a} set={n=>{
   setDraft(old=>{
     const values={...old.data.values}
     if(n==null)delete values[k];else values[k]=n
     return {...old,data:{...old.data,values}}
   });confirm('')
 }}/>)
 const request=(label:string,fn:()=>void)=>{
   if(ask===label){confirm('');fn()}else confirm(label)
 }
 const show=(n?:number,deg=false)=>showReading(n,deg,unit,digits)
 const review=r.findings.filter(f=>f.status==='Review'||f.status==='Check inputs').length
 const mode=(m:string)=>{
   if(!Object.hasOwn(modeNames,m)||a.mode===m)return
   if(count){confirm('mode:'+m);return}
   update({mode:m as Alignment['mode']})
 }
 return <>
 {!v.collapsed&&<aside className="inspector shopcol ab-controls">
  <WorkHeader title="Alignment table"/>
  <div className="pinControls">
    <Select label="Gauge reference" value={a.mode} options={Object.entries(modeNames)} set={mode}/>
    {ask.startsWith('mode:')&&<div className="ab-log-line"><Button onClick={()=>confirm('')}>Cancel</Button><Button onClick={()=>{
      const values={...a.values}
      for(const [k] of gaugeFields)if(isCenter(k)||k==='zero')delete values[k]
      load({name,data:{...a,values,mode:ask.slice(5) as Alignment['mode']}})
    }}>Clear heights and switch</Button></div>}
  </div>
  <div className="scroll" key={epoch}>
   <Section name="Reference and head tube">
    <p className="ab-tip">{a.mode==='center'?'Enter signed center offsets. Drive side is positive.':'Measure all center and hub face heights from the same table. Use the actual BB midpoint for zero.'}</p>
    {a.mode!=='center'&&fields('zero')}
    {fields('headBottom','headTop','headSpan')}
   </Section>
   <Section name="Seat tube">
    <p className="ab-tip">Gauge spans run between probe stations, projected onto the frame plane.</p>
    {fields('seatBottom','seatTop','seatSpan')}
   </Section>
   <Section name="Rear axle">
    <p className="ab-tip">Use installed hub contact faces. Enter the last two steps as drive minus non-drive, even with drive side down.</p>
    {fields('left','right','width','xStep','yStep')}
   </Section>
   <Section name="Review limits" open={false}>
    <NumberBox label="Distance" v={a.tolerance} min={.0001} max={20} set={tolerance=>update({tolerance})} validity={ok=>block(p=>({...p,length:!ok}))}/>
    <NumberBox label="Angle" unit="°" v={a.angle} min={.0001} max={10} set={angle=>update({angle})} validity={ok=>block(p=>({...p,angle:!ok}))}/>
    <p className="ab-tip">These flag deviations you want to check. Set them for your measuring process.</p>
   </Section>
  </div>
 </aside>}
 <div className="shopspace ab-main" data-testid="alignment">
  <div className="shopbar"><WorkReveal/><Button icon={ArrowLeft} onClick={back}>Side view</Button><div className="grow"/>
   <Button icon={FileSpreadsheet} disabled={held||pending} onClick={()=>saveReport('csv')}>CSV</Button>
   <Button icon={FileDown} disabled={held||pending} onClick={()=>saveReport('pdf')}>Report PDF</Button>
  </div>
  <div className="ab-scroll"><div className="ab-body lateral">
   <div className="ab-title"><div><div className="overline">Inspection · {unit} and degrees</div><h2>Frame alignment</h2></div><span>{count} readings · {review} to review</span></div>
   <div className="lateral-sets">
    <input aria-label="Inspection name" placeholder="Before welding" maxLength={60} value={name} onChange={e=>{const name=e.target.value;setDraft(prev=>({...prev,name}));confirm('')}}/>
    <Button icon={Bookmark} disabled={!bike||v.dirty||held} onClick={save}>Save inspection</Button>
    <Button icon={RotateCcw} onClick={()=>request('reset',()=>load(fresh()))}>{ask==='reset'?'Clear readings':'Reset'}</Button>
    {ask&& !ask.startsWith('mode:')&&<Button onClick={()=>confirm('')}>Cancel</Button>}
   </div>
   <p>{!bike||v.dirty?'Save the bike first to keep dated readings on this PC.':'Inspection history stays on this PC with this saved bike.'} Blank fields stay unknown. Use center coordinates from an arbor or correct for the local radius before entry.</p>
   {entry&&<div className="lateral-sets">
     <Select aria="Earlier inspection" value={entry.id} options={entries.map(e=>[e.id,e.name+' · '+new Date(e.at).toLocaleString()] as [string,string])} set={id=>{pick(id);confirm('')}}/>
     {linked?<Button onClick={()=>request('load',()=>load({name:entry.name,data:entry.data}))}>{ask==='load'?'Replace readings':'Recall inspection'}</Button>:<small>Different frame or revision</small>}
     <IconButton title={ask==='delete'?'Confirm removal':'Remove inspection'} icon={Trash2} onClick={()=>request('delete',()=>{v.pref({alignmentSets:previous.filter(e=>e.id!==entry.id)});pick('')})}/>
     {ask==='delete'&&<span>Click the bin again to remove this record.</span>}
   </div>}
   {malformed&&<Hint warning>Correct invalid inputs before saving.</Hint>}
   {r.errors.map(s=><Hint key={s} warning>{s}</Hint>)}
   {a.mode!=='center'&&r.zero==null&&<Hint>Enter BB plane height to show absolute offsets. Paired readings still establish spacing and lean.</Hint>}
   <div className="lateral-summary">
    <Plot r={r}/>
    <div>{['twist','rear','spacing'].map(id=>{
      const f=r.findings.find(f=>f.id===id)!
      return <div key={id} className="lateral-kpi" data-key={id}><span>{f.name}</span><b>{f.status==='Check inputs'?'Check':show(f.value,f.angle)+(f.value==null?'':f.angle?'°':' '+unit)}</b></div>
    })}</div>
   </div>
   <div className="ab-card"><table><thead><tr><th>Check</th><th>Result</th><th>Target</th><th>Change</th>{prior&&<th>Earlier</th>}<th>Review</th></tr></thead><tbody>
     {r.findings.map((f,i)=><tr key={f.id} data-result={f.id} className={['Review','Check inputs'].includes(f.status)?'ab-bad':''}>
       <td>{f.name}{f.angle?' (°)':''}<small>{f.why}</small></td>
       <td>{show(f.value,f.angle)}</td><td>{show(f.target,f.angle)}</td><td>{show(f.delta,f.angle)}</td>
       {prior&&<td>{prior.findings[i].status==='Check inputs'?'Check':show(prior.findings[i].value,f.angle)}</td>}<td>{f.status}</td>
     </tr>)}
    </tbody></table></div>
   <p>Limits ±{show(a.tolerance)} {unit} and ±{show(a.angle,true)}°. These readings describe lateral alignment only. They do not change the drawing, predict weld integrity or prescribe corrections.</p>
  </div></div>
 </div>
 </>
}
