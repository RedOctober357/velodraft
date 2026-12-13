import React,{useEffect,useMemo,useState} from 'react'
import {ArrowRight,FolderOpen,Check,CircleCheck,TriangleAlert,Plus,Bookmark,ChevronDown,ChevronRight,ArrowLeft,RefreshCcw,Info,Settings2} from 'lucide-react'
import {Doc,G,Solution,Scene,library,series,Choices,Patch,Standard} from './types'
import {appliedNames,applyShop} from './tooling'
import {useV} from './studio'
import {Hint,Button,IconButton,Select,NumberBox,StandardSelect,ModalBox,Segment,Metric,Stat,frontMethods,fieldPairs,Switch} from './Controls'
import {MiniBike} from './Canvas'
import {rpc,errorText} from './bridge'
import {fmt,compact,clamp} from './math'

export const optionNames:Record<keyof Choices,string>={front:'Front wheel',rear:'Rear wheel',wheel:'Both wheels',fork:'Suspension or fork',hub:'Hub spacing',hanger:'Rear interface',crank:'Crankset',shell:'BB shell',gearing:'Drivetrain',brake:'Brakes & rotors',headset:'Headset',post:'Seatpost',bar:'Handlebar',stem:'Stem'}
export const crankSizes=['130','135','140','145','150','155','160','165','167.5','170','172.5','175','177.5','180','185','190','195','200']
export function NewBike(){
 const v=useV(),{prefs}=v
 const [bike,setBike]=useState('trail'),[name,setName]=useState('Untitled hardtail')
 const template=library.bikes.find(b=>b.id===bike)!
 const [choices,setChoices]=useState<Choices>(template.choices)
 const [geo,setGeo]=useState<Partial<G>>({})
 const [manualName,customName]=useState(false)
 const [scene,preview]=useState<Scene>()
 const [error,setError]=useState('')
 const [loading,setLoading]=useState(true)
 const [step,setStep]=useState('Layout')
 const [saved,selectSaved]=useState(-1)
 const [method,chooseMethod]=useState('stack')
 const [twin,match]=useState(template.choices.front===template.choices.rear)
 const [ang,setAng]=useState(0)
 const [useDies,withDies]=useState(!!prefs.shop.applyShop)
 const chosen=(k:keyof Choices)=>series(k==='front'||k==='rear'?'wheel':k).find(v=>v.id===choices[k])
 const change=(patch:Partial<G>)=>setGeo(prev=>({...prev,...patch}))
 const setBase=(id:string)=>{
   let bike=library.bikes.find(b=>b.id===id)!
   setBike(id);selectSaved(-1);setChoices(bike.choices);setGeo({});chooseMethod('stack');setAng(0)
   match(bike.choices.front===bike.choices.rear)
   if(!manualName)setName(bike.title)
 }
 const saveBase=(id:string)=>{
   const i=Number(id);if(i<0){setBase(bike);return}
   selectSaved(i);setGeo({});setChoices({});chooseMethod(prefs.templates[i].design.g.frontMode)
   if(!manualName)setName(prefs.templates[i].name+' copy')
 }
 const setChoice=(k:keyof Choices,id:string)=>{
   setChoices(ch=>({...ch,[k]:id,...(twin&&k==='front'?{rear:id}:{})}))
   if(k==='fork'){const {sag,forkLength,rake,travel,...rest}=geo;setGeo(rest)}
   if(k==='crank'){const {chainLine,ring,...rest}=geo;setGeo(rest)}
   if(k==='post'){const {postShim,...rest}=geo;setGeo(rest)}
   if(k==='bar'){const {barWidth,...rest}=geo;setGeo(rest)}
   if(k==='hub'){const {hubWidth,frontHub,frontAxle,rearAxle,...rest}=geo;setGeo(rest)}
 }
 const dial=(k:keyof Choices,label?:string)=><StandardSelect category={k} label={label??optionNames[k]} value={choices[k]} onPick={id=>setChoice(k,id)} custom="Keep template values"/>
 useEffect(()=>{
  let active=true
  setLoading(true)
  async function solve(){
   const useName=name.trim()||'Untitled'
   let doc= saved<0?await rpc<Doc>('new',{bike,choices,name:useName}):await rpc<Doc>('update',{doc:prefs.templates[saved],patch:{choices,name:useName}})
   const diam=doc.design.g.postDia,seat=doc.design.tubes.st
   if(saved<0&&diam>seat.h2-seat.wb*2){
     const d=diam>32?38.1:34.9
     for(let key of ['h','h2','w','w2'] as const)seat[key]=d
   }
   if(Object.keys(geo).length){
    const patch={...geo}
    if(ang>0)patch.sag=ang/100*doc.design.g.travel
    doc={...doc,design:{...doc.design,g:{...doc.design.g,...patch}}}
   }
   if(saved<0&&useDies)doc={...doc,design:applyShop(doc.design,prefs.shop)}
   if(method!==doc.design.g.frontMode)doc=await rpc<Doc>('update',{doc,patch:{g:{frontMode:method}}})
   const s=await rpc<Solution>('solve',{design:doc.design})
   if(active){preview({doc,s});setError('');setLoading(false)}
  }
  solve().catch(e=>{if(active){setError(errorText(e));setLoading(false)}})
  return()=>{active=false}
 },[bike,name,saved,choices,geo,method,ang,useDies])
 const create=()=>{
   if(!scene||error||loading)return
   const file={path:'',doc:{...scene.doc,name:name.trim()||template.title}}
   v.confirm(()=>void v.load(file,false).catch(v.problem))
 }
 const g=scene?.doc.design.g??v.g
 const m=scene?.s.m
 const issues=scene?.s.issues??[]
 const dieSummary=saved<0&&scene?appliedNames(scene.doc.design,prefs.shop):[]
 const errors=issues.filter(i=>i.level==='error')
 const number=(key:keyof G,label:string,u='mm',val?:number)=><NumberBox v={val??g[key] as number} label={label} unit={u} set={n=>change({[key]:n})}/>
 return <ModalBox title="New bike" wide extra="newBike" foot={<>
   <Button icon={FolderOpen} kind="quiet" onClick={()=>v.open()}>Open existing</Button>
   <div className="grow"/><Button kind="quiet" onClick={v.dismiss}>Cancel</Button>
   <Button kind="primary" disabled={!scene||!!error||loading||!name.trim()} onClick={create}>{errors.length?'Create for review':'Create bike'} <ArrowRight size={16}/></Button></>}>
  <div className="newSplit">
   <div className="newPreview">
    <div className="newDrawing dotgrid">
      <div className="previewHeading"><div className="overline">Live preview</div><h2>{saved>=0?prefs.templates[saved].name:template.title}</h2>
      {m&&<p>{compact(g.frontBsd,0)} / {compact(g.rearBsd,0)} BSD  ·  {g.frontHub} × {g.frontAxle} front  ·  {g.hubWidth} × {g.rearAxle} rear</p>}</div>
      {scene&&<MiniBike scene={scene} uid="new"/>}
      {!loading&&<div className={'previewCheck '+(issues.length||error?'warning':'')}>{error||issues.length?<><TriangleAlert size={14}/>{error?'Check dimensions':issues.length+' to review'}</>:<><CircleCheck size={14}/>Checks passed</>}</div>}
    </div>
    {m&&<div className="overview"><Metric name="Reach" value={m.reach}/><Metric name="Stack" value={m.stack}/><Metric name="Wheelbase" value={m.wheelbase}/><Metric name="Trail" value={m.trail}/></div>}
    <div className="newChecks">{error?<Hint warning>{error}</Hint>:issues.length?issues.map((i,j)=><Hint warning key={j}>{i.text}</Hint>):<p>Standards fill in editable dimensions. Confirm measured tire size, fork length, headset stack and tube sections before fabrication.</p>}</div>
   </div>
   <div className="newInputs">
    <label className="fieldLabel">Project name<input className="field" value={name} maxLength={100} onFocus={e=>e.target.select()} onChange={e=>{customName(true);setName(e.target.value)}}/></label>
    {prefs.templates.length>0&&<Select label="Saved starting point" options={[['-1','Built-in templates'],...prefs.templates.map((t,i)=>[String(i),t.name] as [string,string])]} value={String(saved)} set={saveBase}/>}
    {saved<0&&<Select label="Frame type" options={library.bikes.map(b=>[b.id,b.title+' · '+b.note])} value={bike} set={setBase} accent/>}
    <Segment value={step} onChange={setStep} options={[['Layout','Layout'],['Drive','Drive'],['Fit','Cockpit'],['Numbers','Geometry']]}/>
    <div className="configfields" key={step}>
    {step==='Layout'&&<>
      {dial('front',twin?'Wheels & tires':'Front wheel')}
      <Switch label="Matching front and rear" value={twin} set={b=>{match(b);if(b)setChoices(c=>({...c,rear:c.front}))}}/>
      {!twin&&dial('rear')}
      {dial('hub')}
      {dial('hanger')}
      {dial('shell')}
      {dial('fork')}
      {g.forkType==='suspension'&&<NumberBox label="Design sag" unit="%" v={ang||g.sag/g.travel*100} min={0} max={100} set={n=>{setAng(n);change({sag:g.travel*n/100})}}/>}
      {dial('headset')}
      {!!dieSummary.length&&<Switch label="Use my bending dies" value={useDies} set={withDies} sub={dieSummary.join(' · ')}/>}
    </>}
    {step==='Drive'&&<>
      {dial('crank')}<Select label="Arm length" value={String(g.crank)} set={n=>change({crank:+n})} options={crankSizes.map(n=>[n,n+' mm'])}/>
      {number('ring','Chainring','T')}{number('chainLine','Chainline')}
      {dial('gearing')}{dial('brake')}
      <Stat label="Driver" n={g.freehub} u=""/>
      <Stat label="Rotor pair" n={g.frontRotor+' / '+g.rearRotor}/>
      {m&&<Stat label="Chainring gap" n={m.ringGap} warn={m.ringGap<g.minGap}/>}
    </>}
    {step==='Fit'&&<>
      {dial('bar')}{number('barWidth','Finished width')}
      {dial('stem')}
      {dial('post')}
      {g.postType==='dropper'&&<><Select label="Travel reduction" value={String(g.postShim)} set={n=>change({postShim:+n})} options={['0','10','20'].map(s=>[s,s+' mm'])}/><Stat label="Actual travel" n={g.postTravel-g.postShim}/></>}
      {number('saddleHeight','Saddle height')}
      {m&&<Stat label="Seatpost insertion" n={m.postInsertion}/>}
    </>}
    {step==='Numbers'&&<>
      <Select label="Start the editor with" options={frontMethods as [string,string][]} value={method} set={chooseMethod}/>
      {number('reach','Reach','mm',geo.reach??(method==='stack'?g.reach:m?.reach))}
      {number('stack','Stack','mm',geo.stack??(method==='stack'?g.stack:m?.stack))}
      {number('headAngle','Head angle','°')}{number('seatAngle','Seat angle','°')}{number('seatLength','Seat tube')}{number('drop','BB drop')}{number('chainstay','Chainstay')}
      <Hint>The preview uses reach and stack. Your chosen method takes over at the same solved dimensions.</Hint>
    </>}
    </div>
   </div>
  </div>
 </ModalBox>
}

