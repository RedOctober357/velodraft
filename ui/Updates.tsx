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
// Observe the desktop's existing updater once per startup. A manual visit
// takes over the check. No background path can download or install a file.
export function StartupUpdates(){
 const v=useV()
 const latest=useRef(v)
 latest.current=v
 const visited=useRef(false)
 if(v.modal==='updates')visited.current=true
 useEffect(()=>{
   const {state,prefs}=latest.current
   if(state.test||state.diagnostic||state.updated||prefs.checkUpdates===false)return
   let stopped=false,timer=0,lastInput=performance.now(),pointerDown=false
   const activity=(e:Event)=>{
     lastInput=performance.now()
     if(e.type==='pointerdown')pointerDown=true
     if(['pointercancel','pointerup','blur'].includes(e.type))pointerDown=false
   }
   const events=['keydown','pointerdown','pointerup','pointercancel','blur','wheel']
   const finish=()=>{
     stopped=true
     window.clearTimeout(timer)
     events.forEach(name=>window.removeEventListener(name,activity,true))
   }
   const taken=()=>stopped||visited.current||latest.current.prefs.checkUpdates===false
   const prompt=()=>{
     if(taken())return finish()
     const s=latest.current
     // A screenshot dialog lives outside the regular modal stack.
     if(s.modal||s.busy||s.proposal||s.playing||document.hidden||pointerDown||performance.now()-lastInput<850||
        document.querySelector('dialog[open], [role="dialog"], [role="menu"]')||
        document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')){
       timer=window.setTimeout(prompt,400)
       return
     }
     finish()
     s.setModal('updates')
   }
   const observe=async(first:boolean)=>{
     if(taken())return finish()
     try{
       const info=await rpc<Status>(first?'updateCheck':'updateStatus')
       if(taken())return finish()
       if(info.state==='checking')timer=window.setTimeout(()=>void observe(false),500)
       else if(info.state==='available'&&info.version)prompt()
       else finish()
     }catch{finish()} // Offline launches stay quiet. App updates shows details on demand.
   }
   events.forEach(name=>window.addEventListener(name,activity,true))
   timer=window.setTimeout(()=>void observe(true),500)
   return finish
 },[])
 return null
}

export function Updates(){
 const v=useV(),[info,set]=useState<Status>({state:'idle',bytes:0})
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
 useEffect(()=>{void request('updateStatus');return()=>{++serial.current}},[])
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
 const done=()=>v.dismiss()
 return <ModalBox title="App updates" tag={'Windows x64 · '+(info.channel||'Velodraft')} x={!installing} extra="updateDialog" foot={<>
   {!installing&&<Button icon={FolderOpen} onClick={()=>rpc('updateBackups').catch(v.problem)} title={info.backup}>App backups</Button>}
   <div className="grow"/>
   {active&&<Button disabled={pending||phase==='canceling'} onClick={()=>request('updateCancel')}>Cancel</Button>}
   {canCheck&&<Button icon={RefreshCw} kind="primary" disabled={pending} onClick={()=>request('updateCheck')}>{phase==='error'?'Try again':'Check for updates'}</Button>}
   {download&&<><Button disabled={pending} onClick={done}>Later</Button>
     <Button icon={ArrowDownToLine} kind="primary" disabled={pending} onClick={()=>request('updateDownload')}>Download &amp; verify</Button></>}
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
   {info.version&&!installing&&(download||ready||phase==='downloading')&&<section className="updateChanges" aria-label="Release highlights">
     <h3>What’s new in {info.version}</h3>
     {info.changes?.length?<ul tabIndex={0}>{info.changes.map((change,i)=><li key={i}>{change}</li>)}</ul>
       :<p>Open GitHub releases for the full changelog.</p>}
   </section>}
   {ready&&!installing&&<>
     {v.dirty?<Hint warning>Save “{v.doc.name}” before restarting. Saving won’t start the installation.</Hint>
      :<p>{v.path?'“'+v.doc.name+'” will reopen after installation.':'After the restart, Velodraft will open the starter bike.'} {v.sharing?'Sharing ends when this window closes. ':''}Restart your AI app to load the new tools.</p>}
     {v.proposal&&<Hint warning>A proposal is waiting for review. Review it before restarting to keep that work.</Hint>}
    </>}
   <div className="updateInfo"><Archive size={17}/><p>Before installing, Velodraft backs up the current app. It leaves your designs, custom parts and shop settings in place. A changed package file stops the update.</p></div>
   {!installing&&<Switch label="Check for updates at startup" sub="Only release details are requested. You choose when to download." value={v.prefs.checkUpdates!==false} set={checkUpdates=>v.pref({checkUpdates})}/>}
   {!installing&&<div className="updateActions">
     {(canCheck||download)&&<Button icon={FileArchive} disabled={pending} onClick={()=>request('updateLocal')} title="Keep the matching .zip.sig beside the ZIP">Install from ZIP…</Button>}
     {download&&<Button disabled={pending} onClick={()=>request('updateCheck')}>Check again</Button>}
     {ready&&<Button disabled={pending} onClick={()=>request('updateCancel')}>Discard download</Button>}
     <Button icon={ExternalLink} onClick={()=>rpc('openReleases').catch(v.problem)}>GitHub releases</Button>
     {canCheck&&<small>For a local update, keep the Windows ZIP and its matching .zip.sig file together.</small>}
     {active&&<small>Close this panel to keep working. Return to App updates to check progress.</small>}
   </div>}
  </div>
 </ModalBox>
}
