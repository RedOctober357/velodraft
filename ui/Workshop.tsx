import React,{useState} from 'react'
import {ArrowLeft,Check,Download,FolderOpen,RotateCcw,Upload} from 'lucide-react'
import {Shop,Print,Prefs} from './types'
import {useV} from './studio'
import {Button,Hint,ModalBox} from './Controls'
import {rpc,saveOutput,errorText} from './bridge'
import {emptyRack,StockRack} from './rack'
import {Printers,noPrinters,selectedPrinter} from './printers'
import {compact} from './math'
import {Book,journal} from './bench'

type Snapshot={book?:Book,format:'velodraft.workshop',version:1,saved?:string,printers?:Printers,rack?:StockRack,shop:Shop,print:Print,
  packets?:{selected:NonNullable<Prefs['packet']>|null,presets:NonNullable<Prefs['packetPresets']>}}

function summary({shop:s,print:p,packets,rack,printers,book}:Snapshot){
 const ids=Object.values(s.chosen).filter(k=>k&&k!=='skip')
 const corrected=s.dies.filter(d=>d.percent||d.comp||d.adjust).length
 const feed=s.schedule
 return [
  ['Die library',s.dies.length+' dies · '+corrected+' corrected'],
  ['Assigned defaults',ids.length+(s.applyShop?' · on new bikes':' · manual')],
  ['Feed reference', (feed.reverse?'End B':'End A')+' · '+(feed.fromTips?'tip':'joint')+' · '+['12','3','6','9'][s.dieClock/90]+' o’clock'],
  ['Fixture profiles',(s.jigs?.length??0)+' saved · drive side '+(s.jig.mirror?'in':'out')],
  ['Active fixture',s.jig.name||'Current settings'],
  ['Mill readout',s.angle==='off'?'Off square':'Included angle'],
  ['Tracing guide','Gap '+compact(s.guide.clearance,3)+' · wall '+compact(s.guide.wall,3)+' mm'],
  ['Tube rack',rack?rack.items.length+' lots · '+rack.items.reduce((s,a)=>s+a.qty,0)+' lengths · '+compact(rack.kerf,3)+' mm kerf':'Keep local inventory'],
  ['Printer profiles',printers?printers.items.length+' profiles · '+(selectedPrinter(printers)?.name||'None selected'):'Keep local profiles'],
  ['Drawing',p.paper+' · '+p.margin+' mm margin'],
  ['Packet presets',packets?packets.presets.length+' named · '+(packets.selected?'custom default':'standard default'):'Keep local presets'],
  ['Private records',book?book.bends.length+' offcuts · '+book.calibrations.length+' calibrations · '+book.scale.length+' weigh-ins · '+(book.drafts?.length||0)+' estimates · '+(book.quotes?.length||0)+' quotes · '+(book.jobs?.length||0)+' jobs · '+(book.jobs??[]).reduce((n,j)=>n+(j.usage?.length||0),0)+' cost entries · '+(book.rates?.length||0)+' rates':'Keep local records'],
  ['Title block',p.stamp||'Empty']
 ]
}
export function Workshop(){
 const v=useV(),{prefs}=v
 const [privateData,include]=useState(false)
 const [target,preview]=useState<Snapshot|null>(null)
 const [busy,setBusy]=useState(false),[error,fail]=useState(''),[previous,remember]=useState<Snapshot|null>(null)
 const now:Snapshot={book:journal(prefs),format:'velodraft.workshop',version:1,shop:prefs.shop,print:prefs.print,printers:prefs.printers??noPrinters,rack:prefs.stockRack??emptyRack,
    packets:{selected:prefs.packet??null,presets:prefs.packetPresets??[]}}
 const perform=async(fn:()=>Promise<void>)=>{
    if(busy)return
    setBusy(true);fail('')
    try{await fn()}catch(e){fail(errorText(e))}finally{setBusy(false)}
 }
 const save=()=>perform(async()=>{
    const saved=new Date().toISOString()
    // Blank equipment lists in a transfer should leave the other PC alone.
    // The in-app rollback still captures explicit empty lists.
    const v1={...now,book:privateData?now.book:undefined,saved,rack:now.rack?.items.length?now.rack:undefined,
       printers:now.printers?.items.length?now.printers:undefined}
    await rpc('check_workshop',v1)
    const path=await saveOutput('Workshop '+saved.slice(0,10),'json',JSON.stringify(v1))
    if(path)v.say('Workshop backup saved.','ok')
 })
 const open=()=>perform(async()=>{
    const next=await rpc<Snapshot|null>('readWorkshop')
    if(next)preview(next)
 })
 const apply=()=>perform(async()=>{
    if(!target)return
    await rpc('restoreWorkshop',{prefs,target})
    remember(now)
    const transfer=target.packets?{packet:target.packets.selected??undefined,packetPresets:target.packets.presets.length?target.packets.presets:undefined}:{}
    v.pref({...target.book?{book:target.book}:{},shop:target.shop,print:target.print,...target.printers?{printers:target.printers.items.length?target.printers:undefined}:{},...target.rack?{stockRack:target.rack.items.length||target.rack.kerf?target.rack:undefined}:{},...transfer});preview(null)
    v.say('Shop restored. Previous setup saved on this PC.','ok')
 })
 const back=()=>{if(target){preview(null);fail('')}else v.setModal('settings')}
 const next=target&&summary(target)
 const linked=[...new Set(Object.values(v.doc.design.tubes).flatMap(t=>t.bends.map(b=>b.die).filter(Boolean)))]
 const mismatched=target?linked.filter(id=>{
    const current=now.shop.dies.find(d=>d.id===id),other=target.shop.dies.find(d=>d.id===id)
    return !other||!current||JSON.stringify(current.window)!==JSON.stringify(other.window)||['diameter','radius','wall','material','adjust','percent','comp','before','after','limit'].some(k=>current[k as keyof typeof current]!==other[k as keyof typeof other])
 }):[]
 return <ModalBox extra="shopBackup" title={target?'Review workshop backup':'Shop backups'} close={back} foot={<>
   <Button onClick={back} icon={ArrowLeft} disabled={busy}>{target?'Cancel':'Settings'}</Button><span className="grow"/>
   {target?<Button icon={Check} kind="primary" onClick={apply} disabled={busy}>Restore this backup</Button>:<>
    <Button icon={Upload} onClick={open} disabled={busy}>Open backup</Button><Button icon={Download} kind="primary" onClick={save} disabled={busy}>Save backup</Button>
   </>}
 </>}>
   <div className="pad stack">
    {target?<p>Review the replacement settings. Velodraft saves the previous setup on this PC before switching. Your drawing and its tube radii stay the same.</p>:
     <p>Move your dies, test readings, fixture profiles, tube inventory, saw rack, packet presets and printer measurements together. Shop notes are included. Designs, rider records and folder paths stay separate.</p>}
    {!target&&<label className="benchCheck"><input type="checkbox" checked={privateData} onChange={e=>include(e.target.checked)}/>Include private shop records (measurements, rates, estimates and jobs)</label>}
    {target?.book&&<Hint warning>Restoring replaces private records on this PC. The prior records will be backed up locally first.</Hint>}
    {error&&<Hint warning>{error}</Hint>}
    {previous&&!target&&<div className="row"><span className="grow">Restored. A local backup is available.</span><Button icon={RotateCcw} disabled={busy} onClick={()=>{fail('');preview(previous)}}>Review previous setup</Button></div>}
    <table className="table" style={{tableLayout:'fixed',whiteSpace:'normal',overflowWrap:'anywhere'}}><thead><tr><th>Workshop</th><th>On this PC</th>{next&&<th>From file</th>}</tr></thead><tbody>
     {summary(now).map(([k,val],i)=><tr key={k} className={next&&next[i][1]!==val?'hot':''}><td>{k}</td><td>{val}</td>{next&&<td>{next[i][1]}</td>}</tr>)}
    </tbody></table>
    {target&&<>
      {target.printers&&<details><summary>Review printer profiles</summary>{target.printers.items.map(p=><p key={p.key}>{p.name} · {p.paper} · {p.margin} mm margin · portrait {p.portrait?.day||'untested'} · landscape {p.landscape?.day||'untested'}</p>)}</details>}
      {target.rack&&<details><summary>Review tube inventory</summary>{target.rack.items.map(item=><p key={item.key}>{item.qty} × {item.name} · {item.length} mm, {item.loss} mm unusable</p>)}</details>}
      {target.packets&&<small>Packet presets after restore · {target.packets.presets.map(p=>p.name).join(', ')||'None'}</small>}
      {!!mismatched.length&&<Hint warning>{mismatched.length} linked die settings differ or are missing for this bike. Check the schedule and test bends before use.</Hint>}
      <details><summary>Review all dies and corrections</summary><div style={{maxHeight:180,overflow:'auto'}}>
       {target.shop.dies.map(d=><div key={d.id} style={{padding:'5px 0',overflowWrap:'anywhere'}}><b>{d.name}</b><div>R{compact(d.radius,4)} · {d.diameter?'Ø'+compact(d.diameter,4):'Any OD'} · {d.material} · {compact(d.comp,4)}° · {compact(d.percent,4)}% · pointer {compact(d.adjust,4)} mm</div></div>)}
      </div></details>
      <Hint warning>Restore replaces the listed settings, including corrections. Empty tube and printer lists are omitted from transfers. Recheck scale, fixture datums and calibration on the receiving equipment.</Hint>
    </>}
    {!target&&<div className="row"><Button icon={FolderOpen} onClick={()=>rpc('openFolder',{kind:'workshop'}).catch(v.problem)}>Local backups</Button><small>Created automatically before each restore.</small></div>}
   </div>
 </ModalBox>
}
