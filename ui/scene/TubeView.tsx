import React,{useMemo,useState} from 'react'
import {ArrowLeft,Box,Eye,EyeOff,ScanLine,TriangleAlert} from 'lucide-react'
import type {Pattern,Scene} from '../types'
import {shopName} from '../types'
import {useV} from '../studio'
import {Button,Segment} from '../Controls'
import {add,mul,unit,fmt} from '../math'
import {endNames} from '../stock'
import {tubePaint} from '../paint'
import {Shell,member,section,axisCamera,color} from './model'
import {flangeMesh} from './flange'
import {annulus} from './parts'
import {referenceAt,referenceChunk} from './reference'
import {atJoint,coupling,locateHood,tubeTone,limitedContour,trialContour,visualContour} from './stayHardware'
import {viewCamera} from './assembly'
import {Viewer} from './Viewer'
import {referenceHood} from './drawingHoods'
import type {Texture} from './render'

type View='whole'|'A'|'B'
export function TubeView({scene,id,patterns,texture,exit,initialReceiver=false,initialEnd}:{initialReceiver?:boolean,initialEnd?:View,scene:Scene,id:string,patterns?:Pattern[],texture?:Texture,exit:()=>void}){
 const v=useV(),{s,doc}=scene,m=s.tubes[id],ends=endNames(scene,id)
 const [end,look]=useState<View>(initialEnd??(m.target_a||atJoint(s,id,'A')?'A':m.target_b||atJoint(s,id,'B')?'B':'whole'))
 const [mode,show]=useState('section')
 const [joint,join]=useState(initialReceiver)
 const all=end==='whole',b=end==='B',from=b?m.b:m.a
 const rim=b?m.rimB:m.rimA,target=b?m.target_b:m.target_a
 const p=patterns?.find(q=>q.id===id&&q.end===end)
 const f=atJoint(s,id,end)
 const preset=p&&referenceHood(doc.design,p)
 const hood=!all&&!b&&(doc.design.hoods?.find(h=>h.id===id)||p?.hood?.spec)
 const blocked=!!(!all&&(target||hood)&&!rim||f?.holds.length)
 const model=referenceAt(scene,id,end)
 const receiver=!!model||!!f||!!hood||!!(!all&&rim&&p&&!p.issue)
 const actual=!!(model&&joint&&(mode==='model'||!f&&!hood))
 const sectioned=joint&&!!f&&mode==='section'
 const pull=joint&&f&&mode==='apart'?f.engagement+Math.max(f.tubeOd*.65,8):0
 const parts=useMemo(()=>{
   const shell=new Shell()
   const tone=id.startsWith('f')?doc.style.fork:tubePaint(doc.style,id)
   member(shell,scene,id,{tone,paint:true,cutaway:sectioned,patterns:patterns?.filter(q=>q.id===id).map(visualContour),fitted:true,decal:id==='dt'||id==='ht'||id==='tt'?texture:undefined})
   if(actual&&model)shell.surface(referenceChunk(model,'#7488a2'))
   else if(joint&&f)coupling(shell,f,tubeTone(f,'#ca8739'),sectioned,pull)
   else if(joint&&hood)flangeMesh(shell,locateHood(scene,hood),blocked?'#dd842e':color.receiver)
   else if(joint&&receiver&&p){
      // Show every pass at the end, including the relief at the shell.
      for(const name of new Set(p.setups.map(r=>r.receiver))){
        const f=doc.design.forkBuild,g=doc.design.g
        if(name==='hood'&&p.hood)flangeMesh(shell,p.hood,color.receiver)
        else if(name==='forkBoss'&&f)annulus(shell,s.p.front,f.bossDiameter/2,g.frontAxle/2,(id==='fbL'?-1:1)*(g.frontHub+f.bossWidth)/2,f.bossWidth,color.receiver)
        else if(s.tubes[name])member(shell,scene,name,{tone:color.receiver,patterns:patterns?.filter(q=>q.id===name),fitted:true})
      }
   }
   return shell.parts()
 },[scene,id,patterns,texture,joint,receiver,p,sectioned,pull,f,hood,actual])
 const camera=useMemo(()=>{
    if(all)return viewCamera(parts,'orbit')
    const base=section(m,b?m.length:0),into=mul(base.axis,b?-1:1)
    const lo=rim?(b?m.trim_b:m.trim_a):0,hi=rim?.hi||0
    const width=Math.max(45,base.h*2.65,base.b*2.65,(hi-lo)*2.35,f?f.spec.depth*2+15+pull*.84:0)
    const origin=add(from,mul(into,f?(f.spec.kind==='plug'?f.engagement:0)*.45+width*.09-pull*.54:(hi+lo)/2+width*.18))
    const basis=axisCamera(unit(add(mul(into,sectioned?-.12:-.63),base.w)),base.n)
    return {basis,origin,width:width*1.34,height:width,depth:5000}
 },[parts,all,end,m,f,sectioned,pull])
 const back=()=>{exit();v.setView('side');v.fit()}
 const notch=()=>{v.setNotch(id);v.setEnd(all?m.target_a?'A':'B':end);v.go('Notching')}
 return <>
    <div className="viewRow">
      <Button icon={ArrowLeft} kind="subtle" onClick={exit}>Assembly</Button>
      <Segment label="Inspect tube" options={[[ 'whole','Whole tube'],['A','A · '+ends[0]],['B','B · '+ends[1]]]} value={end} onChange={look}/>
      <div className="grow"/>
      {joint&&(f||hood&&model)&&<Segment label="Joint display" options={[...f?[['assembled','Fitted'],['section','Cutaway'],['apart','Apart']] as [string,string][]:[['assembled','Hood']] as [string,string][],...model?[['model','Model'] as [string,string]]:[]]} value={actual?'model':!f||mode==='model'?'assembled':mode} onChange={show}/>}
      <Button icon={receiver&&joint?EyeOff:Eye} disabled={!receiver} onClick={()=>join(!joint)}>{receiver&&joint?'Hide receiver':'Show receiver'}</Button>
    </div>
    <div className="modelViewport" data-testid="isolated-tube">
      <Viewer parts={parts} camera={camera} orientation={id+end+v.zoomReset+mode+joint} label="Isolated tube" markers={all?[{at:m.a,text:'A · '+ends[0],dy:32},{at:m.b,text:'B · '+ends[1],dy:-32}]:[]}/>
      <div className="viewStamp"><Box size={15}/>{shopName(id)}
       {!all&&<b>{end} · {p&&limitedContour(p)?'Check flange':p&&trialContour(p)?preset?'Preset preview':'Draft preview':blocked?'On hold':f?f.spec.kind==='plug'?'Over plug':'Into socket':rim?'Fitted edge':'No cut assigned'}</b>}
      </div>
      <div className="viewFlags">
       {(!m.form_ok||blocked||all&&!m.pattern_ok)&&<button onClick={()=>v.setModal('issues')}><TriangleAlert size={14}/>Review issues</button>}
       {(f||hood)&&<button onClick={()=>{v.setStay(id);v.setEnd(b?'B':'A');v.setModal('hardwareFit')}}><ScanLine size={15}/>Hardware fit</button>}
       {(all?(m.target_a||m.target_b):target)&&<button onClick={notch}><ScanLine size={15}/>Notching</button>}
      </div>
    </div>
    <div className="spatialDesc">
      <Button kind="subtle" onClick={back}>2D drawing</Button>
      <span>{all?'Select an end to look at its actual cut.':p&&limitedContour(p)?p.issue:p&&trialContour(p)?preset?'Preset hood only. Measure and confirm the landing before cutting.':'Draft miter preview · confirm the actual hood dimensions before making a cut.':actual?'Imported model · check position against the measured interfaces. Reference only.':f?(blocked?'On hold · ':'')+(pull?'Separated for inspection · ':'')+fmt(f.engagement,2)+' mm engagement · '+fmt(f.spec.gap,2)+' mm stop gap'+(f.clearance==null?'':' · '+fmt(f.clearance,3)+' mm on diameter')+(f.spec.kind==='socket'&&!f.spec.wall?' · Wall unknown':''):blocked?'Cut unresolved. Square end shown for reference.':rim?'Tip to root '+fmt(rim.hi-(b?m.trim_b:m.trim_a),2)+' mm · Check the wrap for cutting.':'No miter modeled at this end.'}</span>
    </div>
 </>
}
