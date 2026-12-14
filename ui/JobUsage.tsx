import React,{useMemo,useState} from 'react'
import {ArrowLeft,ArrowDownToLine,BookOpen,Check as Tick,History,Save} from 'lucide-react'
import {useV} from './studio'
import {Button,Hint,Select,Segment} from './Controls'
import {Check,Field,Tiles} from './Measurements'
import {journal} from './bench'
import {saveOutput} from './bridge'
import {type Estimate,type CostLine,groups,formatCost,costSummary,cash,quantity,lineCost,numeric} from './cost'
import {type WorkOrder,type Edition,lastSetup} from './jobs'
import {makeSample,addSamples,usesHours} from './rateHistory'
import {type JobAmounts,type UsageRow,visibleUsage,signingDate,readQuantity,recordUsage,pinEstimate,jobAmounts,
 canCompare,compareJobs,costReport,usageHistory,comparisonReport} from './jobCosts'
import './jobCosts.css'

type Page='actual'|'review'|'compare'|'changes'
type SaveJob=(j:WorkOrder)=>void
const q=(n:number|null|undefined,u='')=>n==null?'—':quantity(n)+(u?' '+u:'')
const plus=(v:number|null,f:(n:number)=>string=formatCost)=>v==null?'—':(v>0?'+':'')+f(v)
const tone=(n:number|null)=>n==null||n===0?'':n>0?'benchAmber':'benchGood'
const hours=(n:number|null)=>n==null?'—':q(n,'h')
const cost=(n:number|null|undefined)=>formatCost(n??null)
const setupLabel=(j:WorkOrder,s:Edition)=>'Setup '+(j.editions.findIndex(e=>e.key===s.key)+1)+' · Rev '+(s.record.revision||'—')
const recordName=(a:JobAmounts)=>a.job.ref+' · '+setupLabel(a.job,a.setup)
function Duration({amount}:{amount:number|null}){
 if(amount==null)return <>—</>
 const minutes=Math.round(Math.abs(amount)*.06)
 return <>{amount<0?'−':''}{Math.floor(minutes/60)}h {minutes%60}m</>
}
function Item({l}:{l:CostLine}){
 return <><b>{l.label}</b><small>{l.custom?'Custom · ':''}{l.ref||l.group}</small></>
}

function UsageForm({a,r,save}:{a:JobAmounts,r:UsageRow,save:SaveJob}){
 const v=useV(),{line:l,current:c}=r,book=journal(v.prefs),labor=usesHours(l)
 const [qty,setQty]=useState(r.qty==null?'':quantity(r.qty))
 const [usePlan,plan]=useState(c?!!c.planned:l.rate!=null)
 const [rate,setRate]=useState(r.rate!=null&&!c?.planned?cost(r.rate):'')
 const [source,from]=useState(c?.source??l.source)
 const [note,write]=useState(''),[reason,explain]=useState(''),[reset,ask]=useState(false)
 const x=readQuantity(qty,labor),u=usePlan?l.rate:numeric(rate,2)
 const problem=x!=null&&!Number.isFinite(x)?labor?'Enter hours such as 1.25 or 1:15.':'Use a positive amount or zero, up to three decimal places.':
   u!=null&&!Number.isFinite(u)?'Use a nonnegative rate with up to two decimal places.':
   x!=null&&x>0&&u==null?'Enter a rate. Use zero for a deliberate zero cost.':''
 const same=c&&x===r.qty&&u===r.rate&&usePlan===!!c.planned&&source.trim()===c.source&&(!note.trim()||note.trim()===c.note)
 const total=problem||x==null?null:lineCost({...l,actualQty:x,actualRate:u},true)
 const post=(clear=false)=>{
    try{
      const input=clear?{qty:null,rate:null,source:'',note:reason}:{qty:x,rate:u,source,note,planned:usePlan}
      if(!clear&&(x==null||problem||same))return
      save(recordUsage(a.job,a.setup.key,l,input))
      v.say(clear?'Cleared · earlier totals kept in history':'Total recorded · '+l.label,'ok')
    }catch(e){v.problem(e)}
 }
 const store=()=>{
   if(!c||!c.qty)return
   try{
     const sample=makeSample(l,a.e.money,c.at.slice(0,10),'actual',
       {rate:c.planned?null:c.rate,hours:labor?c.qty:null,source:c.source},recordName(a).slice(0,220))
     const result=addSamples(book.rates??[],[sample])
     if(result.added)v.pref({book:{...book,rates:result.samples}})
     v.say(result.added?'Saved in Estimate → Rates':'Already saved in Rates','ok')
   }catch(e){v.problem(e)}
 }
 return <div className="jcInput">
    <div className="jcSpec"><small>{l.group} · {a.e.money}</small><h3>{l.label}</h3>
      {l.ref&&<small>{l.ref}</small>}
      <span>Plan · {q(l.qty,l.unit)} × {cost(l.rate)} = <b>{cost(r.expected)}</b></span>
      {l.hold&&<small className="benchAmber">{l.hold}</small>}</div>
    {reset&&c?<><Field label="Reason for clearing" set={explain} value={reason} length={300}/>
      <small>This item will be open again. Previous entries stay in History.</small>
      <div className="benchBtns"><Button onClick={()=>ask(false)}>Cancel</Button>
      <Button kind="primary" onClick={()=>post(true)} disabled={!reason.trim()}>Confirm clear</Button></div></>:<>
    <Field label={labor?'Total hours':'Total used ('+l.unit+')'} value={qty} set={setQty} length={18} placeholder={labor?'1:45 or 1.75':'Enter quantity'}/>
    <div className="benchHead jcQuick"><button className="linkBtn" onClick={()=>setQty(quantity(l.qty))}>Use {q(l.qty,l.unit)}</button>
      {labor&&Number.isFinite(x)&&<small><Duration amount={x}/></small>}
      <button className="linkBtn" onClick={()=>setQty('0')}>Unused</button></div>
    {l.rate!=null&&<Check value={usePlan} on={plan} label={'Use planned rate · '+cost(l.rate)+' / '+l.unit}/>}
    {!usePlan&&<Field label={'Rate per '+l.unit+' ('+a.e.money+')'} value={rate} length={18} set={setRate} placeholder="0.00"/>}
    <Field label={labor?'Operator or shop':'Source or supplier'} value={source} set={from} length={1000}/>
    <Field label="Cost note" value={note} set={write} length={300} placeholder={c?'e.g. Corrected receipt':'e.g. Receipt or extra blank'}/>
    {problem&&<Hint warning>{problem}</Hint>}
    <div className="benchHead"><small>Line total</small><b>{cash(total,a.e.money)}</b></div>
    <Button kind="primary" icon={Tick} disabled={!!problem||x==null||!!same} onClick={()=>post()}>{c?'Correct total':'Record total'}</Button>
    <small>{c?'A correction replaces this item’s total. Earlier entries stay in History.':'Enter the total so far. Use zero for an unused item and leave unknown amounts open.'}</small>
    {c&&<><hr/><small>Saved {signingDate(c.at)} · {q(c.qty,l.unit)} · {c.planned?'Planned rate':'Entered'}{c.note?' · '+c.note:''}</small>
      {!!c.qty&&!!c.source&&(labor||!c.planned)&&<Button icon={BookOpen} disabled={!same} onClick={store}>{c.planned?'Save time in Rates':labor?'Save rate and time':'Save in Rates'}</Button>}
      <button className="linkBtn" onClick={()=>ask(true)}>Clear this total</button></>}
    </>}
 </div>
}

function Overview({a}:{a:JobAmounts}){
 const {e}=a
 return <><Tiles cells={[
   ['Estimated cost',cash(a.estimate,e.money),a.unpriced?a.unpriced+' unpriced':e.stock+' stock'],
   [a.unrecorded?'Recorded so far':'Actual cost',cash(a.recorded,e.money),a.unrecorded?a.unrecorded+' of '+a.rows.length+' open':'All items recorded'],
   ['Actual − plan',<span className={tone(a.delta)}>{plus(a.delta)}</span>,a.delta==null?'Needs both totals':a.delta>0?'Over plan':a.delta<0?'Under plan':'On plan'],
   ['Labor recorded',<Duration amount={a.actualHours}/>,a.openLabor?a.openLabor+' operations open':hours(a.plannedHours)+' planned']
 ]}/>
 {(!a.unpriced&&a.estimate==null||a.recorded==null)&&<Hint warning>These amounts exceed the supported range. Check quantities and prices.</Hint>}
 </>
}

function Breakdown({a}:{a:JobAmounts}){
 return <section className="benchCard">
   <div className="benchHead"><h3>Cost by category · {a.e.money}</h3><small>{a.e.scope==='frame'?'Frame only':'Complete bike'} · {a.e.stock} stock</small></div>
   <div className="benchRows"><table className="benchTable">
    <thead><tr><th>Category</th><th>Open</th><th>Plan</th><th>Actual</th><th>Actual − plan</th></tr></thead>
    <tbody>{a.byGroup.map(g=><tr key={g.group}>
      <td><b>{g.group}</b>{g.group==='Stock'&&!!a.waste&&<small>Includes {cost(a.waste)} allowance in plan</small>}</td>
      <td>{g.open} of {g.count}</td><td>{cost(g.expected)}</td><td>{cost(g.actual)}</td><td className={tone(g.delta)}>{plus(g.delta)}</td>
    </tr>)}</tbody>
   </table></div>
   <h3>Why the cost changed</h3>
   <Tiles cells={[
     ['Quantity & time',plus(a.amountChange),'At planned rates'],['Unit prices',plus(a.rateChange),'On actual quantities'],
     ['Stock allowance',plus(a.waste==null?null:-a.waste),'Already in plan'],['Labor time',plus(a.hoursDelta,hours),hours(a.plannedHours)+' planned']
   ]}/>
   <small>Quantity and price changes less the planned allowance give the total cost difference. Record any scrap in the stock you used. Complete each category to see its actual cost.</small>
 </section>
}

type RowView={filter:string,query:string,show:(s:string)=>void,search:(s:string)=>void,matches:UsageRow[]}
function Lines({a,active,choose,save,filter,query,show,search,matches}:RowView&{a:JobAmounts,active?:UsageRow,choose:(k:string)=>void,save?:SaveJob}){
 const v=useV(),[planned,review]=useState<string[]>([]),[confirm,ask]=useState(false)
 const eligible=(r:UsageRow)=>!r.current&&r.line.rate!=null&&!r.line.hold
 const selected=matches.filter(r=>eligible(r)&&planned.includes(r.line.key))
 const setAll=(on:boolean)=>{review(on?matches.filter(eligible).map(r=>r.line.key):[]);ask(false)}
 const change=(k:string,on:boolean)=>{review(all=>on?[...all,k]:all.filter(i=>i!==k));ask(false)}
 const commit=()=>{
   if(!save||!selected.length)return
   if(!confirm)return ask(true)
   try{
     let job=a.job
     for(const {line:l} of selected)job=recordUsage(job,a.setup.key,l,{qty:l.qty,rate:l.rate,source:l.source,planned:true,note:'As planned'})
     save(job)
     setAll(false)
     v.say(selected.length+' totals recorded as planned','ok')
   }catch(e){v.problem(e)}
 }
 const ext=selected.reduce((s,r)=>s+(r.expected??0),0)
 return <section className="benchCard jcRows">
   <div className="benchHead jcFilters">
     <h3>Usage · {a.e.money}</h3>
     <input className="benchInput" type="search" placeholder="Find an item" aria-label="Find cost item" value={query} onChange={e=>{search(e.target.value);setAll(false)}}/>
     <Select inline aria="Show job costs" value={filter} options={['All','Open','Changed',...groups]} set={k=>{show(k);setAll(false)}}/>
   </div>
   {save&&!!selected.length&&<div className="benchHead jcBatch">
     <span>{selected.length} selected · {cash(Number.isSafeInteger(ext)?ext:null,a.e.money)} · saved quantities and rates</span>
     <div className="benchBtns"><Button kind="subtle" onClick={()=>setAll(false)}>Cancel</Button>
       <Button kind="primary" disabled={!Number.isSafeInteger(ext)} onClick={commit}>{confirm?'Confirm '+selected.length+' totals':'Record as planned'}</Button></div></div>}
   <div className="benchRows"><table className="benchTable jcDetail" aria-label="Setup usage">
     <thead><tr>
       {save&&<th><input type="checkbox" aria-label="Select priced open items" disabled={!matches.some(eligible)} checked={selected.length>0&&selected.length===matches.filter(eligible).length} onChange={e=>setAll(e.target.checked)}/></th>}
       <th className="start">Bill item</th><th>Planned</th><th>Recorded</th><th>Plan cost</th><th>Actual</th><th>Change</th>
     </tr></thead>
     <tbody>{matches.map(r=>{
       const {line:l}=r
       return <tr key={l.key} data-chosen={active===r}>
         {save&&<td>{eligible(r)&&<input type="checkbox" aria-label={'As planned · '+l.label} checked={planned.includes(l.key)} onChange={e=>change(l.key,e.target.checked)}/>}</td>}
         <td className="start"><button className="jcPick" aria-pressed={active===r} onClick={()=>choose(l.key)}><Item l={l}/></button></td>
         <td>{q(l.qty,l.unit)}<small>{l.rate==null?'Unpriced':cost(l.rate)+' / '+l.unit}</small></td>
         <td>{r.current?<>{q(r.qty,l.unit)}<small>{r.current.planned?'Plan rate':r.rate!=null?cost(r.rate)+' / '+l.unit:'Unused'}</small></>:<small>Open</small>}</td>
         <td>{cost(r.expected)}</td><td><b>{cost(r.actual)}</b></td><td className={tone(r.variance)}>{plus(r.variance)}</td>
       </tr>
     })}</tbody>
   </table>{!matches.length&&<p>No matching items.</p>}</div>
   <small>{save?'Choose an item to record its total. Tick priced open rows to confirm several as planned. ':''}The stock allowance appears in Breakdown. Recording a cost leaves the work log unchanged.</small>
 </section>
}

function Corrections({a}:{a:JobAmounts}){
 const items=new Map(a.rows.map(r=>[r.line.key,r]))
 return <section className="benchCard jcRows">
   <div className="benchHead"><h3>Cost history · {a.job.ref}</h3><small>Latest entries first</small></div>
   {a.journal.length?<div className="benchRows"><table className="benchTable">
    <thead><tr><th>Item</th><th>Total</th><th>Rate</th><th className="start">Source & note</th><th>Recorded</th></tr></thead>
    <tbody>{a.journal.slice().reverse().map(c=>{
      const r=items.get(c.line)!
      return <tr key={c.key}>
        <td><b>{r.line.label}</b><small>{c.qty==null?'Cleared':r.current===c?'Current':'Replaced'}</small></td>
        <td>{q(c.qty,c.unit)}</td><td>{cost(c.rate)}{c.planned&&<small>Planned</small>}</td>
        <td className="start">{c.source}<small>{c.note}</small></td><td>{signingDate(c.at)}</td>
      </tr>
    })}</tbody>
   </table></div>:<p>Totals and corrections will appear here.</p>}
 </section>
}

function Comparison({a,b}:{a:JobAmounts,b:JobAmounts}){
 const data=compareJobs(a,b),[filter,show]=useState('All')
 const matched=data.rows.filter(r=>r.item&&r.before).length
 const rows=data.rows.filter(r=>filter==='All'||(filter==='Unmatched'?!r.item||!r.before:filter==='Differences'?!!r.qtyDelta||!!r.delta:r.l.group===filter))
 const label=(r?:UsageRow)=>r?<>{r.current?cost(r.actual):'Open'}<small>{q(r.qty,r.line.unit)}</small></>:<>—</>
 return <>
   <Tiles cells={[
     [a.job.ref+' · selected',cash(a.actual,a.e.money),a.unrecorded?a.unrecorded+' open':hours(a.hours)],
     [b.job.ref+' · reference',cash(b.actual,b.e.money),b.unrecorded?b.unrecorded+' open':hours(b.hours)],
     ['Cost difference',<span className={tone(data.cost)}>{plus(data.cost)}</span>,'Selected − reference'],
     ['Labor difference',plus(data.time,hours),data.time==null?'Enter all labor totals':'Selected − reference']
   ]}/>
   <section className="benchCard jcRows">
    <div className="benchHead jcFilters"><h3>{matched} matched · {data.rows.length-matched} unpaired</h3>
      <Select inline aria="Show compared items" options={['All','Differences','Unmatched',...groups]} value={filter} set={show}/></div>
    <div className="benchRows"><table className="benchTable">
     <thead><tr><th>Items · {a.e.money}</th><th>Selected</th><th>Reference</th><th>Qty change</th><th>Cost change</th></tr></thead>
     <tbody>{rows.map(r=><tr key={r.id}>
       <td><b>{r.l.label}</b><small>{r.l.ref||r.l.group}</small>
        {r.status!=='Matched'&&<small className="benchAmber">{r.status==='Current only'?'Selected only':r.status==='Previous only'?'Reference only':r.status}</small>}</td>
       <td>{label(r.item)}</td><td>{label(r.before)}</td>
       <td>{plus(r.qtyDelta,n=>q(n,r.l.unit))}</td><td className={tone(r.delta)}>{plus(r.delta)}</td>
     </tr>)}</tbody>
    </table>{!rows.length&&<p>No matching differences.</p>}</div>
    <small>Full totals include every item, even when the specification changed. Row differences require the same item, spec and units. Repeated custom descriptions stay separate.</small>
   </section>
 </>
}

export function JobCosts({job,current,estimate,stale,save,close,compareFirst}:{compareFirst?:boolean,job:WorkOrder,current:boolean,estimate?:Estimate,stale:boolean,save:SaveJob,close:()=>void}){
 const v=useV(),book=journal(v.prefs),latest=lastSetup(job)
 const [version,pick]=useState(latest.key),[page,go]=useState<Page>(compareFirst&&latest.estimate?'compare':'actual'),[item,choose]=useState('')
 const [ref,compare]=useState(''),[ask,confirm]=useState(false)
 const setup=job.editions.find(s=>s.key===version)??latest
 const a=useMemo(()=>setup.estimate?jobAmounts(job,setup):null,[job,setup])
 const choices=useMemo(()=>(book.jobs??[]).flatMap(j=>j.editions.slice().reverse().flatMap(s=>{
   if(!s.estimate||!a||s.key===setup.key&&j.key===job.key)return []
   const issue=canCompare(a.e,s.estimate)
   return [{job:j,setup:s,key:JSON.stringify([j.key,s.key]),issue,
     label:j.ref+' · '+setupLabel(j,s)+' · '+s.record.name+(issue?' · '+issue:'')}]
 })).sort((x,y)=>Number(!!x.issue)-Number(!!y.issue)),[book.jobs,job.key,setup,a])
 const other=choices.find(o=>o.key===ref)??choices[0]
 const b=useMemo(()=>page==='compare'&&other&&!other.issue?jobAmounts(other.job,other.setup):undefined,[page,other])
 const [filter,show]=useState('All'),[query,search]=useState('')
 const matches=visibleUsage(a?.rows??[],filter,query)
 const active=matches.find(r=>r.line.key===item)??matches.find(r=>!r.current)??matches[0]
 const old=!!a&&a.e.revision!==setup.record.revision
 const editable=current&&latest===setup&&!old
 const attach=()=>{
   if(!estimate||!editable)return
   if(!ask)return confirm(true)
   try{save(pinEstimate(job,estimate,setup.key));v.say('Estimate attached to '+job.ref,'ok')}catch(e){v.problem(e)}
 }
 const download=async()=>{
   if(!a)return
   const comparing=page==='compare'
   if(comparing&&!b)return
   try{
     const data=comparing?comparisonReport(a,b!):page==='changes'?usageHistory(a):costReport(a)
     const label=comparing?'comparison':page==='changes'?'cost history':'job costs'
     if(await saveOutput('Private '+job.ref+' setup '+(job.editions.indexOf(setup)+1)+' '+label,'csv',data))v.say('Saved private '+label,'ok')
   }catch(e){v.problem(e)}
 }
 return <div className="deskSplit jobCosts">
   <aside className="deskRail">
    <div className="benchHead"><Button kind="subtle" icon={ArrowLeft} onClick={close}>Back to job</Button><b>{job.ref}</b></div>
    <Select aria="Cost setup" value={setup.key} set={k=>{pick(k);choose('');compare('');confirm(false);show('All');search('')}} options={job.editions.map(s=>[s.key,setupLabel(job,s)+(s.estimate?'':' · No estimate')] as const)}/>
    <small>{setup.record.name} · {signingDate(setup.at)}</small>
    {a&&<><hr/>
      {page==='compare'?<>
        <Select label="Reference job and setup" value={other?.key??''} set={compare} options={choices.map(o=>[o.key,o.label] as const)}/>
        {other&&<p>{other.label}</p>}
        <small>Compare two saved setups. Both need the same currency, quote scope and stock accounting method. Results are independent of the open drawing.</small>
      </>:page==='actual'&&active&&editable?<UsageForm key={JSON.stringify([setup.key,active.line.key,active.current?.key])} a={a} r={active} save={save}/>:<>
        <h3>Private estimate</h3>
        <small>{a.e.title} · {a.e.date}</small>
        <small>{a.e.money} · {a.e.scope==='frame'?'Frame only':'Complete bike'} · {a.e.stock} stock</small>
        <small>{setup.pricedAt?'Attached ':'Pinned with setup '}{signingDate(setup.pricedAt??setup.at)}</small>
        <small>Each setup has its own totals. Costs and receipts stay in the workshop backup, separate from customer files.</small>
      </>}
    </>}
   </aside>
   <main className="deskMain jcMain" key={setup.key+'-'+page}>
     <div className="benchHead">
       {a?<Segment label="Cost details" value={page} onChange={go} options={[['actual','Usage'],['review','Breakdown'],['compare','Compare jobs'],['changes','History',History]]}/>:<h3>Job costs · {job.ref}</h3>}
       {a&&<Button icon={ArrowDownToLine} disabled={page==='compare'&&!b} onClick={download}>Private CSV</Button>}
     </div>
     {!editable&&<Hint warning={old}>{old?'This estimate belongs to a different revision. Review the old amounts only.':setup!==latest?'Earlier setup · read only. Select the current setup to enter costs.':'Read only. Open the matching saved drawing and setup to enter costs.'}</Hint>}
     {!a?<section className="benchCard">
       <h3>No estimate on this setup</h3>
       {editable&&estimate?<><p>Attach a private copy of the current bill once. New totals will start blank. Editing the estimate later leaves this copy unchanged.</p>
         <Tiles cells={[[estimate.name,'Rev '+estimate.revision,estimate.date],['Planned cost',cash(costSummary(estimate).unpriced.length?null:costSummary(estimate).cost,estimate.money),costSummary(estimate).unpriced.length+' unpriced'],['Stock',estimate.stock,estimate.scope==='frame'?'Frame only':'Complete bike']]}/>
         {costSummary(estimate).unpriced.length>0&&<Hint warning>Prices are missing. You can still record actual costs, but the full plan comparison needs a priced bill. Finish prices in Estimate first if you want that comparison.</Hint>}
         <div className="benchBtns"><Button icon={Save} kind="primary" onClick={attach}>{ask?'Confirm attachment':'Attach estimate'}</Button>
          {ask&&<Button onClick={()=>confirm(false)}>Cancel</Button>}</div></>:editable?<Hint warning={stale}>{stale?'The draft bill has changed. Refresh it in Estimate before attaching.':'Enter costs in Estimate for this drawing, then return here to attach the bill.'}</Hint>:<p>Only the current setup can accept a new estimate.</p>}
     </section>:page==='compare'?b?<Comparison a={a} b={b}/>:<Hint warning={!!other}>{other?.issue||'Save an estimate with another job or setup to compare actual quantities, costs and hours.'}</Hint>:page==='changes'?<Corrections a={a}/>:<>
       <Overview a={a}/>
       {page==='review'?<Breakdown a={a}/>:<Lines a={a} {...{filter,query,show,search,matches}} active={active} choose={choose} save={editable?save:undefined}/>}
     </>}
   </main>
 </div>
}
