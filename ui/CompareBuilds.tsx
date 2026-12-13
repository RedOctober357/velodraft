import React,{useEffect,useState} from 'react'
import {Check,FileDown,Pin,RotateCcw,Save,Table2} from 'lucide-react'
import {Doc,Issue,WeightEstimate,Patch,series,shopName,Choices} from './types'
import {useV} from './studio'
import {Button,Hint,NumberBox,Segment,Select} from './Controls'
import {Field,Tiles} from './Measurements'
import {compact,fmt,signed} from './math'
import {rpc,saveOutput,errorText} from './bridge'
import {selectedPart,titles} from './partData'
import {csv} from './output/tables'
import {C,PrintCtx} from './print/draft'
import {Report} from './print/report'
import {pdfFile} from './print/pdf'
const parts=['fork','front','rear','crank','post','gearing','bar','stem','brake'] as const
type Group=typeof parts[number]
type Gap={id:string,station?:number,compression?:number,gap:number,measured?:boolean,index?:number}
type Result={metrics:Record<string,number|null>,gaps:Record<string,Gap>,issues:Issue[],weights:WeightEstimate}
type Audit={maxDrift:number,tubes:number,bends:number,stations:number,mounts:number,held:string[]}
type Comparison={patch:Patch,fixed:boolean,equal:boolean,pitch:number,audit:Audit|null,before:Result,after:Result,
   missing:string[],holds:string[],overrides:string[],pending:string[],applicable:boolean,different:boolean,parts:Choices}
type Tuning='crank'|'ring'|'chainLine'|'frontTire'|'rearTire'|'frontDia'|'rearDia'|'postShim'
type Input={choices:Partial<Record<Group,string>>,mode:'fixed'|'redesign',sag:'same'|'stated',tuning:Partial<Record<Tuning,number>>,mass:Record<string,string>}
const initial:Input={choices:{},mode:'fixed',sag:'same',tuning:{},mass:{}}
const offerings=(k:Group)=>series(k==='front'||k==='rear'?'wheel':k)
const measures:[string,string,string?,number?][]=[
 ['reach','Reach'],['stack','Stack'],['headAngle','Head angle','°',2],['trail','Trail'],['bbHeight','BB height'],['wheelbase','Wheelbase'],['frontCenter','Front-center'],
 ['sag','Sag at fork'],['sagPercent','Fork travel used','%'],['forkTravel','Fork travel'],['tire','Rear tire gap','mm',2],['front','Front tire gap¹','mm',2],['arm','Crank clearance','mm',2],['ring','Ring clearance','mm',2],
 ['postInsertion','Post insertion'],['postMargin','Room below post'],['postMinimumMargin','Above minimum'],['pedalGround','Pedal to ground'],['barX','Bar X'],['barY','Bar Y'],['saddleX','Saddle X'],['saddleY','Saddle Y'],
 ['frame','Frame','g'],['parts','Components','g'],['complete','Complete bike','g']
]
const measurements=(r:Comparison)=>r.before.metrics.rearTravel!=null?[
 ...measures.slice(0,10),['rearTravel','Rear wheel travel'],['rearSag','Rear wheel at sag'],['linkage','Other sweep gaps','mm',2],...measures.slice(10)
] as typeof measures:measures
const pos=(g?:Gap)=>g?(g.id==='crown'?'Fork crown':shopName(g.id)||g.id)+(g.station!=null?' · '+fmt(g.station,1)+' from A':g.compression!=null?' · '+fmt(g.compression,1)+' compressed':''):''
const place=(r:Result,k:string)=>r.gaps[k]?pos(r.gaps[k]):k==='frame'?(r.weights.weighedFrame?'Whole-frame scale':r.weights.held.length?'Provisional':'Calculated + allowances'):''
const weights=(r:Comparison)=>{
 const a=r.before.weights.items,b=r.after.weights.items
 return [...new Set([...a,...b].map(w=>w.key))].map(key=>{
    const x=a.find(t=>t.key===key),y=b.find(t=>t.key===key)
    return {key,label:(x||y)!.label,before:x?.grams,after:y?.grams,basis:y?.entered?'Entered':y?.basis??'Removed',original:x?.entered?'Entered':x?.basis??'Absent'}
 })
}
const current=(r:Comparison)=>r.fixed?'Fixed frame':'Redesign'
const setting=(r:Comparison)=>r.equal?'Equal sag %':'Stated sag'
const status=(r:Comparison)=>r.holds.length?'Incompatible':r.pending.length?'Review scale entries':!r.different?'No changes':'Ready to compare'
const notices=(r:Comparison)=>[...new Set([...r.holds,...r.missing,...r.after.issues.map(i=>i.text),...r.pending.map(k=>'Decide whether to retain the entered weight for '+k+'.')])]
const names=(doc:Doc,r:Comparison)=>parts.map(k=>{
 const a=selectedPart(doc,k)
 const id=r.patch.choices?.[k]
 return [titles[k],a.label,offerings(k).find(p=>p.id===id)?.title||a.label]
})
function table(doc:Doc,r:Comparison){
 return csv({title:'Build comparison',columns:['Section','Item','Unit','Pinned','Candidate','Change','Pinned check','Candidate check'],
   rows:[
    ['Build',status(r),'',doc.name,doc.revision,null,current(r),setting(r)],
    ...names(doc,r).map(([k,a,b])=>['Component',k,'',a,b]),
    ...Object.entries(r.patch.g||{}).filter(([,v])=>typeof v==='number').map(([k,v])=>['Input',k,'',String((doc.design.g as any)[k]),String(v)]),
    ...measurements(r).map(([k,label,u='mm'])=>{
       const a=r.before.metrics[k],b=r.after.metrics[k]
       return ['Measure',label,u,a,b,a==null||b==null?null:b-a,place(r.before,k),place(r.after,k)]
    }),
    ...weights(r).map(w=>['Weight',w.label,'g',w.before,w.after,(w.after??0)-(w.before??0),w.original,w.basis]),
    ...notices(r).map(s=>['Check',s])
   ]})
}
function buildReport(ctx:PrintCtx,r:Comparison,title:string){
 const report=new Report(ctx,'Build comparison',current(r)+'    /    '+setting(r)+'    /    '+status(r)+'    /    '+title,'Pinned vs candidate','Build trial    /    Inspect fit and interfaces with actual parts')
 report.table(['Measure','Unit','Pinned','Candidate','Change','Candidate position'],[27,8,14,15,12,29],
   measurements(r).map(([k,label,u='mm',d=1])=>{
     const a=r.before.metrics[k],b=r.after.metrics[k]
     return {values:[label,u,a==null?'—':fmt(a,d),b==null?'—':fmt(b,d),a==null||b==null?'—':signed(b-a,d),place(r.after,k)],
       color:r.after.gaps[k]&&b!=null&&b<(ctx.doc.design.linkage?.hardware.minimum??ctx.doc.design.g.minGap)?C.red:C.ink,bold:k==='complete'}
   }),6.35,[0,1,5])
 if(ctx.doc.design.linkage)report.paragraph('Suspension frame. Geometry is at paired sag. Travel and minimum gaps use separate sweeps. Moving link clearances show shock compression unless labeled front.')
 report.paragraph('1. Minimum front clearance sampled over fork travel. Gaps are estimated. A dash indicates missing data. A whole-frame reading supersedes the individual frame items.')
 if(r.audit)report.paragraph('Frame check · '+r.audit.tubes+' members · '+r.audit.bends+' bends · '+r.audit.mounts+' marks · maximum movement '+fmt(r.audit.maxDrift,5)+' mm in frame coordinates.')
 report.heading('Components')
 report.table(['Item','Pinned','Candidate'],[21,39,40],names(ctx.doc,r),6.7,[0,1,2])
 report.heading('Checks')
 for(const t of notices(r))report.paragraph(t,r.holds.includes(t)?C.red:C.muted)
 report.heading('Mass changes · g')
 report.table(['Item','Pinned','Candidate','Change','Source'],[33,15,15,15,22],weights(r).filter(i=>i.before!==i.after||i.basis!==i.original||i.basis==='Entered').map(i=>
  [i.label,i.before==null?'—':fmt(i.before,1),i.after==null?'—':fmt(i.after,1),signed((i.after??0)-(i.before??0)),i.basis]),6.3,[0,4])
 return report.pages
}
const settings:[Tuning,string,number,number,string?][]=[['crank','Crank length',50,260],['ring','Chainring',8,100,'T'],['chainLine','Chainline',15,150],['postShim','Travel reduction',0,100],['frontTire','Front width',1,500],['frontDia','Front tire OD',200,1400],['rearTire','Rear width',1,500],['rearDia','Rear tire OD',200,1400]]
const groupFor=(k:Tuning):Group=>k.startsWith('front')?'front':k.startsWith('rear')?'rear':k==='postShim'?'post':'crank'
export function CompareBuilds(){
 const v=useV(),{doc}=v
 const [pinned]=useState(doc),[state,change]=useState<Input>(initial),[busy,working]=useState(false)
 const [title,name]=useState(doc.name.slice(0,90)+' · B')
 const [data,set]=useState<{input:Input,r?:Comparison,error?:string}>()
 const [tab,show]=useState('geometry')
 const r=data?.input===state?data.r:undefined
 const same=doc===pinned
 const update=(patch:Partial<Input>)=>change(s=>({...s,mass:{},...patch}))
 const swap=(k:Group,id:string)=>{
   const choices={...state.choices}
   if(!id)delete choices[k];else choices[k]=id
   const tuning=Object.fromEntries(Object.entries(state.tuning).filter(([key])=>groupFor(key as Tuning)!==k))
   update({choices,tuning})
 }
 useEffect(()=>{
   let live=true
   const t=setTimeout(()=>rpc<Comparison>('build_trial',{doc:pinned,...state}).then(r=>{if(live)set({input:state,r})}).catch(e=>{if(live)set({input:state,error:errorText(e)})}),80)
   return()=>{live=false;clearTimeout(t)}
 },[state,pinned])
 const output=async(kind:'csv'|'pdf'|'copy')=>{
   if(!r||busy)return
   working(true)
   try{
     const ctx={...v.data,doc:pinned,shop:v.prefs.shop,print:v.prefs.print}
     if(kind==='copy'){
        const variant=await rpc<Doc>('update',{doc:pinned,patch:{...r.patch,name:title.trim()}})
        const path=await rpc<string|null>('save',{doc:variant,path:'',variant:true})
        if(path)v.say('Variant saved. Your pinned drawing stays open.','ok')
     }else{
        const value=kind==='csv'?table(pinned,r):await pdfFile(buildReport(ctx,r,title),pinned,'Build comparison')
        if(await saveOutput(title+' comparison',kind,value))v.say('Build comparison saved.','ok')
     }
   }catch(e){v.problem(e)}finally{working(false)}
 }
 const inputValue=(k:Tuning)=>{
    const group=groupFor(k)
    const p=offerings(group).find(t=>t.id===state.choices[group]) as any
    return state.tuning[k]??p?.g?.[k]??p?.[k.endsWith('Dia')?'dia':'tire']??pinned.design.g[k]
 }
 const ready=same&&r?.applicable&&!busy
 const target=pinned.design.linkage?.hardware.minimum??pinned.design.g.minGap
 const a=r?.before.metrics,b=r?.after.metrics
 const details=r?notices(r):[]
 const badge=(k:string,n:number|null)=>n==null?'':r?.after.gaps[k]||r?.before.gaps[k]?n<0?'benchBad':n<target?'benchAmber':'':k.startsWith('post')&&n<0?'benchBad':''
 return <div className="deskSplit">
  <aside className="deskRail">
   <div className="benchHead"><h3>Candidate build</h3><button className="linkBtn" onClick={()=>change(initial)}><RotateCcw size={12}/> Reset</button></div>
   <Field label="Variant name" value={title} set={name} length={112}/>
   <Segment label="Frame constraint" options={[[ 'fixed','Fixed frame'],['redesign','Redesign']]} value={state.mode} onChange={mode=>update({mode})}/>
   <Segment label="Sag comparison" value={state.sag} options={[[ 'same','Equal sag %'],['stated','Stated sag']]} onChange={sag=>update({sag})}/>
   <small>{state.mode==='fixed'?'Hold the welds and rotate to the rolling position.':'Keep the design constraints. Tube lengths and attachment points may change.'} {state.sag==='same'?'Use the original percentage for both forks.':'Use each fork’s specified compression.'}</small>
   {parts.map(k=><Select label={titles[k]} key={k} value={state.choices[k]??''} set={id=>swap(k,id)}
      options={[[ '','Keep · '+selectedPart(pinned,k).label],...offerings(k).map(i=>[i.id,i.title] as const)]}/>)}
   <hr/><h3>Custom dimensions</h3>
   {settings.map(([k,label,min,max,unit])=><NumberBox key={k} label={label} min={min} max={max} unit={unit??'mm'} v={inputValue(k)} set={value=>update({tuning:{...state.tuning,[k]:value}})}/>)}
   <small>Wheel presets replace the rim and tire. Use just width and OD to model another tire on the same rim.</small>
  </aside>
  <div className="deskMain">
   <div className="benchHead"><h3><Pin size={14}/> {pinned.name} · Rev {pinned.revision}</h3><div className="benchBtns">
    <Button icon={FileDown} disabled={!r||busy} onClick={()=>output('pdf')}>Build PDF</Button>
    <Button icon={Table2} disabled={!r||busy} onClick={()=>output('csv')}>Build CSV</Button>
    <Button icon={Save} disabled={!ready||!title.trim()} onClick={()=>output('copy')}>Save variant</Button>
    <Button icon={Check} kind="primary" disabled={!ready} onClick={()=>{if(r){v.patch(r.patch,true,pinned);v.dismiss()}}}>Apply build</Button>
   </div></div>
   {!same&&<Hint warning>The pinned design changed. Reopen this comparison to use the latest drawing.</Hint>}
   {!r?data?.input===state&&data.error?<Hint warning>{data.error}</Hint>:<p role="status">Checking the frame and component stack…</p>:<>
    <section className="benchCard" data-build-status={status(r)}>
     <div className="benchHead"><h3>{current(r)} · {setting(r)}</h3><b className={r.holds.length?'benchBad':r.pending.length?'benchAmber':r.applicable?'benchGood':''}>{status(r)}</b></div>
     <Tiles cells={(['complete','frame','bbHeight','headAngle'] as const).map((k,i)=>{
       const unit=[' g',' g',' mm','°'][i],d=i<2?0:2
       return [['Complete bike','Frame','BB height','Head angle'][i],fmt(b![k]!,d)+unit,signed(b![k]!-a![k]!,d)+unit+' vs pinned'] as const
     })}/>
     {r.audit?<p>Frame movement after removing pitch · {fmt(r.audit.maxDrift,5)} mm across {r.audit.tubes} members, {r.audit.bends} bends and {r.audit.mounts} marks. Pitch {signed(r.pitch,3)}°.</p>:<Hint warning>Redesign can move welds. Recheck tubing, stock, jig and cut sheets.</Hint>}
     {!!r.holds.length&&<Hint warning>{r.holds.join(' ')}</Hint>}
     {!!r.overrides.length&&<><hr/><h3>Measured weights on changed parts</h3>
      {r.overrides.map(k=><div key={k} className="benchHead"><span>{r.before.weights.items.find(i=>i.key===k)?.label??k} · {compact(pinned.design.weights![k])} g</span>
       <Segment label={'Old weight · '+k} options={[[ 'keep','Keep reading'],['clear','Use new estimate']]} value={state.mass[k]||''} onChange={x=>change({...state,mass:{...state.mass,[k]:x}})}/></div>)}
       {!!r.pending.length&&<small className="benchAmber">The preview includes undecided readings. Resolve each one before saving or applying.</small>}</>}
     {!!details.length&&<details open={!!r.after.weights.held.length}><summary className="benchAmber">Review {details.length} {details.length===1?'check or assumption':'checks and assumptions'}</summary>{details.map(d=><p key={d}>{d}</p>)}</details>}
    </section>
    <section className="benchCard">
     <div className="benchHead"><Segment label="Comparison details" value={tab} onChange={show} options={[[ 'geometry','Fit & clearance'],['weight','Mass ledger'],['parts','Parts']]}/>
      <small>{tab==='geometry'?'Gap target '+compact(target)+' mm · angles in degrees':tab==='weight'?'Weights in grams':'Catalog choices'}</small></div>
     <div className="benchRows">{tab==='geometry'?<table className="benchTable"><thead><tr><th>Measure</th><th>Pinned</th><th>Candidate</th><th>Change</th><th className="start">Limiting position</th></tr></thead>
      <tbody>{measurements(r).map(([k,label,unit='mm',d=1])=>{
        const before=a![k],after=b![k]
        const orig=place(r.before,k),next=place(r.after,k)
        return <tr key={k} data-metric={k}><td>{label} · {unit}</td><td className={badge(k,before)}>{before==null?'—':fmt(before,d)}</td><td className={badge(k,after)}><b>{after==null?'—':fmt(after,d)}</b></td><td>{before==null||after==null?'—':signed(after-before,d)}</td>
          <td className="start">{!!orig&&orig!==next&&<small>{orig} →</small>}{next}</td></tr>
      })}</tbody></table>:tab==='parts'?<table className="benchTable"><thead><tr><th>Item</th><th>Pinned</th><th>Candidate</th></tr></thead>
      <tbody>{names(pinned,r).map(([n,a,b])=><tr key={n}><td>{n}</td><td>{a}</td><td><b>{b}</b></td></tr>)}</tbody></table>:
      <table className="benchTable"><thead><tr><th>Item</th><th>Pinned</th><th>Candidate</th><th>Difference</th><th>Source</th></tr></thead>
       <tbody>{weights(r).map(w=><tr key={w.key}><td>{w.label}</td><td>{w.before==null?'—':fmt(w.before,1)}</td><td>{w.after==null?'—':fmt(w.after,1)}</td>
        <td>{signed((w.after??0)-(w.before??0),1)}</td><td>{w.original!==w.basis?w.original+' → ':''}{w.basis}</td></tr>)}</tbody></table>}
     </div>
     <p>¹ Front gap is the minimum across sampled travel. {pinned.design.linkage?'Geometry is at paired sag. Rear gap positions use shock compression.':'Rear stations are measured from dropout A.'} A dash indicates unavailable data. Whole-frame readings replace the individual frame estimates. Verify component interfaces and physical clearances.</p>
    </section>
   </>}
  </div>
 </div>
}
