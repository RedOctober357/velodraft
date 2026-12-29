import React,{useEffect,useMemo,useState} from 'react'
import {ArrowDown,ArrowRight,ArrowUp,CircleDot,Eye,EyeOff,Focus,Hand,Layers,MapPin,MousePointer2,Plus,Printer,RotateCcw,Route,SlidersHorizontal,Trash2,TriangleAlert} from 'lucide-react'
import {useV} from '../studio'
import {Button,Hint,IconButton,NumberBox,Select,Switch} from '../Controls'
import type {Cable as Spec,CableKey,Fitting,Patch,Pin,Unit,V} from '../types'
import {compact,compactU,fmtU} from '../math'
import {motionScene} from '../linkage/model'
import {defaults as sizes,styles,tubeOptions} from '../fittings'
import {targets} from './anchors'
import {buildRuns,sketchStop,Stop} from './paths'
import {convert,editPatch,Edit,Position,replaceAt,retarget,Tool} from './edit'
import {Board} from './Board'
import {guideDepth} from './motion'
import {CableMotion} from './MotionBoard'
import './studio.css'

function subTitle(q:Stop,unit:Unit,digits:number){
 if(q.problem)return q.problem
 const a=q.pin
 return a?(a.port?'Entry / exit':'Sketch')+' · '+(a.target==='free'?compactU(a.x,unit,digits)+', '+compactU(a.y,unit,digits)+' '+unit:compact(a.at*100,1)+'%'):'Workshop fitting'
}
export function CableStudio(){
 const v=useV(),unit=v.prefs.unit
 const scene=useMemo(()=>motionScene(v.data,v.sim),[v.data,v.sim])
 const {doc,s}=scene,front=s.p[v.sim+'Axle']||s.p.front
 const rails=useMemo(()=>targets(scene,front),[scene,front])
 const runs=useMemo(()=>buildRuns(scene,front,rails),[scene,front,rails])
 const [key,choose]=useState<CableKey>(()=>runs.find(r=>v.sub==='cable/'+r.key)?.key||runs.find(r=>!r.reason)?.key||'brake')
 const [motion,viewMotion]=useState(false)
 useEffect(()=>{
   if(!v.sub.startsWith('cable/'))return
   if(v.sub==='cable/motion')viewMotion(true)
   v.setSub('')
 },[v.sub])
 const [tool,setTool]=useState<Tool>('select'),[lock,snap]=useState('')
 const [selected,select]=useState(-1),[all,showAll]=useState(false),[interior,showInside]=useState(true)
 const [focus,setFocus]=useState<{p:V}>(),[position,insert]=useState<Position>('auto')
 const [busy,wait]=useState(false)
 const run=runs.find(r=>r.key===key)!,{line,reason,stops,automatic}=run
 const current=stops[selected],q=current?.pin
 const marker=current?.row!=null?s.routes[current.row]:undefined,f=marker?.spec
 const onTube=q&&rails[q.target]
 const onFrame=key!=='frontBrake'
 const available=Object.values(rails).filter(r=>tool==='point'?onFrame||r.id==='fork':r.physical)
 const active=stops.filter(k=>!k.problem)
 const count=s.routes.filter(r=>r.spec.enabled).length
 const held=s.routes.filter(r=>r.spec.enabled&&r.holds.length).length
 const canAdd=s.routes.length<64
 const placing=tool!=='select'&&tool!=='pan'
 const changeTool=(n:Tool)=>{if(n!=='select')viewMotion(false);setTool(n);snap('')}
 const reset=()=>{select(-1);changeTool('select');insert('auto')}
 useEffect(()=>{reset()},[key])
 useEffect(()=>{if(!current&&position==='selected')insert('auto')},[current,position])
 useEffect(()=>{if(selected>=stops.length)select(-1)},[stops.length,selected])
 const write=async(patch:Patch,index=selected)=>{
    if(busy)return
    wait(true)
    try{await v.patch(patch,true,doc);select(index)}finally{wait(false)}
 }
 const update=(fields:Partial<Spec>)=>write({cables:{[key]:{...line,...fields}}})
 const save=(edit:Edit,remove?:number)=>{
    if(edit.stops.filter(k=>k.pin).length>64){v.say('Use up to 64 sketch points on a run.','error');return}
    void write(editPatch(scene,run,edit,remove),edit.index)
 }
 const adjust=(fields:Partial<Pin>)=>{
    if(q)save(replaceAt(run,selected,sketchStop({...q,...fields},rails,selected)))
 }
 const hardware=(fields:Partial<Fitting>)=>{
    if(f)save(replaceAt(run,selected,current,{...f,...fields}))
 }
 const reorder=(direction:number)=>{
    const index=selected+direction,list=stops.slice()
    list.splice(selected,1);list.splice(index,0,current)
    save({stops:list,index,note:''})
 }
 const toHardware=(kind:'guide'|'port')=>{
    const e=convert(scene,run,rails,selected,kind)
    if(e)save(e)
 }
 const remove=()=>{
    const edit=replaceAt(run,selected,null)
    save({...edit,index:-1},current.row)
 }
 const blank=()=>{void write({cables:{[key]:{...line,pins:[],manual:true}}},-1);changeTool('point');insert('last')}
 const clear=()=>{void update({pins:[],manual:false,bow:100});reset()}
 const jump=(n:string)=>{v.inspect('Parts');v.setTopic(n)}
 const output=(n:string)=>{v.setSub(n);v.setModal('export')}
 const list:([Tool,string,any])[]=[['select','Select',MousePointer2],['pan','Pan',Hand],['point','Point',Plus],['guide','Guide',MapPin],['port','Port',CircleDot]]
 const showControls=key!=='power'&&!run.electrical
 const tips:Record<Tool,string>={
   select:'Select a point on the drawing or in the list to edit it.',
   point:'Sketch only. Points can follow a frame tube or moving link.',
   guide:'Adds a workshop guide on a tube. Set its clock after placing it.',
   port:'Adds a workshop port envelope. Check its size and location before marking.',
   pan:'Drag the drawing or use the scroll wheel to zoom.'
 }
 const toolsBlocked=!!reason||busy
 const locate=(p:V)=>{viewMotion(false);setFocus({p})}
 const endpoint=(name:string,p?:V)=><button className="runEnd" title="Locate on side sketch" disabled={!p} onClick={()=>p&&locate(p)}><span/>{name}<Focus size={13}/></button>
 return <div className="cableStudio" data-testid="cable-studio" data-line={key} style={{'--run':run.color} as React.CSSProperties}>
   <div className="cableHeader">
    <h2>Cable routing</h2>
    <div className="cableLines" role="group" aria-label="Cable run">
     {runs.map(item=><button key={item.key} data-service={item.key} title={item.reason||item.name} aria-pressed={item.key===key}
       className={item.reason?'inactive':''} onClick={()=>choose(item.key)}>
       <span style={{background:item.reason?'var(--grid)':item.color}}/>{item.name}{item.line.hidden&&<EyeOff size={12}/>}
     </button>)}
    </div>
    <Button aria-pressed={motion} kind={motion?'primary':'subtle'} onClick={()=>{changeTool('select');viewMotion(!motion)}}>{motion?'Side sketch':'3D travel'}</Button>
    <Switch label="Show cables on bike" value={v.layer.cables} set={cables=>v.layers({cables})}/>
   </div>
   <div className="cableBody">
    <aside className="cableInspector">
     <section className="cableCard">
      <div className="cableRunTitle"><h3>{run.name}</h3>{!reason&&<span>{automatic?'Suggested':'Custom'}</span>}
       <IconButton size={16} title={line.hidden?'Include this run on bike':'Hide this run on bike'} icon={line.hidden?EyeOff:Eye}
         disabled={!!reason} onClick={()=>update({hidden:!line.hidden})}/>
      </div>
      {reason?<><Hint>{reason} Saved points stay in the project.</Hint><Button icon={ArrowRight} onClick={()=>jump(key==='shift'?'Drivetrain':key==='dropper'?'Seatpost':'Brakes')}>Open part settings</Button></>:<>
       {motion&&<p>Select a guide in 3D or in the list. Edit its depth or return to the side sketch to reposition it.</p>}
       {!motion&&automatic&&<p>Drag a point to change the suggested route, or start with just the endpoints.</p>}
       {key==='power'&&active.length<2&&<p>Choose Point and place the two ends of the wire. Add more points for bends.</p>}
       {run.key==='brake'&&automatic&&doc.design.linkage?.hardware.hose&&<small>Hose endpoints follow the Suspension settings.</small>}
       <div className="runSteps">
        {key!=='power'&&endpoint(run.ends[0],run.nodes[0]?.p)}
        {stops.map((st,i)=><button key={i} className={'runStep'+(st.problem?' problem':'')} data-stop={i} aria-pressed={i===selected} onClick={()=>select(i)}>
           <b>{i+1}</b><span>{st.name}<small>{subTitle(st,unit,v.prefs.digits)}</small></span>{st.problem&&st.problem!=='Disabled'?<TriangleAlert size={15}/>:st.row!=null?<MapPin size={14}/>:st.port?<CircleDot size={14}/>:null}
        </button>)}
        {key!=='power'&&endpoint(run.ends[1],run.nodes.at(-1)?.p)}
       </div>
       <div className="runActions">
        {automatic&&<Button icon={Route} disabled={busy} onClick={blank}>Start from scratch</Button>}
        {!automatic&&<Button icon={RotateCcw} disabled={busy||!line.manual&&!line.pins.length&&line.bow===100} onClick={clear}>Reset sketch</Button>}
        <Button icon={Plus} kind="primary" onClick={()=>changeTool('point')} disabled={busy||line.pins.length>=64}>Point</Button>
       </div>
       {!automatic&&<small>Reset keeps all physical fittings.</small>}
      </>}
     </section>
     {!reason&&placing&&<section className="cableCard placement">
       <h3>{tool==='point'?'Sketch point':tool==='guide'?'Place a guide':'Place a port'}</h3>
       <p>{tips[tool]}</p>
       <Select label="Snap to" inline value={lock} options={[['','Nearest'],...tool==='point'?[['free','Free point'] as const]:[],...available.map(r=>[r.id,r.name] as const)]} set={snap}/>
       <Select label="Insert" inline value={position} options={[['auto','Nearest span'],['last','At end'],...current?[['selected','After '+(selected+1)] as const]:[]]} set={p=>insert(p as Position)}/>
       <button className="textlink" onClick={()=>changeTool('select')}>Finish placing · Esc</button>
     </section>}
     {!reason&&current&&<section className="cableCard pointCard" data-testid="point-editor">
       <div className="cableRunTitle">
        <h3>{f?current.name:'Point '+(selected+1)}</h3>
        <IconButton size={15} title="Locate on drawing" icon={Focus} disabled={!current.p} onClick={()=>current.p&&locate(current.p)}/>
        <IconButton size={15} title="Move earlier" icon={ArrowUp} disabled={busy||selected<1} onClick={()=>reorder(-1)}/>
        <IconButton size={15} title="Move later" icon={ArrowDown} disabled={busy||selected>=stops.length-1} onClick={()=>reorder(1)}/>
        <IconButton size={15} title={f?'Delete fitting':'Delete point'} icon={Trash2} disabled={busy} onClick={remove}/>
       </div>
       {q&&<>
        <Select label="Attached to" inline value={q.target} options={[['free','Free point'],...!onTube&&q.target!=='free'?[[q.target,'Missing · '+q.target] as const]:[],...Object.values(rails).map(a=>[a.id,a.name] as const)]}
          set={id=>adjust(retarget(q,rails,id))}/>
        {onTube?<>
          <NumberBox label="Along member" v={q.at*100} unit="%" min={0} max={100} set={n=>adjust({at:n/100})}/>
          {onTube.physical&&<NumberBox label="Distance from A" v={q.at*onTube.length} min={0} max={onTube.length} convert={unit} set={n=>adjust({at:n/onTube.length})}/>}
          <NumberBox label="Normal offset" v={q.offset} min={-500} max={500} convert={unit} set={offset=>adjust({offset})}/>
        </>:q.target==='free'?<>
          <NumberBox label="X from BB" v={q.x} min={-10000} max={10000} convert={unit} set={x=>adjust({x})}/>
          <NumberBox label="Y from BB" v={q.y} min={-10000} max={10000} convert={unit} set={y=>adjust({y})}/>
        </>:null}
        <Switch label="Set 3D depth" value={q.z!=null} set={on=>adjust({z:on?guideDepth(scene,key,q):undefined})}/>
        {q.z!=null&&<><NumberBox label="Z from center" v={q.z} min={-2000} max={2000} set={z=>adjust({z})}/><small>Positive toward the drive side before steering.</small></>}
        {q.target==='fork'&&doc.design.g.forkType==='suspension'&&<><Switch label="Follow lower leg" value={!!q.lower} set={lower=>adjust({lower})}/><small>{q.lower?'Fixed to the axle during compression.':'Fixed to the crown during compression.'}</small></>}
        <Switch label="Switch inside / outside" value={q.port} set={port=>adjust({port})}/>
        <small>Sketch only. No workshop mark.</small>
        {onTube?.physical&&onFrame&&<div className="runActions"><Button icon={MapPin} disabled={busy||!canAdd} onClick={()=>toHardware('guide')}>Make guide</Button>
         <Button icon={CircleDot} disabled={busy||!canAdd} onClick={()=>toHardware('port')}>Make port</Button></div>}
       </>}
       {f&&<>
         <Switch label="Include fitting" value={f.enabled} set={enabled=>hardware({enabled})}/>
         <Select label="Fitting tube" inline value={f.tube} set={tube=>hardware({tube,side:false})} options={tubeOptions(scene)}/>
         <Select label="Fitting type" inline value={f.kind} set={kind=>hardware({kind,...sizes(kind)})} options={styles.slice(0,2)}/>
         <NumberBox label={(f.side?'Side ':'')+'Offset from '+(f.fromB?'B':'A')} v={f.offset} min={0} max={10000} convert={unit} set={offset=>hardware({offset})}/>
         <NumberBox label="Clockwise at A" v={f.clock} min={0} max={360} unit="°" set={clock=>hardware({clock})}/>
         <NumberBox label="Length" min={1} max={160} v={f.length} convert={unit} set={length=>hardware({length})}/>
         <NumberBox label="Width" min={1} max={100} v={f.width} convert={unit} set={width=>hardware({width})}/>
         <small>Physical fitting. Included in layout and marking checks when enabled.</small>
       </>}
     </section>}
     {!!run.warnings.length&&!reason&&<section className="cableCard">{run.warnings.map((t,i)=><Hint warning key={i}>{t}</Hint>)}</section>}
     {!reason&&<section className="cableCard">
       <h3>3D travel</h3>
       <NumberBox label="Service loop" v={line.serviceLoop??0} min={0} max={500} set={serviceLoop=>update({serviceLoop})}/>
       <NumberBox label="Available length" v={line.available??0} min={0} max={10000} set={available=>update({available})}/>
       <small>The loop adds length on the first outside span. Zero available skips the stock comparison. Motion samples estimate the route between guides.</small>
       {!motion&&<Button onClick={()=>{changeTool('select');viewMotion(true)}}>Check steering and travel</Button>}
     </section>}
     {!reason&&showControls&&<section className="cableCard">
       <NumberBox label="Cockpit sweep" unit="%" v={line.bow} min={0} max={200} step={5} set={bow=>update({bow})}/>
       <small>Adjust the bend where the line leaves the lever.</small>
     </section>}
     <section className="cableCard">
       <div className="cableRunTitle"><h3>Workshop fittings</h3><span>{count} on</span></div>
       <Button icon={SlidersHorizontal} onClick={()=>{v.setSub('cables');v.setModal('routes')}}>Manage guides & ports</Button>
       <Button icon={Printer} disabled={!runs.some(o=>!o.reason&&!o.line.hidden&&(o.stops.length||o.spans.length))} onClick={()=>output('Cables')}>Print routing sheets</Button>
       {count>0&&<Button icon={Printer} onClick={()=>output('Fittings')}>Print fitting schedule</Button>}
       {held>0&&<Hint warning>{held} on hold. Review before marking.</Hint>}
     </section>
    </aside>
    {motion?<CableMotion service={key} selected={selected} select={select} busy={busy}/>:<div className="cableRight">
     <div className="cableView">
      <div className="cableTools" role="toolbar" aria-label="Cable tools">
       {list.map(([k,label,Icon])=>{
         const blocked=k==='guide'||k==='port'?!onFrame||!canAdd:k==='point'?line.pins.length>=64:false
         return <button key={k} data-action={k} aria-label={label} title={blocked&&!onFrame?'Fork attachments use sketch points.':tips[k]}
          aria-pressed={tool===k} disabled={k!=='pan'&&k!=='select'&&(blocked||toolsBlocked)} onClick={()=>changeTool(k)}>
            <Icon size={16}/><span>{label}</span>
         </button>
       })}
       <div/>
       <button aria-pressed={all} onClick={()=>showAll(!all)} title="Preview all active runs"><Layers size={15}/>All runs</button>
       <button aria-pressed={interior} onClick={()=>showInside(!interior)} title="Show internal spans"><i/>Inside</button>
      </div>
      <Board {...{scene,front,rails,run,runs,tool,lock,selected,select,position,save,all,interior,busy,focus,setFocus}} setTool={changeTool}/>
     </div>
     <div className="cableFooter">
      <div>Projected path<b>{run.length?fmtU(run.length,unit,v.prefs.digits)+' '+unit:'—'}</b></div>
      <div>Outside<b>{run.length?fmtU(run.outside,unit,v.prefs.digits)+' '+unit:'—'}</b></div>
      <div>Inside<b>{run.length?fmtU(run.length-run.outside,unit,v.prefs.digits)+' '+unit:'—'}</b></div>
      <p>Side-view estimate only. Verify cut length, steering slack and suspension clearance on the bike.</p>
     </div>
    </div>}
   </div>
 </div>
}
