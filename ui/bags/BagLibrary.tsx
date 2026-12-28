import React,{useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {DialogFeedback} from '../feedback/Feedback'
import {Library,BookmarkPlus,RefreshCw,X,Trash2,Plus} from 'lucide-react'
import {rpc,errorText} from '../bridge'
import {Button,IconButton,Hint} from '../Controls'
import {bagTitle,bagName,type Bag,type BagPlan,type BagAssets} from '../bagModel'
import {useV} from '../studio'
import {compactU} from '../math'
import {freshKey} from './finish'
import './library.css'

type Row={id:string,revision:string,name:string,kind:Bag['kind'],width:number,side?:string,points?:number,color?:string,fabric?:string,art:boolean}
type Index={rows:Row[],skipped:number}
type Props={q?:Bag,plan?:BagPlan,assets:BagAssets,insert:(bag:Bag,assets:BagAssets)=>void,disabled?:boolean}
type Confirm={row:Row,mode:'replace'|'remove'}
export function BagLibrary({q,plan,assets,insert,disabled}:Props){
 const {unit,digits}=useV().prefs
 const dialog=useRef<HTMLDialogElement>(null)
 const [{rows,skipped},show]=useState<Index>({rows:[],skipped:0})
 const [name,rename]=useState(''),[filter,find]=useState('')
 const [error,warn]=useState(''),[note,say]=useState(''),[busy,lock]=useState(false)
 const [confirm,ask]=useState<Confirm>()
 const label=name.trim(),same=rows.find(r=>r.name.toLowerCase()===label.toLowerCase())
 const visible=rows.filter(r=>[r.name,bagName[r.kind],r.fabric,r.side].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
 const run=async(fn:()=>Promise<void>)=>{
   if(busy)return
   warn('');say('');ask(undefined);lock(true)
   try{await fn()}catch(e){warn(errorText(e))}finally{lock(false)}
 }
 const load=()=>run(async()=>show(await rpc<Index>('list_bags')))
 function open(){
   rename(q?bagTitle(q):'');find('');dialog.current?.showModal();load()
 }
 const save=(row?:Row)=>run(async()=>{
   if(!q||!label)return
   const id=q.finish?.print?.asset
   // Store the displayed placement even for older presets that supplied
   // world coordinates only. Never attach an origin from a stale preview.
   const bag={...q,name:label}
   if(q.enabled&&q.zippers?.length&&plan?.spec.kind===q.kind&&plan.zipperBasis&&plan.zippers?.length===q.zippers.length){
     bag.zipperBasis=plan.zipperBasis
     bag.zippers=plan.zippers
   }
   show(await rpc<Index>('save_bag',{id:row?.id,revision:row?.revision,bag,assets:id?{[id]:assets[id]}:{}}))
   find('');say('Saved “'+label+'” on this computer. Your project copies stay independent.')
 })
 const remove=(row:Row)=>run(async()=>{
   show(await rpc<Index>('remove_bag',{id:row.id,revision:row.revision}))
   say('Archived “'+row.name+'”. Bikes that already use it are unchanged.')
 })
 const use=(row:Row)=>run(async()=>{
   const result=await rpc<{bag:Bag,assets:BagAssets,revision:string}>('load_bag',{id:row.id})
   if(result.revision!==row.revision)throw Error('This saved bag has changed. Refresh My bags before adding it.')
   const bag={...result.bag,enabled:true},next={...assets},p=bag.finish?.print
   if(p){
      // A project can already contain this print under another key. A
      // colliding key with other pixels must never change an existing bag.
      const src=result.assets[p.asset]
      const id=Object.keys(next).find(k=>next[k]===src)??(next[p.asset]?freshKey():p.asset)
      next[id]=src
      p.asset=id
   }
   insert(bag,next)
   dialog.current?.close()
 })
 return <>
 <Button className="bagLibOpen" icon={Library} onClick={open}>My bags</Button>
 {createPortal(<dialog className="bagLibrary" ref={dialog} aria-label="My bags" onKeyDown={e=>{
    e.stopPropagation()
    if(e.key==='Escape'&&confirm){e.preventDefault();ask(undefined)}
 }} onCancel={e=>{if(busy)e.preventDefault()}}>
 <header><div><h2>My bags</h2><p>Reusable designs on this computer</p></div>
   <DialogFeedback/>
   <IconButton icon={RefreshCw} title="Refresh My bags" onClick={load} disabled={busy}/>
   <IconButton icon={X} title="Close My bags" onClick={()=>dialog.current?.close()} disabled={busy}/>
 </header>
 {q&&<section>
    <label htmlFor="bag-saved-name">Save the selected bag with its fabric and attachments</label>
    <div className="bagLibLine">
      <input id="bag-saved-name" aria-label="Saved bag name" className="field" maxLength={100} value={name}
        onChange={e=>{rename(e.target.value);ask(undefined);say('')}} placeholder="Name this bag"/>
      <Button kind="primary" icon={BookmarkPlus} disabled={busy||!label} onClick={()=>same?ask({row:same,mode:'replace'}):save()}>{same?'Update saved bag':'Save bag'}</Button>
    </div>
 </section>}
 {confirm&&<div className="bagLibConfirm">
   <span>{confirm.mode==='remove'?'Archive':'Replace'} “{confirm.row.name}”? Existing project copies will stay as they are.</span>
   <Button onClick={()=>ask(undefined)}>Cancel</Button>
   <Button kind="primary" onClick={()=>confirm.mode==='remove'?remove(confirm.row):save(confirm.row)}>{confirm.mode==='remove'?'Archive':'Replace'}</Button>
 </div>}
 {note&&<div className="bagLibNote" role="status">{note}</div>}
 {error&&<div role="alert"><Hint warning>{error}</Hint></div>}
 {skipped>0&&<Hint warning>{skipped} saved {skipped===1?'bag needs':'bags need'} attention. The original files are unchanged.</Hint>}
 <div className="bagLibLine"><b>Saved designs ({rows.length})</b>
   {(rows.length>3||!!filter)&&<input aria-label="Filter saved bags" className="field" placeholder="Find a bag or fabric" value={filter} onChange={e=>find(e.target.value)}/>}
 </div>
 <div className="bagLibList" aria-busy={busy}>
 {visible.map(r=><div key={r.id} className="bagLibRow">
    <i style={{background:r.color||'#45635f'}}/>
    <div><strong>{r.name}</strong><p>{[bagName[r.kind],r.side,r.points?r.points+' points':undefined,compactU(r.width,unit,digits)+' '+unit+' '+(r.kind==='bar'?'span':r.kind==='handlebar'?'depth':'width'),r.fabric,r.art?'Printed':undefined].filter(Boolean).join(' · ')}</p></div>
    <IconButton title={'Archive '+r.name} icon={Trash2} disabled={busy} onClick={()=>ask({row:r,mode:'remove'})}/>
    <Button icon={Plus} aria-label={'Add '+r.name} disabled={busy||disabled} onClick={()=>use(r)}>Add</Button>
 </div>)}
 {!busy&&!visible.length&&<div className="bagLibEmpty">{rows.length?'No matching designs.':q?'Save this bag above to use it on another bike.':'Select or draw a bag first, then save it here.'}</div>}
 </div>
 <footer>{disabled?'Remove a bag from the layout to make room for another.':'Add places a copy on this bike. Presets adapt to the bike. Drawn shapes keep their coordinates. Recheck fit before adding bosses.'}</footer>
 </dialog>,document.querySelector('.app')??document.body)}
 </>
}
