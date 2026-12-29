import React,{useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Box,X} from 'lucide-react'
import type {Scene,V} from './types'
import {pt,compact,add,mul,linePath} from './math'
import {IconButton,Segment,Button,Switch} from './Controls'
import {DropoutArt,YokeArt} from './RearArtwork'
import {useDrawingPatterns} from './useHoodPreview'
import {referenceHood} from './scene/drawingHoods'
import {limitedContour,trialContour,visualContour} from './scene/stayHardware'
import {Shell,member,turn} from './scene/model'
import {viewCamera,viewBasis,type Viewpoint} from './scene/assembly'
import {Viewer} from './scene/Viewer'
import {dropoutBody,dropoutMesh,type Body} from './scene/dropoutBody'
import {yokeArm,yokeMesh,type YokeArm} from './scene/yokeBody'
import {shopView,shopYoke,type Drawing} from './scene/shopViews'
import {allowsInserts,yokeCuts,nameOf,findPair,fittingOf,fittingLabel,type RearPart,type Slot} from './rearPartsData'
import {placedModels} from './partModels'
import {bodyPoint,yokeDims} from './hardwareFit'
import './hardwarePreview.css'

type Props={scene:Scene,item:RearPart,slot:Slot}

function Inspect({scene,item,slot,close}:Props&{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const yoke=slot==='yoke'
 const [left,side]=useState(false),[pose,look]=useState<Viewpoint>('orbit'),[fitted,show]=useState(()=>!allowsInserts(item)||!!findPair(scene.doc.hardware.choices?.insert))
 const body=useMemo(()=>yoke?undefined:dropoutBody(scene,left),[scene,left,yoke])
 const [withStays,attach]=useState(false),[alone,isolate]=useState(false)
 const stays=withStays&&!alone
 const [withBB,showBB]=useState(false)
 const bbAvailable=yoke&&scene.doc.design.g.bbPresent&&!!scene.s.tubes.bb
 const bbVisible=bbAvailable&&withBB,od=scene.doc.design.tubes.bb.h
 const seats=yokeCuts(scene.doc,item)
 const strato=yoke&&item.id.startsWith('strato-')
 const g=scene.doc.design.g
 const position=strato?(!g.yokeDs&&g.yokeSplit?['cs','csL']:['cs']).map(id=>{
   const {f,length}=yokeDims(g,id)
   return (!g.yokeDs&&g.yokeSplit?id==='cs'?'D · ':'L · ':'')+'F '+(f>0?'+':'')+compact(f,3)+' mm · X + F '+compact(length,3)+' mm'
 }).join(' / '):''
 const mismatch=seats.some(c=>c.mismatch),blank=seats.some(c=>!c.od)
 const miter=seats.length===2&&seats[0].label!==seats[1].label?'Drive · '+seats[0].label+' / Left · '+seats[1].label:seats[0]?.label||''
 const seat=miter+(item.rise?' · '+compact(Math.abs(item.rise),2)+' mm down':'')
 const cuts=useDrawingPatterns(scene,!yoke&&stays)
 const ends=useMemo(()=>yoke?scene.doc.design.g.yokeDs?['cs']:['cs','csL']:body?.ids||[],[scene,yoke,body])
 const patterns=useMemo(()=>cuts?.filter(p=>ends.includes(p.id)&&p.end==='A'),[cuts,ends])
 const tooLong=ends.reduce((max,id)=>Math.max(max,scene.s.tubes[id]?.overrun||0),0)
 const invalid=ends.some(id=>!scene.s.tubes[id]?.form_ok)
 const misaligned=stays&&miter&&!invalid?scene.s.stayJoints?.filter(f=>f.yokeAxis&&f.deviation>1e-5)
    .map(f=>(ends.length>1?(f.spec.id==='cs'?'Drive ':'Left '):'')+(f.deviation<.005?'<0.01':compact(f.deviation,2))+'°').join(' · '):''
 const hood=!!body?.pads.length
 const prompt=tooLong>1e-5?'Bend overrun · '+compact(tooLong,1)+' mm':invalid?'Check the bend layout':
    !yoke&&hood?(!patterns?'Checking the cuts…':patterns.length<ends.length||patterns.some(p=>p.issue&&!trialContour(p))?'Unresolved cuts shown square':
     patterns.some(limitedContour)?'Check flange margins · cut held':patterns.some(p=>referenceHood(scene.doc.design,p))?'Preset hood · verify fit':patterns.some(trialContour)?'Draft miter preview':'Solved cuts'):'Stay ends'
 const parts=useMemo(()=>{
   const shell=new Shell()
   if(yoke)yokeMesh(shell,scene,()=>true,true)
   else if(body)dropoutMesh(shell,scene,body,true,!fitted,alone)
   if(bbVisible)member(shell,scene,'bb',{tone:'#536a83',low:true})
   if(stays){
     for(const id of ends){
       const tube=scene.s.tubes[id]
       if(!tube||tube.length<.001)continue
       const cuts=patterns?.filter(p=>p.id===id).map(visualContour).filter(p=>!p.issue)
       const length=Math.min(tube.length,Math.max(60,...(cuts||[]).map(q=>q.hi+10)))
       member(shell,scene,id,{fitted:true,low:true,patterns:cuts,
          tone:!tube.form_ok?'#dc7929':id.startsWith('cs')?'#2d6a9e':'#267d79',
          ...yoke?{start:tube.length-length}:{end:length}})
     }
   }
   return shell.parts()
 },[body,scene,yoke,fitted,ends,patterns,stays,alone,bbVisible])
 const camera=useMemo(()=>{
    const base=viewBasis(!yoke&&left?'other':'drive')
    const basis=pose==='orbit'?turn(base,yoke?32:-28,yoke?53:21):pose==='drive'?base:pose==='other'?viewBasis(left?'drive':'other'):viewBasis(pose)
    return viewCamera(parts,basis)
 },[parts,pose,yoke,left])
 const replaced=placedModels(scene).some(p=>p.model.mount===slot)
 const id=body?.pair?.[left?'left':'right']
 const selected=fittingOf(scene.doc,item)
 const modifiedAxis=yoke&&scene.s.stayJoints?.some(f=>f.yokeAxis&&f.spec.axis)
 const missingPlug=yoke&&ends.some(id=>{
   const fit=scene.doc.design.stayJoints?.find(j=>j.id===id&&j.end==='B')
   return !fit&&item.sidewinder||fit?.kind==='plug'&&(!fit.depth||!fit.diameter)
 })
 const extra=body?.accessories.size
 const tag=yoke?scene.doc.design.g.yokeDs?'Drive side only':item.sidewinder?'Two independent arms':'Both chainstays':
     extra&&!fitted?'Body only':!fitted&&body?.slide?'Body only':
     id?id+' · '+(left?'Non-drive · ':'Drive · ')+(left?body?.pair?.brake:body?.pair?.drive):
     selected?fittingLabel(selected):body?.slide?'Custom insert · example':
     item.kind==='reference'?'Local outline · illustrated depth':'Axle bore Ø'+compact(scene.doc.design.g.rearAxle)+' mm'
 useLayoutEffect(()=>{
   const el=ref.current!
   el.showModal()
   return ()=>el.close()
 },[])
 const changeSide=(v:string)=>{side(v==='brake')}
 return createPortal(<dialog className="bodyReview" ref={ref} aria-label="Inspect hardware"
    onCancel={e=>{e.preventDefault();close()}}
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close()}}}
    onClick={e=>{if(e.target===ref.current)close()}}>
   <div className="brBox">
     <header><div><div className="overline">Frame / {yoke?'Chainstay yoke':'Dropout'}</div>
       <h2>{nameOf(item)}</h2></div>
       <IconButton title="Close preview" icon={X} onClick={close}/>
     </header>
     <section>
       {!yoke&&<Segment label="Side of bike" value={left?'brake':'drive'} onChange={changeSide} options={[['drive','Drive side'],['brake','Non-drive side']]}/>}
       <Segment label="View part from" value={pose} onChange={look}
          options={yoke?[[ 'orbit','Orbit'],['drive','Side'],['top','Top'],['back','Rear']]:[['orbit','Orbit'],['drive','Side'],['other','Hub side'],['top','Top'],['back','Rear']]}/>
       {!alone&&<div className="brOptions">{!!extra&&<Switch label="Show insert" value={fitted} set={show}/>}{bbAvailable&&<Switch label="Show BB" value={bbVisible} set={showBB}/>}<Switch label="Show stays" value={stays} set={on=>{attach(on);if(on&&bbAvailable)showBB(true)}}/></div>}
     </section>
     <div className="brStage">
       <Viewer camera={camera} parts={parts} orientation={[slot,item.id,left,pose,fitted,stays,alone,bbVisible].join('/')} label="Hardware model"/>
       <div className="brTag">{tag}</div>
       {(stays||miter||position)&&<div className="brHint" data-warning={mismatch||blank||!!misaligned||stays&&(invalid||prompt.startsWith('Unresolved')||patterns?.some(limitedContour))}>
          {miter||position?[seat||position,bbVisible?'BB Ø'+compact(od,2)+' mm':'',stays&&invalid?prompt:''].filter(Boolean).join(' · '):prompt}
       </div>}
     </div>
     <footer><div><strong>{alone?(left?'Non-drive insert · brake side':'Drive insert · chain side'):replaced?'A placed model overrides the preset on the bike.':item.kind==='reference'?'Local side profile · depth is illustrative':missingPlug?'Shoulder only · measure the plug diameter and depth':misaligned?'Stay to plug mismatch · '+misaligned:miter?modifiedAxis?'Measured plug axis · check each side in Hardware fit':'Plug square to BB spindle · 0° splay':'Illustrated model'}</strong>
       <div>{alone?'Showing just this plate. Use Hub side to see the inner face.':mismatch?'BB Ø'+compact(od,2)+' mm differs from the yoke miter. Verify both sizes in Hardware fit.':stays&&invalid?'Orange marks unresolved bends. Review the stay shape in Frame.':miter&&!stays?!blank?'Adjust pitch in Hardware fit. Verify the dimensions on the part.':'The blank still needs its shell cut. Set the front offset in Hardware fit.':stays?'Blue shows the chainstays. '+(yoke?'':'Green shows the seatstays. ')+'Check fit on the actual part.':'Check the actual part in Hardware fit before cutting. This preview does not change your drawing.'}</div></div>
       {fitted&&!!body?.plates.size&&<Button style={{marginLeft:'auto',whiteSpace:'nowrap'}} onClick={()=>isolate(!alone)}>{alone?'Show assembly':'Insert only'}</Button>}
       <Button onClick={close} kind="primary">Done</Button>
     </footer>
   </div>
 </dialog>,document.querySelector('.app')||document.body)
}

function fit(points:V[],gap=7){
 const x=points.map(v=>v.x),y=points.map(v=>v.y)
 const x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y)
 return [x0-gap,-y1-gap,x1-x0+gap*2,y1-y0+gap*2].join(' ')
}
function Cross({p}:{p:V}){
 return <g transform={'translate('+p.x+' '+p.y+')'} stroke="#a23a17" strokeWidth="1.15">
    <circle r="3" fill="white"/><circle r="1.15" stroke="none" fill="#a23a17"/>
 </g>
}
function DropoutDrawing({scene,body}:{scene:Scene,body:Body}){
 const at=body.faces.flatMap(f=>f.outer)
 const patterns=useDrawingPatterns(scene,!!body.pads.length)
 const anchors=['cs','ss'].map(id=>{
    const hit=patterns?.find(p=>p.end==='A'&&p.id===id)?.hood?.landing?.point
    if(hit)return hit
    const q=bodyPoint(scene.doc.design.g,id)
    return add(body.origin,add(mul(body.axis,q.x),mul(body.normal,q.y)))
 })
 const labels=anchors.map((q,i)=>pt(Math.max(...at.map(a=>a.x))+11,q.y+(i?6:-6)))
 const bounds=[...at,...body.adjust,...anchors,...labels.map(p=>pt(p.x+14,p.y))]
 return <svg viewBox={fit(bounds)} height="116" width="100%" className="brDiagram" aria-label="Stay landings">
  <g transform="scale(1 -1)">
    <DropoutArt scene={scene} body={body} sample/>
    {anchors.map((p,i)=><g key={i}>
       <line x1={p.x} y1={p.y} x2={labels[i].x} y2={labels[i].y} stroke="#ae451c" strokeWidth=".9"/>
       <Cross p={p}/>
       <text fontSize="6.5" fontWeight="600" fill="#a23a17" transform="scale(1 -1)" x={labels[i].x+2} y={-labels[i].y+2}>{i?'SS':'CS'}</text>
    </g>)}
  </g>
 </svg>
}
function YokeDrawing({scene,drive,left}:{scene:Scene,drive:YokeArm,left?:YokeArm}){
 const {bbWidth}=scene.doc.design.g,r=scene.doc.design.tubes.bb.h/2
 const plan=[drive,...(left?[left]:[])].flatMap(a=>a.plan.map(v=>pt(v.x,-v.z)))
 return <svg viewBox={fit([...plan,pt(r,bbWidth/2),pt(r,-bbWidth/2)],12)} height="116" width="100%" className="brDiagram" aria-label="Shoulder layout">
   <g transform="scale(1 -1)">
     <YokeArt scene={scene} drive={drive} left={left} top sample/>
     <rect x={-r} y={-bbWidth/2} width={2*r} height={bbWidth} rx="1.4" fill="#dce4ee" stroke="#5a7189" strokeWidth="1.2"/>
     <path d={'M0 '+(-bbWidth/2-6)+'V'+(bbWidth/2+6)+' M'+(-drive.length-8)+' 0H'+(r+5)} strokeDasharray="6 2 1 2" stroke="#8497b3"/>
     {[drive,left].map(a=>a&&<Cross key={a.id} p={pt(a.stop.x,-a.stop.z)}/>)}
   </g>
 </svg>
}

function LocalDrawing({label,view}:{label:string,view:Drawing}){
 const {layers}=view
 const points=layers.flat(2)
 if(!points.length)return null
 const fill=['#c7d3df','none','#8397ac','none','#8094a9','none','#f4f7fa','none']
 return <figure>
   <figcaption>{label}</figcaption>
   <svg width="100%" viewBox={fit(points,4)} aria-label={label+' local reference'} role="img">
     <g transform="scale(1 -1)" fillRule="evenodd" strokeLinejoin="round" strokeLinecap="round">
       {[2,3,0,1,4,5,6,7].map(i=>!!layers[i]?.length&&
         <path key={i} d={layers[i].map(row=>linePath(row,i%2===0)).join(' ')}
           fill={fill[i]} stroke={i%2?'#46596c':'#1d3349'} strokeWidth={i%2?.34:.56}/>)}
     </g>
   </svg>
 </figure>
}
function ReferenceViews({scene,item,slot}:Props){
 const yoke=slot==='yoke'?shopYoke(item):undefined
 const a=yoke?{layers:[yoke.side],bare:false,lift:0}:shopView(scene.doc,item)
 const b=yoke?{layers:[yoke.top],bare:false,lift:0}:shopView(scene.doc,item,true)
 if(!a||!b)return null
 return <details className="brReference">
   <summary>Local reference · {yoke?'side & top':'drive & brake'}</summary>
   <LocalDrawing label={yoke?'Side':'Drive side'} view={a}/>
   <LocalDrawing label={yoke?'Top':'Non-drive side'} view={b}/>
   <small>{a.bare?'Body only. ':''}Reference position · verify dimensions on your part.</small>
 </details>
}

export function HardwarePreview({scene,item,slot,children}:Props&{children:React.ReactNode}){
 const [open,set]=useState(false)
 const drive=slot==='yoke'?yokeArm(scene,false):undefined
 const body=slot==='dropout'?dropoutBody(scene):undefined
 const refs=<ReferenceViews scene={scene} item={item} slot={slot}/>
 if(!drive&&!body)return <>{children}{refs}</>
 return <div className="hnFit brPreview">
    <button type="button" className="brOpen" aria-label="Inspect in 3D" onClick={()=>set(true)}>
      {drive?<YokeDrawing scene={scene} drive={drive} left={yokeArm(scene,true)}/>:<DropoutDrawing scene={scene} body={body!}/>}
      <span><b>{drive?'Top · '+(drive.side?'drive':'pair'):'Side · drive'}</b><span><Box size={13}/>Inspect in 3D</span></span>
    </button>
    {refs}
    {open&&<Inspect scene={scene} item={item} slot={slot} close={()=>set(false)}/>}
 </div>
}
