import React,{useEffect,useState} from 'react'
import {Check,BookmarkPlus,ArrowRight,FileText} from 'lucide-react'
import {Button,Hint,ModalBox} from './Controls'
import {useV} from './studio'
import {solveDesign,errorText,rpc} from './bridge'
import {compact,signed} from './math'
import {Doc,Scene,G} from './types'
import {metricsList,metricUnit} from './Dialogs'
import {CustomPart,applyComponent,componentChecks,references,retained} from './customParts'
import './components.css'

const labels:Record<string,string>={
 upperStack:'Upper stack',lowerStack:'Lower stack',upperBore:'Upper seat Ø',lowerBore:'Lower seat Ø',
 steerer:'Upper steerer Ø',crownRace:'Crown seat Ø',forkLength:'Fork length',rake:'Fork offset',
 postDia:'Seatpost Ø',hubWidth:'Rear spacing',frontHub:'Front spacing',crank:'Crank length',barWidth:'Bar width',
 seatCollarDia:'Collar OD',seatClamp:'Clamp depth',seatCollarLip:'Clamp lip'
}
const label=(key:string)=>labels[key]||key[0].toUpperCase()+key.slice(1).replace(/[A-Z]/g,m=>' '+m.toLowerCase())
const display=(k:string,n:unknown)=>{
 if(n==null)return 'Automatic'
 if(Array.isArray(n))return n.map(q=>Array.isArray(q)?q.join(' × '):String(q)).join(', ')
 if(typeof n!=='number')return String(n)||'—'
 const unit=k==='grams'?' g':/angle|sweep|pitch$|flare/i.test(k)&&k!=='chainPitch'?'°':/bolts|spokes|cross|count|cog|sprocket|holes|teeth/i.test(k)?'':' mm'
 return compact(n,4)+unit
}
export function ComponentInfo({part,doc,compact=false}:{part:CustomPart,doc:Doc,compact?:boolean}){
 const omitted=retained(part),warnings=componentChecks(part,doc)
 return <div className="partInfo">
   <div className="partSource">
    <b><FileText size={14}/>{references[part.basis]}{part.partNumber&&<span>{part.partNumber}</span>}</b>
    <div>{part.source}</div>
    {part.notes&&<p>{part.notes}</p>}
   </div>
   {warnings.map(t=><Hint warning key={t}>{t}</Hint>)}
   {!!omitted.length&&<div className="partHeld"><b>Kept from this bike · excluded from preset</b>
    <div>{omitted.map(k=>label(k)+' '+display(k,doc.design.g[k])).join('  ·  ')}</div>
   </div>}
   {!compact&&part.group==='headset'&&<small>Nominal interfaces only. The head tube profile is unchanged. Verify fit and stack against the actual parts.</small>}
 </div>
}
export function ComponentReview({part}:{part:CustomPart}){
 const v=useV(),{doc,prefs,proposal,shareKey}=v
 const [alias,edit]=useState([part.name,part.partNumber].filter(Boolean).join(' · ').slice(0,140))
 const [solved,show]=useState<{scene:Scene,original:Doc}>()
 const [error,fail]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{
   let live=true
   fail('')
   applyComponent(doc,part,rpc).then(async next=>{
     const s=await solveDesign(next)
     if(live)show({scene:{s,doc:next},original:doc})
   }).catch(e=>{if(live)fail(errorText(e))})
   return()=>{live=false}
 },[doc,part])
 const preview=solved?.original===doc?solved.scene:undefined
 const stale=!shareKey||proposal?.token!==shareKey
 const blocked=!preview||stale||busy
 const name=alias.trim()
 const duplicate=prefs.parts.some(p=>p.category===part.category&&p.name.toLowerCase()===name.toLowerCase())
 const noSave=blocked||!name||duplicate
 const decide=async(save:boolean,apply:boolean)=>{
   if(!preview||blocked||save&&noSave)return
   wait(true)
   try{
     if(apply&&!await v.commit(preview,true,doc))return
     if(save)v.pref({parts:[{category:part.category,name,patch:part.patch,component:part},...prefs.parts]})
     await v.removeProposal()
     v.say((save?'Saved to My library. ':'')+(apply?'Applied to this drawing. Undo restores the previous setup.':'Your drawing is unchanged.'),'ok')
   }finally{wait(false)}
 }
 const rows:[string,unknown,unknown][]=preview?Object.entries(part.patch.g!).filter(([k])=>k!=='headset').map(([k,n])=>[k,doc.design.g[k as keyof G],n]):[]
 if(preview)for(const [k,n] of Object.entries(part.patch.weights||{}))rows.push(['grams',doc.design.weights?.[k],n])
 const metrics=preview?Object.keys(metricsList).filter(k=>Number.isFinite(v.m[k])&&Number.isFinite(preview.s.m[k])&&Math.abs(v.m[k]-preview.s.m[k])>=.005):[]
 const warnings=preview?.s.issues.filter(i=>!v.s.issues.some(p=>p.text===i.text))||[]
 return <ModalBox title="Review component" tag="AI proposal" wide extra="componentReview" x={!busy} foot={<>
   <Button disabled={busy} kind="quiet" onClick={()=>v.removeProposal().catch(v.problem)}>Dismiss proposal</Button>
   <span className="grow"/>
   <Button disabled={blocked} icon={ArrowRight} onClick={()=>decide(false,true).catch(v.problem)}>Apply once</Button>
   <Button disabled={noSave} icon={BookmarkPlus} onClick={()=>decide(true,false).catch(v.problem)}>Save to library</Button>
   <Button disabled={noSave} kind="primary" icon={Check} onClick={()=>decide(true,true).catch(v.problem)}>Save &amp; apply</Button>
 </>}>
  {stale&&<div className="pad"><Hint warning>The drawing changed. Dismiss this proposal and request a new preview of the current revision.</Hint></div>}
  {error?<div className="pad"><Hint warning>{error}</Hint></div>:!preview?<div className="pad">Checking dimensions…</div>:
   <div className="partColumns">
    <div><div className="overline">{part.category}</div><h2>{part.name}</h2>
     <ComponentInfo part={part} doc={doc}/>
     <label className="fieldLabel">Name in My library<input className="field" value={alias} maxLength={140} onChange={e=>edit(e.target.value)}/></label>
     {duplicate?<Hint warning>This name is in use. Choose another name to keep both presets.</Hint>:<small>Save to library keeps this preset on this PC. Apply once changes only the open drawing.</small>}
    </div>
    <div><h3>Supplied dimensions</h3>
     <table className="table"><thead><tr><th>Setting</th><th>On bike</th><th>Proposed</th></tr></thead><tbody>
      {rows.map(([k,a,b])=><tr key={k}><td>{k==='grams'?'Mass':label(k)}</td><td>{display(k,a)}</td><td className={JSON.stringify(a)===JSON.stringify(b)?'':'partDiff'}>{display(k,b)}</td></tr>)}
     </tbody></table>
     <h3>Effect on this bike</h3>
     {!metrics.length?<small>No change in the main measurements.</small>:<table className="table"><thead><tr><th>Measurement</th><th>Preview</th><th>Change</th></tr></thead><tbody>
      {metrics.map(k=><tr key={k}><td>{metricsList[k]}</td><td>{compact(preview.s.m[k])} {metricUnit(k)}</td><td>{signed(preview.s.m[k]-v.m[k],2)}</td></tr>)}
     </tbody></table>}
     {warnings.map((q,i)=><Hint key={i} warning>{q.text}</Hint>)}
    </div>
   </div>}
 </ModalBox>
}
