import React,{useEffect,useRef,useState} from 'react'
import {Archive,ArrowDownToLine,CheckCircle2,Download,ExternalLink,FileArchive,FolderOpen,RefreshCw,RotateCw,Save,ShieldCheck,TriangleAlert} from 'lucide-react'
import {Button,Hint,ModalBox} from './Controls'
import {useV} from './studio'
import {errorText,rpc} from './bridge'
import './updates.css'

type Phase='idle'|'checking'|'current'|'available'|'downloading'|'verifying'|'testing'|'ready'|'error'|'canceling'
type Status={state:Phase,version?:string,size?:number,bytes:number,message?:string,files?:number,backup?:string,channel?:string}
const titles:Record<Phase,string>={
 idle:'Check for a new version',checking:'Checking GitHub releases…',current:'You’re up to date',available:'Update available',
 downloading:'Downloading Velodraft…',verifying:'Checking the signed package…',testing:'Testing the new app…',
 ready:'Ready to install',error:'Update paused',canceling:'Canceling update…'
}
const size=(bytes:number)=>(bytes/1048576).toFixed(1)+' MB'
const working=(step:Phase)=>['checking','downloading','verifying','testing','canceling'].includes(step)
export function Updates(){
 const v=useV(),[info,set]=useState<Status>({state:'idle',bytes:0})
 const [pending,wait]=useState(false),[installing,restart]=useState(false)
 const serial=useRef(0)
 // Only a deliberate check or download contacts GitHub. Reopening this
 // dialog resumes observation of any work already running in the desktop.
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
   idle:'Velodraft checks GitHub only when you ask. You choose when to install.',
   checking:'Looking for a newer Windows x64 release on your channel.',
   current:'No newer Windows release is available on this channel.',
   available:'The download runs in the background. You can keep working until you choose to restart.',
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
   {download&&<><Button disabled={pending} onClick={()=>request('updateCancel')}>Later</Button>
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
   {ready&&!installing&&<>
     {v.dirty?<Hint warning>Save “{v.doc.name}” before restarting. Saving won’t start the installation.</Hint>
      :<p>{v.path?'“'+v.doc.name+'” will reopen after installation.':'After the restart, Velodraft will open the starter bike.'} {v.sharing?'Sharing ends when this window closes. ':''}Restart your AI app to load the new tools.</p>}
     {v.proposal&&<Hint warning>A proposal is waiting for review. Review it before restarting to keep that work.</Hint>}
    </>}
   <div className="updateInfo"><Archive size={17}/><p>Before installing, Velodraft backs up the current app. It leaves your designs, custom parts and shop settings in place. A changed package file stops the update.</p></div>
   {!installing&&<div className="updateActions">
     {canCheck&&<Button icon={FileArchive} disabled={pending} onClick={()=>request('updateLocal')} title="Keep the matching .zip.sig beside the ZIP">Install from ZIP…</Button>}
     {ready&&<Button disabled={pending} onClick={()=>request('updateCancel')}>Discard download</Button>}
     <Button icon={ExternalLink} onClick={()=>rpc('openReleases').catch(v.problem)}>GitHub releases</Button>
     {canCheck&&<small>For a local update, keep the Windows ZIP and its matching .zip.sig file together.</small>}
     {active&&<small>Close this panel to keep working. Return to App updates to check progress.</small>}
   </div>}
  </div>
 </ModalBox>
}
