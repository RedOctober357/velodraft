import React,{useMemo,useState} from 'react'
import {ArrowRight,BookOpen,History,Save,ArrowDownToLine,ArrowUpRight} from 'lucide-react'
import {Button,Hint,Select} from './Controls'
import {saveOutput} from './bridge'
import {useV} from './studio'
import {today} from './bench'
import {Field,Tiles} from './Measurements'
import {Entry} from './ShopAmounts'
import {type CostLine,type Estimate,groups,formatCost,costSummary,cash,scoped,quantity,lineCost} from './cost'
import {type RateSample,type RateInput,type RateSource,type RateChoice,rateKinds,rateIndex,priceKey,rateIndexKey,usesHours,ageInDays,initialValues,
  makeSample,addSamples,applyRates,priceChange,historyCsv,newestFirst,dateValid} from './rateHistory'
import './rates.css'

type Sources={estimate:Estimate,rates:RateSample[],keep:(r:RateSample[])=>void,apply:(e:Estimate)=>void}
type Tab='use'|'save'|'history'
const includes=(query:string,...text:string[])=>!query.trim()||text.join(' ').toLowerCase().includes(query.trim().toLowerCase())
function Item({line:l}:{line:CostLine}){
 return <><b>{l.label}</b><small>{l.ref||l.group}{l.custom?' · Custom description':''}</small></>
}

type Inspect=(r:RateSample)=>void
const supplierKey=(r:RateSample)=>[r.match,r.money,r.unit,r.source.trim().toLowerCase()].join('|')
function Trend({records,onFocus}:{records:RateSample[],onFocus?:RateSample}){
 const newest=useMemo(()=>records.filter(r=>!r.retired&&r.date<=today()&&r.rate!=null).sort(newestFirst),[records])
 const use=onFocus??newest[0]
 const options=use?newest.filter(p=>supplierKey(p)===supplierKey(use)):[]
 if(!use||!options.length)return <p>Choose an item with an effective rate to see prices over time. The same supplier, specification and currency are grouped together.</p>
 const data=options.slice(0,24).reverse()
 const lo=Math.min(...data.map(p=>p.rate!)),hi=Math.max(...data.map(p=>p.rate!))
 const last=data.at(-1)!,prior=data.at(-2)
 const delta=(last.rate??0)-(prior?.rate??0)
 const points=data.map((r,i)=>({x:8+i*204/Math.max(1,data.length-1),y:hi===lo?32:55-46*(r.rate!-lo)/(hi-lo),r}))
 return <div className="rbTrend">
   <small>{use.source}</small>
   <h4>{use.label}</h4>
   <div className="rbAmount"><strong>{cash(last.rate,last.money)}</strong> / {last.unit}</div>
   {prior?<><small>{(delta>0?'+':'')+formatCost(delta)} vs {prior.date}</small>
     <svg role="img" aria-label={'Last '+data.length+' effective prices, low '+formatCost(lo)+', high '+formatCost(hi)} viewBox="0 0 220 65">
      <path d={'M8 63 L'+points.map(q=>[q.x,q.y].join(' ')).join(' L')+' L212 63Z'} fill="#e5f0fd"/>
      <polyline points={points.map(q=>q.x+','+q.y).join(' ')} fill="none" stroke="#2765aa" strokeWidth="1.8"/>
      {points.map(({x,y,r})=><circle key={r.key} cx={x} cy={y} r="3.8" fill="#2765aa" stroke="white" strokeWidth="1.3"><title>{r.date} · {cash(r.rate,r.money)}</title></circle>)}
     </svg>
     <div className="benchHead"><small>{data[0].date}</small><small>{last.date}</small></div>
     <small>Latest {data.length} rates, in order</small>
   </>:<small>One effective price · {last.date}</small>}
 </div>
}
export function RateBook({estimate:e,rates,apply,keep,tabs}:Sources&{tabs:React.ReactNode}){
 const v=useV()
 const [tab,go]=useState<Tab>(rates.length?'use':'save'),[query,type]=useState(''),[group,filter]=useState('All')
 const [focus,inspect]=useState<RateSample>()
 const scopedLines=useMemo(()=>scoped(e),[e])
 const todayDate=today()
 const searchRates=useMemo(()=>rateIndex(rates,e.money,todayDate),[rates,e.money,todayDate])
 const rows=scopedLines.filter(l=>(group==='All'||group===l.group)&&(includes(query,l.label,l.ref,l.source,l.group)||
   tab==='use'&&searchRates(l).some(r=>includes(query,r.source,r.note))))
 const view=(tab:Tab)=>{go(tab);filter('All');type('');inspect(undefined)}
 const save=(records:RateSample[])=>{
    const {samples,added,skipped}=addSamples(rates,records)
    if(added)keep(samples)
    v.say(added+' saved'+(skipped?' · '+skipped+' duplicates skipped':''),'ok')
    view('history')
    inspect(records[0])
 }
 return <div className="deskSplit costing rateMode" data-testid="rate-book">
   <aside className="deskRail">
     <div><h3>Rates &amp; operation times</h3><small>{rates.length} private records · {e.scope==='frame'?'Frame only':'Complete bike'} · {e.money}</small></div>
     <div className="rbNav" role="group" aria-label="Rates workflow">
       {([['use','Use rates',ArrowDownToLine],['save','Record rates',Save],['history','History',History]] as const).map(([id,label,Icon])=>
       <button key={id} type="button" aria-pressed={tab===id} onClick={()=>{if(tab!==id)view(id)}}><Icon size={16}/>{label}</button>)}
     </div>
     <Field label={tab==='history'?'Find a saved record':'Find a bill item'} value={query} set={type} placeholder={tab==='history'?'Item, supplier or invoice':'Item, part or supplier'}/>
     <Select label="Rate category" value={group} set={filter} options={[['All','All categories'],...groups.filter(k=>tab==='history'||e.scope==='full'||k!=='Components')]}/>
     {tab==='save'?<Hint>Store a price, a labor time or both. Only the visible selection is recorded. Matching records are skipped.</Hint>:<>
       <hr/><div className="benchHead"><h3>Price history</h3></div>
       <Trend records={rates} onFocus={focus}/>
       <small>Click an item name to see this supplier’s prices.</small>
     </>}
     <small>Shop backups include these values only when you include private records.</small>
   </aside>
   <div className="deskMain rbBook" key={tab}>
    <div className="benchHead">{tabs}<small>{e.name} · Rev {e.revision}</small></div>
    {tab==='save'?<RecordRates key={e.key+e.money+e.scope} estimate={e} rows={rows} save={save}/>:
     tab==='use'?<OfferRates lookup={searchRates} key={e.key+e.money+e.scope} estimate={e} rows={rows} rates={rates} apply={apply} record={()=>view('save')} inspect={inspect}/>:
     <RateHistory entries={rates} rows={scopedLines} group={group} query={query} money={e.money} keep={keep} inspect={inspect}/>}
   </div>
 </div>
}

type Edit=Partial<RateInput>&{chosen?:boolean}
function RecordRates({estimate:e,rows,save}:{estimate:Estimate,rows:CostLine[],save:(r:RateSample[])=>void}){
 const [kind,start]=useState<RateSource>('estimate'),[date,when]=useState(today()),[note,annotate]=useState('')
 const [changes,change]=useState<Record<string,Edit>>({})
 const [vendor,setVendor]=useState('')
 const [error,fail]=useState('')
 const items=rows.map(l=>{
   const {chosen=false,...edit}=changes[l.key]||{}
   const value={...initialValues(l,kind),...edit}
   if(vendor.trim())value.source=vendor.trim()
   const ready=value.rate!=null||value.hours!=null
   return {l,value,ready,chosen:ready&&chosen}
 })
 const selected=items.filter(r=>r.chosen)
 const set=(id:string,patch:Edit)=>{fail('');change(x=>({...x,[id]:{...x[id],...patch}}))}
 const all=(yes:boolean)=>change(x=>({...x,...Object.fromEntries(items.filter(r=>r.ready).map(r=>[r.l.key,{...x[r.l.key],chosen:yes}]))}))
 const add=()=>{
   try{
     if(!selected.length)throw Error('Select the rates or times you want to keep.')
     const next=selected.map(({l,value})=>{
       const basis=initialValues(l,kind)
       const edited=basis.rate!==value.rate||basis.hours!==value.hours
       return makeSample(l,e.money,date,edited?'manual':kind,value,note)
     })
     save(next)
   }catch(err){fail((err as Error).message)}
 }
 return <section className="benchCard">
  <div className="benchHead">
   <h3>Keep a dated copy</h3>
   <Select inline label="Starting values" value={kind} set={s=>{start(s as RateSource);change({});fail('')}} options={[['estimate','Estimated rates'],['actual','Recorded actuals'],['manual','Blank rates']]}/>
  </div>
  <p>Change the values below to record a supplier offer or shop time. The bill stays unchanged. Switching the starting values clears these edits.</p>
  <div className="rbForm">
    <Field label="Effective date" type="date" value={date} set={when}/>
    <Field label="Supplier for all selected" value={vendor} set={setVendor} placeholder="Use each row" length={140}/>
    <Field label="Private note or invoice" value={note} set={annotate} placeholder="Optional" length={240}/>
  </div>
  <small>{kind==='actual'?'Only entered rates and labor hours are shown. A blank paid rate never copies an estimate. ':''}A rate is in {e.money} per listed unit. Record a labor duration independently by leaving its hourly rate empty. Future prices wait for the effective date.</small>
  <div className="benchHead rbFooter">
    <div className="benchBtns"><button className="linkBtn" onClick={()=>all(true)}>Select priced rows &amp; times</button><button className="linkBtn" onClick={()=>all(false)}>Clear selection</button></div>
    <Button kind="primary" icon={Save} disabled={!selected.length||!dateValid(date)} onClick={add}>Save {selected.length} {selected.length===1?'record':'records'}</Button>
  </div>
  {error&&<Hint warning>{error}</Hint>}
  <div className="benchRows"><table className="benchTable rbTable" data-testid="rate-capture">
   <thead><tr><th>Keep</th><th className="start">Bill item</th><th className="start">Supplier or shop</th><th>Unit</th><th>Rate</th><th>Hours</th></tr></thead>
   <tbody>{items.map(({l,value,ready,chosen})=>{
     const edit=(patch:Edit)=>set(l.key,{...patch,chosen:true})
     return <tr key={l.key} data-rate={l.key} data-check={chosen}>
       <td><input type="checkbox" aria-label={'Keep '+l.label} checked={chosen} disabled={!ready} onChange={ev=>set(l.key,{chosen:ev.target.checked})}/></td>
       <td className="start"><Item line={l}/></td>
       <td className="start"><input className="benchInput" aria-label={l.label+' supplier'} value={value.source} disabled={!!vendor.trim()} maxLength={140} onChange={event=>edit({source:event.target.value})}/></td>
       <td>{l.unit}</td>
       <td><Entry v={value.rate} label={'Save rate for '+l.label} on={rate=>edit({rate})} empty placeholder="—"/></td>
       <td>{usesHours(l)?<Entry v={value.hours} places={3} label={'Save hours for '+l.label} on={hours=>edit({hours})} empty placeholder="—"/>:'—'}</td>
     </tr>
   })}</tbody>
  </table></div>
  {!rows.length&&<p>No bill items match this filter.</p>}
  <small>Only selected rows visible here are saved. Duplicate records are skipped.</small>
 </section>
}
type Preview={line:CostLine,options:RateSample[],choice:RateChoice,entry:RateSample,next:CostLine}
function OfferRates({estimate:e,apply,rows,rates,record,inspect,lookup}:Pick<Sources,'estimate'|'apply'|'rates'>&{rows:CostLine[],record:()=>void,inspect:Inspect,lookup:ReturnType<typeof rateIndex>}){
 const [choices,stage]=useState<Record<string,RateChoice>>({})
 const preview:Preview[]=rows.flatMap(line=>{
   const options=lookup(line),stored=choices[line.key]
   const entry=options.find(s=>s.key===stored?.sample)??options[0]
   if(!entry)return []
   const choice=entry.key===stored?.sample?stored:{line:line.key,sample:entry.key,rate:false,time:false}
   return [{line,options,entry,choice,next:priceChange(line,entry,choice.rate,choice.time)}]
 })
 const staged=preview.map(r=>r.choice).filter(c=>c.rate||c.time)
 const proposed=(()=>{
   try{return {next:applyRates(e,rates,staged)}}catch(err){return {error:(err as Error).message}}
 })()
 const before=costSummary(e),after=proposed.next&&costSummary(proposed.next)
 const choose=(c:RateChoice)=>stage(x=>({...x,[c.line]:c}))
 const fill=()=>{
    const selected=preview.map(({choice,line,entry})=>({...choice,rate:!line.custom&&line.rate==null&&entry.rate!=null&&ageInDays(entry)<=90,time:false}))
    stage(Object.fromEntries(selected.map(c=>[c.line,c])))
 }
 return <section className="benchCard">
  <div className="benchHead"><h3>Review matching prices</h3><small>{preview.length} of {rows.length} visible items · {e.money}</small></div>
  {preview.length?<><p>Pick a supplier and check the values to copy. Times are optional. Review the specification on custom and edited parts. Check the supplier’s SKU separately.</p>
   <Tiles cells={[
    [before.unpriced.length?'Partial cost':'Current cost',formatCost(before.cost),before.unpriced.length+' open'],
    [after?.unpriced.length?'Proposed partial':'Proposed cost',formatCost(after?.cost??null),(after?.unpriced.length??'—')+' open'],
    ['New total price',formatCost(after?.price??null),after?.unpriced.length?'Missing rates':'Before any taxes'],
    ['To change',staged.length,'Visible items']
   ]}/>
   <div className="benchHead rbFooter">
     <div className="benchBtns"><button className="linkBtn" onClick={fill}>Select open rates ≤90 days</button><button className="linkBtn" onClick={()=>stage({})}>Clear selection</button></div>
     <Button icon={ArrowRight} kind="primary" disabled={!staged.length||!proposed.next} onClick={()=>{if(proposed.next&&staged.length)apply(proposed.next)}}>Apply to estimate</Button>
   </div>
   {proposed.error&&<Hint warning>{proposed.error}</Hint>}
   <div className="benchRows"><table className="benchTable rbTable" data-testid="rate-offers">
     <thead><tr><th>Item · current</th><th className="start">Source · date</th><th>Use rate</th><th>Use hours</th><th>Line cost</th></tr></thead>
     <tbody>{preview.map(({line:l,options,entry:r,choice:c,next})=>{
       const age=ageInDays(r)
       return <tr key={l.key} data-offer={l.key} data-check={c.rate||c.time}>
        <td><button type="button" className="rbDetail" onClick={()=>inspect(r)}>{l.label}</button>{l.ref&&<small>{l.ref}</small>}<small>{l.rate==null?'Unpriced':formatCost(l.rate)+' / '+l.unit} · {quantity(l.qty)} {l.unit}</small></td>
        <td className="start">{options.length>1?<Select aria={'Rate for '+l.label} value={r.key} set={sample=>{choose({line:l.key,sample,rate:false,time:false});inspect(options.find(x=>x.key===sample)!)}}
          options={options.map(p=>[p.key,p.source+' · '+p.date+' · '+formatCost(p.rate)+(p.hours!=null?' · '+quantity(p.hours)+' h':'')] as const)}/>:<b>{r.source}</b>}
         <small className={age>90?'benchAmber':''}>{r.date} · {age>90?age+' days old':rateKinds[r.kind]}{r.note?' · '+r.note:''}</small>
         {r.ref&&r.ref!==l.ref&&<small>From {r.ref}</small>}</td>
        <td>{r.rate!=null?<label><input type="checkbox" aria-label={'Use price for '+l.label} checked={c.rate} onChange={ev=>choose({...c,rate:ev.target.checked})}/> {formatCost(r.rate)}</label>:'—'}</td>
        <td>{r.hours!=null&&usesHours(l)?<label><input type="checkbox" aria-label={'Use hours for '+l.label} checked={c.time} onChange={ev=>choose({...c,time:ev.target.checked})}/> {quantity(r.hours)}</label>:'—'}</td>
        <td><b>{formatCost(lineCost(next))}</b>{(c.rate||c.time)&&<small>was {formatCost(lineCost(l))}</small>}</td>
       </tr>
     })}</tbody>
   </table></div>
   <small>Only selected values visible here will change. Bulk selection takes recent unpriced items only. Older and custom rates need individual review. Stored quotes and job records keep their original figures.</small>
  </>:<div className="rbEmpty">
     <BookOpen size={28}/><b>No active matches in {e.money}</b>
     <p>Check the unit, part and filter. Record an offer or a repeatable operation on this bill to use it in another estimate.</p>
     <Button onClick={record}>Record prices &amp; times</Button>
   </div>}
 </section>
}
function RateHistory({entries,rows,group,query,money,keep,inspect}:{entries:RateSample[],rows:CostLine[],group:string,query:string,money:string,keep:Sources['keep'],inspect:Inspect}){
 const v=useV()
 const [which,select]=useState('all'),[pending,confirm]=useState('')
 const [shown,show]=useState(60)
 const date=today()
 const ordered=useMemo(()=>entries.slice().sort(newestFirst),[entries])
 const matches=new Set(rows.map(l=>priceKey(l,money)))
 const history=ordered.filter(s=>(group==='All'||s.group===group)&&includes(query,s.label,s.ref,s.source,s.note,s.money)&&
   (which==='all'||(which==='retired'?!!s.retired:which==='upcoming'?s.date>date&&!s.retired:
     !s.retired&&s.date<=date&&matches.has(rateIndexKey(s)))))
 const latest=new Map<string,RateSample>()
 const difference=new Map<string,number>()
 for(const r of ordered.slice().reverse()){
   if(r.retired||r.rate==null)continue
   const k=supplierKey(r)
   const past=latest.get(k)
   if(past?.rate!=null)difference.set(r.key,r.rate-past.rate)
   latest.set(k,r)
 }
 const retire=(r:RateSample)=>{
   if(pending!==r.key){confirm(r.key);return}
   keep(entries.map(row=>row.key!==r.key?row:{...row,retired:date}))
   confirm('')
   v.say('Retired. The original values remain in History.','ok')
 }
 const output=async()=>{
   try{
     const name=await saveOutput('Private rates and times','csv',historyCsv(history))
     if(name)v.say('Saved private rate history.','ok')
   }catch(e){v.problem(e)}
 }
 return <section className="benchCard">
  <div className="benchHead">
   <Select label="Show rates" inline value={which} set={s=>{select(s);confirm('');show(60)}} options={[[ 'all','All records'],['current','Matches this bill'],['upcoming','Future prices'],['retired','Retired']]}/>
   <Button icon={ArrowUpRight} disabled={!history.length} onClick={output}>Private history CSV</Button>
  </div>
  <p>{history.length} records · Prices compare with the previous active rate for this item, unit, currency and supplier. Export includes all matching rows. Retiring a price keeps earlier bills unchanged.</p>
  {history.length?<div className="benchRows"><table className="benchTable rbTable" data-testid="rate-history">
   <thead><tr><th>Item</th><th className="start">Effective · source</th><th>Unit rate</th><th>Hours</th><th>Status</th></tr></thead>
   <tbody>{history.slice(0,shown).map(r=>{
     const delta=difference.get(r.key)
     const present=matches.has(rateIndexKey(r))
     return <tr key={r.key} data-retired={!!r.retired}>
      <td><button type="button" className="rbDetail" onClick={()=>inspect(r)}>{r.label}</button><small>{r.group} · {rateKinds[r.kind]}</small>{r.ref&&<small>{r.ref}</small>}</td>
      <td className="start"><b>{r.source}</b><small>{r.date}</small><small>{r.note}</small></td>
      <td><b>{r.rate==null?'—':cash(r.rate,r.money)+' / '+r.unit}</b>{delta!=null&&<small>{delta>0?'+':''}{formatCost(delta)} vs previous</small>}</td>
      <td>{r.hours!=null?quantity(r.hours):'—'}</td>
      <td>{r.retired?<small>Retired {r.retired}</small>:pending===r.key?
       <div><button className="linkBtn benchBad" onClick={()=>retire(r)}>Confirm retirement</button><br/><button className="linkBtn" onClick={()=>confirm('')}>Cancel</button></div>:
       <><small>{r.date>date?'Future':present?'Matches bill':'Other item'}</small><button className="linkBtn" aria-label={'Retire '+r.label+' · '+r.source} onClick={()=>retire(r)}>Retire</button></>}</td>
     </tr>
   })}</tbody></table></div>:<p>No records match. Use Record rates to save a dated price or time.</p>}
  {history.length>shown&&<Button onClick={()=>show(shown+100)}>Show more</Button>}
 </section>
}
