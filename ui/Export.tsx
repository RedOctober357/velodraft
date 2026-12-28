import {PrinterProfiles} from './PrinterProfiles'
import {directionsFor,printerState} from './printers'
import {PacketChanges} from './PacketChanges'
import {PacketCheck} from './PacketCheck'
import {PacketProof,PacketRecord,packetProof,packetLayout,copyLayout} from './print/changes'
import {byFile,issueCards} from './floor/cards'
import {journal} from './bench'
import {rememberPacket} from './packetHistory'
import {History} from 'lucide-react'
import {wrapSelection} from './print/wraps'
import {movingGuide} from './bridge'
import {guideArchive} from './guideKit'
import {kitSummary} from './print/guides'
import React,{useMemo,useState,useEffect,useRef} from 'react'
import {ChevronLeft,ChevronRight,FileDown,Printer,FileText,ScanLine,Download,Maximize2,Minimize2,ZoomIn,ZoomOut,Eye,AlertCircle,Settings2,ArrowUpRight,FileBox,FileSpreadsheet,Image,LayoutTemplate,ChevronDown,FolderOpen,Layers3,Check,LoaderCircle,Box,Paperclip,Focus,ArrowDownToLine,Save,ListOrdered,ClipboardCheck} from 'lucide-react'
import {useV} from './studio'
import {useShopCuts} from './Notching'
import {useSchedule,FeedSettings} from './Bends'
import {rpc,saveOutput,errorText,guideFiles} from './bridge'
import {pdfFile} from './print/pdf'
import {sheetSvg,SheetPreview} from './print/svg'
import {bagTitle} from './bagModel'
import {bagRounding} from './print/bags'
import {produce,Layout,jobs,Job,eligible,gather,needsNotch,Batch} from './print/book'
import {StayPair,trialStation,stationMax} from './rear'
import {tileLabel} from './print/tile'
import {Button,IconButton,Segment,Switch,NumberBox,Select,ModalBox,Section,Stat,Hint} from './Controls'
import {Print,tubeLabel,Shop,Schedule,shortName,Pattern,Doc} from './types'
import {fmt,compact,clamp,times} from './math'
import {Sheet} from './print/draft'
import {zipSync,strToU8} from 'fflate'
import {gapKey,hardware} from './print/gaps'
import {FrameOptions,frameDefault,FrameView} from './print/frame'
import {PacketPicker} from './PacketPicker'
import {scopeName} from './print/bench'
import {makePacket,packDefault,PackOptions,stayJob,millJob,forkJob,rockerJob} from './print/packet'
import {Exchange,OutputTabs,OutputType} from './output/Exchange'
import {TileMap,mapOf,MapSelection} from './TileMap'
import {StayMode} from './print/stays'
export {shopName as names} from './types'
import {shopName as names} from './types'
const initialFrame=(k:Job):FrameOptions=>k==='Full'?{...frameDefault,view:'frame',centers:true,dimensions:false,markup:false}:frameDefault
function PageNav({pages,index,move}:{pages:Sheet[],index:number,move:(n:number)=>void}){
 const current=pages[index],tile=current?.tile
 if(!current)return null
 const isPacket=pages[0]?.name==='Workshop packet'
 const sections=isPacket?[[0,'Contents'] as const,...pages[0].links.map(l=>[l.index,l.title] as const)]:[]
 const start=sections.filter(([n])=>n<=index).at(-1)?.[0]||0
 const check=pages.findIndex(p=>p.name==='Bench checklist')
 const multi=!isPacket&&tile&&tile.across*tile.down>1&&tile.across*tile.down<36
 const base=multi?index-tile.row*tile.across-tile.col:0
 return <div className="pagenav">
  {isPacket&&<div className="packetMove">
    <IconButton title="Packet contents" icon={ListOrdered} onClick={()=>move(0)} disabled={!index}/>
    {check>=0&&<IconButton title="Open bench checklist" icon={ClipboardCheck} onClick={()=>move(check)} disabled={index===check}/>}
    <Select aria="Packet section" value={String(start)} set={s=>move(+s)} options={sections.map(([n,label])=>[String(n),`${n+1} · ${label}`] as const)}/>
  </div>}
  {multi&&<div className="tileMap" style={{gridTemplateColumns:`repeat(${tile.across},1fr)`}}>{times(tile.across*tile.down).map(i=>{
   const name=tileLabel(Math.floor(i/tile.across),i%tile.across)
   return <button key={i} title={'Tile '+name} className={i+base===index?'viewing':''} onClick={()=>move(i+base)}>{name}</button>
  })}</div>}
  <span className="grow"/>
  <div className="pagenumber">
   <IconButton title="Previous sheet" icon={ChevronLeft} onClick={()=>move(index-1)} disabled={!index}/>
   <Select aria="Sheet number" value={String(index)} set={i=>move(+i)} options={pages.map((q,i)=>[String(i),`${i+1} of ${pages.length}   ·   ${q.name}`] as const)}/>
   <IconButton title="Next sheet" icon={ChevronRight} onClick={()=>move(index+1)} disabled={index===pages.length-1}/>
  </div>
 </div>
}
export function BookPreview({pages,error,index,move,skip,setSkip,map,toggle,fixed=false}:{fixed?:boolean,pages:Sheet[],error:string,index:number,move:(n:number)=>void,map:boolean,toggle:(state:boolean)=>void}&MapSelection){
 const [scale,zoom]=useState(1)
 const box=useRef<HTMLDivElement>(null),[size,resize]=useState({w:610,h:440})
 const q=pages[index]
 const tiles=useMemo(()=>mapOf(q,index),[q,index])
 const active=!!(tiles&&map)
 const inspect=(n:number)=>{move(n);toggle(false)}
 useEffect(()=>{
   if(!box.current)return
   const obs=new ResizeObserver(([r])=>resize({w:r.contentRect.width,h:r.contentRect.height}))
   obs.observe(box.current);return()=>obs.disconnect()
 },[])
 useEffect(()=>{box.current?.scrollTo(0,0)},[index])
 const k=q?Math.max(.01,Math.min((size.w-42)/q.w,(size.h-32)/q.h))*scale:1
 return <div className="bookview">
   <div className="bookcap">
    <b>{active?tiles?.raw.name:q?.name||'Drawing preview'}</b><div className="grow"/>
    {tiles&&!fixed&&<Button icon={active?FileText:LayoutTemplate} onClick={()=>toggle(!map)}>{active?'View sheet':'Tile map'}</Button>}
    {!active&&q&&<span>{compact(q.w)} × {compact(q.h)} mm</span>}
    {!active&&<><IconButton title="Zoom out" icon={ZoomOut} onClick={()=>zoom(clamp(scale-.3,1,5))} disabled={!q||scale<=1}/>
    <IconButton title="Fit sheet" icon={Maximize2} onClick={()=>zoom(1)}/>
    <IconButton title="Zoom in" icon={ZoomIn} onClick={()=>zoom(clamp(scale+.3,1,5))} disabled={!q||scale>=5}/></>}
   </div>
   <div ref={box} className="sheetscroll">
    {error?<div className="guideError"><AlertCircle size={22}/><h3>Check the drawing</h3><p>{error}</p></div>:active&&tiles?<TileMap view={tiles} skip={skip} setSkip={setSkip} move={inspect} width={size.w} height={size.h}/>:q?<div className="booktrack"><div className="bookleaf" style={{width:q.w*k,height:q.h*k}}><SheetPreview sheet={q}/>{q.links.map(({rect:r,index:n,title},i)=><button key={i} type="button" aria-label={'Jump to '+title} title={title} className="packetLink" onClick={()=>inspect(n)} style={{left:r.x*k,top:r.y*k,width:r.w*k,height:r.h*k}}/>)}</div></div>:<div className="pending">Preparing preview…</div>}
   </div>
   <PageNav pages={pages} index={index} move={inspect}/>
 </div>
}
import {usePacketMotion} from './linkage/useReport'
export function Export(){
 const v=useV(),{prefs,doc,s}=v,shop=prefs.shop,print=prefs.print
 const cuts=useShopCuts(),pats=cuts?.pats,runs=useSchedule()
 const [category,selectCategory]=useState<OutputType>(v.sub==='image'||v.sub==='cad'||v.sub==='data'?v.sub:v.sub.startsWith('data|')?'data':v.sub.startsWith('cad|')?'cad':'paper')
 const [requested,tubePick,expectedId]=(v.sub==='Fork builder'?'Fork':v.sub==='Cable routing'?'Cables':v.sub).split('|')
 const allowed=(kind:string)=>kind==='Bags'?s.bags.some(p=>p.spec.enabled):kind==='Hardware'||kind==='HardwareFull'?!s.motion&&!!(s.stayJoints?.length||doc.design.hoods?.length):kind==='Arms'?!!doc.design.linkage?.hardware.members:kind==='Rockers'?!!s.motion?.rockers?.length:kind==='Fork'||kind==='ForkFull'?!!doc.design.forkBuild:s.motion?!['Clearance','Rear','RearFull','Stays','Reliefs','Slayer','Bridges'].includes(kind):kind!=='Suspension'&&kind!=='Board'
 const {motion,error:motionError}=usePacketMotion(doc,true)
 const first=(Object.keys(jobs).includes(requested)&&allowed(requested)?requested:'Design') as Job
 const pick=(kind:Job)=>kind==='Hardware'||kind==='HardwareFull'?'all':kind==='Bridges'?(v.stay.startsWith('cs')?'cbr':'sbr'):kind==='Stays'?v.stay:kind==='Bends'||kind==='Strips'?tubePick||(['Stays','Design'].includes(v.page)?v.stay:v.id):kind==='Stock'?v.id:v.notch
 const activePair=v.stay.slice(0,2) as StayPair
 const wrapEnd=first==='Wrap'&&(expectedId==='A'||expectedId==='B')?expectedId:undefined
 const [opt,change]=useState<Layout>({kind:first,armMode:first==='Arms'&&tubePick==='guides'?'guides':undefined,armPick:first==='Arms'?expectedId:undefined,pair:activePair,station:v.probe[activePair],gap:v.gapSelection,frame:initialFrame(first),pack:first==='Pack'&&tubePick==='rockers'?rockerJob:first==='Pack'&&tubePick==='fork'?forkJob:first==='Pack'&&tubePick==='stay'?stayJob:first==='Pack'&&tubePick==='mill'?millJob:{...packDefault,...prefs.packet},id:first==='Pack'?v.notch:tubePick||pick(first),mode:'both',end:wrapEnd??v.end,record:true,onlyRecord:false,both:!wrapEnd,notch:false})
 const [sheet,show]=useState(0),[busy,work]=useState(''),[format,type]=useState('pdf')
 // Saving a named preset changes preferences without changing any sheets.
 const ctx=useMemo<Batch>(()=>({...v.data,shop,print,motion,rack:prefs.stockRack,bagUnit:prefs.unit,bagDigits:prefs.digits,pats:pats??[],runs,slayer:cuts?.slayer}),[v.data,shop,print,motion,prefs.stockRack,prefs.unit,prefs.digits,pats,runs,cuts])
 const {kind,id,mode,frame=frameDefault,pack=packDefault}=opt
 const pair=opt.pair??activePair
 const [one,choose]=useState(false),[map,toggle]=useState(first==='Full'||first==='RearFull')
 const [missing,omit]=useState<{doc:Doc,layout:string,indexes:Set<number>}>()
 const usesTubes=['Hardware','HardwareFull','Strips','Bends','Stays','Notching','Contacts','Guides','Stock','Wrap','Sleeve','Bridges'].includes(kind)
 const updateFrame=(partial:Partial<FrameOptions>)=>set({frame:{...frame,...partial}})
 const updatePack=(partial:Partial<PackOptions>)=>set({pack:{...pack,...partial}})
 const set=(p:Partial<Layout>)=>{change(old=>({...old,...p}));show(0);choose(false);if(p.kind)toggle(p.kind==='Full'||p.kind==='RearFull')}
 const paper=(p:Partial<Print>)=>v.pref({print:{...print,...p}})
 const options=eligible(ctx,kind)
 const multi:[string,string][]=kind==='Hardware'||kind==='HardwareFull'?[['all','All hardware ends']]:kind==='Bridges'?[['all','All bridges']]:[...(kind==='Stays'?[['stays','Both drive-side stays']]:[['main','Front triangle']]) as [string,string][],['all',kind==='Stays'?'All four stays':'All tubes']]
 const targets=[...options.map(k=>[k,names(k)] as [string,string]),...kind==='Sleeve'?[]:multi,...options.some(k=>k.startsWith('f'))&&kind!=='Sleeve'?[['fork','Fork only'] as [string,string]]:[],...!s.motion&&['Guides','Notching','Contacts','Wrap'].includes(kind)?[['stays','Rear triangle'] as [string,string]]:[]]
 const current=targets.some(t=>t[0]===id)?id:needsNotch(kind)?'':options[0]
 const {pages,error}=useMemo<{pages:Sheet[],error:string}>(()=>{
   if(s.motion&&!motion&&(kind==='Suspension'||kind==='Board'||kind==='Rockers'||kind==='Arms'||kind==='Pack'&&(doc.design.linkage?.hardware.members&&(pack.moving!==false||pack.movingFull||pack.movingWraps||pack.movingMarks||pack.movingGuides)||pack.pivotBoard||pack.gaps!==false||s.motion.rockers?.length&&(pack.rockers!==false||pack.rockerFull))))return {pages:[],error:motionError||''}
   if((['Hardware','HardwareFull','Slayer','Pack','Wrap','Sleeve','Notching','Contacts','Guides'].includes(kind)&&!pats)||(['Pack','Stays','Bends','Strips','Cut','Stock','Rack','Guides','Fork'].includes(kind)&&options.length&&!Object.keys(runs).length))return {pages:[],error:''}
   try{const pages=produce(ctx,needsNotch(kind)?{...opt,id:current}:opt);return {pages,error:pages.length?'':'This selection has no printable sheets.'}}catch(e){return {pages:[],error:errorText(e)}}
 },[ctx,opt,current,motionError])
 const [calibrating,calibrate]=useState(false)
 const [comparing,compare]=useState(first==='Pack'&&tubePick==='changes')
 const [reference,preserve]=useState<PacketRecord>()
 const [stamp,setStamp]=useState<{pages:Sheet[],proof:PacketProof}>()
 const proof=stamp?.pages===pages?stamp.proof:undefined
 const scope=scopeName(pack.scope||'all')
 const [proofIssue,proofError]=useState('')
 useEffect(()=>{
   let live=true
   proofError('')
   if(kind!=='Pack'||pages.length<2){setStamp(undefined);return}
   const handle=setTimeout(()=>packetProof(pages,doc,scope,packetLayout(pack,print)).then(proof=>{
      if(live)setStamp({pages,proof})
   }).catch(e=>{if(live)proofError(errorText(e))}),75)
   return ()=>{live=false;clearTimeout(handle)}
 },[doc,kind,pages,scope])
 const index=Math.min(sheet,Math.max(0,pages.length-1))
 // Keep a partial reprint through changes to the title block. A different
 // tube list, page order, scale or tile grid invalidates the old indices.
 const layout=useMemo(()=>JSON.stringify(pages.map(p=>[p.name,p.w,p.h,p.tile])),[pages])
 const skip=missing?.doc===doc&&missing.layout===layout?missing.indexes:new Set<number>()
 useEffect(()=>{if(missing&&pages.length&&(doc!==missing.doc||missing.layout!==layout))omit(undefined)},[layout,doc,pages,missing])
 const setSkip=(indexes:Set<number>)=>{choose(false);omit({doc,layout,indexes})}
 const selected=one&&pages.length>1?[pages[index]]:pages.filter((q,i)=>!skip.has(i))
 const review=kind==='Pack'?pages[0]?.review:undefined
 const kit=kitSummary(selected)
 const withKit=kind==='Guides'||kind==='Arms'&&opt.armMode==='guides'||kind==='Pack'&&(pack.guides||pack.movingGuides)
 const save=async(preview=false,includeFiles=false)=>{
   if(busy||!selected.length)return
   work(preview?'Opening…':'Saving…')
   try{
    const filing=kind==='Pack'?' Rev '+doc.revision+(pack.scope&&pack.scope!=='all'?' '+scopeName(pack.scope):''):kind==='Guides'?' Rev '+doc.revision:''
    const name=doc.name+filing+' '+(kind==='Guides'?'Tracing guides':jobs[kind])+(usesTubes&&tubeLabel[current]?' '+shortName(current):'')+(one&&pages.length>1?' sheet '+(index+1):skip.size?' selection':'')
    const complete=kind==='Pack'&&!one&&!skip.size
    const verified=complete&&proof
    const out=verified?verified.pages:one&&kind==='Pack'&&proof?[proof.pages[index]]:kind==='Pack'&&!one&&skip.size?makePacket(ctx,opt,skip):selected
    const record=verified?{...verified.record,at:Date.now()}:undefined
    let path:string|null
    if(includeFiles){
      const pdf=await pdfFile(out,doc,jobs[kind],record)
      const files=await guideArchive(doc,out,pdf,work,guideFiles,movingGuide)
      path=await saveOutput(name+(kind==='Guides'?'':' and guides'),'zip',files)
    }
    else if(preview||format==='pdf')path=await saveOutput(name,'pdf',await pdfFile(out,doc,jobs[kind],record),preview)
    else if(out.length===1)path=await saveOutput(name,'svg',sheetSvg(out[0]))
    else{
      const zip:Record<string,Uint8Array>={}
      out.forEach((page,i)=>zip['sheet-'+String(kind==='Pack'&&!one?i+1:pages.indexOf(page)+1).padStart(2,'0')+'.svg']=strToU8(sheetSvg(page)))
      path=await saveOutput(name,'zip',zipSync(zip,{level:5}))
    }
    if(path&&!preview&&v.path){
      const refs=out.flatMap(q=>q.cardRefs||[])
      if(refs.length){
        const book=journal(v.prefs)
        v.pref({book:{...book,issued:issueCards(book.issued||[],byFile(v.path||'',doc),refs,new Date().toISOString())}})
      }
    }
    if(path&&record&&!preview&&(format==='pdf'||includeFiles)){
      try{rememberPacket(record)}catch{v.say('Saved. Open the PDF to compare later. This PC could not remember it.');return}
    }
    if(path)v.say(preview?'Opened in your PDF viewer. Select Actual size to print.':'Saved '+path.split(/[\\/]/).at(-1),'ok')
   }catch(e){v.problem(e)}finally{work('')}
 }
 const jobOptions=Object.entries(jobs).filter(([kind])=>allowed(kind)) as [string,string][]
 const tiled=pages.some(q=>!!q.tile||q.scaleLabel.startsWith('1:1'))||kind==='Scale'
 const tabs={choice:category,change:selectCategory}
 const needed=directionsFor(selected)
 const profile=printerState(print,prefs.printers,needed)
 const showProfile=()=>calibrate(true)
 if(calibrating)return <PrinterProfiles required={needed} back={()=>calibrate(false)}/>
 if(category!=='paper')return <Exchange ctx={ctx} tabs={tabs} rear={kind==='Rear'||kind==='RearFull'?{pair,station:opt.station}:undefined} ready={!!pats&&(!s.motion||!!motion)&&(!eligible(ctx,'Bends').length||!!Object.keys(runs).length)}/>
 if(comparing&&kind==='Pack'&&proof)return <PacketChanges ctx={ctx} current={proof} original={reference} expected={tubePick==='changes'?expectedId:undefined}
   back={()=>{compare(false);preserve(undefined)}} restore={ref=>{
    if(!ref.layout)return
    const settings=copyLayout(ref.layout)
    preserve(ref);updatePack(settings.pack);paper(settings.print);omit(undefined)
   }}/>
 const preparing=kind==='Pack'&&pages.length>1&&!skip.size&&!proof&&!proofIssue
 const wrapIds=kind==='Wrap'&&pats?gather(ctx,kind,current):[]
 const selection=wrapSelection(pats||[],wrapIds,opt.both,opt.end)
 const singleWrap=wrapIds.length===1&&selection.rows[0]?.valid.length===1?selection.rows[0].valid[0]:undefined
 return <ModalBox units wide title="Print & export" extra="exportmodal" x={!busy} foot={<>
  <Button className={'proofButton'+(profile.warn?' check':'')} icon={profile.warn?AlertCircle:Settings2} title={profile.detail} aria-label="Printer profiles" disabled={!!busy} onClick={showProfile}><span>{profile.short}</span></Button>
  <span className="minor">{one&&pages.length>1?'Sheet '+(index+1)+' only':skip.size?selected.length+' of '+pages.length+' sheets':pages.length?pages.length+(pages.length===1?' sheet':' sheets'):''}{tiled?'  ·  Print at actual size':''}</span><div className="grow"/>
  <Button onClick={v.dismiss} disabled={!!busy}>Close</Button>
  <Button icon={Printer} onClick={()=>save(true)} disabled={!selected.length||!!busy||preparing}>Open to print</Button>
  {!!kit.count&&<Button icon={Box} kind="primary" disabled={!!busy||preparing} onClick={()=>save(false,true)}>PDF + STLs (.zip)</Button>}
  <Button icon={busy?LoaderCircle:Download} kind={kit.count?undefined:'primary'} disabled={!selected.length||!!busy||preparing} onClick={()=>save()}>{busy||('Save '+(format==='pdf'?'PDF':selected.length>1?'SVGs (.zip)':'SVG'))}</Button>
 </>}>
  <div className="exportpane">
   <div className="scroll" inert={!!busy}>
    <OutputTabs {...tabs}/>
    {kind==='Pack'&&<Button icon={History} className="packetJump" disabled={!proof||one||!!skip.size} onClick={()=>compare(true)}>Reprint changes</Button>}
    {kind==='Pack'&&(one||!!skip.size||proofIssue)&&<small className="reprintTip">{proofIssue?'Sheet codes unavailable. '+proofIssue:'Use all sheets and tiles to compare a packet.'}</small>}
    {kind==='Pack'&&<PacketCheck pages={pages} scope={pack.scope||'all'} print={print} printers={prefs.printers}
       one={one?index:undefined} skip={skip} sharingBike={v.sharing} go={n=>{show(n);toggle(false)}}/>}
    {kind!=='Pack'&&<Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack'})}>Workshop packet</Button>}
    {['Stays','Rear','RearFull','Bends','Strips','Slayer'].includes(kind)&&<Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack',pack:stayJob})}>Stay bench packet</Button>}
    {['Notching','Wrap','Sleeve','Guides'].includes(kind)&&<Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack',pack:millJob})}>Mill and wraps packet</Button>}
    <Section name="Drawing">
     <Select value={kind} set={k=>set({kind:k as Job,id:pick(k as Job),frame:initialFrame(k as Job)})} options={jobOptions} aria="Drawing type"/>
     {usesTubes&&!!options.length&&<Select value={current||''} set={id=>set({id})} options={current?targets:[['','Choose a notched tube'],...targets]} aria="Tubes to print"/>}
     {(kind==='Design'||kind==='Full')&&<>
       <Select label="View" inline value={frame.view} set={view=>updateFrame({view:view as FrameView})} options={[['bike','Bicycle'],['frame','Frame only'],['triangle','Main triangle'],['rider','With rider']]}/>
       <Switch label="Centerlines" value={frame.centers} set={centers=>updateFrame({centers})}/>
       <Switch label="Dimensions" value={frame.dimensions} set={dimensions=>updateFrame({dimensions})}/>
       <Switch label="100 mm grid" value={frame.grid} set={grid=>updateFrame({grid})}/>
       {doc.drawing.marks.length>0&&<Switch label="My drawing notes" value={frame.markup} set={markup=>updateFrame({markup})}/>}
       {kind==='Design'&&<Switch label="Frame color" value={frame.paint} set={paint=>updateFrame({paint})}/>}
      </>}
     {review&&(review.holds+review.omitted>0)&&<button className="packetAlert" type="button" aria-label="Review packet holds" onClick={()=>{show(review.page);toggle(false)}}>
       <AlertCircle size={17}/><span><b>{review.summary}</b><small>Review before using these sheets</small></span><ChevronRight size={14}/>
     </button>}
     {withKit&&<>
       <Hint warning={!!kit.held||!!kit.adjusted}>
         <b>{kit.count} guide{kit.count===1?'':'s'} · {kit.files} STL{kit.files===1?'':'s'}</b>
         {kit.held?' · '+kit.held+' held.':''}{kit.adjusted?' · '+kit.adjusted+' adjusted.':''}
         {kit.count?' Save the ZIP for the matching PDF and parts.':' Choose a sheet with an available guide.'}
       </Hint>
       <Section name="Tracing guide fit" open={kind==='Guides'}>
        <NumberBox label="Guide grip" v={shop.guide.body} min={5} max={180} step={1} set={body=>v.setShop({guide:{...shop.guide,body}})}/>
        <NumberBox label="Radial clearance" v={shop.guide.clearance} min={0} max={3} step={.05} digits={3} set={clearance=>v.setShop({guide:{...shop.guide,clearance}})}/>
        <NumberBox label="Wall thickness" v={shop.guide.wall} min={.8} max={10} step={.2} set={wall=>v.setShop({guide:{...shop.guide,wall}})}/>
        <Switch label="Split all guides" value={shop.guide.split} set={split=>v.setShop({guide:{...shop.guide,split}})}/>
        <small>Uses your guide settings. Shortens the grip before bends or profile changes and splits narrowing bores. Cards show each adjustment. Test rings are separate in Notching.</small>
       </Section>
     </>}
     {kind==='Arms'&&<>
       <Select label="Arm sheets" value={opt.armMode??'all'} options={[['all','Records + all 1:1 sheets'],['record','Records only'],['layout','Shape layouts · 1:1'],['marks','Bend strips · 1:1'],['wrap','End wraps · 1:1'],['guides','Tracing guides · PDF + STL']]} set={value=>set({armMode:value as Layout['armMode']})}/>
       <Select label="Which tubes" value={opt.armPick??'all'} options={([['all','All custom arms'],...Object.keys(doc.design.linkage?.hardware.members??{}).flatMap(k=>[[k,k+' · pair'],[k+'-D',k+' · drive'],[k+'-N',k+' · non-drive']])]) as [string,string][]} set={armPick=>set({armPick})}/>
       <Hint>Mark from the first pivot toward the second. Keep that order on both wraps. Resolve any hold before using a cut line.</Hint>
       <Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack',pack:rockerJob})}>Add to suspension packet</Button>
     </>}
     {kind==='Board'&&<>
       <Select label="Pivot board sheets" value={opt.boardSet||'all'} options={[['all','Board, cards & guide'],['frame','Board & guide'],['cards','Cards, gauge & guide'],['list','Coordinates only']]} set={boardSet=>set({boardSet:boardSet as Layout['boardSet']})}/>
       <Hint>Keep the board still and the printed side of each link toward you. Set E to F with the gauge. Verify both grid axes at actual size. Paper mock-up only.</Hint>
       <Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack',pack:{...rockerJob,pivotBoard:true}})}>Add to suspension packet</Button>
     </>}
     {kind==='Rockers'&&<>
       <Switch label="Include 1:1 plates" value={opt.rockerFull!==false} set={rockerFull=>set({rockerFull})}/>
       <Hint warning={motion?.hardware.rockers.some(p=>p.cutHolds.length+p.fitHolds.length>0)}>Two plates per rocker. Look for separate faces when pockets open on opposite sides. Held pairs get review pages only. Check both scale bars at 100%.</Hint>
       <Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack',pack:rockerJob})}>Suspension bench packet</Button>
     </>}
     {kind==='Pack'&&<PacketPicker pack={pack} update={updatePack}/>}
     {kind==='HardwareFull'&&<Hint>Lay the part outside face up for the side view. Check the axle or BB center and both scale bars. These show interface positions only. Resolve draft dimensions and holds before machining.</Hint>}
     {kind==='Hardware'&&<Hint>Square cuts, stop gaps and engagement marks for plugs and sockets. Hooded dropouts include the contact chart. Resolve every hold before cutting.</Hint>}
     {kind==='Slayer'&&<Hint>Both pairs use the saved fixture dimensions. Includes dropout cuts when flanges are defined. Review each hold before setup.</Hint>}
     {kind==='Clearance'&&<Select label="Highlight" value={s.gaps.some(c=>gapKey(c)===opt.gap)?opt.gap!:'min'} set={gap=>set({gap})} options={[['min','Lowest clearance'],...s.gaps.map(c=>[gapKey(c),names(c.id)+' · '+hardware(ctx,c)] as [string,string])]}/>}
     {kind==='Reliefs'&&<Hint warning={s.reliefs.some(x=>x.spec.enabled&&x.holds.length>0)}>Records include every active relief. A hold omits the 1:1 relief outline of that stay. The regular bend drawing shows the unmodified tube.</Hint>}
     {(kind==='Fork'||kind==='ForkFull')&&<><Hint>{kind==='Fork'?'The fixture page uses your shop zeros. Review the cut schedule and measured stock separately.':'Print both projections and the true bend planes at 100%. Match the marks and check the scale bar.'}</Hint>
     <Button icon={Layers3} className="packetJump" onClick={()=>set({kind:'Pack',pack:forkJob})}>Fork bench packet</Button></>}
     {kind==='Bags'&&<>
       <Select aria="Bags to print" value={opt.bagId??'all'} options={[[ 'all','All enabled bags'],...s.bags.flatMap((p,i)=>p.spec.enabled?[[String(i+1),(i+1)+' · '+bagTitle(p.spec)] as const]:[])]} set={bagId=>set({bagId})}/>
       <Select aria="Bag pages" value={opt.bagMode??'maker'} options={[[ 'maker','Maker drawings'],['template','Full-size templates'],['both','Drawings and templates']]} set={n=>set({bagMode:n as Layout['bagMode']})}/>
       <Hint>{opt.bagMode!=='template'&&bagRounding(prefs.unit,prefs.digits)+'. '}The 1:1 template uses a 100 mm scale check. Add sewing allowances separately. Use the bag designer for artwork proofs and full-precision CAD outlines.</Hint>
     </>}
     {kind==='Cables'&&<Hint>One route per sheet, including suggested runs. Hidden and inactive runs are skipped. Actual tube marks are on the cable fitting schedule.</Hint>}
     {kind==='Bands'&&<Hint warning={s.routes.some(x=>x.spec.enabled&&!x.band)}>Bands cover straight, round sections only. Review the fitting schedule for held or omitted marks.</Hint>}
     {kind==='Fixture'&&<Switch label="Include tooling sheet" value={!!opt.tooling} set={tooling=>set({tooling})}/>}
     {kind==='Fixture'&&<Hint>Fixture scale readings include the corrections saved on this PC. Verify zero before setting the jig.</Hint>}
     {(kind==='Rear'||kind==='RearFull')&&<>
        <Segment label="Installed pair" options={[['cs','Chainstays'],['ss','Seatstays']]} value={pair} onChange={p=>set({pair:p,station:v.probe[p]})}/>
        <NumberBox label="From axle" min={0} max={stationMax(ctx)} v={clamp(opt.station??trialStation(ctx,pair),0,stationMax(ctx))} set={station=>set({station})}/>
        <Button onClick={()=>set({station:undefined})}>At nearest tire gap</Button>
        <Switch label="Full-size plan" value={kind==='RearFull'} set={full=>set({kind:full?'RearFull':'Rear'})}/>
        <Hint>Distance is horizontal from the rear axle. The plan shows installed projections up to the joint centers.</Hint>
     </>}
     {kind==='Stays'&&<>
      <Select label="Views" inline value={mode} set={mode=>set({mode:mode as StayMode})} options={[['both','Side + leveled top'],['bare','Clean outlines'],['side','Side only'],['plan','Leveled top only'],['pair','Pair on centerline']]}/>
      <Switch label="Include bender record" value={opt.record} set={record=>set({record})}/>
     </>}
     {kind==='Contacts'&&<Hint>Inspection view with the single stripe at 12. Use the mill sheet for the actual vise setup. Held ends have no cut settings.</Hint>}
    {kind==='Notching'&&<>
      <Segment label="Angle display" value={shop.angle} onChange={angle=>v.setShop({angle})} options={[['included','Included'],['off','Off square']]}/>
      <Switch label="Include paper wraps" value={opt.notch} set={notch=>set({notch})}/>
     </>}
     {(kind==='Wrap'||kind==='Sleeve')&&<Switch label="Full-length wrap" value={kind==='Sleeve'} set={full=>set({kind:full?'Sleeve':'Wrap',id:options.includes(current)?current:'',both:true})}/>}
     {kind==='Sleeve'&&<Hint>For straight, constant sections. Match the crosses before trimming. Measure the finished length from the longest tip at each end.</Hint>}
     {kind==='Wrap'&&!!wrapIds.length&&<Segment label="End selection" value={opt.both?'both':opt.end} onChange={q=>set({both:q==='both',end:q==='B'?'B':'A'})} options={[['both','Both ends'],['A','A only'],['B','B only']]}/>}
     {singleWrap&&<Hint>This sheet shows end {singleWrap.end} only.</Hint>}
     {!!selection.omitted.length&&<Hint warning>{selection.rows.length
       ?<>Excluded from wraps · {selection.omitted.map(p=>(wrapIds.length>1?shortName(p.id):names(p.id))+' / '+p.end).join(', ')}. {selection.omitted.length===1?selection.omitted[0].reason:'Check each joint in Notching.'}</>
       :'No wrap for this selection. Check the joint or choose another end.'}</Hint>}
    </Section>
    {kind==='Rack'&&<Button icon={ClipboardCheck} onClick={()=>{v.setSub('');v.setModal('rack')}}>Edit tube rack</Button>}
    {['Stays','Strips','Bends','Cut','Rack','Stock','Guides','Pack'].includes(kind)&&<Section name="Feed & datum" open={false}><FeedSettings/></Section>}
    <Section name="Output">
     {!!skip.size&&<Button icon={Layers3} onClick={()=>setSkip(new Set())}>Restore {skip.size} skipped</Button>}
     {pages.length>1&&<Switch label={'Only sheet '+(index+1)+' of '+pages.length} value={one} set={yes=>{choose(yes);if(yes){toggle(false);omit(undefined)}}}/>}
     {kind==='Pack'&&!!skip.size&&<Hint warning>Preview numbers include skipped tiles. The saved packet lists the reduced set and renumbers the pages and links.</Hint>}
     {(!map||!mapOf(pages[index],index))&&skip.has(index)&&<Hint warning>This sheet is currently excluded.</Hint>}
     <Segment label="File type" value={format} onChange={type} options={[['pdf','PDF'],['svg','SVG']]}/>
     {profile.printer&&<button type="button" className={'paperStatus'+(profile.warn?' check':'')} onClick={showProfile}><Settings2 size={16}/>{profile.detail}</button>}
     <Select label="Paper" inline value={print.paper} set={paperKey=>paper({paper:paperKey as Print['paper']})} options={['Letter','A4','A3','Tabloid',['Roll','Custom roll']]}/>
     <NumberBox label="Margin" v={print.margin} set={margin=>paper({margin})} min={5} max={22}/>
     {pages.some(q=>q.tile)&&print.paper!=='Roll'&&<NumberBox label="Page overlap" min={6} max={30} v={print.overlap} set={overlap=>paper({overlap})}/>}
     {kind==='Scale'&&<Button icon={Settings2} onClick={showProfile}>Record test measurements</Button>}
     {tiled&&<Hint>Full-size geometry. Select 100% or Actual size. Check the 100 mm line with a ruler before marking material.</Hint>}
     <label className="fieldLabel">Title block<input className="field" maxLength={48} value={print.stamp} onChange={e=>paper({stamp:e.target.value})}/></label>
    </Section>
   </div>
   <BookPreview pages={proof&&!skip.size?proof.pages:pages} error={error} index={index} move={show} map={map&&!one} toggle={show=>{toggle(show);choose(false)}} skip={skip} setSkip={setSkip}/>
  </div>
 </ModalBox>
}

