import React,{useMemo,useState} from 'react'
import {ArrowLeft,ArrowUpRight,Check,ClipboardList,Copy,Cylinder,FileSpreadsheet,Layers3,Plus,Printer,Save,Scissors,Trash2,Undo} from 'lucide-react'
import {useV} from './studio'
import {useSchedule} from './Bends'
import {ModalBox,Button,Segment,Hint,NumberBox,Stat,Select,Switch} from './Controls'
import {pairedStock,shopName,shortName,Tube} from './types'
import {fmt,compact} from './math'
import {endNames} from './stock'
import {cropRange,edgeText,endButts,planNote,variableOD} from './stockFit'
import {blankArt} from './linkage/memberPrint'
import {mm} from './linkage/members'
import {stockArt} from './print/stock'
import {SheetPreview} from './print/svg'
import {saveOutput} from './bridge'
import {emptyRack,StockRack,Lot,rackPlan,sectionText,sourceName,validateLot,match,follows,takeLot,newLot,Requirement,Use,Bar,Plan,feedEdge,edgeNames,positionLot,rackLength,stockCSV,isSingle} from './rack'
import './rack.css'

type View='blanks'|'stock'|'cuts'
const num=(m:number)=>fmt(m,2)
const stockTitle=(l:Lot)=>l.name+' · '+compact(l.length,3)+' mm'
const linked=(id:string,ctx:Use)=>pairedStock(id,ctx.doc.design.g.asymmetric)
const tone=(r:Requirement)=>r.blocked?'stop':r.group||r.message==='Fits'?'ok':r.message==='Try blank'?'try':'check'
function Matrix({plan,current,select}:{plan:Plan,current:string,select:(id:string)=>void}){
 return <div className="rackMatrix">
  <div className="rackLine rackLabels"><span>Frame member</span><span>Blank · mm</span><span>Source</span><span>Position</span></div>
  {plan.needs.map(r=><button key={r.id} aria-label={'Review '+shopName(r.id)} aria-pressed={current===r.id} className="rackLine" onClick={()=>select(r.id)}>
    <span><b>{shopName(r.id)}</b><small>{sectionText(r.t)}</small></span>
    <strong>{r.blocked?'—':num(rackLength(r.length))}</strong>
    <span title={sourceName(r)}>{sourceName(r)}{r.source&&<small>{compact(r.source.lot.length)} mm</small>}</span>
    <span className={'lotStatus '+tone(r)}>{r.message}</span>
   </button>)}
 </div>
}
function ArmDetail({r,add,showCuts,plan}:{r:Requirement,add:()=>void,showCuts:()=>void,plan:Plan}){
 const v=useV(),m=r.arm!,piece=r.group&&plan.bars[r.group-1].parts.find(p=>p.item===r)
 const open=()=>{v.dismiss();v.go('Suspension');v.setSub('suspension-members|'+r.id)}
 const [a,b]=m.code
 return <aside className="rackSide" data-testid="arm-stock">
  <div className="row"><h3>{shopName(r.id)}</h3><span className="grow"/><Button icon={ArrowUpRight} onClick={open}>Edit arm</Button></div>
  <p>{m.material||'Unspecified'}{m.spec?' · '+m.spec:''} · Ø{mm(m.od,3)} × {mm(m.wall,3)} wall</p>
  <div className="rackBrief"><span>Rough blank<b>{r.blocked?'Hold':num(rackLength(r.length))+' mm'}</b></span><span>Feed from<b>Raw {a}</b></span>
   <span>Tip to tip<b>{mm(m.wrapReady?m.tipSpan:null)}</b></span></div>
  {r.blocked?<Hint warning>{r.reason}</Hint>:piece?<>
    <div className="rackZero"><small>{sourceName(r)} · from one usable end</small>
     <strong>{a} {num(piece.at)} → {b} {num(piece.end)} mm</strong>
     <small>Write {m.code} and {m.side} on this piece.</small>
    </div>
    <Button icon={Scissors} onClick={showCuts}>Show cut {r.group} on the bar</Button>
   </>:<Hint>{plan.kerf?'Add a matching length. Check quantity, material, stock number, OD, wall and density.':'Set saw kerf above to plan shared cuts.'}</Hint>}
  <div className="rackTry">
    <b>Reset zero at raw {a}</b>
    <small>Keep that zero for all bend and guide marks, even if {b} goes to the mill first. Leave rounding at the {b} tail.</small>
    <Stat label={'Lead to '+a} n={num(m.lead)}/>
    <Stat label="Developed" n={m.developed==null?'—':num(m.developed)}/>
    <Stat label={'Tail past '+b} n={num(m.tail)}/>
    {m.bends.map(q=><Stat key={q.ordinal} label={'Bend '+q.ordinal+' from '+a} n={num(q.mark)}/>)}
  </div>
  <Button icon={Plus} disabled={!m.material||m.material.length>48||m.material==='Custom'&&!m.spec} onClick={add}>Add to rack</Button>
  <small>A bar can supply either or both hands. Each keeps its own allowances and finished lengths. Check actual stock and grip on a mock-up.</small>
 </aside>
}
function Detail({r,ctx,add,showCuts,plan}:{r:Requirement,ctx:Use,add:()=>void,showCuts:()=>void,plan:Plan}){
 const v=useV(),{t,id,pair,sc}=r,model=ctx.s.tubes[id],p=sc?.placement
 const [a,b]=endNames(ctx,id)
 const edit=(fields:Partial<Tube>)=>v.tube(id,fields)
 const [choice,select]=useState('')
 const same=linked(id,ctx),pairName=id.startsWith('fb')?'blades':id.startsWith('fc')?'crown tubes':'stays'
 const lots=ctx.rack!.items.filter(l=>l.qty>0&&match(t,l))
 const lot=lots.find(l=>l.key===choice)||lots.find(l=>l.key===r.source?.lot.key)||lots[0]
 const fit=lot&&positionLot(ctx,r,lot)
 const used=lot?plan.needs.filter(x=>x.source?.lot.key===lot.key&&x.id!==id&&
     (!same||x.id.slice(0,2)!==id.slice(0,2))).length:0
 const enough=lot&&lot.qty-used>=(same?2:1)
 const open=()=>{v.dismiss();v.setId(id);v.inspect('Tubes')}
 const waiting=!Object.keys(ctx.runs).length
 return <aside className="rackSide">
  <div className="row"><h3>{shopName(id)}</h3><span className="grow"/><Button icon={ArrowUpRight} onClick={open}>Edit tube</Button></div>
  <p>A · {a} &nbsp;&nbsp; B · {b}{same?'   /   Shared by both '+pairName:''}</p>
  <div className="rackBrief"><span>Rough blank<b>{waiting?'…':r.blocked?'Hold':num(rackLength(r.length))+' mm'}</b></span><span>Feed from<b>{sc?.from||'—'}</b></span>
   <span>Tip to tip<b>{r.blocked?'—':num(model.blank)+' mm'}</b></span></div>
  {r.blocked&&!waiting&&<Hint warning>{planNote(t,model,sc)}</Hint>}
  {p&&r.assigned&&pair&&p.status==='ready'&&!r.blocked&&r.message==='Fits'&&<div className="rackZero">
    <small>Both blank edges from usable A</small>
    <strong>{num(p.roughA)} → {num(p.usable-p.roughB)} mm</strong>
    <small>Check allowance at each tip before marking.</small>
  </div>}
  {!!r.group&&<Button icon={Scissors} onClick={showCuts}>Show cut {r.group} on the bar</Button>}
  {r.single&&lots.length>0&&lot&&<div className="rackTry">
    <Select label="Matching stock" value={lot.key} set={select} options={lots.map(l=>[l.key,stockTitle(l)] as const)}/>
    <small>{lot.qty} in rack · {compact(lot.length-lot.loss,3)} mm usable{endButts(lot)?' · A '+compact(lot.la)+' / B '+compact(lot.lb)+' mm full wall':''}</small>
    {!follows(t,lot)&&!waiting&&<>
     {!enough?<Hint warning>Check the quantity for this job{same?' and its matching part':''}.</Hint>:!fit?<Hint warning>The usable length, allowances and butt limits have no shared position. Check both ends.</Hint>:<>
     <Stat label="Proposed A crop" n={fmt(fit.crop,3)}/>
     {(fit.a!=null||fit.b!=null)&&<small>Full wall left after notching · A {fit.a==null?'—':num(fit.a)} / B {fit.b==null?'—':num(fit.b)} mm</small>}
     <small>Replaces blank length, loss, measured butts, transitions and crop.{variableOD(lot)?' Confirm taper separately.':''}</small>
     <Button kind="primary" icon={Check} onClick={()=>edit({...takeLot(lot),crop:fit.crop})}>{same?'Apply to both '+pairName:'Apply measured blank'}</Button>
     </>}
    </>}
    {follows(t,lot)&&<small>{enough?'Measurements match the drawing.':'Check quantity before cutting.'}</small>}
   </div>}
  <div className="rackSub"><b>{r.assigned?'Dedicated blank':'Assign a dedicated blank'}</b>
    <Button icon={Plus} onClick={add}>Add to rack</Button></div>
  {!!t.sections?.length&&<small>Usable length is fixed by measured sections. Edit it in Tubes → Profile.</small>}
  <NumberBox label="Stock length" disabled={!!t.sections?.length} v={t.stock} min={0} max={50000} set={stock=>edit(stock?{stock}:{stock:0,crop:0,loss:0,rawButts:false})}/>
  {!!t.stock&&<>
   <NumberBox label="Total unusable" disabled={!!t.sections?.length} v={t.loss} min={0} max={50000} set={loss=>edit({loss})}/>
   {endButts(t)&&<Switch label="Butts on raw stock" value={t.rawButts} set={rawButts=>edit({rawButts})} sub="Use lengths measured from the usable ends."/>}
   <NumberBox label="A to finished tip" v={t.crop} min={0} max={50000} digits={3} set={crop=>edit({crop})}/>
   {p&&!r.blocked&&<>
    <Hint warning={p.status!=='ready'||!pair}>{p.balance!=null&&!pair?'Both '+pairName+' share this crop. Check the other side.':planNote(t,model,sc)}</Hint>
    {pair&&<div className="rackTry">
      <Stat label="Allowed A crop" n={cropRange(pair)} u="mm"/>
      <Stat label="Proposed A crop" n={fmt(pair.balance,3)}/>
      {(pair.a!=null||pair.b!=null)&&<small>Proposed full wall · A {pair.a==null?'—':num(pair.a)} / B {pair.b==null?'—':num(pair.b)} mm{pair.pair?' · smaller reserve per end':''}</small>}
      <div className="row"><Button onClick={()=>edit({crop:pair.center})}>Center cut</Button>{endButts(t)&&<Button kind="primary" onClick={()=>edit({crop:pair.balance})}>Balance butts</Button>}</div>
     </div>}
    <Stat label="Usable A to rough end" n={edgeText(p.roughA)} warn={p.roughA<-1e-6} u="mm"/>
    <Stat label="Usable B to rough end" n={edgeText(p.roughB)} warn={p.roughB<-1e-6} u="mm"/>
   </>}
   <small>Set length to 0 to release the blank, clear the loss and crop, and return to joint references.</small>
  </>}
  {!t.stock&&<small>{r.single?'Enter a known length above, or measure the blank and add it to your rack.':'Leave this at zero for shared cuts. Add a bar to the rack and enter the measured kerf.'}</small>}
 </aside>
}
type Draft={lot:Lot,id?:string}
function LotForm({draft,rack,plan,save,close,choose}:{draft:Draft,rack:StockRack,plan:Plan,save:(l:Lot)=>void,close:()=>void,choose:(id:string)=>void}){
 const [l,update]=useState(draft.lot)
 const edit=(p:Partial<Lot>)=>update(old=>({...old,...p}))
 const exists=rack.items.some(k=>k.key===l.key)
 const conflict=rack.items.some(k=>k.key!==l.key&&k.name.toLowerCase().trim()===l.name.toLowerCase().trim())
 const check=validateLot(l)||(conflict?'Give each lot a different name.':'')||(!exists&&rack.items.length>=100?'The rack holds 100 lots.':'')
 const inches=(n:number)=>compact(n/25.4,4)+' in'
 return <aside className="rackSide rackEdit">
  <h3>{exists?'Edit lot':'New lot'}</h3>
  {draft.id&&<Select value={draft.id} set={choose} label="Copy profile from" options={plan.needs.map(r=>[r.id,shopName(r.id)] as const)}/>}
  <label className="fieldLabel">Lot name<input className="field" value={l.name} onChange={e=>edit({name:e.target.value})} maxLength={100}/></label>
  <div className="rackTry"><b>{sectionText(l)}</b>
   <small>{l.spec&&l.spec+' · '}{isSingle(l)?'One member per blank':'Straight gauge · shared cuts'}{variableOD(l)?' · check actual taper':''}</small>
   {endButts(l)&&<small>Wall A {compact(l.wa,3)} · B {compact(l.wb,3)} mm</small>}</div>
  <NumberBox label="Quantity" v={l.qty} min={0} max={999} step={1} digits={1} unit="pcs" set={qty=>edit({qty})}/>
  <NumberBox label="Raw length" disabled={!!l.sections?.length} v={l.length} min={0} max={50000} digits={3} set={length=>edit({length})}/>
  <NumberBox label="Total unusable" disabled={!!l.sections?.length} v={l.loss} min={0} max={50000} digits={3} set={loss=>edit({loss})}/>
  {l.length>l.loss&&<small>{compact(l.length-l.loss,3)} mm usable · {inches(l.length-l.loss)} per piece</small>}
  {endButts(l)&&<>
    <p>Measure from each usable end. Exclude the transition from the full-wall length.</p>
    <NumberBox label="A full wall" v={l.la} min={0} max={50000} digits={3} set={la=>edit({la})}/>
    <NumberBox label="A transition" v={l.ta} min={0} max={50000} digits={3} set={ta=>edit({ta})}/>
    <NumberBox label="B full wall" v={l.lb} min={0} max={50000} digits={3} set={lb=>edit({lb})}/>
    <NumberBox label="B transition" v={l.tb} min={0} max={50000} digits={3} set={tb=>edit({tb})}/>
  </>}
  {check?<Hint warning>{check}</Hint>:!plan.needs.some(r=>match(r.t,l))&&<Hint warning>This stock does not match an active tube on this bike.</Hint>}
  <div className="row"><Button onClick={close}>Cancel</Button><span className="grow"/><Button icon={Save} kind="primary" disabled={!!check} onClick={()=>save({...l,name:l.name.trim()})}>Save lot</Button></div>
 </aside>
}
function RackTable({rack,plan,edit,remove,copy,add}:{rack:StockRack,plan:Plan,edit:(l:Lot)=>void,remove:(k:string)=>void,copy:(l:Lot)=>void,add:()=>void}){
 const [ask,confirm]=useState<string>()
 const [query,search]=useState('')
 const filtered=rack.items.filter(l=>[l.name,l.spec,sectionText(l)].some(s=>s.toLowerCase().includes(query.toLowerCase().trim())))
 const inPlan=(k:string)=>new Set(plan.needs.filter(r=>r.source?.lot.key===k).map(r=>r.source!.number)).size
 return <div className="rackList">
   <div className="row">
    <input type="search" className="field" aria-label="Find tubing" placeholder="Find a lot, material or size" value={query} onChange={e=>search(e.target.value)}/>
    <Button kind="primary" icon={Plus} onClick={add}>Add lot</Button>
   </div>
   {!filtered.length&&<div className="rackEmpty">
    <Cylinder size={32}/><h3>{rack.items.length?'No matching stock':'Add your first length'}</h3>
    <p>{rack.items.length?'Try the lot name, material or outside diameter.':'Choose a tube on your frame and record the material you measured. Enter one quantity for identical lengths.'}</p>
   </div>}
   {filtered.map(l=><div className="rackItem" key={l.key}>
    <div className="rackSub"><h3>{l.name}</h3><span className="lotStatus">{inPlan(l.key)} of {l.qty} in plan</span></div>
    <p>{sectionText(l)}{l.spec?' · '+l.spec:''}</p>
    <div className="rackSub"><div><b>{l.qty} × {compact(l.length,3)} mm</b><small>{compact(l.length-l.loss,3)} usable · {isSingle(l)?'Dedicated blanks':'Straight gauge'}</small></div>
     {ask===l.key?<div className="row"><Button onClick={()=>confirm(undefined)}>Keep</Button><Button onClick={()=>{remove(l.key);confirm(undefined)}}>Confirm removal</Button></div>:
     <div className="row"><Button aria-label={'Edit '+l.name} onClick={()=>edit(l)}>Edit</Button><Button icon={Copy} title="Copy as another length" aria-label={'Copy '+l.name} onClick={()=>copy(l)}/><Button icon={Trash2} title="Remove lot" aria-label={'Remove '+l.name} onClick={()=>confirm(l.key)}/></div>}
    </div>
   </div>)}
 </div>
}
function BarDiagram({bar,n}:{bar:Bar,n:number}){
 const mixed=bar.parts.some(r=>!!r.item.arm)
 const usable=bar.lot.length-bar.lot.loss,percent=(a:number)=>a/usable*100+'%'
 return <div className="rackItem">
  <div className="rackSub"><h3>Cut {n} · {bar.lot.name} #{bar.number}</h3><b>{compact(usable,3)} mm usable</b></div>
  {bar.trial&&<Hint warning>Trial layout. Check other arrangements for a better yield.</Hint>}
  <p>{bar.lot.spec&&bar.lot.spec+' · '}{sectionText(bar.lot)} · {compact(bar.lot.length,3)} raw − {compact(bar.lot.loss,3)} loss</p>
  <div className="rackGraph" aria-hidden="true">{bar.parts.map(t=><span key={t.item.id} style={{left:percent(t.at),width:percent(t.end-t.at)}}>{shortName(t.item.id)}</span>)}{bar.left/usable>.11&&<i style={{width:percent(bar.left)}}>Save</i>}</div>
  <table className="table"><thead><tr><th>Tube</th><th>{mixed?'Start':'Start A'}</th><th>{mixed?'Finish':'End B'}</th><th>Blank</th><th>Feed</th></tr></thead>
   <tbody>{bar.parts.map(({item,at,end})=><tr key={item.id}><td>{shopName(item.id)}</td><td>{mixed&&edgeNames(item)[0]+' '}{num(at)}</td><td>{mixed&&edgeNames(item)[1]+' '}{num(end)}</td><td>{num(rackLength(item.length))}</td><td>{feedEdge(item)}</td></tr>)}</tbody></table>
  <div className="rackSub"><small>{num(bar.used)} in blanks · {num(bar.waste)} kerf loss</small><b>{num(bar.left)} mm remnant</b></div>
 </div>
}
export function StockPlanner(){
 const v=useV(),runs=useSchedule()
 const [tab,pick]=useState<View>(v.sub==='cuts'?'cuts':'blanks')
 const [draft,write]=useState<Draft>()
 const [focus,select]=useState(v.sub)
 const rack=v.prefs.stockRack??emptyRack
 const update=(fields:Partial<StockRack>)=>v.pref({stockRack:{...rack,...fields}})
 const ctx:Use={...v.data,runs,rack}
 const plan=useMemo(()=>rackPlan(ctx),[v.data,runs,rack])
 const current=plan.needs.find(r=>r.id===focus)||plan.needs[0]
 const art=useMemo(()=>current?.arm?current.arm.blank!=null&&!current.arm.holds.length?blankArt(current.arm):null:
   current?stockArt(ctx,current.id,current.sc):null,[v.data,current?.id,current?.sc,current?.arm])
 const view=(t:View)=>{pick(t);write(undefined)}
 const name=(l:Lot)=>{
    const base=l.name.slice(0,90)
    let i=1
    while(rack.items.some(k=>k.name.toLowerCase()===l.name.toLowerCase()))l.name=base+' ('+(++i)+')'
    return l
 }
 const add=(id=current.id)=>{
   const t=plan.needs.find(r=>r.id===id)!.t
   select(id);pick('stock')
   write({id,lot:name({...newLot(t),qty:linked(id,ctx)&&isSingle(t)?2:1})})
 }
 const remove=(key:string)=>update({items:rack.items.filter(l=>l.key!==key)})
 const save=(lot:Lot)=>{
   const items=rack.items.some(i=>i.key===lot.key)?rack.items.map(l=>l.key===lot.key?lot:l):[lot,...rack.items]
   update({items});write(undefined);v.say('Lot saved to this PC.','ok')
 }
 const setup=v.prefs.shop.schedule
 const ready=!!current&&!!Object.keys(runs).length
 const exportCsv=async()=>{
   if(await saveOutput(v.doc.name+' stock plan','csv',stockCSV(plan)))v.say('Stock plan exported.','ok')
 }
 const print=()=>{v.setSub('Rack');v.setModal('export')}
 const done=()=>draft?write(undefined):v.dismiss()
 const shared=plan.needs.filter(r=>!r.single&&!r.assigned&&!r.blocked)
 return <ModalBox units tag="Frame fabrication   /   mm" title="Stock planner" extra="rackModal" close={done} wide foot={<>
   {draft?<Button icon={ArrowLeft} onClick={done}>Cancel edit</Button>:<Button icon={Undo} disabled={!v.canUndo} onClick={v.undo}>Undo drawing</Button>}
   <span className="grow"/><Button icon={FileSpreadsheet} disabled={!ready||!!draft} onClick={()=>exportCsv().catch(v.problem)}>Stock CSV</Button>
   <Button kind="primary" icon={Printer} disabled={!ready||!!draft} onClick={print}>Stock PDF</Button>
   {!draft&&<Button onClick={done}>Done</Button>}
 </>}>
  {!current?<div className="pad"><Hint>Add a tube to the drawing. Head tubes and BB shells use their individual stock reports.</Hint></div>:<>
   <div className="rackHeader">
    <Segment label="Stock views" value={tab} onChange={view} options={[[ 'blanks','Blanks',ClipboardList],['stock','Tube rack',Layers3],['cuts','Bar layout',Scissors]]}/>
    <div className="row">
     <NumberBox label="Minimum butt" v={setup.reserve??0} set={reserve=>v.setShop({schedule:{...setup,reserve}})} min={0} max={500} help="Full wall required beyond each deepest notch, across all jobs."/>
     <NumberBox label="Saw kerf" v={rack.kerf} set={kerf=>update({kerf})} digits={3} min={0} max={50} step={.1} help="Measure the actual width lost per cut. A zero value pauses shared cuts."/>
    </div>
   </div>
   <div className="rackGrid">
    {tab==='blanks'?<>
     <div className="rackMain">
      <div className="rackSub"><h3>{plan.needs.length} tubes</h3><small>{plan.held} held · {plan.unmatched} unresolved · {plan.sourceCount} rack {plan.sourceCount===1?'length':'lengths'}</small></div>
      <Matrix plan={plan} current={current.id} select={select}/>
      {art&&<div className="rackOutline"><SheetPreview sheet={art}/></div>}
      <small>Blank includes the current feed allowances. First confirm grip, finishing stock and both tip positions. Check shells in Individual stock reports.</small>
     </div>
     {current.arm?<ArmDetail key={current.id} r={current} plan={plan} add={()=>add()} showCuts={()=>view('cuts')}/>:
       <Detail key={current.id} r={current} ctx={ctx} plan={plan} add={()=>add()} showCuts={()=>view('cuts')}/>}
    </>:tab==='stock'?<>
     <div className="rackMain"><RackTable rack={rack} plan={plan} edit={lot=>write({lot})} remove={remove}
       copy={l=>write({lot:name({...l,key:newLot(current.t).key})})} add={()=>add()}/></div>
     {draft?<LotForm key={draft.lot.key} draft={draft} save={save} rack={rack} plan={plan} close={()=>write(undefined)} choose={add}/>:<aside className="rackSide">
        <h3>{rack.items.length} {rack.items.length===1?'lot':'lots'} on this PC</h3>
        <p>Store one lot for identical pieces. Use Copy for a different length or different butt measurements.</p>
        <Select label="Frame profile" value={current.id} set={select} options={plan.needs.map(x=>[x.id,shopName(x.id)] as const)}/>
        <div className="rackTry"><b>{sectionText(current.t)}</b><small>{current.single?'One blank per member':'Share across matching straight-gauge tubes'}</small></div>
        <Button icon={Plus} onClick={()=>add()}>Measure this stock</Button>
        <Hint>Rack counts stay on this PC. After cutting, edit the quantity and record reusable offcuts. Shop backups include the rack.</Hint>
        <Button onClick={()=>view('blanks')}>Review blanks</Button>
     </aside>}
    </>:<>
     <div className="rackMain">
      <div className="rackSub"><h3>Shared cuts</h3><span>{plan.bars.length} {plan.bars.length===1?'bar':'bars'} · {num(plan.used)} mm in blanks</span></div>
      {plan.bars.map((bar,i)=><BarDiagram key={i} bar={bar} n={i+1}/>)}
      {!plan.bars.length&&<div className="rackEmpty"><Scissors size={31}/>
       <h3>{!shared.length?'No unassigned straight-gauge tubes':!rack.kerf?'Enter the saw kerf':'Add matching stock'}</h3>
       <p>{!shared.length?'Tapered and butted members each need a dedicated blank. For shared cuts, use a constant section with an unassigned length.':!rack.kerf?'Enter the measured width above to calculate the cutting layout.':'Check material, stock ID, diameters, wall, available length and quantity.'}</p>
       <Button onClick={()=>view('stock')}>Open tube rack</Button>
      </div>}
      {shared.some(r=>!r.source)&&<Hint warning>Unresolved · {shared.filter(r=>!r.source).map(r=>shopName(r.id)).join(', ')}</Hint>}
     </div>
     <aside className="rackSide">
      <h3>Mark from one zero</h3>
      <p>Start at the usable end of each bar. Mark both coordinates from that end, then label the hand and both end letters before separating it.</p>
      <Stat label="Measured kerf" n={compact(rack.kerf,3)}/>
      {rackLength(rack.kerf)!==rack.kerf&&<Stat label="Kerf in layout" n={num(rackLength(rack.kerf))}/> }
      <Stat label="Usable remnants" n={num(plan.offcut)}/>
      <Hint>The blank includes the drawing’s allowances. Keep the saw on the waste side. Feed from the letter on each record.</Hint>
      <p>Only straight-gauge stock with the same shape, material, wall and stock ID can share a bar. This layout covers this job alone.</p>
      <Button onClick={()=>view('blanks')}>Review blanks</Button>
     </aside>
    </>}
   </div>
  </>}
 </ModalBox>
}
