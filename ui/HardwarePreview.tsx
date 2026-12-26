import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Box,X} from 'lucide-react'
import type {Pattern,Scene,V} from './types'
import {pt,compact,add,mul} from './math'
import {IconButton,Segment,Button,Switch} from './Controls'
import {DropoutArt,YokeArt} from './RearArtwork'
import {rpc} from './bridge'
import {trialContour,visualContour} from './scene/stayHardware'
import {Shell,member,turn} from './scene/model'
import {viewCamera,viewBasis,type Viewpoint} from './scene/assembly'
import {Viewer} from './scene/Viewer'
import {dropoutBody,dropoutMesh,type Body} from './scene/dropoutBody'
import {yokeArm,yokeMesh,type YokeArm} from './scene/yokeBody'
import {allowsInserts,nameOf,findPair,type RearPart,type Slot} from './rearPartsData'
import {placedModels} from './partModels'
import {bodyPoint} from './hardwareFit'
import './hardwarePreview.css'

type Props={scene:Scene,item:RearPart,slot:Slot}

function Inspect({scene,item,slot,close}:Props&{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const yoke=slot==='yoke'
 const [left,side]=useState(false),[pose,look]=useState<Viewpoint>('orbit'),[fitted,show]=useState(()=>!allowsInserts(item)||!!findPair(scene.doc.hardware.choices?.insert))
 const body=useMemo(()=>yoke?undefined:dropoutBody(scene,left),[scene,left,yoke])
 const [stays,attach]=useState(false)
 const [cut,setCut]=useState<{scene:Scene,patterns:Pattern[]}>()
 useEffect(()=>{
    if(yoke||!stays||cut?.scene===scene)return
    let live=true
    rpc<Pattern[]>('patterns',{design:scene.doc.design})
      .then(patterns=>{if(live)setCut({scene,patterns})})
      .catch(()=>{if(live)setCut({scene,patterns:[]})})
    return ()=>{live=false}
 },[yoke,stays,scene,cut])
 const ends=useMemo(()=>yoke?scene.doc.design.g.yokeDs?['cs']:['cs','csL']:body?.ids||[],[scene,yoke,body])
 const patterns=useMemo(()=>cut?.scene===scene?cut.patterns.filter(p=>ends.includes(p.id)&&p.end==='A'):undefined,[cut,scene,ends])
 const tooLong=ends.reduce((max,id)=>Math.max(max,scene.s.tubes[id]?.overrun||0),0)
 const invalid=ends.some(id=>!scene.s.tubes[id]?.form_ok)
 const hood=!!body?.pads.length
 const prompt=tooLong>1e-5?'Bend overrun · '+compact(tooLong,1)+' mm':invalid?'Check the bend layout':
    !yoke&&hood?(!patterns?'Checking the cuts…':patterns.length<ends.length||patterns.some(p=>p.issue&&!trialContour(p))?'Unresolved cuts shown square':
     patterns.some(trialContour)?'Draft miter preview':'Solved cuts'):'Stay ends'
 const parts=useMemo(()=>{
   const shell=new Shell()
   if(yoke)yokeMesh(shell,scene,()=>true,true)
   else if(body)dropoutMesh(shell,scene,body,true,!fitted)
   if(stays){
     if(yoke&&scene.doc.design.g.bbPresent&&scene.s.tubes.bb)
       member(shell,scene,'bb',{tone:'#6f8194',low:true})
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
 },[body,scene,yoke,fitted,ends,patterns,stays])
 const camera=useMemo(()=>{
    const base=viewBasis(!yoke&&left?'other':'drive')
    const basis=pose==='orbit'?turn(base,yoke?32:-28,yoke?53:21):pose==='drive'?base:viewBasis(pose)
    return viewCamera(parts,basis)
 },[parts,pose,yoke,left])
 const replaced=placedModels(scene).some(p=>p.model.mount===slot)
 const id=body?.pair?.[left?'left':'right']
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
       {!yoke&&<Segment label="Side of bike" value={left?'brake':'drive'} onChange={changeSide} options={[['drive','Drive side'],['brake','Brake side']]}/>}
       <Segment label="View part from" value={pose} onChange={look}
          options={[[ 'orbit','Orbit'],['drive','Side'],['top','Top'],['back','Rear']]}/>
       <div className="brOptions">{body?.slide&&<Switch label="Show insert" value={fitted} set={show}/>}<Switch label="Show stays" value={stays} set={attach}/></div>
     </section>
     <div className="brStage">
       <Viewer camera={camera} parts={parts} orientation={[slot,item.id,left,pose,fitted,stays].join('/')} label="Hardware model"/>
       <div className="brTag">{yoke?item.single?'Drive side only':'Both chainstays':!body?.slide?'Axle bore Ø'+compact(scene.doc.design.g.rearAxle)+' mm':
         fitted&&id?id+' · '+(left?body.pair?.brake:body.pair?.drive):fitted?allowsInserts(item)?'Custom insert · example':'Insert fitted':'Body only'}</div>
       {stays&&<div className="brHint" data-warning={invalid||prompt.startsWith('Unresolved')}>{prompt}</div>}
     </div>
     <footer><div><strong>{replaced?'A placed model overrides the preset on the bike.':'Illustrated model'}</strong>
       <div>{stays&&invalid?'Orange marks unresolved bends. Review the stay shape in Frame.':stays?'Blue shows the chainstays. '+(yoke?'':'Green shows the seatstays. ')+'Check fit on the actual part.':'Check the actual part in Hardware fit before cutting. This preview does not change your drawing.'}</div></div>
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
 const anchors=['cs','ss'].map(id=>{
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
 const {bbWidth}=scene.doc.design.g,r=drive.r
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

export function HardwarePreview({scene,item,slot,children}:Props&{children:React.ReactNode}){
 const [open,set]=useState(false)
 const drive=slot==='yoke'?yokeArm(scene,false):undefined
 const body=slot==='dropout'?dropoutBody(scene):undefined
 if(!drive&&!body)return <>{children}</>
 return <div className="hnFit brPreview">
    <button type="button" className="brOpen" aria-label="Inspect in 3D" onClick={()=>set(true)}>
      {drive?<YokeDrawing scene={scene} drive={drive} left={yokeArm(scene,true)}/>:<DropoutDrawing scene={scene} body={body!}/>}
      <span><b>{drive?'Top · '+(drive.side?'drive':'pair'):'Side · drive'}</b><span><Box size={13}/>Inspect in 3D</span></span>
    </button>
    {open&&<Inspect scene={scene} item={item} slot={slot} close={()=>set(false)}/>}
 </div>
}
