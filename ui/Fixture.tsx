import React,{useMemo,useState} from 'react'
import {ArrowUp,ArrowRight,ArrowLeft,ArrowDown,ChevronRight,ChevronDown,SlidersHorizontal,Settings2,Hand,Check,ScanLine,RotateCcw,Ruler,ExternalLink,Focus,BookOpen,PanelLeft,FileText,TriangleAlert,LocateFixed,Camera,Crosshair,Bookmark} from 'lucide-react'
import {useV} from './studio'
import {NumberBox,Num,Select,IconButton,Button,Stat,Section,Switch,Hint,Segment,Metric} from './Controls'
import {WorkHeader,WorkReveal,WorkPrint} from './Stays'
import {Jig,JigStyle,Scene,profile} from './types'
import {fixture,Reading,Adjustment,isUDH,withDir,jigNumber,fixtureOffsets,fixtureOptions,roundTrip} from './jig'
import {fmtU,compactU,signed} from './math'
import {stackDrawing} from './print/tooling'
import {fixtureDrawing} from './print/fixture'
import {SheetPreview} from './print/svg'

function FixtureControls({edit,set,tab,show}:{edit:Adjustment,set:(k:Adjustment)=>void,tab:string,show:(t:string)=>void}){
 const v=useV(),{g,m,prefs}=v,{shop,unit,digits}=prefs
 const {zero,footrest,j,system,style,vertical,arm,rows,read,axle,head,jigWord,shell,allowance,opening,nds,ds,span,raw,adapter,spacer,shim,count,balance,warnings,postAtZero}=fixture(v.data,shop,unit,digits)
 const update=(values:Partial<Jig>)=>v.setShop({jig:{...j,...values}})
 const current=read(edit)||rows[0]
 const degree=current.unit==='°'
 const [reset,ask]=useState(false)
 const source=(key:string)=>{v.setSub(key);v.setModal('sources')}
 return <aside className="inspector shopcol">
  <WorkHeader title="Frame fixture"/>
  <div className="pinControls">
   <Select aria="Fixture system" value={system} options={fixtureOptions} set={key=>{v.setShop(roundTrip(shop,key as JigStyle));set('htx');ask(false);show('setup')}}/>
   <Segment label="Fixture orientation" value={j.mirror?'in':'out'} options={[[ 'out','Drive side out'],['in','Drive side in']]} onChange={a=>update({mirror:a==='in'})}/>
   <Select aria="Fixture reference" value={j.face} set={face=>update({face:face as Jig['face']})} options={[['bottom','Head tube · bottom face'],['middle','Head tube · midpoint'],['top','Head tube · top face']]}/>
  </div>
  <div className="subtabs">{[['setup','Setup'],['cal','Calibrate'],['tools','Tooling']].map(([k,name])=><button key={k} className={tab===k?'active':''} onClick={()=>show(k)}>{name}</button>)}</div>
  <div className="scroll" key={tab}>
  {!!warnings.length&&<div className="jigWarnings">{warnings.map((w,i)=><Hint warning key={i}>{w}</Hint>)}</div>}
  {tab==='setup'?<>
   <Section name={style.name}>
    <div className="rig"><LocateFixed size={18}/><div><b>{g.bbPresent?'Zero at the bottom bracket':zero}</b><small>{g.bbPresent?'Origin at shell center':'Use a separate locator. Verify zero on the jig.'}</small></div></div>
    <div className="rig"><ArrowUp size={18}/><div><b>{vertical?'Set the head axis vertical':'Keep the fixture axes level'}</b><small>{jigWord}{j.extension||j.normal?' with tool offset':' is the head datum'}</small></div></div>
    <Hint>{g.bbPresent?style.hint:vertical?'The head axis is vertical. Measure both scales from the chosen datum.':'Keep X level and Y up. Check the origin on the actual jig.'}</Hint>
    <small>The drawing shows uncorrected distances. Match the readings to your jig before use. Each system remembers its own settings.</small>
    <Button icon={SlidersHorizontal} onClick={()=>show('cal')}>Calibrate my jig</Button>
   </Section>
   <Section name="Independent checks">
    {v.s.motion&&<Hint>Rear datum at full extension. Use the suspension study to locate the pivots.</Hint>}
    {arm&&<><Stat label="Rear X back" n={-axle.x} d={2}/><Stat label="Rear Y up" n={axle.y} d={2}/></>}
    {!vertical&&<><Stat label="Head bottom X" n={m.headBottomX} d={2}/><Stat label="Head bottom Y" n={m.headBottomY} d={2}/></>}
    <Stat label={g.bbPresent?"BB to rear axle":"Datum to rear axle"} n={m.chainstay} d={2}/>
    <Stat label={g.bbPresent?"BB to lower head":"Datum to lower head"} n={Math.hypot(m.htx,m.hty)} d={2}/>
    <Stat label="Rear to head datum" n={Math.hypot(head.x-axle.x,head.y-axle.y)} d={2}/>
    {postAtZero!=null&&Math.abs(postAtZero)>.001&&<Stat label="Post at jig Y = 0" n={postAtZero} d={2}/>}
    <Stat label="Head length" n={m.headLength} d={2}/>
    <Stat label="Seat tube C–T" n={m.seatCT} d={2}/>
   </Section>
   <Section name="Frame references">
    <Stat label="Head angle" n={g.headAngle} u="°" d={2}/>
    <Stat label="Post axis" n={m.seatAngle} u="°" d={2}/>
    {g.bbPresent?<Stat label="BB shell width" n={g.bbWidth}/>:<Stat label="Datum height" n={m.bbHeight}/>}
    <Stat label="Rear hub" n={g.hubWidth}/>
    {vertical&&<button className="textlink" onClick={()=>source('creator')}>Creator resources <ExternalLink size={13}/></button>}
   </Section>
  </>:tab==='cal'?<>
   <Section name="Scale zero">
    <Select aria="Choose jig scale" value={current.key} set={k=>set(k as Adjustment)} options={rows.map(r=>[r.key,r.code+' · '+r.title] as const)}/>
    <div className="datumSample"><small>Design reference</small><b>{withDir(current,false,unit,digits)}</b></div>
    <NumberBox key={system+current.key} label="Add correction" v={current.adjust} unit={current.unit} set={n=>update({[current.key]:n})} min={degree?-90:-2000} max={degree?90:2000} step={.1}/>
    <div className="datumSample result"><small>Set on fixture</small><b>{withDir(current,true,unit,digits)}</b></div>
    <Hint>Positive goes {current.positive.toLowerCase()}. Negative goes {current.negative.toLowerCase()}. Enter the difference between the scale and a known reference. This changes the reading only.</Hint>
    <Button icon={Ruler} onClick={()=>v.setModal('jigs')}>Match a known frame</Button>
    <Button icon={RotateCcw} onClick={()=>update({[current.key]:0})}>Clear this correction</Button>
   </Section>
   <Section name="Head support">
    <NumberBox label="Along steerer" v={j.extension||0} min={-500} max={500} set={extension=>update({extension})}/>
    <NumberBox label="Across steerer" v={j.normal||0} min={-500} max={500} set={normal=>update({normal})}/>
    <Hint>Start at the selected face center. Positive along points toward the fork. Positive across points forward at 90° to the steerer. Both offsets rotate with the head assembly. Check the scale zeros after changing the support.</Hint>
    <Button kind="quiet" onClick={()=>update({extension:0,normal:0})}>Use face center</Button>
   </Section>
   <Section name="Saved on this PC">
    <small>Offsets apply to every design opened here. Recheck after moving stops, changing cones or changing the height reference.</small>
    <Button kind={reset?'danger':''} onClick={()=>{if(reset)update({htx:0,hty:0,dax:0,day:0,diff:0,seat:0,headAngle:0,seatAngle:0,arm:0,armAngle:0});ask(!reset)}}>{reset?'Confirm reset of all scales':'Clear all corrections'}</Button>
   </Section>
  </>:<>
   {!g.bbPresent?<Section name={zero}>
     <Hint warning>Set up a separate locator at this datum before using the scales. Check how the tubes meet the support.</Hint>
     <Stat label="Datum height" n={m.bbHeight}/>
     {footrest&&<>
       <Stat label="Footrest width" n={g.footrestWidth}/>
       <Stat label="Length" n={g.footrestLength}/>
       <Stat label="Depth below datum" n={g.footrestDepth}/>
       <Stat label="Ground clearance" n={m.footrestClearance} warn={m.footrestClearance<=0}/>
     </>}
   </Section>:<>
   <Section name="Bottom bracket">
    <Stat label="Finished width" n={g.bbWidth} d={2}/>
    <NumberBox label="Blank · 0 for finished" v={j.raw} set={raw=>update({raw})} min={0} max={500}/>
    <Stat label="Allowance per face" n={allowance} d={2} warn={allowance<0}/>
    {allowance<0&&<Hint warning>Blank is narrower than the finished shell.</Hint>}
    <small>Assumes the shell is centered and both faces will be machined equally.</small>
   </Section>
   <Section name={vertical?'Creator adapter':'Shell adapter'}>
    <NumberBox label="Named width" v={adapter} set={adapter=>update({adapter})} min={0} max={500}/>
    {adapter>0?<>
      <NumberBox label="Spacer thickness" v={shim} set={shim=>update({shim})} min={.01} max={50} digits={3}/>
      <Stat label="Stack under adapter" n={spacer} warn={spacer<0} d={3}/>
      {spacer>=0&&<Hint warning={balance>.0001}>{count+' × '+compactU(shim,unit,digits)+' '+unit}{balance>.0001?' plus '+compactU(balance,unit,digits)+' '+unit+' still needed.':' gives the required stack.'} Check adapter seating on the actual shell.</Hint>}
      <small>Half the difference between named adapter width and starting shell width. Facing allowance is separate.</small>
    </>:<small>Enter the marked width for a symmetric shell adapter. Set 0 to omit this check.</small>}
   </Section>
   </>}
   <Section name="Rear axle stack">
    <Stat label="Hub OLD" n={g.hubWidth}/>
    <Select label="Face reference" value={j.bare?'bare':'hub'} set={k=>update({bare:k==='bare'})} options={[['hub','Hub contact faces'],['bare','Bare dropout faces']]}/>
    {raw&&<Stat label="Bare opening" n={compactU(m.bareFrameMin,unit,digits)+'–'+compactU(m.bareFrameMax,unit,digits)} u={unit}/>}
    {j.bare&&<NumberBox label="Measured opening" v={j.measured??0} min={0} max={450} set={measured=>update({measured})} help="Zero uses the drawing minimum. Use the actual distance between the inner faces."/>}
    <NumberBox label="Left insert" v={j.left} min={0} max={200} set={left=>update({left})}/>
    <NumberBox label="Drive insert" v={j.right} min={0} max={200} set={right=>update({right})}/>
    <Stat label="Tool span" n={span} d={2} warn={span<=0}/>
    <Stat label="Left from CL" n={nds} d={2} warn={nds<=0}/>
    <Stat label="Drive from CL" n={ds} d={2} warn={ds<=0}/>
    <Hint warning={span<=0||nds<=0||ds<=0}>{j.bare?(j.measured?'Uses the measured opening. ':'Uses the drawing minimum. ')+'Extra width is assigned to drive. ':''}Confirm face locations on your actual tooling. Insert widths subtract from the reference span.</Hint>
    {raw&&<button className="textlink" onClick={()=>source('udh')}>SRAM drawing reference <ExternalLink size={13}/></button>}
   </Section>
  </>}
  </div>
 </aside>
}
export function Fixture(){
 const v=useV(),{prefs,s}=v,{unit,digits}=prefs
 const length=(n:number)=>fmtU(n,unit,digits)
 const [tab,show]=useState('setup'),[edit,set]=useState<Adjustment>('htx')
 const {j,style,axes,vertical,rows,read,head,diagonal,opening,span,nds,ds,raw,orientation,warnings}=fixture(v.data,prefs.shop)
 const count=fixtureOffsets(v.data,prefs.shop)
 const gridRows=vertical?rows:[rows[0],rows[1],rows[3],rows[4],rows[2],rows[5],rows[6]]
 const tools=tab==='tools'
 const art=useMemo(()=>(tools?stackDrawing:fixtureDrawing)({...v.data,shop:prefs.shop,print:prefs.print}),[v.data,prefs.shop,prefs.print,tools])
 return <>
  {!v.collapsed&&<FixtureControls edit={edit} set={set} tab={tab} show={show}/>}
  <div className="shopspace fixture">
   <div className="shopbar"><WorkReveal/><h2>Fixture layout<span className="sep">/</span><span className="minor">{axes}</span></h2>
    <div className="grow"/>{!v.doc.design.linkage&&<Button icon={Ruler} onClick={()=>v.go('As built')}>As built</Button>}<Button icon={Bookmark} onClick={()=>v.setModal('jigs')}>My fixtures</Button>
    <Button icon={SlidersHorizontal} onClick={()=>{v.setCollapsed(false);show('cal')}}>{count?count+' corrected':'Scale offsets'}</Button>
    <WorkPrint what={tools?'Tooling':'Fixture'} label={tools?'Tooling PDF':'Setup PDF'}/>
   </div>
   <div className="shopdeck">
    <section className="shopcard jigview">
     <div className="runTitle"><h3>{tools?'Tool stack':'Design datums'}</h3><span>{tools?'Seen from rear':orientation} · {j.name||style.name}{unit==='in'&&' · Drawing in mm'}</span><span className="grow"/>{vertical?<span>Rear to head <b>{length(diagonal)} {unit}</b></span>:<span>{v.g.bbPresent?'BB center':'Datum'} at <b>0, 0</b></span>}</div>
     <div className="drawingstretch"><SheetPreview sheet={art}/></div>
    </section>
    <section className="shopcard scalereads">
     <div className="runTitle"><h3>Set on fixture</h3><span>{count?'Custom corrections included':'No corrections applied'}</span><span className="grow"/><span className="badge">{unit} / °</span></div>
     <div className={'jiggrid'+(vertical?'':' levelJig')}>{gridRows.map(r=><button className={'jigitem '+(r.warning?'limit ':'' )+(tab==='cal'&&r.key===edit?'picked':'')} key={r.key} onClick={()=>{set(r.key);show('cal');v.setCollapsed(false)}}>
      <span className="letter">{r.code}</span><span>{r.title}<small>{r.warning?r.warning+' · ':''}{r.dir}{Math.abs(r.adjust)>.001?'  ·  '+(r.unit==='°'?signed(r.adjust,2)+'°':(r.adjust>0?'+':'')+length(r.adjust)):''}</small></span>
      <b>{r.unit==='°'?jigNumber(r.read)+'°':length(Math.abs(r.read))}</b>
     </button>)}
     {!vertical&&<div className="jigitem jigCheck"><span className="letter"><Check size={12}/></span><span>Diagonal<small>Rear to head</small></span><b>{length(diagonal)}</b></div>}</div>
    </section>
    <section className="shopcard axisNote"><Crosshair size={17}/><span>Rear tool span <b>{length(span)} {unit}</b> · {j.bare?'bare dropout':'hub contact'} faces</span><div className="grow"/>
     <span>Left {length(nds)} · Drive {length(ds)} {unit}</span><button className="textlink" onClick={()=>{v.setCollapsed(false);show('tools')}}>Tooling <ChevronRight size={14}/></button></section>
   </div>
  </div>
 </>
}

