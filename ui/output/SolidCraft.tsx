import React,{useEffect,useMemo,useState} from 'react'
import {AlertCircle,Box,LoaderCircle} from 'lucide-react'
import {Hint,Select,Switch,Segment} from '../Controls'
import type {Scene} from '../types'
import {Viewer} from '../scene/Viewer'
import {viewCamera,type Viewpoint} from '../scene/assembly'
import {RGB} from '../scene/model'
import {O} from '../math'
import {frameStep,stepGroups,stepDefault,type StepResult} from './frameStep'
import './solidCraft.css'

type State={id:object,progress?:string,error?:string,output?:StepResult}
export function useFrameStep(scene:Scene,active:boolean){
 const [set,change]=useState(stepDefault)
 const [last,put]=useState<State>()
 const {doc,s}=scene
 // Changing settings or the bike invalidates the file immediately. Saving
 // is possible only for the exact model currently shown in the preview.
 const id=useMemo(()=>({}),[doc.design,doc.style.frame,s,set,active])
 useEffect(()=>{
   if(!active){put(undefined);return}
   let worker:Worker|undefined,timer:number
   const stop=()=>{worker?.terminate();worker=undefined;clearTimeout(timer)}
   const fail=(error:string)=>{stop();put({id,error})}
   const start=setTimeout(()=>{
     try{
       const job=frameStep(scene,set)
       worker=new Worker('./step-worker.js',{name:'Velodraft STEP writer'})
       timer=window.setTimeout(()=>fail('STEP took longer than two minutes. Try fewer tubes or turn off joint trimming.'),120000)
       worker.onmessage=e=>{
          if(!worker)return
          const {progress,error,output}=e.data
          if(progress){put({id,progress});return}
          if(error||!output?.step||!output.meshes?.length){fail(error||'The STEP model could not be verified.');return}
          stop()
          put({id,output})
       }
       worker.onerror=e=>{e.preventDefault();fail('The STEP writer stopped. Check the Windows package or try a smaller group.')}
       worker.onmessageerror=()=>fail('The model is too large. Try fewer tubes.')
       worker.postMessage({job})
     }catch(e){fail(e instanceof Error?e.message:'Check the tubing dimensions.')}
   },180)
   return ()=>{clearTimeout(start);stop()}
 },[id])
 const current=active&&last?.id===id?last:undefined
 return {set,change,current,scene}
}
type Panel=ReturnType<typeof useFrameStep>
export function SolidControls({panel}:{panel:Panel}){
 const {scene,set,change,current}=panel
 const {groups}=stepGroups(scene),out=current?.output
 return <>
   <Select label="Include" inline value={set.scope} set={scope=>change({...set,scope})} options={groups}/>
   <Switch label="Hollow tubes" value={set.hollow} set={hollow=>change({...set,hollow})} sub={set.hollow?'Wall and butt transitions':'Outside solids only'}/>
   <Switch label="Trim tube joints" value={set.trim} set={trim=>change({...set,trim})} sub={set.trim?'Solved tube intersections':'Square construction ends'}/>
   {out&&!!out.square&&<Hint warning>{out.square} {out.square===1?'end stays':'ends stay'} square at hardware or unresolved joints.</Hint>}
   <Hint>Open the STEP file in SolidCraft. Each tube is a separate solid. The bottom bracket is the origin. X points forward, Y left and Z up.</Hint>
   {scene.s.motion&&<Hint warning>Only fixed tubing is included. The moving rear assembly stays in Velodraft.</Hint>}
   <Hint>For wheels, drivetrain, suspension and hardware, choose 3D bike (GLB). STEP bends use sampled sections. Verify cuts in Notching.</Hint>
 </>
}
export function SolidView({panel}:{panel:Panel}){
 const {scene,current}=panel
 const [pose,rotate]=useState<Viewpoint>('orbit')
 const out=current?.output
 const parts=useMemo(()=>out?.meshes.map(m=>({data:m.data,ink:RGB(scene.doc.style.frame),shift:O}))||[],[out,scene.doc.style.frame])
 const camera=useMemo(()=>parts.length?viewCamera(parts,pose):undefined,[parts,pose])
 if(current?.error)return <div className="guideError"><AlertCircle/><h3>Check the STEP model</h3><p>{current.error}</p></div>
 if(!camera||!out)return <div className="scWait" role="status"><LoaderCircle size={23}/><b>Building STEP model</b><span>{current?.progress||'Preparing the tube sections'}</span></div>
 return <div className="bookview scExport">
   <div className="bookcap"><Box size={16}/><b>SolidCraft</b><div className="grow"/>
     <Segment label="STEP view" options={[[ 'orbit','Orbit'],['drive','Side'],['top','Top'],['front','Front']]} value={pose} onChange={rotate}/>
   </div>
   <Viewer label="STEP model" camera={camera} parts={parts} orientation={pose+'-'+panel.set.scope} ground={false}/>
   <div className="scStats"><b>{parts.length} {parts.length===1?'solid':'solids'}</b><span>{out.cuts} {out.cuts===1?'trim':'trims'}</span><span>{Math.ceil(out.step.length/1024)} KB</span><div className="grow"/>STEP reopened and checked</div>
 </div>
}
