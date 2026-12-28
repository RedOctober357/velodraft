import React,{useEffect,useRef,useState} from 'react'
import {ArrowLeftRight,Check,ChevronDown,CopyPlus,Layers2,LockKeyhole,LockKeyholeOpen,Minus,PenLine,Plus,Settings2,SlidersHorizontal,Trash2,X} from 'lucide-react'
import {Button,Hint,IconButton,ModalBox,NumberBox,Segment,Select} from './Controls'
import {useV} from './studio'
import {series,type Choices,type Scene,type Patch} from './types'
import {errorText} from './bridge'
import {compact,fmt,signed} from './math'
import {MiniBike} from './Canvas'
import {atSag,changes,named,rideScene,rolling,stored} from './riding'
import './rides.css'

type Popup='sag'|'setups'|'overlay'
export function RideBar(){
 const v=useV(),{doc,g}=v,other=stored(doc),lock=!!doc.setups?.locked,active=named(doc)
 const [menu,set]=useState<Popup>(),host=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   if(!menu)return
   const outside=(e:PointerEvent)=>{if(!host.current?.contains(e.target as Node))set(undefined)}
   const keys=(e:KeyboardEvent)=>{if(e.key==='Escape')set(undefined)}
   window.addEventListener('pointerdown',outside,true)
   window.addEventListener('keydown',keys,true)
   return()=>{window.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',keys,true)}
 },[menu])
 useEffect(()=>{if(v.modal)set(undefined)},[v.modal])
 useEffect(()=>{
   if(v.sub==='find-sag'&&!v.modal){set('sag');v.setSub('')}
 },[v.sub,v.modal])
 const show=(which:Popup)=>set(menu===which?undefined:which)
 const manage=(mode:string)=>{set(undefined);v.setSub(mode);v.setModal('rides')}
 const toggle=async()=>{
    set(undefined)
    const ok=await v.ride(lock?'unlock':'lock')
    if(ok)v.say(lock?(other.length?'Frame unlocked. Frame edits affect all setups.':'Frame unlocked.'):'Frame locked. Try parts and sag with the welds held fixed.','ok')
 }
 const swap=async(name:string)=>{
    set(undefined)
    if(menu==='overlay')v.overlay(name)
    else await v.ride('switch',name)
 }
 const rear=doc.design.linkage,fork=g.forkType==='suspension'&&g.travel>0
 const compare=!!v.compareRide&&v.view!=='spatial'
 const Icon=lock?LockKeyhole:LockKeyholeOpen
 return <div className="rideBar" ref={host}>
  <button className="rideLock" onClick={toggle} title={lock?'Unlock to change the shared frame':'Hold welded frame dimensions during component changes'} aria-pressed={lock} aria-label={lock?'Unlock frame':'Lock frame'}><Icon size={15}/><span>{lock?'Frame locked':'Lock frame'}</span></button>
  <i/>
  <button className="rideCurrent" aria-expanded={menu==='setups'} aria-label="Choose riding setup" title={'Riding setup · '+active} onClick={()=>show('setups')}><span>{active}</span><ChevronDown size={14}/></button>
  <button className="rideNew" aria-label="New setup" title="Copy the current setup and change components" disabled={other.length>=11} onClick={()=>manage('new')}><Plus size={15}/><span>New setup</span></button>
  <span className="grow"/>
  {(fork||rear)&&<button className="rideSag" aria-expanded={menu==='sag'} aria-label="Adjust sag" onClick={()=>show('sag')}><SlidersHorizontal size={15}/>Sag
    <span>{[fork&&compact(atSag(g),1)+'%',rear&&compact(rear.sag,1)+'%'].filter(Boolean).join(' / ')}</span><ChevronDown size={13}/></button>}
  {!!other.length&&<button className="rideOverlay" aria-pressed={compare} aria-expanded={menu==='overlay'} aria-label="Overlay a setup" onClick={()=>show('overlay')} title="Overlay a setup"><Layers2 size={15}/><span>{compare?v.compareRide:'Overlay'}</span><ChevronDown size={13}/></button>}
  {menu==='sag'?<SagPanel close={()=>set(undefined)}/>:menu&&<div role="group" aria-label={menu==='overlay'?'Overlay options':'Riding setups'} className={'ridePop '+menu}>
    <div className="rideHead"><b>{menu==='overlay'?'Overlay on drawing':'Riding setups'}</b><small>{1+other.length} / 12</small></div>
    {menu==='setups'?<div className="rideRow chosen"><Check size={15}/><div><b>{active}</b><small>{rolling(g)}</small></div><span>Active</span></div>:
     <button className="rideRow" onClick={()=>swap('')}><Minus size={15}/>No overlay</button>}
    <div className="rideChoices">{other.map(row=><button key={row.name} onClick={()=>swap(row.name)} aria-label={(menu==='overlay'?'Overlay ':'Switch to ')+row.name} className="rideRow">
       {menu==='overlay'?(row.name===v.compareRide?<Check size={15}/>:<Layers2 size={15}/>):<ArrowLeftRight size={15}/>}
       <div><b>{row.name}</b><small>{rolling(row.g)}</small></div>
    </button>)}</div>
    <div className="rideRow foot"><Button kind="subtle" icon={Settings2} onClick={()=>manage('manage')}>Manage setups</Button>
     {menu==='setups'&&<Button kind="primary" disabled={other.length>=11} icon={Plus} onClick={()=>manage('new')}>New setup</Button>}</div>
  </div>}
 </div>
}

function SagRange({name,total,percent,onChange}:{name:string,total:number,percent:number,onChange:(x:number)=>void}){
 const [draft,change]=useState<number>(),drag=useRef<number|undefined>(undefined)
 const pointer=useRef(false)
 const value=draft??percent
 const commit=()=>{
    const goal=drag.current
    if(goal===undefined)return
    drag.current=undefined
    change(undefined)
    if(Math.abs(goal-percent)>.00001)onChange(goal)
 }
 return <div className="rideRange">
   <div><b>{name}</b><span>{compact(value/100*total,2)} of {compact(total,2)} mm</span></div>
   <div><input aria-label={name+' sag slider'} type="range" min={0} max={100} step={.5} value={value}
    onPointerDown={e=>{pointer.current=true;e.currentTarget.setPointerCapture(e.pointerId)}}
    onChange={e=>{const x=+e.currentTarget.value;drag.current=x;change(x);if(!pointer.current)commit()}}
    onLostPointerCapture={()=>{pointer.current=false;commit()}} onKeyUp={commit} onBlur={commit}
    onPointerCancel={()=>{pointer.current=false;drag.current=undefined;change(undefined)}}/>
    <NumberBox label={name+' sag'} unit="%" v={value} min={0} max={100} set={onChange} step={.5}/></div>
 </div>
}
function SagPanel({close}:{close:()=>void}){
 const v=useV(),{g,doc}=v,rear=doc.design.linkage
 const change=(patch:Patch)=>{v.setSim('sagged');v.patch(patch)}
 return <div className="ridePop sag" role="group" aria-label="Suspension position">
   <div className="rideHead"><b>Suspension sag</b><IconButton icon={X} title="Close sag controls" onClick={close}/></div>
   <Segment label="Drawing position" value={v.sim} onChange={v.setSim} options={[['unloaded','Topped out'],['sagged','At sag'],['bottomOut','Bottom-out']]}/>
   {g.forkType==='suspension'&&g.travel>0&&<SagRange name="Fork" total={g.travel} percent={atSag(g)}
    onChange={n=>change({g:{sag:g.travel*n/100}})}/>}
   {rear&&<SagRange name="Shock" total={rear.stroke} percent={rear.sag} onChange={sag=>change({linkage:{sag}})}/>}
   {rear?.fork==='extended'&&<small>Suspension analysis holds the fork extended. Switch to paired stroke in Suspension to include fork sag.</small>}
   {rear&&<small>Rear sag uses shock stroke. The linkage sets wheel travel.</small>}
   <div className="rideCaption">{doc.setups?.locked?'Frame locked. Sag changes the riding position.':'Frame unlocked. Lock before changing sag to keep the tubing fixed.'}
     {!doc.setups?.locked&&<button className="textlink" onClick={()=>v.ride('lock')}>Lock frame</button>}
   </div>
 </div>
}

function Delta({now,base}:{now:Scene,base:Scene}){
 const v=useV(),unit=v.prefs.unit
 return <div className="rideDelta">{changes(now,base,v.sim).map(x=>{
    const inch=x.unit==='mm'&&unit==='in',c=inch?25.4:1,digits=x.digits+(inch?2:0),n=x.d/c
    return <div key={x.name} title={'Reference '+fmt(x.b/c,digits)+' '+(inch?'in':x.unit)}>
      <small>{x.name}</small><b>{fmt(x.a/c,digits)}<small>{inch?'in':x.unit}</small></b>
      <span className={Math.abs(n)>=.5*10**-digits?'delta':''}>{Math.abs(n)<.5*10**-digits?'—':signed(n,digits)}</span>
    </div>
 })}</div>
}
export function RideTray({base}:{base:Scene}){
 const v=useV()
 return <div className="rideTray">
   <div><small>Change from</small><b title={v.compareRide}>{v.compareRide}</b>
    <button className="textlink" onClick={()=>v.overlay('')}>Hide overlay</button>
   </div>
   <Delta now={v.data} base={base}/>
 </div>
}

const wheelOptions=series('wheel').map(q=>[q.id,q.title] as const)
const forkOptions=series('fork').map(q=>[q.id,q.title] as const)
type Mode='new'|'rename'|'manage'
export function Rides(){
 const v=useV(),{doc,g}=v,other=stored(doc),active=named(doc)
 const names=[active,...other.map(r=>r.name)].map(n=>n.toLowerCase())
 let i=other.length+2
 while(names.includes('setup '+i))i++
 const start='Setup '+i
 const [mode,setMode]=useState<Mode>(v.sub==='manage'?'manage':'new')
 const [name,edit]=useState(start),[choices,pick]=useState<Choices>({})
 const [remove,ask]=useState(''),[busy,wait]=useState(false)
 const [preview,show]=useState<{key:string,scene?:Scene,error?:string}>()
 const key=JSON.stringify(choices)
 const wanted=name.trim(),unique=!!wanted&&(mode==='rename'&&wanted.toLowerCase()===active.toLowerCase()||!names.includes(wanted.toLowerCase()))
 const patch:Patch=key==='{}'?{}:{choices}
 const matches=preview?.key===key
 const trial=matches?preview.scene:undefined
 useEffect(()=>{
    if(mode!=='new')return
    let live=true
    const run=()=>rideScene(doc,'duplicate',start,key==='{}'?undefined:{choices:JSON.parse(key)}).then(scene=>{if(live)show({key,scene})}).catch(e=>{if(live)show({key,error:errorText(e)})})
    const timer=setTimeout(run,60)
    return()=>{live=false;clearTimeout(timer)}
 },[key,mode,doc])
 const begin=(mode:Mode)=>{edit(mode==='rename'?active:start);ask('');setMode(mode)}
 const save=async()=>{
    if(busy||!unique||mode==='manage'||mode==='new'&&!trial)return
    wait(true)
    const ok=await v.ride(mode==='rename'?'rename':'duplicate',wanted,mode==='new'&&patch.choices?patch:undefined,doc)
    wait(false)
    if(ok){
       v.dismiss()
       if(mode==='new'){
         if(v.page!=='Design')v.inspect('Wheels')
         v.setFocus(undefined)
       }
    }
 }
 const select=(role:'front'|'rear'|'fork',value:string)=>pick(old=>({...old,[role]:value||undefined}))
 const removeRow=async(name:string)=>{
    if(remove!==name){ask(name);return}
    wait(true)
    if(await v.ride('remove',name,undefined,doc))ask('')
    wait(false)
 }
 return <ModalBox units extra="rideDialog" title={mode==='new'?'New riding setup':mode==='rename'?'Rename setup':'Riding setups'} tag={'One frame · '+(1+other.length)+' / 12 setups'} foot={<>
    {mode==='new'?<span className="rideFoot"><LockKeyhole size={14}/>Locks the shared frame</span>:mode==='manage'?<Button icon={Plus} disabled={busy||other.length>=11} onClick={()=>begin('new')}>New setup</Button>:null}
    <span className="grow"/><Button onClick={v.dismiss}>{mode==='manage'?'Done':'Cancel'}</Button>
    {mode!=='manage'&&<Button kind="primary" disabled={!unique||busy||mode==='new'&&!trial} icon={mode==='new'?CopyPlus:Check} onClick={save}>{mode==='new'?'Create setup':'Rename'}</Button>}
 </>}>
   {mode!=='manage'&&<label className="rideTitle">Setup name
    <input aria-label="Setup name" autoFocus maxLength={48} value={name} onFocus={e=>e.target.select()} onChange={e=>edit(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter')save()}}/>
    {!unique&&<small role="alert">{wanted?'Choose a different name.':'Enter a name.'}</small>}</label>}
   {mode==='new'?<div className="rideCreate">
     <div>
       <h3>Copy {active}</h3>
       <p>Change any of these parts now, or keep the current build and edit it on the drawing.</p>
       <Select label="Front wheel" value={choices.front||''} set={q=>select('front',q)} options={[[ '', 'Current · '+compact(g.frontDia)+' mm OD'],...wheelOptions]}/>
       <Select label="Rear wheel" value={choices.rear||''} set={q=>select('rear',q)} options={[[ '', 'Current · '+compact(g.rearDia)+' mm OD'],...wheelOptions]}/>
       {!doc.design.forkBuild?<Select label="Fork" value={choices.fork||''} set={q=>select('fork',q)} options={[[ '', 'Current · '+compact(v.m.forkAC)+' mm A–C'],...forkOptions]}/>:<Hint>All setups use the custom-built fork.</Hint>}
       <small>Each setup keeps its wheels, fork settings, sag, cockpit, drivetrain and other component settings. Save the bike to keep every setup.</small>
     </div>
     <div className="ridePreview" aria-live="polite">
       {trial?<><div className="rideHead"><b>{rolling(trial.doc.design.g)}</b><small>{v.sim==='unloaded'?'Topped out':v.sim==='sagged'?'At sag':'Bottom-out'}</small></div>
          <MiniBike scene={trial} uid="ride-preview" pose={v.sim}/>
          <small>Change from {active}</small><Delta now={trial} base={v.data}/>
          {trial.s.issues.length>0&&<small className="rideAttention">{trial.s.issues.length} checks to review after switching</small>}</>:
          matches&&preview.error?<Hint warning>{preview.error}</Hint>:<p>Checking the locked frame…</p>}
     </div>
   </div>:mode==='manage'?<div className="rideManage">
     <p>Switching saves the active parts and locks the frame. Unlock to edit the frame shared by all setups.</p>
     <div className="rideRow chosen"><Check size={16}/><div><b>{active}</b><small>Active · {rolling(g)}</small></div><Button icon={PenLine} onClick={()=>begin('rename')}>Rename</Button></div>
     {other.map(list=><div key={list.name} className="rideRow">
       <div><b>{list.name}</b><small>{rolling(list.g)}</small></div>
       {remove===list.name?<><Button onClick={()=>ask('')}>Cancel</Button><Button onClick={()=>removeRow(list.name)} disabled={busy}>Remove setup</Button></>:<>
         <Button icon={Layers2} onClick={()=>{v.overlay(list.name);v.dismiss()}}>Overlay</Button>
         <Button disabled={busy} onClick={async()=>{wait(true);if(await v.ride('switch',list.name,undefined,doc))v.dismiss();wait(false)}}>Switch</Button>
         <IconButton title={'Remove '+list.name} icon={Trash2} onClick={()=>removeRow(list.name)}/>
       </>}
     </div>)}
   </div>:null}
 </ModalBox>
}
