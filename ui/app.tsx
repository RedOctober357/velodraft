import React,{useState,useEffect,Component} from 'react'
import {createRoot} from 'react-dom/client'
import {Drill,GitFork,Cable,Search,PencilRuler,PanelsTopLeft,ChevronDown,Undo2,Redo2,ArrowDownToLine,Share2,FilePlus2,FolderOpen,Save,FileCog,Route,Settings2,Focus,Layers,PanelLeftClose,Frame,Ruler,CircleDot,Archive,Palette,LibraryBig,Component as PartIcon,UserRound,Cylinder,Triangle,Compass,Check,CircleCheck,TriangleAlert,Info,Crosshair,Scale,Settings,BookOpen,Book,Box,Split,GitCompare,PenLine,CopyPlus,Plus,ChartNoAxesCombined,ListChecks,Printer,ScanLine,Sparkles,ChevronRight,SlidersHorizontal,FileDown,X,Download,MousePointer2,Radius,Workflow,Scan,ShoppingBag,Activity,PanelLeft,HelpCircle,PanelTop,UnfoldHorizontal,GitBranch,AlignStartVertical,Bot,RotateCcw,DraftingCompass} from 'lucide-react'
import {installViews} from './scene/shopViews'
import './app.css'
import './shop.css'
import './projects.css'
import {Clearance} from './Clearance'
import {diagnostic} from './diagnostic'
import {AsBuilt} from './AsBuilt'
import {Fixture} from './Fixture'
import {Notching} from './Notching'
import {Spatial} from './Spatial'
import {Linkage} from './linkage/Studio'
import {ForkStudio} from './fork/Studio'
import {BagWorkspace} from './Bags'
import {CableStudio} from './cables/Studio'
import {Stays} from './Stays'
import brand from './brand.svg'
import {Doc,Solution,Panel,Page,Scene} from './types'
import {RideBar,RideTray} from './Rides'
import {Canvas} from './Canvas'
import {Dialogs} from './Dialogs'
import {Drawing} from './Drawing'
import {Finish} from './Finish'
import {Library} from './Library'
import {Fit,FitTray} from './Fit'
import {Wheels,WheelTray} from './Wheels'
import {Parts} from './Parts'
import {FrameHardware,GroupPicker,FrameTabs,framePage} from './FrameHardware'
import {Tubes,TubeTray} from './Tubes'
import {Geometry} from './Geometry'
import {SizeRun} from './SizeRun'
import {Tandem} from './tandem/Tandem'
import {solveDesign,rpc,errorText} from './bridge'
import {Ctx,useStudio,useV,Boot,Bundle} from './studio'
import {IconButton,Segment,Button,Metric,Hint,ModalBox,Select,LengthUnits} from './Controls'
import {fmt,fmtU,compact} from './math'
import {ProjectOverview} from './ProjectOverview'
import './workspace.css'
import {FeedbackButton} from './feedback/Feedback'
import {useAppearance} from './Appearance'
import './appearance.css'
const panelName=(p:Panel)=>framePage(p)?'Frame':p==='Parts'?'Components':p==='Fit'?'Rider fit':p
const designItems:[Panel|'Stays',any][]=[['Geometry',Triangle],['Tubes',Frame],['Stays',Route],['Wheels',CircleDot],['Parts',PartIcon],['Finish',Palette],['Drawing',PencilRuler],['Library',LibraryBig]]
const workshopPages:[Page,any][]=[['Notching',Radius],['Fixture',AlignStartVertical],['As built',ListChecks],['Fit',UserRound],['Clearance',ScanLine]]
function useCompactRail(){
 const v=useV()
 const [media]=useState(()=>window.matchMedia('(max-width: 1299px)'))
 const [small,resize]=useState(media.matches)
 useEffect(()=>{
   const update=()=>resize(media.matches)
   media.addEventListener('change',update)
   return ()=>media.removeEventListener('change',update)
 },[media])
 return v.prefs.compactRail??small
}

function Header({compact}:{compact:boolean}){
 const v=useV(),{doc,setModal,modal}=v
 const exportPage=()=>{if(v.page==='Frame Bags')v.setSub('bag-export')
   else {v.setSub(v.page);setModal('export')}}
 const [menu,show]=useState(false)
 return <header className="topbar">
   <div className="brandZone">
    <button className="brand" onClick={()=>show(!menu)} title="Velodraft project menu"><img alt="" src={brand}/><strong>Velodraft</strong></button>
   </div>
   <div className="filearea">
    <IconButton title={compact?'Expand navigation':'Collapse navigation'} icon={compact?PanelLeft:PanelLeftClose} onClick={()=>v.pref({compactRail:!compact})}/>
    <button className="project" onClick={()=>show(!menu)} title="Project menu"><span>{doc.name}</span>{v.dirty&&<i/>}<ChevronDown size={14}/></button>
    {v.page!=='Overview'&&<><ChevronRight size={15} className="crumbArrow"/><button className="crumb" onClick={()=>v.go('Overview')} title="Open project overview">Overview</button></>}
    <ChevronRight size={15} className="crumbArrow"/><span className="crumb current">{v.page==='Design'?panelName(v.panel):v.page}</span>
   </div>
   <button className="workspaceSearch" aria-label="Find a page or tool (Ctrl+K)" title="Find a page or tool (Ctrl+K)" onClick={()=>setModal('finder')}><Search size={16}/><span>Find a page or tool</span><kbd>Ctrl K</kbd></button>
   <div className="actions">
    {v.page!=='Frame Bags'&&<><IconButton icon={Undo2} disabled={!v.canUndo} title="Undo (Ctrl+Z)" onClick={v.undo}/>
    <IconButton icon={Redo2} disabled={!v.canRedo} title="Redo (Ctrl+Y)" onClick={v.redo}/>
    <div className="rule"/></>}
    <IconButton icon={Archive} title="Browse design folder (Ctrl+B)" onClick={()=>setModal('projects')}/>
    <IconButton icon={FolderOpen} title="Open design (Ctrl+O)" onClick={()=>v.open()}/>
    <IconButton icon={Save} title="Save (Ctrl+S)" onClick={()=>v.save()}/>
    <IconButton icon={Printer} title="Workshop packet (Ctrl+Shift+P)" onClick={()=>{v.setSub('Pack');setModal('export')}}/>
    <Button kind="primary" icon={Download} onClick={exportPage}>{v.page==='Size run'?'Export master':'Export'}</Button>
   </div>
   {menu&&<><div className="catch" onClick={()=>show(false)}/><div className="pop filemenu" onClick={()=>show(false)}>
   {([['New bike',FilePlus2,()=>setModal('new'),'Ctrl+N'],['Open design',FolderOpen,()=>v.open(),'Ctrl+O'],['Browse design folder',Archive,()=>setModal('projects'),'Ctrl+B'],['Save',Save,()=>v.save(),'Ctrl+S'],['Save as…',CopyPlus,()=>v.save(true),'Ctrl+Shift+S'],['Project details',PenLine,()=>setModal('name'),''],['Compare designs',GitCompare,()=>setModal('compare'),''],['Workshop packet',FileDown,()=>{v.setSub('Pack');setModal('export')},'Ctrl+Shift+P'],['Print & export',Printer,exportPage,'Ctrl+P']] as const).map(([title,Icon,fn,key])=><button key={title} className="rowbtn" onClick={fn}><Icon size={16}/>{title}<small>{key}</small></button>)}
   {v.recent.length>0&&<><div className="menucap">Recent designs</div>{v.recent.slice(0,5).map(f=><button key={f} className="rowbtn" title={f} onClick={()=>v.open(f)}>{f.split(/[\\/]/).at(-1)}</button>)}</>}
   </div></>}
 </header>
}
function Rail(){
 const v=useV()
 const nav=(label:string,Icon:any,active:boolean,action:()=>void)=><button type="button" title={label} aria-label={label} aria-current={active?'page':undefined} key={label} className={active?'chosen':''} onClick={action}><Icon size={18} strokeWidth={1.8}/><span>{label}{label==='Frame'&&<small>Tubes, dropouts, yokes</small>}</span></button>
 return <aside className="rail" aria-label="Navigation">
  <nav className="railpart">
   <button className="newbtn" title="New bike (Ctrl+N)" aria-label="New" onClick={()=>v.setModal('new')}><Plus size={18}/><span>New bike</span></button>
   {nav('Overview',PanelsTopLeft,v.page==='Overview',()=>v.go('Overview'))}
   <div className="railLabel">Design</div>
   {designItems.map(([label,Icon])=>{
     if(label==='Stays')return v.doc.design.linkage?null:nav(label,Icon,v.page===label,()=>v.go(label))
     return nav(panelName(label),Icon,(label===v.panel||label==='Tubes'&&framePage(v.panel))&&v.page==='Design',()=>v.inspect(label))
   })}
   {nav('Suspension',Activity,v.page==='Suspension',()=>v.go('Suspension'))}
   {nav('Fork builder',GitFork,v.page==='Fork builder',()=>v.go('Fork builder'))}
   {nav('Frame Bags',ShoppingBag,v.page==='Frame Bags',()=>v.go('Frame Bags'))}
   {nav('Cable routing',Cable,v.page==='Cable routing',()=>v.go('Cable routing'))}
   <div className="railLabel">Workshop</div>
   {workshopPages.filter(([label])=>!v.doc.design.linkage||label!=='Clearance'&&label!=='As built').map(([label,Icon])=>nav(label,Icon,label===v.page,()=>v.go(label)))}
   {nav('Shop floor',Drill,false,()=>v.setModal('floor'))}
   {nav('Build tools',Workflow,false,()=>v.setModal('measure'))}
   {nav('Print packet',Printer,false,()=>{v.setSub('Pack');v.setModal('export')})}
  </nav>
  <div className="railfoot"><IconButton title="Share with AI" icon={Bot} size={20} active={v.sharing} onClick={()=>v.setModal('share')}/>
   <IconButton title="Help & shortcuts" icon={HelpCircle} size={19} onClick={()=>v.setModal('help')}/>
   <IconButton title="Settings" icon={Settings} size={19} onClick={()=>v.setModal('settings')}/></div>
 </aside>
}
function Inspector(){
 const {panel,collapsed,setCollapsed}=useV()
 return !collapsed?<aside className="inspector">
   <div className="inspecttitle"><h2>{panelName(panel)}</h2><LengthUnits/><IconButton icon={PanelLeftClose} size={16} title="Collapse inspector" onClick={()=>setCollapsed(true)}/></div>
   <FrameTabs/><GroupPicker/>
   <div className="scroll" key={panel}>{panel==='Dropouts'||panel==='Yokes'?<FrameHardware/>:panel==='Tubes'?<Tubes/>:panel==='Parts'?<Parts/>:panel==='Wheels'?<Wheels/>:panel==='Fit'?<Fit/>:panel==='Library'?<Library/>:panel==='Finish'?<Finish/>:panel==='Drawing'?<Drawing/>:<Geometry/>}</div>
 </aside>:null
}
function Overview(){
 const v=useV(),{m,prefs,page}=v
 const fields=[['wheelbase','Wheelbase'],['frontCenter','Front-center'],['headLength','Head tube'],['trail','Trail'],['bbHeight',v.g.bbPresent?'BB height':v.g.footrestWidth?'Footrest height':'Datum height'],['standover','Standover']]
 return <div className="overview">{fields.map(([k,label])=><Metric key={k} name={label} unit={prefs.unit} value={fmtU(m[k],prefs.unit,prefs.digits)}/>)}</div>
}
function Footer(){
 const v=useV(),{s,doc,g}=v
 const count=s.issues.length+doc.sourceWarnings.length
 // The document checks exclude local bag edits. A clear applied drawing
 // cannot establish clearance for the current draft.
 const bags=v.page==='Frame Bags'
 const checks=(v.page==='Size run'||v.page==='Tandem')?'Master bike checks ('+count+')':bags?'Applied bike checks ('+count+')':count?count+(count===1?' check to review':' checks to review'):'No conflicts found'
 const status=v.failure?'Edit rejected · previous geometry kept':bags&&v.bagDirty?'Unapplied bag edits':v.path?v.dirty?'Unsaved changes':'Saved locally':v.data.source?'Imported copy':'Local draft'
 return <footer className="status">
  <button aria-label={checks} title={bags?'Checks on the applied bike. Review the bag preview above for draft clearances.':undefined}
    className={'valid '+(count?'warn':bags?'appliedBike':'')} onClick={()=>v.setModal('issues')}>
    {count?<TriangleAlert size={14}/>:bags?<ListChecks size={14}/>:<CircleCheck size={14}/>}<span>{checks}</span>
  </button>
  <div className="rule"/><span className="status-note">{status}</span>
  <span className="grow"/>
  {(v.collapsed&&v.page!=='Frame Bags'||['Overview','Suspension','Fork builder','Cable routing'].includes(v.page))&&<LengthUnits/>}
  {(v.doc.design.linkage||g.forkType==='suspension')&&v.page==='Design'&&<label className="sagSelect" title="Drawing position"><Activity size={14}/><select aria-label="Fork position" value={v.sim} onChange={e=>v.setSim(e.target.value as typeof v.sim)}><option value="sagged">Sag · {v.doc.design.linkage?compact(v.doc.design.linkage.sag,1)+'% rear':compact(g.sag/g.travel*100,1)+'%'}</option><option value="unloaded">Full extension</option><option value="bottomOut">Bottom-out</option></select></label>}
  <div className="rule"/><button className="statusCompare" aria-label="Compare" onClick={()=>v.setModal('compare')}><GitCompare size={14}/><span>Compare</span></button>
  <div className="rule"/><button className="statusShare" aria-label={v.sharing?'Sharing bike with AI':'Bike AI off'} onClick={()=>v.setModal('share')}><Bot size={15}/><span>{v.sharing?'Sharing bike with AI':'Bike AI off'}</span></button>
  <div className="rule"/><FeedbackButton/>
  <div className="rule"/><button className="statusVersion" title="App updates and release notes" aria-label={'Velodraft '+v.state.version+' · App updates'} onClick={()=>v.setModal('updates')}>v{v.state.version}</button>
 </footer>
}
function StudioUI({state,first}:{state:Boot,first:Bundle}){
 const v=useStudio(state,first)
 useEffect(()=>{
   const ready=async()=>{
     const verified=state.diagnostic?await diagnostic(state):{}
     return rpc('ready',{name:first.doc.name,reach:first.s.m.reach,...verified})
   }
   ready().catch(e=>{v.problem(e);rpc('failed',{message:errorText(e)}).catch(()=>{})})
 },[])
 return <Ctx.Provider value={v}><Workspace/></Ctx.Provider>
}
function Workspace(){
 const v=useV(),compact=useCompactRail(),theme=useAppearance(v.prefs.theme)
 return <main className={'app workspace'+(compact?' compactRail':'')} data-theme={theme}>
  <Header compact={compact}/><Rail/>
  <div className="desk" data-panel={v.page}>{v.page==='Size run'?<SizeRun/>:v.page==='Tandem'?<Tandem/>:v.page==='Frame Bags'?<BagWorkspace/>:v.page==='Fork builder'?<ForkStudio/>:v.page==='Cable routing'?<CableStudio/>:v.page==='Suspension'?<Linkage/>:v.page==='Overview'?<ProjectOverview/>:v.page==='Stays'?<Stays/>:v.page==='Notching'?<Notching/>:v.page==='Fixture'?<Fixture/>:v.page==='As built'?<AsBuilt/>:v.page==='Clearance'?<Clearance/>:<><Inspector/>
   <div className="work">{v.page==='Design'&&<RideBar/>}{v.view==='spatial'?<Spatial/>:<Canvas/>}{v.rideRef&&v.compareRide&&v.view!=='spatial'&&v.page==='Design'?<RideTray base={v.rideRef}/>:v.panel==='Tubes'?<TubeTray/>:v.panel==='Wheels'?<WheelTray/>:v.page==='Fit'?<FitTray/>:<Overview/>}</div></>}
  </div>
  <Footer/>
  <Dialogs/>
  {v.proposal&&!v.modal&&<button className="proposal" onClick={()=>v.setModal('proposal')}><Bot size={18}/> Review proposed changes <ChevronRight size={16}/></button>}
  {v.message&&<div role="status" className={'toast '+v.message.kind}>{v.message.text}</div>}
 </main>
}
const root=createRoot(document.getElementById('root')!)
async function start(){
 const state=await rpc<Boot>('boot')
 const shop=rpc('rear_view_library').then(installViews).catch(()=>installViews(null))
 let doc=state.launch?.doc??await rpc<Doc>('new',{bike:'trail',name:'Strato 29',patch:{style:{frame:'#ee642e',fork:'#303942'}}})
 let s=await solveDesign(doc)
 await shop
 root.render(<StudioUI state={state} first={{...state.launch,doc,s}}/>)
}
start().catch(e=>{root.render(<div className="startupError"><h2>Unable to open the workspace</h2><p>{errorText(e)}</p></div>);rpc('failed',{message:errorText(e)}).catch(()=>{})})

