import {pairing,controlName,controls} from './driveParts'
import {trimOptions,frontAction,frontMatch,hasArch,archOptions} from './forkParts'
import {starters} from './linkage/model'
import React,{useEffect,useMemo,useState} from 'react'
import {ArrowRight,FolderOpen,Check,CircleCheck,TriangleAlert,Plus,Bookmark,ChevronDown,ChevronRight,ArrowLeft,RefreshCcw,Info,Settings2} from 'lucide-react'
import {Doc,G,Solution,Scene,library,series,Choices,Patch,Standard} from './types'
import {appliedNames,applyShop} from './tooling'
import {useV} from './studio'
import {Hint,Button,IconButton,Select,NumberBox,StandardSelect,ModalBox,Segment,Metric,Stat,frontMethods,fieldPairs,Switch} from './Controls'
import {MiniBike} from './Canvas'
import {solveDesign,rpc,errorText} from './bridge'
import {fmt,compact,clamp} from './math'

export const optionNames:Record<keyof Choices,string>={front:'Front wheel',rear:'Rear wheel',wheel:'Both wheels',fork:'Suspension or fork',hub:'Hub spacing',hanger:'Rear interface',crank:'Crankset',shell:'BB shell',gearing:'Drivetrain',brake:'Brakes & rotors',headset:'Headset',post:'Seatpost',saddle:'Saddle',bar:'Handlebar',stem:'Stem'}
export const crankSizes=['90','100','105','110','115','120','125','130','135','140','145','150','155','160','165','167.5','170','172.5','175','177.5','180','185','190','195','200']
const kidsStarter=(id:string)=>id==='balance12'||id==='charger16'
export function NewBike(){
 const v=useV(),{prefs}=v
 const [start]=useState(()=>library.bikes.find(b=>'starter/'+b.id===v.sub))
 const [bike,setBike]=useState(start?.id??'trail'),[name,setName]=useState(start?.title??'Untitled hardtail')
 useEffect(()=>{if(start)v.setSub('Frame')},[start])
 const template=library.bikes.find(b=>b.id===bike)!
 const [layout,setLayout]=useState('hardtail')
 const [choices,setChoices]=useState<Choices>(template.choices)
 const [geo,setGeo]=useState<Partial<G>>({})
 const [manualName,customName]=useState(false)
 const [scene,preview]=useState<Scene>()
 const [error,setError]=useState('')
 const [loading,setLoading]=useState(true)
 const [step,setStep]=useState('Layout')
 const [saved,selectSaved]=useState(-1)
 // Capture the active solution at full precision before changing references.
 const [pending,requestModes]=useState<Partial<G>>({})
 const switchMode=(mode:Partial<G>)=>requestModes(old=>({...old,...mode}))
 const [twin,match]=useState(template.choices.front===template.choices.rear)
 const [ang,setAng]=useState<number>()
 const [useDies,withDies]=useState(!!prefs.shop.applyShop)
 const chosen=(k:keyof Choices)=>series(k==='front'||k==='rear'?'wheel':k).find(v=>v.id===choices[k])
 const change=(patch:Partial<G>)=>setGeo(prev=>({...prev,...patch}))
 const setBase=(id:string)=>{
   let bike=library.bikes.find(b=>b.id===id)!
   if(kidsStarter(bike.id))setLayout('hardtail')
   setBike(id);selectSaved(-1);setChoices(bike.choices);setGeo({});requestModes({});setAng(undefined)
   match(bike.choices.front===bike.choices.rear)
   if(!manualName)setName(bike.title)
 }
 const saveBase=(id:string)=>{
   const i=Number(id);if(i<0){setBase(bike);return}
   selectSaved(i);setGeo({});setChoices({});requestModes({});setAng(undefined)
   const g=prefs.templates[i].design.g
   match(g.frontBsd===g.rearBsd&&g.frontTire===g.rearTire)
   if(!manualName)setName(prefs.templates[i].name+' copy')
 }
 const setChoice=(k:keyof Choices,id:string)=>{
   const set= k==='gearing'?series('gearing').find(v=>v.id===id)?.g:undefined
   const matchHanger=set?pairing(set,g.hanger):''
   setChoices(ch=>({...ch,[k]:id,...(twin&&k==='front'?{rear:id}:{}),...(matchHanger?{hanger:matchHanger}:{})}))
   if(k==='gearing'){const {shiftControl,mechModel,...rest}=geo;setGeo(rest)}
   if(k==='fork'){const {sag,forkTrim,forkArch,frontHub,frontAxle,frontRotor,forkLength,rake,travel,...rest}=geo;setGeo(rest)}
   if(k==='crank'){const {chainLine,ring,...rest}=geo;setGeo(rest)}
   if(k==='post'){const {postShim,...rest}=geo;setGeo(rest)}
   if(k==='bar'){const {barWidth,...rest}=geo;setGeo(rest)}
   if(k==='hub'){const {hubWidth,frontHub,frontAxle,rearAxle,...rest}=geo;setGeo(rest)}
 }
 const dial=(k:keyof Choices,label?:string)=><StandardSelect category={k} label={label??optionNames[k]} value={choices[k]} onPick={id=>setChoice(k,id)} custom="Keep template values"/>
 React.useLayoutEffect(()=>{
  let active=true
  setLoading(true)
  async function solve(){
   const useName=name.trim()||'Untitled'
   let doc= saved<0?await rpc<Doc>('new',{bike,choices,layout,name:useName}):await rpc<Doc>('update',{doc:prefs.templates[saved],patch:{choices,name:useName}})
   const diam=doc.design.g.postDia,seat=doc.design.tubes.st
   if(saved<0&&diam>seat.h2-seat.wb*2){
     const d=diam>32?38.1:34.9
     for(let key of ['h','h2','w','w2'] as const)seat[key]=d
   }
   if(Object.keys(geo).length||ang!=null){
    const patch={...geo}
    if(ang!=null&&doc.design.g.forkType==='suspension')patch.sag=ang/100*doc.design.g.travel
    doc=await rpc<Doc>('update',{doc,patch:{g:patch}})
   }
   if(saved<0&&useDies)doc={...doc,design:applyShop(doc.design,prefs.shop)}
   if(Object.keys(pending).length){
      const fields=await rpc<Partial<G>>('capture_modes',{doc,modes:pending})
      if(active){change(fields);requestModes({})}
      return
   }
   const s=await solveDesign(doc)
   if(active){preview({doc,s});setError('');setLoading(false)}
  }
  solve().catch(e=>{if(active){setError(errorText(e));setLoading(false);if(Object.keys(pending).length)requestModes({})}})
  return()=>{active=false}
 },[bike,name,saved,layout,choices,geo,pending,ang,useDies])
 const create=()=>{
   if(!scene||error||loading)return
   const file={path:'',doc:{...scene.doc,name:name.trim()||template.title}}
   v.confirm(()=>void v.load(file,false).catch(v.problem))
 }
 const g={...(scene?.doc.design.g??v.g),...geo}
 const m=scene?.s.m
 const starter=saved<0&&template.designNote
 const balance=!g.bbPresent
 const armOptions=crankSizes.includes(String(g.crank))?crankSizes:[String(g.crank),...crankSizes]
 const issues=scene?.s.issues??[]
 const dieSummary=saved<0&&scene?appliedNames(scene.doc.design,prefs.shop):[]
 const errors=issues.filter(i=>i.level==='error')
 const number=(key:keyof G,label:string,u='mm',val?:number)=><NumberBox key={key+label} convert={prefs.unit} v={val??g[key] as number} label={label} unit={u} set={n=>change({[key]:n})}/>
 return <ModalBox units title="New bike" wide extra="newBike" foot={<>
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
    <div className="newChecks">{starter&&<p className="starterNote">{starter}</p>}{error?<Hint warning>{error}</Hint>:issues.length?issues.map((i,j)=><Hint warning key={j}>{i.text}</Hint>):starter?null:<p>Standards fill in editable dimensions. Confirm measured tire size, fork length, headset stack and tube sections before fabrication.</p>}</div>
   </div>
   <div className="newInputs">
    <label className="fieldLabel">Project name<input className="field" value={name} maxLength={100} onFocus={e=>e.target.select()} onChange={e=>{customName(true);setName(e.target.value)}}/></label>
    {prefs.templates.length>0&&<Select label="Saved starting point" options={[['-1','Built-in templates'],...prefs.templates.map((t,i)=>[String(i),t.name] as [string,string])]} value={String(saved)} set={saveBase}/>}
    {saved<0&&<Select label="Frame type" options={library.bikes.map(b=>[b.id,b.title+' · '+b.note])} value={bike} set={setBase} accent/>}
    <Segment value={step} onChange={setStep} options={[['Layout','Layout'],['Drive','Drive'],['Fit','Cockpit'],['Numbers','Geometry']]}/>
    <div className="configfields" key={step}>
    {step==='Layout'&&<>
      {saved<0&&!kidsStarter(bike)?<Select label="Rear suspension" value={layout} set={setLayout} options={starters}/>:null}
      {scene?.doc.design.linkage&&m&&<p className="suspIntro">{compact(m.rearTravel)} mm rear · {compact(m.shockEye)} × {compact(m.shockStroke)} shock · Edit pivots in Suspension</p>}
      {dial('front',twin?'Wheels & tires':'Front wheel')}
      <Switch label="Matching front and rear" value={twin} set={b=>{match(b);if(b)setChoices(c=>({...c,rear:c.front}))}}/>
      {!twin&&dial('rear')}
      {dial('hub')}
      {!balance&&<>{dial('hanger')}{dial('shell')}</>}
      {dial('fork')}
      {g.forkModel?.startsWith('fox')&&<Select label="Stanchion finish" value={g.forkTrim||'Black'} set={forkTrim=>change({forkTrim})} options={trimOptions(g)}/>}
      {hasArch(g)&&<Select label="Fork arch" value={g.forkArch||'auto'} options={archOptions(g)} set={forkArch=>change({forkArch})}/>}
      {!!frontAction(frontMatch(g))&&<Button className="hubQuick" onClick={()=>change(frontMatch(g))}>Use {frontAction(frontMatch(g))}</Button>}
      {g.forkType==='suspension'&&<NumberBox label="Design sag" unit="%" v={ang??(g.travel?g.sag/g.travel*100:0)} min={0} max={100} set={setAng}/>}
      {dial('headset')}
      {!!dieSummary.length&&<Switch label="Use my bending dies" value={useDies} set={withDies} sub={dieSummary.join(' · ')}/>}
    </>}
    {step==='Drive'&&<>
      {balance?<><Hint>Balance bike · no bottom bracket, cranks or chain. Adjust the footrest in Geometry.</Hint>
       <Stat label="Saddle above ground" n={scene?scene.s.p.saddle.y+scene.s.m.bbHeight:0}/></>:<>
      {dial('crank')}<Select label="Arm length" value={String(g.crank)} set={n=>change({crank:+n})} options={armOptions.map(n=>[n,n+' mm'])}/>
      {number('ring','Chainring','T')}{number('chainLine','Chainline')}
      {dial('gearing')}
      {g.drive==='derailleur'&&<>
        <Segment label="Rear shifting" options={controls} value={g.shiftControl} onChange={shiftControl=>change({shiftControl,mechModel:shiftControl===chosen('gearing')?.g?.shiftControl?chosen('gearing')?.g?.mechModel||'':''})}/>
        <Hint>{controlName(g)} · {g.mechModel||'Custom'} · {series('hanger').find(p=>p.id===g.hanger)?.title||g.hanger}</Hint>
      </>}
      <Stat label="Driver" n={g.freehub} u=""/>
      </>}
      {dial('brake')}
      {g.brakes==='disc'&&<Stat label="Rotors · front / rear" n={(g.frontRotor||'None')+' / '+(g.rearRotor||'None')}/>}
      {m&&m.ringGap!==999&&<Stat label="Chainring gap" n={m.ringGap} warn={m.ringGap<(scene?.doc.design.linkage?.hardware.minimum??g.minGap)}/>}
    </>}
    {step==='Fit'&&<>
      {dial('bar')}{number('barWidth','Finished width')}
      {dial('stem')}
      {dial('post')}
      {g.postType==='dropper'&&<><Select label="Travel reduction" value={String(g.postShim)} set={n=>change({postShim:+n})} options={['0','10','20'].map(s=>[s,s+' mm'])}/><Stat label="Actual travel" n={g.postTravel-g.postShim}/></>}
      {dial('saddle')}
      {number('saddleHeight',balance?'Datum to saddle':'Saddle height')}
      {balance&&scene&&<Stat label="Saddle above ground" n={scene.s.p.saddle.y+scene.s.m.bbHeight}/>}
      {m&&<Stat label="Seatpost insertion" n={m.postInsertion}/>}
    </>}
    {step==='Numbers'&&<>
      <Select label="Front geometry" options={frontMethods as [string,string][]} accent value={pending.frontMode??g.frontMode} set={frontMode=>switchMode({frontMode})}/>
      {fieldPairs[g.frontMode].map(([k,label,u])=>number(k,label,u))}
      {number('headAngle','Head angle','°')}{number('seatAngle','Seat angle','°')}
      <div className="fieldpair"><label>Seat tube</label><Segment label="Seat tube measured to" value={g.seatMode} options={[['cc','C–C'],['ct','C–T']]} onChange={seatMode=>switchMode({seatMode})}/></div>
      {number('seatLength',g.seatMode==='cc'?'Center to center':'Center to top')}
      <Select label="Rear geometry" value={pending.rearMode??g.rearMode} options={[['length','Chainstay length'],['horizontal','Horizontal rear-center'],['gap',balance?'Tire gap to seat tube':'Tire gap to seat tube or BB'],['axle','Chainstay + axle to seat']]} set={rearMode=>switchMode({rearMode})}/>
      {g.rearMode==='gap'?number('wheelGap','Wheel gap'):g.rearMode==='horizontal'?number('chainX','Horizontal rear'):number('chainstay','Chainstay')}
      {g.rearMode==='axle'?number('axleToSeat','Axle to seat'):number('seatOffset',balance?'ST offset at datum':'ST offset at BB')}
      {balance&&<>{number('footrestWidth','Footrest width')}{g.footrestWidth>0&&<>{number('footrestLength','Footrest length')}{number('footrestDepth','Footrest depth')}</>}</>}
      <div className="fieldpair"><label>{balance?'Footrest':'BB reference'}</label><Segment label={balance?'Footrest reference':'Bottom bracket reference'} value={g.bbMode} onChange={bbMode=>switchMode({bbMode})} options={balance?[['drop','Drop'],['height','Height']]:[['drop','Drop'],['height','Height'],['pedal','Pedal']]}/></div>
      {g.bbMode==='height'?number('bbHeight',balance?'Height from ground':'BB height'):g.bbMode==='pedal'?number('pedalHeight','Pedal axis height'):number('drop',balance?'Drop from axle':'BB drop')}
      <Hint>Switching references keeps this shape. The selected dimensions stay fixed as you change components.</Hint>
      {(error||Object.keys(geo).length>0)&&<Button kind="quiet" icon={RefreshCcw} onClick={()=>{requestModes({});setGeo({});setAng(undefined)}}>Reset dimensions to selected parts</Button>}
    </>}
    </div>
   </div>
  </div>
 </ModalBox>
}

