import {useBagTextures} from '../bags/finish'
import React,{useMemo,useState} from 'react'
import {AlertCircle,Box,ChevronRight,LoaderCircle} from 'lucide-react'
import {Button,Hint,Select,Segment,Switch} from '../Controls'
import {useV} from '../studio'
import {compact} from '../math'
import {hasBadge,hasLogo} from '../Decal'
import {canShowModels} from '../yoke/placement'
import {motionScene} from '../linkage/model'
import {forkCompression} from '../forkParts'
import {useDrawingPatterns} from '../useHoodPreview'
import {assembly,hasMounts,viewCamera,type Group,type Show,type Viewpoint} from '../scene/assembly'
import {Viewer} from '../scene/Viewer'
import {useTransfer} from '../scene/Transfer'
import {bikeGlb} from './bikeGlb'
import {installedPart} from '../rearPartsData'
import {shopView} from '../scene/shopViews'
import type {Pattern} from '../types'

const options:[Group,string][]=[['bike','Complete bike'],['frame','Bare frame'],['rolling','Wheels & frame'],['rear','Rear end'],['front','Front end']]
const order=['Frame','Rear hardware','Custom hardware','Suspension','Fork','Front wheel','Rear wheel','Drivetrain','Brakes','Cockpit','Seating','Mounts','Water bottles','Cargo','Bags','Cables']
type Choice=Group|'view'
const group=(name:string)=>name.split(' / ')[0]

export function useBikeAssembly(active:boolean,base:Pattern[]|undefined){
 const v=useV(),{doc,g,s,sim}=v
 const view=v.assemblyView.current
 const local=installedPart(doc,'dropout')
 const privateDrawing=!!(local?.kind==='reference'&&shopView(doc,local))
 const [shopDrawings,permit]=useState(false)
 const [scope,setScope]=useState<Choice>(()=>view?'view':'bike')
 const [hidden,omit]=useState<Set<string>>(()=>new Set())
 const [art,setArt]=useState(true),[models,place]=useState(view?.reference!==false)
 const [cables,setCables]=useState(view?.cables??v.layer.cables)
 const [mounts,setMounts]=useState(view?.mounts??v.layer.extras)
 const [bags,setBags]=useState(view?.bags??v.layer.bags!==false)
 const [bottles,setBottles]=useState(view?.bottles??v.layer.bottles!==false)
 const current=scope==='view'?view:undefined
 const graphic=hasLogo(doc.style)||hasBadge(doc.style)||!!doc.style.wordmark.trim()||!!doc.style.topLabel.trim()||bags&&s.bags.some(p=>p.spec.enabled&&p.spec.finish?.print)
 const decal=useTransfer(doc.style,false,active&&art,'export-')
 const badge=useTransfer(doc.style,true,active&&art,'export-')
 const top=useTransfer(doc.style,'top',active&&art,'export-')
 const patterns=useDrawingPatterns(v.data,active,{patterns:base})
 const travel=view?.travel??forkCompression(g,sim)
 const scene=useMemo(()=>active?motionScene(v.data,sim):v.data,[v.data,sim,active])
 const bagRevision=useBagTextures(scene)
 const model=useMemo(()=>{
   if(!active||!patterns||decal.pending||badge.pending||top.pending)return
   try{
     const opt:Show={group:scope==='view'?'bike':scope,angle:view?.angle??0,travel,crank:view?.crank??g.crankAngle,
       drive:true,tires:true,spokes:true,active:'',labels:false,...current,reference:models,cables,mounts,bottles,bags,bagArt:art,shopDrawings}
     const result=assembly(scene,patterns,opt,decal.texture,badge.texture,current?.framed,true,top.texture)
     if(!result.parts.length)throw Error('Choose a different set of parts.')
     return {...result,opt}
   }catch(err){return {opt:undefined,parts:undefined,invalid:undefined,error:err instanceof Error?err.message:'Check the bike geometry.'}}
 },[active,patterns,scene,bagRevision,art,scope,view,current,models,cables,mounts,bottles,bags,shopDrawings,travel,g.crankAngle,decal.texture,badge.texture,top.texture,decal.pending,badge.pending,top.pending])
 const parts=useMemo(()=>model?.parts?.filter(p=>!hidden.has(p.component!))??[],[model,hidden])
 const names=useMemo(()=>Array.from(new Set(model?.parts?.map(p=>p.component!))),[model])
 const groups=useMemo(()=>Array.from(new Set(names.map(group))).sort((a,b)=>order.indexOf(a)-order.indexOf(b)),[names])
 const count=names.filter(n=>!hidden.has(n)).length
 const set=(keys:string[],on:boolean)=>omit(old=>{
    const next=new Set(old)
    for(const key of keys)if(on)next.delete(key);else next.add(key)
    return next
 })
 const reset=(value:Choice)=>{
   setScope(value);omit(new Set())
   // Start each scope with the effective layers, including Bike only.
   // Any hidden gear the builder adds in this dialog is export-only.
   const source=value==='view'?view:undefined
   setBags(source?.bags??v.layer.bags!==false)
   setCables(source?.cables??v.layer.cables)
   setBottles(source?.bottles??v.layer.bottles!==false)
   setMounts(source?.mounts??v.layer.extras)
 }
 const save=()=>bikeGlb(parts,scene.s.p.bb).bytes
 const source=<>{decal.source}{badge.source}{top.source}</>
 return {scope,reset,model,parts,names,groups,count,hidden,set,save,source,view,
   mounts,setMounts,hasMounts:!current?.framed&&model?.opt&&hasMounts(scene.s,model.opt.group),
   privateDrawing,shopDrawings,permit,bags,setBags,hasBags:s.bags?.some(r=>r.spec.enabled),bottles,setBottles,cargo:s.mounts.some(r=>r.spec.enabled&&r.envelope),art,setArt,graphic,failed:decal.failed||badge.failed||top.failed,models,place,cables,setCables,
   custom:canShowModels(scene),susp:s.motion?sim:undefined}
}
type Panel=ReturnType<typeof useBikeAssembly>
function Family({name,panel}:{name:string,panel:Panel}){
 const [open,expand]=useState(false)
 const keys=panel.names.filter(k=>group(k)===name)
 const on=keys.filter(k=>!panel.hidden.has(k)).length
 const some=on>0&&on<keys.length
 return <div className="glbFamily">
   <div className="glbGroup">
     <label><input type="checkbox" ref={n=>{if(n)n.indeterminate=some}} checked={on===keys.length} onChange={e=>panel.set(keys,e.target.checked)}/>{name}</label>
     <button aria-expanded={open} aria-label={(open?'Collapse ':'Expand ')+name} onClick={()=>expand(!open)}>
       <span>{on} / {keys.length}</span><ChevronRight size={14}/>
     </button>
   </div>
   {open&&<div className="glbMembers">{keys.map(k=><label key={k}><input type="checkbox" checked={!panel.hidden.has(k)} onChange={e=>panel.set([k],e.target.checked)}/>{k.slice(name.length+3)}</label>)}</div>}
 </div>
}
export function BikeControls({panel:p}:{panel:Panel}){
 const opt=p.model?.opt
 return <>
   {p.source}
   <Select label="Start with" inline value={p.scope} options={p.view?[[ 'view','Current 3D view'],...options]:options} set={x=>p.reset(x as Choice)}/>
   {p.failed&&<Hint warning>One or more graphics could not be loaded. Check the preview.</Hint>}
   {!!p.model?.invalid?.length&&<Hint warning>{p.model.invalid.some(id=>id.startsWith('Suspension yoke'))?'The saved yoke has no current placement. Review it in Yoke clearance.':'Draft or held joints appear as preview geometry. Verify their miters in Notching.'}</Hint>}
   <div className="glbTitle"><strong>Parts to include</strong><button onClick={()=>p.set(p.names,true)}>All</button><button onClick={()=>p.set(p.names,false)}>None</button></div>
   {p.model?.parts&&<div className="glbTree" role="group" aria-label="Parts to include">
     {p.groups.map(name=><Family key={name} name={name} panel={p}/>)}
   </div>}
   {p.view&&<button className="glbReset" onClick={()=>p.reset('view')}>Reset to current 3D view</button>}
   {p.privateDrawing&&<Switch label="Local dropout contours" value={p.shopDrawings} set={p.permit} sub="Embed shapes from this PC’s drawing library. Leave off for a generic dropout."/>}
   {p.custom&&<Switch label="Placed hardware models" value={p.models} set={p.place} sub="Use your placed models in place of the illustrated parts."/>}
   {p.graphic&&<Switch label="Decals & headbadge" value={p.art} set={p.setArt} sub="Sample decals, lettering and bag prints as surface colors."/>}
   {p.hasMounts&&!p.mounts&&<Button onClick={()=>p.setMounts(true)}>Include hidden mounts &amp; fittings</Button>}
   {p.hasBags&&opt?.group==='bike'&&!p.bags&&<Button onClick={()=>p.setBags(true)}>Include hidden bags</Button>}
   {p.cargo&&opt?.group==='bike'&&!p.bottles&&<Button onClick={()=>p.setBottles(true)}>Include hidden bottles & cargo</Button>}
   {opt?.group==='bike'&&<Switch label="Cable routing" value={p.cables} set={p.setCables} sub="Visible external runs, with estimated depth."/>}
   <Hint>Open the GLB in SolidCraft for a full-size mesh assembly. Choose STEP for separate tube solids. Verify cuts in Notching.</Hint>
 </>
}
export function BikeView({panel:p}:{panel:Panel}){
 const [pose,rotate]=useState<Viewpoint>('orbit')
 const camera=useMemo(()=>p.parts.length?viewCamera(p.parts,pose):undefined,[p.parts,pose])
 if(!p.model)return <div className="scWait" role="status"><LoaderCircle size={23}/><b>Preparing 3D parts</b></div>
 if(p.model.error)return <div className="guideError"><AlertCircle/><h3>Check the assembly</h3><p>{p.model.error}</p></div>
 if(!camera||!p.model.opt)return <div className="scWait"><b>Select parts to preview and save</b><span>Use All to restore the assembly.</span></div>
 const {group,travel,angle}=p.model.opt
 return <div className="bookview scExport">
   <div className="bookcap"><Box size={16}/><b>SolidCraft · GLB</b><div className="grow"/>
     <Segment label="Assembly view" options={[[ 'orbit','Orbit'],['drive','Drive'],['other','Non-drive'],['top','Top'],['front','Front']]} value={pose} onChange={rotate}/>
   </div>
   <Viewer label="GLB assembly" camera={camera} parts={p.parts} orientation={pose+'-'+p.scope} ground={false}/>
   <div className="scStats"><b>{p.count} of {p.names.length} parts</b>
     {group!=='frame'&&group!=='rear'&&<><span>Steer {compact(angle)}°</span><span>Fork {compact(travel)} mm</span></>}
     {p.susp&&<span>{p.susp==='bottomOut'?'Bottom-out':p.susp==='sagged'?'At sag':'Extended'}</span>}
     <div className="grow"/>Mesh assembly · 1:1
   </div>
 </div>
}
