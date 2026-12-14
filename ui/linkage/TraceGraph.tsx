import React,{useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,Check,Download,ImagePlus,Maximize2,Minimize2,Trash2,Undo2} from 'lucide-react'
import {Button,IconButton,Hint,Select,Switch} from '../Controls'
import {useV} from '../studio'
import {saveOutput,errorText,rpc} from '../bridge'
import {compact} from '../math'
import {Axis,Pair,Report,probes,val} from './model'
import {compareFields,fieldKeys,Key} from './compare'
import {useStudy} from './session'
import {chart,chartEnd,maxDots,tickNames,Ticks,traceCsv,graphInput,TraceRow,TraceSetup} from './trace'
import {loadRaster,practiceRaster} from './traceImage'
import {TracePlot} from './TracePlot'
import './trace.css'

type History={dots:Pair[],locations:(number|undefined)[],step:number}
type Picture={image:HTMLCanvasElement,practice:boolean}
const blank=(practice=false):TraceSetup=>({
 axis:practice?'shockPercent':'travel',channel:'lr',pixels:1,dots:[],
 ticks:(practice?['0','100','2','3.2']:['','','','']).map(value=>({value})) as Ticks
})
function calibration(ticks:Ticks){
 try{return {ready:chart(ticks)}}catch(e){return {error:errorText(e)}}
}
const nextStep=(t:Ticks)=>{
 const i=t.findIndex(v=>v.at==null)
 return i===-1?4:i
}

export function TraceGraph({active,normcalc,r,pending}:{active:boolean,normcalc:boolean,r:Report,pending:boolean}){
 const v=useV(),{scene,busy}=useStudy(),doc=scene.doc
 const [source,setSource]=useState<Picture>()
 const [setup,update]=useState<TraceSetup>(()=>blank())
 const [step,aim]=useState(0),[past,history]=useState<History[]>([])
 const [overlay,draw]=useState(false),[full,expand]=useState(false)
 const [working,load]=useState(false),[notice,tell]=useState(''),[focus,select]=useState<number>()
 const [solved,store]=useState<{doc:typeof doc,setup:TraceSetup,normcalc:boolean,rows?:TraceRow[],error?:string}>()
 const [confirm,ask]=useState(false)
 const reader=useRef<HTMLInputElement>(null),nonce=useRef(0)
 const current=solved?.setup===setup&&solved.doc===doc&&solved.normcalc===normcalc&&!pending?solved:undefined
 const {ticks,channel,dots,axis}=setup,field=compareFields[channel]
 const cal=useMemo(()=>calibration(ticks),[ticks])
 const change=(patch:Partial<TraceSetup>)=>{update(s=>({...s,...patch}));tell('');ask(false)}
 const start=(newSource?:Picture)=>{
    nonce.current++
    setSource(newSource);update(blank(newSource?.practice));aim(0);history([]);ask(false)
    tell('');store(undefined);select(undefined);draw(false);expand(false);load(false)
 }
 useEffect(()=>{
    start()
    return ()=>{nonce.current++}
 },[doc])
 async function open(file:Blob){
   const tick=++nonce.current
   load(true);tell('')
   try{
      const image=await loadRaster(file)
      if(nonce.current===tick)start({image,practice:false})
   }catch(e){if(nonce.current===tick){tell(errorText(e));load(false)}}
 }
 useEffect(()=>{
   if(!active||source||working||v.modal)return
   const paste=(e:ClipboardEvent)=>{
      const image=e.clipboardData?.files[0]
      if(!image?.type.startsWith('image/'))return
      e.preventDefault();open(image)
   }
   window.addEventListener('paste',paste)
   return ()=>window.removeEventListener('paste',paste)
 },[active,source,working,doc,v.modal])
 useEffect(()=>{
   if(!active||busy||pending||!dots.length||!cal.ready)return
   let live=true
   const timer=setTimeout(async()=>{
     try{
       const {rows}=await rpc<{rows:TraceRow[]}>('check_graph',{design:doc.design,graph:graphInput(setup,normcalc)})
       if(live)store({doc,setup,normcalc,rows})
     }catch(e){if(live)store({doc,setup,normcalc,error:errorText(e)})}
   },110)
   return ()=>{live=false;clearTimeout(timer)}
 },[active,busy,r,doc,setup,cal,normcalc,pending])
 const snapshot=()=>{
   history(list=>[...list.slice(-149),{locations:ticks.map(t=>t.at),dots,step}])
   select(undefined)
 }
 const undo=()=>{
   const top=past.at(-1)
   if(!top)return
   history(past.slice(0,-1));aim(top.step);select(undefined)
   change({dots:top.dots,ticks:ticks.map((t,i)=>({...t,at:top.locations[i]})) as Ticks})
 }
 const put=(p:Pair)=>{
   if(step<4){
     snapshot()
     const moved=ticks.map((t,j)=>step===j?{...t,at:p[step<2?0:1]}:t) as Ticks
     change({ticks:moved});aim(nextStep(moved))
   }else if(!cal.ready)tell(cal.error||'Check the tick values first.')
   else if(dots.length>=maxDots)tell('Compare up to '+maxDots+' points. Save the CSV before continuing.')
   else{snapshot();change({dots:[...dots,p]})}
 }
 const setValue=(i:number,value:string)=>change({ticks:ticks.map((t,j)=>i===j?{...t,value}:t) as Ticks})
 const remove=(i:number)=>{snapshot();change({dots:dots.filter((_,j)=>j!==i)})}
 const selectAxis=(axis:Axis)=>change({axis,...channel===axis?{channel:'lr' as Key}:{}})
 const save=async()=>{
    if(!source||!current?.rows?.length)return
    try{
      const {practice,image}=source
      const data=traceCsv(setup,current.rows,practice,image.width,image.height,normcalc)
      const path=await saveOutput(doc.name+' - '+(practice?'Practice ':'')+'Graph readings','csv',data)
      if(path)v.say('Saved '+path,'ok')
    }catch(e){v.problem(e)}
 }
 const unit=axis.endsWith('Percent')?'%':'mm',delta=field.unit==='%'?'pp':field.unit
 const rows=current?.rows
 const direction=step===4?'Click the curve to record readings':(step<2?'Click a vertical grid line':'Click a horizontal grid line')+' for '+tickNames[step]+(ticks[step].value?' at '+ticks[step].value+' '+(step<2?unit:field.unit):'')
 return <div className="motionPaper trGraph" data-testid="trace-graph">
   {!source?<div className="trStart">
     <ImagePlus size={30}/>
     <h2>Check a graph image</h2>
     <p>Open a straight-on screenshot with linear X and Y axes. Click two ticks on each axis, then pick points on one curve.</p>
     <div className="trTools">
       <input type="file" hidden accept="image/png,image/jpeg,image/bmp,.bmp" ref={reader} aria-label="Graph image file" onChange={e=>{
          const file=e.target.files?.[0]
          if(file)open(file)
          e.target.value=''
       }}/>
       <Button icon={ImagePlus} kind="primary" disabled={working} onClick={()=>reader.current?.click()}>{working?'Opening…':'Choose image'}</Button>
       <Button disabled={working} onClick={()=>start({image:practiceRaster(),practice:true})}>Practice graph</Button>
     </div>
     <small>Or paste with Ctrl+V · PNG, JPEG or BMP · up to 16 MB</small>
     <p>Use images you have permission to read. The chart stays on this device. Save readings as a CSV before leaving Check data or changing the bike.</p>
     {notice&&<Hint warning>{notice}</Hint>}
   </div>:<>
     <div className="trTop">
       <div>
         <h3>{source.practice?'Practice graph':'Graph image'}</h3>
         <small>{source.practice?'Invented curve · at 50% shock the reference is 2.60×':'Temporary · only your marked values go into the CSV'}</small>
       </div>
       {confirm?<div className="trTools">
         <span>Discard image and marks?</span>
         <Button onClick={()=>ask(false)}>Cancel</Button>
         <Button onClick={()=>start()}>Discard</Button>
       </div>:<Button icon={ArrowLeft} kind="quiet" onClick={()=>past.length||dots.length?ask(true):start()}>Change image</Button>}
     </div>
     <div className="trAxes">
       <Select label="X axis" value={axis} set={k=>selectAxis(k as Axis)} options={Object.entries(probes)}/>
       <Select label="Y axis" value={channel} set={k=>change({channel:k as Key})} options={fieldKeys.filter(k=>k!==axis).map(k=>[k,compareFields[k].label+' · '+compareFields[k].unit] as const)}/>
       <Select label="Pixel allowance" value={String(setup.pixels)} set={s=>change({pixels:Number(s)})} options={[.5,1,2,3,5].map(x=>[String(x),'±'+x+' px'] as const)}/>
     </div>
     <p>Enter the outer tick values and mark each line on the image. Use widely spaced ticks that bracket your readings.</p>
     <div className="trTicks">{ticks.map((t,i)=><div className={i<2?'trX':'trY'} key={i} data-active={step===i}>
       <button type="button" aria-pressed={step===i} aria-label={'Mark '+tickNames[i]} onClick={()=>{aim(i);tell('')}}>
        {t.at!=null&&<Check size={14}/>} {tickNames[i]}
       </button>
       <input aria-label={tickNames[i]+' value'} inputMode="decimal" placeholder={['Left','Right','Lower','Upper'][i]} value={t.value} onChange={e=>setValue(i,e.target.value)}/>
     </div>)}</div>
     <div className="trTop trInstruction">
       <b aria-live="polite">{step<4?(step+1)+' / 4 · '+direction:cal.ready?direction:cal.error}</b>
       <div className="trTools">
        {step<4&&cal.ready&&<Button kind="quiet" onClick={()=>aim(4)}>Mark curve</Button>}
        <IconButton icon={Undo2} title="Undo last mark" disabled={!past.length} onClick={undo}/>
        <IconButton icon={full?Minimize2:Maximize2} title={full?'Fit image':'View at image size'} onClick={()=>expand(!full)}/>
       </div>
     </div>
     <TracePlot image={source.image} chart={cal.ready} setup={setup} step={step} report={r} overlay={overlay&&!pending} full={full} put={put} undo={undo} selected={focus??dots.length-1}/>
     <div className="trTop trCompare">
       <Switch value={overlay} set={draw} disabled={!cal.ready} label="Show model curve" sub={'Dashed orange · up to '+compact(chartEnd(axis,r),3)+' '+unit}/>
       <div className="trTools">
         {!!dots.length&&<Button disabled={!current?.rows||busy} onClick={save} icon={Download}>Graph CSV</Button>}
       </div>
     </div>
     {(notice||current?.error)&&<Hint warning>{notice||current?.error}</Hint>}
     {!cal.ready&&dots.length>0&&<Hint warning>Finish calibration to recalculate the marked points.</Hint>}
     {!!dots.length&&cal.ready&&!pending&&!current&&<small>Solving {dots.length} positions…</small>}
     {rows&&<>
       <h3>{rows.length} marked · {rows.filter(t=>t.status==='Review').length} to review · {rows.filter(t=>!t.range).length} unavailable</h3>
       <p>Δ is Velodraft minus image in {delta}. The range samples the model at the marked X and at both pixel limits, including uncertainty in the four tick positions. An asterisk marks a range clipped to the modeled travel.</p>
       <div className="trValues">
        <table className="motionTable" data-testid="graph-results"><thead><tr><th>Pt</th><th>X · {unit}</th><th>Image · {field.unit}</th><th>Model</th><th>Δ · {delta}</th><th>Sampled Δ range</th><th>Readout</th><th/></tr></thead>
         <tbody>{rows.map((q,i)=><tr key={i} className={q.status==='Review'||!q.range?'flagged':''} data-selected={i===focus}
           onMouseEnter={()=>select(i)} onMouseLeave={()=>select(undefined)}>
           <td>{i+1}</td><td>{val(q.at,3)}</td><td>{val(q.given,3)}</td><td>{val(q.calc,3)}</td><td>{val(q.delta,3)}</td>
           <td>{q.range?q.range.map(d=>val(d,3)).join(' … ')+(q.edge?' *':''):'—'}</td><td>{q.status}</td>
           <td><IconButton title={'Remove graph point '+(i+1)} icon={Trash2} size={14} onClick={()=>remove(i)}/></td>
         </tr>)}</tbody>
        </table>
       </div>
       <small>Close uses ±{field.tol} {delta}. Pixel limit means the center differs but the sampled range reaches that threshold. Review means the samples remain outside. A screenshot gives an estimate. Confirm important differences with numerical readings.</small>
     </>}
   </>}
 </div>
}
