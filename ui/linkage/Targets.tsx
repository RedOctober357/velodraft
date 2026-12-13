import {report} from './connect'
import React,{useEffect,useState} from 'react'
import {Search,ArrowRight,Pin,RotateCcw} from 'lucide-react'
import {Button,Hint,NumberBox,Switch,Select,Segment} from '../Controls'
import {rpc,solveDesign,errorText} from '../bridge'
import type {Patch,Doc} from '../types'
import {compact} from '../math'
import {held,nodeName,val,Maybe,Study,Gap,Pair,notices} from './model'
import {useStudy} from './session'
import {Metric,Section} from './Design'
import {MiniBike} from '../Canvas'
import {geoRows} from './Curves'

const specs={
 travel:['Vertical travel','mm',5],progression:['Progression','%',3],mean:['Mean leverage','×',.15],rearward:['Max. rearward','mm',3],
 squat:['Anti-squat at sag','%',5],rise:['Anti-rise at sag','%',5],kick:['Kickback at sag','°',2]
} as const
type Key=keyof typeof specs
const goals=Object.keys(specs) as Key[]
type Goal={target:number,tolerance:number}
type Chip={pitch:number,reverse:Pair,patch:Patch,checks:{maxDrift:number}}
type Candidate={to:Pair,point:string,patch:Patch,distance:number,eye:number,metrics:Record<Key,Maybe>,holds:string[],worst:Gap}
type Results={attempts:number,invalid:number,within:number,gapChecks:number,gapRejects:number,trials:Candidate[]}
function measures({r}:Study):Record<Key,Maybe>{
 return {travel:r.travel,mean:r.mean,progression:r.progression,rearward:r.rearward,squat:r.sag.force.drive?.squat,rise:r.sag.force.rise,kick:r.sag.force.drive?.kick}
}
export function Trial({patch,chip,changed,onApply}:{patch:Patch,chip?:Chip,changed:boolean,onApply?:()=>void}){
 const c=useStudy(),{scene,a,r}=c
 const [error,fail]=useState(''),[test,set]=useState<Study>()
 useEffect(()=>{
  let live=true;set(undefined);fail('')
  const preview=async()=>{
    const doc=await rpc<Doc>('update',{doc:scene.doc,patch})
    const [s,t]=await Promise.all([solveDesign(doc),report(doc,{gears:false,samples:401})])
    if(live)set({a:doc.design.linkage!,r:t,scene:{doc,s}})
  }
  preview().catch(e=>{if(live)fail(errorText(e))})
  return()=>{live=false}
 },[patch,scene.doc])
 if(!test)return <div className="motionPaper">{error?<Hint warning>{error}</Hint>:'Checking the trial at full resolution…'}</div>
 const metrics=(q:Study)=>({...measures(q),eye:q.r.eye,worst:q.r.gaps[0]?.value})
 const l=metrics(c),z=metrics(test)
 const warn=notices(test.r)
 return <div className="motionTrial" data-testid="trial">
   <div className="motionTrialHead"><h3>{chip?'Flip chip':onApply?'Coordinate':'Pivot'} preview</h3><small>{changed?'Unapplied':'Current position'}</small>
    <div className="grow"/><Button icon={Pin} kind="primary" disabled={!changed||c.busy} onClick={()=>{c.compare({a,r,scene});c.apply(patch);onApply?.()}}>Pin current & apply</Button></div>
   <div className="trialDrawing dotgrid"><MiniBike scene={test.scene} uid="trial"/></div>
   {chip&&<div className="motionPaper">
    <Metric label="Frame rotation" value={val(chip.pitch,3,'°')}/>
    <Metric label="Largest checked drift" value={val(chip.checks.maxDrift,5,' mm')}/>
    <Metric label="Reverse offset · X, Y" value={chip.reverse.map(n=>val(n,4)).join(', ')+' mm'}/>
   </div>}
   {warn.map(n=><Hint warning key={n}>{n}</Hint>)}
   <div className="motionPaper">
    <table className="motionTable"><thead><tr><th>Result</th><th>Current</th><th>Trial</th><th>Δ</th></tr></thead>
     <tbody>{([...goals,'eye','worst'] as const).map(id=>{
       const x=l[id],y=z[id],name=id==='eye'?'Eye to eye · mm':id==='worst'?'Tightest gap · mm':specs[id][0]+' · '+specs[id][1]
       return <tr key={id}><td>{name}</td><td>{val(x,2)}</td><td>{val(y,2)}</td><td>{x!=null&&y!=null?val(y-x,2):'—'}</td></tr>
     })}</tbody>
    </table>
   </div>
   <div className="motionPaper">
    <table className="motionTable"><thead><tr><th>At paired sag</th><th>Current</th><th>Trial</th><th>Δ</th></tr></thead>
     <tbody>{geoRows.map(([id,title,unit])=>{
       const x=r.bike[1][id],y=test.r.bike[1][id]
       return <tr key={id}><td>{title} · {unit}</td><td>{val(x,2)}</td><td>{val(y,2)}</td><td>{val(y-x,2)}</td></tr>
     })}</tbody>
    </table>
   </div>
 </div>
}

export function Targets(){
 const c=useStudy(),{r,a,scene}=c
 const choices=r.nodes.filter(({id})=>id!=='R'&&!a.locks.includes(id)&&!Object.keys(a.lengths).some(q=>q.includes(id)))
 const [point,pick]=useState(choices.some(q=>q.id===c.point)?c.point:choices[0]?.id||'')
 const [mode,toggle]=useState('Pivot search'),flip=mode==='Flip chip'
 const [radius,size]=useState(5),[axis,direction]=useState('xy'),[steps,count]=useState(3)
 const [minimum,limit]=useState(a.hardware.minimum),[gaps,include]=useState(true)
 const [x,dx]=useState(2),[y,dy]=useState(0)
 const [go,set]=useState<Partial<Record<Key,Goal>>>(()=>({
   travel:{target:Math.round(r.travel),tolerance:5},progression:{target:Math.round(r.progression),tolerance:3}
 }))
 const [results,update]=useState<Results>(),[selected,select]=useState(0),[chip,position]=useState<Chip>()
 const [stage,setStage]=useState(''),[running,wait]=useState(false),[problem,fail]=useState('')
 const args=flip?{doc:scene.doc,offset:[x,y]}:{design:scene.doc.design,point,radius,steps,axis,goals:go,minimum:gaps?minimum:undefined}
 const key=JSON.stringify(args)
 const current=key===stage
 const candidate=results?.trials[selected]
 const run=async()=>{
   wait(true);setStage(key);update(undefined);position(undefined);fail('');select(0)
   try{
     if(flip)position(await rpc<Chip>('flip_chip',args))
     else update(await rpc<Results>('tune_linkage',args))
   }catch(e){fail(errorText(e))}
   finally{wait(false)}
 }
 const enable=(id:Key,on:boolean)=>{
   const next={...go}
   if(on)next[id]={target:Number((measures(c)[id]??0).toFixed(2)),tolerance:specs[id][2]}
   else delete next[id]
   set(next)
 }
 const valid=flip?a.layout!=='floating'&&(x!==0||y!==0):choices.some(k=>k.id===point)&&!!Object.keys(go).length
 return <div className="motionColumns trials">
  <div className="motionSidebar">
   <Segment value={mode} label="Trial type" options={[['Pivot search','Pivot search'],['Flip chip','Flip chip']]} onChange={toggle}/>
   {flip?<Section title="Frame eye offset">
    <NumberBox label="Chip X" v={x} min={-50} max={50} set={dx} step={.5}/>
    <NumberBox label="Chip Y" v={y} min={-50} max={50} set={dy} step={.5}/>
    <small>Move E in the old frame axes. The mechanism returns to the existing shock length, then both tires settle onto level ground. The front triangle rotates with the mount.</small>
    {a.layout==='floating'&&<Hint warning>Both shock eyes move on this layout. There is no fixed frame eye.</Hint>}
   </Section>:<>
    <Section title="Search window">
     {choices.length?<Select label="Free point" value={point} set={pick} options={choices.map(q=>[q.id,q.id+' · '+nodeName(a,q.id)])}/>:<Hint warning>Release a point or a locked length on the Layout page.</Hint>}
     <Select label="Axes" value={axis} set={direction} options={[['xy','X and Y'],['x','X only'],['y','Y only']]}/>
     <NumberBox label="Range ±" v={radius} min={.1} max={50} set={size}/>
     <NumberBox label="Steps per side" v={steps} min={1} max={8} set={n=>count(Math.round(n))} unit=""/>
     <Switch label="Require clearance" value={gaps} set={include}/>
     {gaps&&<NumberBox label="Minimum" v={minimum} set={limit} min={0} max={150}/>}
    </Section>
    <Section title="Target windows">
     {goals.map(id=>{
       const [label,unit]=specs[id],g=go[id]
       return <div key={id} className="motionGoal"><Switch label={label} value={!!g} set={on=>enable(id,on)}/>
         {g&&<>
          <NumberBox label={label+' target'} v={g.target} set={target=>set({...go,[id]:{...g,target}})} unit={unit} digits={3}/>
          <NumberBox label={label+' ±'} v={g.tolerance} set={tolerance=>set({...go,[id]:{...g,tolerance}})} min={.001} step={.1} unit={unit} digits={3}/>
         </>}
       </div>
     })}
    </Section>
   </>}
   <Button kind="primary" icon={Search} disabled={c.busy||!valid||running} onClick={run}>{running?'Checking…':flip?'Preview chip':'Find candidates'}</Button>
  </div>
  <div className="motionScroll motionMatches">
   <div className="overline">{flip?'Two-position mount':'Bounded search'}</div>
   <h2>{flip?'Compare chip positions':'Candidate pivots'}</h2>
   {!flip&&<p>Test {Math.pow(steps*2+1,axis==='xy'?2:1)} positions at {val(radius/steps,2)} mm spacing. Up to three are ranked by squared error relative to each tolerance. The existing position is included.</p>}
   {flip&&<p>Check the mounting hardware and envelope at both settings. A chip modifies geometry in addition to the suspension curve.</p>}
   {current&&problem&&<Hint warning>{problem}</Hint>}
   {!current&&!running&&<Hint>Choose the parameters on the left and {flip?'preview the offset':'find candidates'}. Your drawing stays unchanged until you apply a preview.</Hint>}
   {running&&<Hint>Checking the motion and clearance envelopes…</Hint>}
   {current&&results&&<>
    <div className="motionPaper">
      <Metric label="Positions tested" value={String(results.attempts)}/>
      <Metric label="Unavailable" value={String(results.invalid)}/>
      <Metric label="In target windows" value={String(results.within)}/>
      <Metric label="Clearance checks" value={String(results.gapChecks)}/>
      <Metric label="Below minimum" value={String(results.gapRejects)}/>
    </div>
    {!results.trials.length&&<Hint warning>No position meets every constraint. Review the active gear and try a wider target window.</Hint>}
    {results.trials.map((t,i)=><button key={i} className="motionCandidate" aria-pressed={i===selected} onClick={()=>select(i)}>
     <b>{t.point} · {t.to.map(x=>val(x,2)).join(', ')} mm</b><small>{t.distance<.001?'Current position':val(t.distance,2,' mm from current')}</small>
     <span>{val(t.metrics.travel,1,' mm')} travel · {val(t.metrics.progression,1,'%')} progression</span>
     <span>Gap {val(t.worst?.value,2,' mm')} · Eye {val(t.eye,2,' mm')}</span>
    </button>)}
   </>}
   {current&&chip&&<Hint>Check the rotation, sag and reverse offset before applying. Undo restores the original geometry exactly.</Hint>}
  </div>
  <div className="motionScroll motionTrialBox">
    {current&&chip?<Trial patch={chip.patch} chip={chip} changed/>:current&&candidate?<Trial patch={candidate.patch} changed={candidate.distance>.0001}/>:<>
      <div className="motionTrialHead"><h3>Current bike</h3></div>
      <div className="trialDrawing dotgrid"><MiniBike scene={scene} uid="trial-now"/></div>
      <div className="motionPaper">{goals.map(id=><Metric key={id} label={specs[id][0]} value={val(measures(c)[id],2,' '+specs[id][1])}/>)}</div>
    </>}
  </div>
 </div>
}
