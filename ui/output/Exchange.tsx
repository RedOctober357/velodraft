import React,{useState,useMemo,useRef} from 'react'
import {AlertCircle,Box,Download,ZoomIn,ZoomOut,Maximize2,FileText,Image,Sheet as Spreadsheet,PenTool} from 'lucide-react'
import {useV} from '../studio'
import {Button,IconButton,Segment,Switch,NumberBox,Select,ModalBox,Section,Stat,Hint} from '../Controls'
import {saveOutput,errorText} from '../bridge'
import type {Batch} from '../print/book'
import {SheetPreview} from '../print/svg'
import {shopName,activeIds,shortName} from '../types'
import {fmt,compact,clamp} from '../math'
import {StayPair,trialStation,stationMax} from '../rear'
import {forkDxf,reliefDxf,fittingDxf,frameDxf,stayDxf,patternDxf,rearDxf,fullWrapDxf} from './dxf'
import {memberDxf} from '../linkage/memberExchange'
import {rockerDxf} from '../linkage/plateExchange'
import {tableData,csv,csvSet,titlesFor,TableName} from './tables'
import {BikeControls,BikeView,useBikeAssembly} from './BikeAssembly'
import {SolidControls,SolidView,useFrameStep} from './SolidCraft'
import {Art,firstArt,Artwork,artworkFile} from './Artwork'
import {installedPart} from '../rearPartsData'
import {shopView} from '../scene/shopViews'
export type OutputType='paper'|'cad'|'data'|'image'
export type Tabs={choice:OutputType,change:(name:OutputType)=>void}
export function OutputTabs({choice,change}:Tabs){
 return <div className="exportTabs"><Segment label="Export category" value={choice} onChange={change} options={[['paper','Print'],['cad','CAD'],['data','Data'],['image','Image']]}/></div>
}
export function Exchange({ctx,tabs,ready,rear}:{ctx:Batch,tabs:Tabs,ready:boolean,rear?:{pair:StayPair,station?:number}}){
 const v=useV(),{doc,s}=ctx,kind=tabs.choice,cad=kind==='cad',data=kind==='data'
 const tableTitles=titlesFor(ctx),fork=!!doc.design.forkBuild&&v.page==='Fork builder'
 const [forkView,chooseView]=useState<'both'|'side'|'front'>('both')
 const cadOptions:[string,string][]=[['frame',s.motion?'Frame with linkage':'Frame side view'],['assembly','SolidCraft · 3D bike (GLB)'],['solidcraft','SolidCraft · 3D STEP']]
 if(doc.design.linkage?.hardware.members)cadOptions.push(['moving','Moving arm layouts'])
 if(s.motion?.rockers?.length)cadOptions.push(['rockers','Rocker plates'])
 if(doc.design.forkBuild)cadOptions.push(['fork','Custom fork'])
 if(!s.motion)cadOptions.push(['stay','Stay projections'],['reliefs','Stay reliefs'],['rear','Installed pair · top'],['section','Rear cross section'])
 cadOptions.push(['bands','Cable fitting bands'],['pattern','Notch contours'],['sleeve','Full-length tube wrap'])
 const localDropout=installedPart(doc,'dropout')
 const [art,draw]=useState<Art>(()=>v.model==='print'?{...firstArt,bags:v.layer.bags,view:'line',lineFork:v.layer.fork,extras:v.layer.extras}:{...firstArt,bags:v.layer.bags,bottles:v.layer.bottles,cables:v.layer.cables})
 const change=(p:Partial<Art>)=>draw(a=>({...a,...p}))
 const image=useRef<SVGSVGElement>(null)
 const [busy,work]=useState(false),[table,view]=useState<TableName>(v.sub==='data|moving'&&'moving' in tableTitles?'moving':v.sub==='data|axles'&&'axles' in tableTitles?'axles':v.sub==='data|rockers'&&s.motion?.rockers?.length?'rockers':v.sub==='data|bearings'&&s.motion?'bearings':fork?'fork':v.sub==='data|weights'?'weights':v.page==='Clearance'?'clearance':v.page==='Notching'?'mill':v.page==='Stays'?'bends':v.page==='Fixture'?'fixture':'geometry')
 const [all,include]=useState(false)
 const [rearPair,setPair]=useState<StayPair>(rear?.pair??(v.stay.slice(0,2) as StayPair))
 const [station,setStation]=useState(rear?rear.station:v.probe[rearPair])
 const [task,choose]=useState(v.sub==='cad|assembly'?'assembly':v.sub==='cad|solidcraft'?'solidcraft':v.sub==='cad|moving'&&doc.design.linkage?.hardware.members?'moving':v.sub==='cad|rockers'&&s.motion?.rockers?.length?'rockers':fork?'fork':v.sub.startsWith('Sleeve')?'sleeve':rear?'rear':v.page==='Notching'?'pattern':v.page==='Stays'?'stay':'frame')
 const solid=cad&&task==='solidcraft',panel=useFrameStep(v.data,solid)
 const glb=cad&&task==='assembly',bike=useBikeAssembly(glb,ready?ctx.pats:undefined)
 const noModel=solid&&!panel.current?.output||glb&&!bike.count
 const [stay,selectStay]=useState(v.stay),[tube,selectTube]=useState(v.notch)
 const [end,pick]=useState<'both'|'A'|'B'>('both')
 const [scale,zoom]=useState(1)
 const [layers,update]=useState({wheels:true,contacts:true,triangle:false,centers:true})
 const ids=activeIds(doc.design,s),options=ids.filter(i=>ctx.pats.some(p=>p.id===i))
 const each=ids.filter(i=>/^(ss|cs)/.test(i)),key=options.includes(tube)?tube:options[0],side=each.includes(stay)?stay:each[0]
 const ends=ctx.pats.filter(p=>p.id===key)
 const actual=ends.length===1?ends[0].end:end
 const {draft,sheet,issue}=useMemo(()=>{
  if(!cad||task==='solidcraft'||task==='assembly')return {}
  try{
    if((task==='rockers'||task==='moving')&&!ctx.motion)throw Error('Wait for the suspension study to finish.')
    const draft=task==='moving'?memberDxf(ctx.motion!,layers.centers):task==='rockers'?rockerDxf(ctx.motion!,layers.centers):task==='fork'?forkDxf(ctx,forkView,layers.centers):task==='reliefs'?reliefDxf(ctx):task==='bands'?fittingDxf(ctx):task==='rear'||task==='section'?rearDxf(ctx,rearPair,station,task==='section',layers.wheels):task==='frame'?frameDxf(ctx,layers):task==='stay'?stayDxf(ctx,side):task==='sleeve'?fullWrapDxf(ctx,ctx.pats,key):patternDxf(ctx,ctx.pats,key,actual)
    return {draft,sheet:draft.preview()}
  }catch(e){return {issue:errorText(e)}}
 },[ctx,cad,task,forkView,key,side,actual,layers,rearPair,station])
 const tab=useMemo(()=>data&&ready?tableData(ctx,table):undefined,[data,ready,ctx,table])
 const ext=glb?'glb':solid?'step':cad?'dxf':data?all?'zip':'csv':art.format
 const save=async()=>{
   if(busy||noModel)return
   work(true)
   try{
     const label=glb?'SolidCraft '+bike.scope:solid?'SolidCraft '+panel.set.scope:cad?draft!.name+(task==='pattern'?' '+actual:''):data?all?'Shop tables':tab!.title:art.view==='frame'?'Frame':art.view==='rider'?'Rider':art.view==='line'?'Line drawing':'Bicycle'
     const body=glb?bike.save():solid?panel.current!.output!.step:cad?draft!.file():data?all?csvSet(ctx):csv(tab!):await artworkFile(image.current!,art.format)
     const path=await saveOutput(doc.name+' '+label,ext,body)
     if(path)v.say('Saved '+path.split(/[\\/]/).at(-1),'ok')
   }catch(e){v.problem(e)}finally{work(false)}
 }
 const wait=!ready&&(data||cad&&(task==='pattern'||task==='sleeve'))
 return <ModalBox units wide cycleTab title="Print & export" extra="exportmodal" x={!busy} foot={<>
   <span className="minor">{glb?'GLB · 3D assembly':solid?'STEP AP242 · mm · 1:1':cad?'DXF · mm · 1:1':data?all?(Object.keys(tableTitles).length+(s.motion?2:0))+' tables · ZIP':'UTF-8 · CSV':'Side illustration'}</span>
   <div className="grow"/>
   <Button onClick={v.dismiss} disabled={busy}>Close</Button>
   <Button icon={Download} kind="primary" disabled={wait||!!issue||busy||noModel} onClick={save}>{busy?'Saving…':'Save '+ext.toUpperCase()}</Button>
 </>}>
  <div className="exportpane">
   <div className="scroll">
    <OutputTabs {...tabs}/>
    {cad?<Section name="CAD drawing" icon={PenTool}>
     <Select aria="CAD type" value={task} set={name=>{choose(name);zoom(1)}} options={cadOptions}/>
     {glb?<BikeControls panel={bike}/>:solid?<SolidControls panel={panel}/>:task==='moving'?<>
        <Switch label="Axes & tangents" value={layers.centers} set={centers=>update({...layers,centers})}/>
        <Hint>Two projections per hand in millimeters. D is drive, N is non-drive. Use the axis and contact layers to check the layout. For the developed cut lines, use the arm wraps.</Hint>
      </>:task==='rockers'?<>
       <Switch label="Center marks" value={layers.centers} set={centers=>update({...layers,centers})}/>
       <Hint>Closed profiles and through holes in mm. WINDOW_THROUGH marks an optional opening. Each pocket layer names its face and depth. BACK opens on the reverse. Use the printed face coordinates to check orientation. Verify fits before machining.</Hint>
      </>:task==='fork'?<>
       <Segment label="Fork projections" value={forkView} onChange={q=>{chooseView(q);zoom(1)}} options={[['both','Both'],['side','Side'],['front','Front']]}/>
       <Switch label="Centerlines & tangents" value={layers.centers} set={centers=>update({...layers,centers})}/>
       <Hint>The front and side projections show the jig layout. Use the local bend sheets to check the actual bend planes and the notch layers for cutting.</Hint>
      </>:task==='reliefs'?<Hint warning={s.reliefs.some(r=>r.spec.enabled&&r.holds.length>0)}>Each outline is a leveled projection. Red curves are reliefs. Blue crosses are edge marks. Stays with holds are omitted.</Hint>:task==='bands'?<Hint>Includes bands for enabled fittings on straight, round sections. Check the fitting schedule for holds.</Hint>:task==='frame'?<>
       <Switch label="Centerlines & tangents" value={layers.centers} set={centers=>update({...layers,centers})}/>
       <Switch label="Main triangle only" value={layers.triangle} set={triangle=>update({...layers,triangle,wheels:!triangle,contacts:!triangle})}/>
       <Switch label="Wheel & fork references" value={layers.wheels} set={wheels=>update({...layers,wheels})}/>
       <Switch label="Contact points" value={layers.contacts} set={contacts=>update({...layers,contacts})}/>
      </>:task==='rear'||task==='section'?<>
        <Segment label="CAD stay pair" options={[['cs','Chainstays'],['ss','Seatstays']]} value={rearPair} onChange={pair=>{setPair(pair);setStation(v.probe[pair])}}/>
        <NumberBox label="From axle" v={station??trialStation(ctx,rearPair)} min={0} max={stationMax(ctx)} set={setStation}/>
        <Button onClick={()=>setStation(undefined)}>At nearest tire gap</Button>
        <Switch label="Include tire profile" value={layers.wheels} set={wheels=>update({...layers,wheels})}/>
      </>:task==='stay'?<>
       <Select label="Stay" inline value={side??''} set={selectStay} options={each.map(k=>[k,shopName(k)] as const)}/>
       <Hint>The two projections use separate layers. Tangent crosses show each bend start and finish.</Hint>
      </>:<>
       <Select label="Tube" inline value={key??''} set={id=>{selectTube(id);pick('both')}} options={options.map(k=>[k,shopName(k)] as const)}/>
       {task==='pattern'&&ends.length>1&&<Segment label="Contour ends" value={end} onChange={pick} options={[['both','Both'],['A','A'],['B','B']]}/>}
       {ends.some(q=>q.approximation&&(actual==='both'||q.end===actual))&&<Hint warning>Verify the local section estimate against the actual tube.</Hint>}
       {task==='sleeve'?<Hint>Matches the continuous paper template. Only CUT_A and CUT_B are end contours. Check all center marks against the hardware.</Hint>:<Hint>Unrolled contour at the outer surface, viewed from outside. Each end is on its own layer. No kerf or tool compensation.</Hint>}
      </>}
     {draft&&<><Stat label="Layers" u="" n={String(new Set(draft.entities.map(e=>e.layer)).size)}/><Hint>{draft.info}</Hint></>}
     {!solid&&!glb&&task!=='rockers'&&<Hint>Model space in millimeters. Review sampled curves, datums and fit before using the drawing.</Hint>}
    </Section>:data?<Section name="Shop data" icon={Spreadsheet}>
     <Select aria="Table" value={table} set={k=>view(k as TableName)} options={Object.entries(s.motion?{...tableTitles,rear:'Linkage segments',clearance:'Suspension sweep'}:tableTitles)}/>
     <Switch label={`Bundle all ${(Object.keys(tableTitles).length+(s.motion?2:0))} tables`} value={all} set={include}/>
     {all&&s.motion&&<Hint>Includes curves.csv and pivots.csv with BB-relative bike and jig coordinates at full extension.</Hint>}
     <Hint>Each CSV opens in a spreadsheet. Dimensions are in mm and angles are in degrees unless the column name specifies other units.</Hint>
     {table==='fork'&&<Hint>Relative to the crown race seat. Measure down the steerer and forward across it. Drive is the rider’s right. Readings include checked local zeros.</Hint>}
     {table==='rear'&&<Hint>Paired stays at 10 mm intervals and selected feature positions. X starts at the rear axle. Centerline distances start at the individual dropout joints. Blank dimensions indicate no section or a hold.</Hint>}
     {table==='mounts'&&<Hint>Only enabled, installed bosses are included. Mock-ups stay out of this table. Offsets from A and B follow the tube. XYZ identifies the center on its outer skin.</Hint>}
     {table==='mill'&&<Hint>Face the cut end to read clocks. Place the spindle on the left and the free end on the right. Use the setup sheet to confirm both stripes.</Hint>}
     {table==='bends'&&<Hint>Uses your current feed end, allowances and die corrections. Read rotations looking from the starting end toward the far end.</Hint>}
     {doc.sourceWarnings.length>0&&<Hint warning>Check import notes under Review items.</Hint>}
    </Section>:<Section name="Illustration" icon={Image}>
     <Segment label="Illustration type" value={art.view} onChange={view=>change({view})} options={[['bike','Bike'],['rider','Rider'],['frame','Frame'],['line','Line drawing']]}/>
     <Select label="Background" inline value={art.color} set={color=>change({color:color as Art['color']})} options={[['white','White'],['cream','Warm white'],['dark','Navy'],['transparent','Transparent']]}/>
     {art.view==='frame'?<Switch label="Show fork" value={art.fork} set={fork=>change({fork})}/>:<>
      {art.view==='line'?<Switch label="Show fork" value={art.lineFork} set={lineFork=>change({lineFork})}/>:<Switch label="Components" value={art.components} set={components=>change({components})}/>}
      {art.view!=='line'&&art.components&&<Switch label="Cables" value={art.cables} set={cables=>change({cables})}/>}
      {s.bags?.some(b=>b.spec.enabled)&&<Switch label="Bags" value={art.bags!==false} set={bags=>change({bags})}/>}
      {art.view!=='line'&&art.extras&&s.mounts.some(m=>m.spec.enabled&&m.envelope)&&<Switch label="Water bottles" value={art.bottles!==false} set={bottles=>change({bottles})}/>}
      <Switch label={art.view==='line'?'Bosses & guides':'Extras'} value={art.extras} set={extras=>change({extras})}/>
     </>}
     {localDropout?.kind==='reference'&&shopView(doc,localDropout)&&<Switch label="Local dropout contours" value={!!art.shopDrawings} set={shopDrawings=>change({shopDrawings})} sub="Include shapes from this PC’s drawing library. Leave off for a generic dropout."/>}
     <Segment label="Image format" value={art.format} onChange={format=>change({format})} options={[['png','PNG'],['svg','SVG']]}/>
     <Select label="Width" inline value={String(art.width)} set={w=>change({width:+w})} options={[['1600','1,600 px'],['2400','2,400 px'],['3200','3,200 px'],['4800','4,800 px'],['6000','6,000 px']]}/>
     <Hint>Exports the drawing without dimensions, reference photos or editing tools. {art.view==='line'?'Uses the same unpainted outlines as Line drawing on the canvas.':s.motion?'The illustration shows the suspension at full extension.':'The illustration uses your saved crank position and design sag.'}</Hint>
    </Section>}
   </div>
   {wait?<div className="pending">Preparing data…</div>:glb?<BikeView panel={bike}/>:solid?<SolidView panel={panel}/>:cad?<div className="bookview">
    <div className="bookcap"><b>{draft?.name||'CAD drawing'}</b><div className="grow"/>
     <span>{draft?draft.entities.length+' entities':''}</span>
     <IconButton icon={ZoomOut} title="Zoom out" onClick={()=>zoom(clamp(scale-.5,1,6))} disabled={scale<=1}/>
     <IconButton icon={Maximize2} title="Fit drawing" onClick={()=>zoom(1)}/>
     <IconButton icon={ZoomIn} title="Zoom in" onClick={()=>zoom(clamp(scale+.5,1,6))} disabled={scale>=6}/>
    </div>
    {issue?<div className="guideError"><AlertCircle/><h3>Review the geometry</h3><p>{issue}</p></div>:sheet&&<div className="sheetscroll"><div className="cadLayer" style={{width:scale*100+'%',height:scale*100+'%'}}><SheetPreview sheet={sheet}/></div></div>}
   </div>:tab?<div className="dataView">
    <div className="dataHead"><b>{tab.title}</b><span className="grow"/><span>{tab.rows.length} rows</span></div>
    {tab.rows.length?<div className="scroll"><table><thead><tr>{tab.columns.map(k=><th key={k}>{k}</th>)}</tr></thead>
     <tbody>{tab.rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j} className={typeof v==='number'?'num':''}>{typeof v==='number'?compact(v,4):v}</td>)}</tr>)}</tbody>
    </table></div>:<div className="guideError"><FileText/><h3>No rows for this design</h3></div>}
   </div>:<Artwork target={image} scene={v.data} opt={art}/>}
  </div>
 </ModalBox>
}

