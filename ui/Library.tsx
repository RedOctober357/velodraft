import React,{useState,useEffect,useMemo} from 'react'
import {lists,mark,rowKey,used} from './partFavorites'
import {Star,History,Search,ChevronRight,ChevronDown,BookOpen,BookmarkPlus,Trash2,Check,CircleDot,Box,Boxes,Save,FolderOpen,ArrowRight,Plus,ArrowUpRight,Archive,ClipboardCheck,Undo2,Eye,FilePlus2,SlidersHorizontal,Settings2} from 'lucide-react'
import {modelSet,keepModels,saveParts,transferPart,modelDelta} from './hardwareShelf'
import {Switch,Button,IconButton,ModalBox,Hint,Stat,Metric,Section,Segment,Select,nameDim} from './Controls'
import {Doc,Prefs,Scene,Solution,G,Patch,Part,references,profile,tubeLabel} from './types'
import {useV} from './studio'
import {fmt,compact,signed,fmtU} from './math'
import {partGroups,collectPart,CustomGroup,LibraryRow,libraryRows,plain,matchLibrary,builtIn} from './presets'
import {selectedPart,titles,Family} from './partData'
import {inputDiff,metricsList,metricUnit} from './Dialogs'
import {applyComponent,customTitle} from './customParts'
import {ComponentInfo} from './ComponentReview'
import {MiniBike} from './Canvas'
import {solveDesign,rpc,errorText} from './bridge'

const partHint:Partial<Record<CustomGroup,string>>={
 'Cable layout':'Includes sketch points, run settings and all physical guides, ports and individual bosses. Recheck attachments on the new frame.',
 'Headset':'Also stores your head tube profile.',Shell:'Includes shell diameter and wall thickness.',
 'Main tubes':'Includes all four front triangle profiles, stock, tapers and bends. Frame angles and lengths stay with the bike.',
 'Stay set':'Includes bends, offsets, yoke and stay connections. Check both planes when changing axle or tire dimensions.',
 'Fit coordinates':'Restores saddle and bar X + Y from the BB. This sets both frame constraints and may change the seat angle, reach and stack.',
 'Dropout pair':'Saves axle settings, stay references and hood, plug or socket dimensions. Hub spacing and tubes stay with the destination. Recheck each end.',
 'Chainstay yoke':'Saves mounting positions and both yoke ends. Confirm the hardware and tube fit on the next bike.'
}
const forkHint='Includes the blade and steerer stock, dies, fork length, offset, axle, hub spacing and race seat. The steerer cut follows the receiving bike’s headset, stem and spacers.'
export function SaveCustom({single}:{single?:CustomGroup}){
 const v=useV(),{doc,prefs,m}=v
 const [group,select]=useState<CustomGroup>(single||'Crankset'),[name,edit]=useState(''),[confirm,ask]=useState(false)
 const key=name.trim()
 const existing=prefs.parts.find(p=>p.category===group&&p.name===key)
 const [embed,store]=useState(false),[busy,lock]=useState(false)
 const shapes=modelSet(doc,group)
 const save=async()=>{
  if(!key||busy)return
  if(existing&&!confirm){ask(true);return}
  const patch=collectPart(doc,group,m)
  lock(true)
  try{
    const reference=embed?await keepModels(shapes):undefined
    await saveParts(prefs,[{category:group,name:key,patch,reference},...prefs.parts.filter(p=>p!==existing)],v.pref,existing?.reference)
    v.say('Saved “'+key+'” on this PC.','ok')
    edit('');ask(false);store(false)
  }catch(e){v.problem(e)}finally{lock(false)}
 }
 return <>
  {!single&&<Select label="Save current" value={group} set={n=>{select(n as CustomGroup);ask(false);store(false)}} options={partGroups}/>}
  <label className="fitname"><span>Preset name</span><input value={name} onChange={e=>{edit(e.target.value);ask(false)}} maxLength={110} placeholder="Name your setup"/></label>
  {group==='Fork'&&doc.design.forkBuild&&<Hint>{forkHint}</Hint>}
  {partHint[group]&&<Hint>{partHint[group]}</Hint>}
  {!!shapes.length&&<Switch label="Store model with preset" value={embed} set={b=>{store(b);ask(false)}} sub="Keep a local copy of the visible and hidden reference geometry for this part."/>}
  {existing?.reference&&confirm&&<Hint warning>Replacing this preset removes its old library model. Saved bikes keep their copies.</Hint>}
  <Button onClick={save} disabled={!key||busy} icon={BookmarkPlus}>{existing?confirm?'Confirm replacement':'Update preset':'Save preset'}</Button>
 </>
}
export function Library(){
 const v=useV(),{parts,doc,prefs}=v
 const shelf=lists(prefs),items=libraryRows(parts,prefs)
 const show=(filter='')=>{v.setSub(filter);v.setModal('library')}
 return <>
  <Section name="Parts & bikes">
   <Button kind="primary" icon={Search} onClick={()=>show()}>Browse library</Button>
   <div className="librarycounts">
    <button onClick={()=>show('starred')}><Star size={15}/>Favorites <b>{items.filter(q=>shelf.starred.includes(rowKey(q))).length}</b><ChevronRight size={14}/></button>
    <button onClick={()=>show('recent')}><History size={15}/>Recent parts <b>{items.filter(q=>shelf.recent.includes(rowKey(q))).length}</b><ChevronRight size={14}/></button>
    <button onClick={()=>show('catalog')}><Box size={15}/>Built-in <b>{builtIn.length}</b><ChevronRight size={14}/></button>
    <button onClick={()=>show('custom')}><BookmarkPlus size={15}/>My library <b>{prefs.parts.length+prefs.templates.length}</b><ChevronRight size={14}/></button>
    <button onClick={()=>show('installed')}><Boxes size={15}/>Local components <b>{parts.length}</b><ChevronRight size={14}/></button>
   </div>
   <Hint>Review dimensions and changes before applying a part. A complete bike opens in a new copy.</Hint>
  </Section>
  <Section name="My presets"><SaveCustom/></Section>
  <Section name="Bike templates">
   <Button icon={BookmarkPlus} onClick={()=>v.setModal('name')}>Save this bike as template</Button>
   <Button icon={FilePlus2} onClick={()=>v.setModal('new')}>Start from a template</Button>
  </Section>
  <Section name="Current parts" open={false}>
   {(Object.keys(titles) as Family[]).map(k=>{
    const item=selectedPart(doc,k)
    return <button className="fittedPart" key={k} onClick={()=>show('cat/'+titles[k])}><span>{titles[k]}</span><b>{customTitle(doc,k)||item.label}</b><ChevronRight size={14}/></button>
   })}
   {Object.entries(doc.hardware.installed||{}).map(([category,value])=><div className="fittedPart" key={category}><span>{category}</span><b>{value}</b></div>)}
  </Section>
 </>
}
const sourceName={installed:'Local components',custom:'My library',catalog:'Built-in',template:'My library'}
function nameEdit(key:string){
 return key.replace(/^g · /,'').replaceAll(' · ', ' / ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase())
}
export function LibraryDialog(){
 const v=useV(),{sub,prefs,parts,doc}=v
 const [source,filter]=useState(sub==='forkPresets'?'custom':sub.startsWith('cat/')?'catalog':sub||'all'),[category,group]=useState(sub==='forkPresets'?'Fork':sub.startsWith('cat/')?sub.slice(4):'all')
 const [term,query]=useState(''),[key,pick]=useState(''),[show,tab]=useState('inputs'),[confirm,ask]=useState('')
 const [proposed,propose]=useState<Scene>(),[error,fail]=useState(''),[resolved,accept]=useState('')
 const [withModel,include]=useState('')
 const all=useMemo(()=>libraryRows(parts,prefs),[parts,prefs.parts,prefs.templates])
 const shelf=useMemo(()=>lists(prefs),[prefs.componentLists])
 const subset=useMemo(()=>{
   if(source==='starred'||source==='recent'){
     const ids=shelf[source]
     return all.filter(q=>ids.includes(rowKey(q))).sort((a,b)=>ids.indexOf(rowKey(a))-ids.indexOf(rowKey(b)))
   }
   return all.filter(q=>source==='all'||source===q.type||source==='custom'&&q.type==='template')
 },[all,source,shelf])
 const groups=Array.from(new Set(subset.map(p=>p.category))).sort()
 const results=useMemo(()=>{
   const tokens=term.trim().split(/\s+/).map(plain)
   return subset.filter(q=>(category==='all'||q.category===category)&&matchLibrary(q,tokens))
 },[category,subset,term])
 const selected=results.find(q=>q.key===key)||results[0]
 const activeId=selected&&rowKey(selected),pinned=!!activeId&&shelf.starred.includes(activeId)
 const embed=!!selected?.reference&&withModel===selected.key
 const trialKey=selected?.key+(embed?'/3d':'/params')
 const ready=!!selected&&trialKey===resolved
 const bike=!!(selected?.doc||selected?.starter||selected?.part?.category==='BIKE')
 const removable=selected&&(selected.type==='template'||selected.type==='custom')
 useEffect(()=>{
   let live=true
   fail('');accept('');propose(undefined);ask('')
   if(!selected)return
   const timer=setTimeout(async()=>{
    try{
     const item=selected
     let next:Doc
     if(item.doc)next=await rpc<Doc>('read',{text:JSON.stringify(item.doc),name:item.label})
     else if(item.starter)next=await rpc<Doc>('new',{bike:item.starter,name:item.label})
     else if(item.part)next=await rpc<Doc>('component',{doc,category:item.part.category,file:item.part.file})
     else if(item.component)next=await applyComponent(doc,item.component,rpc)
     else next=await transferPart(doc,item.category,item.patch,embed?item.reference:undefined)
     if(!live)return
     const s=await solveDesign(next)
     if(live){propose({doc:next,s});accept(trialKey)}
    }catch(e){if(live)fail(errorText(e))}
   },55)
   return()=>{live=false;clearTimeout(timer)}
 },[selected,doc,trialKey])
 const changes=useMemo(()=>proposed&&ready?[...inputDiff(doc,proposed.doc),...modelDelta(doc,proposed.doc)]:[],[proposed,doc,ready])
 const metrics=useMemo(()=>proposed?Object.keys(metricsList).filter(k=>Number.isFinite(v.m[k])&&Number.isFinite(proposed.s.m[k])&&Math.abs(proposed.s.m[k]-v.m[k])>=.005):[],[proposed,v.s])
 const apply=async()=>{
   if(!ready||!proposed)return
   if(bike){
    const copy={...proposed.doc,name:selected.label+' copy'}
    v.dismiss();v.confirm(()=>void v.load({path:'',doc:copy},false).catch(v.problem))
   }else if(await v.commit(proposed,true,doc)){v.pref({componentLists:used(shelf,rowKey(selected))});v.dismiss();v.say('Applied '+selected.label+'. Undo restores the previous setup.','ok')}
 }
 const remove=async()=>{
   if(!selected)return
   if(confirm!==selected.key){ask(selected.key);return}
   if(selected.type==='custom')try{await saveParts(prefs,prefs.parts.filter((_,i)=>i!==selected.index),v.pref,selected.reference)}catch(e){v.problem(e);return}
   if(selected.type==='template')v.pref({templates:prefs.templates.filter((_,i)=>i!==selected.index)})
   ask('');pick('')
 }
 const changeSource=(n:string)=>{filter(n);group('all');pick('')}
 return <ModalBox wide title="Component library" extra="libraryDialog" tag="Review before applying" foot={<>
  {removable&&<Button icon={Trash2} kind="quiet" onClick={remove}>{confirm===selected!.key?'Confirm removal':'Remove'}</Button>}
  <span className="minor">{selected&&sourceName[selected.type]} {ready&&!bike?' · '+changes.length+' field changes':''}</span>
  <div className="grow"/><Button onClick={v.dismiss}>Cancel</Button>
  <Button kind="primary" icon={bike?FilePlus2:Check} disabled={!ready||!proposed} onClick={apply}>{bike?'Start a new copy':'Apply part'}</Button>
 </>}>
  <div className="librarypanel">
   <div className="libindex">
    <div className="libsearch">
     <label><Search size={16}/><input autoFocus type="search" placeholder="Search parts, standards and bikes" aria-label="Search parts" value={term} onChange={e=>{query(e.target.value);pick('')}}/></label>
     <div><Select aria="Library source" value={source} options={[['all','All sources'],['starred','Favorites'],['recent','Recent parts'],['catalog','Built-in'],['custom','My library'],['installed','Local components']]} set={changeSource}/>
     <Select aria="Part category" value={category} options={[['all','All categories'],...groups]} set={n=>{group(n);pick('')}}/></div>
     <small>{results.length} {results.length===1?'result':'results'}</small>
    </div>
    <div className="liblist scroll" key={term+category+source}>
     {results.map(q=><button className={q===selected?'current':''} onClick={()=>pick(q.key)} key={q.key}>
      <span>{q.label}</span><small>{shelf.starred.includes(rowKey(q))&&<Star aria-label="Favorite" size={11} fill="currentColor"/>} {q.category} · {sourceName[q.type]}</small>
     </button>)}
     {!results.length&&<div className="pad"><Hint>{source==='starred'&&!subset.length?'Use the star beside a part in the library or the editor to save a favorite.':source==='recent'&&!subset.length?'Your most recently applied components will appear here.':source==='installed'&&!parts.length?'No compatible component library found on this PC. Built-in presets are available offline.':source==='custom'&&!subset.length?'Save a bike template or a part in My presets first.':'No matches. Try fewer words or change the category.'}</Hint></div>}
    </div>
   </div>
   <div className="libpreview scroll">
    {selected&&activeId&&<div className="libStarHead"><div><div className="overline">{selected.category}</div><h2>{selected.label}</h2></div>
     <IconButton className="iconbtn libStar" icon={Star} title={pinned?'Remove from favorites':'Add to favorites'} aria-pressed={pinned} onClick={()=>{
       v.pref({componentLists:mark(shelf,activeId)})
       if(source==='starred'&&pinned){pick('');group('all')}
     }}/></div>}
    {selected?.reference&&<Switch label="Include saved model" value={embed} set={b=>include(b?selected.key:'')} sub="Adds the preset’s 3D reference to the bike file. Anyone with the file can recover the mesh."/>}
    {!!selected&&!!modelSet(doc,selected.category).length&&selected.patch&&<Hint warning>{embed?'Replaces the matching reference. Undo restores it.':'Only the dimensions will change. Check the existing model against the new hardware.'}</Hint>}
    {selected?.reference&&confirm===selected.key&&<Hint warning>Removing this preset also removes its library model. Saved bikes keep their copies.</Hint>}
    {error?<Hint warning>{error}</Hint>:ready&&proposed?<>
      <div className="libbike dotgrid">
       <MiniBike scene={proposed} uid="proposedLibrary"/>
      </div>
      {selected.component&&<ComponentInfo part={selected.component} doc={doc} compact/>}
      {selected.type==='installed'&&!bike&&<Hint>Reads compatible fields from the local file. The preview lists the values that will change. Some shape and appearance settings may be unavailable.</Hint>}
      {selected.part?.category==='STEM'&&proposed.doc.sourceWarnings?.filter(w=>w.startsWith('Imported stem label differs')&&w.includes(selected.label)).map(w=><Hint warning key={w}>{w}</Hint>)}
      {selected.target==='stem'&&proposed.doc.design.g.stemReach>0&&<Hint>Bar center · {proposed.doc.design.g.stemReach} mm across the steerer and {proposed.doc.design.g.stemStack} mm up from the stem base. Check the 31.8 mm bar clamp and actual steerer stack.</Hint>}
      {bike&&<Hint>This is a complete bike. Start a separate copy to edit it.</Hint>}
      {selected.patch?.forkBuild&&<Hint>{forkHint}</Hint>}
      {doc.design.forkBuild&&!proposed.doc.design.forkBuild&&!bike&&<Hint warning>Applying this selection will remove your custom fork build. Undo restores it.</Hint>}
      {selected.category==='Tube stock'&&<Hint>Applies to its original tube. To use this stock elsewhere choose it in the Tubes panel.</Hint>}
      <Segment value={show} options={[['inputs','Inputs · '+changes.length],['measure','Dimensions · '+metrics.length],['issues','Checks · '+proposed.s.issues.length]]} onChange={tab}/>
      {show==='issues'?<div className="stack">{proposed.s.issues.length?proposed.s.issues.map((i,j)=><Hint key={j} warning>{i.text}</Hint>):<Hint>No geometry conflicts detected. Verify part compatibility separately.</Hint>}</div>:<div className="libtable">
        {show==='inputs'&&!changes.length?<Hint>All mapped inputs already match. Applying the part records its selection.</Hint>:show==='measure'&&!metrics.length?<Hint>No change in the main dimensions.</Hint>:<table className="table">
         <thead><tr><th>{show==='inputs'?'Setting':'Measurement'}</th><th>Current</th><th>Preview</th>{show!=='inputs'&&<th>Change</th>}</tr></thead>
         <tbody>{show==='inputs'?changes.map((q,i)=><tr key={i}><td>{nameEdit(q.name)}</td><td>{q.a.slice(0,120)}</td><td>{q.b.slice(0,120)}</td></tr>):
          metrics.map(k=><tr key={k}><td>{metricsList[k]} · {metricUnit(k)}</td><td>{compact(v.m[k])}</td><td>{compact(proposed.s.m[k])}</td><td>{signed(proposed.s.m[k]-v.m[k],2)}</td></tr>)}</tbody>
        </table>}
      </div>}
      {selected.source&&references[selected.source as keyof typeof references]&&<small className="libsource">{references[selected.source as keyof typeof references].title} · {references[selected.source as keyof typeof references].note}</small>}
    </>:selected?<span className="minor">Calculating the preview…</span>:<Hint>Choose a part or template to preview.</Hint>}
   </div>
  </div>
 </ModalBox>
}
