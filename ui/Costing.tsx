import React,{useMemo,useState} from 'react'
import {FileDown,LockKeyhole,Plus,RotateCcw,Table2,Trash2} from 'lucide-react'
import {Button,Hint,IconButton,Segment,Select} from './Controls'
import {useV} from './studio'
import {useSchedule} from './Bends'
import {saveOutput} from './bridge'
import {Field,Tiles} from './Measurements'
import {compact,fmt} from './math'
import {journal,fileKey,uid} from './bench'
import {CostLine,Estimate,groups,units,currencyCodes,formatCost,cash,quantity,scoped,lineCost,costSummary,emptyLine,initialEstimate,refresh,stockMode,freeze,estimateCsv,publicQuote} from './cost'
import {customerPdf} from './print/quote'

import {Entry} from './ShopAmounts'
import {RateBook} from './RateBook'
import {keepActual,rateMatch} from './rateHistory'
const publicTitle=(scope:string)=>scope==='full'?'Custom complete bicycle':'Custom bicycle frame'
export function Costing(){
 const v=useV(),book=journal(v.prefs),{doc,s}=v,runs=useSchedule()
 const [historical,view]=useState(''),[page,show]=useState('estimate'),[group,filter]=useState('All')
 const [ask,confirm]=useState(''),[labor,setLabor]=useState<number|null>(null)
 const [code,currency]=useState(''),[busy,work]=useState(false)
 const key=fileKey(doc,v.path)
 const quotes=book.quotes??[],drafts=book.drafts??[],quote=quotes.find(q=>q.key===historical)
 const current=drafts.find(e=>e.project===key)
 const ctx=useMemo(()=>({doc,s,runs,rack:v.prefs.stockRack}),[doc,s,runs,v.prefs.stockRack])
 const fresh=useMemo(()=>runs.st?refresh(initialEstimate(doc,v.path),ctx):undefined,[ctx,v.path])
 // Older drafts do not have the stricter price match. Enrich only a bill
 // that still belongs to the exact drawing and stock plan.
 const live=useMemo(()=>{
   if(!current||!fresh||current.basis!==fresh.basis)return current
   const known=new Map(fresh.rows.map(l=>[l.key,l]))
   return {...current,rows:current.rows.map(l=>{
     const item=known.get(l.key)
     return !l.match&&item?.match&&item.identity===l.identity?{...l,match:item.match}:l
   })}
 },[current,fresh])
 const e=quote?.record??live??fresh
 if(!fresh||!e)return <section className="deskMain"><p>Reading tube lengths and the stock rack…</p></section>
 const pinned=!!quote,stale=!quote&&(e.basis!==fresh.basis||e.revision!==doc.revision||e.name!==doc.name)
 const t=costSummary(e),scope=scoped(e)
 const ratesView=page==='rates'&&!pinned,actual=page==='actual',publicView=page==='quote'
 const lines=scope.filter(l=>group==='All'||l.group===group||group==='Missing'&&(actual?lineCost(l,true)==null:l.rate==null))
 const price=quote?.price??t.price,cost=quote?.cost??t.cost
 const prior=quotes.find(q=>q.record.project===key&&q.record.money===e.money)
 const previous=drafts.find(q=>q.key!==e.key&&q.money===e.money)??prior?.record
 const put=(patch:Partial<Estimate>)=>{
   if(pinned)return
   const revised={...e,...patch}
   v.pref({book:{...book,drafts:[revised,...drafts.filter(row=>row.project!==key)]}})
   confirm('')
 }
 const replace=(line:CostLine,patch:Partial<CostLine>)=>put({rows:e.rows.map(l=>l.key===line.key?{...l,...patch}:l)})
 const applyScope=(scope:Estimate['scope'])=>{filter('All');put({scope,title:e.title===publicTitle(e.scope)?publicTitle(scope):e.title})}
 const save=()=>{
    if(!e||pinned||stale)return
    try{
      const q=freeze(e)
      v.pref({book:{...book,drafts:[e,...drafts.filter(r=>r.project!==key)],quotes:[q,...quotes]}})
      view(q.key);show('quote');confirm('')
    }catch(err){v.problem(err)}
 }
 const output=async(publicPdf:boolean)=>{
    if(busy||publicPdf&&!quote)return
    work(true)
    try{
      const out=publicPdf?await saveOutput(quote!.ref,'pdf',await customerPdf(publicQuote(quote!),v.prefs.print.paper)):
         await saveOutput((quote?.ref||e.name)+' private estimate','csv',estimateCsv(e,quote))
      if(out)v.say(publicPdf?'Customer quotation saved.':'Private cost ledger saved.','ok')
    }catch(err){v.problem(err)}finally{work(false)}
 }
 const request=(action:string,next:()=>void)=>{if(ask===action){next();confirm('')}else confirm(action)}
 const clean=(money:string)=>put({money,rows:e.rows.map(l=>({...l,rate:null,actualRate:null}))})
 const reuse=()=>{
   const found=new Map(previous?.rows.map(l=>[rateMatch(l),l]))
   put({rows:e.rows.map(l=>{
     const old=found.get(rateMatch(l))
     return scope.includes(l)&&!l.custom&&l.rate==null&&old?.rate!=null&&l.unit===old.unit?{...l,rate:old.rate,source:old.source}:l
   })})
 }
 const unpriced=lines.filter(l=>l.rate==null).length
 const reviewed=!stale&&!pinned&&price!=null&&!!e.title.trim()&&!!e.date
 const actualDelta=cost==null||t.unpriced.length||t.overflow||t.unrecorded.length?null:t.actual-cost
 const scopeText=e.scope==='frame'?'Frame only':'Complete bike'
 const balance=price!=null&&cost!=null?price-cost:null
 const views=<Segment label="Estimate view" value={page} options={[[ 'estimate','Estimate'],['actual','Actuals'],...pinned?[]:[['rates','Rates'] as const],['quote','Customer quote']]} onChange={n=>{show(n);filter('All');confirm('')}}/>
 if(ratesView&&!stale)return <RateBook key={e.key} tabs={views} estimate={e} rates={book.rates??[]}
    apply={next=>{put({rows:next.rows});show('estimate');filter('All');v.say('Selected rates and times applied to this bill.','ok')}}
    keep={rates=>v.pref({book:{...book,rates}})}/>
 return <div className="deskSplit costing">
  <aside className="deskRail">
    <div className="benchHead"><h3>{pinned?'Frozen quotation':'Working estimate'}</h3><LockKeyhole size={16}/></div>
    <Select label="Record" value={quote?.key??''} set={id=>{view(id);confirm('');filter('All');currency('');show(id?'quote':'estimate')}} options={[
      ['','Working · '+doc.name],...quotes.map(q=>[q.key,q.ref+' · '+q.record.name+' · '+q.record.revision] as const)
    ]}/>
    <small>{e.name} · Rev {e.revision} · {quote?.date??e.date}</small>
    {pinned?<><Hint>Frozen on {quote.date}. These rates, quantities, scope and totals are the values recorded at issue.</Hint>
     <Button icon={RotateCcw} onClick={()=>{view('');show('estimate');filter('All')}}>Back to estimate</Button></>:<>
     <Segment label="Quote scope" value={e.scope} options={[[ 'frame','Frame only'],['full','Complete bike']]} onChange={applyScope}/>
     <Select inline label="Currency" value={code||e.money} set={n=>{if(n===e.money)currency('');else if(e.rows.some(l=>l.rate!=null||l.actualRate!=null))currency(n);else clean(n)}} options={currencyCodes}/>
     {code&&<Hint warning>Changing currency clears all rates. No conversion is applied. <button className="linkBtn" onClick={()=>{clean(code);currency('')}}>Change to {code}</button> · <button className="linkBtn" onClick={()=>currency('')}>Cancel</button></Hint>}
     <Select label="Stock cost" value={e.stock} set={n=>put(stockMode(e,n as Estimate['stock']))} options={[[ 'purchased','Purchased length'],['allocated','Consumed length']]}/>
     <small>{e.stock==='purchased'?'Charge the entire bar once. Reusable offcuts stay in the shop.':'Credit the remaining offcut. Include the cuts, kerf and reserved ends.'} Review any fallback lengths.</small>
     <div className="benchHead"><label>Stock waste %</label><Entry label="Stock waste percent" v={e.waste} limit={10000} on={waste=>put({waste:waste!})}/></div>
     <hr/>
     <Segment label="Price calculation" value={e.mode} options={[[ 'markup','Markup'],['margin','Target margin']]} onChange={mode=>put({mode})}/>
     <div className="benchHead"><label>{e.mode==='margin'?'Target margin':'Markup'} %</label><Entry label="Price percent" v={e.percent} limit={1e6} on={percent=>put({percent:percent!})}/></div>
     {e.mode==='margin'&&e.percent>=10000&&<Hint warning>Target margin must be below 100%.</Hint>}
     <div className="benchHead"><small>{e.mode==='margin'?'Equivalent markup':'Gross margin'}</small><b>{(e.mode==='margin'?t.markup:t.margin)==null?'—':fmt((e.mode==='margin'?t.markup:t.margin)!,2)+'%'}</b></div>
     <div className="benchHead"><small>Gross profit</small><b>{cash(balance,e.money)}</b></div>
     <hr/>
     <div className="benchHead"><label>Hourly rate</label><Entry label="Hourly rate" v={labor} empty on={setLabor} placeholder="Unset"/></div>
     <Button disabled={labor==null} onClick={()=>put({rows:e.rows.map(l=>l.group==='Labor'&&l.rate==null?{...l,rate:labor}:l)})}>Fill missing labor rates</Button>
     {ask==='reuse'&&<Hint>Fill missing matching prices from {previous?.name} · Rev {previous?.revision}. To compare suppliers or dates, open Rates.</Hint>}
     {previous&&<Button disabled={stale} onClick={()=>request('reuse',reuse)}>{ask==='reuse'?'Confirm matching rates':'Reuse matching rates'}</Button>}
     <Field label="Private shop notes" value={e.privateNote} set={privateNote=>put({privateNote})} length={450}/>
     <small>The estimate stays on this PC. Include private records in Shop backups to move it. Saving a bike carries no prices.</small>
    </>}
  </aside>
  <div className="deskMain" key={page}>
   <div className="benchHead">
    {views}
    {!ratesView&&<div className="benchBtns">
     <Button icon={Table2} disabled={busy} onClick={()=>output(false)}>Private CSV</Button>
     {pinned?<Button icon={FileDown} kind="primary" disabled={busy} onClick={()=>output(true)}>Customer PDF</Button>:
       <Button icon={LockKeyhole} kind="primary" disabled={!reviewed} onClick={()=>publicView?save():show('quote')}>{publicView?'Freeze quote':'Review quote'}</Button>}
    </div>}
   </div>
   {stale&&<Hint warning>The drawing, stock plan or revision changed. Refresh replaces derived quantities, keeping rates on matching parts. Frozen records stay unchanged. <button className="linkBtn" onClick={()=>put(refresh(e,ctx))}>Refresh bill</button></Hint>}
   {ratesView?<Hint>Refresh the working bill before comparing its specifications.</Hint>:<>
   {t.overflow&&<Hint warning>Check the quantities and prices. These values exceed the supported range.</Hint>}
   <section className="benchCard">
     <div className="benchHead"><h3>{scopeText} · {e.money}</h3><small>{pinned?quote.ref:scope.length+' lines · '+t.unpriced.length+' unpriced'} · {e.stock==='allocated'?'Consumed':'Purchased'} stock</small></div>
     <Tiles cells={actual?[
       ['Estimated cost',formatCost(cost)],['Recorded actual',formatCost(t.actual),t.unrecorded.length+' missing'],['Actual − estimate',formatCost(actualDelta)],['Quoted price',formatCost(quote?.price??prior?.price??null)]
     ]:[
      ['Priced lines',formatCost(t.subtotal),t.unpriced.length?t.unpriced.length+' open':'All priced'],
      ['Stock allowance',formatCost(t.waste),compact(e.waste/100)+'% of stock'],
      [t.unpriced.length?'Partial cost':'Cost',formatCost(cost)],
      ['Quote total',formatCost(price),compact(e.percent/100)+'% '+(e.mode==='margin'?'target margin':'markup')]
     ]}/>
     {t.held.length>0&&<details><summary className="benchAmber">{t.held.length} stock assumptions · check lengths</summary>{t.held.map(l=><p key={l.key}>{l.label} · {l.hold}</p>)}</details>}
   </section>
   {publicView?<section className="benchCard">
     <div className="benchHead"><h3>{pinned?'Customer copy':'Public fields on the quotation'}</h3><small>Quantity 1 · {scopeText}</small></div>
     {pinned?<><p>{e.shop} · {quote.date} · Rev {e.revision}</p><h3>{e.client||'Customer'}</h3><p>{e.title}</p><p>{e.terms}</p><h3>Quoted price · {cash(quote.price,e.money)}</h3></>:
      <><div className="benchOptions"><Field label="Shop name" value={e.shop} set={shop=>put({shop})}/><Field label="Prepared for" value={e.client} set={client=>put({client})}/></div>
       <Field label="Public description" value={e.title} set={title=>put({title})} length={115}/>
       <Field label="Public scope and terms" value={e.terms} set={terms=>put({terms})} length={425} placeholder="Specify finish, freight, tax treatment and validity as appropriate"/>
       <small>The issued PDF includes these fields, today’s date, the revision, scope, quantity, currency, price and a quote ID. It excludes the project name, cost lines, margin, labor rates and shop notes.</small>
       {!reviewed&&<Hint warning>Resolve unpriced items, stale inputs and pricing errors, and provide a description before freezing.</Hint>}
       <p>Freezing saves an independent, dated copy in the local records. Nothing is sent to anyone. Taxes are not calculated automatically.</p>
      </>}
   </section>:<section className="benchCard">
     <div className="benchHead">
      <Select label="Cost group" inline value={group} set={k=>{filter(k);confirm('')}} options={[[ 'All','All lines'],['Missing',actual?'Missing actuals':'Unpriced only'],...groups.filter(k=>k!=='Components'||e.scope==='full')]}/>
      {!pinned&&!actual&&<div className="benchBtns">
       <Button icon={Plus} onClick={()=>{
         const k=groups.find(k=>k===group)??'Services'
         const add={...emptyLine(k,'Additional item',e.revision,uid(),'Shop',k==='Labor'?'h':'each'),custom:true}
         filter(k);put({rows:[add,...e.rows]})
       }}>Add line</Button>
       <Button disabled={!unpriced} onClick={()=>request('zero',()=>put({rows:e.rows.map(l=>l.rate==null&&lines.includes(l)?{...l,rate:0,source:l.source||'Included'}:l)}))}>{ask==='zero'?'Confirm zero for '+unpriced:'Include unpriced at zero'}</Button>
      </div>}
     </div>
     {ask==='zero'&&<Hint warning>All {unpriced} visible open rates will become deliberate zeros. Other rates and hidden lines stay unchanged. <button className="linkBtn" onClick={()=>confirm('')}>Cancel</button></Hint>}
     <p>{actual?'Record actual usage per line. A blank actual rate uses the estimate. When you change that estimate, recorded usage keeps its prior rate. Stock waste applies to estimates only. Enter zero quantity for unused items.':
       'Quantities are in meters, hours or the unit shown. Blank rates are unpriced. A zero means included. Edit a source for a supplier or receipt.'}</p>
     {!pinned&&!actual&&scope.some(l=>l.group==='Labor'&&l.qty===0)&&<small className="benchAmber">Labor starts at zero hours. Enter shop time for the operations you will charge.</small>}
     <div className="benchRows">
      <table className="benchTable costTable"><thead><tr><th>Item / source</th><th>{actual?'Actual qty':'Qty'}</th><th>Unit</th><th>{actual?'Actual rate':'Unit cost'}</th><th>{actual?'Actual':'Cost'}</th><th>{actual?'Variance':''}</th></tr></thead>
      <tbody>{lines.map(l=>{
        const qty=actual?l.actualQty:l.qty,rate=actual?l.actualRate:l.rate,n=lineCost(l,actual),est=lineCost(l)
        return <tr key={l.key} data-cost={l.key}>
         <td>
          {l.custom&&!pinned&&!actual?<input className="benchInput" aria-label="Custom line name" maxLength={100} value={l.label} onChange={x=>replace(l,{label:x.target.value})}/>:<b>{l.label}</b>}
          <small>{l.ref||l.group}</small>
          {pinned||actual?<small>{l.source}</small>:<input className="benchInput sourceField" aria-label={l.label+' source'} value={l.source} maxLength={140} onChange={x=>replace(l,{source:x.target.value})} placeholder="Supplier / source"/>}
          {!actual&&!pinned&&l.group==='Stock'&&<button className="linkBtn" onClick={()=>replace(l,{...keepActual(l),rate:0,source:'Reused offcut'})}>Use offcut</button>}
         </td>
         <td><Entry label={l.label+(actual?' actual qty':' quantity')} places={3} v={qty} locked={pinned} empty={actual} on={value=>replace(l,actual?{actualQty:value}:{qty:value!})} placeholder={actual?quantity(l.qty):''}/></td>
         <td>{l.custom&&!actual&&!pinned?<select aria-label="Line unit" className="benchInput" value={l.unit} onChange={x=>replace(l,{unit:x.target.value,rate:null,actualQty:null,actualRate:null})}>{units.map(u=><option key={u}>{u}</option>)}</select>:l.unit}</td>
         <td><Entry label={l.label+(actual?' actual rate':' rate')} v={rate} locked={pinned} empty on={value=>replace(l,actual?{actualRate:value}:{...keepActual(l),rate:value})} placeholder={actual&&l.rate!=null?formatCost(l.rate):'Unset'}/></td>
         <td className={n==null?'benchAmber':''}><b>{formatCost(n)}</b></td>
         <td>{actual?formatCost(n!=null&&est!=null?n-est:null):l.custom&&!pinned?<IconButton title="Remove custom cost" icon={Trash2} onClick={()=>put({rows:e.rows.filter(row=>row.key!==l.key)})}/>:null}</td>
        </tr>
      })}</tbody></table>
     </div>
     {!lines.length&&<p>No matching lines.</p>}
   </section>}
   </>}
  </div>
 </div>
}
