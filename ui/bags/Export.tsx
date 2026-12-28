import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {DialogFeedback} from '../feedback/Feedback'
import {ChevronLeft,ChevronRight,Download,Eye,LockKeyhole,X,ZoomIn,ZoomOut} from 'lucide-react'
import type {Scene,Print,Unit} from '../types'
import {compactU,displayDigits,fmtU} from '../math'
import {useV} from '../studio'
import {Button,Hint,IconButton,Segment,Select,Switch} from '../Controls'
import {saveOutput,errorText} from '../bridge'
import {bagGlb} from './geometry'
import {panelProof} from './finish'
import {bagShape,placementName} from '../output/bagShape'
import {bagFile,bagFormats,defaults,formats,selectedFormats,proofPages,stepRequest,type BagFormat,type BagOptions} from '../output/bagPackage'
import {bagSheets,bagRounding,type BagContext} from '../print/bags'
import type {Sheet} from '../print/draft'
import {SheetPreview} from '../print/svg'
import './Export.css'

type Page={sheet:Sheet,proof?:ReturnType<typeof proofPages>[number],label:string}
type Props={scene:Scene,i:number,ready:boolean}

function pageSet(scene:BagContext,i:number,o:BagOptions){
 const selected=selectedFormats(o),pages:Page[]=[]
 let maker=0,tiles=0
 if(selected.includes('maker')){
    for(const sheet of bagSheets(scene,i,{...o,mode:'maker'}))pages.push({sheet,label:sheet.name})
    for(const proof of proofPages(scene,i,o))pages.push({sheet:proof.sheet,label:proof.sheet.name,proof})
    maker=pages.length
 }
 if(selected.includes('template')){
    const templates=bagSheets(scene,i,{...o,details:false,mode:'template'})
    tiles=templates.length
    for(const sheet of templates)pages.push({sheet,label:'Fit template · '+sheet.name})
 }
 return {pages,maker,tiles}
}
function Proof({scene,i,proof}:{scene:Scene,i:number,proof:NonNullable<Page['proof']>}){
 const [src,set]=useState(''),[error,warn]=useState('')
 const {sheet,rect:r,face,side}=proof
 useEffect(()=>{
   let active=true
   panelProof(scene,scene.s.bags[i],face,side).then(p=>{if(active)set(p)},e=>{if(active)warn(errorText(e))})
   return ()=>{active=false}
 },[scene,i,face,side])
 const style={left:r.x/sheet.w*100+'%',top:r.y/sheet.h*100+'%',width:r.w/sheet.w*100+'%',height:r.h/sheet.h*100+'%'}
 return src?<img style={style} alt={face+' fabric proof'} src={src}/>:<div className="bagProofWait" style={style} role={error?'alert':'status'}>{error||'Preparing proof…'}</div>
}
function Preview({scene,i,pages,unit,close}:{scene:Scene,i:number,pages:Page[],unit:Unit,close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),stage=useRef<HTMLDivElement>(null)
 const [index,pick]=useState(0),[zoom,zoomTo]=useState(1)
 const n=Math.min(index,pages.length-1),{sheet,proof}=pages[n]
 const paperUnit=sheet.tile?'mm':unit
 // A coarse maker label setting must never turn Letter into 9 × 11 in.
 const paperSize=[sheet.w,sheet.h].map(n=>compactU(n,paperUnit,paperUnit==='in'?3:1)).join(' × ')
 useLayoutEffect(()=>{
   const d=dialog.current!,prior=document.activeElement
   d.showModal()
   return ()=>{d.close();if(prior instanceof HTMLElement&&prior.isConnected)prior.focus({preventScroll:true})}
 },[])
 useLayoutEffect(()=>{stage.current?.scrollTo(0,0)},[n,zoom])
 return createPortal(<dialog ref={dialog} className="bagSheetDialog" aria-label="Bag PDF preview" onCancel={e=>{e.preventDefault();close()}}
    onKeyDown={e=>{
      e.stopPropagation()
      if(e.key==='Escape'){e.preventDefault();close()}
      if(e.target instanceof HTMLSelectElement)return
      if(e.key==='ArrowLeft')pick(Math.max(0,n-1))
      if(e.key==='ArrowRight')pick(Math.min(pages.length-1,n+1))
    }}>
   <header>
     <Select aria="Preview page" value={String(n)} set={v=>pick(+v)} options={pages.map((p,j)=>[String(j),(j+1)+' · '+p.label])}/>
     <IconButton icon={ChevronLeft} title="Previous page" onClick={()=>pick(n-1)} disabled={!n}/>
     <span aria-live="polite">{n+1} / {pages.length}</span>
     <IconButton icon={ChevronRight} title="Next page" onClick={()=>pick(n+1)} disabled={n+1>=pages.length}/>
     <IconButton icon={ZoomOut} title="Zoom out" onClick={()=>zoomTo(zoom-.5)} disabled={zoom<=1}/>
     <IconButton icon={ZoomIn} title="Zoom in" onClick={()=>zoomTo(zoom+.5)} disabled={zoom>=3}/>
     <DialogFeedback/>
     <IconButton icon={X} title="Close PDF preview" onClick={close}/>
   </header>
   <div className="bagSheetStage" ref={stage}>
     <div className="bagSheetPage" style={{aspectRatio:sheet.w/sheet.h,width:'min('+100*zoom+'%, '+(100*sheet.w/sheet.h*zoom)+'cqh)'}}>
       <SheetPreview sheet={sheet}/>
       {proof&&<Proof key={proof.face} scene={scene} i={i} proof={proof}/>}
     </div>
   </div>
   <footer><b>Paper · {paperSize} {paperUnit}</b>
     {sheet.tile?'Print at 100% and verify the 100 mm scale before use.':'Finished dimensions. Add sewing allowances separately.'}</footer>
 </dialog>,document.querySelector('.app')??document.body)
}

// Start each bag with a fresh privacy choice, even when moving from one
// fork bag to another without closing the inspector.
export function BagExport(props:Props){
 const {scene,i}=props,q=scene.s.bags[i]?.spec
 return <ExportBody {...props} key={[i,q?.kind,q?.side].join('-')}/>
}
function ExportBody({scene,i,ready}:Props){
 const v=useV(),plan=scene.s.bags[i],q=plan?.spec
 const pair=q?.kind==='fork'&&q.side==='both'
 const [paper,paperTo]=useState<Print['paper']>(v.prefs.print.paper)
 const [settings,change]=useState<BagOptions>({...defaults,side:q?.kind==='fork'?q.side:undefined})
 const o=useMemo(()=>({...settings,unit:settings.unit??v.prefs.unit,digits:displayDigits(settings.digits??v.prefs.digits)}),[settings,v.prefs.unit,v.prefs.digits])
 const [preview,show]=useState(false),[progress,tell]=useState(''),[error,warn]=useState('')
 const active=useRef<AbortController|undefined>(undefined)
 const lastPlan=useRef(plan)
 const ctx=useMemo(()=>({...scene,print:{...v.prefs.print,paper}}),[scene.doc,scene.s,v.prefs.print,paper])
 const selected=selectedFormats(o),has=(key:BagFormat)=>selected.includes(key)
 const pdf=has('maker')||has('template'),busy=!!progress
 const result=useMemo<Partial<ReturnType<typeof pageSet>>&{body?:ReturnType<typeof bagShape>,message?:string}>(()=>{
    if(plan&&!plan.spec.enabled)return {message:'Enable this bag to export it.'}
    if(!ready)return {message:'Waiting for the current layout…'}
    try{
      const body=bagShape(plan,o.side)
      return {body,...pageSet(ctx,i,o)}
    }catch(e){return {message:errorText(e)}}
 },[ctx,i,o,plan,ready])
 const set=(next:Partial<BagOptions>)=>{warn('');change({...settings,...next})}
 const stop=()=>{active.current?.abort();active.current=undefined}
 useLayoutEffect(()=>{
   tell('');warn('');show(false)
   if(plan!==lastPlan.current){
      // Removing a row can put a different bag of the same style at the
      // exact same index. Never carry its predecessor's opt-ins across.
      change({...defaults,side:plan?.spec.kind==='fork'?plan.spec.side:undefined})
      lastPlan.current=plan
   }
   return stop
 },[ready,plan,scene.doc])
 async function save(){
   if(active.current||!ready||!result.body||!selected.length)return
   const controller=new AbortController(),{signal}=controller
   active.current=controller
   warn('');tell('Preparing files…')
   try{
      const file=await bagFile(ctx,i,o,{
        progress:text=>{signal.throwIfAborted();tell(text)},
        step:body=>stepRequest(body,signal),
        glb:settings=>bagGlb(ctx,i,settings),
        proof:(face,side)=>panelProof(ctx,plan,face,side)
      })
      signal.throwIfAborted()
      tell('Choose where to save…')
      if(await saveOutput(file.name,file.ext,file.bytes))v.say('Saved '+file.name,'ok')
   }catch(e){if(!signal.aborted)warn(errorText(e))}
   finally{if(active.current===controller){active.current=undefined;tell('')}}
 }
 const {body,pages,maker,tiles,message}=result
 const kind=o.kind,isZip=kind==='zip'
 const unit=has('maker')?o.unit:v.prefs.unit
 const digits=has('maker')?o.digits:displayDigits(v.prefs.digits)
 const guides=isZip&&(has('dxf')||has('svg'))&&!!(plan?.zippers??q?.zippers)?.length
 return <div className="bagExport">
   <div className="bagSendBar">
     <div className="bagSendActions">
       {pdf&&<Button icon={Eye} onClick={()=>show(true)} disabled={busy||!pages?.length}>Preview PDF</Button>}
       {busy?<Button onClick={()=>{stop();tell('')}}>Cancel export</Button>:
       <Button kind="primary" icon={Download} onClick={save} disabled={!selected.length||!body}>
         {isZip?'Save ZIP':('Save '+bagFormats[kind].ext.toUpperCase())}
       </Button>}
     </div>
     {progress&&<p role="status" className="bagGuide">{progress}</p>}
     {error&&<div role="alert"><Hint warning>{error}</Hint></div>}
   </div>
   {message&&<Hint warning={ready}>{message}</Hint>}
   <fieldset disabled={busy}>
     {pair&&<Segment label="Fork bags to export" value={o.side||'both'} options={[['left','Left'],['right','Right'],['both','Pair']]} onChange={side=>set({side})}/>}
     {body&&<p className="bagGuide bagSendDims">
       {q.kind==='fork'?placementName(body.poses):'Selected bag'} · {[body.bounds.w,body.bounds.h,body.width].map(n=>fmtU(n,unit,digits)).join(' × ')} {unit}
     </p>}
     <div className="bagFieldGroup">
       <Segment label="Bag export" value={isZip?'zip':'single'} options={[['zip','Maker ZIP'],['single','Single file']]}
         onChange={k=>set({kind:k==='zip'?'zip':o.contents.length===1?o.contents[0]:'maker'})}/>
       {isZip?<div className="bagSendGrid" role="group" aria-label="Files in ZIP">
         {formats.map(key=><label key={key} title={bagFormats[key].info}>
           <input type="checkbox" checked={has(key)} onChange={e=>set({contents:e.currentTarget.checked?[...o.contents,key]:o.contents.filter(k=>k!==key)})}/>
           {bagFormats[key].label}
         </label>)}
         <span aria-live="polite">{selected.length} selected</span>
       </div>:<>
         <Select aria="Bag file format" value={o.kind} options={formats.map(k=>[k,bagFormats[k].label])} set={k=>set({kind:k as BagFormat})}/>
         <p className="bagGuide">{bagFormats[kind].info}</p>
       </>}
       {!selected.length&&<Hint>Choose at least one file.</Hint>}
      {q?.sideProfile&&<>
        {!isZip&&(has('dxf')||has('svg'))&&<Segment label="Outline view" value={o.projection??'front'}
          options={[[ 'front','Front outline'],['side','Side profile']]} onChange={projection=>set({projection})}/>}
        <p className="bagGuide">{isZip?'Includes a station table in mm. '+(has('dxf')||has('svg')?'Front and side outlines are separate files. ':''):''}The views show the finished shape. Develop flat patterns and add seams separately.</p>
      </>}
       {pdf&&<Select inline label="Paper" value={paper} set={k=>paperTo(k as Print['paper'])} options={['Letter','A4','Tabloid','A3',['Roll','Roll · fit template']]}/>}
       {has('maker')&&<>
         <div className="bagMakerUnits"><span>Maker PDF units</span>
           <Segment label="Maker PDF units" value={o.unit} options={[['mm','mm'],['in','in']]} onChange={unit=>set({unit})}/>
         </div>
         <Select inline label="Decimal places" aria="Maker decimal places" value={String(o.digits)} options={['0','1','2','3','4']} set={n=>set({digits:+n})}/>
         <p className="bagGuide">{bagRounding(o.unit,o.digits)}. CAD outlines keep full precision.</p>
       </>}
       {pdf&&pages&&<p className="bagGuide">{[maker?maker+' maker '+(maker===1?'page':'pages'):'',tiles?tiles+' fit '+(tiles===1?'sheet':'sheets'):''].filter(Boolean).join(' · ')}
         {tiles?' · Print at 100%':''}</p>}
     </div>
     {(has('maker')||has('glb')||guides)&&<div className="bagFieldGroup">
       <div className="bagGroupHead">Include in export</div>
       {has('maker')&&<>
         <Switch label="Bag name & notes" value={!!o.details} set={details=>set({details})}/>
         <Switch label="Installed position in PDF" value={!!o.bike} set={bike=>set({bike})}/>
       </>}
       {has('glb')&&<>
         <Switch label="Fasteners in GLB" value={o.attachments} set={attachments=>set({attachments})}/>
         <Switch label="Bike in GLB" value={o.onBike} set={onBike=>set({onBike})}/>
       </>}
       {guides&&<Switch label="Zipper references" value={!!o.zipperGuides} set={zipperGuides=>set({zipperGuides})}
           sub="Separate guides for the selected outlines. Keep them off the cutter."/>}
       {(has('maker')||has('glb'))&&q?.finish?.print&&<Switch label="Fabric artwork" value={o.art} set={art=>set({art})}
           sub={has('maker')?(isZip?'Adds image proofs to the PDF and ZIP.':'Adds image proofs to the PDF.'):undefined}/>}
       {(has('maker')||has('glb'))&&<p className="bagGuide bagSendPrivacy"><LockKeyhole size={13}/><span>Bike title and project notes stay private. Check custom material names, bag notes and artwork before sharing.</span></p>}
     </div>}
     {!!selected.length&&<p className="bagGuide">Add sewing allowances separately. {has('template')?'Verify the 100 mm scale on fit templates. ':''}
       {has('dxf')||has('svg')||has('step')||has('stl')?'CAD files use mm. ':''}{has('glb')?'GLB uses meters. ':''}
       {has('step')||has('stl')?'STEP and STL contain the outer shape only.':''}</p>}
   </fieldset>
   {preview&&pages?.length?<Preview scene={ctx} i={i} pages={pages} unit={o.unit} close={()=>show(false)}/>:null}
 </div>
}
