import React,{useEffect,useState,useRef,useMemo} from 'react'
import {ImagePlus,Check,Crosshair,ZoomIn,ZoomOut,RotateCcw,Trash2,ArrowRight,ArrowLeft} from 'lucide-react'
import {useV} from './studio'
import {Button,IconButton,ModalBox,Switch,Segment,Select,Hint,NumberBox} from './Controls'
import {rpc,solveDesign,errorText} from './bridge'
import {type Doc,type Scene,shortName} from './types'
import {readLocalArt} from './localArt'
import {Logo,Decal,Photo} from './Decal'
import {mapHardware,verifyHardware,type Marks,type Location} from './hardwareMap'
import {dist,pt,compact,clamp,fmt} from './math'
import {HardwareMesh,planeOptions,readHardwareMesh,meshPicture,bestPlane} from './hardwareMesh'
import {readStep} from './stepImport'
import {drawingUnits,dxfPick,readDxf,type DxfDrawing} from './hardwareDxf'
import {mergeCylinders,projectCylinders,seatPick,applySeats,type SeatPick,type Seats} from './stepFaces'
import {StepPicker,CylinderLines} from './StepPicker'
import {makeTrace,useTrace,traceSeat,practiceHood,stepsOnArc,roles,asAxle,onPage,type Role,type TraceSpec,type Traces} from './hoodTrace'
import {TraceMarks,TracePanel} from './HoodTracePanel'
import {JointMarksView,JointTracePanel,JointCoordinates} from './JointTracePanel'
import {blankJoint,measureJoint,practiceJoint,lessonJoint,jointCount,jointPrompt,firstPick,type JointKind,type JointMarks,type MarkedJoints} from './jointTrace'
import {fixture,pad,toBody} from './hardwareFit'
import {LandingControls,LandingSketch,useLandings,solvePlacement,targetAngle,longRole} from './TraceLanding'
import {ModelView} from './HardwareModels'
import {packModel,placeModel,modelSize,type ModelSide,type Register} from './partModels'
import './hardwarePoints.css'

type Art=Decal|Photo|DxfDrawing
type Preview={scene:Scene,input:string,base:Doc}
const keys:Location[]=['start','end','zero','cs','ss']
const legend={start:'1',end:'2',zero:'0',cs:'C',ss:'S'}
const color={start:'#6451b8',end:'#6451b8',zero:'#182b48',cs:'#0069be',ss:'#b64517'}

// Two deliberately simple practice drawings, including a real-world
// page size and center marks. Neither describes a product or a cut.
function practice(yoke:boolean){
 const w=yoke?170:76,h=yoke?74:62
 const centers=yoke?[[137,41,17],[29,31,8]]:[[22,40,6],[49,43,7],[35,17,7]]
 const shape=yoke?'M29 20 Q78 20 126 24 A20 20 0 1 1 117 48 L29 42 Q12 31 29 20Z':'M10 35 L26 12 Q34 1 43 10 L50 23 L61 38 Q66 51 53 54 L20 54 Q3 53 10 35Z'
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
   <path d="${shape}" fill="#dfe8f0" stroke="#344765" stroke-width=".5"/>
   ${centers.map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="#344765" stroke-width=".45" fill="${i?'#f4f8fb':'#fff'}"/>
   <path d="M${x-r-2} ${y}h${r*2+4}M${x} ${y-r-2}v${r*2+4}" stroke="#59708a" stroke-width=".24"/>`).join('')}
 </svg>`
 return new File([svg],yoke?'Practice yoke.svg':'Practice dropout.svg',{type:'image/svg+xml'})
}

export function HardwarePoints(){
 const v=useV(),{doc,g,s,stay}=v
 const file=useRef<HTMLInputElement>(null),canvas=useRef<HTMLDivElement>(null)
 const reader=useRef<AbortController|null>(null)
 useEffect(()=>()=>reader.current?.abort(),[])
 const [surface,highlight]=useState(-1),[useB,swap]=useState(false)
 const [picked,bind]=useState<Partial<Record<'cs'|'ss',SeatPick>>>({})
 const [art,show]=useState<Art>(),[sample,example]=useState(false)
 const [mesh,model]=useState<HardwareMesh>(),[plane,orient]=useState('XY'),[invert,upsideDown]=useState(false)
 const [yoke,part]=useState(false),[reverse,flip]=useState(false),[drive,driveOnly]=useState(g.yokeDs)
 const left=(yoke?g.yokeSplit||g.asymmetric:g.asymmetric)&&stay.endsWith('L')
 const [retain,keep]=useState(false),[modelView,inspect]=useState(false),[whole,single]=useState(true)
 const [fixed,anchor]=useState(false)
 const [depth,datum]=useState<Register['depth']>('inner'),[depthOut,place]=useState(0),[flipDepth,turn]=useState(false)
 const [csInset,csDepth]=useState(left?g.leftCsInset:g.csInset)
 const [ssInset,ssDepth]=useState(left?g.leftSsInset:g.ssInset)
 const [width,offset]=useState(g.yokeSplit&&stay==='csL'?g.leftYokeWidth:g.yokeWidth)
 const [manual,mark]=useState<Marks>({}),[active,select]=useState<Location|null>('start')
 const [traces,remember]=useState<Traces>({}),[trace,traceEdit]=useState<TraceSpec>()
 const [joint,measureSeat]=useState<JointMarks>(),[joints,storedSeats]=useState<MarkedJoints>({})
 const [jointDemo,showJointDemo]=useState<JointKind>()
 const tuning=!!(trace||joint)
 const [aim,aimAt]=useState<Role>(),[placing,working]=useState(false),[miss,explain]=useState('')
 const [hoodDemo,teaching]=useState(false)
 const params=useRef<HTMLDivElement>(null)
 const [dxfUnit,units]=useState('')
 const dxf=art&&'dxf' in art?art.dxf:undefined
 const [span,measure]=useState(0),[physical,usePhysical]=useState(false)
 const [snap,snapTo]=useState(true),[zoom,magnify]=useState(1),[busy,lock]=useState(false),[error,report]=useState('')
 const [trial,preview]=useState<Preview>(),[fail,problem]=useState(''),[accepted,accept]=useState(false)
 const w=art?.view[2]??1,h=art?.view[3]??1
 const fileHeight=dxf?drawingUnits[dxfUnit]?.[1]*h:mesh?h:art&&'fileHeight' in art?art.fileHeight:undefined
 const baseline=manual.start&&manual.end?dist(manual.start,manual.end):0
 const shortSpan=baseline<Math.max(w,h)/2000
 const scale=physical&&fileHeight?fileHeight/h:!shortSpan?span/baseline:0
 const sideMode:ModelSide=yoke&&whole&&!drive?'whole':yoke&&drive?'drive':(yoke?g.yokeSplit:g.asymmetric)?left?'left':'drive':'pair'
 const step=!!mesh?.surfaces
 const cylinders=useMemo(()=>mergeCylinders(mesh?.surfaces??[]),[mesh])
 const faces=useMemo(()=>mesh&&step&&physical?projectCylinders(mesh,cylinders,{plane,invert,reverse,depth,out:depthOut,flip:flipDepth,scale,leftWhole:sideMode==='whole'&&left}):[],
   [mesh,cylinders,plane,invert,reverse,depth,depthOut,flipDepth,scale,sideMode,physical,left])
 const current=faces[surface]
 const cal={zero:manual.zero,scale,reverse}
 const arc=useTrace(doc.design,cal,trace)
 const jointNow=joint?measureJoint(joint,cal,yoke):{}
 const measured={cs:joints.cs?measureJoint(joints.cs,cal,yoke):undefined,ss:joints.ss?measureJoint(joints.ss,cal,yoke):undefined}
 const saved={cs:useTrace(doc.design,cal,traces.cs),ss:useTrace(doc.design,cal,traces.ss)}
 const keepXY:Partial<Record<Role,boolean>>={}
 const seats:Seats={}
 const idFor=(k:Role)=>k+(left?'L':'')
 const marks={...manual}
 let traceIssue=''
 for(const k of roles){
   if(joints[k]){
      const q=measured[k]
      if(!q?.feature){traceIssue=q?.issue||'Verify the joint after recalibration.';continue}
      seats[k]=q.feature;marks[k]=q.feature.pin
      continue
   }
   const t=traces[k]
   if(t){
      const {fit,problem}=saved[k]
      if(!fit){traceIssue=problem||'Check the scale and axle for the traced hood.';continue}
      const seat=traceSeat(doc.design,idFor(k),cal,t,fit,manual[k],k==='cs'?csInset:ssInset)
      seats[k]=seat;marks[k]=seat.pin
      if(!manual[k]&&!t.through)keepXY[k]=true
      if(fit.od<=2*t.wall)traceIssue='Check hood wall after the new scale.'
      continue
   }
   const pick=picked[k]
   if(!pick||!faces[pick.n])continue
   const seat=seatPick(faces[pick.n],pick,reverse,yoke)
   if(pick.kind==='hood'&&manual[k]&&cal.zero){
      seat.bodyCenter=toBody(g,pt(...asAxle(seat.pin,cal)))
      seat.pin=pt(manual[k].x,manual[k].y,-(k==='cs'?csInset:ssInset))
   }
   seats[k]=seat;marks[k]=seat.pin
 }
 const depthC=seats.cs?-seats.cs.pin.z:csInset,depthS=seats.ss?-seats.ss.pin.z:ssInset
 const widthC=seats.cs?seats.cs.pin.z:width
 const steps=keys.filter(k=>(!physical||k!=='start'&&k!=='end')&&(!yoke||k!=='ss'))
 const labels={start:'First scale mark',end:'Second scale mark',zero:yoke?'BB center':'Axle center',cs:yoke?'Chainstay joint':'Chainstay point',ss:'Seatstay point'}
 const beginJoint=(k:Role)=>{
   if(!manual.zero||!scale)return
   const settings=joints[k]??(jointDemo?lessonJoint(jointDemo).settings:blankJoint(k,yoke?widthC:k==='cs'?depthC:depthS))
   measureSeat(settings);accept(false);report('');aimAt(undefined);explain('');inspect(false)
   params.current?.scrollTo(0,0)
 }
 const leaveJoint=()=>{measureSeat(undefined);params.current?.scrollTo(0,0)}
 const recordJoint=()=>{
    if(!joint||!jointNow.feature)return
    const k=joint.role
    if(yoke){anchor(true);offset(joint.datum)}
    else if(k==='cs')csDepth(joint.datum)
    else ssDepth(joint.datum)
    storedSeats({...joints,[k]:joint});remember({...traces,[k]:undefined});bind({...picked,[k]:undefined})
    mark({...manual,[k]:undefined});highlight(-1);select(null);accept(false);leaveJoint()
 }
 const beginTrace=(k:Role,existing?:TraceSpec)=>{
   if(!manual.zero||!scale||yoke)return
   traceEdit(existing?{...existing,target:k}:makeTrace(k,pad(doc.design,idFor(k)),hoodDemo))
   accept(false);report('');aimAt(undefined);explain('');inspect(false)
   params.current?.scrollTo(0,0)
 }
 const leaveTrace=()=>{traceEdit(undefined);params.current?.scrollTo(0,0)}
 const recordTrace=()=>{
   if(!trace||!arc.fit||!manual.zero||!scale)return
   const next={...traces},pins={...manual},faces={...picked},sets={...joints}
   for(const k of roles)if(trace.target==='both'||trace.target===k){
      next[k]=trace
      // Copy a previously selected STEP reference before removing the
      // cylinder assignment. A trace can change the surface independently.
      if(trace.through)delete pins[k]
      else if(picked[k]||joints[k]||traces[k]?.through)pins[k]=marks[k]
      const inset=trace.through?-trace.inner-trace.width/2:k==='cs'?depthC:depthS
      if(k==='cs')csDepth(inset);else ssDepth(inset)
      delete faces[k];delete sets[k]
   }
   storedSeats(sets);remember(next);mark(pins);bind(faces);select(null);accept(false);highlight(-1);leaveTrace()
 }
 const releasePoint=(k:Role)=>{
    const current=traces[k]
    if(current?.through)remember({...traces,[k]:{...current,through:false}})
 }
 const resetModel=(atBB:boolean)=>{
   keep(false);inspect(false);single(true);turn(false);datum(atBB?'mid':'inner');place(0)
 }
 const reset=(auto:boolean)=>{
   mark({});bind({});remember({});storedSeats({});measureSeat(undefined);traceEdit(undefined);highlight(-1);swap(false);select(auto?'zero':'start');accept(false);magnify(1);measure(0);usePhysical(auto);flip(false)
 }
 const load=async(f:File,demo=false,lesson=false,demoJoint?:JointKind)=>{
   report('');lock(true);accept(false)
   reader.current?.abort()
   const controller=new AbortController()
   reader.current=controller
   try{
     const source=/\.(?:step|stp)$/i.test(f.name)?await readStep(f,controller.signal):/\.(?:stl|obj)$/i.test(f.name)?await readHardwareMesh(f):undefined
     if(controller.signal.aborted)return
     const axes=source?bestPlane(source):'XY'
     const art=source?meshPicture(source,axes,false):/\.dxf$/i.test(f.name)?await readDxf(f):await readLocalArt(f)
     if(controller.signal.aborted)return
     const declared='dxf' in art?(art as DxfDrawing).dxf.units:''
     units(declared)
     if(!art.view.every(Number.isFinite)||!(art.view[2]>0&&art.view[3]>0))throw Error('The drawing needs a visible page.')
     resetModel(yoke);anchor(!!source);model(source);orient(axes);upsideDown(false);show(art);example(demo);teaching(lesson);showJointDemo(demoJoint);reset(!!declared||!!source?.surfaces||'fileHeight' in art&&!!art.fileHeight)
   }catch(e){if(!controller.signal.aborted)report(errorText(e))}
   finally{if(reader.current===controller){reader.current=null;lock(false)}}
 }
 const direction=(axes:string,down:boolean)=>{
   if(!mesh)return
   try{
     const drawing=meshPicture(mesh,axes,down)
     resetModel(yoke);show(drawing);orient(axes);upsideDown(down);reset(step);report('')
   }catch(e){report(errorText(e))}
 }
 const faceChoice=(n:number)=>{
   highlight(n)
   const c=faces[n]
   // Offer the end facing the part as the shoulder, and the end facing
   // the stay as the mouth. Builders can override this for unusual layouts.
   const forward=c&&(c.b.x-c.a.x)*(reverse?-1:1)>0
   swap(!!c&&((forward===yoke)!==c.face.inward))
 }
 const choose=(k:Location)=>{
   select(k);accept(false);aimAt(undefined);explain('')
   const assignment=k==='cs'||k==='ss'?picked[k]:undefined
   if(assignment){highlight(assignment.n);swap(assignment.useB)}
 }
 const clear=(k:Location)=>{
   if(k==='cs'||k==='ss'){bind({...picked,[k]:undefined});remember({...traces,[k]:undefined});storedSeats({...joints,[k]:undefined})}
   mark({...manual,[k]:undefined});choose(k)
 }
 const pin=(p:import('./types').V,seat?:SeatPick)=>{
   if(!active)return
   if(active==='cs'||active==='ss'){
     storedSeats({...joints,[active]:undefined})
     if(seat)remember({...traces,[active]:undefined})
     else releasePoint(active)
     bind({...picked,[active]:seat})
   }
   mark({...manual,[active]:seat?undefined:p});accept(false);report('')
   const next={...marks,[active]:p}
   select(steps.find(k=>!next[k])??null)
 }
 const fromStep=(seat?:SeatPick)=>{
   if(!current||!active)return
   const p=seat?seatPick(current,seat,reverse,yoke).pin:useB?current.b:current.a
   pin(p,seat)
 }
 const put=(e:React.MouseEvent<SVGSVGElement>)=>{
   const transform=e.currentTarget.getScreenCTM()
   if(!transform||!active&&!tuning&&!aim||!art||busy||placing)return
   let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
   if(aim&&!tuning){
      if(!landing?.study)return
      try{
         const tol=12*scale/Math.hypot(transform.a,transform.b)
         const goal=targetAngle(landing.study,idFor(aim),cal,pt(p.x,p.y),tol)
         void locate(aim,goal)
      }catch(err){explain(errorText(err))}
      return
   }
   // A transformed circle or ellipse in a vector drawing still has a
   // precise center. Compare in screen pixels so zoom preserves control.
   if(snap&&dxf&&!e.altKey){
       const hit=dxfPick(dxf,pt(p.x,p.y),9/Math.hypot(transform.a,transform.b),trace?trace.points.length?'check':'arc':'point')
       if(trace&&hit.picks){traceEdit({...trace,points:hit.picks});return}
       p=new DOMPoint(hit.point.x,hit.point.y)
   }
   if(snap&&!dxf&&'root' in art&&!e.altKey){
     let nearest=10
     for(const c of e.currentTarget.querySelectorAll<SVGCircleElement|SVGEllipseElement>('.hwDrawing :is(circle,ellipse)')){
       if(c.closest('defs,clipPath')||!c.getClientRects().length)continue
       const t=c.getScreenCTM()
       if(!t)continue
       // SVGLength exposes float32. Keep numeric source coordinates at
       // full precision before changing basis, including for small arcs.
       const coord=(a:'cx'|'cy')=>{
          const n=Number(c.getAttribute(a))
          return Number.isFinite(n)?n:c[a].baseVal.value
       }
       const center=new DOMPoint(coord('cx'),coord('cy')).matrixTransform(t)
       const d=Math.hypot(e.clientX-center.x,e.clientY-center.y)
       if(d<nearest){nearest=d;p=center.matrixTransform(transform.inverse())}
     }
   }
   if(snap&&faces.length&&!tuning&&!e.altKey){
     let nearest=10
     for(const c of faces)for(const v of [c.a,c.b]){
       const center=new DOMPoint(v.x,v.y).matrixTransform(transform)
       const d=Math.hypot(e.clientX-center.x,e.clientY-center.y)
       if(d<nearest){nearest=d;p=new DOMPoint(v.x,v.y);highlight(c.n);swap(v===c.b)}
     }
   }
   if(p.x<0||p.x>w||p.y<0||p.y>h)return
   if(joint){
      if(joint.points.length<jointCount(joint))measureSeat({...joint,points:[...joint.points,pt(p.x,p.y)]})
      return
   }
   if(trace){
      if(trace.points.length<32)traceEdit({...trace,points:[...trace.points,pt(p.x,p.y)]})
      return
   }
   pin(pt(p.x,p.y))
 }
 const fineTune=(id:'cs'|'ss',axis:'x'|'y',value:number)=>{
    const p=marks[id],o=marks.zero
    if(!p||!o||!scale)return
    const n=axis==='x'?o.x+value*(reverse?-1:1)/scale:o.y-value/scale
    if(n< -1e-6||n>(axis==='x'?w:h)+1e-6){
       report('That coordinate is outside the drawing. Check the origin and scale.')
       accept(false)
       return
    }
    releasePoint(id);report('');mark({...manual,[id]:{...p,[axis]:n}});accept(false)
 }
 const adjust=(factor:number)=>{
    const el=canvas.current
    if(!el)return
    const n=clamp(zoom*factor,1,8),ratio=n/zoom
    const x=(el.scrollLeft+el.clientWidth/2)*ratio-el.clientWidth/2
    const y=(el.scrollTop+el.clientHeight/2)*ratio-el.clientHeight/2
    magnify(n)
    requestAnimationFrame(()=>el.scrollTo(x,y))
 }
 const input=JSON.stringify({yoke,left,driveOnly:drive,width:widthC,reverse,scale,csInset:depthC,ssInset:depthS,marks,seats,keepXY,precision:!!dxf||!!joints.cs||!!joints.ss||step&&physical||!!traces.cs||!!traces.ss,fixed})
 const calc=useMemo(()=>{
    try{const data=JSON.parse(input);return {mapped:applySeats(mapHardware({doc,s},data),doc,data.seats,data.yoke)}}
    catch(e){return {message:errorText(e)}}
 },[doc,s,input])
 const {mapped}=calc
 useEffect(()=>{
   let live=true
   accept(false);problem('');preview(undefined)
   if(!mapped)return
   const timer=setTimeout(async()=>{
      try{
        const next=await rpc<Doc>('update',{doc,patch:mapped.patch})
        const scene={doc:next,s:await solveDesign(next)}
        verifyHardware(scene,mapped.points,yoke)
        if(live)preview({scene,base:doc,input})
      }catch(e){if(live)problem(errorText(e))}
   },85)
   return()=>{live=false;clearTimeout(timer)}
 },[input,doc,mapped])
 const ready=trial&&trial.input===input&&trial.base===doc&&mapped?trial.scene:undefined
 const onHood=roles.filter(k=>seats[k]?.pick.kind==='hood')
 const landing=useLandings(ready,!!onHood.length)
 const latest=useRef(input)
 latest.current=input
 useEffect(()=>{aimAt(undefined);explain('')},[input,modelView])
 const locate=async(k:Role,angle?:number)=>{
   if(!ready||placing||!cal.zero)return
   const id=idFor(k)
   accept(false);working(true);explain('')
   try{
      const point=await solvePlacement(ready,angle==null?{id,center:true}:{id,angle})
      if(input!==latest.current)return
      const p=onPage(point,cal)
      releasePoint(k);mark({...manual,[k]:p})
      if(k==='cs')csDepth(-p.z);else ssDepth(-p.z)
      select(null);aimAt(undefined)
   }catch(err){if(input===latest.current)explain(errorText(err))}
   finally{working(false)}
 }
 const registered=useMemo(()=>{
    if(!retain||!mesh||!marks.zero||!ready||!scale)return {}
    try{
       const part=packModel(ready,mesh,{mount:yoke?'yoke':'dropout',side:sideMode,plane,invert,reverse,scale,zero:marks.zero,depth,out:depthOut,flip:flipDepth})
       const models=placeModel(doc.drawing.models,part)
       return {part,models,replaces:models.length<=(doc.drawing.models?.length||0)}
    }catch(e){return {error:errorText(e)}}
 },[ready,mesh,retain,marks.zero,scale,plane,invert,reverse,yoke,sideMode,depth,depthOut,flipDepth,doc])
 useEffect(()=>{accept(false)},[retain,depth,depthOut,flipDepth,sideMode])
 const fitRows=(ready?.s.stayJoints||[]).filter(f=>f.spec.end===(yoke?'B':'A')&&mapped?.points.some(p=>p.id===f.spec.id)&&!!seats[f.spec.id.startsWith('cs')?'cs':'ss'])
 const changed=mapped?.affected??[]
 const errors=ready?.s.issues.filter(q=>q.level==='error')??[]
 const issues=ready?.s.issues.filter(q=>q.level==='warning'&&(changed.includes(q.area)||!s.issues.some(i=>i.text===q.text&&i.area===q.area)))??[]
 const save=async(review=false)=>{
    if(!mapped||!accepted||!ready||busy||placing||aim||error||tuning||traceIssue||retain&&!registered.models)return
    lock(true)
    if(!await v.tryPatch(mapped.patch,true,doc,registered.models?{models:registered.models}:undefined)){lock(false);return}
    if(review){
       v.setStay(mapped.points[0].id);v.setEnd(yoke?'B':'A');v.setModal('hardwareFit')
    }else v.dismiss()
 }
 const r=Math.max(w/124,h/68)/zoom
 const artStyle=useMemo(()=>({...doc.style,badgeArt:art??null,badgeMode:'original' as const,badgeHeight:h}),[doc.style,art,h])
 const side=yoke?drive?'Drive side only':g.yokeSplit?left?'Left joint only':'Drive joint only':left?'Both sides · left reference':'Both sides · drive reference':g.asymmetric?left?'Left side only':'Drive side only':'Both sides · mirrored'
 const msg=error||traceIssue||calc.message||fail||registered.error||landing?.issue
 const hold=!!msg||!!aim||placing
 const traceRole:Role=yoke?'cs':active==='cs'||active==='ss'?active:seats.cs&&!seats.ss?'ss':seats.ss&&!seats.cs?'cs':stay.startsWith('ss')?'ss':'cs'
 const overJoint=trace&&roles.some(k=>(trace.target===k||trace.target==='both')&&!!(joints[k]||fixture(doc.design,idFor(k),'A')||picked[k]&&picked[k]?.kind!=='hood'))
 const replacing=!!joint&&!!(picked[joint.role]||traces[joint.role]||!yoke&&pad(doc.design,idFor(joint.role))||fixture(doc.design,idFor(joint.role),yoke?'B':'A'))
 const adding=!!trace&&!!arc.fit&&trace.width>=.1&&trace.wall>=.1&&2*trace.wall<arc.fit.od
 return <ModalBox units title="Locate hardware points" tag="Stay design  /  Side drawing" extra="axleDialog hardwareDialog" wide foot={<>
    <div className="hardwareScope">{side}</div>
    <span className="grow"/>
    {joint?<><Button kind="quiet" onClick={leaveJoint}>Cancel joint</Button>
      <Button kind="primary" icon={Check} disabled={!jointNow.feature} onClick={recordJoint}>Use measured {joint.kind}</Button></>:trace?<><Button kind="quiet" onClick={leaveTrace}>Cancel trace</Button><Button kind="primary" icon={Check} disabled={!adding} onClick={recordTrace}>Use traced hood</Button></>:<>
    <Switch label="I checked scale, side and depth" value={accepted} disabled={!ready||hold||retain&&!registered.models} set={accept}/>
    <Button kind="quiet" onClick={v.dismiss}>Cancel</Button>
    {(seats.cs||seats.ss)&&<Button className="stepReview" disabled={!ready||hold||busy||!accepted||retain&&!registered.models} onClick={()=>save(true)}>Apply & review fit</Button>}
    <Button icon={Check} kind="primary" disabled={!ready||hold||busy||!accepted||retain&&!registered.models} onClick={()=>save()}>{errors.length?'Apply as layout':'Apply points'}</Button></>}
 </>}>
 <input ref={file} type="file" hidden aria-label="Choose hardware drawing" accept=".svg,.png,.jpg,.jpeg,.webp,.dxf,.stl,.obj,.step,.stp" onChange={e=>{
    const f=e.target.files?.[0];e.target.value='';if(f)void load(f)
 }}/>
 <div className="axleGrid">
   <div className="axleMain">
    <div className="flexrow">
     {joint?<b>{yoke?'Chainstay yoke':'Dropout'} · measure the {joint.kind}</b>:trace?<b>Dropout · trace the outer surface</b>:<Segment label="Hardware type" options={[['axle','Dropout'],['bb','Chainstay yoke']]} value={yoke?'bb':'axle'} onChange={k=>{
       if(busy||yoke===(k==='bb'))return
       resetModel(k==='bb');part(k==='bb');show(undefined);model(undefined);example(false);report('');reset(false)
     }}/>}
     <span className="grow"/>
     {!tuning&&mesh&&retain&&<Button disabled={!registered.part} onClick={()=>inspect(!modelView)}>{modelView?'Pick points':'Preview in 3D'}</Button>}
     {!tuning&&art&&<Button icon={ImagePlus} disabled={busy} onClick={()=>file.current?.click()}>Change drawing</Button>}
    </div>
    {busy&&reader.current?<div className="mapEmpty" role="status"><b>Reading the part on this computer…</b><Button onClick={()=>reader.current?.abort()}>Cancel import</Button></div>:!art?<div className="mapEmpty">
      <div className="mapIcon"><Crosshair size={32}/></div>
      <h2>Start with a drawing or a CAD part</h2>
      <p>Use a flat drawing of the {yoke?'yoke with its bottom bracket':'dropout with its axle'} in riding position, or project a 3D part. STEP files can also supply bore centers, hood radii and plug dimensions.</p>
      <Button kind="primary" icon={ImagePlus} disabled={busy} onClick={()=>file.current?.click()}>Open side drawing</Button>
      <small>STEP, STP, STL, OBJ, DXF, outlined SVG, PNG, JPEG or WebP</small>
      <div className="traceDemos"><Button kind="quiet" disabled={busy} onClick={()=>load(practice(yoke),true)}>Try a practice {yoke?'yoke':'dropout'}</Button>
      {yoke?(['plug','socket'] as const).map(kind=><Button key={kind} disabled={busy} onClick={()=>load(practiceJoint(kind),true,false,kind)}>Try a {kind}</Button>):
      <Button disabled={busy} onClick={()=>load(practiceHood(),true,true)}>Try a round hood</Button>}</div>
    </div>:modelView&&registered.part&&ready?<ModelView scene={ready} part={registered.part}/>:<>
     <div className="mapHeader">
       <b title={art.name}>{art.name}</b><span className="grow"/>
       {('root' in art||!!faces.length)&&<Switch label={dxf?'Snap to DXF':'Snap to centers'} value={snap} set={snapTo}/>}
       <IconButton icon={ZoomOut} title="Zoom out drawing" disabled={zoom<=1} onClick={()=>adjust(.5)}/><small>{zoom*100}%</small>
       <IconButton icon={ZoomIn} title="Zoom in drawing" disabled={zoom>=8} onClick={()=>adjust(2)}/>
       {!tuning&&<IconButton icon={RotateCcw} title="Clear points and scale" onClick={()=>reset(step||!mesh&&!!fileHeight)}/>}

     </div>
     {mesh&&!tuning&&<div className="mapMesh">
       <Select label="Projection" inline value={plane} set={p=>direction(p,invert)} options={planeOptions}/>
       <Switch label="Invert up" value={invert} set={b=>direction(plane,b)}/>
     </div>}
     <div className={'hwPointCanvas'+(tuning?' tracing':mesh?' meshView':'')} ref={canvas}>
       <svg aria-label="Hardware side drawing" viewBox={mesh?`${-w*.04} ${-h*.04} ${w*1.08} ${h*1.08}`:`0 0 ${w} ${h}`} onClick={put} style={{width:zoom*100+'%',height:zoom*100+'%',cursor:active||tuning||aim?'crosshair':'default'}}>
         <g className="hwDrawing" transform={`translate(${w/2} ${h/2}) scale(1 -1)`}><Logo style={artStyle} id="hardware-ref" badge/></g>
         {!tuning&&!aim&&!!faces.length&&snap&&<CylinderLines rows={faces} current={current} choose={faceChoice} reverse={reverse} r={r} useB={useB}/>}
         {joint?<JointMarksView value={joint} r={r} scale={scale} reading={jointNow}/>:!trace&&roles.map(k=>joints[k]&&measured[k]?.feature?<JointMarksView key={k} value={joints[k]} reading={measured[k]!} scale={scale} r={r} assigned/>:null)}
         {!joint&&(trace?<TraceMarks trace={trace} fit={arc.fit} r={r} cal={cal}/>:roles.map(k=>traces[k]&&saved[k].fit?<TraceMarks key={k} trace={traces[k]} fit={saved[k].fit} r={r} cal={cal} assigned/>:null))}
         {!tuning&&landing?.study&&ready&&onHood.map(k=><LandingSketch key={k} study={landing.study!} id={idFor(k)} r={r} cal={cal} placing={aim===k} scene={ready}/>)}
         {steps.map(k=>{
           if((tuning||aim)&&k!=='zero')return null
           const p=marks[k],from=k==='end'?marks.start:k==='cs'||k==='ss'?marks.zero:undefined
           if(!p)return null
           const x=p.x+(p.x>w-8*r?-3.8:3.8)*r,y=p.y+(p.y<8*r?3.8:-3.8)*r
           return <g key={k} data-pin={k} fill={color[k]}>
             {from&&<line x1={p.x} y1={p.y} x2={from.x} y2={from.y} stroke={color[k]} strokeDasharray={`${r} ${r*.5}`} strokeWidth={r*.35}/>}
             <circle cx={p.x} cy={p.y} r={1.7*r} fill="none" stroke="white" strokeWidth={.9*r}/>
             <circle cx={p.x} cy={p.y} r={1.7*r} fill="none" stroke={color[k]} strokeWidth={.45*r}/>
             <circle cx={p.x} cy={p.y} r={.48*r}/>
             <circle cx={x} cy={y} r={2.3*r}/>
             <text x={x} y={y} fill="white" textAnchor="middle" dy=".35em" fontWeight={700} fontSize={r*2.4}>{legend[k]}</text>
           </g>
         })}
       </svg>
     </div>
     <div className="mapPrompt"><Crosshair size={16}/>{joint?jointPrompt(joint):jointDemo&&marks.zero&&!joints.cs?'Choose Measure plug or socket to follow the colored dots.':aim?<>Click the highlighted arc to place the {longRole(aim)}.<button className="textlink" onClick={()=>{aimAt(undefined);explain('')}}>Cancel pick</button></>:trace?(trace.points.length>=32?'All 29 checks used.':!trace.points.length&&snap&&dxf?.curves.length?'Click a DXF arc or hold Alt to pick by hand.':stepsOnArc[Math.min(3,trace.points.length)]):hoodDemo&&marks.zero&&!traces.cs&&!traces.ss?'Choose Trace a hood to follow the blue or orange dots.':active?(faces.length?'Select a STEP face or mark the ':'Click the ')+labels[active].toLowerCase()+(faces.length?'.':' on the drawing.'):onHood.length?'C and S mark stay references. The solid dots show actual landings.':'Choose any point to relocate it.'}
      <span className="grow"/>{reverse?<ArrowLeft size={16}/>:null}Front{reverse?null:<ArrowRight size={16}/>}</div>
     {joint&&<JointCoordinates value={joint} cal={cal} yoke={yoke} reading={jointNow} edit={measureSeat}/> }
     {!tuning&&!aim&&!!faces.length&&<StepPicker assigned={active==='cs'||active==='ss'?picked[active]:undefined} rows={faces} current={current} choose={faceChoice} target={active} yoke={yoke} put={fromStep} useB={useB} swap={swap}/>}
     {!tuning&&step&&physical&&(!faces.length||mesh?.skipped)&&<small>{!faces.length?'No analytic cylinders found. Use the drawing to mark points.':'Showing the available cylinders. Some faces were skipped.'}</small>}
     {sample&&!tuning&&!aim&&!onHood.length&&<small>{jointDemo?'Practice · BB at right. Blue is the '+(jointDemo==='plug'?'shoulder':'mouth')+'. Orange is the '+(jointDemo==='plug'?'plug tip.':'bottom of the bore.'):hoodDemo?'Practice · axle at left. Lower blue arc for the chainstay, orange for the seatstay.':yoke?'Practice · BB at right, attachment at left.':'Practice · axle at left, chainstay at lower right, seatstay above.'} These points are for learning only.</small>}
    </>}
    {!tuning&&miss&&<Hint warning>{miss}</Hint>}
    {!tuning&&msg&&<div role="alert"><Hint warning>{msg}{error&&art&&<> <button className="textlink" onClick={()=>{report('');accept(false)}}>Keep this drawing</button></>}</Hint></div>}
    {!tuning&&mapped&&<div className="mapOutput">
      <table className="table"><thead><tr><th>Point</th><th>Forward</th><th>Up</th><th>{yoke?'From center':'In from face'}</th><th>Centerline · mm</th></tr></thead><tbody>
       {mapped.points.map(({id,point,depth})=>{
         const role=id.startsWith('cs')?'cs':'ss'
         return <tr key={id}><td>{shortName(id)}</td>
           <td><NumberBox label={labels[role]+' forward'} v={point.x} disabled={!!picked[role]||!!joints[role]} digits={3} unit="" set={x=>fineTune(role,'x',x)}/></td>
           <td><NumberBox label={labels[role]+' up'} v={point.y} disabled={!!picked[role]||!!joints[role]} digits={3} unit="" set={y=>fineTune(role,'y',y)}/></td>
           <td>{fmt(depth,2)}</td><td>{fmt(s.tubes[id].length,1)} → {ready?fmt(ready.s.tubes[id].length,1):'…'}</td>
         </tr>
       })}
      </tbody></table>
      {fitRows.map(f=>{
        const k=f.spec.id.startsWith('cs')?'cs':'ss',a=picked[k]??seats[k]?.pick
        if(!a)return null
        const b=a.kind==='plug'
        return <div key={f.spec.id} className="stepReading">
          <b>{b?'Plug OD':'Socket ID'} {compact(f.spec.diameter,3)} mm</b>
          <span>{compact(f.engagement,3)} mm overlap</span>
          <span>{f.clearance==null?'Check profile':compact(f.clearance,3)+' mm Ø clearance'}</span>
          {f.deviation>90&&a.n<0?<button className="textlink" onClick={()=>beginJoint(k)}>Check {firstPick(b?'plug':'socket').toLowerCase()} order</button>:f.deviation>90?<button className="textlink" onClick={()=>{bind({...picked,[k]:{...a,useB:!a.useB}});highlight(a.n);swap(!a.useB);accept(false)}}>Reverse {b?'shoulder':'mouth'} end</button>
          :<span>{f.deviation>1e-5?compact(f.deviation,5)+'° mismatch':'Axis aligned'}</span>}
        </div>
      })}
      {yoke&&<small>{fixed?'From BB · rearward':'Along stay axis · length'} {compact((mapped.patch.g!.leftYokeLength??mapped.patch.g!.yokeLength)!)} mm · rise {compact((mapped.patch.g!.leftYokeRise??mapped.patch.g!.yokeRise)!)} mm</small>}
      {ready&&<><Hint warning={!!errors.length||!!issues.length}>{errors.length?'Layout only · '+errors[0].text+' Resolve all errors before cutting.':(issues[0]?.text||'Solved endpoints agree with the drawing.')+' Check clearances and tube ends before cutting.'}</Hint></>}
    </div>}
   </div>
   <div className="axleParams" ref={params}>
    {joint?<JointTracePanel value={joint} reading={jointNow} yoke={yoke} demo={!!jointDemo} replacing={replacing}
      edit={q=>q.role&&q.role!==joint.role?beginJoint(q.role):measureSeat({...joint,...q})}/>:trace?<TracePanel dxf={dxf} scale={scale} trace={trace} fit={arc.fit} problem={arc.problem} demo={hoodDemo} slider={g.sliderModel!=='fixed'} edit={q=>traceEdit({...trace,...q})} replacing={!!overJoint}/>:<>
    <h3>1 · Set the scale</h3>
    <small>{step?'STEP is converted to millimeters. Verify the projection, dimensions and depth datum.':mesh?'Confirm the view and model units. Changing axes clears your picks.':'Keep the bike level and upright. Use the same axle position as your design.'}</small>
    <Segment label="Bike faces" value={reverse?'left':'right'} options={[['left','← Front'],['right','Front →']]} onChange={x=>flip(x==='left')}/>
    {dxf?<><Select label="DXF units" inline value={dxfUnit} set={k=>{units(k);reset(!!k)}}
       options={[[ '', 'Calibrate two points'],...Object.entries(drawingUnits).map(([k,[unit]])=>[k,unit+(dxf.units===k?' · file':'')] as [string,string])]}/>
       <small>{dxf.lines} lines · {dxf.curves.length} arcs · {dxf.circles.length} {dxf.circles.length===1?'circle':'circles'}. {dxf.units?'Verify the declared units on the actual part.':'No recognized units. Choose units or calibrate.'} Changing units clears the picks.</small>
       {!!dxf.notes.length&&<Hint warning>{dxf.notes.join(' ')}</Hint>}</>:fileHeight&&<Switch label={mesh?'1 model unit = 1 mm':'Use SVG page size'} sub={compact(fileHeight*w/h)+' × '+compact(fileHeight)+(mesh&&!physical?' model units':' mm · verify 1:1')} value={physical} set={b=>{usePhysical(b);select(b?'zero':'start');mark({});bind({});remember({});storedSeats({});highlight(-1);measure(0);accept(false)}}/>}
    {!physical&&<NumberBox label="Known distance" v={span} min={.001} max={10000} digits={3} set={measure}/>}
    {!physical&&<small>Click both ends of that dimension. A longer span improves precision.</small>}
    {!!marks.start&&!!marks.end&&shortSpan&&<Hint warning>Separate the two scale marks.</Hint>}
    {!!marks.start&&!!marks.end&&!shortSpan&&!span&&<Hint warning>Enter the distance between marks 1 and 2 in millimeters.</Hint>}
    <h3>2 · Pick the centers</h3>
    {!yoke&&<small>Pick either stay or both. An unmarked stay keeps its values.</small>}
    <div className="mapSteps">
     {steps.map(k=><div key={k}>
       <button disabled={!art} className={active===k?'active':''} aria-pressed={active===k} aria-label={labels[k]} onClick={()=>k!=='cs'&&k!=='ss'||!joints[k]?choose(k):beginJoint(k)}><i style={{background:color[k]}}>{legend[k]}</i>{labels[k]}{(k==='cs'||k==='ss')&&joints[k]?' · '+joints[k]!.kind:(k==='cs'||k==='ss')&&traces[k]?' · traced':(k==='cs'||k==='ss')&&seats[k]?' · '+seats[k]!.pick.kind+' #'+(seats[k]!.pick.n+1):''}<span className="grow"/>{marks[k]&&<Check size={15}/>}</button>
       {marks[k]&&<IconButton title={'Remove '+labels[k]} icon={Trash2} size={14} onClick={()=>clear(k)}/>}
     </div>)}
    </div>
    {!!onHood.length&&<div className="landingTools">
      {landing?.study?onHood.map(k=><LandingControls key={k} study={landing.study!} k={k} id={idFor(k)} moving={aim===k} busy={placing}
       place={()=>{accept(false);select(null);explain('');aimAt(aim===k?undefined:k)}}
       center={()=>locate(k)}/>):ready&&!landing?.issue?<small>Checking the landing…</small>:null}
    </div>}
    {art&&!yoke&&<div className="traceTools">
      <Button disabled={!marks.zero||!scale} onClick={()=>beginTrace(traceRole)}>Trace a hood</Button>
      {roles.map(k=>{const t=traces[k],f=saved[k].fit
        return t?<button key={k} className="textlink" disabled={!marks.zero||!scale} onClick={()=>beginTrace(k,t)}>Edit {k==='cs'?'chainstay':'seatstay'} arc{f?' · Ø'+compact(f.od,3)+' × '+compact(f.arc,2)+'°':''}</button>:null
      })}
      <small>{!marks.zero||!scale?'Set scale and axle first.':onHood.length?'Red shows cut points outside the pad limits. Green is within the limits.':dxf?.curves.length?'Pick a DXF arc or mark the ends and a point between them.':'Pick three points on the rounded outer edge.'}</small>
    </div>}
    {art&&<div className="traceTools">
      <Button disabled={!marks.zero||!scale} onClick={()=>beginJoint(traceRole)}>Measure plug or socket</Button>
      {roles.map(k=>joints[k]?<button key={k} disabled={!marks.zero||!scale} className="textlink" onClick={()=>beginJoint(k)}>Edit {yoke?'yoke':longRole(k)} {joints[k]!.kind} · {compact(seats[k]?.width??0,3)} mm</button>:null)}
    </div>}
    <h3>3 · Enter measured depth</h3>
    {yoke?<><NumberBox label="From center plane" v={widthC} disabled={!!seats.cs} min={0} set={offset}/><Switch label="Lock yoke to BB" disabled={!!joints.cs} value={fixed} set={anchor} sub={fixed?'Fix it in this orientation when a dropout moves.':'Follow changes to the chainstay angle.'}/><Switch label="Drive side only" value={drive} set={driveOnly}/></>:<>
      <NumberBox label="Chainstay inset" v={depthC} disabled={!marks.cs||!!picked.cs||!!joints.cs} set={n=>{releasePoint('cs');csDepth(n)}}/>
      <NumberBox label="Seatstay inset" v={depthS} disabled={!marks.ss||!!picked.ss||!!joints.ss} set={n=>{releasePoint('ss');ssDepth(n)}}/>
      <small>From the hub face, positive toward the center. Negative puts the point outside.</small>
    </>}
    {(joints.cs||joints.ss)&&<small>Measured from the {joints.cs?.kind==='plug'||joints.ss?.kind==='plug'?'shoulder of the plug':'mouth of the socket'}. Open Hardware fit for the actual cut and fit checks.</small>}
    {(traces.cs||traces.ss)&&<small>Adjust the point or inset without moving the traced surface. Choose Apply & review fit for the actual landing.</small>}
    {(picked.cs||picked.ss)&&<small>STEP sets the point and depth. {seats.cs?.pick.kind==='hood'||seats.ss?.pick.kind==='hood'?'Use Apply & review fit to move a stay on the hood.':'Verify the shoulder or mouth, side and insertion before confirming the joint.'}</small>}
    {!!mapped?.patch.hoods?.length&&<Hint warning>Affected flanges return to draft for a fresh contact check.</Hint>}
    {!!mapped?.patch.stayJoints?.length&&<Hint warning>Changed plug and socket dimensions need a fresh fit check.</Hint>}
    {mesh&&<>
       <h3>4 · Model on the bike</h3>
       <Switch label="Keep 3D model" value={retain} set={on=>{keep(on);inspect(false)}} sub="Embed the shape in this bike file. Anyone with the file can recover the mesh."/>
       {(retain||step&&physical)&&<>
        {yoke&&!drive&&<Switch label="One complete yoke" value={whole} set={b=>{single(b);datum(b?'mid':'inner')}} sub={whole?'Place the model once across the center.':g.yokeSplit?'Use this hand only.':'Mirror this half to the other side.'}/>}
        <Select label="Depth reference" inline value={depth} set={v=>datum(v as Register['depth'])} options={[[ 'inner',sideMode==='whole'?'Non-drive face':'Inner face'],['mid','Mid-plane'],['outer',sideMode==='whole'?'Drive face':'Outer face']]}/>
        <NumberBox label={yoke?'Datum from center':'Datum from hub'} min={-1000} max={1000} v={depthOut} digits={3} set={place}/>
        <Switch label="Reverse depth" value={flipDepth} set={turn} sub={sideMode==='whole'?'Positive points to the drive side.':'Positive points away from the wheel.'}/>
        <small>{scale>0?compact(modelSize(mesh,plane)*scale,3)+' mm total depth. ':''}{registered.part?registered.part.faces.toLocaleString()+' triangles. ':''}{step?'The depth datum positions both the model and assigned STEP faces.':'The depth datum locates the model. Measured point depths locate the stays.'}</small>
        {registered.replaces&&<Hint warning>Applying replaces the reference for this mount and side. Undo restores it.</Hint>}
       </>}
    </>}
    <Hint>{yoke?'This enables the yoke and sets F to zero.':'Check the measured pad in Hardware fit.'} Pick the shoulder, socket mouth or cut according to that joint’s reference. {retain?'Model for visual checks only.':'Only the dimensions are saved.'}</Hint>
    </>}
   </div>
 </div>
 </ModalBox>
}
