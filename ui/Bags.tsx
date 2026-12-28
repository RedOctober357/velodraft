import React,{useState,useEffect,useMemo,useRef} from 'react'
import {ArrowRight,Check,Focus,Maximize2,Plus,SlidersHorizontal,Trash2} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,ModalBox,Switch,Section,Select,NumberBox,Segment,Hint,Stat} from './Controls'
import {firstPrefs} from './types'
import type {Scene,V,Unit} from './types'
import type {Bag,BagPlan,BagKind} from './bagModel'
import {along,clamp,dot,fmt,fmtU,linePath,mid,mul,off,pt,sub,unit,vec,xy} from './math'
import {errorText,solveDesign} from './bridge'
import {Bike} from './Bike'
import {BagArtwork} from './BagArtwork'
import {bagName} from './scene/bags'
import {Viewer} from './scene/Viewer'
import {assembly,viewCamera} from './scene/assembly'
import './bags.css'

const maxBags=12
const kinds:BagKind[]=['partial','full','top','bar','saddle']
const briefs:Record<BagKind,string>={
 partial:'Partial frame',full:'Full triangle',top:'Top tube',bar:'Handlebar',saddle:'Saddle'
}
const placement:Record<BagKind,string>={
 partial:'Runs back from the head tube under the top tube. The frame can trim its length or depth.',
 full:'Follows the inside of the front triangle. Change the tube gap to leave more room around the edges.',
 top:'Runs back from the head tube along the top of the top tube.',
 bar:'Measure down from the bar center to the center of the roll. Negative values move it up.',
 saddle:'Measure back from the rail clamp, parallel to the saddle.'
}
function preset(kind:BagKind):Bag{
 const sizes={
   partial:[55,400,110,35,8],full:[55,400,110,0,8],top:[55,215,92,45,5],
   bar:[410,155,155,45,10],saddle:[120,235,105,35,10]
 }
 const [width,length,depth,offset,gap]=sizes[kind]
 return {kind,width,length,depth,offset,gap,enabled:true,grams:0}
}
const rowName=(q:Bag,i:number)=>(i+1)+' · '+bagName[q.kind]
const volume=(p:BagPlan)=>p.liters<.01?'<0.01':fmt(p.liters,p.liters<1?2:1)
const activePlans=(scene:Scene)=>(scene.s.bags??[]).filter(q=>q.spec.enabled)

export function BagControls(){
 const v=useV(),plans=v.s.bags??[],on=activePlans(v.data),checks=on.filter(p=>p.warnings.length)
 const ready=on.filter(p=>p.outline.length)
 const weighed=on.filter(p=>p.spec.grams>0)
 const enabled=v.layer.bags!==false
 const toggle=(i:number,enabled:boolean)=>v.patch({bags:plans.map((p,j)=>i===j?{...p.spec,enabled}:p.spec)})
 return <Section name="Strap-mounted bags">
   <Button kind="primary" icon={plans.length?SlidersHorizontal:Plus} onClick={()=>v.setModal('bags')}>{plans.length?'Edit bags':'Add a bag'}</Button>
   {!plans.length&&<Hint>Fit a partial or full frame bag, a top tube bag, a handlebar roll or a saddle pack. Straps leave your tubes undrilled.</Hint>}
   {!!plans.length&&<Switch label="Show bags" sub="Visibility only. Fit checks and weight stay the same." value={enabled} set={bags=>v.layers({bags})}/>}
   {plans.map((p,i)=><Switch key={i} label={rowName(p.spec,i)} value={p.spec.enabled} set={enabled=>toggle(i,enabled)}
      sub={!p.spec.enabled?'Off':!p.outline.length?'Check placement':volume(p)+' L envelope'+(p.warnings.length?' · Review fit':'')}/>)}
   {!!ready.length&&<Stat label="Envelope volume" n={ready.reduce((a,b)=>a+b.liters,0)} u="L" d={2}/>}
   {!!on.length&&<Stat label={'Weight entered ('+weighed.length+' of '+on.length+')'} n={weighed.length?weighed.reduce((a,b)=>a+b.spec.grams,0):'—'} u={weighed.length?'g':''} d={0}/>}
   {!!checks.length&&<Hint warning>Review {checks.length===1?'one bag':checks.length+' bags'} in Edit bags. {checks[0].warnings[0]}</Hint>}
   <button className="textlink" onClick={()=>v.setTopic('Cargo')}>Bottles &amp; cargo bosses <ArrowRight size={14}/></button>
 </Section>
}

function Shape({kind}:{kind:BagKind}){
 const shape={
    partial:'M5 14L42 6L41 13L29 22L8 24Z',full:'M5 14L42 6L42 12L12 32Z',
    top:'M9 21L12 13L18 10L38 6L41 14Z',bar:'M6 10L34 5Q42 4 43 13Q44 22 36 23L11 28Q4 28 4 18Z',
    saddle:'M3 8L27 10L41 16L38 24L23 27L8 22Z'
 }
 return <svg viewBox="0 0 48 36" width={46} height={35} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round">
   <path d={shape[kind]} fill="currentColor" fillOpacity={.15}/>
   {kind==='bar'?<><ellipse cx={10} cy={19} rx={6} ry={9}/><path d="M18 8Q25 13 22 26M29 6Q36 12 33 23"/></>
    :kind==='saddle'?<path d="M15 5H42M33 5L37 13M4 10L8 7L13 23M24 10L18 25"/>
    :kind==='top'?<path d="M5 26L44 17M16 20L17 26M34 16L35 21"/>
    :<path d="M3 11L43 2M12 8L14 16M33 4L35 12M13 19L33 15"/>}
 </svg>
}

function bounds(scene:Scene,focus?:BagPlan){
 const {p}=scene.s,{g}=scene.doc.design
 const at=focus?[focus]:activePlans(scene)
 const points=at.flatMap(row=>[...row.outline,...row.anchors])
 if(!focus||!points.length){
   for(const [c,r] of [[p.front,g.frontDia/2],[p.rear,g.rearDia/2]] as const)points.push(off(c,r,r),off(c,-r,-r))
   points.push(p.saddle,p.bar,p.barEnd)
 }
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const lo=pt(Math.min(...xs),Math.min(...ys)),hi=pt(Math.max(...xs),Math.max(...ys))
 const pad=focus?85:60,w=hi.x-lo.x+2*pad,h=hi.y-lo.y+2*pad
 return {viewBox:[lo.x-pad,-hi.y-pad,w,h].join(' '),point:mid(lo,hi),span:Math.max(w,h*1.32,(focus?.spec.width??0)*1.34)}
}

function moveAxis(scene:Scene,q:Bag){
 if(q.kind==='bar')return pt(0,-1)
 if(q.kind==='saddle')return vec(scene.doc.design.g.saddleTilt+180)
 const tt=scene.s.tubes.tt
 if(!tt)return pt(-1,0)
 const d=clamp(tt.length-q.offset,0,tt.length)
 return unit(xy(sub(along(tt,Math.max(0,d-2)),along(tt,Math.min(tt.length,d+2)))))
}
type Drag={i:number,id:number,start:V,axis:V,inverse:DOMMatrix,offset:number,path:string,low:number,high:number}
const layers={...firstPrefs.layers,bags:false}
function SideView({scene,i,focus,pick,update}:{scene:Scene,i:number,focus?:BagPlan,pick:(i:number)=>void,update:(n:Partial<Bag>,index:number)=>void}){
 const drag=useRef<Drag|undefined>(undefined)
 const [held,hold]=useState('')
 const [ghost,trace]=useState<{path:string,delta:V}>()
 const frame=bounds(scene,focus)
 const globalPoint=(m:DOMMatrix,e:React.PointerEvent)=>{
    const d=new DOMPoint(e.clientX,e.clientY).matrixTransform(m)
    return pt(d.x,-d.y)
 }
 const grip=(e:React.PointerEvent<SVGGElement>,index:number)=>{
    if(!e.isPrimary||e.button!==0)return
    const svg=e.currentTarget.ownerSVGElement,inv=svg?.getScreenCTM()?.inverse(),q=scene.s.bags[index]?.spec
    if(!q||!svg||!inv)return
    pick(index)
    if(q.kind==='full')return
    svg.setPointerCapture(e.pointerId)
    // Dragging should never pull a valid bag off the end of its host.
    // Manual numbers remain available for checking an oversized bag.
    const limit=q.kind==='bar'?500:q.kind==='saddle'?2000:Math.max(0,scene.s.tubes.tt.length-q.length)
    drag.current={i:index,id:e.pointerId,start:globalPoint(inv,e),axis:moveAxis(scene,q),inverse:inv,offset:q.offset,
      path:linePath(scene.s.bags[index].outline,true),low:q.kind==='bar'?-500:0,high:Math.min(2000,limit)}
    hold(frame.viewBox)
 }
 const move=(e:React.PointerEvent<SVGSVGElement>)=>{
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    const delta=dot(sub(globalPoint(d.inverse,e),d.start),d.axis)
    const offset=clamp(d.offset+Math.round(delta),d.low,d.high)
    // A dashed ghost follows the pointer while the exact fit is solving.
    trace({path:d.path,delta:mul(d.axis,offset-d.offset)})
    update({offset},d.i)
 }
 const release=(e:React.PointerEvent<SVGSVGElement>)=>{
    if(e.pointerId!==drag.current?.id)return
    if(e.type==='pointercancel')update({offset:drag.current.offset},drag.current.i)
    drag.current=undefined
    hold('')
    trace(undefined)
 }
 return <svg className="bagSide" aria-label="Side view of bag layout" viewBox={held||frame.viewBox}
    onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
   <g transform="scale(1 -1)">
      <g opacity=".55" pointerEvents="none"><Bike scene={scene} layers={layers} mode="bike" uid="bag-layout"/></g>
      <BagArtwork scene={scene} ink={false} selected={i} onGrip={grip}/>
      {ghost&&<path d={ghost.path} transform={'translate('+ghost.delta.x+' '+ghost.delta.y+')'} pointerEvents="none"
        fill="#f1783926" stroke="#ec6425" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="5 3"/>}
   </g>
 </svg>
}
function BagModel({scene,focus,pose,i}:{scene:Scene,focus?:BagPlan,pose:'orbit'|'top',i:number}){
 const {g}=scene.doc.design
 const {parts}=useMemo(()=>assembly(scene,[],{group:'bike',tires:true,drive:true,spokes:true,angle:0,
   travel:scene.s.motion?0:g.sag,crank:g.crankAngle,active:'',labels:false,bottles:true,bags:true}),[scene])
 const camera=useMemo(()=>viewCamera(parts,pose,focus?bounds(scene,focus):undefined),[parts,pose,focus])
 return <Viewer parts={parts} camera={camera} ground={false} orientation={pose+(focus?'-'+i:'-all')} label="Bag preview"/>
}

function Readout({plan,units,target}:{plan:BagPlan,units:Unit,target:number}){
 const width=plan.spec.kind==='bar'?plan.spec.width:plan.length
 const metrics=fmtU(width,units)+' × '+fmtU(plan.depth,units)+' '+units
 return <div className="bagReadout">
   <div><span>{plan.spec.kind==='bar'?'Span × diameter':'Fitted length × depth'}</span><strong>{metrics}</strong></div>
   <div><span>Envelope volume</span><strong>{volume(plan)} L</strong></div>
   <div><span>Nearest clearance</span>
     <strong className={plan.gap!=null&&plan.gap<Math.max(.01,target)?'bagTight':''}>
       {plan.gap==null?'—':(plan.gap<.01?'Contact':fmtU(plan.gap,units)+' '+units)+' · '+plan.nearest}
     </strong>
   </div>
 </div>
}

export function BagDialog(){
 const v=useV(),{doc}=v
 const [rows,change]=useState<Bag[]>(()=>v.s.bags?.map(p=>p.spec)??doc.design.bags??[])
 const [index,pick]=useState(0),[close,zoom]=useState(false)
 const [pose,orient]=useState<'side'|'orbit'|'top'>('side')
 const [scene,show]=useState<Scene>(v.data),[error,fail]=useState(''),[saving,saveNow]=useState(false)
 const design=useMemo(()=>({...doc.design,bags:rows}),[doc,rows])
 useEffect(()=>{
   let current=true
   fail('')
   const timer=setTimeout(async()=>{
     try{
       const s=await solveDesign(doc,design)
       if(current)show({doc:{...doc,design},s})
     }catch(e){if(current)fail(errorText(e))}
   },55)
   return ()=>{current=false;clearTimeout(timer)}
 },[design,doc])
 const ready=scene.doc.design===design&&!error
 const q=rows[index],plan=scene.s.bags?.[index]
 const active=rows.filter(p=>p.enabled).length
 const checks=(scene.s.bags??[]).flatMap((p,i)=>p.spec.enabled&&p.warnings.length?[i]:[])
 const focus=close&&q?.enabled&&plan?.outline.length?plan:undefined
 const update=(n:Partial<Bag>,i=index)=>change(prev=>{
   if(!prev[i]||Object.entries(n).every(([k,x])=>prev[i][k as keyof Bag]===x))return prev
   return prev.map((item,j)=>j===i?{...item,...n}:item)
 })
 const add=(kind:BagKind)=>{
   if(rows.length>=maxBags)return
   pick(rows.length)
   change(prev=>[...prev,preset(kind)])
 }
 const remove=()=>{
   change(prev=>prev.filter((_,i)=>i!==index))
   pick(Math.max(0,index-1))
 }
 const field=(k:'width'|'length'|'depth'|'offset'|'gap',label:string,min:number,max:number)=>
   <NumberBox label={label} v={q[k]} min={min} max={max} convert={v.prefs.unit} set={n=>update({[k]:n})}/>
 const save=async()=>{
   if(saving||!ready)return
   saveNow(true)
   if(!await v.tryPatch({bags:rows},true,doc)){saveNow(false);return}
   if(active&&rows.length>(v.s.bags?.length??0)){
     v.layers({bags:true})
     if(v.view!=='spatial'){v.setModel('bike');v.setView('side')}
   }
   v.dismiss()
 }
 const status=error?'Preview unavailable':!ready?'Checking fit…':active+' active '+(active===1?'bag':'bags')
 const current=q?.enabled&&plan?.spec.enabled&&q.kind===plan.spec.kind
 const bar=q?.kind==='bar',saddle=q?.kind==='saddle',full=q?.kind==='full'
 const nextCheck=()=>{
    const next=checks.find(i=>i>index)??checks[0]
    pick(next)
    zoom(!!scene.s.bags[next]?.outline.length)
 }
 const limit=rows.length>=maxBags
 return <ModalBox wide cycleTab extra="bagDialog" title="Bag layout" tag="Components · Bags" x={!saving} foot={<>
    <span className="minor" role="status">{status}</span>
    {!!checks.length&&ready&&<button className="textlink bagTight" onClick={nextCheck}>Review {checks.length} {checks.length===1?'bag':'bags'} <ArrowRight size={14}/></button>}
    <div className="grow"/>
    <Button onClick={v.dismiss} disabled={saving}>Cancel</Button>
    <Button kind="primary" icon={Check} disabled={!ready||saving} onClick={save}>Apply bags</Button>
 </>}>
   <div className="bagChoices" role="group" aria-label="Add a bag">
      <div><b>{limit?'Bag limit':'Add a bag'}</b><span>{rows.length} of {maxBags}</span></div>
      {kinds.map(k=><button type="button" key={k} disabled={limit||saving} onClick={()=>add(k)}
         aria-label={'Add '+bagName[k].toLowerCase()} title={bagName[k]}>
         <Shape kind={k}/><span>{briefs[k]}</span><Plus size={14}/>
      </button>)}
   </div>
   <div className="bagGrid">
     <div className="bagFields">
       {!q?<div className="bagStart">
          <h3>Choose a bag above</h3>
          <p>Start with a frame bag or pack gear around the bars and saddle. Add several bags to check how they fit together.</p>
          <Hint>Straps follow the bag position. No drilling or frame edits are needed.</Hint>
       </div>:<>
         <div className="bagPick">
           <Select aria="Selected bag" value={String(index)} set={n=>pick(+n)} accent options={rows.map((r,i)=>[String(i),rowName(r,i)+(!r.enabled?' · off':ready&&checks.includes(i)?' · check':'')])}/>
           <IconButton title="Remove bag" icon={Trash2} onClick={remove}/>
         </div>
         <Switch label="Use this bag" sub="Strap-mounted · no drilling" value={q.enabled} set={enabled=>update({enabled})}/>
         <div className="bagFieldsMain" key={index+'-'+q.kind}>
           {field('width',bar?'Across bars':'Width across bike',10,1000)}
           {!bar&&!full&&field('length','Length',10,2000)}
           {!full&&field('depth',bar?'Roll diameter':'Depth',10,1000)}
           {!full&&field('offset',bar?'Below bar center':saddle?'Back from clamp':'Back from head tube',bar?-500:0,bar?500:2000)}
           {field('gap',bar?'Forward gap':saddle?'Below rails':'Tube gap',0,200)}
           <NumberBox label="Bag weight" unit="g" min={0} max={50000} v={q.grams} set={grams=>update({grams})} help="Enter the empty bag weight. Zero leaves it unweighed."/>
         </div>
         <p className="bagGuide">{placement[q.kind]}</p>
         {!q.grams&&<p className="bagGuide">Zero grams means unweighed.</p>}
       </>}
     </div>
     <div className="bagPreview">
       <div className="bagViewBar">
         <Segment label="Bag view" value={pose} onChange={orient} options={[['side','Side'],['orbit','3D'],['top','Top']]}/>
         <div className="grow"/>
         <Button icon={close?Maximize2:Focus} disabled={!close&&!plan?.outline.length} onClick={()=>zoom(!close)}>{close?'Whole bike':'Focus bag'}</Button>
       </div>
       <div className="bagDrawing" aria-busy={!ready&&!error}>
         {pose==='side'?<SideView scene={scene} i={index} focus={focus} pick={pick} update={update}/>:<BagModel scene={scene} pose={pose} focus={focus} i={index}/>}
         {pose==='side'&&q?.enabled&&!full&&!!plan?.outline.length&&<div className="bagDragHelp">{bar?'Drag up or down':'Drag along the '+(saddle?'saddle':'top tube')+' to move'}</div>}
       </div>
       {error?<Hint warning>{error}</Hint>:q&&<div className="bagFit" aria-busy={!ready}>
         {!q.enabled?<Hint>This bag is off. Enable it for the preview, fit checks and weight estimate.</Hint>:
           current?<>
             {!!plan.outline.length&&<Readout plan={plan} units={v.prefs.unit} target={v.g.minGap}/>}
             {!!plan.warnings.length&&<div className="bagWarnings" key={index}><Hint warning>{plan.warnings.map((text,j)=><span key={j}>{text}</span>)}</Hint></div>}
             <p className="bagGuide">External volume before seams and compression. Side-view estimates omit steering. Check straps, hand room and movement on the bike.</p>
           </>:<p className="bagGuide">Checking placement…</p>}
       </div>}
     </div>
   </div>
 </ModalBox>
}
