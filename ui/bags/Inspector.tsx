import React,{useEffect,useMemo,useState} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight,CornerDownLeft,FlipHorizontal,FlipVertical,Move,MousePointer2,PenLine,Plus,Trash2} from 'lucide-react'
import {useV} from '../studio'
import {Button,IconButton,NumberBox,Select,Segment,Switch,Hint} from '../Controls'
import type {Scene,Unit} from '../types'
import type {Bag,BagPlan,BagPoint} from '../bagModel'
import {bagCount,bagName,drawnBag} from '../bagModel'
import {compact,dist,fmtU,pt} from '../math'
import type {PointEditor} from './points'
import {after,before,canRound,controls,curveDefault,limits,maxPoints,mirrorHalf,movePanel,scalePanel,starter,symmetric,toV,type Tool,type Update} from './panelMath'
import {errorText,solveDesign} from '../bridge'
import {copyHalf,type Axis} from './symmetry'

const help={
 partial:'Runs back from the head tube under the top tube. The available triangle can trim the length or depth.',
 full:'Follows the front triangle. Increase the tube gap for more room around the edges.',
 top:'Runs back from the head tube along the top of the top tube.',
 bar:'Measured down from the bar center. Negative values move the roll up.',
 saddle:'Measured back from the rail clamp, parallel to the saddle.'
}
type Fields={q:Bag,update:Update,u:Unit,plan?:BagPlan,ready:boolean,convert:()=>void}
export function Convert({q,convert,plan,ready}:Pick<Fields,'q'|'convert'|'plan'|'ready'>){
 return <div className="bagFieldGroup">
    <Button icon={PenLine} disabled={!q.enabled||!ready||!plan?.outline.length} onClick={convert}>Convert to editable</Button>
    <p className="bagGuide">{q.kind==='bar'?'Start a front panel using this span and roll diameter. The new bag has a rounded rectangular section.':'Keep this outline in place when the frame changes. You can then move individual points and curve edges.'}</p>
 </div>
}
export function BagPlacement({q,update,u}:Pick<Fields,'q'|'update'|'u'>){
 return <>
   {q.kind==='fork'&&<>
     <span className="bagGroupHead">Fork side</span>
     <Segment label="Fork side" value={q.side??'right'} options={[['left','Left'],['right','Right'],['both','Both']]} onChange={side=>update({side})}/>
     <NumberBox label="Fork angle" v={q.angle??0} set={angle=>update({angle})} min={-90} max={90} unit="°"/>
     <p className="bagGuide">{q.side==='left'?'Left panel · forward is left.':q.side==='both'?'Right panel shown. The left side mirrors it.':'Right panel · forward is right.'} Positive angles turn the outside face forward. Check the installed angle in 3D.</p>
   </>}
   <NumberBox label={q.kind==='fork'?'Blade gap':q.kind==='handlebar'?'Forward gap':'Snap gap'} min={0} max={200} convert={u} v={q.gap} set={gap=>update({gap})}/>
   {q.kind==='handlebar'&&<p className="bagGuide">{q.sideProfile?'Forward gap is measured from the front of the bar to the dashed rear line. Rear inset adds clearance at each level.':'Forward gap is the stand-off from the front of the bar to the back of the bag. Check it in Side or 3D.'}</p>}
 </>
}
function Metadata({q,update}:Pick<Fields,'q'|'update'>){
 return <div className="bagFieldGroup">
   <label className="bagMetadata"><span>Bag name</span><input aria-label="Bag name" maxLength={100} value={q.name??''} placeholder={bagName[q.kind]} onChange={e=>update({name:e.target.value},undefined,'name')}/></label>
   <label className="bagMetadata"><span>Construction notes</span><textarea aria-label="Construction notes" rows={3} maxLength={2000} value={q.notes??''}
      placeholder="Zipper side, reinforcement, seam allowance…" onChange={e=>update({notes:e.target.value},undefined,'notes')}/></label>
 </div>
}
function Weight({q,update,plan,ready}:Pick<Fields,'q'|'update'|'plan'|'ready'>){
 const estimate=ready&&plan?.fabricGrams
 const pair=bagCount(q)>1
 return <div className="bagFieldGroup">
   <NumberBox label={pair?'Weight per bag':'Bag weight'} unit="g" min={0} max={50000} v={q.grams} set={grams=>update({grams})}/>
   <NumberBox label={pair?'Contents per bag':'Packed contents'} unit="g" min={0} max={50000} v={q.contentsGrams??0} set={contentsGrams=>update({contentsGrams})} help="Optional payload for the Packed loadout in Components → Cargo. Enter the empty bag weight above."/>
   <p className="bagGuide">Enter the bag empty. Contents count in Packed under Components → Cargo. {estimate?'Estimated fabric '+compact(estimate,1)+' g'+(pair?' each':'')+'. ':''}
     {q.grams?'The finished weight takes priority.':estimate?'Enter a finished weight to replace the estimate.':'Enter a finished weight, or leave at zero.'}</p>
 </div>
}
export function Dimensions(props:Fields&{mirror:boolean}){
 const {q,update,u,plan,ready,mirror}=props
 const digits=useV().prefs.digits
 const bar=q.kind==='bar',full=q.kind==='full',saddle=q.kind==='saddle'
 const points=q.points??[],size=limits(points)
 const field=(k:'width'|'length'|'depth'|'offset'|'gap',label:string,min:number,max:number)=>
   <NumberBox label={label} v={q[k]} min={min} max={max} convert={u} set={n=>update({[k]:n})}/>
 return <>
  {drawnBag(q)?<>
     <span className="bagGroupHead">Panel depth &amp; position</span>
     {field('width',q.kind==='handlebar'?q.sideProfile?'Nominal depth':'Forward depth':'Thickness',10,1000)}
     <BagPlacement q={q} update={update} u={u}/>
     {points.length>=3&&<div className="bagFieldGroup">
        <span className="bagGroupHead">Scale outline</span>
        <NumberBox label="Point span" v={size.w} min={1} max={10000} convert={u} disabled={size.w<.001} set={v=>update(scalePanel(q,v/size.w,1))}/>
        <NumberBox label="Point height" v={size.h} min={1} max={10000} convert={u} disabled={size.h<.001} set={v=>update(scalePanel(q,1,v/size.h))}/>
        <p className="bagGuide">Measured between outermost corners, before fillets and curved edges.</p>
        <NumberBox label="Center X" v={size.c.x} min={-5000+size.w/2} max={5000-size.w/2} convert={u} disabled={mirror} set={n=>update(movePanel(q,pt(n-size.c.x,0)))}/>
        <NumberBox label="Center Y" v={size.c.y} min={-5000+size.h/2} max={5000-size.h/2} convert={u} set={n=>update(movePanel(q,pt(0,n-size.c.y)))}/>
        {mirror&&<p className="bagGuide">Center X stays on the stem while symmetry is on.</p>}
     </div>}
     {!!plan?.path?.length&&ready&&<details className="bagSegments">
       <summary>Edge lengths · {fmtU(plan.perimeter??0,u,digits)} {u} total</summary>
       {plan.path.map((s,j)=><div key={j}><span>{s.kind==='arc'?'Corner '+(s.i+1):(s.i+1)+' → '+(after(points,s.i)+1)+' · '+s.kind}</span>
         <b>{fmtU(s.length,u,digits)} {u}</b></div>)}
     </details>}
   </>:<>
     <span className="bagGroupHead">{bagName[q.kind]}</span>
     {field('width',bar?'Across bars':'Width across bike',10,1000)}
     {!bar&&!full&&field('length','Length',10,2000)}
     {!full&&field('depth',bar?'Roll diameter':'Depth',10,1000)}
     {!full&&field('offset',bar?'Below bar center':saddle?'Back from clamp':'Back from head tube',bar?-500:0,bar?500:2000)}
     {field('gap',bar?'Forward gap':saddle?'Below rails':'Tube gap',0,200)}
     <p className="bagGuide">{help[q.kind as keyof typeof help]}</p>
   </>}
   <Weight {...props}/>
   {!drawnBag(q)&&<Convert {...props}/>}
   <Metadata q={q} update={update}/>
 </>
}
function Entry({ed,u}:{ed:PointEditor,u:Unit}){
 const [place,position]=useState({x:0,y:0})
 return <details className="bagSegments bagEntry">
   <summary>Place by coordinates</summary>
   <NumberBox label="New point X" v={place.x} set={x=>position(p=>({...p,x}))} min={-5000} max={5000} convert={u}/>
   <NumberBox label="New point Y" v={place.y} set={y=>position(p=>({...p,y}))} min={-5000} max={5000} convert={u}/>
   <Button icon={Plus} onClick={()=>ed.append(place)} disabled={ed.n>=maxPoints}>Place point</Button>
 </details>
}

function PointFields({ed,u,plan,ready}:{ed:PointEditor,u:Unit,plan?:BagPlan,ready:boolean}){
 const digits=useV().prefs.digits
 const {a,i,n,pick,open,mirror}=ed
 const p=a[i],hasEdge=i<n-1||!open
 const roundable=canRound(a,i)&&n>2
 const edge=ready&&plan?.path?.find(s=>s.i===i&&s.kind!=='arc')
 const radius=roundable?Math.min(10,Math.round(Math.min(dist(toV(p),toV(a[before(a,i)])),dist(toV(p),toV(a[after(a,i)])))*.2)):0
 const coords=p.curve&&controls(a,i)
 const setControl=(j:number,value:number)=>{
    if(!p.curve)return
    const curve=p.curve.slice() as NonNullable<BagPoint['curve']>
    const key=j%2===0?'x':'y'
    curve[j]=value-(j<2?p:a[after(a,i)])[key]
    ed.set({curve})
 }
 return <div className="bagFieldGroup bagPoint">
    <div className="bagPointPick">
       <IconButton icon={ChevronLeft} title="Previous point" onClick={()=>pick(before(a,i))}/>
       <Select aria="Selected point" value={String(i)} set={v=>pick(+v)} options={a.map((_,k)=>[String(k),'Point '+(k+1)+' of '+n])}/>
       <IconButton icon={ChevronRight} title="Next point" onClick={()=>pick(after(a,i))}/>
       <IconButton icon={Trash2} title="Remove point" disabled={!ed.canDelete} onClick={ed.remove}/>
    </div>
    <NumberBox label="Point X" v={p.x} min={-5000} max={5000} convert={u} digits={3} disabled={mirror&&p.x===0} set={x=>ed.set({x})}/>
    <NumberBox label="Point Y" v={p.y} min={-5000} max={5000} convert={u} digits={3} set={y=>ed.set({y})}/>
    {n>2&&<div className="bagRadius">
      <NumberBox label="Corner radius" v={p.r??0} min={0} max={2000} convert={u} disabled={!roundable} set={r=>ed.set({r})}/>
      <button type="button" className="textlink" disabled={!roundable} onClick={()=>ed.set({r:p.r?0:radius})}>{p.r?'Square':'Round'}</button>
    </div>}
    {!roundable&&n>2&&<p className="bagGuide">Radii need straight edges on both sides.</p>}
    {hasEdge&&<>
      <div className="bagEdgeLabel"><b>Edge {i+1} → {after(a,i)+1}</b>
         {edge&&<span>{fmtU(edge.length,u,digits)} {u}</span>}
      </div>
      <Segment label="Edge type" value={p.curve?'curve':'line'} options={[['line','Straight'],['curve','Freeform']]} onChange={s=>{
         if((s==='curve')!==!!p.curve)ed.set({curve:s==='curve'?curveDefault(a,i):undefined})
      }}/>
      {p.curve&&coords?<details className="bagSegments bagEntry">
         <summary>Curve handles</summary>
         {coords.flatMap((pt,j)=>[pt.x,pt.y].map((val,k)=><NumberBox key={j*2+k} label={'Handle '+(j+1)+(k?' Y':' X')} min={-10000} max={10000} convert={u} v={val} set={v=>setControl(j*2+k,v)}/>))}
      </details>:(p.r||a[after(a,i)].r)?<p className="bagGuide">Freeform replaces rounding at both ends of this edge.</p>:null}
      <Button icon={Plus} onClick={()=>ed.insert()} disabled={!ed.canSplit()}>Insert point on edge</Button>
    </>}
 </div>
}

type ShapeProps=Fields&{scene:Scene,ed:PointEditor,tool:Tool,setTool:(n:Tool)=>void,
    snap:boolean,setSnap:(b:boolean)=>void,toDimensions:()=>void}
function Symmetry({q,ed,scene,plan,ready,u,setTool}:ShapeProps){
 const {digits}=useV().prefs
 const [expanded,show]=useState(false),[axis,choose]=useState<Axis>(ed.mirror?'y':'x'),[keep,pick]=useState<'first'|'second'>('first')
 const vertical=axis==='x',names=vertical?['left','right'] as const:['top','bottom'] as const
 const from=names[keep==='first'?0:1],to=names[keep==='first'?1:0]
 const proposal=useMemo(()=>{
   if(!expanded||!ready||!plan?.path)return
   const result=copyHalf(ed.a,axis,from,plan.path,q.kind==='fork'&&q.side==='left')
   if(ed.mirror&&result.points&&!symmetric(result.points))return {issue:'Turn off Keep symmetry to make this change.'}
   return result
 },[expanded,ready,plan,scene,q,ed.a,ed.i,ed.mirror,axis,from])
 const [proof,check]=useState<{proposal:typeof proposal,issue?:string,warning?:string}>()
 // Only enable a copy for the exact proposal checked by the panel solver.
 // A completed request can never change the drawing on its own.
 useEffect(()=>{
   const points=proposal?.points
   if(!points||!plan)return
   const {doc}=scene,index=scene.s.bags.indexOf(plan)
   const bags=doc.design.bags?.map((bag,i)=>i===index?{...bag,points}:bag)
   if(!bags?.[index])return
   let live=true
   const timer=setTimeout(async()=>{
     try{
       const solved=await solveDesign(doc,{...doc.design,bags})
       const warning=solved.bags[index].warnings.find(w=>w.startsWith('Zipper ')&&!plan.warnings.includes(w))
       if(live)check({proposal,warning})
     }catch(e){if(live)check({proposal,issue:'Cannot copy this half. '+errorText(e).replace(/^Invalid project\.\s*/,'')})}
   },70)
   return ()=>{live=false;clearTimeout(timer)}
 },[proposal,scene,plan])
 const current=proof?.proposal===proposal?proof:undefined
 const issue=proposal?.issue||current?.issue
 const apply=()=>{
   if(!proposal?.points||!current||issue)return
   const active=toV(ed.a[ed.i])
   const index=proposal.points.findIndex(p=>dist(toV(p),active)<.000001)
   ed.put(proposal.points,Math.max(0,index),true)
   setTool('edit')
 }
 return <details className="bagSegments bagEntry" onToggle={e=>show(e.currentTarget.open)}>
   <summary>Make symmetrical</summary>
   <section className="bagMirror">
     <Segment label="Symmetry axis" value={axis} options={[['x','Vertical',FlipHorizontal],['y','Horizontal',FlipVertical]]} onChange={choose}/>
     <p className="bagGuide">Center {axis.toUpperCase()} = {fmtU(limits(ed.a).c[axis],u,digits)} {u} · midpoint of the {vertical?'width':'height'}.</p>
     <span className="bagGroupHead">Half to keep</span>
     <Segment label="Keep half" value={keep} options={[['first',vertical?'Left':'Top'],['second',vertical?'Right':'Bottom']]} onChange={pick}/>
     <p className="bagGuide">Copy the outline once. Manual zippers and attachments stay in place.</p>
     {issue?<p role="status">{issue}</p>:current?.warning?<Hint warning>{current.warning}</Hint>:null}
     <div><Button disabled={!current||!!issue} onClick={apply}>{proposal&&!current&&!issue?'Checking outline…':'Copy '+from+' to '+to}</Button></div>
   </section>
 </details>
}
export function Shape(props:ShapeProps){
 const {scene,ed,tool,setTool,snap,setSnap,q,u,update,plan,ready,toDimensions}=props
 const {a,n,open,mirror}=ed
 if(!drawnBag(q))return <>
    <h3>{bagName[q.kind]}</h3>
    <p className="bagGuide">{help[q.kind as keyof typeof help]}</p>
    <Button icon={ArrowRight} onClick={toDimensions}>Edit preset dimensions</Button>
    <Convert {...props}/>
 </>
 const text=q.kind==='handlebar'?'Front view. The clamp center is zero. X increases to your right and Y increases up.':
   q.kind==='fork'?'Draw on the flat panel. Zero is the axle. Y follows the steering axis and X points forward.':
   'Zero is the bottom bracket. X points forward and Y points up.'
 const left=mirrorHalf(a,-1),right=mirrorHalf(a,1)
 const reflect=(side:number)=>{ed.reflect(side);setTool('edit')}
 return <>
    <Segment label="Shape tool" value={tool} options={[['draw','Draw',PenLine],['edit','Edit',MousePointer2],['move','Move',Move]]} onChange={t=>{
       if(t==='draw'&&!open)update({points:a.slice()},{open:true,mirror:false,point:n-1})
       setTool(t)
    }}/>
    {open&&<>
       <Button kind="primary" icon={CornerDownLeft} disabled={n<3} onClick={()=>{ed.close();setTool('edit')}}>Close shape</Button>
       <p className="bagGuide">{!n?'Click the drawing to place the first point.':n<3?'Place at least three points.':n>=maxPoints?'64 points placed. Close or remove a point.':'Click the first point or press Enter to close.'}</p>
       {!n&&<Button onClick={()=>{ed.put(starter(scene,q.kind),0,true,q.kind==='handlebar');setTool('edit')}}>Use a starter outline</Button>}
       <Entry ed={ed} u={u}/>
    </>}
    {q.kind==='custom'&&<>
       <Switch label="Snap to tubes" value={snap} set={setSnap} sub="Hold Alt to place a point freely."/>
       {snap&&<NumberBox label="Snap gap" min={0} max={200} convert={u} v={q.gap} set={gap=>update({gap})} help="New positions snap this far outside the tube surface."/>}
    </>}
    {q.kind==='handlebar'&&<>
       <Switch label="Snap to axes" value={snap} set={setSnap} sub="Align with the stem or a neighboring corner. Hold Alt to place freely."/>
       {mirror?<Switch label="Keep symmetry" value={true} set={()=>update({},{mirror:false})} sub="Linked corners stay on their own side of the stem. Turn off to cross the center."/>:
         <div className="bagMirror">
           <div className="bagGroupHead">Mirror across stem</div>
           <div>
              <Button icon={FlipHorizontal} aria-label="Mirror left side to right" disabled={!left} onClick={()=>reflect(-1)}>Use left</Button>
              <Button icon={FlipHorizontal} aria-label="Mirror right side to left" disabled={!right} onClick={()=>reflect(1)}>Use right</Button>
           </div>
           <p className="bagGuide">{n?'Replaces the opposite half and links the two sides.':'Draw one side and mirror it, or draw the entire bag.'}</p>
         </div>}
    </>}
    {q.kind==='fork'&&<BagPlacement q={q} update={update} u={u}/>}
    {!open&&<Symmetry {...props}/>}
    {!open&&tool==='move'?<>
       <Hint>Drag the panel to move it. Use Center X and Center Y for exact positioning.</Hint>
       <Button icon={ArrowRight} onClick={toDimensions}>Edit dimensions</Button>
    </>:n>0&&<PointFields ed={ed} u={u} plan={plan} ready={ready}/>}
    <p className="bagGuide">{text}</p>
 </>
}
