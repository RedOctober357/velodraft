import React,{useEffect,useRef,useState} from 'react'
import {Download,ScanLine} from 'lucide-react'
import {Button,Hint,Segment} from '../Controls'
import {errorText,saveOutput} from '../bridge'
import {useV} from '../studio'
import {baseline,CheckAxis,checkKit,checkPins,drawPins,initialMarks,keys,level,Mark,observations} from './checkKit'
import {CheckResults} from './CheckResults'
import {compareFields,Diff,differences} from './compare'
import {report} from './connect'
import {val} from './model'
import {useStudy} from './session'
import './x3.css'

const label={shock:'Shock',travel:'Travel',dx:'Axle ΔX',lr:'Leverage',squat:'Anti-squat',rise:'Anti-rise',kick:'Kickback',fork:'Fork'}
type Outcome={rows:number,items:Diff[]}

export function X3Sheet({active}:{active:boolean}){
 const study=useStudy(),v=useV(),{scene,r,a,busy}=study
 const [picture,mode]=useState<'links'|'full'>('links')
 const [axis,setAxis]=useState<CheckAxis>('shock')
 const [sheets,set]=useState(()=>({shock:initialMarks(r.stroke),travel:initialMarks(r.travel)}))
 const [origin,restart]=useState(scene.doc)
 const [source,note]=useState('')
 const [result,show]=useState<Outcome>()
 const [error,fail]=useState(''),[pending,wait]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null)
 const {base,distance,rear}=baseline(study),end=axis==='shock'?r.stroke:r.travel
 const cells=sheets[axis]
 const columns=keys(axis),disabled=pending||busy||scene.doc!==origin
 const touched=cells.filter(row=>columns.some(k=>row.values[k]?.trim())).length
 const unmeasured=columns.filter(k=>!result?.items.some(q=>q.id===k)).map(k=>compareFields[k].label)
 const clear=()=>{show(undefined);fail('')}
 useEffect(()=>{
  if(active&&canvas.current)drawPins(canvas.current,study,picture)
 },[active,scene.doc,r,picture])
 const edit=(i:number,next:Mark)=>{
  const updated=cells.slice()
  updated[i]=next
  set({...sheets,[axis]:updated});clear()
 }
 const run=async(save:boolean)=>{
  if(disabled||!canvas.current)return
  fail('');wait(true)
  try{
   const readings=observations(cells,axis,end,r.setup.forkTravel)
   if(!save&&!readings.length)throw Error('Enter at least one independent value. Blank cells stay unmeasured.')
   let current=result
   if(readings.length&&!current){
    const actual=await report(scene.doc,{gears:false,clearance:false,rows:false,samples:2,readings:readings.map(q=>q.probe)})
    current={items:differences(readings,actual.readings),rows:readings.length}
    show(current)
   }
   if(save){
    const data=await checkKit({study,source,axis,readings,items:current?.items})
    const path=await saveOutput(scene.doc.name+' - X3 check by '+axis,'zip',data)
    if(path)v.say('Saved '+path,'ok')
   }
  }catch(e){fail(errorText(e))}
  finally{wait(false)}
 }
 const switchTo=(k:CheckAxis)=>{if(!pending){setAxis(k);clear()}}
 const reset=()=>{
  set({shock:initialMarks(r.stroke),travel:initialMarks(r.travel)})
  note('');clear();restart(scene.doc)
 }
 return <>
  <div className="motionPaper x3" data-testid="x3-sheet">
   <div className="motionTrialHead">
    <div><div className="overline">1 · Match the mechanism</div><h2>Check a design in Linkage X3</h2></div>
    <div className="grow"/>
    <Button icon={Download} disabled={disabled} onClick={()=>run(true)}>Save check kit</Button>
   </div>
   <div className="x3overview">
    <div className="x3picture">
     <Segment label="Calibration view" value={picture} onChange={mode} options={[[ 'links','Linkage'],['full','Full bike']]}/>
     <canvas ref={canvas} aria-label="Top-out side view with labeled pivot centers"/>
    </div>
    <div>
     <b>{r.name} · full extension</b>
     <dl>
      <dt>Horizontal wheelbase</dt><dd>{val(base,2)} mm</dd>
      <dt>Straight axle to axle</dt><dd>{val(distance,2)} mm</dd>
      <dt>BB to rear axle</dt><dd>{val(rear,2)} mm</dd>
     </dl>
     <p>Extract the ZIP. Open <strong>pins.jpg</strong> as the side picture in X3. Choose the same layout and zoom in on each crosshair.</p>
     <p>Use the distance X3 asks for. Check <strong>top-out.csv</strong> against the Points tab with the BB at zero. Verify both shock mounts and the axle carrier.</p>
    </div>
   </div>
   <details><summary>Match points, links and force settings</summary>
    <p>Forward and up are positive. Dimensions are in mm. Use the marked centers, including shared pins. Follow the link list even if a line crosses a pin.</p>
    <p><b>Fixed</b> {r.board.fixed.join(' · ')}{r.board.cards.map(c=><React.Fragment key={c.name}>　<b>{c.name}</b> {c.pins.join(' · ')}</React.Fragment>)}</p>
    <div className="x3scroll"><table className="motionTable"><thead><tr><th>ID</th><th>Point</th><th>X</th><th>Y</th><th>Attached to</th></tr></thead>
    <tbody>{checkPins(study).map(q=><tr key={q.id}><td>{q.id}</td><td>{q.name}</td><td>{level(q.p[0])}</td><td>{level(q.p[1])}</td><td>{q.body}</td></tr>)}</tbody></table></div>
    <p>Shock {level(r.eye)} × {level(r.stroke)} mm. Fork {a.fork}. Match the rear {a.cog} T cog to the {r.setup.ring} T ring, {a.chain} chain route, {a.hub} hub and {a.brake} brake setting.</p>
    <p>The {a.reference==='level'?'level reference follows the tire contacts':'fixed reference uses the original axes'}. The mass {a.center==='constant'?'stays at the selected height':'moves with the main frame'}. Confirm these definitions before comparing force percentages.</p>
   </details>
   {origin!==scene.doc&&<Hint warning>This design changed. <Button disabled={busy||pending} onClick={reset}>Reset both tables for this design</Button></Hint>}
  </div>
  <div className="motionPaper x3">
   <div className="overline">2 · Record independent readings</div>
   <div className="x3head">
    <label>Source or X3 version <input type="text" value={source} onChange={e=>note(e.target.value)} maxLength={120} placeholder="Optional · stored in the ZIP" disabled={disabled}/></label>
    <Segment label="Match readings by" value={axis} onChange={switchTo} options={[[ 'shock','Shock · mm'],['travel','Vertical travel · mm']]}/>
   </div>
   <p>Change the first column to the actual position you read. Enter one or more measured values on that row. Use <b>0</b> for a measured zero. Leave unknowns blank.</p>
   <div className="x3scroll" tabIndex={0} aria-label="X3 readings in millimeters">
    <table className="motionTable x3grid">
     <thead><tr>{([axis,...columns,'fork'] as const).map(k=><th key={k}>{label[k as keyof typeof label]}<small>{k==='fork'?'optional · mm':compareFields[k].unit}</small></th>)}</tr></thead>
     <tbody>{cells.map((row,i)=><tr key={i}>
      {([axis,...columns,'fork'] as const).map(k=><td key={k}>
       <input aria-label={'X3 row '+(i+1)+' '+label[k as keyof typeof label]} onKeyDown={e=>{
         if(e.key!=='Enter')return
         const cell=e.currentTarget.closest('td'),row=cell?.parentElement
         const target=e.shiftKey?row?.previousElementSibling:row?.nextElementSibling
         if(cell&&target){e.preventDefault();target.children[cell.cellIndex].querySelector('input')?.focus()}
        }} value={k===axis?row.at:row.values[k]||''} type="text" inputMode="decimal" autoComplete="off" maxLength={23} disabled={disabled}
        onChange={e=>{const next=e.target.value;edit(i,k===axis?{...row,at:next}:{...row,values:{...row.values,[k]:next}})}}/>
      </td>)}
     </tr>)}</tbody>
    </table>
   </div>
   <small>Vertical travel and axle ΔX use the original frame axes. Kickback is positive backward. Fork compression is along the fork. An empty fork cell uses the bike setting.</small>
   <div className="motionTools">
    <Button disabled={disabled||cells.length>=64} onClick={()=>edit(cells.length,{at:'',values:{}})}>Add position</Button>
    <div className="grow"/><small>{touched} {touched===1?'row':'rows'} with readings</small>
    <Button icon={ScanLine} kind="primary" disabled={disabled||!touched} onClick={()=>run(false)}>{pending?'Working…':'Compare X3 readings'}</Button>
   </div>
   {error&&<Hint warning>{error}</Hint>}
   <p>Save the kit before leaving Check data. It includes the image, settings, coordinates and a blank sheet. Readings and differences are included for the selected table only.</p>
   {result&&origin===scene.doc&&<Hint>Manual comparison · {unmeasured.length?'No readings for '+unmeasured.join(', '):'All six channels have readings'}. Source settings are not verified automatically.</Hint>}
  </div>
  {active&&result&&origin===scene.doc&&<CheckResults current={{...result,axis,unknown:[],normcalc:false}}/>}
 </>
}
