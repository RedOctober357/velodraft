import React,{useEffect,useMemo,useState} from 'react'
import {ClipboardCheck,Copy,LockKeyhole,ShieldCheck} from 'lucide-react'
import {Button,Section,Hint} from './Controls'
import {rpc} from './bridge'
import {packetSummary,codes,type PacketSummary,type Selection} from './print/packetChecks'

const tests={
 recorded:'Prior reading on size',missing:'Reading missing',noProfile:'No printer profile',changed:'Page setup changed',different:'Reading off size',unused:''
}
function Panel({preview,go,sharingBike}:{preview:PacketSummary,go:(n:number)=>void,sharingBike:boolean}){
 const [consent,share]=useState<PacketSummary>()
 const [ticket,ready]=useState(''),[error,fail]=useState(''),[copied,note]=useState(false)
 const active=consent===preview
 useEffect(()=>{
    if(consent&&consent!==preview){
       share(undefined);ready('');fail('Preview changed. Share this selection again if needed.')
    }
 },[preview,consent])
 useEffect(()=>{
   if(!active)return
   let live=true,code='',timer:number|undefined
   const revoke=(ticket:string)=>{if(ticket)void rpc('packetStop',{ticket}).catch(()=>{})}
   const problem=()=>{
      if(live){share(undefined);ready('');fail('Checks are offline. Reopen the preview or try sharing again.')}
   }
   rpc<{ticket:string}>('packetShare',{manifest:preview}).then(({ticket})=>{
      if(!live){revoke(ticket);return}
      code=ticket;ready(ticket)
      timer=window.setInterval(()=>{if(live)void rpc('packetRenew',{ticket}).catch(problem)},12000)
   }).catch(problem)
   return ()=>{live=false;window.clearInterval(timer);revoke(code)}
 },[active,preview])
 const copy=async()=>{
   try{
     await navigator.clipboard.writeText('Use Velodraft packet_review with ticket '+ticket+'. Review holds, omitted templates, skipped tiles and print scale. Give page numbers and distinguish preview from output. Leave the design and shop records unchanged.')
     note(true)
   }catch{fail('Select the preview code to copy it. Ask Codex to review that packet.')}
 }
 const {blocks,checks}=preview,n=blocks.at(-1)?.last||0
 const selected=blocks.filter(b=>b.included),count=(v:typeof blocks)=>v.reduce((sum,b)=>sum+b.last-b.first+1,0)
 const size=count(selected.filter(b=>b.scale==='actual'))
 const testsheets=selected.filter(b=>b.scale==='gauge')
 const alert=checks.filter(c=>c.status==='HOLD'||c.status==='Omitted')
 const withheld=blocks.filter(b=>!b.included)
 return <div className="packetCheck" data-testid="packet-check">
  <div className="pcNumbers">
   <div><b>{count(selected)}{withheld.length?' / '+n:''}</b><small>Sheets</small></div>
   <div><b>{size}</b><small>Actual size</small></div>
   <div><b className={alert.length?'pcBad':''}>{checks.length}</b><small>{checks.length===1?'Check':'Checks'}</small></div>
  </div>
  {!!withheld.length&&<Hint warning>{preview.mode==='one'?'One sheet selected. Review the full preview before using it.':(n-count(selected))+' tiles excluded. Output page numbers will change.'}</Hint>}
  {!!checks.length&&<div className="pcRows">
   {checks.map((c,i)=><button type="button" key={i} onClick={()=>go(c.page-1)} title={codes.topics[c.topic]}>
     <span className={['HOLD','Omitted'].includes(c.status)?'pcBad':''}>{c.status}</span>
     <span>{c.part?codes.parts[c.part]+(c.end?' · '+c.end:''):codes.topics[c.topic]}</span><b>p. {c.page}</b>
   </button>)}
  </div>}
  {size>0&&!testsheets.length&&<Hint warning>Print a separate 100 mm check for this selection.</Hint>}
  {(['portrait','landscape'] as const).map(d=>preview[d]==='unused'?null:<div key={d} className="pcTest">
   <span>{d==='portrait'?'Portrait':'Landscape'}</span><b className={preview[d]==='recorded'?'':'pcBad'}>{tests[preview[d]]}</b></div>)}
  {testsheets.map(b=><button key={b.first} className="pcJump" type="button" onClick={()=>go(b.first-1)}>Check {b.orientation} · p. {b.first}</button>)}
  {(!!size||!!testsheets.length)&&<small>Measure both axes on this print.</small>}
  <div className="pcPrivacy">
   <b><LockKeyhole size={13}/>{active&&ticket?'Sharing checks with AI':'Local preview'}</b>
   <small>Share page ranges, part and end codes, check categories and scale status. Names, drawings, notes and prices stay out of this report.</small>
   {sharingBike&&<small>Sharing the open bike is also on. Manage it separately in AI access.</small>}
   {active&&<div className="pcTicket" role="status">{ticket?<><b>Ask Codex to review this packet</b><code>{ticket}</code>
     <button type="button" className="pcJump" onClick={()=>void copy()}><Copy size={12}/>{copied?'Request copied':'Copy request'}</button></>:'Sharing…'}</div>}
   <Button icon={active?LockKeyhole:ShieldCheck} onClick={()=>{share(active?undefined:preview);ready('');fail('');note(false)}}>{active?'Stop sharing checks':'Share checks with AI'}</Button>
   <small>Sharing stops when you close this panel or change the selection.</small>
   {error&&<small role="status">{error}</small>}
  </div>
 </div>
}
export function PacketCheck({go,sharingBike,...selection}:Selection&{go:(i:number)=>void,sharingBike:boolean}){
 const {pages,scope,print,printers,one,skip}=selection
 const skipKey=[...skip].join(',')
 const preview=useMemo(()=>{
   if(!pages[0]?.checks)return
   try{return packetSummary(selection)}catch{return}
 },[pages,scope,print,printers,one,skipKey])
 if(!preview)return null
 return <Section name="Packet check" icon={ClipboardCheck} open={false}>
    <Panel preview={preview} go={go} sharingBike={sharingBike}/>
 </Section>
}
