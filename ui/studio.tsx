import {createContext,useContext,useState,useEffect,useLayoutEffect,useCallback,useMemo,useRef} from 'react'
import {shortcuts,destinations,panels,keyPress,match} from './workKeys'
import {lists,presetKey,used} from './partFavorites'
import {rideScene,named,stored,type RideAction} from './riding'
import {solveDesign,rpc,errorText,FileResult} from './bridge'
import {firstPrefs,Doc,Prefs,G,Drawing,Scene,Solution,Patch,Page,Panel,Projection,ViewMode,NumberKey,Shop,Part,GuideOptions,ScheduleOpt,Layers,DimKey,Tube,Style} from './types'
import {startingFit,FitOptions} from './fitMath'
import {compact,compactU,displayDigits} from './math'
import {fileKey} from './bench'
export type Modal='cutChanges'|'yokeClearance'|'shortcuts'|'recover-bends'|'floor'|'rides'|'connectAI'|'updates'|'stemFit'|'sections'|'finishPlan'|'lengths'|'traveler'|'costs'|'assemblies'|'measure'|'weigh'|'weights'|'passes'|'pairReview'|'jointFit'|'versions'|'printers'|'rack'|'drivePicker'|'arms'|'forks'|'slayer'|'reliefs'|'routes'|'rails'|'finder'|'new'|'open'|'save'|'export'|'compare'|'name'|'issues'|'settings'|'workshop'|'slider'|'flange'|'hardwareFit'|'hardwarePoints'|'hardwareModels'|'share'|'proposal'|'help'|'close'|'discard'|'dies'|'rehearse'|'jigs'|'projects'|'sources'|'stock'|'components'|'print'|'recovery'|'photo'|'dimensions'|'library'|'clip'|'shop'|'mark'|'fitStay'|'post'|'bars'|'gears'|'mounts'|'extraTubes'|'accessory'|'bottle'|'derive'|'sag'|'wheel'|'limits'
type Message={text:string,kind:'ok'|'error'|'info'}
export type Boot={updated?:boolean,mcpPath?:string,hasGuide?:boolean,hasExamples?:boolean,exercises?:string[],collection?:boolean,recent:string[],prefs?:Partial<Prefs>,launch?:FileResult,error?:string,recover?:FileResult[],test?:boolean,diagnostic?:boolean,version:string,aiFolder:string}
export type Proposal={tubeProfile?:import('./SectionEditor').TubeOffer,component?:import('./customParts').CustomPart,id:string,window:string,note:string,token:string,doc:Doc}
export type Bundle={doc:Doc,s:Solution,path?:string,source?:string}
export const defaults=(p:Partial<Prefs>={}):Prefs=>({...firstPrefs,...p,digits:displayDigits(p.digits),shop:{...firstPrefs.shop,...p.shop,jig:{...firstPrefs.shop.jig,...p.shop?.jig},schedule:{...firstPrefs.shop.schedule,...p.shop?.schedule},guide:{...firstPrefs.shop.guide,...p.shop?.guide}},layers:{...firstPrefs.layers,...p.layers},print:{...firstPrefs.print,...p.print}})
export function useStudio(state:Boot,first:Bundle){
 const [data,setData]=useState(first),[prefs,updatePrefs]=useState<Prefs>(()=>defaults(state.prefs))
 const assemblyView=useRef<(import('./scene/assembly').Show&{framed:boolean})|undefined>(undefined)
 const bagReturn=useRef<Page>('Design')
 const [bagDirty,setBagDirty]=useState(false)
 const bagExit=useRef<((event:'close'|'drop'|'leave'|'save',resume?:()=>void)=>boolean)|undefined>(undefined)
 // Frame Bags owns a local layout until it is applied. Hold a navigation
 // intent so an open panel, local attachments or staged bosses cannot be lost.
 const pendingVisit=useRef(0)
 const guard=(job:()=>void)=>{pendingVisit.current++;if(!bagExit.current?.('leave',job))job()}
 const ref=useRef(data),saved=useRef(first.doc),before=useRef<Scene[]>([]),after=useRef<Scene[]>([]),queue=useRef(Promise.resolve())
 const [page,setPage]=useState<Page>('Design'),[panel,setPanel]=useState<Panel>('Geometry'),[topic,setTopic]=useState('Cockpit')
 const [id,setId]=useState('tt'),[stay,setStay]=useState('cs'),[notch,setNotch]=useState('tt'),[end,setEnd]=useState<'A'|'B'>('A')
 const [model,setModel]=useState<ViewMode>('bike'),[view,setView]=useState<Projection>('side'),[focus,setFocus]=useState<NumberKey>()
 const [modal,setModal]=useState<Modal>(),[message,setMessage]=useState<Message>(),[failure,setFailure]=useState('')
 const [busy,setBusy]=useState(''),[snapshot,setSnapshot]=useState<(Scene&{reference?:string})>(),[ghost,setGhost]=useState(false)
 const [parts,setParts]=useState<Part[]>([]),[recent,setRecent]=useState<string[]>(state.recent??[])
 const [collapsed,setCollapsed]=useState(false),[zoomReset,reset]=useState(0)
 const [compareRide,setCompareRide]=useState(''),[rideRef,loadRideRef]=useState<Scene>()
 const [riding,setRiding]=useState<FitOptions>(startingFit)
 const fitPrefs=(partial:Partial<FitOptions>)=>setRiding(q=>({...q,...partial}))
 const [playing,play]=useState(false),[tool,setTool]=useState('select'),[angle,setAngle]=useState<number>()
 const [includeShop,shareShop]=useState(false)
 const [sharing,share]=useState(false),[proposal,setProposal]=useState<Proposal>(),[shareKey,setShareKey]=useState('')
 const [sub,setSub]=useState<string>('Frame'),[hover,setHover]=useState(''),[version,tick]=useState(0)
 const [loaded,setLoaded]=useState<import('./linkage/model').Pose>()
 const sim=loaded??(data.doc.design.linkage?'unloaded':'sagged')
 const setSim=(pose:import('./linkage/model').Pose)=>setLoaded(pose)
 useEffect(()=>{setLoaded(undefined)},[!!data.doc.design.linkage])
 const [probe,setProbe]=useState<{cs?:number,ss?:number}>({})
 const [gapSelection,selectGap]=useState('')
 const [refPoint,setRefPoint]=useState('bb')
 const later=useRef<(()=>void)|null>(null)
 const {doc,s,path}=data,g=doc.design.g,m=s.m,p=s.p
 const dirty=doc!==saved.current
 const bikeOnly=doc.design.loadout==='bike'
 const layer=useMemo(()=>bikeOnly?{...prefs.layers,bags:false,bottles:false}:prefs.layers,[prefs.layers,bikeOnly])
 const say=useCallback((text:string,kind:Message['kind']='info')=>{setMessage({text,kind})},[])
 const problem=useCallback((e:unknown)=>say(errorText(e),'error'),[say])
 const pref=useCallback((v:Partial<Prefs>)=>updatePrefs(prev=>({...prev,...v})),[])
 const setShop=useCallback((v:Partial<Shop>)=>updatePrefs(prev=>({...prev,shop:{...prev.shop,...v}})),[])
 const layers=useCallback((v:Partial<Layers>)=>{
   if(bikeOnly&&(v.bottles||v.bags))say('Bike only is active. Choose Empty or Packed in Components → Cargo to show your gear.')
   updatePrefs(prev=>({...prev,layers:{...prev.layers,...v}}))
 },[bikeOnly,say])
 const fit=useCallback(()=>reset(n=>n+1),[])
 const set=(now:Bundle)=>{
   if(now.doc!==ref.current.doc) setMessage(m=>m?.kind==='ok'&&m.text.startsWith('Saved ')?undefined:m)
   ref.current=now;setData(now);setFailure('');setShareKey('');tick(n=>n+1)}
 // Apply user intents in input order even when a solve is in flight.
 const serial=<T,>(job:()=>T|Promise<T>)=>{
    const result=queue.current.then(job)
    queue.current=result.then(()=>{},()=>{})
    return result
 }
 const action=(job:()=>Promise<void>|void)=>serial(job).catch(e=>{
    setFailure(errorText(e));tick(n=>n+1);problem(e)
 })
 const commit=(next:Scene,record=true)=>{
    if(record){before.current=[...before.current.slice(-79),{doc:ref.current.doc,s:ref.current.s}];after.current=[]}
    set({...ref.current,...next})
 }
 const draw=(changes:Partial<Drawing>,record=true)=>action(()=>{
    const {doc,s}=ref.current
    commit({doc:{...doc,drawing:{...doc.drawing,...changes}},s},record)
 })
 const evaluate=async(doc:Doc,record=true)=>{
    const s=await solveDesign(doc)
    commit({doc,s},record)
 }
 const accept=(next:Scene|{doc:Doc,s?:undefined},record=true,expected?:Doc,reviewed=false)=>serial(async()=>{
    const current=ref.current.doc
    if(expected&&expected!==current)throw Error('The bike changed. Review the updated preview.')
    if(reviewed)for(const slot of ['dropout','yoke'] as const){
      if(!current.drawing.models?.some(m=>m.mount===slot))continue
      const before=current.hardware.choices,after=next.doc.hardware.choices
      if(before?.[slot]!==after?.[slot]||slot==='dropout'&&before?.insert!==after?.insert)
        throw Error('Remove the placed '+slot+' model before replacing this part.')
    }
    if(current.setups?.locked){
      const safe=await rpc<Doc>('ride_setup',{doc:current,action:'adopt',next:next.doc,reviewed})
      await evaluate(safe,record)
    }else if(next.s)commit({doc:next.doc,s:next.s},record)
    else await evaluate(next.doc,record)
    return true
 }).catch(e=>{setFailure(errorText(e));problem(e);tick(n=>n+1);return false})
 // A setup reference follows the shared frame, including changes after an
 // unlock. It never replaces a pinned or external revision snapshot.
 const overlay=(name:string)=>{
   if(name){setGhost(false);setView('side')}
   setCompareRide(name)
   if(!name||name!==compareRide)loadRideRef(undefined)
 }
 useEffect(()=>{
   if(!compareRide)return
   if(ghost||!stored(doc).some(q=>q.name===compareRide)){overlay('');return}
   let live=true
   const timer=setTimeout(()=>rideScene(doc,'switch',compareRide).then(value=>{
      if(live)loadRideRef(value)
   }).catch(e=>{if(live){overlay('');problem(e)}}),75)
   return()=>{live=false;clearTimeout(timer)}
 },[doc,compareRide,ghost])
 const ride=(op:RideAction,name?:string,changes?:Patch,expected?:Doc)=>serial(async()=>{
   const current=ref.current
   if(expected&&current.doc!==expected)throw Error('The bike changed. Check this setup again.')
   const next=await rideScene(current.doc,op,name,changes)
   commit(next)
   if(op==='duplicate'||op==='switch'&&compareRide){
     const old=named(current.doc)
     if(op==='duplicate'||name===compareRide){
       overlay(old)
       loadRideRef({doc:current.doc,s:current.s})
     }
   }else if(op==='remove'&&compareRide===name)overlay('')
   return true
 }).catch(e=>{setFailure(errorText(e));problem(e);tick(n=>n+1);return false})
 const tryPatch=(values:Patch,record=true,expected?:Doc,local?:Partial<Drawing>)=>serial(async()=>{
   const previous=ref.current.doc
   if(expected&&previous!==expected)throw Error('The drawing changed. Check the proposal again before applying it.')
   let next:Doc
   if(previous.setups?.locked||values.framePart||values.g&&(previous.design.hoods?.length||previous.design.stayJoints?.length)||values.forkBuild!==undefined||values.linkage!==undefined||(previous.design.linkage||previous.design.forkBuild)&&values.g||values.weights||values.loadout||values.choices||values.hoods||values.stayJoints||values.reliefs||values.cables||values.routes||values.mounts||values.bags||values.extraTubes||values.tubes||values.g&&Object.keys(values.g).some(k=>k.endsWith('Mode')||k==='asymmetric'||k.toLowerCase().includes('yoke')||['ring','ring2','ring3','stem','stemAngle','stemReach','stemStack'].includes(k))){
     next=await rpc<Doc>('update',{doc:previous,patch:values})
   }else{
    const {g,style,...rest}=values
    next={...previous,...rest,design:{...previous.design,g:{...previous.design.g,...g}},style:{...previous.style,...style}}
   }
   if(local)next={...next,drawing:{...next.drawing,...local}}
   if(values.framePart||values.forkBuild!==undefined||values.linkage!==undefined||values.weights||values.loadout||values.g||values.hoods||values.stayJoints||values.reliefs||values.cables||values.routes||values.mounts||values.bags||values.extraTubes||values.tubes||values.choices)await evaluate(next,record)
   else commit({doc:next,s:ref.current.s},record)
   const prior=previous.design,now=next.design,g=now.g
   if(prior.g.yoke&&g.yoke&&!now.linkage&&prior.tubes.bb.h!==now.tubes.bb.h){
     const read=(n:number)=>compactU(n,prefs.unit,prefs.unit==='mm'?3:4)
     const f=(n:number)=>(n>0?'+':'')+read(n)
     const offsets=f(g.yokeOffset)+(g.yokeSplit&&!g.yokeDs&&g.yokeOffset!==g.leftYokeOffset?' / '+f(g.leftYokeOffset):'')
     say('BB Ø'+read(now.tubes.bb.h)+' '+prefs.unit+' · Yoke F '+offsets+' '+prefs.unit+' · Check the BB fit.')
   }
   const applied=values.choices
   if(applied)updatePrefs(prev=>{
      let componentLists=lists(prev)
      for(const [category,id] of Object.entries(applied)){
        if(id)componentLists=used(componentLists,presetKey(category as keyof typeof applied,id))
      }
      return {...prev,componentLists}
   })
   return true
 }).catch(e=>{setFailure(errorText(e));problem(e);tick(n=>n+1);return false})
 const patch=(...args:Parameters<typeof tryPatch>)=>tryPatch(...args).then(()=>{})
 const geo=(v:Partial<G>,record=true)=>patch({g:v},record)
 const tube=(key:string,v:Partial<Tube>)=>patch({tubes:{[key.endsWith('L')&&(key.startsWith('f')||!g.asymmetric)?key.slice(0,2):key]:v}})
 const paint=(v:Partial<Style>,record=true)=>patch({style:v},record)
 const undo=()=>action(()=>{const prev=before.current.pop();if(!prev)return;after.current.push(ref.current);set({...ref.current,doc:prev.doc,s:prev.s})})
 const redo=()=>action(()=>{const next=after.current.pop();if(!next)return;before.current.push(ref.current);set({...ref.current,doc:next.doc,s:next.s})})
 const switchPage=(where:Page)=>{
    if(where==='Frame Bags'&&page!=='Frame Bags')bagReturn.current=page
    if(ref.current.doc.design.linkage&&(where==='Stays'||where==='Clearance'||where==='Suspension')){
       setSub(where==='Clearance'?'suspension-sweep':'suspension-layout')
       where='Suspension'
    }
    setPage(where);setModal(undefined);setTool('select');play(false);setAngle(undefined);fit()
    if(where==='Fit'){setPanel('Fit');setLoaded(undefined);setModel('bike');setView('side');setCollapsed(false)}
    else if(where==='Design'&&panel==='Fit')setPanel('Geometry')
 }
 const finishBags=()=>{
    bagExit.current=undefined;switchPage(bagReturn.current)
    if(bagReturn.current==='Design')requestAnimationFrame(()=>{
       if(document.activeElement===document.body)document.getElementById('design-svg')?.focus({preventScroll:true})
    })
 }
 const go=(where:Page)=>{
    if(where!=='Frame Bags')return guard(()=>switchPage(where))
    if(page===where){setModal(undefined);return}
    // Finish any dimension edit before the bag workspace pins its source
    // document. A later navigation still wins while the solver is busy.
    flushField()
    const token=++pendingVisit.current
    void action(()=>{if(token===pendingVisit.current)switchPage(where)})
 }
 const inspect=(which:Panel)=>guard(()=>{if(page!=='Design')switchPage('Design');if(which==='Finish')setView('side');if(which==='Drawing'){setLoaded(undefined);setView('side')}setPanel(which);setCollapsed(false);setTool('select')})
 const pick=(part:string)=>{
    if(ref.current.doc.design.forkBuild&&['fork','fb','fbL','fs','fc','fcL'].includes(part)){go('Fork builder');return}
    if(part==='dropout'){inspect('Dropouts');return}
    if(part==='linkage'){go('Suspension');return}
    if(part==='rear'||part==='front'){inspect('Wheels');setTopic(part==='front'?'Front':'Rear')}
    else if(['drive','bar','post','dropout','fork'].includes(part)){
      inspect('Parts');setTopic(({drive:'Drivetrain',bar:'Cockpit',post:'Seatpost',dropout:'Dropouts',fork:'Fork'} as Record<string,string>)[part])
    }else if(['ss','cs','ssL','csL'].includes(part)){setStay(part);go('Stays')}
    else if(part){setId(part);inspect('Tubes')}
 }
 const addRecent=(file?:string)=>{if(file)setRecent(prev=>[file,...prev.filter(k=>k!==file)].slice(0,12))}
 const load=(file:FileResult,markSaved=true)=>serial(async()=>{
    const s=await solveDesign(file.doc)
    before.current=[];after.current=[];saved.current=markSaved?file.doc:first.doc
    set({...file,s});overlay('');setGhost(false);setSnapshot(undefined);go('Design');setPanel('Geometry');setCollapsed(false)
    setView('side');setModel('bike');setId('tt');setNotch('tt');setEnd('A');selectGap('');setProbe({});setStay('cs');setLoaded(undefined);setFocus(undefined)
    share(false);setProposal(undefined);setTool('select')
    addRecent(file.path||file.source)
    if(file.source)say(file.source.toLowerCase().endsWith('.velo')?'Opened a working copy. Save it under your own name.':'Imported a copy. Save as .velo to keep your original intact.','ok')
 })
 const confirm=(job:()=>void)=>action(()=>{if(ref.current.doc===saved.current){job();return}later.current=job;setModal('discard')})
 const proceed=()=>{const job=later.current;later.current=null;setModal(undefined);job?.()}
 const open=async(target?:string,compare=false,check=false):Promise<void>=>{
   if(bagExit.current?.('leave',()=>void open(target,compare,check)))return
   try{
    const file=await rpc<FileResult|null>('open',{target})
    if(!file)return
    if(compare){
     const s=await solveDesign(file.doc)
     setSnapshot({doc:file.doc,s,reference:file.path||file.source});addRecent(file.source||file.path);setGhost(true);setModal(modal==='cutChanges'?'cutChanges':'compare')
    }else confirm(()=>void load(file).then(()=>{if(check)setModal('issues')}).catch(problem))
   }catch(e){problem(e)}
 }
 const flushField=()=>{
   if(document.activeElement instanceof HTMLInputElement||document.activeElement instanceof HTMLTextAreaElement)document.activeElement.blur()
 }
 const save=(as=false):Promise<boolean>=>{
   if(bagExit.current?.('save',()=>void save(as)))return Promise.resolve(false)
   flushField()
   return serial(async()=>{
    try{
     const now=ref.current
     const result=await rpc<string|null>('save',{path:as?'':now.path,doc:now.doc})
     if(!result)return false
     // Keep a draft estimate attached when a new design gets its first
     // filename. Saving a copy never replaces another project's records.
     if(!now.path)updatePrefs(p=>{
       const drafts=p.book?.drafts
       if(!p.book||!drafts?.length)return p
       const was=fileKey(now.doc),next=fileKey(now.doc,result)
       if(drafts.some(r=>r.project===next)||!drafts.some(r=>r.project===was))return p
       return {...p,book:{...p.book,drafts:drafts.map(r=>r.project===was?{...r,project:next}:r)}}
     })
     saved.current=now.doc
     set({...now,path:result,source:undefined});addRecent(result);say('Saved '+now.doc.name,'ok')
     return true
    }catch(e){problem(e);return false}
   })
 }
 const launch=(file:FileResult)=>confirm(()=>void load(file).catch(problem))
 const dismiss=()=>{setModal(undefined);setFocus(undefined)}
 const restarting=useRef(false)
 const installUpdate=(version:string)=>{
   flushField()
   if(restarting.current)return Promise.reject(Error('Already restarting.'))
   restarting.current=true
   return serial(async()=>{
     const now=ref.current
     if(now.doc!==saved.current)throw Error('Save your bike before restarting.')
     await rpc('prefs',{prefs})
     await rpc('updateInstall',{version,path:now.path||''})
   }).catch(e=>{restarting.current=false;throw e})
 }
 const close=()=>{
   if(restarting.current)return
   flushField()
   serial(async()=>{
     if(ref.current.doc!==saved.current){setModal('close');return}
     await rpc('prefs',{prefs});await rpc('quit')
   }).catch(problem)
 }
 const showModal=(name?:Modal)=>{
   if(name==='export'&&page==='Tandem'){setModal(undefined);setSub('tandem-output');return}
   if(doc.design.linkage&&name&&['sag','limits','derive','fitStay','slayer','flange','hardwareFit','hardwarePoints','hardwareModels','pairReview','jointFit','slider','reliefs'].includes(name)){go('Suspension');return}
   if(name==='flange'&&doc.design.stayJoints?.some(j=>j.end==='A')){setEnd('A');setModal('hardwareFit');return}
   if(name&&!modal)guard(()=>setModal(name))
   else setModal(name)
 }
 const pin=()=>action(()=>{const {doc,s}=ref.current;setSnapshot({doc,s});setGhost(true);say('Captured this design for comparison','ok')})
 const removeProposal=async()=>{if(proposal)await rpc('resolve',{id:proposal.id});setProposal(undefined);dismiss()}
 useEffect(()=>{if(message){let t=setTimeout(()=>setMessage(undefined),message.kind==='error'?6000:3250);return()=>clearTimeout(t)}},[message])
 useEffect(()=>{rpc<Part[]>('library').then(setParts).catch(problem);if(state.error)problem(state.error);else if(state.updated)say('Updated to Velodraft '+state.version+'. Restart your AI app to refresh its tools.','ok');if(state.recover?.length&&!state.launch)setModal('recovery');else if(state.collection)setModal('projects')},[])
 useEffect(()=>{
    const t=setTimeout(()=>rpc('prefs',{prefs}).catch(problem),420);return()=>clearTimeout(t)
 },[prefs])
 useEffect(()=>{
    const t=setTimeout(()=>rpc('draft',{doc:dirty?doc:null,path}).catch(problem),680);return()=>clearTimeout(t)
 },[doc,path,dirty])
 useEffect(()=>{
    rpc('title',{name:doc.name,dirty}).catch(problem)
 },[doc.name,dirty])
 useEffect(()=>{
    if(!sharing){shareShop(false);setShareKey('');setProposal(undefined);rpc('shareOff').catch(problem);return}
    let active=true
    setShareKey('')
    rpc<{token:string}>('share',{doc,shop:includeShop?prefs.shop:null}).then(v=>{if(active)setShareKey(v.token)}).catch(e=>{if(active){share(false);problem(e)}})
    let timer=setInterval(()=>rpc<Proposal|null>('poll').then(v=>{if(v&&active)setProposal(prev=>prev?.id===v.id?prev:v)}).catch(problem),2600)
    return()=>{active=false;clearInterval(timer)}
 },[doc,sharing,version,includeShop,includeShop?prefs.shop:null])
 // Switch shortcuts in the same commit as the visible dialog. A save
 // immediately after Apply must see the new document and closed dialog.
 useLayoutEffect(()=>{
   const key=(e:KeyboardEvent)=>{
    if(restarting.current){e.preventDefault();return}
    if(document.querySelector('dialog[open]'))return
    const editing=(e.target as Element)?.matches('input,textarea,select,[contenteditable=true]')
    if(e.key==='Escape'){
      if(page==='Frame Bags'&&!modal)return
      if(!['discard','close','recovery'].includes(modal||''))dismiss()
      setTool('select');setFailure('');play(false);setAngle(undefined);return
    }
    if(e.ctrlKey||e.metaKey){
      if(e.key.toLowerCase()==='s'&&!modal){e.preventDefault();save(e.shiftKey);return}
      if(editing||modal)return
      const commands:Record<string,()=>void>={k:()=>showModal('finder'),z:e.shiftKey?redo:undo,y:redo,n:()=>showModal('new'),b:()=>showModal('projects'),o:()=>open(),p:()=>{if(!e.shiftKey&&page==='Frame Bags')setSub('bag-export');else{setSub(e.shiftKey?'Pack':page);showModal('export')}},'0':fit,',':()=>showModal('settings')}
      if(commands[e.key.toLowerCase()]){e.preventDefault();commands[e.key.toLowerCase()]()}
    }else if(!modal&&!editing&&!e.defaultPrevented&&!e.repeat&&!e.isComposing&&!e.altKey){
      if(e.key==='?'){showModal('help');return}
      const command=match(shortcuts(prefs.shortcuts),keyPress(e))
      if(!command)return
      e.preventDefault()
      if(command in destinations){go(destinations[command as keyof typeof destinations]);return}
      if(command in panels){inspect(panels[command as keyof typeof panels]);return}
      if(command==='zoom')fit()
      if(command==='dims')layers({dims:!layer.dims})
      if(command==='grid')layers({grid:!layer.grid})
      if(command==='measure'){setLoaded(undefined);layers({annotations:true});setTool('length')}
      if(command==='pan')setTool('pan')
      if(command==='spatial'&&page==='Design'){setTool('select');setView(view==='spatial'?'side':'spatial')}
    }
   }
   const closeWindow=()=>{if(!bagExit.current?.('close'))close()}
   const dropped=(e:Event)=>{
     if(restarting.current)return
     const data=(e as CustomEvent).detail
     if(data.error){problem(data.error);return}
     if(bagExit.current?.('drop'))return
     if(data.collection){setSub('projects-'+data.id);setModal('projects')}else launch(data)
   }
   window.addEventListener('keydown',key);window.addEventListener('vd:close',closeWindow);window.addEventListener('vd:drop',dropped)
   return()=>{window.removeEventListener('keydown',key);window.removeEventListener('vd:close',closeWindow);window.removeEventListener('vd:drop',dropped)}
 })
 return {state,version,data,doc,g,s,p,m,path,dirty,prefs,pref,setShop,layer,layers,page,go,panel,inspect,topic,setTopic,id,setId,stay,setStay,notch,setNotch,end,setEnd,
 model,setModel,view,setView,assemblyView,bagExit,bagDirty,setBagDirty,finishBags,leaveFor:guard,focus,setFocus,modal,setModal:showModal,message,say,problem,failure,setFailure,busy,setBusy,parts,recent,collapsed,setCollapsed,zoomReset,fit,
 ride,overlay,rideRef,compareRide,savedVersion:saved.current,previousEdit:before.current.at(-1),snapshot,previewSaved:(expected:Doc,saved:Scene,reference:string)=>action(()=>{if(ref.current.doc!==expected)throw Error('The drawing changed. Select the reference again.');setSnapshot({...saved,reference});setGhost(true)}),ghost,setGhost,riding,fitPrefs,playing,play,tool,setTool,angle,setAngle,sharing,share,includeShop,shareShop,proposal,shareKey,removeProposal,sub,setSub,hover,setHover,sim,setSim,probe,setProbe,refPoint,setRefPoint,gapSelection,selectGap,
 draw,undo,redo,canUndo:!!before.current.length,canRedo:!!after.current.length,patch,tryPatch,geo,tube,paint,commit:accept,evaluate:(next:Doc,record=true)=>accept({doc:next},record),pick,load,launch,open,save,installUpdate,dismiss,proceed,close,pin,confirm}
}
export type Studio=ReturnType<typeof useStudio>
export const Ctx=createContext<Studio|null>(null)
export const useV=()=>useContext(Ctx)!

