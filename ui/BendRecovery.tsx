import React,{useState,useMemo,useEffect} from 'react'
import {CopyPlus,FileSpreadsheet,FileDown,RotateCcw} from 'lucide-react'
import {Button,ModalBox,Switch,Select,Hint,NumberBox} from './Controls'
import {useV} from './studio'
import {useSchedule} from './Bends'
import {rpc,saveOutput,errorText} from './bridge'
import {shopName,Schedule,profile} from './types'
import {compactU,compact} from './math'
import {dieInfo,turnWords} from './shop'
import {csv} from './output/csv'
import './bendRecovery.css'

import {type Move,type Trial,feedLength,receiverName,trialSheet} from './bendTrial'
import {pdfFile} from './print/pdf'
type End=''|'A'|'B'
export function BendRecovery(){
 const v=useV(),id=v.sub,sc=useSchedule()[id]
 const [cut,choose]=useState<End>('')
 const [result,store]=useState<{key:unknown,sch?:Schedule,error?:string}>()
 const request=useMemo(()=>{
   if(!sc||!cut)return
   const tail=cut==='A'?sc.tipBFromEdge:sc.tipAFromEdge
   return {design:v.doc.design,options:{reverse:cut==='B',dieClock:v.prefs.shop.dieClock,fromTips:true,lead:0,extra:Math.max(0,tail??sc.extra),reserve:sc.reserve}}
 },[sc,cut,v.doc.design,v.prefs.shop.dieClock])
 useEffect(()=>{
   if(!request)return
   let live=true
   rpc<Record<string,Schedule>>('schedules',request).then(m=>{if(live)store({key:request,sch:m[id],error:m[id]?.error})})
    .catch(e=>{if(live)store({key:request,error:errorText(e)})})
   return ()=>{live=false}
 },[request,id])
 if(!sc||sc.error||!sc.rows.length||sc.provisional)return <ModalBox title="Bend recovery"><Hint warning={!!sc}>{sc?.error||(sc?'Resolve both end profiles and the bend layout first.':'Loading the bender sequence…')}</Hint></ModalBox>
 const fixed=result&&result.key===request?result:undefined
 if(cut&&(!fixed?.sch?.rows?.length||fixed.error))return <ModalBox title="Bend recovery" foot={<Button onClick={()=>choose('')}>Both ends uncut</Button>}><Hint warning={!!fixed?.error}>{fixed?.error||'Locating the longest finished tip…'}</Hint></ModalBox>
 return <Study sc={cut?fixed!.sch!:sc} cut={cut} choose={choose} key={id+'-'+cut+'-'+v.version}/>
}
function Study({sc,cut,choose}:{sc:Schedule,cut:End,choose:(k:End)=>void}){
 const v=useV(),{doc,prefs}=v,{unit,digits,shop}=prefs,{id}=sc
 const plan=useMemo(()=>sc.rows.map(row=>({...row,stockTurn:dieInfo(shop,profile(doc.design,id),row).stockTurn})),[sc,shop,id,doc])
 const [measured,record]=useState<Move[]>(plan)
 const [count,done]=useState(1),[refine,adjust]=useState(true),[blank,length]=useState(sc.cutLength??sc.total)
 const [pending,wait]=useState(false),[ack,confirm]=useState(false)
 const [grip,setGrip]=useState(0),[switchTo,change]=useState<End>()
 const model=v.s.tubes[id],fixed=!!cut
 const label=(k:'A'|'B')=>{const name=k==='A'?model.target_a:model.target_b;return k+' · '+receiverName(name)}
 const [invalid,flag]=useState<Record<string,number>>({})
 const validity=(label:string,index=-1)=>(valid:boolean)=>flag(prev=>{
   if(Object.hasOwn(prev,label)===!valid)return prev
   const next={...prev}
   if(valid)delete next[label];else next[label]=index
   return next
 })
 const stamp=React.useRef(0)
 const args=useMemo(()=>({doc,id,blank,refine,dies:shop.dies,protected:cut||undefined,grip,
    options:{...shop.schedule,...(cut?{reverse:cut==='B',fromTips:true,lead:0,extra:sc.extra}:{}),dieClock:shop.dieClock},
    actual:measured.slice(0,count)}),[doc,id,blank,refine,shop,measured,count,cut,grip,sc.extra])
 const [response,set]=useState<{source:typeof args,result?:Trial,error?:string}>()
 useEffect(()=>{
   let active=true
   const timer=setTimeout(()=>void rpc<Trial>('recover_bends',args).then(result=>{if(active)set({source:args,result})}).catch(e=>{if(active)set({source:args,error:errorText(e)})}),140)
   return ()=>{active=false;clearTimeout(timer)}
 },[args])
 const invalidField=Object.keys(invalid).find(k=>invalid[k]<count&&(k!=='Required grip'||count<plan.length))
 const mismatch=fixed&&!(cut==='A'?model.target_a:model.target_b)
 useEffect(()=>{if(cut)confirm(false)},[args,invalidField,cut])
 React.useLayoutEffect(()=>()=>{++stamp.current},[args,invalidField,ack,switchTo])
 const data=response?.source===args?response:undefined,t=data?.result
 const fmt=(n:number)=>compactU(n,unit,digits),mm=(n:number)=>fmt(n)+' '+unit
 const field=(i:number,k:keyof Move,label:string,degree:boolean,min:number,max:number)=><NumberBox label={label+' '+(i+1)} validity={validity(label+' '+(i+1),i)} v={measured[i][k]} unit={degree?'°':'mm'} min={min} max={max} set={value=>record(measured.map((v,j)=>i===j?{...v,[k]:value}:v))}/>
 const save=async(mode:'copy'|'pdf'|'csv')=>{
   if(!t?.ok||pending||!ack||invalidField||switchTo!=null)return
   const token=stamp.current
   wait(true)
   try{
     if(mode==='copy'){
       const trial=await rpc<Trial>('recover_bends',{...args,copy:true})
       if(token!==stamp.current)return
       if(!trial.doc||!trial.ok)throw Error(trial.holds.join(' ')||'Recheck the trial.')
       if(await rpc('save',{path:'',variant:true,doc:trial.doc}))v.say(cut?'Saved a trial with end '+cut+' protected. Check the open end.':'Saved a bend trial for this side only. Verify both miters.','ok')
     }else if(mode==='pdf'){
       const page=trialSheet(prefs.print,doc,sc,t,count,blank,shop.dieClock,unit,digits)
       const output=await pdfFile([page],doc,'Bend recovery')
       if(token!==stamp.current)return
       if(await saveOutput(doc.name+' - '+id+' bend trial','pdf',output))v.say('Saved the trial sheet.','ok')
     }else{
       const columns=['Tube','From end','Blank mm','Step','State','Start mm','Feed mm','Finished deg','Stock turn CW deg','CLR mm','Die clock deg','Linked die for trial','Pointer mm','Scale deg','First tip allowance mm','Last tip allowance mm','Reindex delta deg','Review','Protected end','Mark zero','Required grip mm','Straight before mm','Straight after mm','Protected miter depth mm','Remaining end','Remaining receiver','Remaining cut depth mm','Remaining crop A mm']
       const rows=t.steps.map((r,i)=>[shopName(id),sc.from,blank,i+1,i<count?'Measured':'Trial',r.mark,feedLength(t.steps,i),r.turn,r.stockTurn,r.radius,shop.dieClock,t.machine[i]?.die,t.machine[i]?.pointer,t.machine[i]?.scale,t.lead,t.end,t.newIndexDelta,t.review.join(' · '),cut||'Neither',fixed?'Longest miter tip':'Original edge',t.protected?.required,t.protected?.available.find(k=>k.bend===i+1)?.before,t.protected?.available.find(k=>k.bend===i+1)?.after,t.protected?.depth,sc.to,t.protected?receiverName(t.protected.otherReceiver):'',t.protected?.otherReceiver?t.protected.otherDepth:undefined,t.protected?.cropA])
       if(await saveOutput(doc.name+' - '+id+' bend recovery','csv',csv({title:'Bend recovery',columns,rows})))v.say('Saved the trial in millimeters and degrees.','ok')
     }
   }catch(e){if(token===stamp.current)v.problem(e)}finally{wait(false)}
 }
 const lock=!ack||!t?.ok||pending||!!invalidField||switchTo!=null
 const protection=t?.protected
 const baseLength=sc.cutLength??sc.total
 const changed=measured!==plan||grip!==0||count>1||blank!==baseLength
 const pick=(next:End)=>{if(next!==cut)changed?change(next):choose(next)}
 return <ModalBox wide units title="Bend recovery" tag={shopName(id)+' · Feed from '+sc.from+' · Die at '+shop.dieClock+'°'} extra="bendRecovery" foot={<>
   <Button kind="quiet" onClick={v.dismiss}>Close</Button><span className="grow"/>
   <Switch label={fixed?'End '+cut+' and stripe match':'Both ends are still uncut'} sub={fixed?'I checked the cut, grip and feed from the tip.':'Confirm before saving. The trial can reposition both miters.'} value={ack} set={confirm} disabled={!t?.ok||!!invalidField||switchTo!=null}/>
   <Button icon={FileSpreadsheet} disabled={lock} onClick={()=>void save('csv')}>Trial CSV</Button>
   <Button icon={FileDown} disabled={lock} onClick={()=>void save('pdf')}>PDF</Button>
   <Button icon={CopyPlus} disabled={lock} kind="primary" onClick={()=>void save('copy')}>Save as new bike</Button>
 </>}>
  <div className="br-grid"><div className="br-fields">
    <h3>Actual blank</h3>
    <Select label="Finished miter" value={cut||'none'} options={[['none','Both ends uncut'],['A',label('A')],['B',label('B')]]} set={v=>pick(v==='none'?'':v as End)}/>
    {switchTo!=null&&<div className="br-confirm"><p>Switching the reference replaces these readings with the design values.</p><Button onClick={()=>choose(switchTo)}>Reset and switch</Button> <Button onClick={()=>change(undefined)}>Cancel</Button></div>}
    {fixed&&!mismatch&&<p className="br-zero">Feed from <b>{label(sc.from)}</b>. Zero is the longest tip of the finished miter. Measure the developed length from that tip to the uncut edge at {sc.to}.</p>}
    <NumberBox label="Blank length" validity={validity('Blank length')} v={blank} min={1} max={5000} set={length}/>
    <Select label="Completed bends" value={String(count)} set={s=>done(+s)} options={plan.map((_,i)=>[String(i+1),(i+1)+' of '+plan.length] as const)}/>
    {fixed&&!mismatch&&count<plan.length&&<><NumberBox label="Required grip" v={grip} min={.01} max={2000} set={setGrip} validity={validity('Required grip')}/><p>Minimum straight on each side of each remaining bend. Check your die and fixture.</p></>}
    <p>{fixed?'Measure all starts from the tip.':'Measure starts from the original blank edge at '+sc.from+'.'} Enter relaxed angles. Looking from {sc.from}, stock turns are relative to the previous step. Clockwise is positive.</p>
    {measured.slice(0,count).map((_,i)=><section key={i}><strong>Bend {i+1}</strong>
      {field(i,'mark','Start',false,0,5000)}
      {field(i,'turn','Finished angle',true,.1,165)}
      {field(i,'stockTurn','Stock turn',true,-360,360)}
      {field(i,'radius','Centerline radius',false,1,20000)}
    </section>)}
    <Button icon={RotateCcw} onClick={()=>{record(plan);length(baseLength);confirm(false);flag({});setGrip(0);done(1);adjust(true);change(undefined)}}>Reset to plan</Button>
  </div><div className="br-result">
    <Switch label="Adjust remaining bends" sub="Only unbent starts, turns and angles can change." value={refine&&count<plan.length} disabled={count===plan.length} set={adjust}/>
    {mismatch?<Hint warning>End {cut} is a joint datum only. Select a resolved miter. For a hood, finish its hardware setup first.</Hint>:invalidField?<Hint warning>Check {invalidField}. Confirm the restored value or enter a new one.</Hint>:!t?<Hint warning={!!data?.error}>{data?.error||'Reconstructing the blank…'}</Hint>:<>
     <div className="br-cards">
       <div><small>Miss with original plan</small><strong>{t.before?mm(t.before.miss):'Overlap'}</strong></div>
       <div><small>Miss with trial plan</small><strong>{mm(t.after.miss)}</strong></div>
       <div><small>{fixed?'Tangent change':'Tangent before alignment'}</small><strong>{compact(t.after.tangent,2)}°</strong></div>
     </div>
     {protection?<div className="br-zero">
       <strong>Keep {label(sc.from)} fixed</strong>
       <p>Zero rotation. Cut depth {mm(protection.depth)}. Full straight to first bend {mm(protection.straight)}. {protection.profileDelta!=null&&protection.profileDelta<=1e-6?'Original contour matches.':'Check the contour.'}</p>
       {protection.available.map(b=><p key={b.bend}>Bend {b.bend} grip · {mm(b.before)} before / {mm(b.after)} after</p>)}
     </div>:<p>Miss is the perpendicular distance from the last straight to the target joint, before moving the blank. The fitted copy reorients the entire tube by {compact(t.tilt,2)}°.</p>}
     <h3>Feed from {sc.from} · {unit}</h3>
     <table><thead><tr><th>Bend</th><th>Start</th><th>Feed</th><th>Radius</th><th>Stock turn</th><th>Finished</th></tr></thead><tbody>
     {t.steps.map((r,i)=>{
       const machine=t.machine[i]
       return <React.Fragment key={i}>
         <tr><td>{i+1} · {i<count?'Measured':'Trial'}</td><td>{fmt(r.mark)}</td><td>{fmt(feedLength(t.steps,i))}</td><td>{fmt(r.radius)}</td><td>{turnWords(r.stockTurn,2)}</td><td>{compact(r.turn,2)}°</td></tr>
         <tr className="br-plan"><td>Design</td><td>{fmt(plan[i].mark)}</td><td>{fmt(plan[i].feed)}</td><td>{fmt(plan[i].radius)}</td><td>{turnWords(plan[i].stockTurn,2)}</td><td>{compact(plan[i].turn,2)}°</td></tr>
         {machine?.scale!=null&&machine.pointer!=null&&<tr><td colSpan={6}>Linked die · Pointer {mm(machine.pointer)} · Scale {compact(machine.scale,2)}°</td></tr>}
       </React.Fragment>
     })}</tbody></table>
     {protection?<><h3>Open end {label(sc.to)}</h3>
       <p>{mm(t.end)} beyond the {protection.otherReceiver?'tip':'joint datum'}. {protection.otherReceiver?'Axis angle '+compact(protection.otherAngle,2)+'° · Cut depth '+mm(protection.otherDepth)+'. Use the trial drawing for the final wrap.':'Measure the hardware landing directly.'} {protection.cropA!=null&&'Trial A crop '+mm(protection.cropA)+'.'}</p></>:<>
     <h3>Material beyond the new tips</h3>
     <p>End {sc.from} · {mm(t.lead)} &nbsp; / &nbsp; End {sc.to} · {mm(t.end)}. {t.newIndexDelta==null?'':Math.abs(t.newIndexDelta)<.005?'First index unchanged.':'First index change '+turnWords(t.newIndexDelta,2)+'.'} Recheck the stripe and both notch orientations before marking.</p></>}
     {t.holds.map((w,i)=><Hint key={i} warning>{w}</Hint>)}
     {t.review.map((w,i)=><Hint key={i}>{w}</Hint>)}
     <p>The original bike remains unchanged. The trial applies to this tube only.</p>
     <p>Review die grip, springback, wall transitions and hardware contact. The copy uses the active build. Use the trial CSV for these blank allowances.</p>
    </>}
  </div></div>
 </ModalBox>
}
