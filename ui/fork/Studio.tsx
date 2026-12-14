import React,{useEffect,useMemo,useState} from 'react'
import {ArrowRight,ArrowLeft,Check,ChevronRight,Printer,Ruler,ScanLine,Settings2,FileText,TriangleAlert,SlidersHorizontal,GitFork,RotateCcw,Eye} from 'lucide-react'
import {SaveCustom} from '../Library'
import {useV,Studio} from '../studio'
import {Button,Hint,NumberBox,Num,Section,Segment,Select,Stat,Switch} from '../Controls'
import {activeIds,Doc,Scene,ForkBuild,ForkJig,profile,shortName,tubeLabel} from '../types'
import {rpc,solveDesign,errorText} from '../bridge'
import {compact,fmt,signed} from '../math'
import {SheetPreview} from '../print/svg'
import {useSchedule} from '../Bends'
import {markingCard} from './marks'
import {dieInfo} from '../shop'
import {forkView,Focus,kindNames,readings} from './drawing'
import './fork.css'

const kinds=['unicrown','segmented','socket'] as const
const tabs=['Layout','Stock','Jig'] as const
const send=(v:Studio,key:string)=>{v.setSub(key);v.setModal('export')}
const goTube=(v:Studio,id:string)=>{v.setId(id);v.inspect('Tubes')}
const issues=(scene:Scene)=>scene.s.issues.filter(i=>['fork','fs','fb','fbL','fc','fcL'].includes(i.area))
function Preview({scene,focus,tire}:{scene:Scene,focus:Focus,tire:boolean}){
 const drawings=useMemo(()=>['front','side'].map(view=>forkView(scene,view as 'front'|'side',126,147,{focus,tire,wide:true})),[scene,focus,tire])
 return <div className="fbPictures" data-focus={focus}>
  {drawings.map((sheet,i)=><figure key={sheet.name}>
    <figcaption>{sheet.name}<small>{i?'Forward →':'Drive side on your left'}</small></figcaption>
    <SheetPreview sheet={sheet}/>
  </figure>)}
 </div>
}
function ForkPresets({v}:{v:Studio}){
 if(!v.prefs.parts.some(part=>part.category==='Fork'&&part.patch?.forkBuild))return null
 return <Button onClick={()=>{v.setSub('forkPresets');v.setModal('library')}}>My saved forks</Button>
}
function Begin({v}:{v:Studio}){
 const [kind,choose]=useState<ForkBuild['kind']>('unicrown')
 const [sample,set]=useState<{scene?:Scene,error?:string,kind?:string,base?:Doc}>({})
 const base=v.doc
 useEffect(()=>{
   let done=false
   rpc<Doc>('update',{doc:base,patch:{forkBuild:{kind}}}).then(async doc=>({doc,s:await solveDesign(doc)}))
    .then(scene=>{if(!done)set({scene,kind,base})},e=>{if(!done)set({error:errorText(e),kind,base})})
   return()=>{done=true}
 },[base,kind])
 const ready=sample.kind===kind&&sample.base===base,trial=ready&&sample.scene
 return <div className="fbStart">
   <div className="fbIntro">
    <span className="fbKicker"><GitFork size={15}/> Custom rigid fork</span>
    <h1>Build a fork for {v.doc.name}</h1>
    <p>Start from the axle and crown in your drawing. The wheel, headset and stem stay connected as you edit.</p>
    {kinds.map(k=><button key={k} className={'fbPick'+(k===kind?' selected':'')} onClick={()=>choose(k)} aria-pressed={kind===k}>
      <b>{kindNames[k]}</b><span>{k==='unicrown'?'Bend each blade in to meet the steerer.':k==='segmented'?'Join each blade with a separate crown tube.':'Fit the blade tips into a measured crown.'}</span>{kind===k&&<Check size={18}/>}
    </button>)}
    <div className="fbIntroValues">
     <div>Parallel<b>{fmt(trial?trial.s.m.forkAxial:v.m.forkSagged,2)} mm</b></div>
     <div>Offset<b>{compact(v.g.rake)} mm</b></div>
     <div>Axle<b>{compact(v.g.frontAxle)} × {compact(v.g.frontHub)}</b></div>
    </div>
    {ready&&sample.error?<Hint warning>{sample.error}</Hint>:<Hint>{v.g.forkType==='suspension'&&!v.doc.design.linkage&&v.g.sag?('Uses the drawn length at '+compact(v.g.sag)+' mm sag. '):''}Blade sizes and wall thicknesses are examples. Verify your stock and fixtures.</Hint>}
    <div className="fbActions"><Button kind="primary" disabled={!trial} onClick={()=>v.patch({forkBuild:{kind}},true,base)} icon={ArrowRight}>Start {kindNames[kind].toLowerCase()}</Button>
    <Button onClick={()=>{v.inspect('Parts');v.setTopic('Fork')}}>Catalog forks</Button></div>
    <ForkPresets v={v}/>
   </div>
   <div className="fbStartPreview">{trial?<><Preview scene={trial} focus="assembly" tire/><div className="fbSub">{issues(trial).length?issues(trial)[0].text:'Preview only · your current fork is unchanged'}</div></>:<p>{ready?'Check the fork measurements.':'Drawing preview…'}</p>}</div>
 </div>
}
function JigPanel({v}:{v:Studio}){
 const {j,name,target,length,offset}=readings(v.data,v.prefs.shop)
 const set=(d:Partial<ForkJig>)=>v.setShop({forkJig:{...j,checked:false,...d}})
 const [known,change]=useState({target:0,offset:0,lengthReading:0,offsetReading:0})
 const field=(k:keyof typeof known,label:string)=><NumberBox label={label} v={known[k]} set={n=>change({...known,[k]:n})}/>
 const ref=j.reference==='axial'?'Parallel':'Diagonal'
 return <>
   <Section name="Fork fixture">
    <Select aria="Fork jig" value={j.system} set={system=>set({system:system as ForkJig['system'],reference:'axial',lengthZero:0,offsetZero:0})} options={[['cobra','Cobra Creator Fork Fixture'],['generic','Custom fork jig']]}/>
    <Segment label="Jig length reading" value={j.reference} onChange={reference=>{set({reference,lengthZero:0});change({...known,target:0,lengthReading:0})}} options={[['axial','Parallel'],['direct','Diagonal']]}/>
    <Stat label={ref+' target'} n={target} d={2}/><Stat label="Offset target" n={v.g.rake} d={2}/>
    <Stat label="Dummy axle" n={compact(v.g.frontAxle)+' × '+compact(v.g.frontHub)}/>
    <Stat label="Crown seat" n={v.g.crownRace} d={2}/>
    <Hint>Zero at the crown race. Offset is perpendicular to the steering axis. Confirm the reference and direction on your {name}.</Hint>
   </Section>
   <Section name="Ruler corrections">
     <NumberBox label="Length zero" v={j.lengthZero} set={lengthZero=>set({lengthZero})} min={-1000} max={1000}/>
     <NumberBox label="Offset zero" v={j.offsetZero} set={offsetZero=>set({offsetZero})} min={-1000} max={1000}/>
     <Switch label="Checked on my jig" value={j.checked} set={checked=>set({checked})}/>
     {length!=null&&offset!=null?<><Stat n={length} label="Set length to" d={2}/><Stat n={offset} label="Set offset to" d={2}/></>:<Hint>Until checked, the printout shows the targets only. Corrections stay in this workshop.</Hint>}
   </Section>
   <Section name="Use a known fork" open={false}>
     <Hint>Use a measured fork with this same scale reference. Record what the rulers read. Correction = indicated − known.</Hint>
     {field('target',ref+' known')}{field('lengthReading','Length reading')}
     {field('offset','Offset known')}{field('offsetReading','Offset reading')}
     <Button disabled={known.target<=0||Math.abs(known.lengthReading-known.target)>1000||Math.abs(known.offsetReading-known.offset)>1000} onClick={()=>set({lengthZero:known.lengthReading-known.target,offsetZero:known.offsetReading-known.offset})}>Calculate corrections</Button>
   </Section>
 </>
}
function StockPanel({v}:{v:Studio}){
 const f=v.doc.design.forkBuild!
 return <>
  <Section name="Blade stock">
   <Hint>Both blades use the same stock. A starts at the dropout. B ends at the {f.kind==='socket'?'crown socket':f.kind==='unicrown'?'steerer':'blade cap'}.</Hint>
   <Button icon={SlidersHorizontal} onClick={()=>goTube(v,'fb')}>Profile, tapers & walls</Button>
   <Button icon={Ruler} onClick={()=>{v.setSub('fb');v.setModal('sections')}}>Measured sections</Button>
   <Button icon={Settings2} onClick={()=>v.setModal('dies')}>My bending dies</Button>
  </Section>
  {['fb',...(f.kind==='segmented'?['fc']:[]),'fs'].map(id=>{
    const m=v.s.tubes[id],t=profile(v.doc.design,id)
    return <Section key={id} name={id==='fb'?'Blades × 2':id==='fc'?'Crown tubes × 2':'Steerer'}>
     <Stat label="Stock" n={t.material+' · '+compact(t.stock)}/>
     <Stat label="Developed" n={m.length} d={2}/>
     <Stat label="Tip to tip" n={m.pattern_ok?m.blank:'Hold'} warn={!m.pattern_ok} d={2}/>
     <Stat label="Stock left at B" n={m.stock_plan.crop_b} d={2} warn={!m.stock_plan.stock_ok}/>
     <Button onClick={()=>goTube(v,id)} icon={ChevronRight}>Edit {id==='fb'?'blade':id==='fs'?'steerer':'crown'} stock</Button>
    </Section>
  })}
  <Section name="Save for another bike">
    <SaveCustom single="Fork"/>
    <ForkPresets v={v}/>
  </Section>
  <Section name="Estimated fork weight">
    <Stat label="Tube material" n={v.m.forkTubeMass} u="g" d={0} warn={!!v.m.forkHeld}/>
    <NumberBox label="Dropout pair" unit="g" v={f.endGrams} set={endGrams=>v.patch({forkBuild:{endGrams}})} min={0} max={3000}/>
    {f.kind==='socket'&&<NumberBox label="Crown" unit="g" v={f.crownGrams} set={crownGrams=>v.patch({forkBuild:{crownGrams}})} min={0} max={3000}/>}
    <Stat label="Estimated total" u="g" n={v.m.forkBuildMass} d={0}/>
    <Hint>Include tabs and small parts with the dropouts. A weighed fork in Weights overrides this estimate.</Hint>
  </Section>
 </>
}

function Layout({v}:{v:Studio}){
 const {g,m}=v,f=v.doc.design.forkBuild!,fs=profile(v.doc.design,'fs')
 const edit=(forkBuild:Partial<ForkBuild>)=>v.patch({forkBuild})
 const dim=(k:keyof ForkBuild,label:string,min=0,max=600,help?:string)=><NumberBox key={k} v={Number(f[k])} set={n=>edit({[k]:n})} label={label} min={min} max={max} convert={v.prefs.unit} help={help}/>
 const die=(lower:boolean)=>{
   const key=lower?'bendDie':'shoulderDie',r=lower?'bendRadius':'radius'
   const list=v.prefs.shop.dies.filter(d=>!d.window?.retired)
   return <>
     <Select aria={lower?'Rake die':'Shoulder die'} value={f[key]} set={id=>{const found=list.find(d=>d.id===id);edit({[key]:id,[r]:found?.radius??f[r]})}}
       options={[['','Manual radius'],...(f[key]&&!list.some(d=>d.id===f[key])?[[f[key],'Linked die unavailable'] as const]:[]),...list.map(d=>[d.id,d.name+' · R'+compact(d.radius)] as const)]}/>
     <NumberBox label={lower?'Rake radius':'Shoulder radius'} v={f[r]} min={1} max={lower?3000:600} set={n=>edit({[key]:'',[r]:n})} convert={v.prefs.unit}/>
     {lower&&<button className="fbLink" onClick={()=>edit({bendDie:'',bendRadius:152.4})}>Use 6″ nominal · 152.4 mm</button>}
   </>
 }
 return <>
  <Section name="Fork dimensions">
   <Select aria="Crown construction" value={f.kind} set={kind=>edit({kind:kind as ForkBuild['kind']})} options={kinds.map(k=>[k,kindNames[k]] as const)}/>
   <Segment label="Fork length reference" value={g.forkMode} onChange={forkMode=>v.geo({forkMode,forkLength:forkMode==='direct'?m.forkAC:m.forkAxial})} options={[['axial','Parallel'],['direct','Diagonal']]}/>
   <Num k="forkLength" label={g.forkMode==='axial'?'Parallel length':'Axle to crown'} min={1}/>
   <Num k="rake" label="Offset"/>
   {g.forkMode==='axial'?<Stat label="Direct A–C" n={m.forkAC} d={2}/>:<Stat label="Parallel length" n={m.forkAxial} d={2}/>}
   <Stat label="Trail" n={m.trail} d={2}/>
  </Section>
  <Section name={f.kind==='socket'?'Crown sockets':'Crown layout'}>
   {dim('joint',f.kind==='socket'?'Seat below race':'Joint below race',0,300)}
   {dim('span',f.kind==='socket'?'Seat centers':'Shoulder centers',20,420)}
   {f.kind!=='socket'&&<>
     {dim('drop','Shoulder drop',0,250)}
     <NumberBox label="At steerer" unit="°" v={m.forkSteererAngle} min={Math.atan2(Math.hypot(f.span/2,f.lead),250)*180/Math.PI} max={90} set={a=>edit({drop:a===90?0:Math.min(250,Math.hypot(f.span/2,f.lead)/Math.tan(a*Math.PI/180))})} help="Included angle of the upper straight and steering axis. Editing this updates the shoulder drop."/>
     <Stat label="Straight after cuts" n={Number.isFinite(m.forkJointStraight)?m.forkJointStraight:'Hold'} d={2}/>
   </>}
   {dim('lead','Forward of axis',-180,180)}
   {f.kind==='unicrown'?die(false):f.kind==='segmented'?<>
     {dim('cap','Blade above joint',0,200)}
     <NumberBox label="Crown tube OD" min={2} v={profile(v.doc.design,'fc').h} set={h=>v.tube('fc',{h,w:h,h2:h,w2:h})} convert={v.prefs.unit}/>
    </>:<>
     {dim('insertion','Blade insertion',0,180)}
     <Num k="crownDepth" label="Underside depth" min={0}/>
     <Stat label="Mouth centers" n={m.forkMouthSpan} d={2}/>
     <Stat label="Mouth below race" n={m.forkMouthDepth} d={2}/>
     <Stat label="Leg in side view" n={m.forkLegSide??'Hold'} u="°" d={2}/>
     <Stat label="Outward splay" n={m.forkLegSplay??'Hold'} u="°" d={2}/>
    </>}
   <Hint>{f.kind==='unicrown'?'Shoulders are the intersections of straight tangents before rounding. Drop is measured from the steerer joint. Enter the included angle to set the drop. The straight runs from the last tangent to the deepest cut.':f.kind==='segmented'?'Crown tubes run from A at the steerer to B at the blade axis. Measure the blade extension along the leg.':'Enter blade tip centers. Insertion runs from the seated tip to the mouth along the blade. Confirm socket angles on the actual crown.'}</Hint>
  </Section>
  <Section name="Steerer cut">
    <Num k="steerer" label="Top OD" min={10}/>
    <NumberBox label="Base OD" min={10} v={fs.h} set={h=>v.tube('fs',{h,w:h})} convert={v.prefs.unit}/>
    <Num k="crownRace" label="Race seat OD" min={10}/>
    {Math.abs(fs.h-fs.h2)>.001&&<NumberBox label="Taper above race" v={fs.taper} min={1} set={taper=>v.tube('fs',{taper})} convert={v.prefs.unit}/>}
    {dim('tail','Below race',1,450)}
    {dim('above','Above-stem spacer',0,250)}
    {dim('gap','Top cap gap',0,50)}
    <Stat label="To stem top" n={m.steererLength} d={2}/>
    <Stat label="Cut above race" n={m.steererAboveRace} d={2}/>
    <Stat label="Total steerer cut" n={m.steererCut} d={2}/>
    <button className="fbLink" onClick={()=>{v.inspect('Parts');v.setTopic('Headset')}}>Edit headset <ArrowRight size={13}/></button>
  </Section>
  <Section name="Axle & fork ends">
   <div className="fbAxles">{[[12,100],[15,100],[15,110],[20,110]].map(([frontAxle,frontHub])=><button type="button" className={g.frontHub===frontHub&&g.frontAxle===frontAxle?'sel':''} onClick={()=>v.geo({frontAxle,frontHub})} key={frontAxle+':'+frontHub}>{frontAxle} × {frontHub}</button>)}</div>
   <Num k="frontHub" label="Hub width" min={30}/><Num k="frontAxle" label="Axle diameter" min={1}/>
   <Segment label="Fork dropout joint" value={f.dropout} onChange={dropout=>edit({dropout})} options={[['socket','Seated tip'],['barrel','Round barrel']]}/>
   {f.dropout==='socket'?<>
     {dim('rise','Tip above axle',0,250)}
     {dim('shift','Tip forward',-200,200)}
   </>:<>
     {dim('bossDiameter','Barrel OD',2,160)}
     {dim('bossWidth','Barrel width',1,160)}
   </>}
   {dim('outset','From hub face',-50,200)}
   <Stat label="Blade centers at A" n={m.forkSeatSpan}/>
   <Hint>Hub changes also update the bike. Positive from hub face is outward on both sides. {f.dropout==='barrel'?'The barrel starts at the hub face, centered on the axle.':'Enter the location of the finished square tip, including insertion.'}</Hint>
  </Section>
  <Section name="Lower bend">
    <Switch label="Add a rake bend" value={f.lower} set={lower=>edit({lower})}/>
    {f.lower&&<>
     {dim('bendHeight','Up from tip A',1,700)}
     {dim('bendOffset','Forward of axis',-300,300)}
     {dim('bendOut','Extra splay',-150,150)}
     {die(true)}
     <Hint>Enter the tangent intersection. Extra splay is outward from the line between the tip and shoulder. Check the effective centerline radius on your stock.</Hint>
    </>}
  </Section>
  <Button icon={RotateCcw} onClick={()=>v.patch({forkBuild:null})}>Return to simple rigid fork</Button>
  <Hint>Removes the fork stock and bend settings. Keeps the axle, offset and fork length. Undo restores the build.</Hint>
 </>
}
function Marks({v}:{v:Studio}){
 const runs=useSchedule()
 return <div className="fbBench scroll">
    <h3>Mark the pair on the jig</h3>
    <Hint>Steerer vertical. Up is toward the stem, rear faces the frame, drive is the rider’s right. Set the single first using the direction beside it. Tag the left and right blades.</Hint>
    <p className="fbMarkNote">Hold the named end nearest you with the single on top. At A the pair is on your right. At B it’s on your left.</p>
    {['fb','fbL','fc','fcL'].filter(id=>v.s.tubes[id]).map(id=><SheetPreview className="fbMark" key={id} sheet={markingCard(v.data,id,runs[id])}/>)}
    <Hint>Use these rings to identify the marks. At the mill, follow each end’s setup card for roll and tilt. Check the actual bends before cutting.</Hint>
 </div>
}
function Bench({v}:{v:Studio}){
 const [id,pick]=useState('fb')
 const run=useSchedule()[id],m=v.s.tubes[id],t=profile(v.doc.design,id)
 const list=activeIds(v.doc.design,v.s).filter(i=>i.startsWith('f'))
 return <div className="fbBench scroll">
    <h3>Cut list <small>All dimensions in mm</small></h3>
    <div className="fbTable"><table><thead><tr><th>Member</th><th>Developed</th><th>Tip to tip</th><th>Root to root</th><th>Stock left</th><th></th></tr></thead><tbody>
    {list.map(k=>{
      const a=v.s.tubes[k],p=a.stock_plan,ok=a.form_ok&&a.pattern_ok
      return <tr key={k}><td>{tubeLabel[k]}</td><td>{fmt(a.length,2)}</td><td>{ok?fmt(a.blank,2):'Hold'}</td><td>{ok?fmt(a.length-p.deep_a-p.deep_b,2):'Hold'}</td><td className={p.stock_ok?'':'fbWarn'}>{fmt(p.crop_b,2)}</td>
       <td>{a.target_a||a.target_b?<button className="fbLink" aria-label={'Miters for '+tubeLabel[k]} onClick={()=>{v.setNotch(k);v.setEnd(a.target_a?'A':'B');v.go('Notching')}}>Miters <ArrowRight size={13}/></button>:<small>Square</small>}</td></tr>
    })}</tbody></table></div>
    <div className="fbBenchHeading"><h3>Blade bends</h3>
    <Segment value={id} onChange={pick} label="Fork bend side" options={[['fb','Drive · R'],['fbL','Non-drive · L']]}/></div>
    {!run?<Hint>Calculating bends…</Hint>:run.error?<Hint warning>{run.error}</Hint>:!run.rows.length?<Hint>Straight blade. No bends needed.</Hint>:<>
      <Hint warning={run.provisional}>Feed from {run.from} · {run.from==='A'?'fork end':'crown'} · {run.fromTips?'long tip':'joint datum'} + {compact(run.lead)} mm. {run.provisional?'Review held cuts before marking the blank.':'Use the bender record for die settings.'}</Hint>
      <div className="fbTable"><table><thead><tr><th>Bend</th><th>Start</th><th>Feed</th><th>Radius</th><th>Angle</th><th>Turn stock</th></tr></thead><tbody>
      {run.rows.map(row=><tr key={row.i}><td>{row.i}</td><td>{fmt(row.mark,2)}</td><td>{fmt(row.feed,2)}</td><td>{compact(row.radius)}</td><td>{fmt(row.turn,2)}°</td><td>{dieInfo(v.prefs.shop,t,row,m,run).rotation}</td></tr>)}</tbody></table></div>
      <div className="fbActions"><Button icon={Printer} onClick={()=>send(v,'Bends|'+id)}>Bender record</Button><Button icon={Ruler} onClick={()=>send(v,'Strips|'+id)}>Marking strip</Button></div>
    </>}
    <Hint>View each turn from the feed end toward the stock. A is always the dropout. B is always the crown end. Check the tire, steering lock and brake hardware on the assembly.</Hint>
 </div>
}
export function ForkStudio(){
 const v=useV(),f=v.doc.design.forkBuild,[mode,setMode]=useState<Focus|'bench'|'marks'>('assembly'),[tab,setTab]=useState<typeof tabs[number]>('Layout'),[tire,show]=useState(true)
 useEffect(()=>{
   if(!f||!v.sub.startsWith('find-fork/'))return
   const k=v.sub.split('/')[1]
   setTab(k==='jig'?'Jig':'Layout')
   setMode(k==='bench'||k==='marks'?k:'crown')
   v.setSub('')
 },[!!f,v.sub])
 if(!f)return <Begin v={v}/>
 const {m,s,g}=v,alerts=issues(v.data),rec=s.tubes.fb,canMiter=Object.keys(s.tubes).some(k=>k.startsWith('f')&&(s.tubes[k].target_a||s.tubes[k].target_b))
 const open=()=>{const key=f.kind==='segmented'?'fc':'fb';v.setNotch(key);v.setEnd(key==='fb'&&f.kind==='unicrown'?'B':'A');v.go('Notching')}
 return <div className="forkStudio" data-testid="fork-builder">
  <aside className="fbPanel">
   <div className="fbTabs"><Segment label="Fork editor" options={tabs.map(k=>[k,k] as const)} value={tab} onChange={setTab}/></div>
   <div className="scroll fbScroll" key={tab}>{tab==='Stock'?<StockPanel v={v}/>:tab==='Jig'?<JigPanel v={v}/>:<Layout v={v}/>}</div>
  </aside>
  <div className="fbMain">
    <div className="fbToolbar">
      <Button icon={ArrowLeft} onClick={()=>{v.inspect('Parts');v.setTopic('Fork');v.setView('side')}}>Bike</Button>
      <h2>{kindNames[f.kind]} <small>{compact(g.frontAxle)} × {compact(g.frontHub)}</small></h2>
      <span className="grow"/>
      {canMiter&&<Button icon={ScanLine} onClick={open}>Miters</Button>}
      <Button icon={FileText} onClick={()=>send(v,'Fork')}>Jig sheet</Button>
      <Button icon={Ruler} onClick={()=>send(v,'ForkFull')}>1:1</Button>
      <Button kind="primary" icon={Printer} onClick={()=>send(v,'Pack|fork')}>Fork packet</Button>
    </div>
    <div className="fbBoard">
      <div className="fbModes">
        <Segment label="Fork drawing" value={mode} options={[['assembly','Assembly'],['crown','Crown'],['tip','Fork ends'],['bench','Cut & bend'],['marks','Marks']]} onChange={setMode}/>
        {mode!=='bench'&&mode!=='marks'&&<Switch label="Tire" value={tire} set={show}/>}
      </div>
      {mode==='marks'?<Marks v={v}/>:mode==='bench'?<Bench v={v}/>:<Preview scene={v.data} focus={mode} tire={tire}/>}
      {alerts.length>0?<button className="fbAlert" onClick={()=>v.setModal('issues')}><TriangleAlert size={15}/><span>{alerts[0].text}</span><b>{alerts.length} to review</b><ChevronRight size={15}/></button>:
       <div className="fbSub">{mode==='marks'?'Identification only · Match the local stripe positions on the mill card before each pass.':mode==='bench'?'Distances in mm · Confirm workholding allowances, die size and springback on actual stock.':'Dimensions in mm · Hollow dots mark bend tangents. Crosses mark their intersection. Verify actual clearances and loads.'}</div>}
    </div>
    <div className="fbSummary">
     {([['Parallel',m.forkAxial],['Direct A–C',m.forkAC],['Steerer cut',m.steererCut],['Blade tip to tip',rec.pattern_ok?rec.blank:NaN],['Tire gap',m.forkTireGap],['Fork estimate',m.forkBuildMass]] as const).map(([label,n],i)=><div key={label} className={i===4&&n<g.minGap||!isFinite(n)?'fbWarn':''}>{label}<b>{isFinite(n)?fmt(n,i===5?0:2):'Hold'} {isFinite(n)&&<small>{i===5?'g':'mm'}</small>}</b></div>)}
    </div>
  </div>
 </div>
}
