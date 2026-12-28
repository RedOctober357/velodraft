// Disposable records for UI tests and guide pictures. No external network.
export function feedbackDesk({page:p,memory}){
 const data={calls:[],local:new Map(),inbox:new Map(),owner:false,alerts:false}
 const put=(db,entry)=>{db.set(entry.report.id,entry);return entry}
 const time=Date.UTC(2026,11,24,17,30)
 const tick=()=>time+data.calls.length*60000
 const row=(id,payload,existing)=>({id,created:existing?.created||tick(),updated:tick(),kind:payload.kind,version:payload.version,
   state:'Local',ai:true,picture:!!payload.image,area:payload.context?.area||'',priority:payload.priority,rev:(existing?.rev||0)+1,sender:payload.sender,preview:payload.note.slice(0,116)})
 const describe=db=>Array.from(db.values(),e=>e.report)
 let serial=0
 const save=({id,rev,payload,review})=>{
   const old=data.local.get(id)?.report
   if(old&&(old.sent||old.pending||rev!==old.rev))throw Error('Reopen the original copy.')
   id??=(++serial).toString().padStart(2,'0')+'a8c6e75d'+'2'.repeat(22)
   return put(data.local,{report:{...row(id,payload,old),ai:review??old?.ai??true},payload})
 }
 data.add=(payload,flags={})=>{
   const e=save({payload})
   Object.assign(e.report,flags)
   return e
 }
 memory.onFeedback=async(cmd,a)=>{
   data.calls.push({cmd,a})
   const local=data.local.get(a.id),foreign=data.inbox.get(a.id)
   switch(cmd){
    case 'feedbackCapture':
      if(data.failCapture)throw Error('Capture unavailable')
      return (await p.screenshot({animations:'disabled'})).toString('base64')
    case 'feedbackSave':return save(a)
    case 'feedbackAlerts':data.alerts=a.on;return data.alerts
    case 'feedbackList':return {items:describe(data.local),owner:data.owner,alerts:data.alerts,skipped:0}
    case 'feedbackRead':local.report.unread=false;return local
    case 'feedbackPoll':{
      if(!data.alerts)throw Error('Polling is off')
      Object.assign(local.report,{state:'Released',release:'1.0.0',rev:local.report.rev+1,unread:true})
      return local.report
    }
    case 'feedbackDelete':data.local.delete(a.id);return null
    case 'feedbackShare':
     data.share={ids:a.ids,ticket:'a-b',expires:Date.now()+1800000}
     return data.share
    case 'feedbackUnshare':data.share=null;return null
    case 'feedbackSend':{
     if(!a.confirmed||a.rev!==local.report.rev)throw Error('Not confirmed')
     const r=local.report
     r.ai=local.payload.ai;r.rev++;r.state='Unconfirmed';r.pending=true
     if(data.offline)throw Error('Offline. Check the network, then retry this receipt.')
     r.pending=false;r.sent=true;r.state='New'
     const {preview,sent,...report}=r
     report.trackerPending=true
     put(data.inbox,{report:{...report,history:[{state:'New',at:tick()}]},payload:local.payload})
     return local
    }
    case 'feedbackRemote':{
     const r=foreign.report
     if(a.action==='remove'&&a.confirmed){r.removed=tick();delete r.sender}
     if(a.action==='reopen'&&a.confirmed){r.state='Reopened';r.release=null}
     Object.assign(local.report,{state:r.state,rev:local.report.rev+1,release:r.release,removed:r.removed})
     return local
    }
    case 'feedbackIssue':return null
    case 'feedbackInbox':return {items:describe(data.inbox),cloud:true}
    case 'feedbackInspect':return foreign
    case 'feedbackResolve':{
     const r=foreign.report
     if(r.rev!==a.rev)throw Error('Check the report again.')
     Object.assign(r,{state:a.state,rev:a.rev+1,release:a.release,duplicate:a.duplicate,history:[...r.history,{at:tick(),state:a.state}]})
     return r
    }
    case 'feedbackSync':
     if(!a.confirmed)throw Error('No confirmation')
     for(const id of a.ids)Object.assign(data.inbox.get(id).report,{issue:7,trackerPending:false})
     return null
    case 'feedbackExport':return {base64:'UEsDBA=='}
    case 'feedbackImport':return data.imported??null
    default:throw Error('Unexpected feedback operation '+cmd)
   }
 }
 return data
}
export async function drag(p,selector,from,to){
 const b=await p.locator(selector).boundingBox()
 const move=([x,y])=>p.mouse.move(b.x+x*b.width,b.y+y*b.height,{steps:6})
 await move(from);await p.mouse.down();await move(to);await p.mouse.up()
 return b
}
