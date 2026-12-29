import React,{useEffect,useMemo,useState} from 'react'
import {AlertTriangle,ArrowRight,Download,FileText,Focus,ScanLine} from 'lucide-react'
import {useV} from '../studio'
import {ModalBox,Button,Hint,Segment,NumberBox,Select} from '../Controls'
import {type Doc,type Scene,type Unit} from '../types'
import {builtin,installedPart,nameOf} from '../rearPartsData'
import {rpc,solveDesign,saveOutput,errorText} from '../bridge'
import {type Report} from '../linkage/model'
import {type Sweep,type Finding,type Mounting,geometry,sweep,place,fixed,status,onHold} from './sweep'
import {findingKey,label,sweepCsv,sweepSheet,source} from './report'
import {Picture} from './Picture'
import {fmtU} from '../math'
import {pdfFile} from '../print/pdf'
import './yoke.css'

type Request={scene:Scene,choice:string,mount:Mounting}
async function study({scene,choice,mount}:Request,step:(n:number)=>boolean){
 const linkage=scene.doc.design.linkage
 const report=linkage?await rpc<Report>('suspension',{design:scene.doc.design,samples:61,gears:false,clearance:false}):undefined
 let neutral=scene
 if(linkage||choice!=='installed'){
   // Reuse the builder's actual yoke placement in a private hardtail
   // solution. Never install a BB-mounted hardtail part on a moving arm.
   let doc:Doc={...scene.doc,setups:undefined}
   if(linkage)doc=await rpc<Doc>('update',{doc,patch:{linkage:null}})
   if(choice!=='installed'){
     doc={...doc,drawing:{...doc.drawing,models:doc.drawing.models?.filter(m=>m.mount!=='yoke')}}
     doc=await rpc<Doc>('update',{doc,patch:{framePart:{slot:'yoke',id:choice}}})
   }
   neutral={doc,s:await solveDesign(doc)}
 }
 if(!step(.02))throw Error('Stopped')
 const geo=geometry(neutral)
 if(choice!=='installed')geo.notes.unshift('Trial part only. The drawing and any registered models are unchanged.')
 if(linkage)geo.notes.unshift('Placement study only. A moving yoke requires its own mounts. Check the pivots, tabs and links separately.')
 return sweep(geo,scene,mount,report,step)
}

type Read=(v:number)=>string
function Trace({r,f,i,select,read}:{r:Sweep,f:Finding,i:number,select:(n:number)=>void,read:Read}){
 const a=f.values[i],p=a.pose,values=f.values
 const lo=Math.min(r.minimum,...values.map(q=>q.gap)),hi=Math.max(r.minimum,...values.map(q=>q.gap))
 const x=(n:number)=>6+488*n/r.poses.at(-1)!.at,y=(n:number)=>46-39*(n-lo)/Math.max(.2,hi-lo)
 const stamps=r.poses.map((v,j)=>({j,tag:v.tag})).filter(v=>!!v.tag)
 return <div className="ycTrace">
   <div><b>{label(r)} {read(p.at)}</b>{r.kind==='shock'&&<span>Rear travel {read(p.travel)}</span>}<span className="grow"/>
    <button className="textlink" onClick={()=>select(f.worst)}>Tightest gap</button>
   </div>
   <svg viewBox="0 0 500 53" preserveAspectRatio="none" role="img" aria-label="Gap by position. Dashed line indicates the target.">
    <line x1={6} x2={494} y1={y(r.minimum)} y2={y(r.minimum)} stroke="#c06d36" strokeDasharray="4 3"/>
    <polyline points={values.map(q=>x(q.pose.at)+','+y(q.gap)).join(' ')} fill="none" stroke="#19716f" strokeWidth="2.2" strokeLinejoin="round"/>
    <line x1={x(p.at)} x2={x(p.at)} y1={2} y2={52} stroke="#778ba3" strokeWidth={1}/>
    <circle cx={x(p.at)} cy={y(a.gap)} r={4} stroke="#fff" strokeWidth={1.4} fill="#145ec1"/>
   </svg>
   <input aria-label="Yoke travel sample" aria-valuetext={read(p.at)} type="range" min={0} max={values.length-1} step={1} value={i} onChange={e=>select(+e.target.value)}/>
   <div className="ycStamps">{stamps.map(({tag,j})=><button key={j} type="button" onClick={()=>select(j)} aria-pressed={i===j}>{tag} · {read(r.poses[j].at)}</button>)}</div>
 </div>
}

function PositionFields({m,set,unit}:{m:Mounting,set:(next:Mounting)=>void,unit:Unit}){
 const adjust=(q:Partial<Mounting>)=>set({...m,...q})
 return <div className="ycPosition">
  <span className="fieldLabel">Reference at top-out</span>
  <Segment label="Yoke attachment" value={m.on} onChange={on=>adjust({on})} options={[['frame','BB · fixed'],['link','Pivot A · moves']]}/>
  <div>
    <NumberBox label="X offset" v={m.x} set={x=>adjust({x})} min={-400} max={400} convert={unit}/>
    <NumberBox label="Y offset" v={m.y} set={y=>adjust({y})} min={-400} max={400} convert={unit}/>
    <NumberBox label="Rotation" v={m.turn} set={turn=>adjust({turn})} min={-180} max={180} unit="°"/>
  </div>
  <small>+X forward · +Y up · positive turns counterclockwise in drive view. {m.on==='link'?'Moves with the lower link about A.':'Stays fixed in the frame.'}</small>
 </div>
}
function Results({r,read,unit}:{r:Sweep,read:Read,unit:Unit}){
 const [chosen,pick]=useState(''),[at,seek]=useState<number>()
 const row=r.checks.find(f=>findingKey(f)===chosen)||r.checks[0]
 const i=at??row.worst,q=row.values[i]
 const choose=(f:Finding)=>{pick(findingKey(f));seek(undefined)}
 const issues=r.checks.filter(f=>onHold(f,r.minimum)).length
 const mark=status(q.gap,r.minimum,q.limited)
 const tag=q.limited?'Hold':read(q.gap)
 const a=place(q.surface,q.pose),b=place(q.target,q.pose)
 const point=(v:typeof a)=>[v.x,v.y,v.z].map(n=>read(n).split(' ')[0]).join('  /  ')
 return <div className="ycResults">
   <div className="ycMain">
    <div className="ycTitle">
     <div><span>{row.piece.name} · {row.band.title}</span>
      <div data-gap-state={mark}><strong>{tag}</strong> <b>{mark}</b></div>
     </div>
     <div><span>{source(r)} · {r.poses.length===1?'Static':r.poses.length+' positions'}</span>
      <small>Target {read(r.minimum)}</small></div>
    </div>
    {!q.limited?<Picture run={r} row={row} reading={q} label={tag}/>:<Hint warning>This surface could not be resolved. Check a smaller mesh or measure the part.</Hint>}
    <div className="ycKey"><span><i/>{row.piece.name}</span><span><i/>{row.band.note}{row.band.kind!=='tire'?' · R '+read(row.band.low)+' – '+read(row.band.high):''}</span></div>
    {r.poses.length>1&&!row.limited&&<Trace r={r} f={row} i={i} select={seek} read={read}/>}
    {!q.limited&&<div className="ycCoords"><b>Closest points · X / Y / Z ({unit})</b><div>Yoke <span>{point(a)}</span></div><div>Envelope <span>{point(b)}</span></div></div>}
   </div>
   <div className="ycList">
    <div><b>Minimum by surface</b><button className="textlink" onClick={()=>choose(r.checks[0])}><Focus size={13}/> Limiting gap</button></div>
    <small>{issues?issues+' to review':'All sampled gaps exceed the target'} · Select a row to inspect.</small>
    <div className="ycRows">
     {r.checks.map(f=>{
       const worst=f.values[f.worst],key=findingKey(f)
       return <button key={key} type="button" aria-label={f.band.title+' · '+f.piece.name} aria-pressed={row===f} onClick={()=>choose(f)}>
        <div><b>{f.band.title}</b><small>{f.piece.name}{f.piece.placed?' · placed':''}</small></div>
        <div><b data-low={onHold(f,r.minimum)}>{f.limited?'Hold':read(worst.gap)}</b>
         <small>{f.limited?'Unresolved':r.kind==='fixed'?status(worst.gap,r.minimum):'at '+read(worst.pose.at)}</small></div>
       </button>
     })}
    </div>
   </div>
 </div>
}
export function YokeClearance(){
 const v=useV(),{doc,g,data,prefs}=v
 const {unit,digits}=prefs
 const read=(n:number)=>fmtU(n,unit,digits)+' '+unit
 const linked=!!doc.design.linkage
 const [choice,choose]=useState(g.yoke?'installed':'')
 const [mount,setMount]=useState<Mounting>(fixed)
 const request=useMemo<Request>(()=>({scene:data,choice,mount}),[data,choice,mount])
 const [output,ready]=useState<{request:Request,result?:Sweep,error?:string}>()
 const [progress,step]=useState(0)
 const [saving,save]=useState(false)
 const [message,notice]=useState('')
 const r=output?.request===request?output.result:undefined
 useEffect(()=>{
   let live=true
   notice('');step(0)
   if(!choice||!g.bbPresent)return
   const job=setTimeout(()=>{
     study(request,n=>{if(live)step(n);return live}).then(result=>{if(live)ready({request,result})}).catch(e=>{if(live)ready({request,error:errorText(e)})})
   },38)
   return ()=>{live=false;clearTimeout(job)}
 },[request])
 const write=async(format:'pdf'|'csv')=>{
   if(!r)return
   save(true);notice('')
   try{
     const bytes=format==='pdf'?await pdfFile([sweepSheet({doc,s:v.s,shop:prefs.shop,print:prefs.print},r)],doc,'Yoke clearance'):sweepCsv(doc,r)
     const file=await saveOutput(doc.name+' - Yoke clearance',format,bytes)
     if(file)notice('Saved '+(format==='pdf'?'summary PDF.':'all positions to CSV.'))
   }catch(e){notice(errorText(e))}finally{save(false)}
 }
 const current=installedPart(doc,'yoke')
 const options:[string,string][]=[]
 if(!g.yoke)options.push(['','Choose a trial yoke…'])
 else options.push(['installed',(linked?'Saved':'On bike')+' · '+(current?nameOf(current):'Custom yoke')])
 for(const p of builtin.yoke)if(p.length&&p.width)options.push([p.id,'Trial · '+nameOf(p)])
 return <ModalBox wide units cycleTab title="Yoke clearance" tag={linked?'Suspension / Placement study':'Rear triangle / Clearance'} extra="yokeReview" foot={<>
    <Button icon={FileText} onClick={()=>write('pdf')} disabled={!r||saving}>Summary PDF</Button>
    <Button icon={Download} onClick={()=>write('csv')} disabled={!r||saving}>All positions CSV</Button>
    <div className="grow"/><small role="status">{message}</small>
    {!linked&&<Button kind="quiet" onClick={()=>{v.dismiss();v.inspect('Yokes')}}>Edit yoke <ArrowRight size={15}/></Button>}
    <Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
   <div className="ycContent">
    <div className="ycSide">
     <Select label="Yoke surface" options={options} value={choice} set={choose}/>
     {linked&&<PositionFields m={mount} set={setMount} unit={unit}/>}
     {r&&<><div className="ycNotes">
       <strong><AlertTriangle size={15}/> Check on the bike</strong>
       {r.geometry.notes.map(t=><p key={t}>{t}</p>)}
     </div>
     <details><summary>How to read the gap</summary>
      <p>The line joins the closest surface and envelope points. Negative values indicate overlap. Cranks sweep a full turn and rings use their tooth bands. The space outward from the inside face is reserved.</p>
      <p>XYZ starts at the BB, with positive Z on the drive side. Travel is sampled and can miss contact between positions. Allow for flex, tire variation and mud.</p>
      {r.kind==='slider'&&<p>Position starts at the front limit of the usable slot. Only the axle moves.</p>}
     </details></>}
    </div>
    {!g.bbPresent?<Hint warning>This layout has no bottom bracket for a yoke.</Hint>:!choice?<div className="ycBlank"><ScanLine size={28}/><h3>Choose a yoke to test</h3><p>Try a catalog part without replacing any frame hardware. The results are for layout review only.</p></div>
     :r?<Results r={r} read={read} unit={unit} key={choice+JSON.stringify(mount)}/>
     :output?.request===request&&output.error?<div className="ycBlank"><Hint warning>{output.error}</Hint></div>
     :<div className="ycBlank" role="status"><p>Checking yoke surfaces…</p><progress value={progress} max={1}/></div>}
   </div>
 </ModalBox>
}
