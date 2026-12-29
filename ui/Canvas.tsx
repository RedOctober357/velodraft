import React,{useRef,useState,useLayoutEffect,useEffect,useMemo} from 'react'
import {ChevronDown,Move,MousePointer2,Ruler,Scan,Minus,Plus,Maximize,Layers,Undo2,Grid2x2,Focus,PenLine,Eye,Columns2,GitCompare,Box,ArrowRightLeft,ArrowUpRight,Check,Camera,Move3D,Crosshair,Frame,Component,ChevronRight,Settings2,PanelLeftOpen,SlidersHorizontal} from 'lucide-react'
import {Scene,V,Prefs,ViewMode,DimKey,NumberKey,Key,Mark,Layers as LayerValues} from './types'
import {pt,off,mid,mul,sub,add,angle,len,unit,perp,dist,clamp,compact,compactU,fmt,fmtU,rot,linePath,polar,O,xy} from './math'
import {align} from './riding'
import {motionScene} from './linkage/model'
import {Bike} from './Bike'
import {DrawingMenu,DrawingContext,HiddenPart} from './DrawingMenu'
import {useHoodPreview} from './useHoodPreview'
import {Rider} from './Rider'
import {anchors,markData,markLabel,pointNames,toolNames} from './marks'
import {Dimensions,Dimension,Caption,Arrow} from './Dimensions'
import {At,Line,Disc} from './RunningGear'
import {useV} from './studio'
import {IconButton,Button,Segment,Select,Switch,NumberBox,nameDim} from './Controls'

export function bounds(scene:Scene,mode:ViewMode,layer:LayerValues,rider=false,dims:DimKey[]=[]){
 const {doc,s}=scene,{p,m}=s,g=doc.design.g
 const wheels=layer.wheels,fit=mode==='bike'&&layer.cockpit
 const pad=layer.dims?0:0
 return {left:p.rear.x-(wheels?g.rearDia/2:72),right:p.front.x+(wheels?g.frontDia/2:110),
  top:Math.max(wheels?Math.max(g.frontDia,g.rearDia)-m.bbHeight:0,
    fit?Math.max(p.saddle.y+42,p.hands.y+65,p.barEnd.y+40,p.steerTop.y+32):Math.max(p.htTop.y+25,p.stTop.y+20),
    rider?p.head.y+190:0)+(layer.dims&&!rider?(dims.includes('barX')?184:dims.includes('reach')?109:28):0),
  bottom:Math.min(wheels?-m.bbHeight:-54,mode==='bike'&&g.bbPresent?-g.crank-19:0)-(layer.dims&&!rider?108:23)}
}
export function useSize<T extends HTMLElement>(){
 const ref=useRef<T>(null)
 const [size,set]=useState({w:980,h:680})
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;const measure=()=>{const {clientWidth:w,clientHeight:h}=el;if(h&&w)set({w,h})};measure();const res=new ResizeObserver(measure);res.observe(el);return()=>res.disconnect()},[])
 return [ref,size] as const
}
export function MiniBike({scene,uid='mini',showGrid=false,mode='bike',pose}:{scene:Scene,uid?:string,showGrid?:boolean,mode?:ViewMode,pose?:import('./linkage/model').Pose}){
 // A saved variant can carry a different loadout than the open drawing.
 // Use the shared switches, then apply this thumbnail's own project mode.
 const {extras,cables,bags,bottles}=useV().prefs.layers
 const gear=scene.doc.design.loadout!=='bike'
 const layers={frame:true,extras,cables,bags:gear&&bags!==false,bottles:gear&&bottles!==false,wheels:true,ground:false,cockpit:true,drive:true,brakes:true,center:false,grid:false,fork:true,clear:false,dims:false,annotations:false,rider:false,handles:false}
 const b=bounds(scene,mode,layers),current=pose?align(scene,scene,pose):null
 return <svg className="miniBike" viewBox={`${b.left-55} ${-b.top-35} ${b.right-b.left+110} ${b.top-b.bottom+70}`}>
  <g transform="scale(1 -1)">
   <Line a={pt(b.left,-(current?.bb??scene.s.m.bbHeight))} b={pt(b.right,-(current?.bb??scene.s.m.bbHeight))} w={2} c="#c0ceda"/>
   <g transform={`rotate(${current?.pitch||0})`}><Bike scene={current?.current||scene} mode={mode} front={current?.front} layers={layers} uid={uid}/></g>
  </g>
 </svg>
}
export const layerNames:[keyof LayerValues,string][]=[['dims','Dimensions'],['center','Centerlines'],['grid','Dot grid'],['ground','Ground line'],['handles','Drag handles'],['clear','Clearances'],['frame','Frame'],['wheels','Wheels'],['fork','Fork'],['cockpit','Cockpit & seat'],['drive','Drivetrain'],['brakes','Brakes'],['cables','Cables'],['extras','Extras & fittings'],['bottles','Bottles & cargo'],['bags','Bags'],['annotations','Markups']]
export function LayerToggles({drawing=false}:{drawing?:boolean}){
 const {doc,layer,layers}=useV()
 const bikeOnly=doc.design.loadout==='bike'
 const names=drawing?layerNames.filter(([k])=>!['dims','grid','center','clear','handles'].includes(k)):layerNames
 return <>
  {names.map(([k,n])=><Switch key={k} label={n} disabled={bikeOnly&&(k==='bottles'||k==='bags')} value={layer[k]!==false} set={b=>layers({[k]:b})}/>)}
  {bikeOnly&&<small>Bike only is active. Choose Empty or Packed in Components → Cargo to show bags and bottles.</small>}
 </>
}
function Tags(){
 const {s,doc,m}=useV(),{p}=s
 return <g data-drawing-layer="clear">
 {([['gapFrame','gapTire','wheelGap'],['toe','toeTire','toeClearance'],['ssSkin','ssTire','ssGap'],['csSkin','csTire','csGap']] as const).map(([a,b,key],i)=>{
   if(m[key]===999)return null
   const val=m[key],color=val<0?'#c93531':val<doc.design.g.minGap?'#bd6412':'#14725a'
   return <g key={key}>
   <Line a={p[a]} b={p[b]} c={color} w={4}/>
   <Line a={p[a]} b={off(p[a],i===1?98:-95,i===2?75:i===3?-135:64)} c={color} w={2.6}/>
   <Caption p={off(p[a],i===1?98:-95,i===2?75:i===3?-135:64)} text={`${[m.gapAtBB?'BB':'ST','TOE','SS','CS'][i]} ${fmt(val)}`} c={color} u={1.75} tone="plain"/>
   </g>
 })}
 </g>
}
export function DrawMarks({scene,prefs,u,pick}:{scene:Scene,prefs:Prefs,u:number,pick?:(id:string)=>void}){
 const marks=scene.doc.drawing.marks
 return <g>
 {marks.map(q=>{
   const {a,b,c,arc,measure,angleAt,length,r}=markData(scene,q)
   const text=markLabel(q,measure,prefs),color=q.color
   return <g key={q.id} data-mark={q.id} style={pick?{cursor:'pointer'}:undefined} onClick={pick?e=>{e.stopPropagation();pick(q.id)}:undefined}>
    {q.kind==='line'?<Line a={a} b={b} c={color} w={2*u}/>:
     q.kind==='circle'?<><Disc p={a} r={length} stroke={color} w={1.5*u}/><Line a={a} b={b} c={color} w={u}/><Caption p={b} text={text} c={color} u={u} tone="plain"/></>:
     q.kind==='note'?<><Arrow a={b} b={a} c={color} u={u} both={false}/><Caption p={b} text={q.text} c={color} u={u} tone="plain"/></>:
     q.kind==='angle'?<>
       <path d={linePath([a,b,c])} stroke={color} strokeDasharray={`${4*u} ${3*u}`} strokeWidth={u} fill="none"/>
       <path d={linePath(arc)} stroke={color} strokeWidth={1.5*u} fill="none"/>
       <Caption p={angleAt(.5,r+16*u)} text={text} c={color} u={u} tone="plain"/>
     </>:<Dimension a={a} b={b} da={q.offset+(q.kind==='h'?a.y:q.kind==='v'?a.x:0)} dir={q.kind==='h'?'x':q.kind==='v'?'y':undefined} u={u} text={text} c={color}/>}
   </g>
 })}
 </g>
}
import {hint as shortcutHint} from './workKeys'
export function Canvas(){
 const v=useV()
 const {doc,data,s,m,p,layer,layers,model,setModel,prefs,setModal,zoomReset,tool,setTool,panel,page,pick,angle:crank,sim,setSim,geo,inspect,setFocus,collapsed,setCollapsed}=v
 const [ref,{w,h}]=useSize<HTMLDivElement>()
 const [pan,move]=useState(pt(0,0)),[z,setZoom]=useState(1)
 const [menu,setMenu]=useState(''),[hover,pointAt]=useState<V>(),[start,markStart]=useState<{p:V,key?:string}>()
 const [vertex,corner]=useState<{p:V,key?:string}>()
 const [edit,setEdit]=useState<DimKey>()
 const [context,setContext]=useState<DrawingContext>()
 const [hiddenParts,setHiddenParts]=useState<HiddenPart[]>([])
 const drag=useRef<{x:number,y:number,initial:V,handle?:string,moved?:boolean}|undefined>(undefined)
 const stop=useRef(false)
 const rider=page==='Fit'&&layer.rider
 const {edges:trial}=useHoodPreview(data,layer.frame)
 const b=bounds(data,model,layer,rider,prefs.dims)
 const scale0=Math.max(.01,Math.min((w-82)/(b.right-b.left),(h-102)/(b.top-b.bottom)))
 const scale=scale0*z,u=1/scale
 const cx=w/2-(b.right+b.left)*scale/2+pan.x,cy=h/2+(b.top+b.bottom)*scale/2+pan.y+3
 const atDesign=doc.design.linkage?sim==='unloaded':sim==='sagged'
 const pitch=m[sim+'Pitch']??0
 const refPose=page==='Design'&&v.compareRide&&v.rideRef?align(data,v.rideRef,sim):undefined
 const toPoint=(x:number,y:number)=>rot(pt((x-cx)/scale,(cy-y)/scale),-pitch)
 const screen=(q:V)=>{let n=rot(q,pitch);return pt(cx+n.x*scale,cy-n.y*scale)}
 useEffect(()=>{move(O);setZoom(1);setMenu('');setEdit(undefined);markStart(undefined)},[zoomReset,page])
 useEffect(()=>{markStart(undefined);corner(undefined)},[tool,doc])
 useEffect(()=>{setContext(undefined)},[page,panel,model,tool,zoomReset,v.modal,sim])
 // Row numbers can be reused after edits, undo or loading a different bike.
 // Clear before painting a changed document, even when its geometry looks identical.
 useLayoutEffect(()=>{
   setHiddenParts(list=>list.length?[]:list)
   // Finishing a dimension on blur can trigger a solve just after a
   // right-click. Keep that menu if its painted target still exists.
   setContext(c=>c&&!c.root.contains(c.target)?undefined:c)
 },[page,model,doc])
 const openMenu=(root:SVGSVGElement,target:Element,clientX?:number,clientY?:number)=>{
   if(drag.current)return
   const box=root.getBoundingClientRect()
   setMenu('');setEdit(undefined)
   setContext({root,target,x:clientX==null?w/2:clientX-box.left,y:clientY==null?h/2:clientY-box.top,keyboard:clientX==null})
 }
 const zoom=(k:number,x=w/2,y=h/2)=>{
    let next=clamp(z*k,.28,16),f=next/z
    move(pt(pan.x*f+(x-w/2)*(1-f),pan.y*f+(y-h/2-3)*(1-f)));setZoom(next)
 }
 const unitScale=prefs.unit==='in'?25.4:1
 const mmStep=unitScale*Math.pow(10,Math.round(Math.log10(120/scale/unitScale)))
 const ruler=[.5,1,2,5].map(n=>n*mmStep).find(n=>n*scale>=68)||mmStep
 const step=25*scale*(scale<.42?2:scale>1.4?.25:1)
 const front=p[sim+'Axle']??p.front
 const keyNames=anchors(data)
 const nearest=(q:V)=>{
    const k=keyNames.filter(k=>p[k]).sort((a,b)=>dist(xy(p[a]),q)-dist(xy(p[b]),q))[0]
    if(prefs.snap&&k&&dist(xy(p[k]),q)<13*u)return {p:xy(p[k]),key:k}
    const grid=prefs.gridSnap
    return {p:grid>0?pt(Math.round(q.x/grid)*grid,Math.round(q.y/grid)*grid):q,key:undefined}
 }
 const local=(e:React.PointerEvent|React.WheelEvent)=>{
   const rect=ref.current!.getBoundingClientRect();return pt(e.clientX-rect.left,e.clientY-rect.top)
 }
 const isMark=Object.hasOwn(toolNames,tool)
 const down=(e:React.PointerEvent<SVGSVGElement>)=>{
   if(e.button===2)return
   // Commit the quick dimension before unmounting its input. Escape
   // cancels in NumberBox and has already cleared the pending value.
   if(edit)ref.current?.querySelector<HTMLInputElement>('.quickfield input:focus')?.blur()
   setMenu('');setEdit(undefined)
   const q=local(e),world=toPoint(q.x,q.y)
   if(isMark&&e.button===0){
    let at=e.altKey?{p:world,key:undefined}:nearest(world)
    if(!start){markStart(at);return}
    if(dist(vertex?.p||start.p,at.p)<.01)return
    if(tool==='angle'&&!vertex){corner(at);return}
    const mark:Mark={id:Date.now().toString(36),kind:tool as Mark['kind'],a:start.p,b:vertex?.p||at.p,pa:start.key,pb:vertex?.key??(vertex?undefined:at.key),c:vertex?at.p:undefined,pc:vertex?at.key:undefined,text:tool==='note'?'Note':'',offset:vertex?100:42,color:prefs.markColor}
    v.draw({marks:[...doc.drawing.marks,mark]})
    markStart(undefined);corner(undefined);v.setSub(mark.id)
    if(tool==='note'){inspect('Drawing')}
    return
   }
   let handle=(e.target as Element).closest('[data-handle]')?.getAttribute('data-handle')||undefined
   drag.current={x:e.clientX,y:e.clientY,initial:pan,handle}
   stop.current=false
   if(e.button===1||tool==='pan'||handle)e.currentTarget.setPointerCapture(e.pointerId)
 }
 const motion=(e:React.PointerEvent<SVGSVGElement>)=>{
   const q=local(e),world=toPoint(q.x,q.y);pointAt(isMark&&!e.altKey?nearest(world).p:world)
   if(!drag.current||!e.buttons)return
   let a=drag.current
   const dx=e.clientX-a.x,dy=e.clientY-a.y
   if(Math.hypot(dx,dy)<3&&!a.moved)return
   if(!e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.setPointerCapture(e.pointerId)
   if(a.handle){
    const adjust=(n:number)=>Math.round(n*(e.shiftKey?10:1))/(e.shiftKey?10:1)
    const base=world
    if(a.handle==='htTop')geo({frontMode:'stack',reach:adjust(base.x),stack:adjust(base.y)},!a.moved)
    if(a.handle==='saddle')geo({saddleMode:'xy',saddleX:adjust(base.x),saddleY:adjust(base.y)},!a.moved)
    if(a.handle==='bar')geo({frontMode:'bar',barX:adjust(base.x),barY:adjust(base.y)},!a.moved)
    if(a.handle==='rear')geo({rearMode:'length',chainstay:adjust(Math.hypot(base.x,p.rear.y))},!a.moved)
   }else move(off(a.initial,dx,dy))
   a.moved=true;stop.current=true
 }
 const choose=(key:string)=>{if(!stop.current&&tool==='select'&&!rider)pick(key)}
 const driveKey=(k:DimKey):[NumberKey|undefined,string,boolean]=>{
   const methods:Record<string,[string,string]>={reach:['reach','stack'],stack:['stack','stack'],frontCenter:['frontCenter','front'],headLength:['headLength','front'],wheelbase:['frontCenter','wheelbase'],actualTop:['topLength','actual'],topLength:['topLength','top'],barX:['barX','bar'],barY:['barY','bar']}
   const ends=methods[k]
   if(ends)return [ends[0] as NumberKey,ends[1],v.g.frontMode!==ends[1]&&!(k==='headLength'&&['wheelbase','horizontal'].includes(v.g.frontMode))]
   if(k==='chainstay'||k==='chainX')return [k,k==='chainstay'?'length':'horizontal',v.g.rearMode!==(k==='chainstay'?'length':'horizontal')]
   if(k==='bbHeight'||k==='drop')return [k,k==='drop'?'drop':'height',v.g.bbMode!==(k==='drop'?'drop':'height')]
   if(k==='seatCT'||k==='seatCC')return ['seatLength',k==='seatCC'?'cc':'ct',v.g.seatMode!==(k==='seatCC'?'cc':'ct')]
   if(k==='seatAngle'||k==='saddleHeight')return [k,'polar',v.g.saddleMode!=='polar']
   if(k==='forkAC')return ['forkLength','direct',v.g.forkMode!=='direct']
   if(k==='headAngle')return [k,'',false]
   return [undefined,'',false]
 }
 const applyDim=(k:DimKey,n:number)=>{
  const [key,mode,change]=driveKey(k);if(!key)return
  const field=['length','horizontal'].includes(mode)&&['chainstay','chainX'].includes(k)?'rearMode':['drop','height'].includes(mode)?'bbMode':['ct','cc'].includes(mode)?'seatMode':mode==='polar'?'saddleMode':mode==='direct'?'forkMode':'frontMode'
  geo({[key]:n,...change&&{[field]:mode}});setEdit(undefined)
 }
 const originY=screen(pt(0,-m[sim+'BbHeight'])).y
 const before=doc.drawing.overlay
 const ground=-m[sim+'BbHeight']
 return <div className="viewport" ref={ref} style={{backgroundSize:layer.grid?`${step}px ${step}px`:'',backgroundPosition:`${cx}px ${cy}px`}} data-grid={layer.grid}
  onWheel={e=>{if((e.target as Element).closest('.pop,.cvtools'))return;setContext(undefined);const q=local(e);zoom(Math.exp(-clamp(e.deltaY,-260,260)*.00155),q.x,q.y)}} onContextMenu={e=>e.preventDefault()}>
  <svg id="design-svg" className={'drawingSvg tool-'+tool} width={w} height={h} viewBox={`0 0 ${w} ${h}`} onPointerDown={down} onPointerMove={motion}
   tabIndex={0} role="group" aria-label="Bike drawing" aria-haspopup="menu" aria-expanded={!!context} aria-keyshortcuts="Shift+F10 ContextMenu"
   onContextMenu={e=>{e.preventDefault();openMenu(e.currentTarget,e.target as Element,e.clientX,e.clientY)}}
   onKeyDown={e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();e.stopPropagation();openMenu(e.currentTarget,e.currentTarget)}}}
   onPointerUp={()=>{drag.current=undefined}} onPointerCancel={()=>{drag.current=undefined}} onPointerLeave={()=>pointAt(undefined)} onDoubleClick={e=>{if(!isMark&&e.target===e.currentTarget)v.fit()}}>
   <g transform={`translate(${cx} ${cy}) scale(${scale} ${-scale})`}>
   {layer.ground&&<Line data-drawing-layer="ground" a={pt(-w*u-cx*u,ground)} b={pt(w*u*2,ground)} c="#becad5" w={u*1.1}/>}
   <g transform={`rotate(${pitch})`}>
    {before&&before.visible&&<image href={before.src} width={before.width} height={before.height} opacity={before.opacity} transform={`translate(${before.x} ${before.y}) rotate(${before.angle}) scale(1 -1)`} x={-before.width/2} y={-before.height/2}/>}
    {v.ghost&&v.snapshot&&<g opacity=".38"><Bike scene={v.snapshot} layers={{...layer,wheels:true}} mode="print" uid="ghost"/></g>}
    {rider&&<Rider scene={data} crank={crank??v.g.crankAngle} u={u} options={v.riding} back/>}
    <g data-drawing-main=""><Bike scene={motionScene(data,sim)} trial={trial} layers={layer} mode={model} pick={choose} selected={panel==='Tubes'?v.id:''} front={front} crank={crank}/></g>
    {refPose&&<g className="rideGhost" aria-label="Setup overlay" data-setup={v.compareRide} transform={`rotate(${-pitch}) translate(${refPose.dx} ${refPose.dy}) rotate(${refPose.pitch})`}>
      <Bike scene={refPose.current} front={refPose.front} layers={{...layer,wheels:true,extras:false}} mode="print" uid="setup-overlay"/>
    </g>}
    {rider&&<Rider scene={data} crank={crank??v.g.crankAngle} u={u} options={v.riding}/>}
    {layer.clear&&<Tags/>}
    {layer.dims&&atDesign&&!rider&&<Dimensions scene={data} prefs={prefs} scale={scale} pick={k=>{if(!isMark&&tool==='select'){if(doc.setups?.locked&&!['saddleHeight','forkAC'].includes(k))v.say('Unlock the frame to edit dimensions.');else setEdit(k)}}}/>}
    {layer.annotations&&(!doc.design.linkage||atDesign)&&<DrawMarks scene={data} prefs={prefs} u={u} pick={tool==='select'?id=>{if(!stop.current){inspect('Drawing');v.setSub(id)}}:undefined}/>}
    {start&&hover&&isMark&&<g opacity=".84" pointerEvents="none"><DrawMarks scene={{...data,doc:{...doc,drawing:{...doc.drawing,marks:[{id:'preview',kind:vertex?'angle':tool==='angle'?'line':tool as Mark['kind'],a:start.p,b:vertex?.p||hover,c:vertex?hover:undefined,offset:vertex?100:0,text:tool==='note'?'Note':'',color:prefs.markColor}]}}}} prefs={prefs} u={u}/></g>}
    {isMark&&hover&&<Disc p={hover} r={6*u} stroke="#cc661e" w={1.8*u}/>}
    {!doc.setups?.locked&&layer.handles&&tool==='select'&&atDesign&&['htTop','bar','rear','saddle'].map(k=><g key={k} data-handle={k} style={{cursor:'move'}}><Disc p={p[k]} r={9*u} fill="#1860dc" stroke="white" w={2*u}/><Disc p={p[k]} r={3*u} fill="white"/></g>)}
   </g>
   </g>
  </svg>
  {hiddenParts.length>0&&<style>{'#design-svg [data-drawing-main] :is('+hiddenParts.map(p=>p.selector).join(',')+'){display:none}'}</style>}
  {context&&<DrawingMenu request={context} names={layerNames} hiddenParts={hiddenParts} setHiddenParts={setHiddenParts} close={()=>setContext(undefined)}/>}
  <div className="cvtools left">
   {collapsed&&<IconButton icon={PanelLeftOpen} title="Open inspector" onClick={()=>setCollapsed(false)}/>}
   <IconButton icon={MousePointer2} title="Select a component" active={tool==='select'} onClick={()=>setTool('select')}/>
   <IconButton icon={Move} title={shortcutHint(v.prefs,'pan','Pan drawing')} active={tool==='pan'} onClick={()=>setTool('pan')}/>
   <IconButton icon={Ruler} title={shortcutHint(v.prefs,'measure','Measure point to point')} active={isMark} onClick={()=>{setSim(doc.design.linkage?'unloaded':'sagged');layers({annotations:true});setTool(isMark?'select':'length')}}/>
   <div className="rule"/>
   {page==='Design'&&<button className="drop spatialLink" title={shortcutHint(v.prefs,'spatial','Inspect frame in 3D')} onClick={()=>{setTool('select');v.setView('spatial')}}><Box size={15}/>3D</button>}
   <button className="drop" onClick={()=>setMenu(menu==='model'?'':'model')}>{model==='bike'?'Complete bike':model==='frame'?'Frame layout':'Line drawing'}<ChevronDown size={13}/></button>
  </div>
  <div className="cvtools right">
   <IconButton icon={Grid2x2} title={shortcutHint(v.prefs,'grid','Grid')} active={layer.grid} onClick={()=>layers({grid:!layer.grid})}/>
   <IconButton icon={ArrowRightLeft} title={shortcutHint(v.prefs,'dims','Dimensions')} active={layer.dims} onClick={()=>layers({dims:!layer.dims})}/>
   <div className="rule"/><button className="drop" onClick={()=>setMenu(menu==='layers'?'':'layers')}><Layers size={16}/>Layers<ChevronDown size={13}/></button>
  </div>
  {menu==='layers'&&<div className="pop layermenu"><LayerToggles/></div>}
  {menu==='model'&&<div className="pop viewmenu">{([['bike','Complete bike'],['frame','Frame layout'],['print','Line drawing']] as const).map(([k,n])=><button className="rowbtn" key={k} onClick={()=>{setModel(k);setMenu('');v.fit()}}>{n}{model===k&&<Check size={14}/>}</button>)}</div>}
  {edit&&<div className="pop quickfield"><b>{nameDim[edit]}</b>
    {driveKey(edit)[0]?<>
     {driveKey(edit)[2]&&<p>This switches the controlling dimension to {nameDim[edit].toLowerCase()}.</p>}
     <NumberBox v={m[edit]} auto label="Value" convert={prefs.unit} unit={edit.endsWith('Angle')?'°':'mm'} set={n=>applyDim(edit,n)}/>
    </>:<p>Calculated from the frame and component settings.</p>}
    <button className="textlink" onClick={()=>setEdit(undefined)}>Done</button>
  </div>}
  <div className="scaleWidget"><div className="axis"><i/>X<span>Y</span></div><div><span>{compactU(ruler,prefs.unit,4)} {prefs.unit}</span><div className="rulebar" style={{width:ruler*scale}}/></div></div>
  <div className="cvtools bottom">
   <IconButton icon={Minus} title="Zoom out" onClick={()=>zoom(.8)}/>
   <button className="percent" onClick={v.fit}>{Math.round(z*100)}%</button>
   <IconButton icon={Plus} title="Zoom in" onClick={()=>zoom(1.25)}/>
   <div className="rule"/><IconButton icon={Scan} title={shortcutHint(v.prefs,'zoom','Fit drawing')} onClick={v.fit}/>
  </div>
  {isMark?<div className="canvasnote">{toolNames[tool]} · {vertex?'Pick the last point':start?tool==='angle'?'Pick the vertex':'Pick the next point':'Pick a start point'} · Esc to finish</div>:!atDesign||!!doc.design.linkage?<div className="canvasnote">{sim==='unloaded'?'Topped out':sim==='sagged'?'At sag':'Full compression'} · {fmt(m[sim+'HeadAngle'])}° head · BB {fmtU(m[sim+'BbHeight'],prefs.unit,prefs.digits)} {prefs.unit}</div>:null}
 </div>
}

