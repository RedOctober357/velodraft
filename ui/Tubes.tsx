import {YokeTracking} from './YokeOffset'
import React,{useState,useMemo,useEffect} from 'react'
import {Cylinder,ArrowRight,ChevronRight,Route,ScanLine,Printer,Box,Save,SlidersHorizontal,BookOpen,Ruler,Check,Settings2,ChevronDown,ArrowRightLeft,Plus,Trash2,BookmarkPlus,FlipHorizontal2,Download,Crosshair,Info,Eye,RotateCw,ClipboardList,ChevronUp} from 'lucide-react'
import {NumberBox,Num,StandardSelect,Stat,Section,Select,Hint,Switch,Button,IconButton,Segment,Metric,ModalBox} from './Controls'
import {Tube,TubeModel,forkId,activeIds,tubeLabel,profile,shortName,Prefs,Patch,Standard} from './types'
import {SectionBadge} from './SectionEditor'
import {crossSize,stationCross,crossName} from './sections'
import {LengthLink} from './TubeLengths'
import {seatCollar} from './seatCollar'
import {customTitle} from './customParts'
import {selectedPart} from './partData'
import {roughLength,commonCrop,cropRange,edgeText,planNote,stateName} from './stockFit'
import {BendEditor,useSchedule} from './Bends'
import {useV} from './studio'
import {fmt,compact,clamp,mm,fmtU} from './math'
import {endNames,millimeterParts,odName,gageText,formatOD,presetGroups,strip,copyTune,checkProfile} from './stock'
import {SheetPreview} from './print/svg'
import {stockArt} from './print/stock'
import {WorkPrint} from './Stays'

type TubeKey={[K in keyof Tube]-?:Tube[K] extends number?K:never}[keyof Tube]
import {ExtraControls} from './ExtraTubes'
export const tubeIDs=['tt','dt','st','ht','bb','cs','csL','ss','ssL','brace','cbr','sbr']
export function useTube(){
 const v=useV(),items=activeIds(v.doc.design,v.s)
 const id=items.includes(v.id)?v.id:items[0]||'st'
 const t=profile(v.doc.design,id),m=v.s.tubes[id]
 const stay=/^(cs|ss)/.test(id)
 const edit=(changes:Partial<Tube>)=>v.tube(id,changes)
 return {v,id,t,m,items,stay,edit,plan:m.stock_plan}
}
export function FamilySelect({category,label,small=false}:{category:Exclude<Standard,'wheel'>|'front'|'rear',label?:string,small?:boolean}){
 const v=useV()
 const custom=customTitle(v.doc,category)
 const {id:choice,fields,changed}=selectedPart(v.doc,category)
 const pick=(id:string)=>v.patch({choices:{[category]:id}})
 return <div className="familyselect"><StandardSelect category={category} value={custom?undefined:choice} custom={custom||undefined} label={label} live small={small} onPick={pick}/>
  {category==='shell'&&v.g.yoke&&!v.doc.design.linkage&&<YokeTracking atShell/>}
  {!custom&&changed&&choice&&<div className="presetedit"><span title={fields.join(', ')}>Edited · {fields.length} {fields.length===1?'field':'fields'}</span><button onClick={()=>pick(choice)}>Restore preset</button></div>}
 </div>
}
function TNum({k,label,help,min=0,max=20000,step,digits=3}:{k:TubeKey,label:string,help?:string,min?:number,max?:number,step?:number,digits?:number}){
 const {v,t,edit}=useTube()
 return <NumberBox v={t[k]} label={label} set={n=>edit({[k]:n})} min={min} max={max} digits={digits} help={help} convert={v.prefs.unit} step={step}/>
}
export function SeatCollarFields(){
 const {data,g}=useV()
 const c=seatCollar(data)
 return <>
  <Num k="seatClamp" label="Clamp depth" min={0} max={100} help="Distance the band covers below the bare seat tube top. Clamp lip is the height above it."/>
  <Num k="seatCollarDia" label="Collar OD" min={0} max={500} help="Outer diameter of the frame clamp body, excluding the bolt. Zero estimates the outside diameter from the seat tube."/>
  {(!g.seatCollarDia||c.undersized)&&<Stat label="Estimated collar OD" n={c.diameter} d={2}/>}
  {c.undersized&&<Hint warning>The entered OD is too small to surround this tube. The drawing shows the estimate.</Hint>}
 </>
}
function OD(){
 const {v,id,t,m,edit,stay}=useTube(),g=v.g
 const [a,b]=endNames(v.data,id),bb=id==='bb',ht=id==='ht'
 const [lock,setLock]=useState(t.h===t.w&&t.h2===t.w2)
 const [same,unify]=useState(t.h===t.h2&&t.w===t.w2)
 const bridge=id==='sbr'||id==='cbr',crown=id.startsWith('fc'),round=bb||ht||bridge||crown||lock,match=bb||bridge||crown||same
 const setDiameter=(side:string,number:number,wide=false)=>{
   const d:Partial<Tube>={}
   if(side==='A'||match){if(!wide)d.h=number;if(round||wide)d.w=number}
   if(side==='B'||match){if(!wide)d.h2=number;if(round||wide)d.w2=number}
   edit(d)
 }
 const diameter=(side:'A'|'B')=>{
  const h=side==='A'?t.h:t.h2,w=side==='A'?t.w:t.w2
  return <>
   <div className="subcap">{match?'Both ends':side+' · '+(side==='A'?a:b)}</div>
   <Select value="" aria={'Standard outside diameter '+side} set={n=>{if(n)setDiameter(side,+n)}} options={[['',round?'Standard OD…':'Standard height…'],...millimeterParts.map(n=>[String(n),odName(n)] as const)]}/>
   <NumberBox v={h} label={(match?'':side+' · ')+(round?'Outside diameter':'Height')} set={n=>setDiameter(side,n)} min={2} max={300} digits={3} convert={v.prefs.unit}/>
   {!round&&<NumberBox label={(match?'':side+' · ')+'Width'} v={w} set={n=>setDiameter(side,n,true)} min={2} max={300} digits={3} convert={v.prefs.unit}/>}
  </>
 }
 return <Section name="Outside profile">
  {!bb&&!ht&&!bridge&&!crown&&<Button icon={SlidersHorizontal} kind={t.sections?.length?'subtle':''} onClick={()=>{v.setSub(id);v.setModal('sections')}}>{t.sections?.length?'Edit '+t.sections.length+' sections':'Section editor'}</Button>}
  {t.sections?.length?<>{t.sections.map((row,n)=><div key={n} className="profileTiny">
    <SectionBadge row={row}/><span>{compact(row.at,3)} mm</span><b title={crossName(stationCross(row))}>{crossSize(stationCross(row))}</b></div>)}
   <small>From usable A · H × W in mm{t.sectionRef?' · '+t.sectionRef.name+(t.sectionRef.edited?' (edited)':''):''}</small>
  </>:<>
  {!bb&&!ht&&!bridge&&!crown&&<Segment label="Section shape" value={round?'round':'oval'} onChange={e=>{setLock(e==='round');if(e==='round')edit({w:t.h,w2:t.h2})}} options={[['round','Round'],['oval','Oval']]}/>}
  {!bb&&!bridge&&!crown&&<Switch label="Same size at both ends" value={match} set={n=>{unify(n);if(n)edit({w2:t.w,h2:t.h})}}/>}
  {diameter('A')}
  {!match&&diameter('B')}
  {ht&&<Select label="Head profile" inline value={g.headProfile} set={headProfile=>v.geo({headProfile})} options={[['taper','Straight / taper'],['butted','Relieved center']]}/>}
  {ht&&g.headProfile==='butted'?<>
    <Num k="headWaist" label="Waist diameter" min={3} max={150}/>
    <Num k="headFlat" label="Full OD at ends" min={0}/>
    <Num k="headTransition" label="Transition" min={0}/>
  </>:!match&&<>
   <TNum label="Taper starts at" k="taperStart" max={Math.max(.01,m.length-.1)}/>
   <TNum label="Taper length" k="taper"/>
   <small>Measured from A. Set length to zero to taper all the way to B.</small>
  </>}
  </>}
  {bb&&<><Num k="bbWidth" label="Shell width" min={10} max={400}/><FamilySelect category="shell" label="Shell standard"/></>}
  {id==='st'&&<><Num k="slotDia" label="Relief hole" min={0}/><Num k="seatSlot" label="Slot length" min={0}/><SeatCollarFields/></>}
  {bridge&&<small>Straight round stock. A goes to the drive stay, B to the left stay. Set location in Stays.</small>}
  {id==='brace'&&<><Num k="braceA" label="Up the seat tube" min={0}/><Num k="braceB" label="Along down tube" min={0}/></>}
  <Select label="Material" inline value={t.material} set={material=>edit({material,customDensity:0})} options={['Steel','Stainless','Titanium','Aluminium','Carbon','Custom']}/>
  <NumberBox label="Density" unit="g/cm³" step={.05} digits={3} min={.001} max={40} v={m.stock_plan.density} set={customDensity=>edit({customDensity})}/>
  <label className="fieldLabel">Supplier / stock number<input key={id+t.spec} defaultValue={t.spec} placeholder="Optional" className="field" maxLength={90} onBlur={e=>{if(t.spec!==e.target.value.trim())edit({spec:e.target.value.trim()})}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
 </Section>
}
function Walls(){
 const {v,id,t,m,edit,plan}=useTube()
 const [a,b]=endNames(v.data,id)
 const butt=(first:boolean)=>{
   const k=first?'la':'lb',w=first?'wa':'wb',transition=first?'ta':'tb'
   return <>
    <div className="subcap">{first?'A · '+a:'B · '+b}</div>
    <TNum k={k} label={(first?'A':'B')+' butt length'} digits={2}/>
    <TNum k={w} label={(first?'A':'B')+' wall'} min={.01} step={.05} max={30}/>
    <TNum k={transition} label={(first?'A':'B')+' transition'} digits={2}/>
    {t[k]>0&&m.pattern_ok&&<Stat label="Full butt retained" n={first?plan.kept_a:plan.kept_b} warn={(first?plan.kept_a:plan.kept_b)<0} d={2}/>}
   </>
 }
 return <Section name="Gauge & butting">
  <Select aria="Gauge presets" value="" set={n=>{if(n)edit({...presetGroups[+n][1],ta:0,tb:0,customDensity:0})}} options={[['','Generic wall presets…'],...presetGroups.map(([name],i)=>[String(i),name] as const)]}/>
  <TNum k="wall" label="Center wall" min={.01} max={30} step={.05}/>
  <Button onClick={()=>edit({la:0,lb:0,ta:0,tb:0,wa:t.wall,wb:t.wall})}>Make straight gauge</Button>
  {butt(true)}{butt(false)}
  <Button icon={ArrowRightLeft} onClick={()=>edit({la:t.lb,lb:t.la,ta:t.tb,tb:t.ta,wa:t.wb,wb:t.wa,reverse:!t.reverse})}>Swap A / B butts</Button>
  <small>{t.rawButts?'Lengths start at the usable blank ends.':'Lengths start at the design joint datums.'} Transitions follow the full butt. Outside dimensions and bend locations stay fixed.</small>
 </Section>
}
function Stock(){
 const {v,id,t,m,edit,plan}=useTube()
 const runs=useSchedule(),sc=runs[id],p=sc?.placement,spare=plan.usable-m.blank
 const balance=commonCrop(runs,id,v.g.asymmetric)
 const shell=id==='ht'||id==='bb',valid=m.form_ok&&m.pattern_ok&&m.blank>0
 const options=v.prefs.shop.schedule,keep=options.reserve??0
 const inch=v.prefs.unit==='in'
 const target=p?.variable?'Set axial position':'Balance butts'
 const canSlide=t.stock>0&&spare>0&&valid
 const openRack=()=>{v.setSub(id);v.setModal('rack')}
 return <>
 <Section name="Raw blank">
  {!shell&&<Button icon={ClipboardList} onClick={openRack}>Stock planner</Button>}
  {t.sections?.length?<Button icon={SlidersHorizontal} onClick={()=>{v.setSub(id);v.setModal('sections')}}>Edit stock & sections</Button>:<><TNum k="stock" label="Stock length" digits={2}/>
  <TNum k="loss" label="Unusable length" digits={2}/></>}
  <Stat label="Usable stock" n={t.stock?plan.usable:'—'} d={2}/>
  <Stat label="Tip to tip" n={valid?m.blank:'Review ends'} d={2} warn={!valid}/>
  {!shell&&<Stat label="Blank with allowances" n={p?roughLength(sc):!sc?'…':'Hold'} d={2} warn={!!sc&&!p}/>}
  {t.stock>0&&valid&&(p||shell)&&<Stat label="After rough blank" n={p?p.room:spare} warn={(p?p.room:spare)<0} d={2}/>}
  {!shell&&<Switch label="Butts on raw stock" value={t.rawButts} set={rawButts=>edit({rawButts})} sub="Measure the butts from the two usable ends."/>}
  {t.rawButts&&!shell&&<NumberBox label="Minimum retained butt" v={keep} min={0} max={500} digits={2} help="Applies at each full-thickness butt on every tube in your shop. Set the required wall reserve beyond the deepest cut." set={reserve=>v.setShop({schedule:{...options,reserve}})}/>}
  {t.stock>0&&!shell&&valid&&<>
   <TNum k="crop" label="A to finished tip" digits={3}/>
   <Stat label="B to finished tip" n={plan.crop_b} warn={plan.crop_b<0} d={2}/>
   {canSlide&&<input type="range" aria-label="Slide cut along stock" min={0} max={spare} step={.01} value={clamp(t.crop,0,spare)} onChange={e=>edit({crop:+e.target.value})}/>}
   {p&&<div className="fitResult">
     <div className="flexrow"><b>{stateName(p)}</b><span className="grow"/><small>{balance?.pair?'Both stays':'This tube'}</small></div>
     {balance&&<>
       <Stat label="Allowed A crop" n={cropRange(balance,inch)} u="mm"/>
       <Stat label="Proposed A crop" n={balance.balance} d={3}/>
       {balance.a!=null&&<Stat label="Proposed A reserve" n={balance.a} d={2}/>}
       {balance.b!=null&&<Stat label="Proposed B reserve" n={balance.b} d={2}/>}
     </>}
     {p.balance!=null&&!balance&&<Hint warning>Both stays share a crop. Check the other side or use independent stays.</Hint>}
     <small>Current offcuts to the rough ends</small>
     <Stat label="From usable A" n={edgeText(p.roughA,inch)} warn={p.roughA<-.000001}/>
     <Stat label="From usable B" n={edgeText(p.roughB,inch)} warn={p.roughB<-.000001}/>
   </div>}
   <div className="flexrow"><Button kind="subtle" disabled={!balance} onClick={()=>balance&&edit({crop:balance.center})}>Center cut</Button>
   {p?.hasButts&&<Button kind="subtle" className="grow" disabled={!balance} onClick={()=>balance&&edit({crop:balance.balance})}>{target}</Button>}</div>
  </>}
  {sc&&!shell&&<Hint warning={!!p&&p.status!=='ready'&&p.status!=='measure'||!valid}>{planNote(t,m,sc)}</Hint>}
  {!shell&&<small>Crop runs from usable stock to the finished tip. Offcuts stop at the rough blank. Allow for the saw and grip. Check taper positions separately.</small>}
 </Section>
 <Section name="Joint checks">
  {valid?<>{(['a','b'] as const).map(k=><React.Fragment key={k}>
    <div className="subcap">{k.toUpperCase()} · {endNames(v.data,id)[k==='a'?0:1]}</div>
    <Stat label="Wall at deepest cut" n={plan[`at_${k}`]} d={3}/>
    <Stat label="Notch depth" n={plan[`deep_${k}`]-m[`trim_${k}`]} d={2}/>
    {(k==='a'?t.la:t.lb)>0&&<Stat label="Butt beyond notch" n={plan[`kept_${k}`]} warn={plan[`kept_${k}`]<(t.rawButts?keep:0)} d={2}/>}
   </React.Fragment>)}</>:<Hint warning>Resolve the bend or contour before laying out this blank.</Hint>}
  <WorkPrint what="Stock" label="Stock report"/>
 </Section>
 </>
}
function SavedShapes(){
 const {v,id,t,edit}=useTube()
 const items=v.prefs.parts.filter(i=>i.category==='Tube stock')
 const key=v.prefs.parts.length
 const [name,rename]=useState(t.spec||t.material+' · '+formatOD(t.h,t.w)+' · '+gageText(t))
 const save=()=>{
  if(!name.trim())return
  const list=[{name:name.trim(),category:'Tube stock',patch:{tubes:{[id]:strip(t)}}},...v.prefs.parts.filter(x=>x.name!==name.trim()||x.category!=='Tube stock')]
  v.pref({parts:list});v.say('Profile saved to your local library','ok')
 }
 return <Section name="My tube stock" open={false}>
  <input aria-label="Tube stock name" className="field" value={name} onChange={e=>rename(e.target.value)} maxLength={90}/>
  <Button onClick={save} disabled={!name.trim()} icon={BookmarkPlus}>{items.some(q=>q.name===name.trim())?'Update profile':'Save profile'}</Button>
  {items.length>0&&<Select aria="My tube profiles" value="" set={index=>{const s=items[+index];if(s&&index){const {mode,bends,reverse,...shape}=Object.values(s.patch.tubes||{})[0]||{};edit({sections:[],sectionRef:null,...shape});rename(s.name)}}} options={[['','Apply saved profile…'],...items.map((x,i)=>[String(i),x.name] as const)]}/>}
  <small>Stores the wall and shape, material and raw stock. Bends stay with the frame.</small>
 </Section>
}
export function Tubes(){
 const {v,id,t,m,items,stay,edit}=useTube()
 const [tab,change]=useState('Profile'),[index,pick]=useState(0)
 useEffect(()=>{pick(0);if(/^x[1-8]$/.test(id))change('Profile')},[id])
 const canBend=!forkId(id)&&!['ht','bb','cbr','sbr'].includes(id)
 const panel=tab==='Bends'&&!canBend?'Profile':tab
 const openStay=()=>{v.setStay(id);v.go('Stays')}
 const g=v.g
 return <>
  <div className="pinControls">
   {stay&&!v.s.motion&&<div className="stayEnds"><button onClick={()=>v.inspect('Dropouts')}><b>A</b> Dropout <ChevronRight size={13}/></button>{id.startsWith('cs')&&<button onClick={()=>v.inspect('Yokes')}><b>B</b> {g.yoke&&(!g.yokeDs||!id.endsWith('L'))?'Yoke':'Add yoke'} <ChevronRight size={13}/></button>}</div>}
   {v.doc.setups?.locked&&<Hint>Frame locked. Unlock above the drawing to change the tubing.</Hint>}
   <LengthLink id={id} summary/>
   <ExtraControls/>
   {v.view!=='spatial'&&(m.target_a||m.target_b||v.s.stayJoints?.some(f=>f.spec.id===id))&&<Button icon={Box} onClick={()=>{v.setId(id);v.setSub('tube-only');v.setView('spatial')}}>Inspect cuts in 3D</Button>}
   {forkId(id)&&<><Button icon={Route} kind="subtle" onClick={()=>v.go('Fork builder')}>Open fork builder</Button>
   {id!=='fs'&&<Hint>Both sides use the same stock. End A is {id.startsWith('fb')?'at the dropout':'at the steerer'}.</Hint>}</>}
  </div>
  <div className="subtabs compactTabs">{['Profile','Walls','Stock',...canBend?['Bends']:[]].map(k=><button key={k} className={k===panel?'active':''} onClick={()=>change(k)}>{k}</button>)}</div>
  <div key={id+panel}>
   {panel==='Profile'&&id==='fs'?<Section name="Steerer stock">
     <NumberBox label="Base OD" v={t.h} set={h=>edit({h,w:h})} min={10} convert={v.prefs.unit}/>
     <Num k="steerer" label="Top OD" min={10}/>
     {t.h!==t.h2&&<TNum label="Taper above race" k="taper" min={1}/>}
     <Select label="Material" inline value={t.material} set={material=>edit({material,customDensity:0})} options={['Steel','Stainless','Titanium','Aluminium','Custom']}/>
     <Hint>The taper starts at the race. Adjust the steerer extension and top cap in Fork builder.</Hint>
    </Section>:panel==='Profile'?<OD/>:panel==='Walls'?<Walls/>:panel==='Stock'?<Stock/>:
    <Section name="Centerline bends">
     {stay&&<Button icon={Route} kind="subtle" onClick={openStay}>Full stay layout</Button>}
     <BendEditor id={id} active={index} choose={pick}/>
     <WorkPrint what="Bends" label="Bender record"/>
    </Section>}
   {v.s.issues.filter(i=>(i.area===id||stay&&i.area===id.slice(0,2))&&!(i.level==='error'&&panel==='Bends')).map((i,j)=><div key={j} className="issueinset"><Hint warning>{i.text}</Hint></div>)}
   {id!=='fs'&&<SavedShapes/>}
   <Section name="Frame members" open={false}>
    <Switch label="Top tube" value={g.topPresent} set={topPresent=>v.geo({topPresent})}/>
    <Switch label="Down tube" value={g.downPresent} set={downPresent=>v.geo({downPresent})}/>
    <Switch label="Cross brace" value={g.brace} set={brace=>{v.geo({brace});if(brace){v.setId('brace');change('Profile')}}}/>
    <Switch label="Bottom bracket" value={g.bbPresent} set={bbPresent=>v.geo({bbPresent})}/>
    <Switch label="Independent left stays" value={g.asymmetric} set={asymmetric=>v.geo({asymmetric})}/>
   </Section>
   <div className="pinControls">
    {stay&&panel!=='Bends'&&<Button icon={Route} onClick={openStay}>Open stays</Button>}
    {(m.target_a||m.target_b)&&<Button icon={ScanLine} onClick={()=>{v.setNotch(id);v.go('Notching')}}>Set up notches</Button>}
    <WorkPrint what="Cut" label="Frame cut list"/>
    <Button icon={ArrowRightLeft} onClick={()=>v.setModal('cutChanges')}>Cut list changes</Button>
   </div>
  </div>
 </>
}
export function TubeTray(){
 const {v,id,t,m,plan}=useTube()
 const [open,show]=useState(true)
 const run=useSchedule()[id]
 const art=useMemo(()=>stockArt(v.data,id,run),[v.data,id,run])
 return <div className="tubetray">
  <div className="traytitle">
   <button className="traytoggle" onClick={()=>show(!open)}><Cylinder size={16}/>{tubeLabel[id]}{open?<ChevronDown size={15}/>:<ChevronUp size={15}/>}</button>
   <span>{t.material}</span>
   <div className="grow"/>
   <span>Tip to tip <b>{m.pattern_ok?fmt(m.blank,2)+' mm':'Hold'}</b></span>
   <span>Tube mass <b>{fmt(m.mass,0)} g</b></span>
   <Button icon={Cylinder} onClick={()=>{v.setSub(id);v.setModal('rack')}}>Stock planner</Button>
   <Button icon={ClipboardList} onClick={()=>{v.setSub('Cut');v.setModal('export')}}>Cut list</Button>
  </div>
  {open&&<div className="tubesection"><SheetPreview sheet={art}/></div>}
 </div>
}

