import React,{useEffect,useMemo,useState} from 'react'
import {ArrowLeft,Check,RotateCcw,MoveRight} from 'lucide-react'
import {Button,NumberBox,Hint,Select} from '../Controls'
import {rpc,errorText} from '../bridge'
import {compact,linePath} from '../math'
import {SheetPreview} from '../print/svg'
import {val,xyz} from './model'
import {useStudy} from './session'
import {Section} from './Design'
import {Citation} from './Bearings'
import {LinkageArt} from './Art'
import {shockDrawing} from './shockDrawing'
import {drawings,fitLabel,limits,shortName,headAt,fitStatus,sizeSuggestion} from './fit'
import type {Projection,Orientations,Trial,ShockFit} from './fit'
import './shock.css'

const groups=[
 ['Reservoir box',['start','end','reach','drive','other']],
 ['Body & spring',['first','last','length','diameter','shaft']],
 ['Head & retainer',['boss','back','neck','collar','face']]
] as const
const notes=(spec:Projection)=>({
 start:'Distance from the reservoir mount to the first edge. Negative extends past the mount.',
 end:'Distance to the last edge from the same axis, including the adjuster.',
 reach:'Maximum perpendicular distance from the shock axis to any reservoir control.',
 drive:'From the center plane toward the drive side at the initial roll. The flipped view swaps these reaches.',
 other:'From the center plane to the non-drive side at the initial roll.',
 first:spec.style==='coil'?'From the reservoir mount to the near spring seat.':
  spec.style==='air'?'From the reservoir mount to the start of the can.':'From the far eye toward the reservoir mount to the start of the sleeve.',
 last:spec.style==='coil'?'From the other eye to the far spring seat.':'Minimum space beyond the body for the opposite mounting end.',
 length:spec.style==='coil'?'Minimum permitted compressed spring and hardware stack between seats. Confirm from the spring data.':'Length of the fixed cylindrical envelope along the shock.',
 diameter:'Largest installed diameter including protrusions and allowances.',
 shaft:'Diameter of the exposed shaft or inner body.',
 back:'Positive distance behind the reservoir mount.',neck:'Distance forward from the reservoir mount to the end of the head.',
 boss:'Diameter of the head at the reservoir mount.',collar:'Outside diameter of the spring retainer.',face:'Distance from the far eye to the outboard face of the spring retainer.'
} as Record<string,string>)
const actual=(q:ShockFit)=>JSON.stringify(Object.entries(q.measures).filter(([,v])=>v!=null).sort())
const flippedLabel=(q:boolean)=>q?'Rolled 180°':'Initial roll'

function TrialCard({row,index,active,choose}:{row:Trial,index:number,active:boolean,choose:()=>void}){
 const {scene}=useStudy(),{frame:f}=row
 const worst=row.gap===row.reservoir.value?row.reservoir:row.body
 const under=row.gap<worst.minimum
 const e=f.points.E,t=f.points.F
 const points=[...f.reservoir!.corners,xyz(e),xyz(t)]
 const xs=points.map(v=>v.x),ys=points.map(v=>v.y)
 const a=Math.min(...xs),b=Math.max(...xs),l=Math.min(...ys),h=Math.max(...ys)
 const w=Math.max(170,(b-a+110),1.7*(h-l+78))
 const mark=row.holds.length?'Stack hold':row.gap<0?'Overlap':under?'Review':'Sampled'
 const status=row.gap<0||row.holds.length?'hold':under?'review':'sampled'
 return <button data-choice={index} className="sfTile" onClick={choose} aria-pressed={active}
    aria-label={row.head+' · '+flippedLabel(row.flipped)} title={worst.detail+' · '+worst.side+' · '+val(worst.compression,2)+' mm into stroke'}>
  <span className="sfWhich"><b>{row.head}</b> {flippedLabel(row.flipped)}{active&&<Check size={15}/>}</span>
  <svg role="img" aria-label={'Reservoir at '+row.head} viewBox={[(a+b-w)/2,(-l-h-w/1.7)/2,w,w/1.7].join(' ')}>
    <g transform="scale(1 -1)">
     {['dt','tt','st'].map(id=>{
       const tube=scene.s.tubes[id]
       return tube?<path d={linePath(tube.stations.map(q=>q.p))} stroke="#cfdae4" fill="none" strokeWidth={scene.doc.design.tubes[id].h} key={id}/>:null
     })}
     <LinkageArt scene={scene} diagram outline={false} at={f} uid={'shock-fit-'+index}/>
     <path d={linePath(f.reservoir!.corners,true)} fill="#3daeb81a" stroke="#08716b" strokeDasharray="6 3" strokeWidth={2.2}/>
     <circle cx={worst.start.x} cy={worst.start.y} r={w*.018} fill={under?'#dc5730':'#10806f'} stroke="white" strokeWidth={2.2}/>
     <path d={linePath([worst.start,worst.end])} stroke={under?'#dc5730':'#10806f'} strokeWidth={3}/>
    </g>
  </svg>
  <span className={'sfValue '+status}>{val(row.gap,2)} <small>mm</small><i>{mark}</i></span>
  <span>{worst.check}</span><small>{val(worst.compression,1)} mm compression</small>
 </button>
}
export function ShockDesk(){
 const {r,a,change,scene,show}=useStudy(),h=a.hardware,original=h.shockFit
 const [id,pick]=useState(original?.reference||drawings[0].id)
 const [books,set]=useState<Record<string,ShockFit['measures']>>(original?{[original.reference]:original.measures}:{})
 const [selected,select]=useState((h.bodyAtF?2:0)+(original?.flipped?1:0))
 const [test,display]=useState<{design:unknown,value?:Orientations,error?:string}>()
 const spec=drawings.find(q=>q.id===id)!
 const measures=useMemo(()=>books[id]||{},[id,books])
 const f:ShockFit=useMemo(()=>({reference:id,flipped:!!(selected%2),measures}),[id,selected,measures])
 const design=useMemo(()=>({...scene.doc.design,linkage:{...a,hardware:{...h,shockFit:{reference:id,measures,flipped:false}}}}),[scene.doc,a,h,id,measures])
 useEffect(()=>{
   let live=true
   const timer=setTimeout(()=>{
     void rpc<Orientations>('shock_fit',{design}).then(value=>{if(live)display({design,value})})
       .catch(e=>{if(live)display({design,error:errorText(e)})})
   },90)
   return()=>{live=false;clearTimeout(timer)}
 },[design])
 const waiting=test?.design!==design
 const result=waiting?undefined:test?.value
 const current=result?.positions[selected]
 const envelope=result&&{...result.fit,flipped:f.flipped}
 const drawing=useMemo(()=>envelope&&current?shockDrawing(envelope,r.eye,current.head):null,[result,selected,r.eye])
 const already=!!original&&id===original.reference&&original.flipped===f.flipped&&(selected>=2)===h.bodyAtF&&actual(original)===actual(f)
 const install=()=>{
   if(!current||already)return
   change({hardware:{bodyAtF:current.bodyAtF,shockFit:f}})
   show('Hardware')
 }
 const record=(key:string,value:number|null)=>set(b=>({...b,[id]:{...b[id],[key]:value}}))
 const keys=Object.keys(spec.trial),left=keys.filter(k=>measures[k]==null)
 const status=()=>envelope?sizeSuggestion({...r,hardware:{...r.hardware,shockFit:envelope}}):''
 const name=spec.maker+' '+spec.family
 const note=notes(spec)
 return <div className="sfPage" data-testid="shock-fit">
  <header className="sfHeader">
   <Button icon={ArrowLeft} onClick={()=>show('Hardware')}>Hardware</Button>
   <div><h3>Shock fit</h3><small>Preview only · edits stay here until applied</small></div>
   <div className="grow"/>
   <small>Eye to eye {compact(r.eye)} · stroke {compact(a.stroke)} mm</small>
   <Button kind="primary" disabled={!current||already} onClick={install} icon={already?Check:MoveRight}>{already?'On this bike':'Use this setup'}</Button>
  </header>
  <div className="sfContent">
   <div className="motionSidebar sfFields">
    <Section title="Fitment drawing">
     <Select label="Shock family" value={name} set={v=>pick(drawings.find(q=>q.maker+' '+q.family===v)!.id)}
       options={[...new Set(drawings.map(q=>q.maker+' '+q.family))]}/>
     <Select label="Mount & reservoir" value={id} set={pick}
        options={drawings.filter(q=>q.family===spec.family).map(q=>[q.id,(q.trunnion?'Trunnion':'Eyelet')+' · '+q.variant] as const)}/>
     <Citation url={spec.sheet}>View {spec.maker} drawing{spec.years?' · '+spec.years:''}</Citation>
    </Section>
    <div className="sfIntro"><b>{left.length?left.length+' trial values to check':'All trial values entered'}</b>
     <small>Orange uses a placeholder. Enter a measurement or click the check to confirm the value shown. Blue comes from the drawing.</small></div>
    {groups.map(([group,fields])=>{
      const rows=fields.filter(k=>spec.trial[k]!=null||spec.drawing[k]!=null)
      return rows.length?<Section key={group} title={group}>
        {rows.map(k=>{
          const val=measures[k]??spec.drawing[k]??spec.trial[k]!,label=fitLabel(spec,k)
          const [min,max]=limits(k)
          const mode=measures[k]!=null?'entered':spec.drawing[k]!=null?'published':'trial'
          return <div key={id+k} className={'sfNumber '+mode}>
           <NumberBox label={label} min={min} max={max} step={.5} v={val} help={note[k]} set={v=>record(k,v)}/>
           {mode==='published'?<span title="Drawing dimension" aria-label="Drawing dimension"/>:
            <button aria-label={(mode==='entered'?'Restore ':'Confirm ')+label} title={mode==='entered'?'Restore default':'Confirm the displayed value from your measurements'}
             onClick={()=>record(k,mode==='entered'?null:val)}>{mode==='entered'?<RotateCcw size={12}/>:<Check size={13}/>}</button>}
          </div>
        })}
        <small>{group==='Reservoir box'?'Measure from the reservoir mount toward the other eye. Measure sides at the initial roll.':
         group==='Body & spring'?(spec.style==='coil'?'Each seat is measured from its own mount. Use the minimum permitted compressed stack for this spring.':
           spec.style==='reverse'?'Start at the eye opposite the reservoir and measure toward the head.':'Start at the reservoir mount and measure toward the far eye.'):'Overhang is behind the head. Measure the retainer face from the far eye.'}</small>
      </Section>:null
    })}
   </div>
   <div className="motionScroll sfWork" aria-live="polite">
    {waiting?<div className="sfWait">Sweeping all four positions…</div>:!result||!current||!envelope?<Hint warning>{test?.error||'Review the dimensions.'}</Hint>:<>
     <div className="sfHeadline"><div><h2>{name}</h2>
      <small>{spec.variant} · {spec.trunnion?'Trunnion':'Eyelet'} · Reservoir at {current.head} · {flippedLabel(current.flipped)}</small></div>
      <span className="grow"/>
      <div className="sfStats"><small>Minimum target</small><b>{val(h.minimum,1)} mm</b></div>
      <div className="sfStats"><small>Stack room</small><b className={envelope.room<0?'flagged':''}>{val(envelope.room,2)} mm</b></div></div>
     {envelope.listed===false&&<Hint warning>Outside the RockShox size table. {status()}</Hint>}
     <section className="sfChoices"><div className="rpSpread"><h3>Mount positions</h3><small>E · {a.layout==='floating'?'moving eye':'frame eye'}　 F · driven eye</small></div>
      <div className="sfGrid">{result.positions.map((q,i)=><TrialCard key={i} row={q} index={i} active={selected===i} choose={()=>select(i)}/>)}</div>
      <div className="sfDetail">
       {[current.body,current.reservoir].map(q=><div key={q.check}>
         <span><b>{q===current.body?'Body':'Reservoir'}</b> · {q.detail} · {q.side}</span>
         <strong className={q.value<h.minimum?'flagged':''}>{val(q.value,2)} mm</strong>
       </div>)}
      </div>
      {current.holds.map((v,i)=><Hint warning key={i}>{v}</Hint>)}
      <small>The marker shows the closest sampled position. Dashed outlines show the reservoir box. {current.otherReviews>0?current.otherReviews+' other gaps need review. ':''}Check adjuster access, fasteners, mud and flex on the actual assembly.</small>
     </section>
     <section className="motionPaper sfProjection"><div className="rpSpread"><h3>Measurement reference</h3><small>{left.length?left.length+' trial values':'Trial values replaced'} · mm</small></div>
       {drawing&&<SheetPreview sheet={drawing}/>}
       <p>{spec.note} {spec.widths.length?'Drawing reaches '+spec.widths.join(' / ')+' mm.':''}</p>
       <small>Zero is the reservoir mount. Positive distances run toward the other eye. Applying keeps the existing shock length, stroke, tab gaps, spacers and force curve. Check those settings in Hardware.</small>
       <div className="sfLegend"><i/>Drawing <i/>Trial <i/>Entered</div>
     </section>
    </>}
   </div>
  </div>
 </div>
}
export function ShockSummary(){
 const {a,r,show,selectGap,change}=useStudy(),h=a.hardware,f=r.hardware.shockFit
 const i=r.gaps.findIndex(q=>/shock|reservoir/i.test(q.check))
 const gap=r.gaps[i]
 return <section className="motionPaper sfSummary">
  <div className="rpSpread"><div><h3>{f?shortName(f.spec):'Shock fit'}</h3><small>{f?'Reservoir at '+headAt(h)+' · '+flippedLabel(f.flipped):'Compare FOX and RockShox drawings at both ends and both rolls.'}</small></div>
   <Button kind="primary" onClick={()=>show('Shock fit')}>Compare shocks</Button></div>
  {f&&<>
    <small>{compact(f.span)} span · {compact(f.values.reach)} reach · {compact(f.width)} wide · mm</small>
    {fitStatus(f)&&<p className="flagged">{fitStatus(f)}. {sizeSuggestion(r)}</p>}
    <div className="rpSpread">{gap&&<Button onClick={()=>{selectGap(i);show('Clearances')}}>{gap.check} · {val(gap.value,2)} mm</Button>}
     <Button onClick={()=>change({hardware:{shockFit:null}})}>Restore generic shock</Button></div>
  </>}
 </section>
}
