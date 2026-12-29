import React,{useState} from 'react'
import {ArrowUpRight,ChevronRight,ExternalLink,FileSpreadsheet,Printer,RotateCcw,Scale,Search,X} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,NumberBox,ModalBox,Hint,Section,Stat} from './Controls'
import {WeightEstimate,WeightItem,references} from './types'
import {rpc} from './bridge'
import {compact,fmt} from './math'
import {weightText,weightGroups} from './weightData'
import './weights.css'
import {LoadoutPanel} from './Loadout'

function Totals({w}:{w:WeightEstimate}){
 const cards=[['Bare frame',w.frame],['Components',w.parts],['Complete bike',w.complete]] as const
 return <div className="weightTotals">{cards.map(([label,n],i)=><div key={label} data-weight={i} data-grams={n}>
   <span>{label}{i===0&&w.weighedFrame?' · entered':''}</span>
   <strong>{fmt(n/1000,2)} <small>kg</small></strong><em>{fmt(n/453.59237,2)} lb</em>
 </div>)}</div>
}
export function WeightCard(){
 const v=useV(),w=v.s.weights
 return <section className="reportCard weightCard">
   <div className="reportHead"><h2>Estimated weight</h2><button onClick={()=>v.setModal('weights')}>View breakdown <ArrowUpRight size={15}/></button></div>
   <Totals w={w}/>
   {!!w.held.length&&!w.weighedFrame&&<small>Provisional tubing weights. Review the held cuts.</small>}
 </section>
}
export function WeightPanel(){
 const v=useV(),w=v.s.weights
 return <>
  <LoadoutPanel/>
  <Section name="Estimated weight" icon={Scale}>
    <div className="partWeights"><Totals w={w}/></div>
    <Button kind="primary" onClick={()=>v.setModal('weights')}>View breakdown</Button>
    <Hint>Pedals are included by default. The active loadout sets the bike total. Rider and unweighed contents are excluded.</Hint>
  </Section>
  <Section name="Frame details">
   <Stat label="Tube stock" n={fmt(v.m.frameMass,0)} u="g"/>
   <Stat label="After modeled cuts" n={fmt(w.cutTubes,0)} u="g"/>
   <Stat label="Frame with finish" n={fmt(w.frame,0)} u="g"/>
   <Hint warning={!!w.held.length}>{w.held.length?'Using uncut estimates for '+w.held.join(', ')+'.':'Frame includes dropouts, fittings, joining material and finish. Enter weights from a scale to refine the estimate.'}</Hint>
  </Section>
  <Section name="Static load estimate">
   <Stat label="Bike mass in Fit" n={v.g.bikeMass} d={2} u="kg"/>
   <Button onClick={()=>v.geo({bikeMass:Number((w.complete/1000).toFixed(3))})}>Use complete weight in Fit</Button>
   <Hint>Copies the current total once. Changing parts leaves that value alone.</Hint>
  </Section>
 </>
}
function Line({row,locked=false}:{row:WeightItem,locked?:boolean}){
 const v=useV()
 const apply=(grams:number|null)=>v.patch({weights:{[row.key]:grams}})
 const label=row.entered?'Entered':row.basis
 const note=row.entered?'Auto '+compact(row.auto,1)+' g · '+row.note:row.note
 const src=row.source&&references[row.source]
 return <div className={'weightRow'+(locked?' ignored':'')} data-weight-key={row.key}>
   <div className="weightName"><b>{row.label}</b><small title={note}>{note}</small></div>
   {src?<button className={'weightBasis '+label} title={src.title+' · '+src.note} onClick={()=>rpc('openReference',{key:row.source}).catch(v.problem)}>{label}<ExternalLink size={11}/></button>:<span className={'weightBasis '+label}>{label}</span>}
   <NumberBox label={row.label+' weight'} v={row.grams} unit="g" digits={1} min={0} max={100000} disabled={locked||row.key==='contents'} set={apply}/>
   {row.entered&&!locked&&<IconButton icon={RotateCcw} title={'Restore '+row.label} onClick={()=>apply(null)} size={15}/>}
 </div>
}
export function Weights(){
 const v=useV(),{s,doc}=v,w=s.weights
 const [view,select]=useState('Frame'),[text,search]=useState('')
 const groups=weightGroups(w),filter=text.trim().toLowerCase()
 const chosen=groups.filter(r=>filter||r.name===view||view==='Frame'&&r.frame)
 const entered=Object.keys(doc.design.weights||{})
 const go=(name:string)=>{search('');select(name)}
 const match=(r:WeightItem)=>[r.label,r.note,r.group,r.entered?'Entered':r.basis].join(' ').toLowerCase().includes(filter)
 const report=(job:string)=>{v.setSub(job);v.setModal('export')}
 const restore=(key:string)=>v.patch({weights:{[key]:null}})
 const part=(name:string,grams:number)=>{
   const pct=grams/Math.max(1,w.complete)*100
   return <button key={name} aria-pressed={!filter&&view===name} onClick={()=>go(name)}>
    <span>{name}</span><b>{fmt(grams/1000,2)} kg</b><i><span style={{width:pct+'%'}}/></i>
   </button>
 }
 return <ModalBox units title="Estimated weight" tag={doc.name} extra="weightDialog" wide foot={<>
   <span className="minor">{entered.length?entered.length+' saved '+(entered.length===1?'entry':'entries')+' · ':''}Changes stay with this bike</span>
   <div className="grow"/>
   <Button onClick={()=>v.setModal('weigh')}>Scale log</Button>
   <Button icon={FileSpreadsheet} onClick={()=>report('data|weights')}>CSV</Button>
   <Button icon={Printer} onClick={()=>report('Weights')}>Print / PDF</Button>
   <Button kind="primary" onClick={v.dismiss}>Done</Button>
 </>}>
  <Totals w={w}/>
  <div className="weightDesk">
   <nav className="weightNav scroll" aria-label="Weight groups">
    {part('Frame',w.frame)}
    {groups.filter(g=>!g.frame).map(g=>part(g.name,g.grams))}
    <p>{w.loadout?.mode==='bike'?'Bike only excludes bags and removable loads.':w.loadout?.mode==='empty'?'Empty includes bags and carriers without their contents.':'Packed includes entered contents in bags and carriers.'} Pedals are included by default. Excludes rider and unweighed contents. Enter zero to leave an item out.</p>
   </nav>
   <section className="weightRows">
    <div className="weightFind"><Search size={15}/><input type="search" placeholder="Find a tube or component" aria-label="Find weight item" value={text} onChange={e=>search(e.target.value)}/>{text&&<IconButton title="Clear search" icon={X} onClick={()=>search('')}/>}</div>
    <div className="weightScroll scroll" key={filter?'search':view}>
     {view==='Frame'&&!filter&&<>
      <div className="weightScale">
       <div><strong>Whole frame on scale</strong>
        <p>{w.weighedFrame?'Replaces the '+weightText(w.calculatedFrame)+' estimate below. Restore to use individual items.':'Optional. Enter the frame with finish and dropouts to replace the calculated total.'}</p></div>
       <NumberBox label="Whole frame weight" v={w.frame} min={.1} max={100000} digits={1} unit="g" set={frame=>v.patch({weights:{frame}})}/>
       {w.weighedFrame&&<IconButton title="Restore calculated frame" icon={RotateCcw} onClick={()=>restore('frame')}/>}
      </div>
      {!!w.held.length&&<Hint warning>Uncut estimates for {w.held.join(', ')}. Review the held cuts.</Hint>}
     </>}
     {chosen.map(group=>{
       const rows=group.rows.filter(match)
       if(!rows.length)return null
       const locked=group.frame&&w.weighedFrame
       const sub=rows.reduce((n,r)=>n+r.grams,0)
       return <section key={group.name}>
        <h3><span>{group.name}{locked?' · excluded':''}</span><b>{fmt(sub,1)} g</b></h3>
        {rows.map(r=><Line key={r.key} row={r} locked={locked}/>)}
       </section>
     })}
     {filter&&!w.items.some(match)&&<p>No installed items match this search.</p>}
     {!filter&&view==='Frame'&&<p>Tubes use the selected material, wall transitions, bends and valid notch outlines. Unmodeled ends stay square. Drilled holes and stay reliefs are excluded from the cut calculation.</p>}
     {!filter&&view==='Accessories'&&w.inactive.map(k=><div className="idleWeight" key={k}>Inactive · {k} · {doc.design.weights?.[k]} g <button onClick={()=>restore(k)}>Clear entry</button></div>)}
    </div>
    <div className="weightHelp">Estimates use typical parts. Reference values use a similar build. Your entries stay in place when you switch presets.{w.inactive.length>0&&<button onClick={()=>go('Accessories')}>{w.inactive.length} inactive <ChevronRight size={13}/></button>}</div>
   </section>
  </div>
 </ModalBox>
}
