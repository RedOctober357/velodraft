import React,{useMemo,useState,useEffect,useRef} from 'react'
import {ChevronLeft,ChevronRight,FileDown,Printer,FileText,ScanLine,Download,Maximize2,Minimize2,ZoomIn,ZoomOut,Eye,AlertCircle,Settings2,ArrowUpRight,FileBox,FileSpreadsheet,Image,LayoutTemplate,ChevronDown,FolderOpen,Layers3,Check,LoaderCircle,Box,Paperclip,Focus,ArrowDownToLine,Save} from 'lucide-react'
import {useV} from './studio'
import {usePatterns} from './Notching'
import {useSchedule} from './Bends'
import {rpc,saveOutput,errorText} from './bridge'
import {pdfFile} from './print/pdf'
import {sheetSvg,SheetPreview} from './print/svg'
import {produce,Layout,jobs,Job,eligible,Batch} from './print/book'
import {tileLabel} from './print/tile'
import {Button,IconButton,Segment,Switch,NumberBox,Select,ModalBox,Section,Stat,Hint} from './Controls'
import {Print,tubeLabel,Shop,Schedule,shortName,Pattern,Doc} from './types'
import {fmt,compact,clamp,times} from './math'
import {Sheet} from './print/draft'
import {zipSync,strToU8} from 'fflate'
import {StayMode} from './print/stays'
export const names=(key:string)=>tubeLabel[key]+(['cs','ss'].includes(key)?' · drive':'')
function PageNav({pages,index,move}:{pages:Sheet[],index:number,move:(n:number)=>void}){
 const current=pages[index],tile=current?.tile
 if(!current)return null
 const multi=tile&&tile.across*tile.down>1&&tile.across*tile.down<36
 const base=multi?index-tile.row*tile.across-tile.col:0
 return <div className="pagenav">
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
export function BookPreview({pages,error,index,move}:{pages:Sheet[],error:string,index:number,move:(n:number)=>void}){
 const [scale,zoom]=useState(1)
 const box=useRef<HTMLDivElement>(null),[size,resize]=useState({w:610,h:440})
 const q=pages[index]
 useEffect(()=>{
   if(!box.current)return
   const obs=new ResizeObserver(([r])=>resize({w:r.contentRect.width,h:r.contentRect.height}))
   obs.observe(box.current);return()=>obs.disconnect()
 },[])
 useEffect(()=>{box.current?.scrollTo(0,0)},[index])
 const k=q?Math.max(.01,Math.min((size.w-42)/q.w,(size.h-32)/q.h))*scale:1
 return <div className="bookview">
   <div className="bookcap">
    <b>{q?.name||'Drawing preview'}</b><div className="grow"/>
    {q&&<span>{compact(q.w)} × {compact(q.h)} mm</span>}
    <IconButton title="Zoom out" icon={ZoomOut} onClick={()=>zoom(clamp(scale-.3,1,5))} disabled={!q||scale<=1}/>
    <IconButton title="Fit sheet" icon={Maximize2} onClick={()=>zoom(1)}/>
    <IconButton title="Zoom in" icon={ZoomIn} onClick={()=>zoom(clamp(scale+.3,1,5))} disabled={!q||scale>=5}/>
   </div>
   <div ref={box} className="sheetscroll">
    {error?<div className="guideError"><AlertCircle size={22}/><h3>Check the drawing</h3><p>{error}</p></div>:q?<div className="booktrack"><div className="bookleaf" style={{width:q.w*k,height:q.h*k}}><SheetPreview sheet={q}/></div></div>:<div className="pending">Preparing preview…</div>}
   </div>
   <PageNav pages={pages} index={index} move={move}/>
 </div>
}
export function Export(){
 const v=useV(),{prefs,doc,s}=v,shop=prefs.shop,print=prefs.print
 const pats=usePatterns(),runs=useSchedule()
 const first=(Object.keys(jobs).includes(v.sub)?v.sub:'Cut') as Job
 const pick=(kind:Job)=>kind==='Stays'?v.stay:kind==='Bends'||kind==='Stock'?v.id:v.notch
 const [opt,change]=useState<Layout>({kind:first,id:pick(first),mode:'both',end:v.end,record:true,onlyRecord:false,both:true,notch:false})
 const [sheet,show]=useState(0),[busy,work]=useState(''),[format,type]=useState('pdf')
 const ctx=useMemo<Batch>(()=>({...v.data,prefs,shop,print,pats:pats??[],runs}),[v.data,prefs,pats,runs])
 const {kind,id,mode}=opt
 const set=(p:Partial<Layout>)=>{change(old=>({...old,...p}));show(0)}
 const paper=(p:Partial<Print>)=>v.pref({print:{...print,...p}})
 const options=eligible(ctx,kind)
 const multi:[string,string][]=[...(kind==='Stays'?[['stays','Both drive-side stays']]:[['main','Front triangle']]) as [string,string][],['all',kind==='Stays'?'All four stays':'All tubes']]
 const targets=[...options.map(k=>[k,names(k)] as [string,string]),...multi]
 const current=targets.some(t=>t[0]===id)?id:options[0]
 const {pages,error}=useMemo<{pages:Sheet[],error:string}>(()=>{
   if(!pats||!Object.keys(runs).length)return {pages:[],error:''}
   try{return {pages:produce(ctx,opt),error:''}}catch(e){return {pages:[],error:errorText(e)}}
 },[ctx,opt])
 const index=Math.min(sheet,Math.max(0,pages.length-1))
 const save=async(preview=false)=>{
   if(busy||!pages.length)return
   work(preview?'Opening…':'Saving…')
   try{
    const name=doc.name+' '+jobs[kind]+(!['Fixture','Cut'].includes(kind)&&tubeLabel[current]?' '+shortName(current):'')
    let path:string|null
    if(preview||format==='pdf')path=await saveOutput(name,'pdf',await pdfFile(pages,doc,jobs[kind]),preview)
    else if(pages.length===1)path=await saveOutput(name,'svg',sheetSvg(pages[0]))
    else{
      const zip:Record<string,Uint8Array>={}
      pages.forEach((page,i)=>zip['sheet-'+String(i+1).padStart(2,'0')+'.svg']=strToU8(sheetSvg(page)))
      path=await saveOutput(name,'zip',zipSync(zip,{level:5}))
    }
    if(path)v.say(preview?'Opened in your PDF viewer. Select Actual size to print.':'Saved '+path.split(/[\\/]/).at(-1),'ok')
   }catch(e){v.problem(e)}finally{work('')}
 }
 const jobOptions=Object.entries(jobs) as [string,string][]
 const tiled=pages.some(q=>!!q.tile)
 const endOptions=pats?.filter(p=>p.id===current)||[]
 return <ModalBox wide title="Print & export" extra="exportmodal" x={!busy} foot={<>
  <span className="minor">{pages.length?pages.length+(pages.length===1?' sheet':' sheets'):''}{tiled?'  ·  Print at actual size':''}</span><div className="grow"/>
  <Button onClick={v.dismiss} disabled={!!busy}>Close</Button>
  <Button icon={Printer} onClick={()=>save(true)} disabled={!pages.length||!!busy}>Open to print</Button>
  <Button icon={busy?LoaderCircle:Download} kind="primary" disabled={!pages.length||!!busy} onClick={()=>save()}>{busy||('Save '+(format==='pdf'?'PDF':pages.length>1?'SVGs (.zip)':'SVG'))}</Button>
 </>}>
  <div className="exportpane">
   <div className="scroll">
    <Section name="Drawing">
     <Select value={kind} set={k=>set({kind:k as Job,id:pick(k as Job)})} options={jobOptions} aria="Drawing type"/>
     {!['Fixture','Cut'].includes(kind)&&<Select value={current||''} set={id=>set({id})} options={targets} aria="Tubes to print"/>}
     {kind==='Fixture'&&<Hint>Fixture scale readings include the corrections saved on this PC. Verify zero before setting the jig.</Hint>}
     {kind==='Stays'&&<>
      <Select label="Views" inline value={mode} set={mode=>set({mode:mode as StayMode})} options={[['both','Side + auxiliary'],['bare','Clean outlines'],['side','Side only'],['plan','Auxiliary only'],['pair','Pair on centerline']]}/>
      <Switch label="Include bender record" value={opt.record} set={record=>set({record})}/>
     </>}
     {kind==='Notching'&&<>
      <Segment label="Angle display" value={shop.angle} onChange={angle=>v.setShop({angle})} options={[['included','Included'],['off','Off square']]}/>
      <Switch label="Include paper wraps" value={opt.notch} set={notch=>set({notch})}/>
     </>}
     {kind==='Wrap'&&endOptions.length>1&&<Segment label="End selection" value={opt.both?'both':opt.end} onChange={q=>set({both:q==='both',end:q==='B'?'B':'A'})} options={[['both','Both ends'],['A','A only'],['B','B only']]}/>}
     {kind==='Wrap'&&pats?.some(p=>p.issue&&(id==='all'||p.id===current))&&<Hint warning>A joint needs review. Only verified ends can be printed.</Hint>}
    </Section>
    <Section name="Output">
     <Segment label="File type" value={format} onChange={type} options={[['pdf','PDF'],['svg','SVG']]}/>
     <Select label="Paper" inline value={print.paper} set={paperKey=>paper({paper:paperKey as Print['paper']})} options={['Letter','A4','A3','Tabloid',['Roll','Custom roll']]}/>
     <NumberBox label="Margin" v={print.margin} set={margin=>paper({margin})} min={5} max={22}/>
     {tiled&&print.paper!=='Roll'&&<NumberBox label="Page overlap" min={6} max={30} v={print.overlap} set={overlap=>paper({overlap})}/>}
     {tiled&&<Hint>Full-size geometry. Select 100% or Actual size. Check the 100 mm line with a ruler before marking material.</Hint>}
     <label className="fieldLabel">Title block<input className="field" maxLength={48} value={print.stamp} onChange={e=>paper({stamp:e.target.value})}/></label>
    </Section>
   </div>
   <BookPreview pages={pages} error={error} index={index} move={show}/>
  </div>
 </ModalBox>
}

