import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowRight,Check,Focus,Maximize2,Redo2,Trash2,Undo2} from 'lucide-react'
import {useV} from './studio'
import {DialogFeedback} from './feedback/Feedback'
import {Button,IconButton,LengthUnits,Switch,Select,Segment,Hint} from './Controls'
import type {Design,Scene,Unit} from './types'
import {bagCount,bagName,bagTitle,drawnBag,type Bag,type BagAssets,type BagKind,type BagPlan} from './bagModel'
import {compact,fmt,fmtU} from './math'
import {errorText,solveDesign} from './bridge'
import {useLayout,activeAssets} from './bags/history'
import {maxBags,preset,panelView,convert,symmetric,type Pose,type Tool} from './bags/panelMath'
import {pointEditor} from './bags/points'
import {Shape,Dimensions} from './bags/Inspector'
import {Appearance} from './bags/Appearance'
import {Attachments} from './bags/Attachments'
import {BagExport} from './bags/Export'
import {BagCanvas} from './bags/Canvas'
import {SideProfile,useSideProfile} from './bags/SideProfile'
import {BagModel} from './bags/Model'
import {BagLibrary} from './bags/BagLibrary'
import './bags.css'

const kinds:BagKind[]=['custom','handlebar','fork','partial','full','top','bar','saddle']
const tabs=['Shape','Dimensions','Side profile','Attachments','Appearance','Export'] as const
type Tab=typeof tabs[number]
const briefs:Record<BagKind,string>={
 custom:'Frame',handlebar:'Handlebar',fork:'Fork',partial:'Partial',full:'Full triangle',top:'Top tube',bar:'Bar roll',saddle:'Saddle'
}
const rowName=(q:Bag,i:number)=>(i+1)+' · '+bagTitle(q)+(bagCount(q)>1?' × 2':'')
const volume=(n:number)=>n>0&&n<.01?'<0.01':fmt(n,n<1?2:1)
const mass=(p:BagPlan)=>p.totalGrams??(p.spec.grams||p.fabricGrams||0)*bagCount(p.spec)
const count=(rows:Bag[])=>rows.reduce((s,q)=>s+(q.enabled?bagCount(q):0),0)

function FitWarnings({plan,inspect,popup}:{plan:BagPlan,inspect:(t:Tab)=>void,popup:React.RefObject<HTMLDialogElement|null>}){
 // A paired fork can report the same issue at several straps on each
 // blade. Keep every affected group and side visible in one warning.
 const messages=new Map<string,{text:string,rows:string[]}>()
 for(const warning of plan.warnings){
   const item=/^Attachment (\d+) · (left|right) · (.+)$/.exec(warning)
   const key=item?'row:'+item[3]:warning
   if(!messages.has(key))messages.set(key,{text:item?item[3]:warning,rows:[]})
   if(item)messages.get(key)!.rows.push(item[1]+(item[2]==='left'?'L':'R'))
 }
 const list=Array.from(messages.values(),({text,rows})=>
    (rows.length?(rows.length===1?'Attachment ':'Attachments ')+rows.join(', ')+' · ':'')+text)
 const summary=<div className="bagWarnings" tabIndex={0} aria-label="Fit warnings">
    <Hint warning>{list.map((text,j)=><span key={j}>{text}</span>)}</Hint></div>
 const show=(tab:Tab)=>{popup.current?.close();inspect(tab)}
 return <div className="bagWarningList">
   {summary}
   <Button aria-label="View all bag checks" onClick={()=>popup.current?.showModal()}>{list.length>1?'All '+list.length+' checks':'Review'}</Button>
   {createPortal(<dialog ref={popup} className="bagCheckDialog" aria-label="Bag checks" onKeyDown={e=>e.stopPropagation()}>
     <header><div><small>{bagTitle(plan.spec)}</small><h2>Fit checks ({list.length})</h2></div><DialogFeedback/></header>
     <ol tabIndex={0}>{list.map((text,j)=><li key={j}>{text}</li>)}</ol>
     <footer>
       {list.some(t=>/zipper/i.test(t))&&<Button onClick={()=>show('Appearance')}>Appearance</Button>}
       {list.some(t=>/attachment|strap|boss/i.test(t))&&<Button onClick={()=>show('Attachments')}>Attachments</Button>}
       <div className="grow"/><Button kind="primary" onClick={()=>popup.current?.close()}>Done</Button>
     </footer>
   </dialog>,document.querySelector('.app')??document.body)}
 </div>
}

function Icon({kind}:{kind:BagKind}){
 const paths={
    custom:'M5 12L41 5L35 16L22 15L13 30Z',handlebar:'M9 9L19 9L23 13L27 9L37 9L37 28L9 28Z',
    fork:'M16 5L29 8L25 32L12 29Z',partial:'M5 14L42 6L41 13L29 22L8 24Z',full:'M5 14L42 6L42 12L12 32Z',
    top:'M9 21L12 13L18 10L38 6L41 14Z',bar:'M6 10L34 5Q42 4 43 13Q44 22 36 23L11 28Q4 28 4 18Z',
    saddle:'M3 8L27 10L41 16L38 24L23 27L8 22Z'
 }
 return <svg viewBox="0 0 48 36" width={34} height={28} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round">
   <path d={paths[kind]} fill="currentColor" fillOpacity={.12}/>
   {kind==='custom'?[[5,12],[41,5],[35,16],[22,15],[13,30]].map(([x,y])=><circle key={x} cx={x} cy={y} r={2.25} fill="white"/>):
    kind==='fork'?<path d="M31 3L26 33M15 13L31 16M14 22L30 25"/>:
    kind==='handlebar'?<path d="M2 5L14 5L21 8L26 8L33 5L46 5M15 8V28M31 8V28"/>:
    kind==='bar'?<><ellipse cx={10} cy={19} rx={6} ry={9}/><path d="M18 8Q25 13 22 26M29 6Q36 12 33 23"/></>:
    kind==='saddle'?<path d="M15 5H42M33 5L37 13M4 10L8 7L13 23M24 10L18 25"/>:
    kind==='top'?<path d="M5 26L44 17M16 20L17 26M34 16L35 21"/>:
    <path d="M3 11L43 2M12 8L14 16M33 4L35 12M13 19L33 15"/>}
 </svg>
}
function Readout({plan:p,units:u,target}:{plan:BagPlan,units:Unit,target:number}){
 const digits=useV().prefs.digits
 const q=p.spec,roll=q.kind==='bar',pair=bagCount(q)===2
 const size=fmtU(roll?q.width:p.length,u,digits)+' × '+fmtU(p.depth,u,digits)+' '+u
 const grams=mass(p)
 return <div className="bagReadout">
   <div><span>{roll?'Span × diameter':drawnBag(q)?'Panel span × height':'Fitted length × depth'}</span><strong>{size}</strong></div>
   <div><span>{pair?'Pair volume':'Envelope volume'}</span><strong>{volume(p.liters)} L</strong></div>
   <div><span>{q.grams?(q.contentsGrams?(pair?'Empty pair':'Empty weight'):pair?'Pair weight':'Finished weight'):(pair?'Fabric · pair':'Fabric estimate')}</span><strong>{grams?compact(grams,1)+' g':'—'}</strong></div>
   <div><span>Nearest clearance</span>
     <strong className={p.gap!=null&&p.gap<Math.max(.01,target)?'bagTight':''}>
       {p.gap==null?'—':(p.gap<.01?'Contact':fmtU(p.gap,u,digits)+' '+u)+' · '+p.nearest}
     </strong>
   </div>
 </div>
}
function Tabs({tab,select,disabled,side}:{tab:Tab,select:(n:Tab)=>void,disabled:boolean,side:boolean}){
 const keys=tabs.filter(t=>side||t!=='Side profile')
 return <div className="bagTabs" role="tablist" aria-label="Bag settings">
    {keys.map((key,i)=><button role="tab" type="button" key={key} id={'tab-bag-'+key.replace(' ','-')}
      disabled={disabled&&key!=='Shape'} aria-selected={tab===key} aria-controls="bagTabPanel" tabIndex={tab===key?0:-1}
      onClick={()=>select(key)} onKeyDown={e=>{
        if(disabled)return
        const to=e.key==='ArrowRight'?(i+1)%keys.length:e.key==='ArrowLeft'?(i+keys.length-1)%keys.length:e.key==='Home'?0:e.key==='End'?keys.length-1:-1
        if(to<0)return
        e.preventDefault()
        select(keys[to])
        document.getElementById('tab-bag-'+keys[to].replace(' ','-'))?.focus()
      }}>{key}</button>)}
 </div>
}

function usePreview(base:Scene,rows:Bag[],mounts:Scene['doc']['design']['mounts'],assets:BagAssets){
 // The solver accepts closed panels. While the first two clicks are being
 // placed, retain the index for other rows but omit that incomplete shape.
 const design=useMemo<Design>(()=>({...base.doc.design,g:{...base.doc.design.g,bottleDt:false,bottleSt:false},
    mounts,bags:rows.map(q=>drawnBag(q)&&(q.points?.length??0)<3?{...preset('full'),enabled:false}:q)}),[base,rows,mounts])
 const [preview,setPreview]=useState(base)
 const [failure,fail]=useState<{draft:Design,text:string}>()
 useEffect(()=>{
    let valid=true
    const timer=setTimeout(async()=>{
       try{
         const s=await solveDesign(base.doc,design)
         if(valid)setPreview({doc:{...base.doc,design},s})
       }catch(e){if(valid)fail({draft:design,text:errorText(e)})}
    },55)
    return ()=>{valid=false;clearTimeout(timer)}
 },[design,base])
 const scene=useMemo<Scene>(()=>({...preview,doc:{...preview.doc,drawing:{...preview.doc.drawing,bagAssets:assets}}}),[preview,assets])
 const issue=failure?.draft===design?failure.text:''
 return {scene,issue,ready:preview.doc.design===design&&!issue}
}

export function BagWorkspace(){
 const [generation,reset]=useState(0)
 return <Layout key={generation} refresh={()=>reset(n=>n+1)}/>
}
function Layout({refresh}:{refresh:()=>void}){
 const v=useV(),u=v.prefs.unit,base=useRef(v.data).current
 const edit=useLayout(base)
 useLayoutEffect(()=>{
   v.setBagDirty(edit.dirty)
   return ()=>v.setBagDirty(false)
 },[edit.dirty,v.setBagDirty])
 const {rows,index,q,selection,assets,mounts,firstMounts,update,setAssets,setMounts}=edit
 const custom=!!q&&drawnBag(q)
 const sideEdit=useSideProfile(q)
 // A clean workspace may stay open behind project details or a proposal.
 // Reread a changed document without dropping a local, unapplied draft.
 useLayoutEffect(()=>{
   if(!edit.dirty&&v.doc!==base.doc)refresh()
 },[v.doc,edit.dirty])
 const [tab,go]=useState<Tab>(!q||custom?'Shape':'Dimensions')
 const [tool,setTool]=useState<Tool>('edit')
 const [strap,selectStrap]=useState(0),[together,moveTogether]=useState(false)
 const straps={row:strap,select:selectStrap,group:together}
 const strapFace=q?.kind==='bar'?'front':panelView(q)
 useLayoutEffect(()=>{
   if(v.sub==='bag-export'){
      v.setSub('')
      if(!q)v.say('Select or draw a bag to export it.')
      else if(selection.open)v.say('Close the panel outline before exporting the bag.')
      else go('Export')
      return
   }
   const requested=/^bag-(\d+)$/.exec(v.sub)
   if(!requested)return
   edit.pick(Number(requested[1])-1);v.setSub('')
 },[v.sub])
 const [pose,orient]=useState<Pose>(panelView(q))
 const [focus,zoom]=useState(custom)
 const [snap,snapping]=useState(true)
 const [saving,saveNow]=useState(false),[discard,ask]=useState<'layout'|'window'|'leave'|'save'>()
 const page=useRef<HTMLElement>(null)
 const next=useRef<(()=>void)|undefined>(undefined)
 useLayoutEffect(()=>{page.current?.focus({preventScroll:true})},[])
 const resume=useRef<HTMLElement|null>(null)
 const checksDialog=useRef<HTMLDialogElement>(null)
 const {scene,issue,ready}=usePreview(base,rows,mounts,assets)
 const plan=scene.s.bags[index],current=plan?.spec.kind===q?.kind&&plan?.spec.enabled&&q?.enabled
 const ed=custom?pointEditor(q,selection,update,current&&ready?plan:undefined):undefined
 const checks=scene.s.bags.flatMap((p,i)=>p.spec.enabled&&p.warnings.length?[i]:[])
 const active=count(rows)
 const open=edit.details.findIndex(d=>d.open)
 const empty=custom&&!ed?.n
 const changedMounts=useMemo(()=>mounts!==firstMounts&&JSON.stringify(mounts)!==JSON.stringify(firstMounts),[mounts,firstMounts])
 const limit=rows.length>=maxBags
 const primary=panelView(q)
 const canvas=pose==='side'||pose==='front'||pose==='fork'
 const selected=custom&&pose===primary&&tab==='Shape'
 const poses:readonly (readonly [Pose,string])[]=
    q?.kind==='handlebar'||q?.kind==='bar'?[['side','Side'],['front','Front'],['orbit','3D'],['top','Top']]:
    q?.kind==='fork'?[['fork','Panel'],['side','Side'],['orbit','3D'],['top','Top']]:
    [['side','Side'],['orbit','3D'],['top','Top']]
 const accept=!issue&&!saving&&open<0
 // Clicking Apply may finish editing a length. Wait for that exact
 // revision to solve, never the previous outline or a later edit.
 const [queued,queue]=useState<{rows:Bag[],mounts:typeof mounts,assets:BagAssets}>()
 const inspect=(t:Tab)=>{
    if(t==='Shape'&&custom)orient(primary)
    if(t==='Side profile'){orient('side');zoom(true)}
    if(t==='Attachments')orient(strapFace)
    go(t)
 }
 // Return to the editable view on a different row, including after undo.
 useEffect(()=>{
    selectStrap(0);moveTogether(false)
    go(custom||!q?'Shape':'Dimensions')
    setTool(selection?.open?'draw':'edit')
    zoom(custom)
    orient(primary)
 },[index,q?.kind])
 useEffect(()=>{
    if(selection?.open){setTool('draw');orient(primary);go('Shape')}
    else if(tool==='draw')setTool('edit')
 },[selection?.open])
 const start=(k:BagKind)=>{
   const item=preset(k)
   edit.add(item,undefined,drawnBag(item))
 }
 const convertActive=()=>{
    if(!q||!plan||!ready||!plan.outline.length)return
    const next=convert(q,plan)
    update(next,{open:false,point:0,mirror:next.kind==='handlebar'&&symmetric(next.points??[])})
 }
 // A navigation request can arrive before a number field commits on blur.
 const pending=()=>edit.dirty||!!document.activeElement?.closest('.bagDialog .numeric')
 const leave=()=>{
   const action=next.current
   next.current=undefined
   v.finishBags()
   if(discard==='window')v.close()
   else action?.()
 }
 const requestExit=(where:'layout'|'window'|'leave'|'save',action?:()=>void)=>{
   if(saving||discard||queued)return
   if(!pending()){v.finishBags();return}
   const target=document.activeElement
   resume.current=target instanceof HTMLElement&&page.current?.contains(target)?target:null
   next.current=action
   ask(where)
 }
 const close=()=>requestExit('layout')
 const keep=()=>{
   ask(undefined);next.current=undefined
   const target=resume.current?.isConnected?resume.current:page.current
   target?.focus({preventScroll:true})
 }
 useLayoutEffect(()=>{
   const keys=(e:KeyboardEvent)=>{
     const target=e.target as Element
     if(v.modal||document.querySelector('dialog[open]'))return
     if(saving||queued){e.preventDefault();e.stopPropagation();return}
     if(e.key==='Escape'&&!target?.closest?.('.numeric')){
        e.stopPropagation();e.preventDefault()
        if(discard)keep()
        else close()
        return
     }
     if(target?.matches?.('input,textarea,select,[contenteditable=true]'))return
     if(!e.ctrlKey&&!e.metaKey)return
     const key=e.key.toLowerCase()
     if(key==='z'||key==='y'){
        e.preventDefault();e.stopPropagation()
        if(key==='y'||e.shiftKey)edit.redo();else edit.undo()
     }
   }
   // The studio only knows about applied changes. Check the local draft
   // before the native event handler can quit or replace the document.
   v.bagExit.current=(event,action)=>{
      if(saving||queued||document.querySelector('dialog[open]'))return true
      if(v.modal)return false
      if(!discard&&!pending())return false
      if(event==='leave'||event==='save')requestExit(event,action)
      else if(event==='close')requestExit('window')
      else v.say('Apply or discard the bag layout before opening another design.')
      return true
   }
   document.addEventListener('keydown',keys,true)
   return ()=>{
      document.removeEventListener('keydown',keys,true)
      v.bagExit.current=undefined
   }
 })
 const save=async()=>{
   if(!accept)return
   if(!ready){queue({rows,mounts,assets});return}
   saveNow(true)
   const local=activeAssets(rows,assets)
   const ok=await v.tryPatch({bags:rows,...(changedMounts?{mounts}:{})},true,base.doc,
       Object.keys(assets).length||base.doc.drawing.bagAssets?{bagAssets:local}:undefined)
   if(!ok){saveNow(false);return}
   if(active&&rows.length>(base.s.bags?.length??0)){
      v.layers({bags:true,frame:true})
      if(v.view!=='spatial'){v.setModel('bike');v.setView('side')}
   }
   if(changedMounts)v.layers({extras:true})
   leave()
 }
 useEffect(()=>{
   if(!queued)return
   if(queued.rows!==rows||queued.mounts!==mounts||queued.assets!==assets||!accept){queue(undefined);return}
   if(ready){queue(undefined);void save()}
 },[queued,rows,mounts,assets,accept,discard,ready])
 const info=saving||queued?'Applying bags…':issue?'Check shape':!ready?'Checking fit…':active+' active '+(active===1?'bag':'bags')
 const openDraft=()=>{edit.pick(open);go('Shape');orient(panelView(rows[open]))}
 const review=()=>{
   const next=checks.find(i=>i>index)??checks[0]
   if(next===index){checksDialog.current?.showModal();return}
   edit.pick(next);zoom(true)
 }
 const fields={q,plan:current?plan:undefined,ready,u,update,convert:convertActive}
 const warnings=current&&plan.warnings.length>0
 const editor=()=>{
   if(!q)return <div className="bagIntro">
     <h3>Choose a starting point</h3>
     <p>Draw on the bike, start from a preset, or add a bag from your library.</p>
     <p>Choose Handlebar to draw a front outline, then use Side profile to adjust the depth at different heights. Fork bags can go on one or both sides.</p>
     <Hint>Adding a bag leaves the frame unchanged. Use Attachments to place hardware.</Hint>
   </div>
   if(tab==='Side profile')return <>
     <SideProfile q={q} plan={current?plan:undefined} ready={ready} open={selection.open} edit={sideEdit} update={update}/>
     {selection.open&&<Button onClick={()=>inspect('Shape')}>Return to shape</Button>}
   </>
   if(tab==='Dimensions')return <>
     {q.kind==='handlebar'&&<Button onClick={()=>inspect('Side profile')} icon={ArrowRight}>Edit side profile</Button>}
     <Dimensions {...fields} mirror={!!ed?.mirror}/>
   </>
   if(tab==='Appearance')return <Appearance key={index} q={q} plan={plan} scene={scene} update={update} assets={assets} setAssets={setAssets}/>
   if(tab==='Attachments')return selection.open?<><Hint>Close the panel to position straps and hardware.</Hint>
     <Button onClick={()=>inspect('Shape')}>Return to shape</Button></>:
     <Attachments edit={straps} moveTogether={moveTogether} key={index} scene={scene} i={index} q={q} update={update} mounts={mounts} setMounts={setMounts} ready={ready}/>
   if(tab==='Export')return selection.open?<><Hint>Close the panel to preview or export this bag.</Hint>
     <Button onClick={()=>inspect('Shape')}>Return to shape</Button></>:
     <BagExport scene={scene} i={index} ready={!!current&&ready}/>
   if(!q.enabled&&custom)return <Hint>Enable the bag to edit its outline and check the fit.</Hint>
   return <Shape {...fields} scene={scene} ed={ed??pointEditor(q,selection,update)} tool={tool}
      setTool={n=>{orient(primary);setTool(n)}} snap={snap} setSnap={snapping} toDimensions={()=>inspect('Dimensions')}/>
 }
 const enabled=scene.s.bags.filter(p=>p.spec.enabled&&p.outline.length)
 const total=enabled.reduce((a,p)=>a+p.liters,0)
 const weight=enabled.reduce((a,p)=>a+mass(p),0)
 const payload=enabled.reduce((a,p)=>a+(p.spec.contentsGrams??0)*bagCount(p.spec),0)
 const totals=ready&&enabled.length?volume(total)+' L'+(weight?' · '+Math.round(weight)+' g'+(enabled.some(p=>!mass(p))?' known':''):'')+(payload?' + '+Math.round(payload)+' g packed':''):''
 const cargo=()=>{v.inspect('Parts');v.setTopic('Cargo')}
 return <section className="bagDialog" ref={page} aria-label="Frame Bags" tabIndex={-1} inert={saving||!!queued} aria-busy={saving||!!queued}>
   <header className="bagPageHead">
     <h2>Frame Bags</h2>
     <LengthUnits/>
     <span className="bagTotals" title="Total envelope volume, empty bag mass and additional packed contents">{totals}</span>
     <div className="grow"/>
     <button type="button" className="textlink" aria-label="Bottles & cargo bosses" onClick={()=>v.leaveFor(cargo)}>Bottles &amp; cargo bosses <ArrowRight size={14}/></button>
     {v.doc.design.loadout==='bike'?<button className="textlink" onClick={()=>v.leaveFor(cargo)}>Bike only</button>:
      <Switch label="Show bags" value={v.layer.bags!==false} set={bags=>v.layers({bags})}/>}
   </header>
   <div className="bagChoices" role="group" aria-label="Add a bag">
      <b>Draw</b>
      {kinds.map((k,i)=><React.Fragment key={k}>
         {i===3&&<b className="bagPresetTitle">Presets</b>}
         <button type="button" disabled={limit||saving} onClick={()=>start(k)}
           aria-label={i<3?'Draw '+(k==='custom'?'frame':k)+' bag':'Add '+bagName[k].toLowerCase()} title={bagName[k]}>
            <Icon kind={k}/><span>{briefs[k]}</span>
         </button>
      </React.Fragment>)}
      <div className="bagShelf">
        <BagLibrary plan={plan} q={q&&!selection.open&&ready?q:undefined} assets={assets} insert={(item,images)=>edit.add(item,images)} disabled={limit||saving}/>
      </div>
   </div>
   <div className="bagSettingsBar">
     <div className="bagPick">
       {q?<><Select aria="Selected bag" value={String(index)} set={v=>edit.pick(+v)} accent
          options={rows.map((r,i)=>[String(i),rowName(r,i)+(!r.enabled?' · off':edit.details[i].open?' · drawing':ready&&checks.includes(i)?' · check':'')])}/>
         <IconButton title="Remove bag" icon={Trash2} onClick={edit.remove} disabled={saving}/></>:
         <span className="minor">No bags yet</span>}
     </div>
     <Tabs tab={tab} select={inspect} disabled={!q} side={q?.kind==='handlebar'}/>
     <div className="bagUndo">
       <IconButton title="Undo bag edit" icon={Undo2} disabled={!edit.canUndo||saving} onClick={edit.undo}/>
       <IconButton title="Redo bag edit" icon={Redo2} disabled={!edit.canRedo||saving} onClick={edit.redo}/>
     </div>
   </div>
   <div className="bagGrid">
     <div className="bagFields">
       <div className="bagTabBody" key={index+'-'+tab} role="tabpanel" id="bagTabPanel" aria-labelledby={'tab-bag-'+tab.replace(' ','-')}>
         {q&&<Switch label="Use this bag" value={q.enabled} disabled={selection.open||saving} set={enabled=>update({enabled})}/>}
         {limit&&<Hint>All 12 slots are in use. Remove a bag to add another.</Hint>}
         {editor()}
       </div>
     </div>
     <div className="bagPreview">
       <div className="bagViewBar">
         <Segment label="Bag view" value={pose} onChange={orient} options={poses}/>
         <div className="grow"/>
         {tab==='Side profile'&&pose!=='side'&&<Button onClick={()=>orient('side')}>Edit side profile</Button>}
         {tab==='Attachments'&&pose!==strapFace&&<Button onClick={()=>orient(strapFace)}>Position straps</Button>}
         {tab==='Shape'&&custom&&!selected&&<Button onClick={()=>orient(primary)}>Edit points</Button>}
         {focus||q?<Button icon={focus?Maximize2:Focus} disabled={!focus&&!plan?.outline.length&&!custom} onClick={()=>zoom(!focus)}>
            {focus?(pose==='front'?'Whole bar':pose==='fork'?'Whole fork':'Whole bike'):'Focus bag'}
         </Button>:null}
       </div>
       <div className="bagDrawing" aria-busy={!ready&&!issue}>
         {canvas?<BagCanvas key={pose+index+String(focus)+q?.kind} scene={scene} q={q} pose={pose} index={index} ready={ready}
              issue={!!issue} focus={focus} ed={ed} tool={tool} sideEdit={tab==='Side profile'&&pose==='side'&&!selection?.open?sideEdit:undefined}
              straps={tab==='Attachments'&&!selection?.open?straps:undefined} units={u} shape={tab==='Shape'} snap={snap}
              update={update} pick={edit.pick} setTool={setTool}/>:
            <BagModel scene={scene} pose={pose} focus={focus&&current?plan:undefined} i={index}/>}
       </div>
       {q&&<div className={'bagFit'+(selected&&q.enabled?' drawingPanel':'')} aria-busy={!ready&&!issue}>
         {issue?<div className="bagWarnings" role="alert"><Hint warning>{issue}</Hint></div>:
          !q.enabled?<Hint>This bag is off. Enable it for the preview, fit checks and weight.</Hint>:
          current?<>
             {!!plan.outline.length&&<Readout plan={plan} units={u} target={v.g.minGap}/>}
             {warnings&&<FitWarnings plan={plan} key={index} inspect={inspect} popup={checksDialog}/>}
             <p className="bagGuide">{selection.open?'Preview joins the last point to the first. ':''}External volume before seams and compression. Check steering, straps and movement on the bike.</p>
          </>:<p className="bagGuide">{empty?'Click the drawing or use a starter outline.':ed?.open?'Add at least three points to check fit and volume.':'Checking placement…'}</p>}
       </div>}
     </div>
   </div>
   <div className="bagPageFoot" data-pending={!!discard}>
    {discard?<><b role="alert">{discard==='window'?'Discard bag changes and close Velodraft?':discard==='layout'?'Discard unsaved bag changes?':discard==='save'?'Apply bag changes before saving?':'Apply bag changes before leaving?'}</b>
      <div className="grow"/>
      <Button autoFocus onClick={keep} disabled={saving}>Keep editing</Button>
      <Button kind="danger" disabled={saving||!!queued} onClick={leave}>Discard changes</Button>
      {(discard==='leave'||discard==='save')&&<Button kind="primary" disabled={!accept||!!queued} onClick={save}>{discard==='save'?'Apply & save':'Apply & continue'}</Button>}
    </>:<>
      <span className="minor" role="status">{info}</span>
      {open>=0?<button className="textlink bagTight" onClick={openDraft}>Finish bag {open+1}<ArrowRight size={14}/></button>:
       !!checks.length&&ready&&<button className="textlink bagTight" onClick={review}>Review {checks.length} {checks.length===1?'bag':'layouts'} <ArrowRight size={14}/></button>}
      {changedMounts&&<span className="bagMountChange">Boss layout changed</span>}
      <div className="grow"/>
      <Button onClick={close} disabled={saving}>Cancel</Button>
      <Button kind="primary" icon={Check} disabled={!accept||!!queued} onClick={save}>{saving||queued?'Applying…':'Apply bags'}</Button>
    </>}
   </div>
 </section>
}
