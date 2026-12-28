import React,{useState,useLayoutEffect} from 'react'
import {Button,ModalBox,Switch,Hint,NumberBox,Segment,Metric,Stat} from './Controls'
import {Check,FileText,RotateCcw,Trash2,ArrowRight} from 'lucide-react'
import {useV} from './studio'
import {rpc,errorText,saveOutput} from './bridge'
import {Hood,shopName,shortName} from './types'
import {compact,fmt} from './math'
import {pair,angleValue,tiltWords} from './shop'
import {SheetPreview} from './print/svg'
import {pdfFile} from './print/pdf'
import {arcWord,padSeed,flangeDrawing,flangeSheet,FlangeTrial} from './print/flange'
import {sliderName} from './print/slider'
import './flange.css'

export function FlangeDialog(){
 const v=useV(),{doc,g,data,prefs,stay:id}=v
 const strato=g.sliderModel==='dso22',sliding=g.sliderModel!=='fixed'
 const other=pair(id)
 const existing=doc.design.hoods||[]
 const saved=existing.find(x=>x.id===id),second=existing.find(x=>x.id===other)
 const initial=saved||padSeed(data,id,strato)
 const same=!!saved&&!!second&&(['x','y','od','width','inner','arc','clock','thickness','draft','reserve'] as const).every(k=>second[k]===saved[k])
 const [fields,edit]=useState<Hood>(initial),[mirror,match]=useState(!g.asymmetric&&(!second||same))
 const [down,setDown]=useState(initial.clock<0)
 const [trial,ready]=useState<FlangeTrial>(),[busy,load]=useState(true),[error,fail]=useState('')
 const [mode,setMode]=useState('contact')
 const next=(draft=false,remove=false)=>{
   const list=existing.filter(x=>x.id!==id&&(!mirror||x.id!==other))
   if(remove)return list
   const item={...fields,id,draft}
   return [...list,item,...(mirror?[{...item,id:other}]:[])]
 }
 useLayoutEffect(()=>{
    let active=true;load(true);fail('')
    const timer=setTimeout(()=>{
     rpc<FlangeTrial>('hood_trial',{design:{...doc.design,hoods:next()}}).then(res=>{if(active){ready(res);load(false)}})
       .catch(e=>{if(active){ready(undefined);fail(errorText(e));load(false)}})
    },70)
    return()=>{active=false;clearTimeout(timer)}
 },[doc.design,fields,mirror])
 const save=async(draft=false,remove=false)=>{
    const hoods=next(draft,remove)
    if(!await v.tryPatch({hoods}))return
    v.dismiss()
    if(!draft&&!remove){v.setNotch(id);v.setEnd('A');v.go('Notching')}
 }
 const hit=trial?.results.find(a=>a.pat.id===id),peer=mirror&&trial?.results.find(a=>a.pat.id===other)
 const p=hit?.pat,h=p?.hood,setup=p?.setups[0]
 const held=!hit||!!p?.issue||!!(peer&&peer.pat.issue)
 const box=(k:Exclude<keyof Hood,'id'|'draft'|'reserve'>,label:string,min:number,max:number,u='mm',digits=3)=>
    <NumberBox label={label} v={fields[k]} unit={u} min={min} max={max} digits={digits} set={n=>edit(old=>({...old,[k]:n}))}/>
 const out=async()=>{
   if(!hit)return
   const ctx={...data,print:prefs.print,shop:prefs.shop}
   const pdf=await pdfFile([flangeSheet(ctx,hit),...(peer?[flangeSheet(ctx,peer)]:[])],doc,'Flange contact')
   if(await saveOutput(doc.name+' - '+id+' flange check','pdf',pdf))v.say('Flange layout saved.','ok')
 }
 return <ModalBox units title="Dropout flange" tag={shopName(id)+'  /  End A'} extra="axleDialog flangeDialog" wide foot={<>
   <Button icon={FileText} onClick={()=>out().catch(v.problem)} disabled={busy||!hit}>Trial PDF</Button>
   {saved&&<Button kind="quiet" icon={Trash2} onClick={()=>save(false,true)}>Remove{mirror&&second?' pair':''}</Button>}
   <span className="grow"/>
   <Button kind="quiet" onClick={v.dismiss}>Cancel</Button>
   <Button disabled={busy||!hit} onClick={()=>save(true)}>Save draft</Button>
   <Button kind="primary" disabled={busy||held} onClick={()=>save()}>Use measured flange <ArrowRight size={16}/></Button>
 </>}>
 <div className="axleGrid">
  <div className="axleMain">
   <div className="flexrow">
    <h3>{shopName(id)}</h3><span className="grow"/>
    <span className={'padResult '+(held?'hold':'')}>{busy?'Checking…':held?'Review contact':'Contour fits'}</span>
   </div>
   {error?<Hint warning>{error}</Hint>:!(hit&&p&&h&&setup)?<div className="pending">Checking the pad…</div>:<>
    <SheetPreview sheet={flangeDrawing(data,hit)} className="axlePicture padPlot"/>
    <div className="overview axleReadings">
     <Metric name="On flange" value={h.coverage+' / 720'} unit=""/>
     <Metric name={h.edge<0?'Past edge':'Edge margin'} value={h.count?Math.abs(h.edge):'—'} digits={2}/>
     <Metric name={h.arcMargin<0?'Past arc':'Arc margin'} value={h.count?Math.abs(h.arcMargin):'—'} digits={2} unit="°"/>
     <Metric name="Trim at A" value={p.issue?'Hold':p.lo} unit={p.issue?'':'mm'} digits={2}/>
    </div>
    {p.issue?<Hint warning>{p.issue}</Hint>:peer&&peer.pat.issue?<Hint warning>{shortName(other)} · {peer.pat.issue}</Hint>:p.approximation?<Hint warning>Section changes within the cut. The contour is a local approximation.</Hint>:<Hint>All contact points fit the entered pad. Check the actual insert, cutter and tube before committing a cut.</Hint>}
    <Segment value={mode} onChange={setMode} options={[['contact','Surface limits'],['cut','Mill trial'],['info','Datums']]}/>
    {mode==='contact'?<>
     <table className="table"><thead><tr><th>Boundary</th><th>Available</th><th>Contour needs</th></tr></thead>
      <tbody>
       <tr><td>From frame center</td><td>{fmt(h.from,2)} to {fmt(h.to,2)} mm</td><td>{h.count?fmt(h.minZ,2)+' to '+fmt(h.maxZ,2)+' mm':'—'}</td></tr>
       <tr><td>Around flange</td><td>{arcWord(fields.clock-fields.arc/2)} to {arcWord(fields.clock+fields.arc/2)}</td><td>{h.count?arcWord(h.minAngle)+' to '+arcWord(h.maxAngle):'—'}</td></tr>
       {peer&&<tr><td>Opposite stay</td><td>{peer.pat.hood.coverage} / 720</td><td>{peer.pat.issue?'Check fit':'Fits entered pad'}</td></tr>}
      </tbody>
     </table>
     <small>Green marks fit the pad. Red marks are outside. A missing section means the cutter does not intersect that part of the tube. The two axes use independent scales.</small>
    </>:mode==='cut'?<>
     <Stat label="Cutter diameter" n={fields.od} d={3}/>
     <Stat label="Tube to spindle" n={angleValue(setup,false)} u=""/>
     <Stat label={tiltWords(setup)} n={angleValue(setup,true)} u=""/>
     <Stat label="Deepest point from joint A" n={p.issue?'Hold':p.hi} d={3}/>
     <Stat label="Finished tip to tip" n={hit.tip??'Hold'} d={3}/>
     <small>Preview only. Use the full setup card for clock positions, lateral offsets, the opposite end and any additional passes.</small>
    </>:<p>Use the axle center for a fixed dropout. On a slider, use the fixed cross in Sliding dropouts. X runs forward along that line and Y points above it. Read the arc midpoint from forward, toward the top or bottom of the dropout, in the drive-side view on both sides. The inner edge runs out from the assembled hub face.</p>}
   </>}
  </div>
  <div className="axleParams">
   <div className="flexrow"><h3>Measured pad</h3><span className="grow"/><Button icon={RotateCcw} onClick={()=>{edit(initial);setDown(initial.clock<0)}} kind="quiet">Reset</Button></div>
   <b className="subcap">{sliding?sliderName(g.sliderModel)+' · body datum':'Axle datum'}</b>
   {strato?<small>DSO-22 starter uses the published width and cutter. The center, inner edge and arc position are estimates. Measure your dropout before use.</small>:<small>Starting values center a sample round pad on joint A. Enter dimensions from your actual drawing.</small>}
   {box('x','Center X',-500,500)}
   {box('y','Center Y',-500,500)}
   {box('od','Outside diameter',2,300)}
   {box('width','Flange width',.1,300)}
   {box('inner','Inner edge from hub',-250,250)}
   {box('thickness','Flange wall',.1,149)}
   <div className="fieldpair"><label>From forward</label><Segment label="Arc direction" options={[['up','Up'],['down','Down']]} value={down?'down':'up'} onChange={choice=>{setDown(choice==='down');edit(old=>({...old,clock:Math.abs(old.clock)*(choice==='down'?-1:1)}))}}/></div>
   <NumberBox label="Arc midpoint" unit="°" v={Math.abs(fields.clock)} set={n=>edit(old=>({...old,clock:n*(down?-1:1)}))} min={0} max={360} digits={3}/>
   {box('arc','Usable arc',1,360,'°')}
   <NumberBox label="Minimum edge margin" v={fields.reserve||0} set={reserve=>edit(old=>({...old,reserve}))} min={0} max={100} digits={3}/>
   <Switch label="Also use on other side" sub={second?'Replaces the current opposite flange.':'Mirror the pad across the frame.'} value={mirror} set={match}/>
   <Hint>Save draft keeps this end on hold. Use measured flange enables the mill card, wrap and tracing guide for the entered dimensions.</Hint>
   {strato&&<button className="textlink" onClick={()=>rpc('openReference',{key:'dso22'}).catch(v.problem)}>Strato reference ↗</button>}
  </div>
 </div>
 </ModalBox>
}