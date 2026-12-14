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
import {viewCamera} from './assembly'
import {Viewer} from './Viewer'
import type {Texture} from './render'

type View='whole'|'A'|'B'
export function TubeView({scene,id,patterns,texture,exit}:{scene:Scene,id:string,patterns?:Pattern[],texture?:Texture,exit:()=>void}){
 const v=useV(),{s,doc}=scene,m=s.tubes[id],ends=endNames(scene,id)
 const [end,look]=useState<View>(m.target_a?'A':m.target_b?'B':'whole')
 const [joint,join]=useState(false)
 const all=end==='whole',b=end==='B',from=b?m.b:m.a
 const rim=b?m.rimB:m.rimA,target=b?m.target_b:m.target_a
 const p=patterns?.find(q=>q.id===id&&q.end===end)
 const blocked=!all&&target&&!rim
 const receiver=!all&&rim&&!!p&&!p.issue
 const parts=useMemo(()=>{
   const shell=new Shell()
   const tone=id.startsWith('f')?doc.style.fork:tubePaint(doc.style,id)
   member(shell,scene,id,{tone,patterns:patterns?.filter(q=>q.id===id),fitted:true,decal:id==='dt'||id==='ht'?texture:undefined})
   if(joint&&receiver&&p){
      // Show every pass at the end, including the relief at the shell.
      for(const name of new Set(p.setups.map(r=>r.receiver))){
        const f=doc.design.forkBuild,g=doc.design.g
        if(name==='hood'&&p.hood)flangeMesh(shell,p.hood,color.receiver)
        else if(name==='forkBoss'&&f)annulus(shell,s.p.front,f.bossDiameter/2,g.frontAxle/2,(id==='fbL'?-1:1)*(g.frontHub+f.bossWidth)/2,f.bossWidth,color.receiver)
        else if(s.tubes[name])member(shell,scene,name,{tone:color.receiver,patterns:patterns?.filter(q=>q.id===name),fitted:true})
      }
   }
   return shell.parts()
 },[scene,id,patterns,texture,joint,receiver,p])
 const camera=useMemo(()=>{
    if(all)return viewCamera(parts,'orbit')
    const base=section(m,b?m.length:0),into=mul(base.axis,b?-1:1)
    const lo=rim?(b?m.trim_b:m.trim_a):0,hi=rim?.hi||0
    const width=Math.max(45,base.h*2.65,base.b*2.65,(hi-lo)*2.35)
    const origin=add(from,mul(into,(hi+lo)/2+width*.18))
    const basis=axisCamera(unit(add(mul(into,-.63),base.w)),base.n)
    return {basis,origin,width:width*1.34,height:width,depth:5000}
 },[parts,all,end,m])
 const back=()=>{exit();v.setView('side');v.fit()}
 const notch=()=>{v.setNotch(id);v.setEnd(all?m.target_a?'A':'B':end);v.go('Notching')}
 return <>
    <div className="viewRow">
      <Button icon={ArrowLeft} kind="subtle" onClick={exit}>Assembly</Button>
      <Segment label="Inspect tube" options={[[ 'whole','Whole tube'],['A','A · '+ends[0]],['B','B · '+ends[1]]]} value={end} onChange={look}/>
      <div className="grow"/>
      <Button icon={receiver&&joint?EyeOff:Eye} disabled={!receiver} onClick={()=>join(!joint)}>{receiver&&joint?'Hide receiver':'Show receiver'}</Button>
    </div>
    <div className="modelViewport" data-testid="isolated-tube">
      <Viewer parts={parts} camera={camera} orientation={id+end+v.zoomReset} label="Isolated tube" markers={all?[{at:m.a,text:'A · '+ends[0],dy:32},{at:m.b,text:'B · '+ends[1],dy:-32}]:[]}/>
      <div className="viewStamp"><Box size={15}/>{shopName(id)}
       {!all&&<b>{end} · {blocked?'On hold':rim?'Fitted edge':'No cut assigned'}</b>}
      </div>
      <div className="viewFlags">
       {(!m.form_ok||blocked||all&&!m.pattern_ok)&&<button onClick={()=>v.setModal('issues')}><TriangleAlert size={14}/>Review issues</button>}
       {(all?(m.target_a||m.target_b):target)&&<button onClick={notch}><ScanLine size={15}/>Notching</button>}
      </div>
    </div>
    <div className="spatialDesc">
      <Button kind="subtle" onClick={back}>2D drawing</Button>
      <span>{all?'Select an end to look at its actual cut.':blocked?'Cut unresolved. Square end shown for reference.':rim?'Tip to root '+fmt(rim.hi-(b?m.trim_b:m.trim_a),2)+' mm · Check the wrap for cutting.':'No miter modeled at this end.'}</span>
    </div>
 </>
}
