import React,{useState} from 'react'
import {Lock,LockOpen,ArrowRight,ChevronRight,ChevronDown,Pin,TriangleAlert} from 'lucide-react'
import {Button,NumberBox,Segment,Select,Switch,Hint} from '../Controls'
import {compact,mid,pt,dist} from '../math'
import {val,nodeName,xyz,Pair,held} from './model'
import {Diagram} from './Diagram'
import {Plot} from './Plot'
import {useStudy} from './session'

export function Section({title,children,closed=false}:{title:string,children:React.ReactNode,closed?:boolean}){
 const [open,toggle]=useState(!closed)
 return <section className="motionSection">
  <button onClick={()=>toggle(!open)} aria-expanded={open}>{title}<ChevronDown size={14}/></button>
  {open&&<div>{children}</div>}
 </section>
}
export function Metric({label,value,bad=false}:{label:string,value:string,bad?:boolean}){
 return <div className={'motionMetric'+(bad?' flagged':'')}><span>{label}</span><b>{value}</b></div>
}
export function LockLength({id,length}:{id:string,length:number}){
 const {a,change}=useStudy(),on=id in a.lengths
 return <button type="button" className={'motionLock'+(on?' active':'')} aria-label={(on?'Unlock ':'Lock ')+id+' length'} aria-pressed={on} onClick={()=>{
  const lengths={...a.lengths}
  if(on)delete lengths[id]
  else lengths[id]=length
  change({lengths})
 }}>{on?<Lock size={13}/>:<LockOpen size={13}/>}</button>
}
export function ShockControls(){
 const {a,r,change}=useStudy()
 const lock=a.locks.includes('E')||!!a.lengths.EF
 const adjust=(length:number)=>{
  const {E,F}=r.setup.points
  const e=mid(xyz(F),xyz(E),length/r.eye)
  change({points:{E:[e.x,e.y]}})
 }
 return <>
  <div className="motionEye"><NumberBox label="Eye to eye" v={r.eye} digits={3} set={adjust} min={1} disabled={lock} help="Moves E along the line from F. Lock EF to keep this eye length when editing."/><LockLength id="EF" length={r.eye}/></div>
  <NumberBox label="Shock stroke" v={a.stroke} min={.1} max={300} step={2.5} set={stroke=>change({stroke})}/>
  <NumberBox label="Shock sag" v={a.sag} min={0} max={100} unit="%" set={sag=>change({sag})}/>
  <Metric label="At sag · wheel" value={val(r.sag.travel,1,' mm')+' / '+val(100*r.sag.travel/r.travel,1,'%')}/>
  <Metric label={compact(a.sag)+'% wheel sag needs'} value={val(r.travelSag.s,2,' mm')}/>
 </>
}
export function PointSelect(){
 const {a,r,point,pick}=useStudy()
 return <Select label="Point" value={point} set={pick} options={r.nodes.map(({id})=>[id,id+' · '+nodeName(a,id)])}/>
}
function PivotEditor({edit}:{edit:()=>void}){
 const c=useStudy(),{a,r,change,point,pick,move,step,setStep,row}=c
 const locked=a.locks.includes(point),coords=r.setup.points[point]
 const lengths=[...r.members,{id:'EF',length:r.eye}].filter(k=>k.id.includes(point))
 const toggle=(id:string)=>change({locks:a.locks.includes(id)?a.locks.filter(k=>k!==id):[...a.locks,id]})
 return <div className="motionSidebar">
  <Section title="Pivot coordinates">
   <div className="motionPointTable"><div className="motionPointHead"><span>ID</span><span>X</span><span>Y</span><span/></div>
   {r.nodes.map(({id,body})=>{
    const [x,y]=r.setup.points[id],fix=a.locks.includes(id)
    return <div className={'motionPointRow'+(id===point?' active':'')} key={id}>
      <button aria-pressed={id===point} onClick={()=>pick(id)} aria-label={'Select '+id+' '+nodeName(a,id)} title={nodeName(a,id)+' · '+body}>
      <b>{id}</b><span>{val(x,2)}</span><span>{val(y,2)}</span></button>
      <button title={fix?'Release '+id:'Hold '+id+' at this position'} aria-label={(fix?'Unlock pivot ':'Lock pivot ')+id} className={'motionLock'+(fix?' active':'')} onClick={()=>toggle(id)}>{fix?<Lock size={13}/>:<LockOpen size={13}/>}</button>
    </div>
   })}</div>
   <small>Full extension · from the BB in mm<br/>+X forward · +Y up · R sets the rear axle</small>
   <Button className="wideButton coordinateOpen" onClick={edit}>Enter coordinates<ChevronRight size={14}/></Button>
  </Section>
  <Section title={point+' · '+nodeName(a,point)}>
   {([0,1] as const).map((i)=><NumberBox key={point+i} label={point+' · '+(i?'Y':'X')} digits={3} disabled={locked} v={coords[i]} min={-3000} max={3000} step={step} set={value=>{const to:Pair=[...coords];to[i]=value;void move(point,to)}}/>)}
   {row.s>0&&<Metric label="At cursor" value={row.points[point].map(k=>val(k,2)).join(', ')}/>}
   <Select label="Drag grid" value={String(step)} set={n=>setStep(+n)} options={[.1,.5,1,2,5,10].map(n=>[String(n),n+' mm'])}/>
   {point==='R'&&<small>Moving R sets horizontal rear center and BB drop as the driving dimensions.</small>}
   <div className="motionLengths">{lengths.map(({id,length})=><div key={id}><b>{id}</b><span>{val(length,3)} mm</span><LockLength id={id} length={length}/></div>)}</div>
   <small>Lock a length to move this point on an arc. Two lengths select the nearest intersection.</small>
  </Section>
  <Button className="wideButton" onClick={c.editLayout}>Change layout<ChevronRight size={14}/></Button>
 </div>
}
export function LayoutDesk({edit}:{edit:()=>void}){
 const {r,a,row,show,scene,pin}=useStudy()
 return <div className="motionColumns">
  <PivotEditor edit={edit}/>
  <div className="motionCenter">
   <Diagram editor/>
   <div className="motionUnder">
    <span><i style={{background:'#ed6b35'}}/>Lower arm</span>
    <span><i style={{background:'#069e95'}}/>Carrier / links</span>
    <span><i style={{background:'#284876'}}/>Rocker</span>
    <span><i style={{background:'#8759ca'}}/>Axle path</span>
    {pin&&<span><i style={{background:'#d98930'}}/>Pinned</span>}
   </div>
   <div className="motionRide">{[
    ['Axle ΔX',val(row.dx,2,' mm')],['Eye to eye',val(row.eye,2,' mm')],['Chain growth',val(row.force.drive?.growth,2,' mm')],['Kickback',val(row.force.drive?.kick,2,'°')]
   ].map(([label,q])=><div key={label}><small>{label}</small><b>{q}</b></div>)}</div>
  </div>
  <div className="motionSidebar motionRight">
   <div className="motionLead"><h3>At the cursor</h3><button onClick={()=>show('Curves')}>All curves <ArrowRight size={13}/></button></div>
   <small>Shock stroke (%) · dashed line at sag</small>
   {(['lr','squat','rise'] as const).map(id=><Plot key={id} id={id} mini/>)}
   <Section title="Shock & sag"><ShockControls/></Section>
   <button className="motionAction" onClick={()=>show('Clearances')}><span>Clearances</span><b className={held(r).length?'flagged':''}>{val(r.gaps[0]?.value,2,' mm')}</b><ChevronRight size={14}/></button>
  </div>
 </div>
}
