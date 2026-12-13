import React,{useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight,Check,Clock,FolderOpen,History} from 'lucide-react'
import {ModalBox,Button,Hint,IconButton} from './Controls'
import {MiniBike} from './Canvas'
import {useV} from './studio'
import {Doc,Scene,Solution} from './types'
import {rpc,errorText} from './bridge'
import {compact} from './math'
import './revision.css'

type Entry={id:string,legacy:boolean,archivedAt:number}
const stamp=(n:number)=>new Date(n).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
const pages=10
export function Previous({exit}:{exit:()=>void}){
 const v=useV(),{doc,path,dirty}=v
 const [list,set]=useState<Entry[]>(),[error,fail]=useState(''),[why,warn]=useState('')
 const [pick,select]=useState(''),[scene,load]=useState<{id:string,scene:Scene}>(),[pos,page]=useState(0)
 const name=path?.split(/[\\/]/).at(-1)
 useEffect(()=>{
   let alive=true
   page(0);select('');fail('');set(undefined)
   if(!path){set([]);return}
   rpc<Entry[]>('previousList',{path}).then(rows=>{
     if(!alive)return
     const last:Entry[]=(dirty?[{id:'current',legacy:false,archivedAt:0}]:[])
     set([...last,...rows])
     select(dirty?'current':rows.find(f=>!f.legacy)?.id??'')
   }).catch(e=>{if(alive)fail(errorText(e))})
   return()=>{alive=false}
 },[path,doc,dirty])
 const choice=list?.find(row=>row.id===pick)
 useEffect(()=>{
   let alive=true
   warn('');load(undefined)
   if(!choice)return
   const read=async()=>{
     const earlier=pick==='current'?v.savedVersion:await rpc<Doc>('previousRead',{id:pick,path})
     if(!alive)return
     const s=await rpc<Solution>('solve',{design:earlier.design})
     if(alive)load({id:pick,scene:{doc:earlier,s}})
   }
   read().catch(e=>{if(alive)warn(errorText(e))})
   return()=>{alive=false}
 },[choice,path,doc])
 const item=scene?.id===pick?scene.scene:undefined
 const headline=(entry:Entry)=>entry.id==='current'?'Last saved design':stamp(entry.archivedAt)
 const apply=async()=>{
    if(!item||!choice)return
    await v.previewSaved(doc,item,headline(choice)+(choice.legacy?' · same filename':''))
    exit()
 }
 const count=list?.length??0
 const from=pos*pages
 const toPage=(next:number)=>{
    const use=list?.slice(next*pages,(next+1)*pages).find(row=>!row.legacy)
    page(next);select(use?.id||'')
 }
 return <ModalBox title="Previous saves" tag={name||'Local history'} wide extra="previousDialog" close={exit} foot={<>
    <Button icon={FolderOpen} onClick={()=>rpc('openFolder',{kind:'history'}).catch(v.problem)}>Open backup folder</Button>
    <span className="grow"/><Button onClick={exit}>Cancel</Button>
    <Button icon={Check} kind="primary" disabled={!item} onClick={apply}>Use as reference</Button>
 </>}>
 <div className="previousGrid">
  <div className="previousList">
   <div className="previousCap"><strong>{count} saved {count===1?'copy':'copies'}</strong>
    {count>pages&&<><span className="grow"/><IconButton title="Newer copies" icon={ArrowLeft} disabled={!pos} onClick={()=>toPage(pos-1)}/><small>{pos+1} / {Math.ceil(count/pages)}</small><IconButton title="Older copies" icon={ArrowRight} disabled={from+pages>=count} onClick={()=>toPage(pos+1)}/></>}
   </div>
   <div className="previousEntries">{error?<Hint warning>{error}</Hint>:!list?<p>Looking for archived copies…</p>:!count?<Hint>{!path?'Save a .velo project to start comparing its revisions.':'There are no earlier saves here yet. Overwriting a saved project keeps a copy of the previous file.'}</Hint>:
   list.slice(from,from+pages).map(row=><button className="previousEntry" type="button" key={row.id} aria-pressed={row.id===pick} onClick={()=>select(row.id)}>
    {row.id==='current'?<Clock size={17}/>:<History size={17}/>}
    <div><b>{headline(row)}</b><small>{row.legacy?'Same filename · verify bike':row.id==='current'?'Before unsaved changes':'Copied before save'}</small></div>
   </button>)}</div>
  </div>
  <div className="previousView">
   {choice?.legacy&&<Hint warning>Old copies only record the filename. Verify the bike and revision, especially if two folders used the same name.</Hint>}
   {why?<Hint warning>{why}</Hint>:!choice?<h3>{count?'Choose a saved copy to inspect.':'Compare to another file or capture your current design.'}</h3>:!item?<p>Opening a read-only reference…</p>:<>
    <div className="previousTitle"><span>{item.doc.name}</span><strong>Rev {item.doc.revision}</strong></div>
    <div className="previousSketch dotgrid"><MiniBike scene={item} uid="pastSave"/></div>
    <div className="previousStats">{[['Reach','reach'],['Stack','stack'],['Wheelbase','wheelbase']].map(([k,p])=><div key={k}><small>{k}</small><b>{compact(item.s.m[p])} mm</b></div>)}</div>
    {item.doc.notes&&<p className="previousNotes">{item.doc.notes}</p>}
    <small>Using a reference leaves the working bike and saved files unchanged.</small>
   </>}
  </div>
 </div>
 </ModalBox>
}
