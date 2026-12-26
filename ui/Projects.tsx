import React,{useState,useEffect,useMemo,useRef} from 'react'
import {Review} from './ReviewPane'
import type {Audit} from './review'
import {ClipboardCheck,Archive,Search,FolderOpen,Star,ArrowRight,Table2,LayoutGrid,RefreshCw,CopyPlus,ChevronLeft,ChevronRight,GitCompare,Download,ArrowLeft,PanelRightOpen,Check,FolderSearch,Square,AlertTriangle,Bookmark} from 'lucide-react'
import {useV} from './studio'
import {Button,ModalBox,IconButton,Segment,Select,Hint,Switch} from './Controls'
import {Doc,Solution,Patch,shortName,Scene} from './types'
import {fmt,compact,signed,clamp} from './math'
import {solveDesign,rpc,errorText,saveOutput} from './bridge'
import {transferPart,modelSet,keepModels,modelDelta} from './hardwareShelf'
import {collectPart,partGroups,CustomGroup} from './presets'
import {inputDiff} from './Dialogs'
import {MiniBike} from './Canvas'
import {csv} from './output/tables'

type Pair=[number,number]
export type Card={
 path:string,relative:string,modified:number,error?:string,name:string,revision:string,color:string,accent:string,
 points:Record<string,Pair>,dims:Record<string,number>,frame:{id:string,line:Pair[]}[],sets:Record<string,number[]>,
 material:string,hub:number,head:number,wheel:Pair,tire:Pair,travel:number,hanger:string,shell:number,asymmetric:boolean,
 checks:number,errors:number,bottles:number,yoke:boolean,review?:Audit
}
type Catalog={folder:string|null,run:string,offset:number,count:number,busy:boolean,list:Card[],skipped:number}
const initial:Catalog={run:'',folder:'',offset:0,count:0,busy:false,list:[],skipped:0}
const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'})
const format=(c:Card)=>c.path.toLowerCase().endsWith('.bcad')?'Imported':'Velodraft'
const leaf=(name:string)=>name.split(/[\\/]/).at(-1)??name
const label=(c:Card)=>leaf(c.relative).replace(/\.(bcad|velo)$/i,'')
const pretty=(c:Card)=>c.name&&c.name!=='Untitled'?c.name:label(c)
const wheel=(bsd:number)=>({686:'32',622:'29',584:'27.5',559:'26',507:'24',451:'20',406:'20',355:'18',305:'16',254:'14',203:'12'} as Record<number,string>)[bsd]||compact(bsd)
const wheels=(c:Card)=>c.wheel[0]===c.wheel[1]?c.wheel[0]===622?'622 · 29 / 700c':wheel(c.wheel[0])+'″':c.wheel.map(wheel).join(' / ')+'″'
const radii=(c:Card)=>Object.values(c.sets).flat()
const groupNames:Record<string,string>={reach:'Reach',stack:'Stack',wheelbase:'Wheelbase',headAngle:'Head angle',seatAngle:'Seat angle',chainstay:'Chainstay',seatCT:'Seat C–T',drop:'BB drop',topLength:'Effective TT',headLength:'Head tube',trail:'Trail',standover:'Standover'}
const searchText=(c:Card)=>[c.name,c.relative,c.material,c.hanger,c.hub,format(c),...(c.error?[]:[wheels(c),...c.wheel,...radii(c).map(d=>'R'+compact(d,3)),c.asymmetric?'asymmetric':'',c.yoke?'yoke':''])].join(' ').toLocaleLowerCase()
const color=(input:string,alternate:string)=>/^#[0-9a-f]{6}$/i.test(input)&&parseInt(input.slice(1),16)!==0xffffff?input:alternate
function Thumbnail({file:c}:{file:Card}){
 if(c.error)return <div className="badThumb"><AlertTriangle size={20}/>Check file</div>
 const P=c.points,tone=color(c.color,'#236098')
 const [f,r]=c.tire.map(v=>v/2)
 const wU=P.front[0]+f+42,wL=P.rear[0]-r-42
 const top=Math.max(P.saddle[1]+65,P.bar[1]+78,P.htTop[1]+40,P.front[1]+f+30)
 const h=Math.max(95,top+r-P.rear[1]+30)
 const line=(a:string,b:string,w:number,stroke='#3F546A')=><line x1={P[a][0]} y1={P[a][1]} x2={P[b][0]} y2={P[b][1]} stroke={stroke} strokeWidth={w}/>
 return <svg aria-hidden="true" viewBox={`${wL} ${-top} ${Math.max(130,wU-wL)} ${h}`}>
   <g transform="scale(1 -1)" strokeLinecap="round" strokeLinejoin="round" fill="none">
   {['front','rear'].map((a,i)=>{
      const rad=Math.max(20,c.tire[i]/2)
      return <g key={a} transform={`translate(${P[a]})`}>
         <circle r={rad-16} stroke="#344559" strokeWidth="27"/><circle r={Math.max(1,rad-41)} stroke="#8090A4" strokeWidth="8"/>
         <circle r="20" fill="#477083"/>
         {[0,30,60,90,120,150].map(n=><path key={n} transform={`rotate(${n})`} stroke="#BECAD8" strokeWidth={4} d={`M0 ${rad-42}V${42-rad}`}/>)}
      </g>
   })}
   {line('front','htBottom',35)}{line('stTop','saddle',23)}{line('htTop','bar',25)}{line('bar','hands',16)}
   <path d={`M${P.saddle[0]-130} ${P.saddle[1]+10}h212`} stroke="#2E3E50" strokeWidth={26}/>
   {c.frame.map(({id,line:l})=><polyline key={id} points={l.map(p=>p.join(',')).join(' ')} stroke={tone} strokeWidth={id==='ht'?50:id==='dt'?42:id.startsWith('s')&&id!=='st'?21:id==='cs'?24:31}/>)}
   <path d={`M0 -67L${P.rear[0]} ${P.rear[1]-33}v66L0 67`} stroke="#74889F" strokeWidth="10"/>
   <circle r="63" stroke="#546A7E" strokeWidth={12}/>
   <path d="M0 0l126 -85h26" stroke="#293C52" strokeWidth="24"/>
   <circle r="23" fill="#324964"/>
   </g>
 </svg>
}

function Transfer({item,back}:{item:Card,back:()=>void}){
 const v=useV()
 const [kind,pick]=useState<CustomGroup>('Stay set')
 const [include,withModel]=useState(false),[saving,lock]=useState(false)
 const trialKey=kind+(include?'/3d':'/params')
 const [source,read]=useState<Scene>(),[trial,show]=useState<{key:string,base:Doc,scene:Scene}>()
 const [error,report]=useState('')
 useEffect(()=>{
   let active=true
   rpc<Doc>('collectionRead',{target:item.path}).then(async doc=>{
     const s=await solveDesign(doc)
     if(active)read({doc,s})
   }).catch(e=>{if(active)report(errorText(e))})
   return()=>{active=false}
 },[item.path])
 useEffect(()=>{
   if(!source)return
   let active=true
   report('')
   const patch=collectPart(source.doc,kind,source.s.m)
   transferPart(v.doc,kind,patch,include?modelSet(source.doc,kind):undefined).then(async doc=>{
     const s=await solveDesign(doc)
     if(active)show({key:trialKey,base:v.doc,scene:{doc,s}})
   }).catch(e=>{if(active)report(errorText(e))})
   return()=>{active=false}
 },[source,kind,v.doc,trialKey])
 const ready=trial?.key===trialKey&&trial.base===v.doc&&!error?trial.scene:undefined
 const changes=ready?[...inputDiff(v.doc,ready.doc),...modelDelta(v.doc,ready.doc)]:[]
 const diff=ready?['reach','stack','chainstay','seatAngle','wheelbase','ringGap','chainstayGap','seatstayGap','postMargin','bareFrameMass','completeBikeMass'].map(k=>[k,v.m[k],ready.s.m[k]] as const).filter(([_,a,b])=>Math.abs(a-b)>.0001):[]
 const save=async()=>{
   if(!source||saving)return
   const key=label(item)+' · '+kind
   const patch=collectPart(source.doc,kind,source.s.m)
   const name=(i:number):string=>key+(i?' ('+(i+1)+')':'')
   let n=0
   while(v.prefs.parts.some(p=>p.category===kind&&p.name===name(n)))n++
   lock(true)
   try{
     const reference=include?await keepModels(modelSet(source.doc,kind)):undefined
     v.pref({parts:[{name:name(n),category:kind,patch,reference},...v.prefs.parts]})
     v.say('Saved to your component library.','ok')
   }catch(e){v.problem(e)}finally{lock(false)}
 }
 return <ModalBox title="Reuse components" tag="Design folder   /   Preview" extra="transfer" foot={<>
  <Button icon={ArrowLeft} onClick={back}>Designs</Button><span className="grow"/>
  <Button icon={Bookmark} disabled={!source||saving} onClick={save}>Save as preset</Button>
  <Button kind="primary" icon={Check} disabled={!ready||!changes.length} onClick={async()=>{if(ready&&await v.commit(ready)){v.dismiss();v.say('Applied '+kind.toLowerCase()+'. Undo with Ctrl+Z.','ok')}}}>Apply to current bike</Button>
 </>}>
  <div className="transferBody">
   <div className="previewCopy">
    <div className="overline">Preview on your bike</div><h3>{v.doc.name}</h3>
    {ready?<MiniBike scene={ready} uid="trialCopy"/>:<Hint warning={!!error}>{error||'Checking dimensions…'}</Hint>}
    <div className="copyChecks">{ready?.s.issues.slice(0,5).map((r,i)=><Hint warning key={i}>{r.text}</Hint>)}
    {ready&&ready.s.issues.length>5&&<small>Plus {ready.s.issues.length-5} other checks.</small>}</div>
   </div>
   <div className="copyPanel">
    <span className="subcap">From design</span><h3>{pretty(item)}</h3>
    <Select label="Copy from this bike" value={kind} options={partGroups} set={k=>{pick(k as CustomGroup);withModel(false)}}/>
    {!!modelSet(source?.doc,kind).length&&<Switch label="Copy hardware model" value={include} set={withModel} sub="Copy matching 3D references, including hidden ones. A saved bike contains the mesh."/>}
    {kind==='Stay set'&&<Hint>Copies both stay shapes, bends, yoke and endpoints. Your current rear center and hub width stay fixed. Bridge settings are separate.</Hint>}
    {kind==='Fit coordinates'&&<Hint>Uses the other bike’s handlebar and saddle positions as constraints.</Hint>}
    {ready&&!changes.length&&<p>This selection already matches the open design.</p>}
     {ready&&!!changes.length&&<><h4>Measured changes</h4>
      {diff.length?<div className="copiedValues">{diff.map(([key,a,b])=><div key={key}><span>{groupNames[key]||({ringGap:'Ring gap',chainstayGap:'CS gap',seatstayGap:'SS gap',postMargin:'Post margin',bareFrameMass:'Bare frame (g)',completeBikeMass:'Complete bike (g)'} as Record<string,string>)[key]}</span>
       <span>{a===999?'—':fmt(a,2)}</span><span>{b===999?'—':fmt(b,2)}</span></div>)}</div>:<p>Key geometry and clearances stay the same.</p>}
     <small>Current to preview · mm and degrees. Check joints and tooling before using the result.</small>
     <details className="copyDetails"><summary>{changes.length} input changes</summary>
       {changes.map((c,i)=><div key={i}><small>{c.name}</small><span>{c.a} → {c.b}</span></div>)}
     </details></>}
   </div>
  </div>
 </ModalBox>
}



function matches(c:Card,phrase:string){
 const title=searchText(c)
 return phrase.trim().toLocaleLowerCase().replace(/(<=|>=|<|>|=)\s+/g,'$1').split(/\s+/).every(term=>{
   const match=term.match(/^(reach|stack|angle|seat|wb|cs|bb|hub|travel|radius|wheel|drop|trail)(>=|<=|=|<|>)(-?\d+\.?\d*)$/)
   if(!match)return title.includes(term)
   if(c.error)return false
   const lookup:Record<string,number[]>={angle:[c.head],seat:[c.dims.seatAngle],wb:[c.dims.wheelbase],cs:[c.dims.chainstay],bb:[c.shell],radius:radii(c),wheel:c.wheel,hub:[c.hub],travel:[c.travel]}
   const target=+match[3],op=match[2]
   return (lookup[match[1]]||[c.dims[match[1]]]).some(val=>op==='='?Math.abs(val-target)<.005:op==='>'?val>target:op==='<'?val<target:op==='>='?val>=target:val<=target)
 })
}
const dateWord=(v:number)=>v?date.format(v):'—'
const fields=['reach','stack','headAngle','chainstay']
const sorted=(items:Card[],key:string)=>[...items].sort((a,b)=>{
 if(key==='recent')return b.modified-a.modified
 if(key==='name')return pretty(a).localeCompare(pretty(b),undefined,{numeric:true})
 return (a.dims?.[key]??Infinity)-(b.dims?.[key]??Infinity)
})
function projectsCSV(list:Card[]){
 const keys=Object.keys(groupNames)
 return csv({title:'Design folder',columns:['Project','File','Format','Modified','Material','Front BSD','Rear BSD','Rear hub','Travel',...Object.values(groupNames),'Stay radii','Reviews','Errors'],
 rows:list.map(c=>[c.name,c.relative,format(c),dateWord(c.modified),c.material,c.wheel?.[0],c.wheel?.[1],c.hub,c.travel,...keys.map(k=>c.dims?.[k]),
 c.error?'':Object.entries(c.sets).filter(([k])=>/^(cs|ss)/.test(k)).map(([k,r])=>shortName(k)+' '+r.map(v=>'R'+v).join(' ')).join(' / '),c.checks,c.error||c.errors])})
}

export function Projects(){
 const v=useV(),favorite=v.prefs.starred??[]
 const [catalog,set]=useState<Catalog>(initial),[query,ask]=useState(''),[error,report]=useState('')
 const [filter,match]=useState('all'),[sort,order]=useState('recent'),[view,look]=useState('tiles')
 const [target,pick]=useState(''),[page,toPage]=useState(0),[transfer,copy]=useState<Card>(),[waiting,wait]=useState(false)
 const [explain,help]=useState(false),[review,openReview]=useState(false)
 const cursor=useRef(0),busy=useRef(false)
 const update=async(action='load')=>{
   if(busy.current)return
   const serial=++cursor.current
   busy.current=true;wait(true)
   try{
     const found=await rpc<Catalog|null>('collection',{action})
     if(!found||serial!==cursor.current)return
     let info:Catalog=found
     set(info);report('')
     if(action!=='stop'){pick('');toPage(0)}
     while(info.busy&&serial===cursor.current){
       await new Promise(ok=>setTimeout(ok,86))
       if(serial!==cursor.current)break
       const next:Catalog=await rpc<Catalog>('collection',{run:info.run,offset:info.list.length})
       if(serial!==cursor.current)break
       info={...next,list:next.offset>0?info.list.concat(next.list):next.list}
       set(info)
     }
   }catch(e){if(cursor.current===serial)report(errorText(e))}
   finally{if(cursor.current===serial){busy.current=false;wait(false)}}
 }
 const stop=()=>{cursor.current++;busy.current=false;void update('stop')}
 useEffect(()=>{
   void update()
   return()=>{cursor.current++;busy.current=false}
 },[])
 const {list,folder,count,skipped}=catalog
 const items=useMemo(()=>sorted(list.filter(c=>{
   if(filter==='starred'&&!favorite.includes(c.path))return false
   if(filter==='held'&&!c.error&&!c.errors)return false
   if(filter==='mixed'&&(c.error||c.wheel[0]===c.wheel[1]))return false
   if(filter==='bent'&&(c.error||!(c.sets.cs?.length||c.sets.ss?.length)))return false
   if(filter==='velo'&&format(c)!=='Velodraft'||filter==='bcad'&&format(c)!=='Imported')return false
   return !query||matches(c,query)
 }),sort),[list,query,filter,sort,v.prefs.starred])
 const batch=view==='tiles'?9:16,total=Math.max(1,Math.ceil(items.length/batch)),currentPage=Math.min(page,total-1)
 const shown=items.slice(currentPage*batch,currentPage*batch+batch)
 const item=shown.find(c=>c.path===target)??shown[0]
 const ref=useRef<HTMLDivElement>(null)
 const top=()=>{toPage(0);if(ref.current)ref.current.scrollTop=0}
 const move=(n:number)=>{pick('');toPage(clamp(n,0,total-1));if(ref.current)ref.current.scrollTop=0}
 const star=(c:Card)=>v.pref({starred:favorite.includes(c.path)?favorite.filter(k=>k!==c.path):[c.path,...favorite]})
 const write=async()=>{
   try{const path=await saveOutput('Design index','csv',projectsCSV(items));if(path)v.say('Saved '+items.length+' designs to CSV.','ok')}catch(e){v.problem(e)}
 }
 const duplicate=async()=>{
    if(!item||item.error)return
    try{
      const doc=await rpc<Doc>('collectionRead',{target:item.path})
      v.confirm(()=>void v.load({path:'',doc:{...doc,name:doc.name.slice(0,93)+' copy',revision:'A'}},false).catch(v.problem))
    }catch(e){v.problem(e)}
 }
 const favorites=(c:Card)=><button className={'starFile'+(favorite.includes(c.path)?' on':'')} onClick={e=>{e.stopPropagation();star(c)}} aria-label={favorite.includes(c.path)?'Remove star':'Star design'}><Star size={15} fill={favorite.includes(c.path)?'currentColor':'none'}/></button>
 const go=(item:Card)=>{if(!item.error)void v.open(item.path)}
 if(review)return <Review list={items} name={leaf(folder||'Design folder')} back={()=>openReview(false)} chosen={target} pick={pick}/>
 if(transfer)return <Transfer item={transfer} back={()=>copy(undefined)}/>
 const select=()=>update('choose')
 return <ModalBox title="Design folder" tag={folder?leaf(folder):'Local projects'} extra="projectBrowser" foot={<>
   <Button icon={FolderOpen} onClick={select} disabled={waiting}>{folder?'Change folder':'Choose folder'}</Button>
   {folder&&<><IconButton icon={RefreshCw} title="Refresh folder" onClick={()=>update('refresh')} disabled={waiting}/>
     <Button kind="quiet" disabled={waiting} onClick={()=>{ask('');match('all');void update('clear')}} title="Remove the remembered location. Your files are untouched.">Forget folder</Button>
   </>}
   <span className="grow"/>
   {item&&<>
    <Button icon={GitCompare} disabled={!!item.error} onClick={()=>v.open(item.path,true)}>Compare</Button>
    <Button icon={CopyPlus} disabled={!!item.error} onClick={duplicate}>Start a copy</Button>
    <Button kind="primary" icon={ArrowRight} disabled={!!item.error} onClick={()=>go(item)}>Open design</Button>
   </>}
 </>}>
   {error&&<Hint warning>{error}</Hint>}
   {!folder?<div className="folderIntro">
      <div className="bigArchive"><FolderSearch size={37}/></div>
      <h2>{waiting?'Reading the design folder…':'Browse bikes on this PC'}</h2>
      <p>Choose a folder or drop it on the window. Velodraft finds projects and supported drawings in its subfolders. See geometry, reuse components and compare with the current bike.</p>
      <Button kind="primary" icon={FolderOpen} disabled={waiting} onClick={select}>Choose design folder</Button>
      <small>Read-only scan · Only the location and your stars are remembered.</small>
    </div>:<>
    <div className="folderBar">
     <label className="folderSearch"><Search size={16}/><input type="search" value={query} aria-label="Search designs" onChange={e=>{ask(e.target.value);top()}} placeholder="Name, R115, reach>=450 …"/></label>
     <Select aria="Filter designs" options={[[ 'all','All designs'],['starred','Starred'],['bent','Bent stays'],['mixed','Mixed wheels'],['held','Errors'],['bcad','Imported'],['velo','Velodraft']]} value={filter} set={n=>{match(n);top()}}/>
     <Select aria="Sort designs" options={[[ 'recent','Last modified'],['name','Name'],['reach','Reach'],['stack','Stack'],['headAngle','Head angle'],['chainstay','Chainstay'],['wheelbase','Wheelbase']]} value={sort} set={n=>{order(n);top()}}/>
     <Button kind={explain?'subtle':'quiet'} onClick={()=>help(!explain)}>Filters</Button>
     <span className="grow"/>
     <Segment label="Folder layout" value={view} onChange={n=>{look(n);top()}} options={[[ 'tiles','Cards',LayoutGrid],['rows','Table',Table2]]}/>
     <IconButton icon={Download} title="Save filtered index as CSV" onClick={write} disabled={!items.length}/>
    </div>
    {explain&&<div className="folderTips">
        <p>Combine terms with spaces. Try <b>reach&gt;=430 stack&lt;660</b>, <b>hub=148</b> or <b>radius=114.3</b>. Wheel size uses bead seat diameter in mm.</p>
        <div>{['reach','stack','angle','seat','wb','cs','bb','hub','travel','radius','wheel','drop','trail'].map((s,i)=><button key={s} onClick={()=>{ask((query+' '+s+['>=440','<660','<=66','>=74','>=1200','<440','=73','=148','>=130','=115','=622','>=45','<110'][i]).trim());top()}}>{s}</button>)}</div>
    </div>}
    <div className="folderArea">
     <div className="folderList">
      <div className="folderSummary">
        <strong>{items.length} of {Math.max(count,list.length)}</strong>
        {waiting?<span>Reading {list.length}…</span>:<span title={folder}>{folder}</span>}
        {waiting&&<button onClick={stop}>Stop scan</button>}
        {!!skipped&&<span>{skipped} unavailable</span>}
        <div className="grow"/><Button icon={ClipboardCheck} kind="subtle" disabled={waiting||!items.length} onClick={()=>openReview(true)}>Workshop review</Button>
      </div>
      <div ref={ref} className="folderScroll">
       {!shown.length?<div className="badThumb">{waiting?'Reading local drawings…':list.length?'No matches. Clear the search or change filters.':'No supported drawings here.'}</div>:
        view==='tiles'?<div className="folderTiles">{shown.map(c=><div className={'folderTile'+(item===c?' picked':'')} key={c.path}>
           <button className="pickCard" aria-label={'Select '+pretty(c)} onClick={()=>pick(c.path)} onDoubleClick={()=>go(c)} title={c.relative}>
             <div className="thumb"><Thumbnail file={c}/><span>{format(c)==='Imported'?'IMPORT':'VELO'}</span></div>
             <b>{pretty(c)}</b>
             {!c.error&&<small>{compact(c.dims.reach,1)} / {compact(c.dims.stack,1)} · {compact(c.head,1)}° · {compact(c.hub)} mm</small>}
           </button>{favorites(c)}
        </div>)}</div>:<table className="table projectRows">
          <thead><tr><th/><th>Design</th><th>BSD</th><th>Reach</th><th>Stack</th><th>Head</th><th>CS</th><th>Hub</th></tr></thead>
          <tbody>{shown.map(c=><tr key={c.path} className={item===c?'hot':''} tabIndex={0} onClick={()=>pick(c.path)} onDoubleClick={()=>go(c)} onKeyDown={e=>{if(e.key==='Enter')pick(c.path)}}>
            <td>{favorites(c)}</td><td title={c.relative}>{pretty(c)}</td>
            {c.error?<td colSpan={6}>Check file</td>:<>
             <td>{[...new Set(c.wheel)].join('/')}</td>
             {fields.map(k=><td key={k}>{compact(c.dims[k],1)}{k==='headAngle'?'°':''}</td>)}<td>{c.hub}</td>
            </>}
          </tr>)}</tbody>
        </table>}
      </div>
      <div className="folderPager"><span>{view==='tiles'?'Reach / stack · Head angle · Hub OLD':'All dimensions in mm or degrees'}</span><span className="grow"/>
       <IconButton icon={ChevronLeft} title="Previous designs" onClick={()=>move(page-1)} disabled={!page}/>
       {currentPage+1} / {total}
       <IconButton icon={ChevronRight} title="Next designs" onClick={()=>move(page+1)} disabled={currentPage+1>=total}/>
      </div>
     </div>
     {item&&<div className="folderRight" key={item.path}>
       <div className="fileCap">{format(item)} · {dateWord(item.modified)}</div>
       <h3>{pretty(item)}</h3>
       <small title={item.relative}>{item.relative}</small>
       {item.error?<Hint warning>{item.error}</Hint>:<>
         <div className="selectionArt"><Thumbnail file={item}/></div>
         <div className="selectionDesc"><b>{wheels(item)}</b><span>{item.material} · {item.hub} mm</span></div>
         <div className="valueList">
          <div><span>Geometry</span><span>File</span><span>Δ Current</span></div>
          {[...fields,'seatAngle','wheelbase'].map(k=>{
           const a=item.dims[k],b=a-v.m[k]
           const unit=k.endsWith('Angle')?'°':''
           return <div key={k}><span>{groupNames[k]}</span><span>{fmt(a,1)}{unit}</span><span>{Math.abs(b)<.05?'—':signed(b,1)+unit}</span></div>
          })}
         </div>
         {Object.keys(item.sets).length>0&&<div className="fileDies">{Object.entries(item.sets).map(([id,r])=><div key={id}><span>{shortName(id)}</span><b>{r.map(n=>'R'+compact(n,3)).join(' · ')}</b></div>)}</div>}
         <Button kind="subtle" icon={CopyPlus} onClick={()=>copy(item)}>Reuse components</Button>
         <small>{item.checks?item.checks+' checks and import notes · Open to review':'No issues found in modeled checks'}</small>
       </>}
     </div>}
    </div>
   </>}
 </ModalBox>
}

