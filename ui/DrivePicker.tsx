import React,{useState,useMemo,useRef,useEffect} from 'react'
import {Search,ArrowRight,Check,Radio,Cable,Disc3,RotateCcw,Columns2} from 'lucide-react'
import {useV} from './studio'
import {Button,ModalBox,Segment,NumberBox,Hint,IconButton,Select} from './Controls'
import {G,Doc,Solution,Scene,series,Preset,Patch,Choices} from './types'
import {compact,fmt,vec} from './math'
import {solveDesign,rpc,errorText} from './bridge'
import {armPaint,armStyle,controlName,pairing,shiftNote} from './driveParts'
import {Drivetrain,RearGears} from './RunningGear'
import {cogList,selectedPart} from './partData'
import {transmission} from './chain'
import './drive.css'

const cranks=series('crank'),gears=series('gearing')
const mates:Record<string,string>={transmission:'xs1275',x0wide:'x0-axs',xxwide:'xx-axs',xxslwide:'xxsl-axs',xxsl55:'xxsl-axs',crank90:'eagle90',crank70:'eagle70',xtr:'xtr945',xtrend:'xtr1051',xt:'xt1051',m6200:'deore1051',wide8:'red-xplr',mtb3:'gx-axs',road4:'ultegra-di2'}
const crankFor:Record<string,string>={'xxsl-axs':'xxsl55',xt945:'xt','force-xplr':'wide8',eagle:'mtb3',mtb:'xt',...Object.fromEntries(Object.entries(mates).map(([k,v])=>[v,k]))}
const aspects=[['all','Assembly'],['crank','Crank'],['gearing','Cassette']] as const
const show=(n:number)=>n===999?'Check':fmt(n,2)+' mm'

function Portrait({scene,uid,view}:{scene:Scene,uid:string,view:string}){
 const {doc,s}=scene,{g}=doc.design
 const t=transmission(g,s)
 const D=Math.max(28,...t.stack.map(z=>z.r))+11,R=t.r+18,axle=s.p.rear
 const left=Math.min(t.c2.x-52,axle.x-D),right=view==='gearing'?Math.max(axle.x+D,t.c2.x+46):Math.max(g.crank+26,R)
 const minX=view==='crank'?-R:left
 const bottom=view==='crank'?-R:Math.min(-R,axle.y-D,...(t.geared?[t.c2.y-52]:[]))
 const top=view==='crank'?R:Math.max(R,axle.y+D)
 const adj={...s,p:{...s.p,pedal:vec(-10,g.crank),pedalL:vec(170,g.crank)}}
 return <svg className="gearPortrait" viewBox={`${minX-8} ${-top-8} ${right-minX+16} ${top-bottom+16}`} aria-label="Drivetrain illustration" fill="none" strokeLinejoin="round">
   <g transform="scale(1 -1)">
    <RearGears g={g} s={s}/>
    <Drivetrain g={g} s={adj} uid={uid} portrait/>
   </g>
 </svg>
}
function facts(item:Preset){
 const g=item.g!
 if(g.crankMount)return [g.crankMount,'Q '+g.qFactor+'  ·  '+g.chainLine+' mm line']
 if(g.drive!=='derailleur')return [item.title,g.freehub+'  ·  '+g.chainPitch+' pitch']
 return [g.mechModel||item.title,(g.shiftControl==='mechanical'?'Cable':g.shiftControl==='wired'?'Wire':'Wireless')+'  ·  '+g.smallCog+'–'+g.bigCog+'T  ·  '+g.freehub]
}
function Chip({record}:{record:Preset}){
 const g=record.g!
 if(!g.crankMount){
   const Icon=g.shiftControl==='wireless'?Radio:g.drive==='derailleur'?Cable:Disc3
   return <span className={'gearIcon '+(g.shiftControl||'')}><Icon size={17}/></span>
 }
 const style=armStyle(g as G),paint=armPaint[style]
 return <svg className="crankMini" viewBox="-21 -21 66 66">
   <circle r={17} fill="none" stroke={paint} strokeWidth={4} strokeDasharray="3 1"/>
   <g transform="rotate(45)">
    <path d="M-6 -7H44Q56 -7 56 0Q56 7 44 7H-6Q-15 0 -6 -7Z" fill={paint}/>
    <circle r={4.2} fill="#dadde0"/><circle cx={47} r={3.2} fill="#c3cdd4"/>
    {style==='x0'&&<path d="M11 -4H29L23 4H10Z" fill="#f4f6f7"/>}
    {style==='xtr'&&<path d="M6 -7H14L22 7H6Z" fill="#b0b8c1"/>}
   </g>
 </svg>
}
export function DrivePicker(){
 const v=useV(),{doc}=v
 const [category,tab]=useState<'crank'|'gearing'>('gearing')
 const [view,focus]=useState('all'),[query,search]=useState(''),[filter,narrow]=useState('all'),[compare,split]=useState(false)
 const [choices,pick]=useState<Choices>({}),[overrides,edit]=useState<Partial<G>>({})
 const [trial,receive]=useState<{scene:Scene,patch:Patch}>(),[error,fail]=useState('')
 const patch=useMemo(()=>({choices,g:overrides}),[choices,overrides])
 const changed=Object.keys(choices).length+Object.keys(overrides).length>0
 const scene=trial?.scene||v.data,g=scene.doc.design.g
 const active=scene.doc.hardware.choices||{},list=useRef<HTMLDivElement>(null)
 const busy=!!error||trial?.patch!==patch
 const tweak=(z:Partial<G>)=>edit(previous=>({...previous,...z}))
 const select=(key:'crank'|'gearing',id:string)=>{
   // Returning to the installed component restores its exact measured setup.
   const original=doc.hardware.choices?.[key]===id
   pick(prior=>{
     const c={...prior,[key]:id}
     if(original)delete c[key]
     if(key==='gearing')delete c.hanger
     return c
   })
   edit(values=>{
     const fields={...values}
     if(key==='crank'){delete fields.armGuard;delete fields.ring;delete fields.chainLine}
     else delete fields.sprocket
     return fields
   })
 }
 useEffect(()=>{
   let live=true
   fail('')
   const timer=setTimeout(async()=>{
     try{
       const d=await rpc<Doc>('update',{doc,patch})
       if(!live)return
       const s=await solveDesign(d)
       if(live)receive({scene:{doc:d,s},patch})
     }catch(ex){if(live)fail(errorText(ex))}
   },40)
   return ()=>{live=false;clearTimeout(timer)}
 },[doc,patch])
 useEffect(()=>{list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'})},[category,query,filter])
 const activeGear=category==='gearing'
 const items=(activeGear?gears:cranks).filter(item=>{
   const g=item.g!
   return (filter==='all'||(activeGear?filter===g.shiftControl:filter==='direct'?g.crankBcd===0:g.crankBcd!==0))&&
    [item.group,item.title,...facts(item)].join(' ').toLowerCase().includes(query.trim().toLowerCase())
 })
 const hanger=pairing(g,g.hanger)
 const mate=activeGear?crankFor[active.gearing]:mates[active.crank]
 const other=activeGear?'crank':'gearing'
 const matching=(activeGear?cranks:gears).find(p=>p.id===mate)
 const notes=scene.s.issues.filter(i=>i.area==='crank'||i.area==='parts'||i.target==='armGap'||i.target==='ringGap')
 const resetArms=choices.crank&&(v.g.armMode==='measured'||v.g.armBoot>0)
 const cogs=cogList(g)
 const values=(s:Scene)=>{
   const {g}=s.doc.design,m=s.s.m
   return [compact(g.chainLine)+' mm',compact(g.qFactor)+' mm',show(m.ringGap),show(m.csArmGap??999),show(m.csLArmGap??999)]
 }
 const metrics=values(scene),base=values(v.data)
 const stat=['Chainline','Q factor','Ring gap','Right arm','Left arm']
 const portrait=(a:Scene,name:string,uid:string)=><div className="gearPanel" key={uid}>
   <div className="driveViewLabel"><span>{name}</span><strong>{a.doc.design.g.crankMount}</strong><span>+</span><strong>{a.doc.design.g.mechModel||selectedPart(a.doc,'gearing').label}</strong></div>
   <div><Portrait scene={a} uid={uid} view={view}/></div>
 </div>
 const commit=async()=>{if(busy||!changed)return;const task=v.patch(patch);v.dismiss();await task;v.pick('drive')}
 return <ModalBox units title="Compare drivetrains" tag="Component library" wide extra="drivePicker" foot={<>
    <small>{scene.s.motion?'Ring and arm gaps use the moving links through travel. Verify on the bench.':'Illustrated body and cage positions. Check fit on the bench.'}</small><span className="grow"/>
    <Button onClick={v.dismiss}>Cancel</Button><Button icon={Check} kind="primary" disabled={!changed||busy} onClick={commit}>Apply drivetrain</Button>
 </>}>
 <div className="driveGrid">
  <aside>
   <Segment label="Drivetrain category" options={[['gearing','Derailleurs'],['crank','Cranksets']]} value={category} onChange={id=>{tab(id as typeof category);search('');narrow('all')}}/>
   <div className="forkSearch"><Search size={16}/><input placeholder="Search by name or standard" aria-label="Search drivetrain" value={query} onChange={e=>search(e.target.value)}/></div>
   <Select inline label="Show" aria="Drive filter" options={activeGear?[['all','All drives'],['wireless','Wireless'],['mechanical','Cable'],['wired','Wired'],['none','Single & belt']]:[['all','All cranks'],['direct','Direct mount'],['spider','Spider']]} value={filter} set={narrow}/>
   <div ref={list} className="gearList">
    {items.map(item=>{
      const [title,hint]=facts(item)
      return <button key={item.id} aria-pressed={active[category]===item.id} title={item.title} onClick={()=>select(category,item.id)}>
       <Chip record={item}/><span>{title}<small>{hint}</small></span>{active[category]===item.id&&<Check size={14}/>}
      </button>
    })}
    {!items.length&&<Hint>No matches. Clear the filter or try the model number.</Hint>}
   </div>
  </aside>
  <section>
    <div className="driveTools">
      <Segment label="Illustrated area" options={aspects} value={view} onChange={focus}/>
      <span className="grow"/>
      <Button aria-pressed={compare} icon={Columns2} onClick={()=>split(!compare)}>{compare?'One view':'Side by side'}</Button>
      <IconButton title="Reset drivetrain trial" icon={RotateCcw} onClick={()=>{pick({});edit({})}}/>
    </div>
    <div className={'driveStage'+(compare?' double':'')}>
      {compare&&portrait(v.data,'Current','stock')}
      {portrait(scene,changed?'Trial':'Current','test')}
    </div>
    <div className="driveGears">
      <span>Rear cog</span>
      <div>{cogs.map(n=><button key={n} disabled={busy||g.drive!=='derailleur'} aria-pressed={n===g.sprocket} onClick={()=>tweak({sprocket:n})}>{n}T</button>)}</div>
      <strong>{fmt(g.ring/g.sprocket,2)} ×</strong>
    </div>
    <div className="driveNumbers">
     {metrics.map((value,i)=>{
       const gap=[0,0,scene.s.m.ringGap,scene.s.m.csArmGap,scene.s.m.csLArmGap][i]
       return <div key={i}><span>{stat[i]}</span><strong className={i>1&&(gap<(scene.doc.design.linkage?.hardware.minimum??g.minGap)||!Number.isFinite(gap)||gap===999)?'issue':''}>{value}</strong>
        <small>{value===base[i]?'Unchanged':'Was '+base[i]}</small></div>
     })}
    </div>
    <div className="driveDials">
      <NumberBox label="Arm length" v={g.crank} min={1} max={600} set={crank=>tweak({crank})}/>
      <NumberBox label="Main ring" v={g.ring} min={5} max={220} digits={0} unit="T" set={ring=>tweak({ring:Math.round(ring)})}/>
      <NumberBox label="Chainline" v={g.chainLine} min={1} max={240} set={chainLine=>tweak({chainLine})}/>
    </div>
    <div className="driveMatch">
     <div><strong>{controlName(g)} · {g.freehub}</strong>　{series('hanger').find(p=>p.id===g.hanger)?.title||g.hanger}</div>
     {matching&&mate!==active[other]&&<button className="textlink" onClick={()=>select(other,mate)}>Try {facts(matching)[0]} <ArrowRight size={13}/></button>}
     {hanger&&<Button disabled={busy} onClick={()=>pick(o=>({...o,hanger}))}>{hanger==='full'?'Use Full Mount':hanger==='udh'?'Fit UDH hanger':'Use hanger'}</Button>}
    </div>
    {error?<Hint warning>{error}</Hint>:notes.length||resetArms?<div className="driveNotes">
     {resetArms&&<Hint warning>Applying a different crank clears the measured arms and boot settings.</Hint>}
     {notes.map((item,i)=><Hint key={i} warning>{item.text}</Hint>)}
    </div>:<Hint>{shiftNote(g)}</Hint>}
  </section>
 </div>
 </ModalBox>
}
