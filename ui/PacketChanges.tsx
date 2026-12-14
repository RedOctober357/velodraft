import React,{useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,History,FileUp,Trash2,Download,Printer,Box,LoaderCircle,ArrowRight,CheckCircle2} from 'lucide-react'
import {Button,Hint,ModalBox,Section,Select,Switch} from './Controls'
import {useV} from './studio'
import {errorText,saveOutput,guideFiles,movingGuide} from './bridge'
import {guideArchive} from './guideKit'
import {readPacketRecord,pdfFile} from './print/pdf'
import {scopeIds} from './print/bench'
import {kitSummary} from './print/guides'
import {PacketProof,PacketRecord,RevisionPlan,revisionPlan,sheetCode} from './print/changes'
import {remembersPackets,enableMemory,clearPackets,recentPackets,rememberPacket} from './packetHistory'
import type {Batch} from './print/book'
import {BookPreview} from './Export'
const label=(rec:PacketRecord)=>rec.name+' · Rev '+rec.revision+' · '+rec.scope+' · '+rec.sheets.length+' pp · '+sheetCode(rec.id)
const n=(qty:number,what:string)=>qty+' '+what+(qty===1?'':'s')

export function PacketChanges({ctx,current,back,original,restore,expected}:{expected?:string,ctx:Batch,current:PacketProof,back:()=>void,original?:PacketRecord,restore:(r:PacketRecord)=>void}){
 const v=useV(),input=useRef<HTMLInputElement>(null)
 const [records,setRecords]=useState(recentPackets)
 const [enabled,setEnabled]=useState(remembersPackets)
 const [forget,confirm]=useState(false)
 const [reference,setRef]=useState<PacketRecord|undefined>(()=>{
   if(original)return original
   if(expected)return records.find(r=>r.id===expected)
   const same=records.filter(r=>r.name===current.record.name)
   return same.find(r=>JSON.stringify(r.layout)===JSON.stringify(current.record.layout))??same[0]
 })
 const [result,setResult]=useState<{from:PacketRecord,to:PacketProof,plan:RevisionPlan}>()
 const [issue,fail]=useState('')
 const [page,move]=useState(0),[busy,work]=useState('')
 const plan=result?.from===reference&&result?.to===current?result.plan:undefined
 const selected=plan?.proof.pages??[]
 const index=Math.min(page,Math.max(0,selected.length-1))
 const record=current.record
 const kit=kitSummary(selected)
 const isHistory=records.some(r=>r.id===reference?.id)
 const choices=reference&&!isHistory?[reference,...records]:records
 const where=useMemo(()=>new Map(selected.flatMap<readonly [string,number]>((p,i)=>p.name==='Bench checklist'?[['list',i] as const]:p.section==='Review before use'?[['checks',i] as const]:[]).reverse()),[selected])
 useEffect(()=>{
   let ok=true
   if(reference)fail('')
   move(0);setResult(undefined)
   if(reference)revisionPlan(ctx,reference,current).then(plan=>{if(ok)setResult({from:reference,to:current,plan})}).catch(e=>{if(ok)fail(errorText(e))})
   return ()=>{ok=false}
 },[ctx,current,reference])
 const open=async(file:File)=>{
   fail('');work('Reading…')
   try{
     if(file.size>48*1024*1024)throw Error('Use an original workshop PDF under 48 MB.')
     const r=await readPacketRecord(new Uint8Array(await file.arrayBuffer()))
     setRef(r)
   }catch(e){setRef(undefined);fail(errorText(e))}
   finally{work('')}
 }
 const save=async(preview=false,bundle=false)=>{
   if(!plan?.updated||busy)return
   work(preview?'Opening…':'Saving…')
   try{
     const saved={...plan.proof.record,at:Date.now()}
     const base=ctx.doc.name+' Rev '+ctx.doc.revision+' Replacements '+sheetCode(saved.id)
     const pdf=await pdfFile(selected,ctx.doc,'Replacement sheets',saved)
     const path=bundle?await saveOutput(base+' and guides','zip',await guideArchive(ctx.doc,selected,pdf,work,guideFiles,movingGuide)):
       await saveOutput(base,'pdf',pdf,preview)
     if(path){
       if(!preview){
         try{rememberPacket(saved);setRecords(recentPackets())}
         catch{v.say('Saved. Use the new PDF to compare next time. This PC could not store a reference.','info');return}
       }
       v.say(preview?'Opened replacement sheets. Select Actual size.':'Saved the replacement list and changed sheets.','ok')
     }
   }catch(e){v.problem(e)}finally{work('')}
 }
 return <ModalBox wide title="Reprint changes" extra="exportmodal" close={back} x={!busy} foot={<>
   <span className="minor">{selected.length?n(plan!.indexes,'list page')+' + '+n(plan!.reprint,'sheet'):''}</span><div className="grow"/>
   <Button onClick={back} disabled={!!busy}>Back to packet</Button>
   {selected.length>0&&<>
     <Button icon={Printer} disabled={!!busy} onClick={()=>save(true)}>Open to print</Button>
     {!!kit.count&&<Button icon={Box} disabled={!!busy} onClick={()=>save(false,true)}>PDF + STLs (.zip)</Button>}
     <Button icon={busy?LoaderCircle:Download} kind="primary" disabled={!!busy} onClick={()=>save()}>{busy||'Save changes PDF'}</Button>
   </>}
 </>}>
   <div className="exportpane">
    <div className="scroll" inert={!!busy}>
     <Button className="packetJump" icon={ArrowLeft} onClick={back}>Packet settings</Button>
     <Section name="Compare two packets">
       <div className="comparePaper"><small>Current · {sheetCode(record.id)}</small><b>{record.name} · Rev {record.revision}</b><small>{record.scope} · {n(record.sheets.length,'sheet')}</small></div>
       {!!choices.length&&<Select label="Previous packet" value={reference?.id||''} set={key=>{fail('');setRef(choices.find(z=>z.id===key))}} options={[['','Select saved packet'],...choices.map(r=>[r.id,label(r)] as const)]}/>}
       {expected&&expected!==reference?.id&&<Hint warning={!!reference}>Compare estimated the earlier packet as {sheetCode(expected)}. {reference?'The selected packet differs. Check its cover code before printing.':'Choose your actual earlier packet or open its PDF.'}</Hint>}
       <input hidden ref={input} aria-label="Choose previous PDF file" type="file" accept=".pdf,application/pdf" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void open(f)}}/>
       <Button icon={FileUp} onClick={()=>input.current?.click()}>Open previous PDF</Button>
       {reference&&<div className="comparePaper"><small>Previous · {sheetCode(reference.id)}</small><b>{reference.name} · Rev {reference.revision}</b>
         <small>{reference.scope} · {n(reference.sheets.length,'sheet')}</small>
         <small>{reference.mode==='full'?'Full PDF':'After updates'} · {new Date(reference.at).toLocaleString()}</small></div>}
       {plan?.differentName&&<Hint warning>The names differ. Replace the full set or select another packet.</Hint>}
       {plan&&reference?.layout&&JSON.stringify(reference.layout)!==JSON.stringify(record.layout)&&<>
          <Hint warning>Different layout. The previous set used {reference.layout.paper} paper and {n(reference.layout.sections.length,'section')}.</Hint>
          {scopeIds(ctx,reference.layout.scope).length?
           <Button onClick={()=>restore(reference)}>Use previous layout</Button>:<small>The selected tube is absent on this bike.</small>}
          <small>Restores sections, order, tube scope, paper, margins and overlap. Your current frame and tooling stay in place.</small>
        </>}
       {plan&&plan.updated&&<>
         <div className="paperStats"><div><strong>{plan.reprint}</strong>Insert</div><div><strong>{plan.kept}</strong>Keep</div><div><strong>{plan.removed}</strong>Remove</div></div>
         <small>Match the old cover code, then check the code on each page you keep. Print whole template sets together. Remove superseded sheets.</small>
         {plan.removed>0&&<Hint warning>Remove the last {n(plan.removed,'page')} from the old set.</Hint>}
         {!!current.pages[0].review?.holds&&<Hint warning>{current.pages[0].review?.summary}. Check each hold before use.</Hint>}
         {kit.count>0&&<small>{n(kit.count,'guide')} in these updates. Choose the ZIP for the matching STL files.</small>}
         <Button icon={History} onClick={()=>move(0)}>Replacement list</Button>
         {where.has('checks')&&<Button onClick={()=>move(where.get('checks')!)}>Review checks</Button>}
         {where.has('list')&&<Button onClick={()=>move(where.get('list')!)}>Bench checklist</Button>}
       </>}
     </Section>
     <Section name="On this PC" open={false}>
       <Switch label="Remember saved packets" value={enabled} set={yes=>{try{enableMemory(yes);setEnabled(yes)}catch(e){v.problem(e)}}}/>
       <small>Stores up to 24 sets of sheet codes, names, revisions, layouts and save times on this PC. Previewing a print does not save a reference.</small>
       {records.length>0&&(!forget?<Button icon={Trash2} onClick={()=>confirm(true)}>Clear local list</Button>:<>
         <small>Remove these references? Your saved files stay on disk.</small>
         <div className="packControls"><Button onClick={()=>confirm(false)}>Cancel</Button><Button kind="danger" onClick={()=>{try{clearPackets();setRecords([]);setRef(undefined);confirm(false)}catch(e){v.problem(e)}}}>Clear list</Button></div>
       </>)}
     </Section>
    </div>
    {selected.length?<BookPreview pages={selected} index={index} move={move} error="" skip={new Set()} setSkip={()=>{}} map={false} toggle={()=>{}} fixed/>:
     <div className="reprintEmpty">
       {issue?<><FileUp/><h3>Choose a packet PDF</h3><p>{issue}</p></>:
         !reference?<><History/><h3>Start with a saved packet</h3><p>Choose an earlier workshop PDF from RC6 or later, or save the current set before making a change. If you used the ZIP, choose Workshop.pdf inside the extracted folder.</p>
         <Button icon={ArrowRight} onClick={back}>Return to Print packet</Button></>:
         !plan?<><LoaderCircle/><h3>Comparing sheet codes…</h3></>:
         <><CheckCircle2/><h3>No sheets changed</h3><p>All {plan.kept} sheet codes match this reference. Choose a different saved packet to compare an earlier revision.</p></>}
     </div>}
   </div>
 </ModalBox>
}