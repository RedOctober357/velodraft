import React,{useLayoutEffect,useState} from 'react'
import {ArrowLeftRight,Check,RotateCcw,Download,FileText,Lock,Info} from 'lucide-react'
import {useV} from './studio'
import {Button,ModalBox,Hint,Metric,Stat,Select,NumberBox,Segment} from './Controls'
import {shopName,shortName} from './types'
import {clamp,compact,fmt,signed} from './math'
import {rpc,errorText,saveOutput} from './bridge'
import {Slide,SlideRow,Sliding,slotDrawing,slideSheet,sliders,sliderName,limiting,worst,sideIds} from './print/slider'
import {SheetPreview} from './print/svg'
import {pdfFile} from './print/pdf'
import {csv} from './output/tables'
import {hardwareLabel,installedPart,findPair} from './rearPartsData'
import './slider.css'

export function SliderDialog(){
 const v=useV(),{g,prefs,doc,s}=v
 const insert=findPair(doc.hardware.choices?.insert),body=installedPart(doc,'dropout')
 const fixedBody=g.sliderModel!=='fixed'&&body?.travel
 const limit=insert?.limit||fixedBody||150
 const nameOfBody=fixedBody?hardwareLabel(doc):''
 const defaults:Sliding={model:g.sliderModel==='fixed'?'custom':g.sliderModel,angle:g.sliderAxis,lift:g.sliderLift,travel:g.sliderTravel,at:g.sliderPosition,position:g.sliderPosition}
 const [params,update]=useState(defaults),[result,ready]=useState<Slide>(),[busy,load]=useState(true)
 const [left,side]=useState(v.stay?.endsWith('L')||false),[view,panel]=useState('details')
 const [error,fail]=useState('')
 const set=(partial:Partial<Sliding>)=>update(old=>{
    const q={...old,...partial}
    return {...q,at:Math.min(q.travel,q.at),position:Math.min(q.travel,q.position)}
 })
 const choose=(model:string)=>set(model==='custom'?{model}:{model,lift:22.28,travel:model==='ds0001'?20.3:20})
 useLayoutEffect(()=>{
   let active=true;load(true);fail('')
   const timer=setTimeout(()=>rpc<Slide>('slider_range',{design:doc.design,...params}).then(res=>{
     if(active){ready(res);load(false)}
   }).catch(e=>{if(active){fail(errorText(e));ready(undefined);load(false)}}),48)
   return()=>{active=false;clearTimeout(timer)}
 },[doc.design,params])
 const data=result?.trial,base=result?.base
 const change=Math.abs(params.position-params.at)>.00001
 const committed=async()=>{
    if(!result?.patch||busy)return
    if(await v.tryPatch(result.patch,true,doc))v.dismiss()
 }
 const save=async(pdf:boolean)=>{
   if(!result||busy)return
   const name=doc.name+' - axle trial '+compact(result.trial.position,3)+' mm'
   const keys=Object.keys(result.trial.gaps)
   const rows=[...result.samples,result.base,result.trial].sort((a,b)=>a.position-b.position)
   const path=pdf?await saveOutput(name,'pdf',await pdfFile([slideSheet({...v.data,shop:prefs.shop,print:prefs.print},result)],doc,'Axle trial')):
    await saveOutput(name,'csv',csv({title:name,columns:['Role','Aft mm','Rear center mm','BB height mm','Wheelbase mm','Head deg','Seat deg','Pitch CW deg','Tire check','Smallest mm','Limit',...keys.map(k=>shopName(k)+' mm'),'Loop pitches for selected cog','Body and inserts','Front stop offset mm'],
       rows:rows.map(row=>[row===result.trial?'Trial':row===result.base?'Saved':'Sample',row.position,row.chainstay,row.bbHeight,row.wheelbase,row.headAngle,row.seatAngle,row.pitch,result.invalid.length?'Hold':'Estimate',
        result.invalid.length?null:row.gap,result.invalid.length?'':limiting(row.limit),...keys.map(k=>result.invalid.length?null:row.gaps[k]),g.drive==='derailleur'?null:row.links,nameOfBody||sliderName(result.model),result.offset||0])}))
   if(path)v.say('Axle trial saved.','ok')
 }
 const held=!!result?.invalid.length
 const min=result&&worst(result)
 return <ModalBox units wide extra="axleDialog" title="Sliding dropouts" tag="Rear wheel  /  Fixed stay joints" foot={<>
   <Button icon={FileText} disabled={busy||!result} onClick={()=>save(true).catch(v.problem)}>Save trial PDF</Button>
   <Button icon={Download} disabled={busy||!result} onClick={()=>save(false).catch(v.problem)}>Travel CSV</Button>
   <span className="grow"/>
   <Button onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" icon={Check} disabled={busy||!result?.patch} onClick={committed}>{change?'Use axle position':'Save slot settings'}</Button>
 </>}>
 <div className="axleGrid">
  <div className="axleMain">
    <div className="flexrow"><h3>{nameOfBody||sliderName(params.model)}</h3><span className="grow"/>
     <Segment value={left?'L':'R'} onChange={x=>side(x==='L')} label="Dropout side" options={[['R','Drive side'],['L','Non-drive']]}/>
    </div>
    {error?<Hint warning>{error}</Hint>:!result||!data||!base?<div className="pending">Checking axle travel…</div>:<>
       <SheetPreview sheet={slotDrawing(v.data,result,left)} className="axlePicture"/>
       <div className="axleControl">
         <div className="flexrow">
           <button onClick={()=>set({position:0})}>Front stop</button>
           <input aria-label="Slide axle" type="range" min={0} max={params.travel} step={.05} value={params.position} onChange={e=>set({position:+e.target.value})}/>
           <button onClick={()=>set({position:params.travel})}>Rear stop</button>
         </div>
         <span>From forward stop</span>
         <NumberBox label="Trial position" v={params.position} set={position=>set({position})} min={0} max={params.travel} step={.25} digits={3}/>
       </div>
       <div className="overview axleReadings">
         <Metric name="Rear center" value={data.chainstay} digits={2}/>
         <Metric name="BB height" value={data.bbHeight} digits={2}/>
         <Metric name="Head angle" value={data.headAngle} digits={2} unit="°"/>
         <Metric name="Smallest gap" value={held?'Hold':data.gap} digits={2} unit={held?'':'mm'}/>
       </div>
       <Segment label="Travel results" value={view} onChange={panel} options={[['details','Stay joints'],['clear','All gaps'],['geometry','Geometry'],['loop',g.drive==='belt'?'Belt':'Chain']]}/>
       {view==='details'?<>
         <table className="table"><thead><tr><th>End A</th><th>Body X</th><th>Body Y</th><th>Axle X</th><th>Axle Y</th><th>Frame Z</th></tr></thead>
          <tbody>{sideIds(left).map(id=>{const p=data.joints[id]
            return <tr key={id}><td>{shortName(id)}</td>{[p.x,p.y,p.actual.x,p.actual.y,p.z].map((n,i)=><td key={i}>{fmt(n,2)}</td>)}</tr>
          })}</tbody>
         </table>
         <p>Body X runs along the slot from the fixed cross. Body Y points above it. Axle X is forward and Y is up on level ground. Frame Z is positive toward drive. All positions are in mm.</p>
       </>:view==='clear'?(held?<Hint warning>Fix the bends on {result.invalid.map(shopName).join(', ')} before checking gaps.</Hint>:<>
        <table className="table"><thead><tr><th>Tire to</th><th>As drawn</th><th>Trial</th><th>Lowest</th><th>At</th></tr></thead>
         <tbody>{Object.keys(data.gaps).map(id=>{
          const low=[...result.samples,data,base].reduce((a,b)=>a.gaps[id]<b.gaps[id]?a:b)
          return <tr key={id}><td>{shopName(id)}</td><td>{fmt(base.gaps[id],2)}</td>
           <td className={data.gaps[id]<g.minGap?'slotBad':''}>{fmt(data.gaps[id],2)}</td>
           <td className={low.gaps[id]<g.minGap?'slotBad':''}>{fmt(low.gaps[id],2)}</td>
           <td><button className="textlink" onClick={()=>set({position:low.position})}>{fmt(low.position,2)} mm</button></td></tr>
         })}</tbody>
        </table><small>Select a position in the last column to inspect that sample.</small></>):view==='geometry'?<>
         <table className="table"><thead><tr><th>Dimension</th><th>As drawn</th><th>Trial</th><th>Change</th></tr></thead>
         <tbody>{([['chainstay','Rear center'],['wheelbase','Wheelbase'],['bbHeight','BB height'],['drop','BB drop'],['headAngle','Head angle'],['seatAngle','Seat angle']] as const).map(([k,title])=><tr key={k}><td>{title}</td><td>{fmt(base[k],3)}</td><td>{fmt(data[k],3)}</td><td>{signed(data[k]-base[k],3)} {k.endsWith('Angle')?'°':'mm'}</td></tr>)}</tbody></table>
       </>:<>
         <p>{g.ring} T ring · {g.sprocket} T cog · {g.chainPitch} mm pitch</p>
         {g.drive==='derailleur'?<Hint>Use the drivetrain planner for a derailleur. Switch to single-speed or belt drive to find positions for a fixed loop.</Hint>:<>
           <Stat label="Trial loop at zero slack" n={data.links} d={3} u="pitches"/>
           {result.chains.length?<div className="axleLoop">{result.chains.map((a,i)=><Button key={i} onClick={()=>set({position:a.position})}>{a.links} {g.drive==='belt'?'pitches':'links'} · {fmt(a.position,2)} mm</Button>)}</div>:<Hint warning>No whole {g.drive==='belt'?'belt pitch':'inner and outer link pair'} falls in this range.</Hint>}
           <p>Pitch-circle estimates at zero slack. Confirm available sizes, hub travel and working tension with the actual drive.</p>
         </>}
       </>}
    </>}
  </div>
  <div className="axleParams">
    <div className="flexrow"><h3>Slot setup</h3><span className="grow"/><Button icon={RotateCcw} onClick={()=>update(defaults)} kind="quiet">Reset</Button></div>
    {fixedBody?<><button className="textlink" onClick={()=>{v.dismiss();v.inspect('Dropouts')}}>Change dropout or inserts →</button>
    <small>{compact(fixedBody,2)} mm body travel · Position zero is {compact(g.sliderOffset||0,2)} mm aft of the body’s front stop. Verify your hardware.</small></>:<Select label="Dropout body" value={params.model} set={choose} options={sliders}/>}
    <NumberBox label="Usable travel" v={params.travel} set={travel=>set({travel})} min={.1} max={limit}/>
    <NumberBox label="Current position" v={params.at} set={at=>set({at,position:at})} min={0} max={params.travel}/>
    <NumberBox label="Slot toward front" v={params.angle} set={angle=>set({angle})} unit="°" digits={5} min={-90} max={90}/>
    <NumberBox label="Track datum above axle" v={params.lift} set={lift=>set({lift})} min={-500} max={500}/>
    <small>Positive angles rise toward the head tube. Current position locates the drawn axle within the slot. Confirm both stops with your inserts.</small>
    {!fixedBody&&params.model!=='custom'&&<button className="textlink" onClick={()=>rpc('openReference',{key:params.model}).catch(v.problem)}>Manufacturer reference ↗</button>}
    {result&&data&&min&&<>
      <h3>Travel check</h3>
      <Stat label="Tire target" n={g.minGap}/>
      {held?<Hint warning>Clearance on hold for {result.invalid.map(shortName).join(', ')}. Resolve the tube layout.</Hint>:<>
       <Stat label="Lowest sampled gap" n={min.gap} d={2} warn={min.gap<g.minGap}/>
       <button className="textlink" onClick={()=>{set({position:min.position});panel('clear')}}>{limiting(min.limit)} at {fmt(min.position,2)} mm aft →</button>
       {data.gap<g.minGap&&<Hint warning>The selected axle position misses your tire clearance target.</Hint>}
      </>}
      <small>Check real tread, mud space, rotor, caliper and chain at both stops. The diagram represents the slot and tube axes only.</small>
      {result.hold?<Hint warning>{result.hold}</Hint>:change&&<Hint>Welds stay fixed. Applying sets reach and stack, horizontal rear-center, BB drop and saddle height. Bridges switch to distance along the stay. Undo restores the prior references.</Hint>}
      {change&&<Stat label="Frame pitch change" n={Math.abs(data.pitch)} d={3} u={Math.abs(data.pitch)<.0005?'°':data.pitch>0?'° CW':'° CCW'}/>}
    </>}
  </div>
 </div>
 </ModalBox>
}
