import React,{useEffect,useRef,useState} from 'react'
import {Archive,ArrowDownToLine,CheckCircle2,Download,ExternalLink,FileArchive,FolderOpen,RefreshCw,RotateCw,Save,ShieldCheck,TriangleAlert} from 'lucide-react'
import {Button,Hint,ModalBox,Switch} from './Controls'
import {useV} from './studio'
import {errorText,rpc} from './bridge'
import './updates.css'

type Phase='idle'|'checking'|'current'|'available'|'downloading'|'verifying'|'testing'|'ready'|'error'|'canceling'
type Status={state:Phase,changes?:string[],version?:string,size?:number,bytes:number,message?:string,files?:number,backup?:string,channel?:string}
const titles:Record<Phase,string>={
 idle:'Check for a new version',checking:'Checking GitHub releases…',current:'You’re up to date',available:'Update available',
 downloading:'Downloading Velodraft…',verifying:'Checking the signed package…',testing:'Testing the new app…',
 ready:'Ready to install',error:'Update paused',canceling:'Canceling update…'
}
const size=(bytes:number)=>(bytes/1048576).toFixed(1)+' MB'
const working=(step:Phase)=>['checking','downloading','verifying','testing','canceling'].includes(step)
// The desktop validates the channel and release. Observe its metadata once
// per launch. Opening App updates manually takes over any pending check.
export function useStartupUpdate(){
 const v=useV(),latest=useRef(v),visited=useRef(false)
 const [offer,setOffer]=useState<Status>()
 latest.current=v
 const open=v.modal==='updates'
 useEffect(()=>{
   if(open){visited.current=true;return}
   setOffer(undefined)
   const {state,prefs}=latest.current
   if(visited.current||state.test||state.diagnostic||state.updated||prefs.checkUpdates===false)return
   let stopped=false,timer=0,lastInput=performance.now(),pointerDown=false
   let retry=false,reconnected=false,waiting=false
   const activity=(e:Event)=>{
     lastInput=performance.now()
     if(e.type==='pointerdown')pointerDown=true
     if(['pointercancel','pointerup','blur'].includes(e.type))pointerDown=false
   }
   const events=['keydown','pointerdown','pointerup','pointercancel','blur','wheel']
   const finish=()=>{
     stopped=true
     window.clearTimeout(timer)
     window.removeEventListener('online',online)
     events.forEach(name=>window.removeEventListener(name,activity,true))
   }
   const taken=()=>stopped||visited.current||latest.current.modal==='updates'||latest.current.prefs.checkUpdates===false
   const prompt=(info:Status)=>{
     if(taken())return finish()
     const s=latest.current
     // Only visible, interactive overlays should hold up the announcement.
     const blocked=Array.from(document.querySelectorAll('dialog[open], [role="dialog"], [role="menu"]'))
       .some(el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
     if(s.page==='Frame Bags'||s.modal||s.busy||s.proposal||s.playing||document.hidden||pointerDown||blocked||performance.now()-lastInput<850||
        document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')){
       timer=window.setTimeout(()=>prompt(info),400)
       return
     }
     finish()
     setOffer(info)
     s.setModal('updates')
   }
   // Windows can bring the editor up before Wi-Fi. Retry only once, on
   // reconnect, even if the network returned while the first request ran.
   const online=()=>{
     reconnected=true
     if(waiting&&!retry){
       retry=true
       timer=window.setTimeout(()=>void observe(true),500)
     }
   }
   const failed=()=>{
     if(taken()||retry)return finish()
     waiting=true
     if(reconnected)online()
   }
   const observe=async(first:boolean)=>{
     if(taken())return finish()
     try{
       const info=await rpc<Status>(first?'updateCheck':'updateStatus')
       if(taken())return finish()
       if(info.state==='checking')timer=window.setTimeout(()=>void observe(false),500)
       else if(info.state==='available'&&info.version)prompt(info)
       else if(info.state==='error')failed()
       else finish()
     }catch{failed()} // Errors stay quiet at startup and are visible in Settings.
   }
   events.forEach(name=>window.addEventListener(name,activity,true))
   window.addEventListener('online',online)
   timer=window.setTimeout(()=>void observe(true),500)
   return finish
 },[open])
 return offer
}

function ReleaseChanges({info}:{info:Status}){
 return <section className="updateChanges" aria-label="Release highlights">
   <h3>What’s new in {info.version}</h3>
   {info.changes?.length?<ul tabIndex={0}>{info.changes.map((change,i)=><li key={i}>{change}</li>)}</ul>
     :<p>Open GitHub releases for the full changelog.</p>}
 </section>
}

export function Updates({initial}:{initial?:Status}){
 const v=useV(),[info,set]=useState<Status>(initial??{state:'idle',bytes:0})
 const [pending,wait]=useState(false),[installing,restart]=useState(false)
 const serial=useRef(0)
 // Reopening resumes observation of any work already running in the desktop.
 const request=async(cmd:string)=>{
   const id=++serial.current
   if(cmd!=='updateStatus')wait(true)
   try{
     const next=await rpc<Status>(cmd)
     if(serial.current===id)set(next)
   }catch(e){if(serial.current===id)set(s=>({...s,state:'error',message:errorText(e)}))}
   finally{if(serial.current===id)wait(false)}
 }
 useEffect(()=>{if(!initial)void request('updateStatus');return()=>{++serial.current}},[])
 useEffect(()=>{
   if(pending||!working(info.state))return
   const poll=window.setTimeout(()=>void request('updateStatus'),380)
   return ()=>window.clearTimeout(poll)
 },[info,pending])
 const install=async()=>{
   if(installing||v.dirty||!info.version)return
   restart(true)
   try{await v.installUpdate(info.version)}
   catch(e){restart(false);set({...info,state:'error',message:errorText(e)})}
 }
 const phase=info.state,active=working(phase),ready=phase==='ready',download=phase==='available'
 const done=()=>v.dismiss()
 // Show the offer immediately. After a user request, the standard
 // progress, error and install controls take over.
 const startup=download&&info===initial
 const tag='Windows x64 · '+(info.channel||'Velodraft')
 const releases=<Button icon={ExternalLink} onClick={()=>rpc('openReleases').catch(v.problem)}>GitHub releases</Button>
 const preference=<Switch label="Check for updates at startup" sub="Only release details are requested. You choose when to download." value={v.prefs.checkUpdates!==false} set={checkUpdates=>v.pref({checkUpdates})}/>
 const chooseDownload=<><Button autoFocus={startup} disabled={pending} onClick={done}>Later</Button>
     <Button icon={ArrowDownToLine} kind="primary" disabled={pending} onClick={()=>request('updateDownload')}>Download &amp; verify</Button></>
 if(startup)return <ModalBox title="Velodraft update available" tag={tag} extra="updateDialog updatePrompt" cycleTab
   foot={<>{releases}<div className="grow"/>{chooseDownload}</>}>
   <div className="pad updateSteps">
    <section className="updateNotice" data-phase="available" role="status">
     <div><Download size={22}/></div>
     <div><h3>Velodraft {info.version}</h3>
       <p>Installed {v.state.version}{!!info.size&&' · '+size(info.size)+' download'}</p>
     </div>
    </section>
    <ReleaseChanges info={info}/>
    <div className="updateInfo"><ShieldCheck size={17}/><p>{v.prefs.checkUpdates===false?'Return to Settings → App updates when you’re ready.':'Later reminds you next time you open Velodraft.'} You choose when to restart.</p></div>
    {preference}
   </div>
 </ModalBox>
 const ratio=phase==='downloading'&&info.size?Math.min(1,info.bytes/info.size):undefined
 const details:Record<Phase,string>={
   idle:'Check GitHub for a Windows release or choose a signed ZIP from this PC.',
   checking:'Looking for a newer Windows x64 release on your channel.',
   current:'No newer Windows release is available on this channel.',
   available:'Choose Download & verify to get the update. You can keep working until you choose to restart.',
   downloading:ratio!=null?size(info.bytes)+' of '+size(info.size!)+'  ·  '+Math.round(ratio*100)+'%':'Starting transfer…',
   verifying:'Checking the publisher’s signature, file contents and your existing installation.',
   testing:'Starting a temporary copy with a separate profile. Your bike stays open.',
   ready:'Signature and startup test passed. '+(info.files??0)+' app files will change.',
   canceling:'Waiting for the current step to stop. The installed app is unchanged.',
   error:info.message||'Check the connection and try again.'
 }
 const Icon=ready?ShieldCheck:installing||active?RefreshCw:phase==='current'?CheckCircle2:phase==='error'?TriangleAlert:Download
 const canCheck=!installing&&!active&&!ready&&!download
 return <ModalBox title="App updates" tag={tag} x={!installing} extra="updateDialog" foot={<>
   {!installing&&<Button icon={FolderOpen} onClick={()=>rpc('updateBackups').catch(v.problem)} title={info.backup}>App backups</Button>}
   <div className="grow"/>
   {active&&<Button disabled={pending||phase==='canceling'} onClick={()=>request('updateCancel')}>Cancel</Button>}
   {canCheck&&<Button icon={RefreshCw} kind="primary" disabled={pending} onClick={()=>request('updateCheck')}>{phase==='error'?'Try again':'Check for updates'}</Button>}
   {download&&chooseDownload}
   {ready&&!installing&&<Button disabled={pending} onClick={done}>Later</Button>}
   {ready&&(v.dirty?<Button kind="primary" icon={Save} onClick={()=>v.save()}>Save bike</Button>
     :<Button kind="primary" icon={RotateCw} disabled={installing||pending} onClick={install}>{installing?'Installing…':'Install & restart'}</Button>)}
 </>}>
  <div className="pad updateSteps">
   <div className="updateVersions"><span>Installed <strong>{v.state.version}</strong></span>
     {info.version&&phase!=='error'&&<span>New version <strong>{info.version}</strong>{!!info.size&&' · '+size(info.size)}</span>}
   </div>
   <section className="updateNotice" data-phase={phase} role="status" aria-live="polite">
    <div><Icon size={21}/></div><div>
     <h3>{installing?'Backing up and restarting…':titles[phase]}</h3>
     <p>{installing?'Leave this window open. Velodraft will restart after the files are verified.':details[phase]}</p>
     {(active||installing)&&<progress aria-label="Update progress" value={installing?undefined:ratio} max={1}/>}
    </div>
   </section>
   {info.version&&!installing&&(download||ready||phase==='downloading')&&<ReleaseChanges info={info}/>}
   {ready&&!installing&&<>
     {v.dirty?<Hint warning>Save “{v.doc.name}” before restarting. Saving won’t start the installation.</Hint>
      :<p>{v.path?'“'+v.doc.name+'” will reopen after installation.':'After the restart, Velodraft will open the starter bike.'} {v.sharing?'Sharing ends when this window closes. ':''}Restart your AI app to load the new tools.</p>}
     {v.proposal&&<Hint warning>A proposal is waiting for review. Review it before restarting to keep that work.</Hint>}
    </>}
   <div className="updateInfo"><Archive size={17}/><p>Before installing, Velodraft backs up the current app. It leaves your designs, custom parts and shop settings in place. A changed package file stops the update.</p></div>
   {!installing&&preference}
   {!installing&&<div className="updateActions">
     {(canCheck||download)&&<Button icon={FileArchive} disabled={pending} onClick={()=>request('updateLocal')} title="Keep the matching .zip.sig beside the ZIP">Install from ZIP…</Button>}
     {download&&<Button disabled={pending} onClick={()=>request('updateCheck')}>Check again</Button>}
     {ready&&<Button disabled={pending} onClick={()=>request('updateCancel')}>Discard download</Button>}
     {releases}
     {canCheck&&<small>For a local update, keep the Windows ZIP and its matching .zip.sig file together.</small>}
     {active&&<small>Close this panel to keep working. Return to App updates to check progress.</small>}
   </div>}
  </div>
 </ModalBox>
}
