import React,{useEffect,useLayoutEffect,useRef,useState,useMemo} from 'react'
import {Check,Undo2,ArrowRight,FileText,LocateFixed,Move,Box,RotateCcw,Plus,ChevronRight,Info} from 'lucide-react'
import {useV} from './studio'
import {Segment,Button,Select,Switch,NumberBox,ModalBox,Hint,Metric,Stat} from './Controls'
import {Design,Doc,G,Hood,V,StayJoint,StayFit,shopName,shortName,Pattern} from './types'
import {fmt,compact,pt,clamp,signed} from './math'
import {rpc,errorText,saveOutput,solveDesign} from './bridge'
import {HoodViewer,TrialModel} from './HoodViewer'
import {atDatum,covers,yokeDatum} from './partModels'
import {checkLabel,unmatched,hoodSamples,jointSamples} from './modelContact'
import {installedPart} from './rearPartsData'
import {YokeOffset} from './YokeOffset'
import {HardwareDiagram} from './HardwareDiagram'
import {SheetPreview} from './print/svg'
import {pdfFile} from './print/pdf'
import {partChecks} from './print/partChecks'
import {hardwareSheets,jointSection,faceName,jointLabel,sense} from './print/hardware'
import {formatOD,odName} from './stock'
import {pairedEnds,fromDrawing,yokePose,lockYoke,pitchYoke,HardwareTrial,Goal,End,Interface,yokeHere,fixture,hardwareSpec,fitKeys,pad,otherSide,jointType,contactMargin,paired,bodyPoint,setBody,yokeDims,setYoke,unpair,setHardware,resetContacts,interfaceSeed,hoodSeed,dsoPair,stratoYoke,changeSet,measuredDesign,dsoPoint} from './hardwareFit'
import './hardwareFit.css'

const partConfirmed=(d:Design,id:string,e:End)=>{const part=hardwareSpec(d,id,e);return part&&!part.draft}
const controls=[['point','Point only'],['hood','Hood'],['plug','Plug'],['socket','Socket']] as const
const which=(id:string,end:End)=>end==='B'?'yoke':id.slice(0,2)
const name=(id:string,end:End)=>end==='B'?'Yoke':id.startsWith('cs')?'Chainstay':'Seatstay'
const mm=(v:number)=>compact(v,3)+' mm'
const label=(v:number|null|undefined)=>v!=null?mm(v):'Hold'
type Position={id:string,end:End}
function starting(doc:Doc,id:string,end:End):Position{
 const key=fitKeys.includes(id)?id:'cs'
 return {id:key==='csL'&&doc.design.g.yokeDs&&end==='B'?'cs':key,end:key.startsWith('ss')?'A':end}
}

export function HardwareFit(){
 const v=useV(),{doc,prefs}=v
 const [pos,focus]=useState(()=>starting(doc,v.stay,v.end))
 const {id,end}=pos,yoke=end==='B',left=id.endsWith('L'),cs=id.startsWith('cs')
 const [d,edit]=useState<Design>(doc.design),g=d.g
 const [goal,aim]=useState<Goal>(),[trial,setTrial]=useState<HardwareTrial>(),[busy,loading]=useState(true)
 const [error,fail]=useState(''),[working,wait]=useState(false)
 const [mirror,both]=useState(()=>paired(doc.design,pos.id,pos.end))
 const [view,switchView]=useState<string>(v.sub==='find-stay/joints/top'?'top':'section'),[preset,choose]=useState(''),[details,detail]=useState(false)
 const confirm=!!partConfirmed(d,id,end)&&(!mirror||!!partConfirmed(d,otherSide(id),end))
 const original=useRef(doc)
 const panel=useRef<HTMLDivElement>(null)
 const shared=yoke?!g.yokeSplit&&!g.yokeDs:!g.asymmetric
 const active=!yoke||yokeHere(g,id)
 const kind=jointType(d,id,end),part=hardwareSpec(d,id,end)
 const j=fixture(d,id,end),h=!yoke?pad(d,id):undefined
 const p=bodyPoint(g,id),yd=yokeDims(g,id)
 const pose=yokePose(g,id),keyed=cs&&yokeHere(g,id)&&(fixture(d,id,'B')?.axis||trial?.fits.some(f=>f.spec.id===id&&f.yokeAxis))
 const slider=g.sliderModel!=='fixed',strato=g.sliderModel==='dso22'
 const ids=mirror?[id,otherSide(id)]:[id]
 const row=trial?.rows[id],hood=yoke?null:row?.hood,hit=hood?.landing
 const fit=trial?.fits.find(f=>f.spec.id===id&&f.spec.end===end)
 const split=left&&g.yokeSplit
 const stale=doc!==original.current
 const dropName=slider?'fixed body':'axle'
 const pending=busy||working||stale
 const scope=mirror?'Both sides':left?'Non-drive side':'Drive side'
 const bad=ids.flatMap(k=>{
   const fit=trial?.fits.find(f=>f.spec.id===k&&f.spec.end===end)
   const error=fit?.holds[0]||(!yoke&&trial?.rows[k]?.hood?.issue)||(!trial?.rows[k]?.form&&'Resolve the stay bends.')
   return error?[(k!==id?shortName(k)+' · ':'')+error]:[]
 })
 const hasParts=!!d.hoods?.length||d.stayJoints?.some(k=>k.end==='A'||yokeHere(g,k.id))
 const ready=!!trial&&!error&&!pending
 const held=!!bad.length||!row?.form
 const chosen=!!(part&&active)
 const margin=hood?.fit.count?contactMargin(hood.fit):undefined
 const thin=margin!=null&&margin>=0&&margin<.5
 const update=(next:Design)=>{edit(next);aim(undefined);choose('')}
 const changePoint=(k:string,value:V)=>{
   const affected=g.asymmetric?[k]:[k,otherSide(k)]
   update(resetContacts({...d,g:setBody(g,k,value)},affected,'A'))
 }
 const set=(fields:Partial<G>)=>update(resetContacts({...d,g:{...g,...fields}},shared||mirror?[id,otherSide(id)]:[id],end))
 const replace=(q?:StayJoint|Hood)=>update(setHardware(d,id,end,mirror,q))
 const measured=(yes:boolean)=>{
   // Confirm each reviewed interface without copying other fields between hands.
   if(!part)return
   const same=(k:string)=>ids.includes(k)
   update({...d,hoods:d.hoods?.map(p=>end==='A'&&same(p.id)?{...p,draft:!yes}:p),
     stayJoints:d.stayJoints?.map(p=>p.end===end&&same(p.id)?{...p,draft:!yes}:p)})
 }
 const changeJoint=(fields:Partial<StayJoint>)=>{if(j)replace({...j,...fields,draft:true})}
 const changeHood=(fields:Partial<Hood>)=>{if(h)replace({...h,...fields,draft:true})}
 const changeYoke=(fields:Partial<typeof yd>)=>set(setYoke(g,id,fields))
 const select=(key:string,e:End=end)=>{
    const to=starting({...doc,design:d},key,e)
    focus(to);both(paired(d,to.id,to.end));choose('');detail(false);aim(undefined)
    if(panel.current)panel.current.scrollTop=0
 }
 const detected=useMemo(()=>fromDrawing(doc,d),[doc,d])
 const useImported=()=>{
    const imported=detected.next
    const ref=imported.hoods?.find(h=>!pad(d,h.id))||imported.stayJoints?.find(j=>!fixture(d,j.id,j.end))
    if(!ref)return
    const actual='end' in ref?ref.end:'A'
    update(imported);focus({id:ref.id,end:actual});both(paired(imported,ref.id,actual))
    choose('');detail(false);switchView('section')
 }
 const presetLoad=(model:string)=>{
    if(!model)return
    const dropout=model==='dso'
    const next=dropout?dsoPair(d):stratoYoke(doc,d,model==='mtb')
    update(next);focus({id:dropout?id:'cs',end:dropout?'A':'B'});both(dropout?!next.g.asymmetric:true)
    choose(model);detail(false);switchView('section')
 }
 const newKind=(k:Interface)=>{
    if(k===kind&&active)return
    const subject=k==='point'?undefined:k==='hood'?hoodSeed(g,id,row):interfaceSeed(doc,id,end,k)
    switchView('section')
    const next=yoke?{...d,g:{...g,yoke:true}}:d
    replaceActive(next,subject)
 }
 const replaceActive=(next:Design,subject?:StayJoint|Hood)=>update(setHardware(next,id,end,mirror,subject))
 const landing=(goal:Goal)=>{aim(goal);choose('')}
 useLayoutEffect(()=>{
   let current=true
   loading(true);fail('')
   const timer=setTimeout(async()=>{
    try{
      const t=await rpc<HardwareTrial>('hardware_fit',{design:measuredDesign(d),landing:goal})
      if(!current)return
      if(goal&&t.patch){
        edit(prev=>({...prev,g:{...prev.g,...t.patch!.g},hoods:prev.hoods?.map(p=>p.id===goal.id||!prev.g.asymmetric&&p.id.slice(0,2)===goal.id.slice(0,2)?{...p,draft:true}:p)}))
        aim(undefined)
      }
      setTrial(t)
    }catch(e){if(current)fail(errorText(e))}
    finally{if(current)loading(false)}
   },40)
   return()=>{current=false;clearTimeout(timer)}
 },[d,goal])
 // Confirmation only applies to the currently reviewed interface(s).
 const finalDesign=d
 const model=doc.drawing.models?.find(p=>covers(p,yoke?'yoke':'dropout',left))
 const comparison=useMemo(()=>{
   if(!model?.visible||!trial)return
   const side=model.side==='whole'?false:left
   const datum=yoke?yokeDatum(g,side,trial.rows[side?'csL':'cs'].referenceA):{a:trial.angle,start:trial.origin,z:g.hubWidth/2}
   const pose=atDatum(datum,model,side)
   return hood?hoodSamples(hood.fit,pose):fit?jointSamples(fit,pose):undefined
 },[trial,model,fit,hood,left,yoke,g])
 const meshWarning=!!comparison&&unmatched(comparison)
 const modes=[...active&&fit?[['section','Section']]:[],['part',hood?'Map':'Position'],...!yoke?[['top','Top']]:[],...active&&hood?[['landing','3D landing']]:[],...active&&model?[['model','3D model']]:[]] as [string,string][]
 const mode=modes.some(([v])=>v===view)?view:active&&fit?'section':'part'
 const drafts=[...finalDesign.hoods||[],...finalDesign.stayJoints?.filter(j=>j.end==='A'||yokeHere(g,j.id))||[]].filter(p=>p.draft).length
 const apply=async(pdf:boolean|'check'=false)=>{
    if(!ready)return
    wait(true)
    try{
      const patch=changeSet(doc.design,finalDesign)
      const next=await rpc<Doc>('update',{doc,patch})
      if(pdf){
        const scene={doc:next,s:await solveDesign(next),shop:prefs.shop,print:prefs.print}
        const pats=await rpc<Pattern[]>('patterns',{design:next.design})
        const check=pdf==='check'
        const pages=check?partChecks(scene,pats):hardwareSheets(scene,pats)
        if(!pages.length)throw Error('Choose a plug, socket or hood before printing.')
        const bytes=await pdfFile(pages,next,check?'Hardware checks · 1:1':'Dropouts & yokes')
        if(await saveOutput(next.name+(check?' - hardware check':' - stay hardware'),'pdf',bytes))v.say(check?'Saved. Print at 100% and verify both scales.':'Hardware sheets saved.','ok')
        return
      }
      if(!await v.tryPatch(patch,true,doc))return
      v.setStay(id);v.setEnd(end);v.dismiss()
    }catch(e){fail(errorText(e))}
    finally{wait(false)}
 }
 const move=()=>{if(!goal||!error)return;aim(undefined)}
 const mirrorChange=(on:boolean)=>{
    both(on)
    if(on)update(setHardware(d,id,end,true,part?{...part,draft:true}:undefined))

 }
 const independence=(value:boolean)=>{
    const next=unpair(d,yoke,value)
    update(value?next:resetContacts(next,yoke?['csL']:['csL','ssL'],end))
    both(!value&&paired(next,id,end))
 }
 const numeric=(label:string,value:number,set:(n:number)=>void,min=-500,max=500,unit='mm',step?:number)=>
   <NumberBox label={label} v={value} digits={3} unit={unit} min={min} max={max} step={step??(unit==='mm'?.1:.5)} set={set}/>
 const other=otherSide(id)
 const o=hardwareSpec(d,other,end)
 const tab=which(id,end)
 const jointMessage=chosen?part?.draft?'Draft':'Measured':'Reference'
 const issue=error||bad[0]||(!row?.form?'Resolve the bend layout before using these positions.':'')
 const related=trial?.issues.find(i=>ids.includes(i.area)&&i.level==='error'&&!i.target?.startsWith('joint/'))
 const onSelect=(key:string)=>select(key==='yoke'?(g.yokeDs?'cs':left?'csL':'cs'):key+(left?'L':''),key==='yoke'?'B':'A')
 const displayCounter=ids.length>1?'pair':'joint'
 const summary=yoke?g.yokeDs?'Drive side only':g.yokeSplit?'Independent yoke positions':'Shared yoke dimensions':g.asymmetric?'Independent stay positions':'Mirrored stay positions'
 return <ModalBox units title="Hardware fit" tag="Stays   /   Dropouts & yokes" extra="axleDialog hfDialog" wide foot={<>
    <Button icon={FileText} disabled={!ready||!hasParts} onClick={()=>apply(true)}>Trial PDF</Button>
    <Button disabled={!ready||!hasParts} title="Print the current side and top views at actual size to compare the hardware" onClick={()=>apply('check')}>1:1 check</Button>
    <Button kind="quiet" icon={RotateCcw} onClick={()=>{update(doc.design);select(v.stay,v.end);both(paired(doc.design,v.stay,v.end))}}>Reset</Button>
    <span className="grow"/>
    {chosen&&<Switch label={'Confirm measured '+displayCounter} value={confirm} disabled={!ready||held&&!confirm} set={measured}/>}
    <span className="hfDraftCount">{drafts?drafts+' draft '+(drafts===1?'end':'ends')+' · cuts on hold':'One undo step'}</span>
    <Button kind="quiet" onClick={v.dismiss}>Cancel</Button>
    <Button kind="primary" disabled={!ready} onClick={()=>apply()}>{drafts?'Apply layout':'Apply changes'} <ArrowRight size={15}/></Button>
 </>}>
 <div className="axleGrid">
  <div className="axleMain">
    <div className="hfNav">
     <Segment label="Joint to edit" value={tab} onChange={onSelect} options={[['cs','Chainstay A'],['ss','Seatstay A'],['yoke','Yoke B']]}/>
     {(!yoke||!g.yokeDs)&&<Segment label="Hardware side" value={left?'left':'drive'} onChange={k=>select(id.slice(0,2)+(k==='left'?'L':''))} options={[['drive','Drive'],['left','Non-drive']]}/>}
    </div>
    <div className="hfTitle"><b>{shopName(id)} · {yoke?(j?.name||'Yoke'):strato?'DSO-22':'Dropout'}</b><span className="grow"/>
    {modes.length>1&&<Segment value={mode} label="Joint view" options={modes} onChange={switchView}/>}  <span className={'hfStatus '+(held||meshWarning?'warning':!chosen||part?.draft&&!confirm?'draft':'')}>{busy?'Checking…':!active?'Yoke off':held?'Review fit':meshWarning?'Check model':jointMessage}</span></div>
    {error||stale?<Hint warning>{stale?'The project changed. Reopen Hardware fit for the current drawing.':error} {goal&&<button className="linkBtn" onClick={move}>Keep previous point</button>}</Hint>:null}
    {trial&&row?<>{mode==='model'&&model?<TrialModel doc={doc} d={d} id={id} part={model}/>:mode==='landing'&&hood?<HoodViewer comparison={comparison} d={d} doc={doc} id={id} part={model} trial={trial} onPick={landing}/>:active&&fit&&mode==='section'?<SheetPreview sheet={jointSection(fit)} className="hfSection"/>:<HardwareDiagram part={yoke&&!model?.visible?installedPart(doc,'yoke'):undefined} top={mode==='top'} d={d} id={id} yoke={yoke} trial={trial} onPick={select} onPoint={changePoint} onLand={landing}/>}
    {active&&fit?<FitSection f={fit}/>:active&&hood?<div className="overview axleReadings">
      <Metric name="Inside pad limits" value={hood.fit.coverage+' / 720'} unit=""/>
      <Metric name={hood.fit.edge<0?'Past edge':'Edge margin'} value={hood.fit.count?Math.abs(hood.fit.edge):'—'} digits={3}/>
      <Metric name={hood.fit.arcMargin<0?'Past arc':'Arc margin'} value={hood.fit.count&&hood.fit.spec.arc<360?Math.abs(hood.fit.arcMargin)*Math.PI*hood.fit.spec.od/360:'—'} digits={3}/>
      <Metric name="Hole saw" value={odName(hood.fit.spec.od)} unit=""/>
    </div>:<div className="hfEmpty"><Box size={21}/><span><b>{yoke?'Choose a yoke or set the joint type':'Point only · tube ends at its reference'}</b><small>{yoke?'Use X along the stay and Z out from the frame center.':'Select Hood for a radius cut, Plug to fit the tube over a pin or Socket to insert it into a bore.'}</small></span></div>}
    {!error&&active&&(issue?<Hint warning>{issue}</Hint>:related?<Hint warning>{related.text}</Hint>:thin?<Hint warning>Only {mm(margin!)} to the nearest edge. Check machining tolerances and set a minimum edge margin.</Hint>:hood?.approximation?<Hint warning>The section changes within the miter. The wrap is an approximation.</Hint>:null)}
    {comparison&&<div className={'meshSample'+(meshWarning?' mismatch':'')}><Box size={14}/>{checkLabel(comparison)}{meshWarning?' Verify before confirming.':''}</div>}
    <table className="table hfLengths"><thead><tr><th>Stay</th><th>Path now</th><th>Trial path</th><th>Tip to tip</th><th>Change</th></tr></thead>
     <tbody>{(yoke?['cs','csL']:fitKeys).filter(k=>!yoke||!g.yokeDs||k==='cs').map(key=>{
       const was=v.s.tubes[key],now=trial.rows[key]
       return <tr key={key} className={key===id?'active':''}>
        <td><button onClick={()=>select(key)}>{shortName(key)} <ChevronRight size={12}/></button></td>
        <td>{was.form_ok?fmt(was.length,2):'Hold'}</td><td>{now.developed!=null?fmt(now.developed,2):'Hold'}</td>
        <td>{now.tipSpan==null?'Hold':fmt(now.tipSpan,2)}</td>
        <td>{was.form_ok&&now.developed!=null?signed(now.developed-was.length,2):'—'}</td>
       </tr>
     })}</tbody></table>
    <small>Millimeters · trial lengths assume the displayed dimensions. Draft ends remain on hold after applying. Check bends, opposite ends and all clearances.</small>
    </>:!error?<div className="pending">Checking the stays…</div>:null}
  </div>
  <div className="axleParams" ref={panel}>
    <h3>{yoke?'Chainstay yoke':'Dropout'} <span>· {end}</span></h3>
    {detected.label&&<div className="hfFields"><Button kind="subtle" disabled={pending} icon={Plus} onClick={useImported}>Use imported references</Button><small>Add draft {detected.label} at existing points. Preserves all coordinates and defined joints.</small></div>}
    {yoke&&(d.yokeModel||doc.hardware.choices?.yoke?.startsWith('strato-'))?<small>Fitting the installed {d.yokeModel?'Sidewinder':'Strato yoke'}. To switch models, use Frame → Yokes.</small>
     :<Select aria="Hardware starting point" value={preset} set={presetLoad} options={yoke?[['','Use current dimensions'],['mtb','Strato MTB yoke'],['gravel','Strato Gravel yoke']]:[['','Use current dimensions'],['dso','Strato DSO-22 · both dropouts']]}/>}
    {preset&&<small>{yoke?'Replaces both yoke joints with draft plugs. Check the actual hardware.':'Resets all four dropout points to nominal locations and adds draft hoods. Keeps the current slot angle when available.'}</small>}
    <Segment label="Connection type" value={kind} onChange={newKind} options={yoke?controls.filter(k=>k[0]!=='hood'):controls}/>
    {yoke&&<Switch label="Yoke installed" value={g.yoke} set={yoke=>set({yoke})}/>}
    {active&&yoke&&<YokeOffset design={d} id={id} set={f=>changeYoke({f})}/>}
    {active&&j&&<>
      <small>{j.kind==='plug'?'Tube slides over the plug. Measure from shoulder to tip.':'Tube slides into the socket. Measure from mouth to stop.'}</small>
      <Select label="Picked point" inline value={j.datum} options={[['cut','Finished tube end'],['part',j.kind==='plug'?'Plug shoulder':'Socket mouth']]} set={datum=>changeJoint({datum:datum as StayJoint['datum']})}/>
      {numeric(j.kind==='plug'?'Plug OD':'Socket bore ID',j.diameter,diameter=>changeJoint({diameter}),0,300,'mm',.01)}
      {numeric(j.kind==='plug'?'Plug length':'Socket depth',j.depth,depth=>changeJoint({depth}),0,300)}
      {numeric('Gap at stop',j.gap,gap=>changeJoint({gap}),0,300,'mm',.05)}
      {j.kind==='socket'&&numeric('Socket wall',j.wall,wall=>changeJoint({wall}),0,100)}
      {yoke&&d.yokeModel&&j.kind==='plug'&&<>
       <Switch label="Measured BB miter" value={!!j.bbMiterOd} set={on=>changeJoint({bbMiterOd:on?d.tubes.bb.h:undefined})} sub={j.bbMiterOd?'Check X, F and Z on the finished part. The cut stays at this diameter when the shell changes.':d.yokeModel==='cobra-v18'?'Uncut blank. Enter the finished cut after fitting.':'Use the stock cut unless you have measured a different one.'}/>
       {!!j.bbMiterOd&&numeric('Miter diameter',j.bbMiterOd,bbMiterOd=>changeJoint({bbMiterOd}),1,300)}
      </>}
      {j.name.startsWith('Strato')&&<small>Nominal tubing 19 × 0.9 mm. Confirm the actual plug and shoulder. Zero indicates an unknown OD or length.</small>}
      {!yoke&&doc.hardware.socket&&j.kind==='socket'&&<small>Imported socket · {mm(doc.hardware.socket.depth)} deep and {mm(doc.hardware.socket.wall)} wall. Verify the bore.</small>}
      <Switch label={fit?.yokeAxis?'Override plug axis':'Fixed hardware axis'} value={!!j.axis} set={locked=>changeJoint({axis:locked?(fit?.yokeAxis?{elevation:Math.atan2(fit.yokeAxis.y,-fit.yokeAxis.x)*180/Math.PI,splay:0}:yoke?row?.anglesB:row?.anglesA):undefined})} sub={j.axis?'Measure into the stay. Locking keeps this angle fixed.':fit?.yokeAxis?'Stock plug is square to the BB spindle. Override only for a measured modification.':'Follows the terminal straight. Verify the real part.'}/>
      {yoke&&pose.fixed&&pad(d,id)&&(fit?.yokeAxis||j.axis)&&<button className="textlink" disabled={pending} onClick={()=>{select(id,'A');landing({id,matchYoke:true})}}>Fit dropout landing to this axis</button>}
      {j.axis&&<>
       {numeric(yoke?'Up from rearward':'Up from forward',j.axis.elevation,elevation=>changeJoint({axis:{...j.axis!,elevation}}),-180,180,'°',.1)}
       {numeric('Outward splay',j.axis.splay,splay=>changeJoint({axis:{...j.axis!,splay}}),-89.99,89.99,'°',.1)}
       <small>Negative values point down or in. Axes are measured on the level bike.</small>
       <button className="textlink" disabled={pending} onClick={()=>changeJoint({axis:yoke?row?.anglesB:row?.anglesA})}>Change hardware axis to match stay</button>
      </>}
      <details><summary>Part name & measured tube</summary><div className="hfFields">
        <label className="hfName">Part name<input aria-label="Part name" maxLength={100} value={j.name} onChange={e=>changeJoint({name:e.target.value})}/></label>
        {numeric(j.kind==='plug'?'Min. measured ID':'Max. measured OD',j.tubeLimit,tubeLimit=>changeJoint({tubeLimit}),0,300,'mm',.01)}
        <small>Use the tightest reading over the full overlap. Zero uses the profile. The tighter limit wins.</small>
      </div></details>
    </>}
    {active&&h&&<>
     <small>{strato?'DSO-22 · width, wall, arc span and saw are nominal. Verify pad centers, inner edge and arc position.':'Set the cylindrical pad first. Move the stay while keeping the pad fixed.'}</small>
     <Button icon={LocateFixed} disabled={pending} onClick={()=>landing({id,center:true})}>Find a centered landing</Button>
     {keyed&&(pose.fixed?<Button icon={LocateFixed} disabled={pending} onClick={()=>landing({id,matchYoke:true})}>Match yoke axis</Button>:<button className="textlink" disabled={pending} onClick={()=>select(id,'B')}>Lock yoke to BB to match its axis</button>)}
     {numeric('Angle on hood',hit?.angle??h.clock,angle=>landing({id,angle}),-540,540,'°',.25)}
     {numeric('Landing out from hub',hit?.out??h.inner+h.width/2,out=>landing({id,out}),-250,500)}
     {numeric('Minimum edge margin',h.reserve||0,reserve=>changeHood({reserve}),0,100)}
     {hood?.fit.count===720&&<div className="padUse"><b>Footprint</b><span>{mm(hood.fit.maxZ-hood.fit.minZ)} wide on {mm(h.width)}</span>
       {h.arc<360&&<span>{compact(hood.fit.maxAngle-hood.fit.minAngle,3)}° across {compact(h.arc,3)}°</span>}
       {hood.fit.neighbor&&<span>{hood.fit.neighbor.overlap?'Overlaps '+shortName(hood.fit.neighbor.id):mm(hood.fit.neighbor.gap)+' to '+shortName(hood.fit.neighbor.id)}</span>}</div>}
     <small>Measured to both edges and both ends of the arc. Centering also checks the gap to the other stay on a shared cylinder.</small>
     <details open={details} onToggle={e=>detail(e.currentTarget.open)}><summary>Hood dimensions · {mm(h.od/2)} radius</summary><div className="hfFields">
       {numeric('Hood radius',h.od/2,r=>changeHood({od:r*2}),1,150)}
       {numeric('Saw diameter',h.od,od=>changeHood({od}),2,300)}
       {numeric('Hood center X',h.x,x=>changeHood({x}))}
       {numeric('Hood center Y',h.y,y=>changeHood({y}))}
       {numeric('Flange width',h.width,width=>changeHood({width}),.1,300)}
       {numeric('Inner edge out',h.inner,inner=>changeHood({inner}),-250,250)}
       {numeric('Hood wall',h.thickness,thickness=>changeHood({thickness}),.1,149)}
       {numeric('Arc midpoint',h.clock,clock=>changeHood({clock}),-360,360,'°')}
       {numeric('Usable arc',h.arc,arc=>changeHood({arc}),1,360,'°')}
       {numeric('Point behind surface',Math.max(0,hit?.back??h.od*.35),back=>landing({id,back}),0,300)}
       <small>Measured along the first straight to the construction point. Front is 0°, up is positive.</small>
     </div></details>
    </>}
    {active&&<><h3>{yoke?'Yoke dimensions':'Stay reference'} <span>· {left?'Non-drive':'Drive'}</span></h3>
     {yoke?<><Switch label="Lock yoke to BB" value={pose.fixed} disabled={pending||!row} set={b=>{if(row)update(lockYoke(d,id,row,b))}} sub={pose.fixed?'The yoke stays put as you move the chainstay on the dropout.':'The yoke follows the chainstay reference line.'}/>
       {pose.fixed&&numeric('Rearward pitch',pose.pitch,pitch=>update(pitchYoke(d,id,pitch)),-180,180,'°',.1)}
       {numeric('X · yoke length',yd.x,x=>changeYoke({x}),0,1000)}
       {numeric('Z · from center',yd.z,z=>changeYoke({z}),0,500)}
       {numeric(pose.fixed?'Rise from yoke axis':'Rise from stay axis',yd.y,y=>changeYoke({y}))}
       <small>X is the yoke length before the BB offset. X + F = {mm(yd.length)} along the {pose.fixed?'fixed yoke':'stay'} axis. Z sets the sideways position.</small>
       <Switch label="Drive side only" value={g.yokeDs} disabled={d.yokeModel==='cobra-v19'&&g.yokeDs} set={yokeDs=>{set({yokeDs});if(yokeDs){focus({id:'cs',end:'B'});both(false)}}}/>
     </>:<>
       {numeric((cs?'Cx':'Sx')+' · forward',p.x,x=>changePoint(id,{...p,x}))}
       {numeric((cs?'Cy':'Sy')+' · up',p.y,y=>changePoint(id,{...p,y}))}
       {numeric((cs?'Cz':'Sz')+' · out from hub',p.z,z=>changePoint(id,{...p,z}),-g.hubWidth/2+.01)}
       <small>From the {dropName}. {slider?'X follows the slot and Y is perpendicular. ':''}Z is positive outward on either side.</small>
       {strato&&<button className="textlink" onClick={()=>changePoint(id,dsoPoint(id))}>Restore DSO-22 {cs?'C':'S'} reference</button>}
     </>}
     {!(yoke&&g.yokeDs)&&<>
      <Switch label={yoke?'Independent yoke points':'Independent left stays'} value={!shared} set={independence} sub={summary}/>
      {chosen&&<Switch label="Copy this joint across" value={mirror} set={mirrorChange} sub={mirror?'Both hands share these interface dimensions.':o?'Turning on replaces the opposite joint.':'Copies the part dimensions only.'}/>}
     </>}
    </>}
    {chosen&&<small>{held?'Resolve the fit checks to confirm this '+displayCounter+'.':scope+' · confirm only after checking the hardware and axis.'}</small>}
  </div>
 </div>
 </ModalBox>
}
function FitSection({f}:{f:StayFit}){
 const j=f.spec,plug=j.kind==='plug'
 return <>
    <div className="overview axleReadings">
      <Metric name="Overlap" value={f.engagement} digits={2}/>
      <Metric name="Straight left" value={f.available-f.engagement} digits={2}/>
      <Metric name={plug?'Min. tube ID':'Max. tube OD'} value={f.limitingDiameter} digits={3}/>
      <Metric name="Ø clearance" value={f.clearance??'—'} unit={f.clearance==null?'':'mm'} digits={3}/>
    </div>
    {f.yokeAxis&&<div className="hfSub"><b>Plug axis</b> {sense(+((Math.atan2(f.axis.y,-f.axis.x)*180/Math.PI).toFixed(2)))} · {j.axis?sense(+j.axis.splay.toFixed(2),true):'0° splay · square to BB spindle'}</div>}
    <div className="hfSub"><b>Into stay</b> {sense(+f.angles.elevation.toFixed(2))} · {sense(+f.angles.splay.toFixed(2),true)} {j.axis||f.yokeAxis?(f.deviation>1e-5?' · '+(f.deviation<.005?'<0.01':compact(f.deviation,2))+'° mismatch':' · Axis aligned'):''}</div>
    {f.pair&&<div className="hfSub" data-pair={f.pair.point?'overlap':f.pair.gapBound==null?'review':'separate'}><b>Tube pair</b> {pairedEnds(f)}</div>}
    {!!f.notes.length&&<small>{f.notes.join(' ')}</small>}
    {!f.holds.length&&<small>Tightest modeled section {mm(f.limitingAt)} from the cut. Positive clearance is the difference on diameter. Verify the required fit.</small>}
 </>
}
