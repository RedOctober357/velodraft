import React,{useEffect,useState} from 'react'
import {ArrowUpRight,MoveHorizontal,MoveVertical,Triangle,Axis3d,MessageSquare,Slash,Circle,StickyNote,Trash2,Check,Camera,Image,RotateCcw,FlipVertical2,Settings,Eye,PenLine,Layers,Maximize,ScanLine,MousePointer2,ArrowRight,Flag} from 'lucide-react'
import {useV} from './studio'
import {Scene,Mark,V,DimKey,Prefs,Overlay,firstPrefs} from './types'
import {Button,IconButton,NumberBox,Segment,Metric,Stat,Switch,Hint,Section,Select,ModalBox,nameDim} from './Controls'
import {ColorField} from './Finish'
import {layerNames} from './Canvas'
import {anchors,toolNames,markData,pointNames,markLabel,resolved} from './marks'
import {PhotoPane} from './Photo'
import {fmt,fmtU,compact,clamp,pt,xy} from './math'
export const dimSets:Record<string,DimKey[]>={
 'Frame basics':firstPrefs.dims,
 'Front triangle':['reach','stack','headAngle','headLength','seatAngle','seatCT','topLength'],
 'Axle layout':['wheelbase','frontCenter','chainstay','drop','bbHeight','trail'],
 'Cockpit':['saddleHeight','barX','barY','saddleDrop','standover'],
 'Builder':['actualTop','seatCC','headLength','downLength','forkAC','chainX','drop'],
 'None':[]
}
const icons:Record<string,any>={length:ArrowUpRight,h:MoveHorizontal,v:MoveVertical,angle:Triangle,line:Slash,circle:Circle,note:StickyNote,select:MousePointer2}
function MarkEditor({mark:q}:{mark:Mark}){
 const v=useV(),{doc,s,prefs,p,data}=v
 const marks=doc.drawing.marks
 const change=(values:Partial<Mark>)=>v.draw({marks:marks.map(m=>m.id===q.id?{...m,...values}:m)})
 const remove=()=>{v.draw({marks:marks.filter(m=>m.id!==q.id)});v.setSub('')}
 const a=markData(data,q)
 const points=anchors(data),refs=([['a','pa','Start'],['b','pb',q.kind==='angle'?'Vertex':'End'],['c','pc','End']] as const).slice(0,q.kind==='angle'?3:2)
 return <>
   <div className="markactions"><b>{toolNames[q.kind]}</b><span>{q.kind!=='note'&&markLabel({...q,text:''},a.measure,prefs)+(q.kind==='angle'?'':' '+prefs.unit)}</span><span className="grow"/><IconButton title="Delete markup" icon={Trash2} onClick={remove}/></div>
   {q.kind!=='line'&&<label className="fitname"><span>{q.kind==='note'?'Note text':'Override label'}</span>
    <input autoFocus={q.kind==='note'&&q.text==='Note'} aria-label="Markup text" value={q.text} onFocus={e=>{if(q.text==='Note')e.target.select()}} placeholder="Automatic measurement" maxLength={96} onChange={e=>change({text:e.target.value})}/>
   </label>}
   {['length','v','h','angle'].includes(q.kind)&&<NumberBox v={q.offset} label={q.kind==='angle'?'Arc radius':'Offset'} convert={prefs.unit} min={q.kind==='angle'?1:-2000} step={5} set={offset=>change({offset})}/>}
   {['length','v','h'].includes(q.kind)&&<Button icon={FlipVertical2} onClick={()=>change({offset:-(q.offset||42)})}>Flip dimension side</Button>}
   <ColorField label="Color" color={q.color} change={color=>change({color})}/>
   {refs.map(([axis,link,title])=>{
     const pos=resolved(data,q,axis)
     const choose=(key:string)=>change({[link]:key||undefined,[axis]:key?xy(p[key]):pos})
     return <React.Fragment key={axis}>
       <Select label={title} inline value={q[link]||''} set={choose} options={[['','Free point'],...points.map(n=>[n,pointNames[n]] as const)]}/>
       {!q[link]&&<>
        <NumberBox label={title+' X'} convert={prefs.unit} v={pos.x} set={x=>change({[axis]:pt(x,pos.y)})}/>
        <NumberBox label={title+' Y'} convert={prefs.unit} v={pos.y} set={y=>change({[axis]:pt(pos.x,y)})}/>
       </>}
     </React.Fragment>
   })}
   {!!q.text&&q.kind!=='note'&&<Hint warning>A custom label stays fixed when the measurement changes. Clear it to restore the live value.</Hint>}
 </>
}
function Markups(){
 const v=useV(),{layer,layers,prefs,pref,doc,tool,setTool,sub,setSub}=v
 const marks=doc.drawing.marks,q=marks.find(m=>m.id===sub)||marks.at(-1)
 const choose=(k:string)=>{
  v.setSim(v.doc.design.linkage?'unloaded':'sagged')
  if(k!=='select')layers({annotations:true})
  setTool(tool===k?'select':k)
 }
 return <>
  <Section name="Measure & mark">
   <div className="marktools">{Object.entries({select:'Select',...toolNames}).map(([k,n])=>{
     const Icon=icons[k]
     return <button key={k} className={k===tool?'active':''} onClick={()=>choose(k)}><Icon size={17}/>{n}</button>
   })}</div>
   <Switch label="Snap to frame points" value={prefs.snap} set={snap=>pref({snap})}/>
   <NumberBox label="Grid step" v={prefs.gridSnap} min={0} max={500} convert={prefs.unit} set={gridSnap=>pref({gridSnap})} help="Set to zero for free movement. Applies to new markups only."/>
   <ColorField label="New marks" color={prefs.markColor} change={markColor=>pref({markColor})}/>
   <Hint>{tool==='angle'?'Click the first arm, vertex, then second arm. ':tool==='note'?'Pick the arrow tip, then click where the note should go. ':tool==='circle'?'Choose the center, then a point on the edge. ':'Select a tool and click two points. '}Alt bypasses snaps. Esc exits the tool.</Hint>
  </Section>
  <Section name={'Markups · '+marks.length}>
   <Switch label="Visible" value={layer.annotations} set={annotations=>layers({annotations})}/>
   {q?<><Select aria="Edit markup" value={q.id} set={setSub} options={marks.map((m,i)=>[m.id,`${i+1} · ${toolNames[m.kind]} · ${markLabel(m,markData(v.data,m).measure,prefs)}`] as const)}/>
    <MarkEditor mark={q} key={q.id}/></>:<Hint>Marks are saved in this design. Click a markup in the drawing to edit it.</Hint>}
  </Section>
 </>
}
export function Drawing(){
 const v=useV(),{layer,layers,prefs,pref,model,setModel}=v
 const [tab,choose]=useState(v.doc.drawing.marks.some(q=>q.id===v.sub)?'marks':'view')
 useEffect(()=>{if(v.doc.drawing.marks.some(q=>q.id===v.sub))choose('marks')},[v.sub])
 const dims=prefs.dims
 const update=(dims:DimKey[])=>{pref({dims});layers({dims:dims.length>0})}
 return <>
   <div className="partselect"><Segment label="Drawing panel" options={[['view','View'],['marks','Markups'],['photo','Photo']]} value={tab} onChange={n=>{if(n!=='marks')v.setTool('select');choose(n)}}/></div>
   {tab==='marks'?<Markups/>:tab==='photo'?<PhotoPane/>:<>
    <Section name="Canvas">
     <Segment label="Drawing style" options={[['bike','Full bike'],['frame','Frame'],['print','Lines']]} value={model} onChange={n=>{setModel(n);v.fit()}}/>
     <Switch label="Dot grid" value={layer.grid} set={grid=>layers({grid})}/>
     <Switch label="Centerlines" value={layer.center} set={center=>layers({center})}/>
     <Switch label="Clearance labels" value={layer.clear} set={clear=>layers({clear})}/>
     <Switch label="Drag handles" value={layer.handles} set={handles=>layers({handles})}/>
     <Button icon={PenLine} onClick={()=>choose('marks')}>Add a measurement</Button>
    </Section>
    <Section name="Dimensions">
     <Switch label="Show dimensions" value={layer.dims} set={dims=>layers({dims})}/>
     <Select label="Dimension set" value={Object.keys(dimSets).find(s=>JSON.stringify(dimSets[s])===JSON.stringify(dims))||'custom'} set={n=>{if(n!=='custom')update(dimSets[n])}} options={[['custom','Custom selection'],...Object.keys(dimSets)]}/>
     <Select label="Decimal places" inline value={String(prefs.digits)} options={['0','1','2','3','4']} set={d=>pref({digits:+d})}/>
     <div className="dimchecks">{(Object.keys(nameDim) as DimKey[]).map(k=><label key={k}><input type="checkbox" checked={dims.includes(k)} onChange={e=>update(e.target.checked?[...dims,k]:dims.filter(n=>n!==k))}/>{nameDim[k]}</label>)}</div>
    </Section>
    <Section name="Layers" open={false}>
     {layerNames.filter(([k])=>!['dims','grid','center','clear','handles'].includes(k)).map(([k,n])=><Switch key={k} label={n} value={layer[k]!==false} set={next=>layers(k==='bottles'&&next?{extras:true,bottles:true}:{[k]:next})}/>)}
     <Button icon={RotateCcw} onClick={()=>{pref({layers:firstPrefs.layers,dims:firstPrefs.dims});setModel('bike');v.fit()}}>Reset view</Button>
    </Section>
   </>}
 </>
}
