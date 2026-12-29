import React,{useState,useMemo,useEffect} from 'react'
import {CopyPlus,FileSpreadsheet,RotateCcw} from 'lucide-react'
import {Button,ModalBox,Switch,Select,Hint,NumberBox} from './Controls'
import {useV} from './studio'
import {useSchedule} from './Bends'
import {rpc,saveOutput,errorText} from './bridge'
import {Doc,shopName,Schedule,profile,Row} from './types'
import {compactU,compact} from './math'
import {dieInfo,turnWords} from './shop'
import {csv} from './output/csv'
import './bendRecovery.css'

type Move=Pick<Row,'mark'|'turn'|'stockTurn'|'radius'>
type Miss={miss:number,tangent:number}
type Trial={ok:boolean,steps:Move[],machine:(null|{pointer:number|null,scale:number|null,die?:string})[],before?:Miss,after:Miss,lead:number,end:number,tilt:number,newIndexDelta?:number,holds:string[],review:string[],doc?:Doc}
export function BendRecovery(){
 const v=useV(),id=v.sub,sc=useSchedule()[id]
 if(!sc||sc.error||!sc.rows.length||sc.provisional)return <ModalBox title="Bend recovery"><Hint warning={!!sc}>{sc?.error||(sc?'Resolve both end profiles and the bend layout first.':'Loading the bender sequence…')}</Hint></ModalBox>
 return <Study sc={sc} key={id+'-'+v.version}/>
}
function Study({sc}:{sc:Schedule}){
 const v=useV(),{doc,prefs}=v,{unit,digits,shop}=prefs,{id}=sc
 const plan=useMemo(()=>sc.rows.map(row=>({...row,stockTurn:dieInfo(shop,profile(doc.design,id),row).stockTurn})),[sc,shop,id,doc])
 const [measured,record]=useState<Move[]>(plan)
 const [count,done]=useState(1),[refine,adjust]=useState(true),[blank,length]=useState(sc.cutLength??sc.total)
 const [pending,wait]=useState(false),[ack,confirm]=useState(false)
 const [invalid,flag]=useState<Record<string,number>>({})
 const validity=(label:string,index=-1)=>(valid:boolean)=>flag(prev=>{
   if(Object.hasOwn(prev,label)===!valid)return prev
   const next={...prev}
   if(valid)delete next[label];else next[label]=index
   return next
 })
 const stamp=React.useRef(0)
 const args=useMemo(()=>({doc,id,blank,refine,dies:shop.dies,options:{...shop.schedule,dieClock:shop.dieClock},actual:measured.slice(0,count)}),[doc,id,blank,refine,shop,measured,count])
 const [response,set]=useState<{source:typeof args,result?:Trial,error?:string}>()
 useEffect(()=>{
   let active=true
   const timer=setTimeout(()=>void rpc<Trial>('recover_bends',args).then(result=>{if(active)set({source:args,result})}).catch(e=>{if(active)set({source:args,error:errorText(e)})}),140)
   return ()=>{active=false;clearTimeout(timer)}
 },[args])
 const invalidField=Object.keys(invalid).find(k=>invalid[k]<count)
 React.useLayoutEffect(()=>()=>{++stamp.current},[args,invalidField,ack])
 const data=response?.source===args?response:undefined,t=data?.result
 const fmt=(n:number)=>compactU(n,unit,digits),mm=(n:number)=>fmt(n)+' '+unit
 const field=(i:number,k:keyof Move,label:string,degree:boolean,min:number,max:number)=><NumberBox label={label+' '+(i+1)} validity={validity(label+' '+(i+1),i)} v={measured[i][k]} unit={degree?'°':'mm'} min={min} max={max} set={value=>record(measured.map((v,j)=>i===j?{...v,[k]:value}:v))}/>
 const save=async(copy:boolean)=>{
   if(!t?.ok||pending||!ack||invalidField)return
   const token=stamp.current
   wait(true)
   try{
     if(copy){
       const trial=await rpc<Trial>('recover_bends',{...args,copy:true})
       if(token!==stamp.current)return
       if(!trial.doc||!trial.ok)throw Error(trial.holds.join(' ')||'Recheck the trial.')
       if(await rpc('save',{path:'',variant:true,doc:trial.doc}))v.say('Saved a bend trial for this side only. Verify both miters.','ok')
     }else{
       const columns=['Tube','From end','Blank mm','Step','State','Start mm','Feed mm','Finished deg','Stock turn CW deg','CLR mm','Die clock deg','Linked die for trial','Pointer mm','Scale deg','First tip allowance mm','Last tip allowance mm','Reindex delta deg','Review']
       const rows=t.steps.map((r,i)=>[shopName(id),sc.from,blank,i+1,i<count?'Measured':'Trial',r.mark,r.mark-(i?t.steps[i-1].mark+t.steps[i-1].turn*Math.PI/180*t.steps[i-1].radius:0),r.turn,r.stockTurn,r.radius,shop.dieClock,t.machine[i]?.die,t.machine[i]?.pointer,t.machine[i]?.scale,t.lead,t.end,t.newIndexDelta,t.review.join(' · ')])
       if(await saveOutput(doc.name+' - '+id+' bend recovery','csv',csv({title:'Bend recovery',columns,rows})))v.say('Saved the trial in millimeters and degrees.','ok')
     }
   }catch(e){if(token===stamp.current)v.problem(e)}finally{wait(false)}
 }
 const lock=!ack||!t?.ok||pending||!!invalidField
 return <ModalBox wide units title="Bend recovery" tag={shopName(id)+' · Feed from '+sc.from+' · Die at '+shop.dieClock+'°'} extra="bendRecovery" foot={<>
   <Button kind="quiet" onClick={v.dismiss}>Close</Button><span className="grow"/>
   <Switch label="Both ends are still uncut" sub="Confirm before saving. The trial can reposition both miters." value={ack} set={confirm} disabled={!t||!!invalidField}/>
   <Button icon={FileSpreadsheet} disabled={lock} onClick={()=>void save(false)}>Trial CSV</Button>
   <Button icon={CopyPlus} disabled={lock} kind="primary" onClick={()=>void save(true)}>Save as new bike</Button>
 </>}>
  <div className="br-grid"><div className="br-fields">
    <h3>Actual blank</h3>
    <NumberBox label="Blank length" validity={validity('Blank length')} v={blank} min={1} max={5000} set={length}/>
    <Select label="Completed bends" value={String(count)} set={s=>done(+s)} options={plan.map((_,i)=>[String(i+1),(i+1)+' of '+plan.length] as const)}/>
    <p>Measure starts from the original blank edge at {sc.from}. Enter relaxed angles. Looking from {sc.from}, stock turns are relative to the previous step. Clockwise is positive.</p>
    {measured.slice(0,count).map((_,i)=><section key={i}><strong>Bend {i+1}</strong>
      {field(i,'mark','Start',false,0,5000)}
      {field(i,'turn','Finished angle',true,.1,165)}
      {field(i,'stockTurn','Stock turn',true,-360,360)}
      {field(i,'radius','Centerline radius',false,1,20000)}
    </section>)}
    <Button icon={RotateCcw} onClick={()=>{record(plan);length(sc.cutLength??sc.total);confirm(false);flag({})}}>Reset to plan</Button>
  </div><div className="br-result">
    <Switch label="Adjust remaining bends" sub="Only unbent starts, turns and angles can change." value={refine&&count<plan.length} disabled={count===plan.length} set={adjust}/>
    {invalidField?<Hint warning>Check {invalidField}. Confirm the restored value or enter a new one.</Hint>:!t?<Hint warning={!!data?.error}>{data?.error||'Reconstructing the blank…'}</Hint>:<>
     <div className="br-cards">
       <div><small>Miss with original plan</small><strong>{t.before?mm(t.before.miss):'Overlap'}</strong></div>
       <div><small>Miss with trial plan</small><strong>{mm(t.after.miss)}</strong></div>
       <div><small>Tangent before alignment</small><strong>{compact(t.after.tangent,2)}°</strong></div>
     </div>
     <p>Miss is the perpendicular distance from the last straight to the target joint, before moving the blank. The fitted copy reorients the entire tube by {compact(t.tilt,2)}°.</p>
     <h3>Feed from {sc.from} · {unit}</h3>
     <table><thead><tr><th>Bend</th><th>Start</th><th>Feed</th><th>Radius</th><th>Stock turn</th><th>Finished</th></tr></thead><tbody>
     {t.steps.map((r,i)=>{
       const prev=t.steps[i-1],machine=t.machine[i]
       return <React.Fragment key={i}>
         <tr><td>{i+1} · {i<count?'Measured':'Trial'}</td><td>{fmt(r.mark)}</td><td>{fmt(r.mark-(prev?prev.mark+prev.turn*prev.radius*Math.PI/180:0))}</td><td>{fmt(r.radius)}</td><td>{turnWords(r.stockTurn,2)}</td><td>{compact(r.turn,2)}°</td></tr>
         <tr className="br-plan"><td>Design</td><td>{fmt(plan[i].mark)}</td><td>{fmt(plan[i].feed)}</td><td>{fmt(plan[i].radius)}</td><td>{turnWords(plan[i].stockTurn,2)}</td><td>{compact(plan[i].turn,2)}°</td></tr>
         {machine?.scale!=null&&machine.pointer!=null&&<tr><td colSpan={6}>Linked die · Pointer {mm(machine.pointer)} · Scale {compact(machine.scale,2)}°</td></tr>}
       </React.Fragment>
     })}</tbody></table>
     <h3>Material beyond the new tips</h3>
     <p>End {sc.from} · {mm(t.lead)} &nbsp; / &nbsp; End {sc.to} · {mm(t.end)}. {t.newIndexDelta==null?'':Math.abs(t.newIndexDelta)<.005?'First index unchanged.':'First index change '+turnWords(t.newIndexDelta,2)+'.'} Recheck the stripe and both notch orientations before marking.</p>
     {t.holds.map((w,i)=><Hint key={i} warning>{w}</Hint>)}
     {t.review.map((w,i)=><Hint key={i}>{w}</Hint>)}
     <p>The original bike remains unchanged. The trial applies to this tube only.</p>
     <p>Review die grip, springback, wall transitions and hardware contact. The copy uses the active build. Use the trial CSV for these blank allowances.</p>
    </>}
  </div></div>
 </ModalBox>
}
