import React,{useState,useEffect} from 'react'
import {ArrowLeft,Check,FileDown,ShieldCheck,TriangleAlert} from 'lucide-react'
import {Button,Hint,ModalBox,Switch} from './Controls'
import {rpc,errorText,saveOutput} from './bridge'
import {compact,fmt} from './math'
import {useV} from './studio'
import {series,Patch} from './types'
import {pdfFile} from './print/pdf'
import {SheetPreview} from './print/svg'
import {swapRows,SwapCheck,swapSheet,swapDrawing,pitchText,gapRows,auditLine,holdLine,wheelLine} from './print/swap'
import {selectedPart} from './partData'
import type {ForkTrial} from './Suspension'

type Wheel='front'|'rear'
export function SwapReview({trial,preset,wheels,back,appearance}:{appearance?:Patch,trial:ForkTrial,preset:string,wheels:Record<Wheel,string>,back:()=>void}){
 const v=useV(),{doc,g,prefs}=v
 const [q,show]=useState<SwapCheck>(),[error,fail]=useState(''),[busy,lock]=useState(false)
 const [renew,set]=useState({front:false,rear:false})
 const id=preset?series('fork').find(x=>x.id===preset)?.title:selectedPart(doc,'fork').label
 const spec=series('fork').find(x=>x.id===preset)?.g
 const direct=spec?.forkMode==='axial'?Math.hypot(spec.forkLength!,spec.rake!):spec?.forkLength
 const fork=(id||'Custom fork')+(Math.abs(trial.ac-(direct??v.m.forkAC))>.0001?' · edited':'')
 const match=(k:Wheel)=>!!wheels[k]&&(series('wheel').find(a=>a.id===wheels[k]) as {bsd?:number} |undefined)?.bsd===g[k==='front'?'frontBsd':'rearBsd']
 useEffect(()=>{
   let live=true
   show(undefined);fail('')
   const choices=Object.fromEntries(Object.entries({...wheels,fork:preset}).filter(([,value])=>value))
   rpc<SwapCheck>('frame_swap',{design:doc.design,...trial,choices,keepFront:match('front')&&!renew.front,keepRear:match('rear')&&!renew.rear})
      .then(r=>{if(live)show(r)}).catch(e=>{if(live)fail(errorText(e))})
   return()=>{live=false}
 // The fork gallery can finish its own preview after this review opens.
 // A parent render with equal dimensions must not reset a ready Apply button.
 },[doc.design,preset,renew,wheels.front,wheels.rear,trial.ac,trial.rake,trial.travel,
    trial.sag,trial.crownDepth,trial.frontDia,trial.rearDia,trial.frontTire,trial.rearTire])
 const save=async()=>{
   if(!q||busy)return
   lock(true)
   try{
     const page=swapSheet({...v.data,shop:prefs.shop,print:prefs.print},q,fork)
     if(await saveOutput(doc.name+' - fork and wheel trial','pdf',await pdfFile([page],doc,'Fork and wheel trial')))v.say('Saved fork and wheel trial.','ok')
   }catch(e){v.problem(e)}finally{lock(false)}
 }
 const apply=async()=>{
   if(!q||busy)return
   lock(true)
   try{const action=v.patch(appearance?{...q.patch,style:appearance.style,g:{...q.patch.g,...appearance.g}}:q.patch);v.dismiss();await action}finally{lock(false)}
 }
 return <ModalBox wide extra="swapDialog" title="Review fork & wheel swap" tag="Fixed frame  /  At rider sag" foot={<>
   <Button icon={ArrowLeft} onClick={back} disabled={busy}>Edit trial</Button>
   <Button icon={FileDown} onClick={save} disabled={!q||busy}>Save comparison PDF</Button>
   <span className="grow"/><Button onClick={v.dismiss} disabled={busy}>Cancel</Button>
   <Button kind="primary" icon={Check} disabled={!q||busy} onClick={apply}>Apply swap</Button>
 </>}>
 {!q?<div className="swapLoad"><Hint warning={!!error}>{error||'Checking tube paths and fit…'}</Hint></div>:
 <div className="swapGrid">
   <section className="swapBike">
     <div className="swapTitle"><strong>{fork}</strong><span>{pitchText(q)}</span></div>
     <SheetPreview sheet={swapDrawing(v.data,q)} className="swapIllustration"/>
     <div className="swapLegend"><b>– – &nbsp; Original</b><b>━ &nbsp; At sag</b><span>Aligned at rear contact</span></div>
     <div className="swapHardware">
       <div><strong>Fork</strong><span>{compact(q.fork.ac)} A–C · {compact(q.fork.rake)} offset</span><span>{compact(q.fork.travel)} travel · {compact(q.fork.sag)} sag</span></div>
       {(['front','rear'] as const).map(k=>{
          const [size,dia,action]=wheelLine(q,k)
          return <div key={k}><strong>{k==='front'?'Front':'Rear'}</strong><span>{size} · {dia}</span>
            {match(k)?<Switch label={'Keep '+k+' rim'} value={!renew[k]} set={n=>set({...renew,[k]:!n})}/>:<span>{action}</span>}
          </div>
       })}
     </div>
     {(!q.kept.front||!q.kept.rear)&&<Hint>New wheel presets replace rim and spoke settings. Confirm the actual rim, drilling and lacing.</Hint>}
     <div className="swapChecked">{q.checks.held.length?<TriangleAlert size={17}/>:<ShieldCheck size={17}/>}
       <div><strong>{holdLine(q)}</strong><span>{auditLine(q)}</span></div>
     </div>
     <p>{q.reframed?'Applies reach and stack, horizontal rear-center, BB drop and saddle height. ':''}Undo restores the entire drawing.</p>
   </section>
   <section className="swapValues">
    <div className="swapTable"><table className="table"><thead><tr><th>Rider sag · mm</th><th>Original</th><th>Trial</th><th>Change</th></tr></thead>
    <tbody>{swapRows(q).map(([label,base,result,delta])=><tr key={label}><td>{label}</td><td>{base}</td><td>{result}</td><td>{delta}</td></tr>)}</tbody></table></div>
    <div className="swapLimits">
     <div className="swapTitle"><strong>Sampled gaps</strong><span>Tire target {compact(g.minGap)} mm</span></div>
     {gapRows(q).map(([name,gap],i)=><div key={name} className={gap===null||gap<(i===3?0:g.minGap)?'swapAttention':''}>
       <span>{name}</span><b>{gap===null?'—':fmt(gap,2)+' mm'}</b></div>)}
    </div>
    {q.issues.length>0&&<details className="swapIssues" open={q.issues.length<=2}><summary>Review {q.issues.length} design {q.issues.length>1?'checks':'check'}</summary>
     {q.issues.map((row,i)=><p key={i}>{row.text}</p>)}</details>}
    <p>Rigid rear end, front wheel straight. Verify the full fork, tire, hub and brake envelopes on the bike.</p>
   </section>
 </div>}
 </ModalBox>
}
