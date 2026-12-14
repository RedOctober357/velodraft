import React,{useEffect,useMemo,useState} from 'react'
import {Calculator,ArrowRight,FileDown,History,Plus,Save,ClipboardCheck} from 'lucide-react'
import {useV} from './studio'
import {Button,Hint,Select,Segment} from './Controls'
import {Check,Field,Tiles} from './Measurements'
import {fileKey,journal} from './bench'
import {armId,shopName} from './types'
import {useShopCuts} from './Notching'
import {useSchedule} from './Bends'
import {PassStep} from './PassOrder'
import {saveOutput,errorText,movingGuide,guideFiles} from './bridge'
import {firstJoint,armOrder} from './linkage/memberJob'
import {pathKey} from './linkage/members'
import {JobArmStep} from './linkage/JobArmStep'
import {guideArchive} from './guideKit'
import {kitSummary} from './print/guides'
import {usePacketMotion} from './linkage/useReport'
import {Batch} from './print/book'
import {pdfFile} from './print/pdf'
import {RevisionPlan,revisionPlan,sheetCode} from './print/changes'
import {traveler} from './print/traveler'
import {armPacket} from './print/armTraveler'
import {cash,costSummary,enrichDraft,initialEstimate,refresh} from './cost'
import {JobCosts} from './JobUsage'
import {WorkOrder,Edition,Method,Preparation,Position,State,stateName,statuses,lastSetup,tag,newJob,changeJob,prepareJob,recordWork,setupDiff,standardMethod} from './jobs'

const time=(s:string)=>!Number.isFinite(Date.parse(s))?'Unknown date':new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
function EntryForm({line,record}:{line:Position,record:(state:State,reading:string,note:string)=>void}){
 const [reading,measure]=useState(''),[note,write]=useState(''),[mode,choose]=useState<State>(line.block?'hold':'done')
 const reason=mode==='hold'||mode==='rework'
 return <div className="benchCard jobEntry">
  <div className="benchHead"><h3>Record shop work</h3><Segment label="Work status" value={mode} onChange={choose}
   options={[['active','Started'],['hold','Hold'],['rework','Rework'],['done','Done']]}/></div>
  <div className="jobFields">
   <Field label="Reading & units" value={reading} set={measure} length={60} placeholder="e.g. 34.98 mm"/>
   <Field label={reason?'Reason':'Note or initials'} value={note} set={write} length={300} placeholder={reason?'Required':'Optional'}/>
   <Button icon={ClipboardCheck} kind="primary" disabled={reason?!note.trim():!!line.block} onClick={()=>record(mode,reading,note)}>Record {stateName[mode].toLowerCase()}</Button>
  </div>
  <small>Records only this step on this physical part. The drawing and stripe check cannot sign it off.</small>
 </div>
}
function HistoryList({job}:{job:WorkOrder}){
 const [selected,pick]=useState(lastSetup(job).key)
 const index=Math.max(0,job.editions.findIndex(e=>e.key===selected))
 const edition=job.editions[index],older=job.editions[index-1]
 const diff=older&&setupDiff(older,edition)
 const pinned=edition.estimate
 return <>
  <section className="benchCard">
   <div className="benchHead"><h3>Saved setups</h3>
    <Select aria="Setup history" value={edition.key} set={pick} options={job.editions.map((e,i)=>[e.key,'Setup '+(i+1)+' · '+time(e.at)])}/></div>
   <Tiles cells={[[edition.record.name,'Rev '+edition.record.revision,sheetCode(edition.record.id)],['Operations',String(edition.ops.length),diff?diff.changed.length+' changed · '+diff.added.length+' new · '+diff.removed.length+' removed':'Original setup'],
      ['Mill',edition.paired?'Paired stays':'Single tubes',edition.shop.angle==='off'?'Off square':'Included angle']]}/>
   <p>Reference only. Use the current packet for dimensions. This record retains the shop settings, operation list and part identities from this date.</p>
   <details><summary>Setup and build records</summary>
    <p>Die library · {edition.shop.dies.map(d=>d.name).join(' / ')||'None'}</p>
    <p>Components · {edition.hardware.filter(h=>h.ref).map(h=>h.ref).join(' / ')||'Custom'}</p>
    <p>Private estimate {edition.pricedAt?'attached '+time(edition.pricedAt):'at setup'} · {pinned?(costSummary(pinned).unpriced.length?'Partial · ':'')+cash(costSummary(pinned).cost,pinned.money)+' · Rev '+pinned.revision:'No estimate recorded'}</p>
    <div className="benchRows"><table className="benchTable"><thead><tr><th>Part</th><th>First end</th><th>Last recorded state at this setup</th></tr></thead>
     <tbody>{[...new Set(edition.ops.map(o=>o.tube))].map(id=>{
       const lines=statuses(job,edition).filter(l=>l.op.tube===id)
       return <tr key={id}><td>{tag(job,id)}</td><td>{id==='linkage'?'—':armId(id)?firstJoint(id,edition):edition.orders[id]||'A'}</td><td>{lines.filter(l=>l.state==='done').length} / {lines.length} done</td></tr>
     })}</tbody></table></div>
   </details>
  </section>
  <section className="benchCard">
   <h3>Work log · all setups</h3>
   {!job.entries.length?<p>No work signed off.</p>:<div className="benchRows"><table className="benchTable">
     <thead><tr><th>Setup / date</th><th className="start">Part / operation</th><th>Status</th><th>Recorded</th></tr></thead>
     <tbody>{[...job.entries].reverse().map(e=>{
       const i=job.editions.findIndex(d=>d.key===e.edition),op=job.editions[i].ops.find(r=>r.id===e.op)!
       return <tr key={e.key}><td>#{i+1} · Rev {job.editions[i].record.revision}<small>{time(e.at)}</small></td>
        <td className="start">{tag(job,op.tube)}<small>{op.title}</small></td><td>{stateName[e.state]}</td><td>{e.reading||'—'}<small>{e.note}</small></td></tr>
     })}</tbody></table></div>}
  </section>
 </>
}
function Changes({plan,live}:{plan:RevisionPlan,live:Preparation}){
 return <section className="benchCard">
    <h3>Page changes since {sheetCode(plan.reference.id)}</h3>
    <p>{plan.reprint} to print · {plan.kept} unchanged · {plan.removed} removed. {plan.updated?'Keep the replacement list with your packet.':'All pages match.'}</p>
    {plan.updated&&<div className="benchRows"><table className="benchTable"><thead><tr><th>Current sheet</th><th>Page</th><th>Action</th></tr></thead>
      <tbody>{plan.actions.map((a,i)=>a==='Keep'?null:<tr key={i}><td>{live.proof.pages[i].name}</td><td>{i+1}</td><td>{a}</td></tr>)}</tbody>
    </table></div>}
 </section>
}

export function Fabrication(){
 const v=useV(),{doc,s,prefs,path}=v,book=journal(prefs),jobs=book.jobs||[],project=fileKey(doc,path)
 const [startCosts]=useState(v.sub==='desk-jobCompare'?'compare':v.sub==='desk-jobCosts'?'actual':'')
 const [selected,select]=useState(jobs.find(j=>j.project===project)?.key||(startCosts?jobs[0]?.key:'')||'')
 const job=jobs.find(j=>j.key===selected),prev=job&&lastSetup(job)
 const [pending,edit]=useState<Method>(),[part,partId]=useState(''),[step,stepId]=useState(''),[tab,go]=useState(startCosts&&selected?'costs':'work')
 const [ref,setRef]=useState(''),[busy,work]=useState(false),[pin,setPin]=useState(true)
 const [data,show]=useState<{ctx:Batch,method:Method,live?:Preparation,plan?:RevisionPlan,error?:string,previous?:Edition}>()
 const cuts=useShopCuts(),runs=useSchedule(),other=!!job&&project!==job.project,unsaved=v.dirty||!path
 const {motion,error:motionFailure}=usePacketMotion(doc)
 const ctx=useMemo(()=>cuts&&runs.st&&!other&&(!doc.design.linkage||motion||motionFailure)?{doc,s,motion,shop:prefs.shop,print:prefs.print,...cuts,runs}:undefined,[doc,s,motion,motionFailure,cuts,runs,prefs.shop,prefs.print,other])
 const method=useMemo(()=>{
  const base=pending??(prev?{orders:prev.orders,paired:prev.paired,...prev.armFirst?{armFirst:prev.armFirst}:{},...prev.armKit?{armKit:true}:{}}:standardMethod)
  return doc.design.linkage?{...base,paired:false}:base
 },[pending,prev,doc.design.linkage])
 const previous=job?.editions.at(-2)
 useEffect(()=>{
   if(!ctx)return
   let valid=true
   prepareJob(ctx,method).then(async live=>{
      const compare=prev?.signature===live.setup.signature?previous:prev
      const plan=compare&&await revisionPlan(ctx,compare.record,live.proof)
      if(valid)show({ctx,method,live,plan,previous:prev})
   }).catch(e=>{if(valid)show({ctx,method,error:errorText(e),previous:prev})})
   return()=>{valid=false}
 },[ctx,method,previous,prev])
 const result=data&&ctx===data.ctx&&method===data.method&&prev===data.previous?data:undefined
 const live=result?.live,plan=result?.plan
 const current=!!job&&prev?.signature===live?.setup.signature&&!!live&&!unsaved
 const changed=prev&&live&&prev.signature!==live.setup.signature?setupDiff(prev,live.setup):null
 const start=job?.entries.at(-1),prior=start&&prev?.ops.find(o=>o.id===start.op)
 const view=live?.setup??prev,ids=[...new Set(view?.ops.map(o=>o.tube))]
 const id=[part,prior?.tube,ids[0]].find(k=>k&&ids.includes(k))||''
 const lines=job?statuses(job):[],group=lines.filter(l=>l.op.tube===id)
 const line=group.find(l=>l.op.id===step)??group.find(l=>l.state!=='done')??group.at(-1)
 const draft=book.drafts?.find(e=>e.project===project)
 const fresh=useMemo(()=>draft&&runs.st&&!other?refresh(initialEstimate(doc,path),{doc,s,runs,rack:prefs.stockRack}):undefined,
   [draft,doc,s,runs,prefs.stockRack,path,other])
 const stale=!!draft&&!!fresh&&(draft.basis!==fresh.basis||draft.revision!==doc.revision||draft.name!==doc.name)
 const estimate=useMemo(()=>stale||!fresh?undefined:enrichDraft(draft,fresh),[stale,draft,fresh])
 const count=lines.filter(l=>l.state==='done').length
 const selectJob=(key:string,tab='work')=>{select(key);edit(undefined);go(tab);stepId('');partId('');setRef('')}
 const save=(record:WorkOrder)=>{
    const updated=[record,...jobs.filter(j=>j.key!==record.key)]
    v.pref({book:{...book,jobs:updated}})
 }
 const commit=()=>{
   if(!live||other||unsaved||!path)return
   const setup={...live.setup,...pin&&estimate?{estimate:structuredClone(estimate)}:{}}
   const next=job?changeJob(job,setup):newJob(doc,path,ref,setup)
   save(next);selectJob(next.key);partId(id)
   v.say(job?'Setup saved · prior entries retained':'Job started · no work signed off','ok')
 }
 const record=(state:State,reading:string,note:string)=>{
   if(!current||!job||!line)return
   try{
     const next=recordWork(job,line.op.id,state,reading,note)
     save(next)
     const nextGroup=statuses(next).filter(l=>l.op.tube===id)
     partId(id)
     const after=nextGroup.slice(group.indexOf(line)+1)
     stepId(state==='done'?(after.find(l=>l.state!=='done')??nextGroup.find(l=>l.state!=='done'))?.op.id||line.op.id:line.op.id)
     v.say(tag(job,id)+' · '+line.op.title+' · '+stateName[state],'ok')
   }catch(e){v.problem(e)}
 }
 const kit=live&&kitSummary(live.proof.pages)
 const print=async(kind:'part'|'bundle'|'arms'|'all'|'packet'|'changes'|'kit')=>{
    if(!current||!ctx||!job||!live)return
    work(true)
    try{
      const proof=kind==='packet'||kind==='kit'?live.proof:kind==='changes'?plan?.proof:undefined
      const pages=kind==='arms'?armPacket({...ctx,rack:prefs.stockRack},job):proof?.pages??traveler(ctx,job,kind==='part'||kind==='bundle'?id:undefined,kind==='bundle')
      const title=kind==='arms'?job.ref+' arm shop packet':kind==='bundle'?tag(job,id)+' work sheets':(kind==='part'?tag(job,id):job.ref)+' '+(kind==='packet'?'packet':kind==='changes'?'changed pages':'traveler')
      const name=kind==='kit'?job.ref+' packet and guides':title
      const pdf=await pdfFile(pages,doc,name,proof?.record)
      const data=kind==='kit'?await guideArchive(doc,pages,pdf,()=>{},guideFiles,movingGuide):pdf
      if(await saveOutput(name,kind==='kit'?'zip':'pdf',data))v.say('Saved '+name,'ok')
    }catch(e){v.problem(e)}finally{work(false)}
 }
 const invalid=!ref.trim()||jobs.some(j=>j.ref.toLowerCase()===ref.trim().toLowerCase())
 const page=other||tab==='history'&&job?'history':!current?'setup':tab
 const arm=motion?.armTubes?.find(m=>pathKey(m)===id)
 const diagram=current&&line?live?.diagrams.get(line.op.id):undefined
 if(tab==='costs'&&job)return <JobCosts compareFirst={startCosts==='compare'} key={job.key} job={job} current={current} estimate={estimate} stale={stale} save={save}
   close={()=>go(current?'work':other?'history':'setup')}/>
 return <div className="deskSplit fabrication">
  <aside className="deskRail">
   <div className="benchHead"><h3>Fabrication jobs</h3><Button icon={Plus} kind="subtle" onClick={()=>selectJob('')}>New job</Button></div>
   <Select aria="Fabrication job" value={selected} set={k=>selectJob(k)} options={[['','New from this drawing'],...jobs.map(j=>[j.key,j.ref+' · '+lastSetup(j).record.name] as const)]}/>
   {job&&prev?<><p>{job.date} · Setup {job.editions.length} · Rev {prev.record.revision} · {sheetCode(prev.record.id)}</p>
    <div className="jobProgress"><div style={{width:(100*count/lines.length)+'%'}}/></div>
    <small>{count} of {lines.length} steps recorded done · {lines.filter(r=>r.state==='review'||r.state==='hold'||r.state==='rework').length} need attention</small>
    <Segment label="Job view" value={page} options={other?[['history','History']]:current?[['work','At bench'],['setup','Setup'],['pages','Print'],['history','History']]:[['setup','Setup'],['history','History']]} onChange={go}/>
    <Button icon={Calculator} onClick={()=>go('costs')}>Job costs</Button>
   </>:<Field label="Job number" value={ref} set={setRef} length={32} placeholder="e.g. 26-014"/>}
   {!other&&ids.length>0&&<>
    <hr/><Select label="Physical part" value={id} set={k=>{partId(k);stepId('')}} options={ids.map(i=>[i,shopName(i)+(job?' · '+tag(job,i):'')])}/>
    {page==='work'&&job?<div className="jobLines">
     {group.map(l=><button key={l.op.id} aria-pressed={line===l} data-op={l.op.id} data-state={l.state} onClick={()=>{stepId(l.op.id);partId(id)}}>
      <span>{l.op.title}</span><b>{stateName[l.state]}</b></button>)}
    </div>:page==='setup'&&<>
      {id==='linkage'?<Hint>Log a physical motion mock-up and measured results. See Suspension → Arms for individual tube mock-ups and end templates.</Hint>:armId(id)?<>
       <h3>End order · {shopName(id)}</h3>
       <Segment label="First joint" value={firstJoint(id,method)} options={id.slice(0,2).split('').map(k=>[k,k+' first'] as [string,string])}
         onChange={joint=>{
           const armFirst={...method.armFirst}
           if(joint===id[0])delete armFirst[id];else armFirst[id]=joint
           partId(id);edit({...method,armFirst})
         }}/>
       <small>Only the mill order changes. Mark from raw {id[0]}. Bend from {id[0]} toward {id[1]}.</small>
      </>:<>
      <h3>End order · {shopName(id)}</h3>
      <Segment label="First end" value={method.orders[id]||'A'} options={[['A','A first'],['B','B first']]} onChange={end=>{
       const orders={...method.orders}
       const sides=method.paired&&/^(cs|ss)L?$/.test(id)?[id.slice(0,2),id.slice(0,2)+'L']:[id]
       for(const part of sides)if(end==='A')delete orders[part];else orders[part]='B'
       partId(id);edit({...method,orders})
      }}/>
      <small>Changes end preparation and relief sequence for this part. Feed direction stays with the bender schedule.</small></>}
      {!!motion?.armTubes?.length&&<Check label="Arm guide cards & STL" value={!!method.armKit} on={armKit=>edit({...method,armKit})}/>}
      {!doc.design.linkage&&<Check label="Use Stay Slayer for paired stay cuts" value={method.paired} on={paired=>{
       const orders={...method.orders}
       if(paired)for(const side of ['cs','ss']){
         if(orders[side])orders[side+'L']=orders[side];else delete orders[side+'L']
       }
       edit({orders,paired})
      }}/>}
      {method.paired&&<Hint>The drive-side end order applies to the pair. Log each side separately. The fixture must be confirmed first.</Hint>}
      {stale&&<Hint warning>This bill is out of date. Refresh it in Estimate or start without prices.</Hint>}
      {estimate&&<Check label="Pin a private copy of this drawing’s estimate" value={pin} on={setPin}/>}
      {pending&&<Button kind="subtle" onClick={()=>edit(undefined)}>Reset staged changes</Button>}
    </>}
   </>}
   {current&&page==='work'&&arm&&<Button icon={FileDown} disabled={busy} onClick={()=>print('bundle')}>Traveler + templates PDF</Button>}
   {current&&page==='work'&&<Button icon={FileDown} disabled={busy} onClick={()=>print('part')}>Part traveler PDF</Button>}
  </aside>
  <main className="deskMain" key={page+'-'+(page==='work'?line?.op.id||'':'')}>
    {other&&<Hint>Read-only history. Open the saved drawing for this job to resume work.</Hint>}
    {page==='history'&&job?<HistoryList job={job}/>:<>
     {unsaved&&<section className="benchCard"><div className="benchHead"><h3>Save this drawing to link the job to a revision.</h3>
      <Button icon={Save} onClick={()=>void v.save()}>Save drawing</Button></div></section>}
     {result?.error?<Hint warning>{result.error}</Hint>:!live?<p>Checking operations and packet pages…</p>:page==='setup'?<>
      <section className="benchCard">
       <div className="benchHead"><h3>{current?'Current setup':job?'Review setup changes':'Start a fabrication job'}</h3>
        {current?<Button icon={ArrowRight} onClick={()=>go('work')}>Return to bench</Button>:
          <Button kind="primary" icon={job?History:ClipboardCheck} disabled={unsaved||!job&&invalid} onClick={commit}>{job?'Save new setup':'Start job'}</Button>}</div>
       {job&&changed?<Hint warning>Work is paused until this setup is recorded or the original settings are restored. {changed.changed.length} changed operations · {changed.added.length} new · {changed.removed.length} removed. Prior records stay in History.</Hint>:
          <p>Choose the first end for each part on the left. Check the actual stock and fixture before marking it. All work entries stay in your private shop backup.</p>}
       {!job&&ref.trim()&&invalid&&<Hint warning>That job number is in use. Choose a unique number for the physical frame.</Hint>}
       <Tiles cells={[[doc.name,'Rev '+doc.revision,ids.length+' parts'],['Packet',sheetCode(live.proof.record.id),live.proof.record.pages+' pages'],
         ['End setups',method.paired?'Stay Slayer':'Single tubes',prefs.shop.angle==='off'?'0° square':'90° square'],['Operations',String(live.setup.ops.length),live.setup.ops.filter(o=>o.hold).length+' setup holds']]}/>
       <div className="benchRows"><table className="benchTable"><thead><tr><th>Physical part</th><th>Preparation order</th><th>Holds</th><th>{changed?'Changed':'Steps'}</th></tr></thead>
        <tbody>{ids.map(i=>{
         const list=live.setup.ops.filter(o=>o.tube===i)
         return <tr key={i} className={i===id?'chosenPart':''}><td><button className="linkBtn" onClick={()=>partId(i)}>{shopName(i)}</button></td>
           <td>{armId(i)?armOrder(i,live.setup):list.filter(o=>/^[AB]/.test(o.id.split('.')[1])).map(o=>o.id.split('.')[1]).join(' → ')}</td><td>{list.filter(o=>o.hold).length||'—'}</td>
           <td>{changed?[...changed.changed,...changed.added].filter(o=>o.tube===i).length:list.length}</td></tr>
        })}</tbody></table></div>
       {changed&&[...changed.changed,...changed.added,...changed.removed].length>0&&<details><summary>Affected steps</summary>
        {(['changed','added','removed'] as const).map(k=>changed[k].length?<p key={k}>{k} · {changed[k].map(o=>shopName(o.tube)+' / '+o.title).join(' · ')}</p>:null)}</details>}
       {live.setup.ops.filter(o=>o.hold).map(o=><Hint key={o.id} warning>{shopName(o.tube)} · {o.title} · {o.hold}</Hint>)}
      </section>
      {changed&&plan&&<Changes plan={plan} live={live}/>}
     </>:page==='pages'&&job?<>
      <section className="benchCard">
       <h3>Print · {job.ref} · {sheetCode(live.proof.record.id)}</h3>
       <p>The traveler records physical progress. The workshop packet contains the current setup sheets in part order. The job printouts follow the first end chosen at setup.</p>
       <div className="benchBtns">
        <Button icon={FileDown} disabled={busy} onClick={()=>print('all')}>Traveler PDF</Button>
        <Button icon={FileDown} disabled={busy} onClick={()=>print('part')}>Part traveler PDF</Button>
        {arm&&<Button icon={FileDown} disabled={busy} onClick={()=>print('bundle')}>Traveler + templates PDF</Button>}
        <Button icon={FileDown} kind="primary" disabled={busy} onClick={()=>print('packet')}>Job packet PDF</Button>
        {kit&&kit.count>0&&<Button icon={FileDown} disabled={busy} onClick={()=>print('kit')}>Job PDF + {kit.files} STL files</Button>}
        {plan?.updated&&<Button icon={FileDown} disabled={busy} onClick={()=>print('changes')}>Changed pages PDF</Button>}
       </div>
       {!!motion?.armTubes?.length&&<div className="benchBtns"><Button icon={FileDown} disabled={busy} onClick={()=>print('arms')}>All arms PDF</Button>
        <small>Current whole-frame stock plan, scale checks and all moving tube travelers with templates. Check rack quantities before reprinting. Includes private work notes.</small></div>}
       {!!kit?.held&&<Hint warning>{kit.held} tracing guides omitted. Check the placement cards.</Hint>}
       <small>Keep the log with your own shop paperwork. Handwritten notes and recorded measurements may be private.</small>
      </section>
      {plan?<Changes plan={plan} live={live}/>:<Hint>This is the original setup. The next saved setup will list page changes.</Hint>}
     </>:job&&line&&<>
       <section className="benchCard">
        <div className="benchHead"><h3>{tag(job,id)} · {shopName(id)} / {line.op.title}</h3><b className="jobState">{stateName[line.state]}</b></div>
        {line.changed&&<Hint warning>Previous work needs review. Verify the physical part against this setup and record the result again.</Hint>}
        {line.block?<Hint warning>{line.block}</Hint>:arm?<JobArmStep key={line.op.id} arm={arm} line={line} shop={prev!.shop}/>:diagram?<PassStep local key={line.op.id} {...diagram}/>:<div className="stepInstructions">{line.op.details.map((s,i)=><p key={i}>{s}</p>)}</div>}
        {line.entry&&<p>Last entry · {time(line.entry.at)} · {stateName[line.entry.state]} · {line.entry.reading} {line.entry.note}</p>}
       </section>
       <EntryForm key={line.op.id+'-'+job.entries.length} line={line} record={record}/>
       <div className="benchHead"><small>Part progress · {group.filter(l=>l.state==='done').length} of {group.length}</small>
        <Button icon={ArrowRight} onClick={()=>{partId(ids[(ids.indexOf(id)+1)%ids.length]);stepId('')}}>Next part</Button></div>
     </>}
    </>}
  </main>
 </div>
}
