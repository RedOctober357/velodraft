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
import './hardwarePoints.css'

type Art=Decal|Photo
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
 const [art,show]=useState<Art>(),[sample,example]=useState(false)
 const [mesh,model]=useState<HardwareMesh>(),[plane,orient]=useState('XY'),[invert,upsideDown]=useState(false)
 const [yoke,part]=useState(false),[reverse,flip]=useState(false),[drive,driveOnly]=useState(g.yokeDs)
 const left=g.asymmetric&&stay.endsWith('L')
 const [csInset,csDepth]=useState(left?g.leftCsInset:g.csInset)
 const [ssInset,ssDepth]=useState(left?g.leftSsInset:g.ssInset)
 const [width,offset]=useState(g.yokeWidth)
 const [marks,mark]=useState<Marks>({}),[active,select]=useState<Location|null>('start')
 const [span,measure]=useState(0),[physical,usePhysical]=useState(false)
 const [snap,snapTo]=useState(true),[zoom,magnify]=useState(1),[busy,lock]=useState(false),[error,report]=useState('')
 const [trial,preview]=useState<Preview>(),[fail,problem]=useState(''),[accepted,accept]=useState(false)
 const w=art?.view[2]??1,h=art?.view[3]??1
 const fileHeight=mesh?h:art&&'fileHeight' in art?art.fileHeight:undefined
 const baseline=marks.start&&marks.end?dist(marks.start,marks.end):0
 const shortSpan=baseline<Math.max(w,h)/2000
 const scale=physical&&fileHeight?fileHeight/h:!shortSpan?span/baseline:0
 const steps=keys.filter(k=>(!physical||k!=='start'&&k!=='end')&&(!yoke||k!=='ss'))
 const labels={start:'First scale mark',end:'Second scale mark',zero:yoke?'BB center':'Axle center',cs:yoke?'Chainstay socket':'Chainstay point',ss:'Seatstay point'}
 const reset=(auto:boolean)=>{
   mark({});select(auto?'zero':'start');accept(false);magnify(1);measure(0);usePhysical(auto);flip(false)
 }
 const load=async(f:File,demo=false)=>{
   report('');lock(true)
   try{
     const source=/\.(?:stl|obj)$/i.test(f.name)?await readHardwareMesh(f):undefined
     const axes=source?bestPlane(source):'XY'
     const art=source?meshPicture(source,axes,false):await readLocalArt(f)
     if(!art.view.every(Number.isFinite)||!(art.view[2]>0&&art.view[3]>0))throw Error('The drawing needs a visible page.')
     model(source);orient(axes);upsideDown(false);show(art);example(demo);reset('fileHeight' in art&&!!art.fileHeight)
   }catch(e){report(errorText(e))}
   finally{lock(false)}
 }
 const direction=(axes:string,down:boolean)=>{
   if(!mesh)return
   try{
     const drawing=meshPicture(mesh,axes,down)
     show(drawing);orient(axes);upsideDown(down);reset(false);report('')
   }catch(e){report(errorText(e))}
 }
 const choose=(k:Location)=>{
   select(k);accept(false)
 }
 const put=(e:React.MouseEvent<SVGSVGElement>)=>{
   const transform=e.currentTarget.getScreenCTM()
   if(!transform||!active||!art||busy)return
   let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
   // A transformed circle or ellipse in a vector drawing still has a
   // precise center. Compare in screen pixels so zoom preserves control.
   if(snap&&'root' in art&&!e.altKey){
     let nearest=10
     for(const c of e.currentTarget.querySelectorAll<SVGCircleElement|SVGEllipseElement>('.hwDrawing :is(circle,ellipse)')){
       if(c.closest('defs,clipPath')||!c.getClientRects().length)continue
       const t=c.getScreenCTM()
       if(!t)continue
       const center=new DOMPoint(c.cx.baseVal.value,c.cy.baseVal.value).matrixTransform(t)
       const d=Math.hypot(e.clientX-center.x,e.clientY-center.y)
       if(d<nearest){nearest=d;p=center.matrixTransform(transform.inverse())}
     }
   }
   if(p.x<0||p.x>w||p.y<0||p.y>h)return
   const next={...marks,[active]:pt(p.x,p.y)}
   mark(next);accept(false);report('')
   select(steps.find(k=>!next[k])??null)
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
    report('');mark({...marks,[id]:{...p,[axis]:n}});accept(false)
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
 const input=JSON.stringify({yoke,left,driveOnly:drive,width,reverse,scale,csInset,ssInset,marks})
 const calc=useMemo(()=>{
    try{return {mapped:mapHardware({doc,s},JSON.parse(input))}}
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
 const changed=mapped?.affected??[]
 const errors=ready?.s.issues.filter(q=>q.level==='error')??[]
 const issues=ready?.s.issues.filter(q=>q.level==='warning'&&(changed.includes(q.area)||!s.issues.some(i=>i.text===q.text&&i.area===q.area)))??[]
 const save=async()=>{
    if(!mapped||!accepted||!ready||busy||error)return
    lock(true)
    await v.patch(mapped.patch,true,doc)
    v.dismiss()
 }
 const r=Math.max(w/124,h/68)/zoom
 const artStyle=useMemo(()=>({...doc.style,badgeArt:art??null,badgeMode:'original' as const,badgeHeight:h}),[doc.style,art,h])
 const side=yoke?drive?'Drive side only':left?'Both sides · left reference':'Both sides · drive reference':g.asymmetric?left?'Left side only':'Drive side only':'Both sides · mirrored'
 const msg=error||calc.message||fail
 return <ModalBox title="Locate hardware points" tag="Stay design  /  Side drawing" extra="axleDialog hardwareDialog" wide foot={<>
    <div className="hardwareScope">{side}</div>
    <span className="grow"/><Switch label="I checked scale, side and depth" value={accepted} disabled={!ready||!!msg} set={accept}/>
    <Button kind="quiet" onClick={v.dismiss}>Cancel</Button>
    <Button icon={Check} kind="primary" disabled={!ready||!!msg||busy||!accepted} onClick={save}>{errors.length?'Apply as layout':'Apply points'}</Button>
 </>}>
 <input ref={file} type="file" hidden aria-label="Choose hardware drawing" accept=".svg,.png,.jpg,.jpeg,.webp,.stl,.obj" onChange={e=>{
    const f=e.target.files?.[0];e.target.value='';if(f)void load(f)
 }}/>
 <div className="axleGrid">
   <div className="axleMain">
    <div className="flexrow">
     <Segment label="Hardware type" options={[['axle','Dropout'],['bb','Chainstay yoke']]} value={yoke?'bb':'axle'} onChange={k=>{
       if(busy||yoke===(k==='bb'))return
       part(k==='bb');show(undefined);model(undefined);example(false);report('');reset(false)
     }}/>
     <span className="grow"/>
     {art&&<Button icon={ImagePlus} disabled={busy} onClick={()=>file.current?.click()}>Change drawing</Button>}
    </div>
    {!art?<div className="mapEmpty">
      <div className="mapIcon"><Crosshair size={32}/></div>
      <h2>Start with a side view or a mesh</h2>
      <p>Use a flat drawing of the {yoke?'yoke with its bottom bracket':'dropout with its axle'} in riding position, or choose the side view of a mesh. Include a known distance for scale.</p>
      <Button kind="primary" icon={ImagePlus} disabled={busy} onClick={()=>file.current?.click()}>Open side drawing</Button>
      <small>STL, OBJ, outlined SVG, PNG, JPEG or WebP</small>
      <Button kind="quiet" disabled={busy} onClick={()=>load(practice(yoke),true)}>Try a practice {yoke?'yoke':'dropout'}</Button>
    </div>:<>
     <div className="mapHeader">
       <b title={art.name}>{art.name}</b><span className="grow"/>
       {'root' in art&&<Switch label="Snap to centers" value={snap} set={snapTo}/>}
       <IconButton icon={ZoomOut} title="Zoom out drawing" disabled={zoom<=1} onClick={()=>adjust(.5)}/><small>{zoom*100}%</small>
       <IconButton icon={ZoomIn} title="Zoom in drawing" disabled={zoom>=8} onClick={()=>adjust(2)}/>
       <IconButton icon={RotateCcw} title="Clear points and scale" onClick={()=>reset(!mesh&&!!fileHeight)}/>
     </div>
     {mesh&&<div className="mapMesh">
       <Select label="Projection" inline value={plane} set={p=>direction(p,invert)} options={planeOptions}/>
       <Switch label="Invert up" value={invert} set={b=>direction(plane,b)}/>
     </div>}
     <div className={'hwPointCanvas'+(mesh?' meshView':'')} ref={canvas}>
       <svg aria-label="Hardware side drawing" viewBox={mesh?`${-w*.04} ${-h*.04} ${w*1.08} ${h*1.08}`:`0 0 ${w} ${h}`} onClick={put} style={{width:zoom*100+'%',height:zoom*100+'%',cursor:active?'crosshair':'default'}}>
         <g className="hwDrawing" transform={`translate(${w/2} ${h/2}) scale(1 -1)`}><Logo style={artStyle} id="hardware-ref" badge/></g>
         {steps.map(k=>{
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
     <div className="mapPrompt"><Crosshair size={16}/>{active?'Click the '+labels[active].toLowerCase()+' on the drawing.':'Choose any point to relocate it.'}
      <span className="grow"/>{reverse?<ArrowLeft size={16}/>:null}Front{reverse?null:<ArrowRight size={16}/>}</div>
     {sample&&<small>{yoke?'Practice · BB at right, socket at left.':'Practice · axle at left, chainstay at lower right, seatstay above.'} These points are for learning only.</small>}
    </>}
    {msg&&<div role="alert"><Hint warning>{msg}{error&&art&&<> <button className="textlink" onClick={()=>{report('');accept(false)}}>Keep this drawing</button></>}</Hint></div>}
    {mapped&&<div className="mapOutput">
      <table className="table"><thead><tr><th>Point</th><th>Forward</th><th>Up</th><th>{yoke?'From center':'In from face'}</th><th>Centerline · mm</th></tr></thead><tbody>
       {mapped.points.map(({id,point,depth})=>{
         const role=id.startsWith('cs')?'cs':'ss'
         return <tr key={id}><td>{shortName(id)}</td>
           <td><NumberBox label={labels[role]+' forward'} v={point.x} digits={3} unit="" set={x=>fineTune(role,'x',x)}/></td>
           <td><NumberBox label={labels[role]+' up'} v={point.y} digits={3} unit="" set={y=>fineTune(role,'y',y)}/></td>
           <td>{fmt(depth,2)}</td><td>{fmt(s.tubes[id].length,1)} → {ready?fmt(ready.s.tubes[id].length,1):'…'}</td>
         </tr>
       })}
      </tbody></table>
      {yoke&&<small>Along stay axis · length {compact(mapped.patch.g!.yokeLength!)} mm · rise {compact(mapped.patch.g!.yokeRise!)} mm</small>}
      {ready&&<><Hint warning={!!errors.length||!!issues.length}>{errors.length?'Layout only · '+errors[0].text+' Resolve all errors before cutting.':(issues[0]?.text||'Solved endpoints agree with the drawing.')+' Check clearances and tube ends before cutting.'}</Hint></>}
    </div>}
   </div>
   <div className="axleParams">
    <h3>1 · Set the scale</h3>
    <small>{mesh?'Confirm the view and model units. Changing axes clears your picks. Only the projected centers transfer.':'Keep the bike level and upright. Use the same axle position as your design.'}</small>
    <Segment label="Bike faces" value={reverse?'left':'right'} options={[['left','← Front'],['right','Front →']]} onChange={x=>flip(x==='left')}/>
    {fileHeight&&<Switch label={mesh?'1 model unit = 1 mm':'Use SVG page size'} sub={compact(fileHeight*w/h)+' × '+compact(fileHeight)+(mesh&&!physical?' model units':' mm · verify 1:1')} value={physical} set={b=>{usePhysical(b);select(b?'zero':'start');mark({});measure(0);accept(false)}}/>}
    {!physical&&<NumberBox label="Known distance" v={span} min={.001} max={10000} digits={3} set={measure}/>}
    {!physical&&<small>Click both ends of that dimension. A longer span improves precision.</small>}
    {!!marks.start&&!!marks.end&&shortSpan&&<Hint warning>Separate the two scale marks.</Hint>}
    {!!marks.start&&!!marks.end&&!shortSpan&&!span&&<Hint warning>Enter the distance between marks 1 and 2 in millimeters.</Hint>}
    <h3>2 · Pick the centers</h3>
    {!yoke&&<small>Pick either stay or both. An unmarked stay keeps its values.</small>}
    <div className="mapSteps">
     {steps.map(k=><div key={k}>
       <button disabled={!art} className={active===k?'active':''} aria-pressed={active===k} aria-label={labels[k]} onClick={()=>choose(k)}><i style={{background:color[k]}}>{legend[k]}</i>{labels[k]}<span className="grow"/>{marks[k]&&<Check size={15}/>}</button>
       {marks[k]&&<IconButton title={'Remove '+labels[k]} icon={Trash2} size={14} onClick={()=>{mark({...marks,[k]:undefined});choose(k)}}/>}
     </div>)}
    </div>
    <h3>3 · Enter measured depth</h3>
    {yoke?<><NumberBox label="From center plane" v={width} min={0} set={offset}/><Switch label="Drive side only" value={drive} set={driveOnly}/></>:<>
      <NumberBox label="Chainstay inset" v={csInset} disabled={!marks.cs} set={csDepth}/>
      <NumberBox label="Seatstay inset" v={ssInset} disabled={!marks.ss} set={ssDepth}/>
      <small>From the hub face, positive toward the center. Negative puts the point outside.</small>
    </>}
    {mapped?.patch.hoods&&<Hint warning>Affected flanges return to draft for a fresh contact check.</Hint>}
    <Hint>{yoke?'This enables the yoke. Its dimensions are shared across both sides unless drive only. The socket still needs a manual fit.':'Measure the receiving surface separately in Dropout flange.'} Only the dimensions are saved.</Hint>

   </div>
 </div>
 </ModalBox>
}
