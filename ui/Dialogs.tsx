import React,{useState,useEffect,useMemo} from 'react'
import {openFeedback} from './feedback/model'
import {History,Bot,ArrowRight,Check,Info,Settings,ChevronRight,ClipboardCheck,BookOpen,FolderOpen,Plus,CircleCheck,AlertTriangle,CircleAlert,Undo,Bookmark,Trash2,RefreshCcw,Printer,Save,ArrowUpRight,ArrowLeftRight,Scan,ExternalLink,X,RotateCcw,Camera,Boxes,Tags,FilePlus2} from 'lucide-react'
import {Doc,firstPrefs,Prefs,Scene,Solution,G,references,Unit,DimKey,Drawing,GuideOptions,Shop} from './types'
import {fmt,compact,signed} from './math'
import {Button,IconButton,ModalBox,LengthUnits,Segment,Select,Section,Hint,Stat,Metric,NumberBox,Switch,nameDim} from './Controls'
import {activeAssets} from './bags/history'
import {TubeLengths} from './TubeLengths'
import {FinishPlan} from './MaskPlanner'
import {SectionEditor,checkedStock} from './SectionEditor'
import {ComponentReview} from './ComponentReview'
import {DrivePicker} from './DrivePicker'
import {ConnectAI} from './ConnectAI'
import {Updates,useStartupUpdate} from './Updates'
import {AppearanceChoice} from './Appearance'
import {YokeClearance} from './yoke/YokeClearance'
import {ArmSetup} from './ArmSetup'
import {ForkPicker} from './ForkPicker'
import {PassOrder} from './PassOrder'
import {SlayerDialog} from './StaySlayer'
import {ReliefDialog} from './Reliefs'
import {FittingDialog} from './Routes'
import {useV} from './studio'
import {BuildDesk} from './BuildDesk'
import {HardwareFit} from './HardwareFitDialog'
import {HardwarePoints} from './HardwarePoints'
import {ModelManager} from './HardwareModels'
import {FlangeDialog} from './Flange'
import {Floor} from './floor/Floor'
import {Rides} from './Rides'
import {SliderDialog} from './Slider'
import {nextRevision} from './revisions'
import {RevisionView} from './RevisionView'
import {Previous} from './Previous'
import {PrinterProfiles} from './PrinterProfiles'
import {StockPlanner} from './StockPlanner'
import {Workshop} from './Workshop'
import {NewBike} from './NewBike'
import {MiniBike} from './Canvas'
import {solveDesign,rpc,errorText,saveOutput} from './bridge'
export const metricsList:Record<string,string>={
 ...nameDim,mechTrail:'Mechanical trail',wheelFlop:'Wheel flop',seatExt:'Seat extension',upperExt:'Head extension · upper',lowerExt:'Head extension · lower',
 wheelGap:'Tire to seat or BB',seatTireGap:'Rear tire to seat tube',bbTireGap:'Rear tire to BB shell',chainstayGap:'Chainstay gap',seatstayGap:'Seatstay gap',ringGap:'Ring clearance',crankGap:'Crank clearance',toeClearance:'Toe projection',
 frontGap:'Tire to down tube',crownGap:'Crown clearance',compressionGap:'Down tube at bottom-out',standGap:'Standover clearance',
 gripX:'Grip X',gripY:'Grip Y',gripSpan:'Hand spacing',saddleX:'Saddle X',saddleY:'Saddle Y',postInsertion:'Post insertion',
 minKnee:'Min knee angle',maxKnee:'Max knee angle',elbowAngle:'Elbow angle',frontLoad:'Front load',frameMass:'Tube mass',bareFrameMass:'Bare frame',componentMass:'Components',completeBikeMass:'Complete bike',
 csLength:'CS developed',ssLength:'SS developed',htx:'Jig head X',hty:'Jig head Y',dax:'Jig axle X',day:'Jig axle Y',staDiff:'Seat minus head'
}
export const metricUnit=(k:string)=>k.endsWith("Angle")||k==='staDiff'||k.endsWith('Knee')||k==='leanAngle'?'°':k.endsWith('Mass')?'g':k==='frontLoad'?'%':'mm'
export const inputDiff=(a:Doc,b:Doc)=>{
 const rows:{name:string,a:string,b:string}[]=[]
 function walk(x:any,y:any,key:string){
  if(x===y)return
  if(x&&y&&typeof x==='object'&&typeof y==='object'){for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],(key?key+' · ':'')+k)}
  else{
   const str=(v:unknown)=>typeof v==='number'?compact(v,4):v==null?'—':typeof v==='object'?'Updated':String(v)
   rows.push({name:key,a:str(x),b:str(y)})
  }
 }
 for(const name of ['name','revision','notes','style','design','setups'] as const)walk(a[name],b[name],name==='design'?'':name)
 return rows
}
function Compare({proposal=false,cuts=false}:{proposal?:boolean,cuts?:boolean}){
 const v=useV(),{snapshot,doc,data,shareKey,removeProposal}=v
 const [showPrevious,browse]=useState(false)
 // A one-edit comparison borrows the undo state. Never replace the pinned
 // revision or its overlay unless the builder explicitly captures a design.
 const [recent,chooseRecent]=useState<{pinned?:Scene}>()
 const last=!proposal&&!!v.previousEdit&&(snapshot?recent?.pinned===snapshot:cuts||!!recent)
 const chooseLast=()=>chooseRecent({pinned:snapshot})
 const [target,setTarget]=useState<Scene>()
 const [only,toggle]=useState(true)
 useEffect(()=>{
    let live=true
    if(proposal&&v.proposal){
       const doc=v.proposal.doc
       solveDesign(doc).then(s=>{if(live)setTarget({doc,s})}).catch(v.problem)
    }
    return()=>{live=false}
 },[proposal,v.proposal])
 const stale=proposal&&v.proposal?.token!==shareKey
 const a=proposal?data:last?v.previousEdit:snapshot,b=proposal?(target?.doc===v.proposal?.doc?target:undefined):data
 const apply=async()=>{
    if(!b||stale)return
    if(proposal){
       const {bagAssets,...local}=v.doc.drawing
       const current=activeAssets(b.doc.design.bags??[],bagAssets??{})
       const drawing=Object.keys(current).length?{...local,bagAssets:current}:local
       if(!await v.commit({...b,doc:{...b.doc,drawing}},true,doc,true))return
       await removeProposal()
       v.say('Applied. Undo restores the prior revision.','ok')
    }
    else if(a){if(!await v.commit({doc:a.doc,s:a.s}))return;v.dismiss();v.say('Restored in the editor. Save to keep this version or Undo to go back.','ok')}
 }
 const changed=useMemo(()=>a&&b?inputDiff(a.doc,b.doc):[],[a,b])
 const from=proposal?'Now':'Ref',to=proposal?'New':'Current'
 const metric=(scene:Scene,k:string)=>{
   const n=scene.s.m[k]
   return n===999&&k.endsWith('Gap')?NaN:n
 }
 const measurements=a&&b?Object.entries(metricsList).map(([k,label])=>{
   const l=metric(a,k),r=metric(b,k),diff=r-l
   return {label,k,l,r,diff,changed:Number.isFinite(diff)?Math.abs(diff)>=.001:Number.isFinite(l)!==Number.isFinite(r)}
 }):[]
 const csv=()=>{
  const values=[['Measurement','Unit',proposal?'Current':'Reference',proposal?'Proposed':'Current','Change'].join(','),...measurements.map(({label,k,l,r,diff})=>[label,metricUnit(k),fmt(l,3),fmt(r,3),fmt(diff,3)].join(','))].join('\r\n')
  saveOutput('Comparison '+doc.name,'csv','\ufeff'+values).then(file=>{if(file)v.say('Comparison exported','ok')}).catch(v.problem)
 }
 if(showPrevious&&!proposal)return <Previous exit={()=>browse(false)}/>
 return <ModalBox title={proposal?'Review AI changes':'Compare designs'} wide extra="compare" close={v.dismiss} foot={<>
  {!proposal&&<><Button icon={History} onClick={()=>browse(true)}>Previous saves</Button><Button icon={Camera} onClick={v.pin}>Capture current</Button><Button icon={FolderOpen} onClick={()=>v.open('',true)}>Open reference</Button></>}
  <span className="grow"/>
  {proposal?<><Button onClick={()=>removeProposal().catch(v.problem)}>Dismiss proposal</Button><Button kind="primary" icon={Check} disabled={stale||!b} onClick={()=>apply().catch(v.problem)}>Apply changes</Button></>:<>
  {a&&!last&&<Button title="Restore in the editor only. Undo to reverse." icon={RotateCcw} onClick={()=>apply()}>Restore snapshot</Button>}<Button kind="primary" onClick={v.dismiss}>Done</Button></>}
 </>}>
  {!a||!b?<div className="revisionBlank"><div>
    <h3>{proposal?'Calculating the proposed geometry…':'Choose a reference'}</h3>
    {!proposal&&<><p>Pick a previous save, open another drawing, or capture this bike before trying an edit.</p>
      {v.previousEdit&&<Button icon={Undo} onClick={chooseLast}>Before last edit</Button>}
      <p>Compare parts, bend starts and both sides of every miter. Preview which sheets would change. The working bike stays as it is until you choose Restore snapshot.</p></>}
    </div><MiniBike scene={data} uid="emptyCompare"/></div>:
   <RevisionView a={a} b={b} cuts={cuts} last={last} reference={proposal?'':last?'Before last edit':snapshot?.reference} proposal={proposal}
    baseline={!proposal&&v.previousEdit&&snapshot?<Segment label="Compare with" value={last?'last':'pinned'} options={[['pinned','Snapshot'],['last','Before last edit']]} onChange={key=>key==='last'?chooseLast():chooseRecent(undefined)}/>:null} changes={changed.length}
    warning={<>{proposal&&<p className="message">{v.proposal?.note}</p>}
     {proposal&&b&&JSON.stringify(a.doc.setups)!==JSON.stringify(b.doc.setups)&&<Hint warning>Setup change · {b.doc.setups?.active||'Original'} active, {b.doc.setups?.saved.length||0} saved. Frame {b.doc.setups?.locked?'locked':'unlocked'}.</Hint>}
     {stale&&<Hint warning>Your open design has changed. Dismiss the proposal and ask your AI to load the current revision.</Hint>}</>}
    inputs={<>
      <table className="table revisionInputs"><thead><tr><th>Input</th><th>{from}</th><th>{to}</th></tr></thead><tbody>
       {changed.map((q,i)=><tr key={i}><td>{q.name}</td><td>{q.a}</td><td>{q.b}</td></tr>)}
      </tbody></table>
      {!changed.length&&<p className="pad">Design inputs match.</p>}
    </>}>
    <div className="revisionBar"><Switch label="Only changed dimensions" value={only} set={toggle}/><span className="grow"/><Button onClick={csv}>Measurements CSV</Button></div>
    <table className="table"><thead><tr><th>Dimension</th><th>{from}</th><th>{to}</th><th>Change</th></tr></thead><tbody>
      {measurements.filter(r=>!only||r.changed).map(({k,label,l,r,diff})=>
        <tr key={k}><td>{label} <small>{metricUnit(k)}</small></td><td>{fmt(l,2)}</td><td>{fmt(r,2)}</td><td className={diff?'blueink':''}>{signed(diff,2)}</td></tr>)}
    </tbody></table>
    {!measurements.some(r=>r.changed)&&only&&<p className="pad">These measurements match.</p>}
   </RevisionView>}
 </ModalBox>
}
function ProjectDetails(){
 const v=useV(),{doc,prefs,pref}=v
 const [name,setName]=useState(doc.name),[revision,rev]=useState(doc.revision),[notes,memo]=useState(doc.notes)
 const save=async(template=false)=>{
    await v.patch({name:name.trim(),revision,notes})
    if(template){
     const assets=activeAssets(doc.design.bags??[],doc.drawing.bagAssets??{})
     const drawing:Drawing={marks:[],overlay:null}
     if(Object.keys(assets).length)drawing.bagAssets=assets
     const templates=[{...doc,name:name.trim(),notes:'',revision:'A',drawing},...prefs.templates.filter(t=>t.name!==name.trim())].slice(0,30)
     // Leave room for workshop settings below the desktop's 48 MB limit.
     if(new Blob([JSON.stringify({...prefs,templates})]).size>44*1024*1024){
        v.say('Template too large for settings. Save the bike as a project or use My bags for prints.','error')
        return
     }
     pref({templates});v.say('Added to New bike starting points','ok')
    }
    v.dismiss()
 }
 return <ModalBox title="Project details" foot={<><Button icon={Bookmark} disabled={!name.trim()} onClick={()=>save(true)}>Save as template</Button><div className="grow"/><Button onClick={v.dismiss}>Cancel</Button><Button kind="primary" onClick={()=>save()} disabled={!name.trim()}>Apply</Button></>}>
  <div className="pad stack">
   <label className="fieldLabel">Design name<input autoFocus className="field" value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label>
   <div className="row revisionField"><label className="fieldLabel grow">Revision<input className="field" value={revision} maxLength={25} onChange={e=>rev(e.target.value)}/></label>
     {nextRevision(revision)&&<Button onClick={()=>rev(nextRevision(revision))}>Next · {nextRevision(revision)}</Button>}
   </div>
   <label className="fieldLabel">Build notes<textarea className="field" rows={6} value={notes} maxLength={12000} onChange={e=>memo(e.target.value)}/></label>
   {doc.hardware.importVersion&&<Hint>Imported drawing · format {doc.hardware.importVersion}. The original remains unchanged.</Hint>}
   <p>Templates include the design, finish and bag prints. Project notes, sketches and reference photos are left out.</p>
  </div>
 </ModalBox>
}
function Checks(){
 const v=useV()
 const {doc,s,g,m}=v
 const go=(area:string,target='')=>{
   v.dismiss()
   if(area==='linkage'){v.go(target==='suspension-sweep'||target==='suspension-overlap'?'Clearance':'Suspension');if(target==='suspension-hardware')v.setSub(target);if(target==='shock-size'||target==='shock-measure')v.setSub('suspension-fit');return}
   if(target.startsWith('joint/')){v.setStay(area);v.setEnd(target.endsWith('/B')?'B':'A');v.setModal('hardwareFit');return}
   if(target.startsWith('cut/')){
     v.setNotch(area);v.setEnd(target.endsWith('/A')?'A':'B')
     v.go('Notching');v.setSub('find-notch/mill');return
   }
   if(target.startsWith('relief/')){v.setSub(target);v.setModal('reliefs');return}
   if(target.startsWith('fitting/')){v.setSub(target);v.setModal('routes');return}
   if(area==='cbr'||area==='sbr'){v.setStay(area==='cbr'?'cs':'ss');v.go('Stays');v.setSub('find-stay/bridge');return}
   if(target==='post'){v.pick('post');return}
   if(target==='saddle'){v.setModal('rails');return}
   if(target==='fork'){v.pick('fork');return}
   if(target==='clearance'||target==='ringGap'||target==='armGap'){
     const kind=target==='ringGap'?'ring':target==='armGap'?'arm':'tire'
     const list=s.gaps.filter(q=>q.valid&&q.kind===kind&&(kind!=='tire'||q.id.startsWith(area))).sort((a,b)=>a.gap-b.gap)
     const c=list[0];if(c)v.selectGap(c.kind+'-'+c.id+'-'+c.index)
     if(!c&&area==='st'){v.pick('st');return}
     if(!c&&area==='bb'){v.pick('bb');return}
     v.go('Clearance');return
   }
   if(target==='bags'){v.go('Frame Bags');return}
   if(target==='mounts'){v.setModal('mounts');return}
   if(target==='bend'&&/^(ss|cs)/.test(area))v.setSub('find-stay/bends')
   if(area==='cs'||area==='ss'||area==='csL'||area==='ssL'){v.setStay(area);v.go('Stays');return}
   if(area==='fit'){v.go('Fit');return}
   if(s.tubes[area])v.pick(area)
   else if(area==='frame')v.inspect('Geometry')
   else if(area==='wheels')v.inspect('Wheels')
   else v.pick(area==='cockpit'?'bar':area==='fork'?'fork':'drive')
 }
 return <ModalBox title="Design checks" foot={<Button kind="primary" onClick={v.dismiss}>Done</Button>}>
  <div className="pad stack">
    {!s.issues.length&&!doc.sourceWarnings.length&&<div className="okmsg"><CircleCheck size={17}/>No conflicts in the checks below</div>}
    {(['cs','ss'] as const).map(id=>{
      const first=s.issues.find(i=>[id,id+'L',id==='cs'?'cbr':'sbr'].includes(i.area))
      return first&&<Button key={id} kind="subtle" onClick={()=>{v.setStay(first.area.endsWith('L')?id+'L':id);v.setModal('pairReview')}}>Review pair · {id==='cs'?'Chainstays':'Seatstays'}</Button>
    })}
    {s.issues.map((i,j)=><button key={j} className={'checkItem '+i.level} onClick={()=>go(i.area,i.target)}><AlertTriangle size={17}/><span>{i.text}</span><ChevronRight size={15}/></button>)}
    {doc.sourceWarnings.map((n,i)=><Hint warning key={i}>{n}</Hint>)}
    <h3>Modeled clearance</h3>
    <NumControl/>
    {s.motion&&<Button onClick={()=>v.go('Clearance')}>Moving link sweep · {doc.design.linkage?.hardware.minimum} mm target</Button>}
    {s.gaps.some(c=>!c.valid)&&<Hint warning>Partial check. Resolve held stay bends. Tire, arm and ring gaps use only the remaining valid stays.</Hint>}
    {['seatTireGap',...g.bbPresent?['bbTireGap']:[],...s.motion?[]:['chainstayGap','seatstayGap'],...g.bbPresent?['crankGap','ringGap']:[],...g.downPresent?['frontGap','compressionGap']:[],'crownGap','toeClearance','standGap'].filter(k=>m[k]!==999).map(k=><Stat key={k} label={metricsList[k]} n={m[k]} warn={m[k]<(['crankGap','ringGap'].includes(k)?doc.design.linkage?.hardware.minimum??g.minGap:g.minGap)}/>)}
    <Hint>Values are estimates. A round tire section, the modeled tube profiles and simple crank envelopes are used. Toe clearance is a side projection. Confirm the actual parts and frame alignment. Structural strength is outside these checks.</Hint>
  </div>
 </ModalBox>
}
function NumControl(){
 const {g,geo}=useV()
 return <NumberBox label="Flag gaps below" v={g.minGap} min={0} set={minGap=>geo({minGap})}/>
}



import {EditKeys,WorkKeys} from './ShortcutEditor'
function Preferences(){
 const v=useV(),{prefs,pref}=v
 return <ModalBox title="Settings" foot={<Button kind="primary" onClick={v.dismiss}>Done</Button>}>
  <div className="pad stack">
   <h3>Drawing</h3>
   <div className="fieldpair"><label>Default length units</label><LengthUnits/></div>
   <Select inline label="Decimal places" value={String(prefs.digits)} set={n=>pref({digits:+n})} options={['0','1','2','3','4']}/>
   <p>Length fields and drawing dimensions use this precision in both mm and inches. Velodraft remembers it on this PC and keeps the full measurement for calculations. Workshop schedules and CAD files keep their marked units.</p>
   <p>Type a different unit in a length field, like 35 mm or 1 1/8". Shift + ↑ or ↓ changes a value by ten steps.</p>
   <AppearanceChoice/>
   <h3>Shop</h3>
   <label className="fieldLabel">Drawing title block<input className="field" value={prefs.print.stamp} maxLength={48} onChange={e=>pref({print:{...prefs.print,stamp:e.target.value}})}/></label>
   <Select label="Preferred paper" value={prefs.print.paper} set={paper=>pref({print:{...prefs.print,paper:paper as any}})} options={['Letter','A4','A3','Tabloid','Roll']}/>
   <div className="row" style={{flexWrap:'wrap'}}><Button icon={Printer} onClick={()=>v.setModal('printers')}>Printer profiles</Button><Button onClick={()=>v.setModal('dies')}>Bending dies</Button><Button onClick={()=>{v.setSub(v.id);v.setModal('rack')}}>Stock planner</Button><Button icon={Save} onClick={()=>v.setModal('workshop')}>Shop backups</Button><Button onClick={()=>{v.setSub('');v.setModal('sources')}}>Component references</Button></div>
   <h3>Personal settings</h3>
   <div className="row" style={{flexWrap:'wrap'}}><EditKeys/>
    <Button disabled={!prefs.componentLists?.recent?.length} onClick={()=>{pref({componentLists:{starred:prefs.componentLists?.starred??[],recent:[]}});v.say('Cleared recent components.','ok')}}>Clear recent components</Button>
   </div>
   <p>Use the star beside a preset to keep it at the top of the list. Open the component library for all favorites and recent parts.</p>
   <h3>Files on this PC</h3>
   <p>New projects, named templates, die settings and print preferences are local. Save keeps the previous file on this PC when replacing a project. Use Compare to view earlier revisions.</p>
   <div className="row"><Button icon={FolderOpen} onClick={()=>rpc('openFolder',{kind:'history'}).catch(v.problem)}>Previous versions</Button><Button icon={FolderOpen} onClick={()=>rpc('openFolder',{kind:'drafts'}).catch(v.problem)}>Drafts</Button></div>
   {prefs.templates.length>0&&<><h3>Saved templates</h3>{prefs.templates.map((item,i)=><div className="row" key={i}><span className="grow">{item.name}</span><IconButton title="Remove template" icon={Trash2} onClick={()=>pref({templates:prefs.templates.filter((_,j)=>j!==i)})}/></div>)}</>}
   <div className="row"><p className="grow">Velodraft {v.state.version} · Windows x64</p><Button onClick={()=>v.setModal('versions')}>What’s new</Button><Button icon={RefreshCcw} onClick={()=>v.setModal('updates')}>App updates</Button></div>
  </div>
 </ModalBox>
}
function Help(){
 const v=useV()
 return <ModalBox title="Working in Velodraft" foot={<><Button onClick={()=>{v.setSub('');v.setModal('sources')}}>References</Button><Button onClick={()=>v.setModal('versions')}>What’s new</Button><Button onClick={()=>v.setModal('updates')}>App updates</Button><Button onClick={()=>openFeedback('inbox')}>My feedback</Button><div className="grow"/><Button onClick={v.dismiss} kind="primary">Done</Button></>}>
  <div className="pad stack">
   <div className="toolTips"><EditKeys/><Button kind="subtle" icon={BookOpen} onClick={()=>v.setModal('finder')}>Find a page or tool · Ctrl+K</Button>{v.state.hasGuide&&<Button onClick={()=>rpc('guideBook').catch(v.problem)}>Framebuilder’s guide</Button>}</div>
    <h3>From design to drawing</h3>
   <p>Start a new bike, drag a drawing into the window or choose Open. The editable copy saves as .velo. Click a part in the side view to inspect it.</p>
   <p>Pick a measurement method in Geometry. Changing methods captures the current shape at full precision. Select a blue dimension to edit it, or turn on drag handles in Layers.</p>
   <p>Use Stays for tube shape, feed marks and bend rotations. In Notching, identify A and B before moving stock. Use the reference stripes on the clock, paper wrap and tracing collar.</p>
   <p>Compare your bike to an open-file reference or a snapshot. Changing a value recalculates the entire design, including the shop sheets.</p>
   <table className="table"><tbody>{[['Ctrl + N / O','New / open'],['Ctrl + S','Save'],['Ctrl + Shift + S','Save as a copy'],['Ctrl + B','Browse a design folder'],['Ctrl + Shift + K','Capture feedback or write a note'],['Ctrl + ,','Settings and shop backups'],['Ctrl + P','Export or preview PDF'],['Ctrl + Z / Y','Undo / redo'],['Ctrl + 0','Fit drawing'],['Keyboard shortcuts','View or change tool and page keys'],['Esc','Exit tool or close panel'],['Scroll / drag','Zoom / pan'],['Shift while dragging','0.1 mm increments']].map(([k,n])=><tr key={k}><td>{n}</td><td>{k}</td></tr>)}</tbody></table>
  </div>
 </ModalBox>
}
function Sources(){
 const v=useV()
 return <ModalBox title="Component references" foot={<Button onClick={v.dismiss} kind="primary">Done</Button>}>
 <div className="pad stack"><p>Open manufacturer references in your default browser. Presets describe geometry envelopes. Check the exact model, revision, tolerances and measured part before building.</p>
 {Object.entries(references).sort(([k],[q])=>Number(q===v.sub)-Number(k===v.sub)).map(([key,r])=><div key={key} className="sourceRow">
  <button className="textlink" onClick={()=>rpc('openReference',{key}).catch(v.problem)}>{r.title} <ExternalLink size={14}/></button>
  <p>{r.note}</p>
 </div>)}
 </div></ModalBox>
}
function AI(){
 const v=useV()
 return <ModalBox title="Share with AI" foot={<><Button onClick={()=>rpc('openFolder',{kind:'ai'}).catch(v.problem)} icon={FolderOpen}>AI projects</Button><div className="grow"/><Button onClick={v.dismiss} kind="primary">Done</Button></>}>
  <div className="pad stack">
    <div className="row"><h3 className="grow">Local MCP server</h3><Button icon={Bot} onClick={()=>v.setModal('connectAI')}>Connect your AI</Button></div>
    <Switch value={v.sharing} set={v.share} label="Share this design" sub={v.sharing?'Live until you stop sharing or close this file':'Turn on for this window only'}/>
    {v.sharing&&<Switch value={v.includeShop} set={v.shareShop} label="Include workshop settings" sub="Die names, test readings, defaults, feed settings and the active fixture. Die notes and other fixtures stay private."/>}
    <Hint>Sharing makes the current design, notes and settings available to a local Velodraft MCP client. Reference images and sketches stay in this window. Data a client reads may be sent to its AI service.</Hint>
    <h3>Try this in your AI app</h3>
    <p className="message">{v.sharing&&v.includeShop?'Use Velodraft to preview my chainstay dies on this frame. Check both sides, list the feed marks, and flag any clearance or jig problems.':'Use Velodraft to read the shared bike. Try a 5 mm shorter chainstay. Compare tire, crank and chainring clearance, then send the change for review.'}</p>
    <p>The local server edits a private copy. Proposals require review. Accepting an edit adds an undo step. Saving to disk is separate.</p>
    {v.proposal&&<Button icon={Bot} onClick={()=>v.setModal('proposal')}>Review pending changes</Button>}
    <p>To work with separate copies of your drawings, use the AI projects folder.</p>
    <div className="filedetail">{v.state.aiFolder}</div>
  </div>
 </ModalBox>
}
function ExitPrompt(){
 const v=useV(),close=v.modal==='close'
 const complete=async(action:'keep'|'save'|'discard')=>{
    if(action==='save'&&!await v.save())return
    if(close){
      if(action==='keep')await rpc('draft',{doc:v.doc,path:v.path})
      await rpc('prefs',{prefs:v.prefs});await rpc('quit',{keep:action==='keep'})
    }else v.proceed()
 }
 return <ModalBox title="Save your changes?" small x={false} foot={<><Button kind="quiet" onClick={v.dismiss}>Cancel</Button><div className="grow"/><Button kind="danger" onClick={()=>complete('discard').catch(v.problem)}>Discard</Button><Button kind="primary" onClick={()=>complete('save').catch(v.problem)}>Save</Button></>}>
 <div className="pad stack"><p>{v.doc.name} has unsaved changes.</p>{close&&<Button onClick={()=>complete('keep').catch(v.problem)}>Keep a recovery draft and close</Button>}</div>
 </ModalBox>
}
function Recovery(){
 const v=useV()
 return <ModalBox title="Recover a draft" foot={<Button kind="primary" onClick={v.dismiss}>Start fresh</Button>}>
  <div className="pad stack"><p>Unsaved work was found on this PC. Open it as a new copy or leave it here for later.</p>
   {(v.state.recover as (import('./bridge').FileResult&{savedAt:number,recovery:string})[])?.map((r,i)=>
    <div className="row" key={i}><div className="grow"><b>{r.doc.name}</b><p>{new Date(r.savedAt*1000).toLocaleString()}</p></div>
     <Button onClick={async()=>{await v.load(r,false);await rpc('draft',{doc:r.doc});await rpc('removeDraft',{key:r.recovery})}}>Open draft</Button>
    </div>)}
  </div>
 </ModalBox>
}
import {PhotoDialog} from './Photo'
import {LibraryDialog} from './Library'
import {WheelDialog} from './Wheels'
import {ExtraDialog} from './ExtraTubes'
import {MountDialog} from './Mounts'
import {DeriveStays} from './DeriveStays'
import {GearDialog} from './Gearing'
import {TravelDialog} from './Suspension'
import {BarDialog} from './BarFit'
import {DropperDialog} from './PostFit'
import {Limits} from './Limits'
import {Versions} from './Versions'
import {JointCheck} from './JointCheck'
import {FitStay} from './FitStay'
import {Export} from './Export'
import {BendRecovery} from './BendRecovery'
import {BendDialog} from './BendView'
import {Projects} from './Projects'
import {JigProfiles} from './JigProfiles'
import {Dies} from './DieLab'
import {Finder} from './Finder'
import {RailFit} from './RailFit'
import {Weights} from './Weights'
import {StemFit} from './StemFit'
export function Dialogs(){
 const v=useV(),offer=useStartupUpdate()
 switch(v.modal){
  case 'measure':case 'assemblies':case 'costs':case 'traveler':case 'weigh':return <BuildDesk/>
  case 'stemFit':return <StemFit/>
  case 'photo':return <PhotoDialog/>
  case 'library':return <LibraryDialog/>
  case 'wheel':return <WheelDialog/>
  case 'passes':return <PassOrder/>
  case 'slayer':return <SlayerDialog/>
  case 'reliefs':return <ReliefDialog/>
  case 'routes':return <FittingDialog/>
  case 'derive':return <DeriveStays/>
  case 'accessory':return <MountDialog accessory/>
  case 'bottle':return <MountDialog bottle/>
  case 'extraTubes':return <ExtraDialog/>
  case 'mounts':return <MountDialog/>
  case 'gears':return <GearDialog/>
  case 'drivePicker':return <DrivePicker/>
  case 'yokeClearance':return <YokeClearance/>
  case 'arms':return <ArmSetup/>
  case 'forks':return <ForkPicker/>
  case 'sag':return <TravelDialog/>
  case 'bars':return <BarDialog/>
  case 'post':return <DropperDialog/>
  case 'weights':return <Weights/>
  case 'limits':return <Limits/>
  case 'versions':return <Versions/>
  case 'pairReview':
  case 'jointFit':return <JointCheck/>
  case 'fitStay':return <FitStay/>
  case 'export':return <Export/>
  case 'recover-bends':return <BendRecovery/>
  case 'rehearse':return <BendDialog/>
  case 'projects':return <Projects key={v.sub}/>
  case 'jigs':return <JigProfiles/>
  case 'dies':return <Dies/>
  case 'new':return <NewBike/>
  case 'sections':return <SectionEditor key={v.sub}/>
  case 'finishPlan':return <FinishPlan/>
  case 'lengths':return <TubeLengths/>
  case 'proposal':return v.proposal?.tubeProfile&&checkedStock(v.proposal.tubeProfile)&&v.s.tubes[v.proposal.tubeProfile.tube]?<SectionEditor key={v.proposal.id} offer={v.proposal.tubeProfile}/>:v.proposal?.component?<ComponentReview key={v.proposal.id} part={v.proposal.component}/>:<Compare proposal/>
  case 'compare':return <Compare/>
  case 'cutChanges':return <Compare cuts/>
  case 'issues':return <Checks/>
  case 'close':case 'discard':return <ExitPrompt/>
  case 'name':return <ProjectDetails/>
  case 'flange':return <FlangeDialog/>
  case 'hardwareFit':return <HardwareFit/>
  case 'hardwarePoints':return <HardwarePoints/>
  case 'hardwareModels':return <ModelManager/>
  case 'floor':return <Floor/>
  case 'rides':return <Rides/>
  case 'slider':return <SliderDialog/>
  case 'printers':return <PrinterProfiles back={()=>v.setModal('settings')} cancel="Settings"/>
  case 'rack':return <StockPlanner/>
  case 'workshop':return <Workshop/>
  case 'settings':return <Preferences/>
  case 'shortcuts':return <WorkKeys/>
  case 'recovery':return <Recovery/>
  case 'rails':return <RailFit/>
  case 'finder':return <Finder/>
  case 'help':return <Help/>
  case 'share':return <AI/>
  case 'connectAI':return <ConnectAI/>
  case 'updates':return <Updates initial={offer}/>
  case 'sources':return <Sources/>
  default:return null
 }
}

