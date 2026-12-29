import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Bug,HelpCircle,Lightbulb,LockKeyhole,Bot,Check,ChevronLeft,MessageSquarePlus,Inbox,X,LoaderCircle,Flag} from 'lucide-react'
import {rpc,errorText,saveOutput,fromBase64} from '../bridge'
import {useV} from '../studio'
import {Content,Report,Lease,Entry,Index,code,context,defaultNote,place,listLocal,millEnd,openFeedback} from './model'
import {capture,decode,fresh,flatten,pasteImage,Snip,Markup,Picture,ImagePlane} from './Markup'
import {Browser,Details,LiveSharing,Receipt} from './Reports'
import './feedback.css'

type Mode='off'|'capturing'|'snip'|'write'|'review'|'mine'|'detail'
type Confirm={title:string,desc:string,button:string,run:()=>void}
const frame=()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
const labels=['What went wrong?','What was confusing?','What would you change?']
const modes=['Bug','Confusing','Idea']
const initialIndex:Index={items:[],alerts:false,skipped:0,owner:false}
// A dialog blocks the status bar. Reuse its single feedback session and keep
// unfinished numbers focused until capture takes over, just like the shortcut.
export function DialogFeedback(){
 return <button type="button" className="btn dialogFeedback" aria-label="Feedback" title="Feedback · Ctrl+Shift+K"
    aria-keyshortcuts="Control+Shift+K" onMouseDown={e=>e.preventDefault()} onClick={()=>openFeedback()}>
   <MessageSquarePlus size={15}/><span>Feedback</span>
 </button>
}

export function FeedbackButton(){
 const v=useV()
 const button=useRef<HTMLButtonElement>(null),dlg=useRef<HTMLDialogElement>(null),noteRef=useRef<HTMLTextAreaElement>(null)
 const range=useRef<[number,number]|undefined>(undefined)
 const working=useRef(false),generation=useRef(0),returnTo=useRef<HTMLElement|null>(null)
 const [busy,pending]=useState(''),[mode,setMode]=useState<Mode>('off'),[fail,error]=useState(''),[success,tell]=useState('')
 const [index,setIndex]=useState<Index>(initialIndex),[owner,admin]=useState(false),[incoming,setInbox]=useState<Report[]>([])
 const [fields,put]=useState<Content>(()=>defaultNote(v)),[scene,setScene]=useState(()=>context(v))
 const [previous,setPrevious]=useState<Report>(),[selected,select]=useState<string[]>([]),[lease,setLease]=useState<Lease>()
 const [source,setSource]=useState<ImagePlane>(),[photo,picture]=useState<Picture>(),[confirm,ask]=useState<Confirm>()
 const [active,show]=useState<{report:Report,payload?:Content}>(),[edited,mark]=useState(false)
 const [preview,setPreview]=useState<Content>(),[reviewFrom,from]=useState<'write'|'detail'>('write')
 const [previousPhoto,retaking]=useState(false),[showExpected,expand]=useState(false)
 // Sending and sharing are separate actions. Only a confirmed send copies
 // the review choice into the payload. A retry must reuse the sealed choice.
 const [consent,allow]=useState(true)
 const draftChoices=useRef(new Map<string,boolean>())
 const remember=(id:string,ai:boolean)=>{draftChoices.current.set(id,ai)}
 const choice=(entry:Entry)=>entry.report.pending||entry.report.sent||entry.report.imported?entry.payload.ai:(draftChoices.current.get(entry.report.id)??entry.report.ai)
 const count=index.items.filter(i=>i.unread).length
 const live=mode!=='off'&&mode!=='capturing'
 const loaded=owner?incoming:index.items
 const clear=()=>{error('');tell('');ask(undefined)}
 const patch=(change:Partial<Content>)=>{put(p=>({...p,...change}));mark(true);clear()}
 const alert=(msg:string)=>{error(msg);tell('')}
 const task=async(label:string,run:()=>Promise<void>)=>{
  if(working.current)return
  working.current=true;pending(label);clear()
  try{await run()}catch(err){alert(errorText(err))}finally{working.current=false;pending('')}
 }
 const wipe=()=>{setSource(undefined);picture(undefined);show(undefined);setPrevious(undefined);setPreview(undefined);put(defaultNote(v));mark(false);expand(false);allow(true);select([]);setInbox([]);admin(false);retaking(false);clear()}
 const done=()=>{
   generation.current++;setMode('off');wipe()
   const target=returnTo.current
   const caret=range.current
   requestAnimationFrame(()=>{
    if(!target?.isConnected)return
    target.focus({preventScroll:true})
    if(caret&&(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement)&&target.selectionStart!==null)target.setSelectionRange(...caret)
   })
 }
 const protect=(next:()=>void)=>{
   if(working.current)return
   if(edited&&['write','review','snip'].includes(mode))ask({title:'Discard this unsaved note?',desc:'Your drawing and any saved feedback stay unchanged.',button:'Discard note',run:()=>{ask(undefined);next()}})
   else next()
 }
 const refresh=async(which=owner)=>{
   const saved=await listLocal();setIndex(saved)
   if(which&&saved.owner){
     const inbox=await rpc<{items:Report[],cloud?:boolean}>('feedbackInbox')
     setInbox(inbox.items)
     setIndex(s=>({...s,cloud:inbox.cloud}))
   }
   if(!saved.owner)admin(false)
   return saved
 }
 const browse=async(which:boolean)=>{
   wipe();setMode('mine');admin(which);await refresh(which)
 }
 const openList=(which=false)=>void task('Opening feedback',()=>browse(which))
 const take=async(again=false)=>{
   if(working.current)return
   const key=++generation.current
   if(!again){wipe();const sample=context(v);put(defaultNote(v));setScene(sample)}
   retaking(again);clear();setMode('capturing')
   try{
     if(again)await frame()
     const image=await capture()
     if(generation.current!==key)return
     setSource(image);setMode('snip')
   }catch(e){
     if(generation.current!==key)return
     setMode('write');alert('Couldn’t capture this view. Paste a snip with Ctrl+V or leave a text note.')
   }
 }
 const start=(inbox:boolean)=>{
   if(mode!=='off'||working.current)return
   returnTo.current=document.activeElement instanceof HTMLElement?document.activeElement:null
   const el=returnTo.current
   range.current=(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)&&el.selectionStart!==null&&el.selectionEnd!==null?[el.selectionStart,el.selectionEnd]:undefined
   if(inbox){generation.current++;openList(false)}else void take()
 }
 const changeEnd=(end:string)=>{
   setScene(s=>({...s,end}))
   put(p=>p.context?{...p,context:{...p.context,end}}:p)
   mark(true)
 }
 const usePicture=(p?:Picture,clip?:DOMRect)=>{
   if(clip&&scene.area==='Notching'&&v.page==='Notching'&&!v.modal&&document.querySelector('.notching [data-feedback-setup]'))changeEnd(millEnd(clip))
   picture(p);setSource(undefined);setMode('write');mark(t=>t||!!p||previousPhoto);clear()
 }
 const file=(f:File)=>void task('Preparing image',async()=>{const p=await pasteImage(f);usePicture(p)})
 const escape=()=>{
  if(working.current)return
  if(confirm){ask(undefined);return}
  if(mode==='snip'&&previousPhoto){setSource(undefined);setMode('write');return}
  if(mode==='review'){
    if(reviewFrom==='detail'&&previous&&preview&&!previous.pending&&!previous.imported&&!previous.sent&&previous.ai!==consent){
      void task('Saving review choice',async()=>{
        await save(preview)
        await refresh(false)
        setMode('detail');clear()
        tell('Review choice saved on this PC. No report was sent.')
      })
      return
    }
    setMode(reviewFrom);clear();return
  }
  protect(done)
 }
 const save=async(payload:Content)=>{
  const next=await rpc<Entry>('feedbackSave',{id:previous?.id,rev:previous?.rev,payload,review:consent})
  remember(next.report.id,consent)
  if(previous)setLease(undefined)
  setPrevious(next.report);mark(false);show(next);return next
 }
 const prepare=():Content=>{
  const {sender,...content}=fields
  return {...content,...(sender?.trim()?{sender:sender.trim()}:{}),note:fields.note.trim(),expected:fields.expected.trim(),image:photo?flatten(photo):null}
 }
 const saveLocal=()=>void task('Saving note',async()=>{
   await save(prepare());await refresh(false);picture(undefined);put(defaultNote(v));setMode('detail')
   tell('Saved on this PC. No report was sent.')
 })
 const review=()=>{
  if(!fields.note.trim())return
  try{clear();setPreview(prepare());from('write');setMode('review')}catch(e){alert(errorText(e))}
 }
 const reviewExisting=(entry:Entry)=>{clear();setPrevious(entry.report);setPreview(entry.payload);allow(choice(entry));from('detail');setMode('review')}
 const send=()=>void task('Delivering privately',async()=>{
   if(!preview)return
   let row=previous
   if(!row?.pending){
    const next=await save({...preview,ai:consent})
    row=next.report
   }
   let sent:Entry
   try{
    sent=await rpc<Entry>('feedbackSend',{id:row.id,rev:row.rev,confirmed:true})
   }catch(err){
    const held=await rpc<Entry>('feedbackRead',{id:row.id})
    show(held);setPrevious(held.report);setMode('detail');setLease(undefined)
    picture(undefined);put(defaultNote(v));setPreview(undefined);await refresh(false)
    throw err
   }
   draftChoices.current.delete(sent.report.id)
   setLease(undefined);show(sent);picture(undefined);put(defaultNote(v));setPreview(undefined);setPrevious(undefined)
   setMode('detail');await refresh(false)
   tell('Received privately · '+code(sent.report.id)+'. Keep this receipt to follow the fix.')
 })
 const inspect=async(r:Report)=>{
   clear();mark(false)
   if(owner&&r.removed){show({report:r});setMode('detail');return}
   const pick=await rpc<Entry>(owner?'feedbackInspect':'feedbackRead',{id:r.id})
   show(pick);setMode('detail')
   if(!owner)setIndex(s=>({...s,items:s.items.map(t=>t.id===r.id?pick.report:t)}))
 }
 const edit=()=>void task('Opening the note',async()=>{
  if(!active?.payload)return
  const p=active.payload
  picture(p.image?fresh(await decode(p.image)):undefined)
  setPrevious(active.report);put({...p,image:null});setScene(p.context??context(v));mark(false);allow(choice({report:active.report,payload:p}))
  expand(!!p.expected);setMode('write')
 })
 const stop=async()=>{await rpc('feedbackUnshare');setLease(undefined)}
 const offer=(ids:string[])=>ask({title:'Share selected feedback with AI?',desc:'For 30 minutes, local MCP clients can read '+ids.length+' selected report'+(ids.length===1?'':'s')+' and approved pictures. An AI provider may receive what it reads. Bike sharing is separate.',button:'Share selected',run:()=>void task('Preparing AI review',async()=>{
   const grant=await rpc<Lease>('feedbackShare',{owner,ids})
   setLease(grant);select([]);tell('Ready for review. Copy the prompt into a new chat with Velodraft connected.')
 })})
 const archive=(ids:string[])=>void task('Preparing report ZIP',async()=>{
   const reply=await rpc<{base64:string}>('feedbackExport',{owner,ids})
   const path=await saveOutput(ids.length===1?'Feedback '+code(ids[0]):'Selected feedback','zip',fromBase64(reply.base64))
   if(path)tell('Exported the notes and their final images. Keep the ZIP private.')
 })
 const sync=(ids:string[])=>ask({title:'Sync the private GitHub tracker?',desc:'Sync '+ids.length+' reference'+(ids.length===1?'':'s')+' to RedOctober357/velodraft-feedback with screen, category, priority, review permission, version and status. Notes and images stay in the inbox.',button:'Sync GitHub',run:()=>void task('Syncing private issues',async()=>{
   await rpc('feedbackSync',{confirmed:true,ids})
   select([])
   const rows=(await rpc<{items:Report[]}>('feedbackInbox')).items;setInbox(rows)
   if(active){const r=rows.find(r=>r.id===active.report.id);if(r)show({...active,report:r})}
   tell('Private tracker updated for '+ids.length+' report'+(ids.length===1?'':'s')+'.')
 })})
 const remote=(action:string)=>{
   if(!active)return
   const {id,rev}=active.report
   const act=()=>void task('Updating receipt',async()=>{
     if(owner){
      const report=await rpc<Report>('feedbackErase',{id,rev,confirmed:true})
      show({report})
     }else show(await rpc<Entry>('feedbackRemote',{id,action,confirmed:true}))
     if(action==='remove')setLease(undefined)
     await refresh()
     tell(action==='remove'?'Hosted content removed.':action==='reopen'?'Reopened for the maintainer.':'Status checked.')
   })
   if(action==='status')act()
   else if(action==='reopen')ask({title:'Reopen this report?',desc:'The maintainer will see it again. Use this when the problem persists after an update.',button:'Reopen report',run:act})
   else ask({title:'Remove the hosted note and image?',desc:'The hosted name, note and image will be removed. The receipt and tracking information will remain. This cannot be undone. Local copies and earlier exports are separate.',button:'Remove hosted content',run:act})
 }
 const remove=()=>{
  if(!active)return
  const r=active.report
  ask({title:'Delete this local copy?',desc:r.sent||r.pending?'This also deletes your private receipt. To remove hosted content, do that first. You cannot check the status without the receipt.':'This permanently removes the saved note and its image from this PC.',button:'Delete local copy',run:()=>void task('Removing note',async()=>{
    await rpc('feedbackDelete',{id:r.id,rev:r.rev,confirmed:true});setLease(undefined);await browse(false)
  })})
 }
 const change=(state:string,release:string,duplicate:string)=>void task('Saving status',async()=>{
  if(!active)return
  const report=await rpc<Report>('feedbackResolve',{id:active.report.id,rev:active.report.rev,state,release,duplicate})
  show({...active,report});setInbox(items=>items.map(r=>r.id===report.id?report:r))
  tell(report.trackerPending?'Status saved. The private GitHub update is queued.':'Status saved. The builder can now check this receipt.')
 })
 const check=()=>void task('Checking reports',async()=>{
  if(owner){await refresh(true);tell('Inbox refreshed.');return}
  let n=0
  try{
   for(const r of index.items.filter(r=>r.sent&&!r.removed)){await rpc('feedbackRemote',{id:r.id,action:'status'});n++}
  }finally{await refresh(false)}
  tell(n?'Checked '+n+' receipt'+(n===1?'':'s')+'.':'No active receipts yet.')
 })
 useEffect(()=>{
  if(v.state.diagnostic||v.state.test)return
  let mounted=true
  rpc<Index>('feedbackList').then(async saved=>{
   if(!saved?.items||!mounted)return
   setIndex(saved)
   if(saved.alerts){
    const active=saved.items.filter(r=>r.sent&&!r.removed&&!['Released','Closed'].includes(r.state))
    const start=active.length>24?(Math.floor(Date.now()/86400000)*24)%active.length:0
    let count=0
    for(const r of [...active.slice(start),...active.slice(0,start)].slice(0,24)){
     if(!mounted||working.current||generation.current>0)break
     const latest=await rpc<Report|null>('feedbackPoll',{id:r.id}).catch(()=>null)
     if(!mounted||!latest)break
     if(latest.unread)count++
     setIndex(s=>({...s,items:s.items.map(q=>q.id===latest.id&&q.rev<=latest.rev?latest:q)}))
    }
    if(count&&mounted)v.say('Feedback · '+count+' status update'+(count>1?'s':'')+'. Open My feedback to review.','info')
   }
  }).catch(()=>{})
  return ()=>{mounted=false}
 },[])
 useEffect(()=>{
  if(!lease)return
  const id=setTimeout(()=>{setLease(undefined);void rpc('feedbackUnshare').catch(()=>{})},Math.max(0,lease.expires-Date.now()))
  return()=>clearTimeout(id)
 },[lease])
 useLayoutEffect(()=>{
  if(!live)return
  const d=dlg.current
  // Opening feedback should never commit a partially typed dimension. Suppress
  // only the original input's React focusout while the top layer takes focus.
  const keep=(e:FocusEvent)=>{if(e.target===returnTo.current)e.stopImmediatePropagation()}
  window.addEventListener('focusout',keep,true)
  try{if(d&&!d.open)d.showModal()}finally{window.removeEventListener('focusout',keep,true)}
  return()=>{d?.close()}
 },[live])
 useLayoutEffect(()=>{
  if(mode==='write'&&!confirm)noteRef.current?.focus({preventScroll:true})
  else if(live)dlg.current?.focus({preventScroll:true})
 },[mode,confirm])
 useLayoutEffect(()=>{
  const request=(e:Event)=>start((e as CustomEvent).detail==='inbox')
  const key=(e:KeyboardEvent)=>{
   if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='k'){
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)start(false);return
   }
   if(mode==='off')return
   if(mode==='capturing'&&e.key!=='Escape'){e.preventDefault();e.stopImmediatePropagation();return}
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();escape();return}
   if(e.ctrlKey&&e.key==='Enter'&&mode==='write'&&!confirm&&fields.note.trim()){e.preventDefault();e.stopImmediatePropagation();saveLocal();return}
   if((e.ctrlKey||e.metaKey)&&['s','p','k','o','n'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation()}
  }
  const paste=(e:ClipboardEvent)=>{
   if(!['snip','write'].includes(mode)||confirm)return
   const f=e.clipboardData?.files[0];if(!f)return
   e.preventDefault();e.stopImmediatePropagation();file(f)
  }
  const drop=(e:Event)=>{if(mode!=='off')e.stopImmediatePropagation()}
  const close=(e:Event)=>{if(mode!=='off'){e.stopImmediatePropagation();escape()}}
  window.addEventListener('vd:feedback',request);window.addEventListener('keydown',key,true);window.addEventListener('paste',paste,true);window.addEventListener('vd:close',close,true);window.addEventListener('vd:drop',drop,true)
  return()=>{window.removeEventListener('vd:feedback',request);window.removeEventListener('keydown',key,true);window.removeEventListener('paste',paste,true);window.removeEventListener('vd:close',close,true);window.removeEventListener('vd:drop',drop,true)}
 })
 const head=mode==='write'?'Leave feedback':mode==='review'?'Review private report':mode==='detail'?'Report details':owner?'Maintainer inbox':'My feedback'
 const host=button.current?.closest('main')
 return <>
  <button className="fbTrigger" ref={button} onMouseDown={e=>e.preventDefault()} title="Feedback · Ctrl+Shift+K" aria-keyshortcuts="Control+Shift+K" onClick={()=>start(!!count||!!lease)}>
   <MessageSquarePlus size={15}/>Feedback{count>0&&<b>{count}</b>}{lease&&<span><Bot size={12}/>{lease.ids.length}</span>}
  </button>
  {live&&host&&createPortal(<dialog className={'fbModal fb-'+(confirm?'confirm':mode)} ref={dlg} aria-label={mode==='snip'?'Capture feedback':head} onCancel={e=>{e.preventDefault();escape()}} onKeyDown={e=>e.stopPropagation()}>
   {mode==='snip'&&source&&!confirm?<Snip source={source} apply={usePicture} close={escape} newNote={!previousPhoto} openList={()=>openList()} onError={s=>{setMode('write');alert(s)}}/>:
   confirm?<div className="fbConfirm"><h2>{confirm.title}</h2><p>{confirm.desc}</p><div className="fbActions"><button className="fbBtn" onClick={()=>ask(undefined)}>Cancel</button><button className="fbBtn primary" onClick={confirm.run}>{confirm.button}</button></div></div>:
   <>
    <div className="fbHead"><div className="fbLogo"><MessageSquarePlus size={18}/></div><h2>{head}</h2><span className="grow"/>
     {mode==='write'&&<button className="fbLink" onClick={()=>protect(()=>openList(false))}><Inbox size={15}/>My feedback</button>}
     <button className="fbClose" aria-label="Close feedback" onClick={escape}><X size={18}/></button>
    </div>
    {lease&&<LiveSharing lease={lease} stop={()=>void task('Ending AI review',stop)}/>}
    {fail&&<div role="alert" className="fbWarn">{fail}</div>}{success&&<div role="status" className="fbGood"><Check size={15}/>{success}</div>}
    <div className="fbContent" inert={!!busy}>
     {mode==='write'&&<>
      <div className="fbBody fbCompose">
       <Markup photo={photo} change={usePicture} retake={()=>void take(true)} file={file}/>
       <div className="fbKinds" role="group" aria-label="Type of feedback">{[Bug,HelpCircle,Lightbulb].map((Icon,i)=><button key={i} className="fbBtn" aria-pressed={fields.kind===modes[i]} onClick={()=>patch({kind:modes[i]})}><Icon size={15}/>{modes[i]}</button>)}</div>
       <label className="fbField"><span>{labels[modes.indexOf(fields.kind)]}</span>
        <textarea maxLength={2000} rows={3} placeholder="Describe what you noticed…" value={fields.note} ref={noteRef} onChange={e=>patch({note:e.target.value})}/>
       </label>
       {!showExpected?<button className="fbLink" onClick={()=>expand(true)}>+ Add expected result</button>:<label className="fbField">Expected result <textarea rows={2} maxLength={1000} value={fields.expected} onChange={e=>patch({expected:e.target.value})}/></label>}
       <label className="fbField fbSender">
        <span>Name or alias <small>Optional</small></span>
        <input type="text" maxLength={64} autoComplete="off" spellCheck={false} placeholder="Leave blank to stay anonymous" value={fields.sender??''} onChange={e=>patch({sender:e.target.value})}/>
       </label>
       <label className="fbCheck"><input type="checkbox" checked={fields.priority} onChange={e=>patch({priority:e.target.checked})}/><Flag size={14}/>Could affect a cut, setup or printed dimension</label>
       <div className="fbRow fbContext">
        <label className="fbCheck"><input type="checkbox" checked={!!fields.context} onChange={e=>patch({context:e.target.checked?scene:null})}/><span>Include screen details <small>· {place(scene.area==='Notching'?{...scene,end:''}:scene)}</small></span></label>
        {fields.context&&scene.area==='Notching'&&<select aria-label="Reported tube end" value={scene.end} onChange={e=>changeEnd(e.target.value)}><option value="">Both / unsure</option><option value="A">End A</option><option value="B">End B</option></select>}
       </div>
      </div>
      <div className="fbActions"><span className="fbHint">Ctrl+Enter saves locally</span><span className="grow"/>
       <button className="fbBtn primary" disabled={!fields.note.trim()} onClick={saveLocal}>Save on this PC</button>
       <button className="fbBtn" disabled={!fields.note.trim()} onClick={review}>Review &amp; send privately</button>
      </div>
     </>}
     {mode==='review'&&preview&&<>
      <div className="fbBody fbCompose">
       <Details content={preview} toggleContext={reviewFrom==='write'&&!previous?.pending?on=>{
         const context=on?scene:null
         patch({context});setPreview({...preview,context})
       }:undefined}/>
       <div className="fbPrivacy">
        <strong><LockKeyhole size={15}/>Private report to the Velodraft maintainer</strong>
        <p>Check the note and image for names and private dimensions. No bike file or raw log is attached. A private GitHub issue automatically tracks the receipt, version, screen, type, priority, AI permission and progress. Your name, note and picture stay out of GitHub.</p>
        <p>The hosted report is available for up to 90 days. You can remove them earlier from My feedback. A receipt stays on this PC.</p>
       </div>
      </div>
      <div className="fbPermission">
       <label className="fbCheck"><input type="checkbox" aria-describedby="fb-review-scope" checked={consent} disabled={previous?.pending} onChange={e=>{
        allow(e.target.checked)
        if(previous)remember(previous.id,e.target.checked)
       }}/>Allow the maintainer to review this report with AI</label>
       <div id="fb-review-scope" className="fbHint" aria-live="polite">
        {consent?'An AI provider may receive your note, any included screen details and the final image.':'Only a human may review this report.'}
        {previous?.pending?' Retrying keeps your original choice.':consent?' Uncheck for human review only.':''}
       </div>
      </div>
      <div className="fbActions"><button className="fbBtn" onClick={escape}><ChevronLeft size={14}/>Back</button><span className="grow"/>
       <button className="fbBtn primary" onClick={send}><LockKeyhole size={15}/>{previous?.pending?'Retry delivery':consent?'Send privately · AI allowed':'Send privately · Human only'}</button>
      </div>
     </>}
     {mode==='mine'&&<Browser key={String(owner)} index={index} reports={loaded} owner={owner} selected={selected}
       change={openList} refresh={check} toggle={id=>select(q=>q.includes(id)?q.filter(x=>x!==id):[...q,id])} clear={()=>select([])}
       share={offer} sync={sync} exportNotes={archive} inspect={r=>void task('Opening report',()=>inspect(r))}
       add={()=>void take()} importNote={()=>void task('Opening ZIP',async()=>{const data=await rpc<Entry|null>('feedbackImport');if(data){show(data);setMode('detail');await refresh(false)}})}
       alerts={on=>void task('Saving preference',async()=>{
        setIndex(s=>({...s,alerts:on}))
        try{await rpc('feedbackAlerts',{on})}catch(e){setIndex(s=>({...s,alerts:!on}));throw e}
       })}/>}
     {mode==='detail'&&active&&<Receipt key={active.report.id+'-'+active.report.rev} row={active.report} payload={active.payload} owner={owner} all={loaded}
       openIssue={issue=>void task('Opening private issue',async()=>{await rpc('feedbackIssue',{issue})})}
       back={()=>openList(owner)} edit={edit} send={()=>reviewExisting(active as Entry)} remove={remove} remote={remote}
       share={()=>offer([active.report.id])} download={()=>archive([active.report.id])} sync={()=>sync([active.report.id])} change={change} updates={v.modal?undefined:()=>{done();v.setModal('updates')}}/>}
    </div>
   </>}
   {busy&&<div className="fbBusy" role="status"><LoaderCircle size={17}/>{busy}…</div>}
  </dialog>,host)}
 </>
}
