import React,{useState,useEffect,useRef} from 'react'
import {Activity,Check,Search,ChevronRight,Info} from 'lucide-react'
import {G,Doc,Patch,Scene,series,Solution,references} from './types'
import {Button,ModalBox,Select,Hint,Segment,Stat} from './Controls'
import {useV} from './studio'
import {solveDesign,rpc,errorText} from './bridge'
import {fmtU,compactU} from './math'
import {ForkPortrait} from './ForkArt'
import {trimOptions,frontAction,frontMatch,forkLeg,archOptions,hasArch,forkArchSide} from './forkParts'
import {SwapReview} from './Swap'
import './fork.css'

function brandOf(p:typeof options[number]){
 if(p.group?.startsWith('Manitou '))return 'Manitou'
 if(p.group?.startsWith('RST '))return 'RST'
 return p.g?.forkModel?.startsWith('fox')?'FOX':p.group?.startsWith('RockShox')?'RockShox':p.group||'Reference'
}
const options=series('fork').filter(p=>p.g?.forkType==='suspension')
const familyOf=(p:typeof options[number])=>['FOX','RST','Manitou'].includes(brandOf(p))?p.group!:brandOf(p)==='RockShox'?p.title.split(' · ')[0]:brandOf(p)
const groups=Array.from(new Set(options.map(familyOf))).map(name=>({name,items:options.filter(p=>familyOf(p)===name)}))
const paintOptions=[['#15171c','Gloss black'],['#f66724','Orange'],['#6b737c','Graphite'],['#f4f4f1','White'],['#b13528','Red']]
const short=(p:typeof options[number])=>p.title.split(' · ')[1]||p.title
function configured(g:G,p:typeof options[number],finish?:string):G{
 const id=p.id
 const fallback=id.startsWith('wren')?'wren':p.source==='fork27'?id.startsWith('sid-sl')?'sidSl':id.replace(/\d+$/,''):''
 return {...g,forkModel:fallback,forkArch:'auto',forkBsd:0,forkMaxEdge:0,stanchion:id==='enduro'?36:32,...p.g,forkTrim:finish??p.g?.forkTrim??''}
}
const familyText=(label:string,source:string)=>label.startsWith('FOX')?label:source==='RockShox'?'RockShox '+label:label
const direct=(g:G)=>g.forkMode==='axial'?Math.hypot(g.forkLength,g.rake):g.forkLength
export function ForkPicker(){
 const v=useV(),{g,m,doc}=v,{unit,digits}=v.prefs
 const id=doc.hardware.choices?.fork
 const [sel,choose]=useState(options.find(x=>x.id===id)??options.find(x=>x.id==='fox36sl-29-140-44')!)
 const [filter,search]=useState(''),[paint,setColor]=useState(doc.style.fork)
 const [which,filterBrand]=useState('All'),[position,show]=useState('extended')
 const [finish,setFinish]=useState(sel.id===id?g.forkTrim:sel.g?.forkTrim||'')
 const [arch,setArch]=useState(sel.id===id?g.forkArch||'auto':'auto')
 const [trial,setTrial]=useState<Scene>(),[error,fail]=useState('')
 const [review,setReview]=useState(false)
 const active=groups.find(q=>q.items.includes(sel))!
 const visible=groups.filter(({items,name})=>(which==='All'||brandOf(items[0])===which)&&
  (name+' '+items.map(p=>p.title).join(' ')).toLowerCase().includes(filter.trim().toLowerCase()))
 const seriesKey=brandOf(sel)
 const list=useRef<HTMLDivElement>(null)
 useEffect(()=>{list.current?.querySelector('.selected')?.scrollIntoView({block:'nearest'})},[filter,which])
 const model={...configured(g,sel,finish),forkArch:arch}
 const leg=forkLeg(model,model.forkMode==='axial'?model.forkLength:Math.sqrt(Math.max(1,model.forkLength**2-model.rake**2))),tag=sel.source&&references[sel.source]
 const appearance:Patch={style:{fork:paint},g:{forkTrim:finish,forkArch:arch}}
 const patch:Patch={...appearance,choices:{fork:sel.id}}
 const change=(item:typeof sel)=>{
   if(brandOf(item)!==seriesKey||brandOf(item)==='FOX'&&!finish)setFinish(item.g?.forkTrim||'')
   setArch(item.id===id?g.forkArch||'auto':'auto')
   choose(item)
 }
 const chooseFamily=(group:typeof active)=>{
   if(group===active)return
   const cost=(p:typeof sel)=>Math.abs(p.g!.travel!-model.travel)+Math.abs(p.g!.rake!-model.rake)*.04+(p.g?.forkBsd&&p.g.forkBsd!==g.frontBsd?1000:0)
   change([...group.items].sort((a,b)=>cost(a)-cost(b))[0])
 }
 useEffect(()=>{
   let live=true
   setTrial(undefined);fail('')
   async function solve(){
     const test=await rpc<Doc>('update',{doc,patch})
     if(!live)return
     const s=await solveDesign(test)
     if(live)setTrial({doc:test,s})
   }
   solve().catch(e=>{if(live)fail(errorText(e))})
   return()=>{live=false}
 },[doc,sel,finish,paint,arch])
 const apply=()=>{if(!trial)return;v.patch(patch);v.dismiss();v.pick('fork')}
 const state=trial?.s
 const notes=state?.issues.filter(i=>i.area==='fork'||i.target==='fork')||[]
 const stroke=position==='sagged'?model.sag:position==='compressed'?model.travel:0
 const stack=(state?.m.headLength??m.headLength)+g.upperStack+g.lowerStack
 const rows:[string,number,number][]=[
   ['Axle to crown',m.forkAC,direct(model)],
   ['Axial height',m.forkAxial,leg.extension],
   ['Offset',g.rake,model.rake],
   ['Travel',g.forkType==='rigid'?0:g.travel,model.travel],
   ['Design sag',g.forkType==='rigid'?0:g.sag,model.sag],
   ['Head tube',m.headLength,state?.m.headLength??NaN],
   ['Wheelbase',m.wheelbase,state?.m.wheelbase??NaN]
 ]
 if(review)return <SwapReview preset={sel.id} appearance={appearance} wheels={{front:'',rear:''}} back={()=>setReview(false)}
    trial={{ac:direct(model),rake:model.rake,sag:model.sag,travel:model.travel,crownDepth:model.crownDepth,frontDia:g.frontDia,rearDia:g.rearDia,frontTire:g.frontTire,rearTire:g.rearTire}}/>
 return <ModalBox title="Compare suspension forks" wide units extra="forkGallery" tag="Component library" foot={<>
   <small>Apply fork solves the frame again. Review fixed-frame swap keeps the weld locations.</small>
   <div className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
   <Button icon={Activity} onClick={()=>setReview(true)}>Review fixed-frame swap</Button>
   <Button icon={Check} disabled={!trial} kind="primary" onClick={apply}>Apply fork</Button>
 </>}>
 <div className="forkBrowse">
  <div className="forkSide">
   <div className="forkSearch"><Search size={16}/><input placeholder="Search forks" aria-label="Search forks" value={filter} onChange={e=>search(e.target.value)}/></div>
   <Segment value={which} onChange={filterBrand} options={['All','FOX','RockShox','Manitou','RST','Wren'].map(x=>[x,x] as const)} label="Fork brand"/>
   <div className="scroll forkFamilies" ref={list}>
   {visible.map(group=>{
     const {name,items}=group,first=items[0],make=brandOf(first)
     const list=items.map(p=>p.g!.travel!),low=Math.min(...list),high=Math.max(...list)
     return <button key={name} aria-label={familyText(name,make)} aria-pressed={group===active} className={group===active?'selected':''} onClick={()=>chooseFamily(group)}>
      <ForkPortrait g={configured(g,first)} paint={make==='FOX'?'#eb6626':'#2f3439'} uid={'fpicon'+first.id}/>
      <span>{familyText(name,make).split(' · MY')[0]}{name.includes(' · MY')&&<em>MY{name.split(' · MY')[1]}</em>}<small>{low}{high>low?'–'+high:''} mm · {items.length} {items.length===1?'option':'options'}</small></span>
      {group===active?<Check size={15}/>:<ChevronRight size={15}/>}
     </button>
   })}{!visible.length&&<p>No matches. Try clearing the search or switching to All.</p>}
   </div>
  </div>
  <div className="forkStage">
   <div><h2>{familyText(active.name,seriesKey)}</h2><p>{short(sel)}</p></div>
   <div className="showFork"><ForkPortrait uid="forkLarge" g={model} stack={stack} stroke={stroke} paint={paint} angle={19}/></div>
   <div className="forkPaint"><span>{leg.inverse?'Upper color':'Lower color'}</span>{[...paintOptions,[doc.style.frame,'Frame color']].map(([color,name])=><button key={name} title={name} aria-label={name} aria-pressed={paint===color} onClick={()=>setColor(color)} style={{background:color}}/>)}
    <input type="color" value={paint} onChange={e=>setColor(e.target.value)} title="Custom color" aria-label="Custom color"/>
   </div>
   <Segment value={position} onChange={show} label="Fork portrait position" options={[['extended','Extended'],['sagged','Design sag'],['compressed','Bottom-out']]}/>
   <small>{hasArch(model)?forkArchSide(model)==='rear'?'Rear arch':'Front arch':'Inverted legs'} · {compactU(stroke,unit,digits)} {unit} compression</small>
  </div>
  <div className="forkRight scroll">
   <Select label="Wheel, travel and offset" value={sel.id} options={active.items.map(f=>[f.id,f.title] as const)} set={n=>change(options.find(x=>x.id===n)!)}/>
   <Select label="Stanchion finish" value={finish||'Black'} options={trimOptions(model)} set={setFinish}/>
   {hasArch(model)&&<Select label="Fork arch" value={arch} options={archOptions(model)} set={setArch}/>}
   <table className="forkCompare"><thead><tr><th>{unit==='in'?'Inches':'Millimeters'}</th><th>Current</th><th>Preview</th></tr></thead><tbody>
    {rows.map(([label,a,b])=><tr key={label}><td>{label}</td><td>{fmtU(a,unit,digits)}</td><td className={Math.abs(a-b)>.01?'changed':''}>{isFinite(b)?fmtU(b,unit,digits):'…'}</td></tr>)}
   </tbody></table>
   {model.forkHub>0&&<Stat label="Front hub" n={model.forkAxle+' × '+model.forkHub}/>}
   {model.forkMinBrake>0&&<Stat label={model.frontBrakeMount} n={model.forkMinBrake+'–'+model.forkMaxBrake}/>}
   {model.forkMaxDiameter>0?<Stat label="Max tire OD × width" n={model.forkMaxDiameter+' × '+model.forkMaxWidth}/>:model.forkMaxWidth>0&&<Stat label="Max tire width" n={model.forkMaxWidth}/>}
   {model.forkMaxEdge>0&&<Stat label="Max tire edge OD" n={model.forkMaxEdge}/>}
   {error&&<Hint warning>{error}</Hint>}
   {notes.map((n,i)=><Hint key={i} warning>{n.text}</Hint>)}
   {frontAction(frontMatch(model))&&<small>Apply the fork, then review the suggested front hardware under Components.</small>}
   {tag?<button className="source" onClick={()=>{v.setSub(sel.source!);v.setModal('sources')}}><Info size={14}/>{tag.title}</button>:null}
   <small>Trial values use the preset sag. Verify year, wheel, tire limits, crown clearance and actual hardware. Finish is illustrative.</small>
  </div>
 </div>
 </ModalBox>
}
