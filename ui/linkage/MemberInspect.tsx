import React,{useMemo,useState} from 'react'
import {ArrowRightLeft} from 'lucide-react'
import {Segment,Switch,Button} from '../Controls'
import {add,sub,pt,mul,unit,xy,off,sin,cos,clamp} from '../math'
import {asBuilt,axisCamera,turn,Shell,cross,Z,Basis,color} from '../scene/model'
import {armSkin} from '../scene/moving'
import {revolved} from '../scene/parts'
import {viewCamera} from '../scene/assembly'
import {Viewer,Camera,Marker} from '../scene/Viewer'
import type {Arm} from './members'
import {pairName,sideSign,mm,deg} from './members'
import {EndIndex,ends,angleText,cue,clockText} from './memberMill'

type Pose='mill'|'detail'|'end'|'bike'
const modes:[Pose,string][]=[['mill','At mill'],['detail','Joint detail'],['end','From saw'],['bike','On bike']]
export function inspectArm(m:Arm,i:EndIndex,pose:Pose,show:boolean){
 if(!m.wrapReady)return
 const s=m.cuts[i],d=s.contact
 if(!d)return
 const shell=new Shell()
 if(!armSkin(shell,m,'#adc1d4',undefined,true))return
 const right=unit(xy(s.direction))
 const aligned:Basis=[right,Z,cross(right,Z)]
 const markers:Marker[]=[]
 const r=m.od/2,joint=s.pivot
 if(show&&pose!=='end'){
    if(pose==='mill'){
       // Outside of the cup is the actual cylinder. Height, arbor
       // and tooth spacing are visual references only.
       const axis=(mm:number)=>off(joint,0,0,mm)
       const rad=d.diameter/2,wall=clamp(rad*.085,.4,1.8)
       const mid=d.axisTrim*s.direction.z,range=r/Math.max(.00001,Math.hypot(s.direction.x,s.direction.y))
       const low=mid-range-5,top=mid+range+8
       const w=clamp(rad*.27,1.2,6)
       revolved(shell,joint,[[rad,low],[rad-wall,low],[rad-wall,top-wall],[w,top-wall],[w,top],[rad,top]],'#607a97',undefined,128)
       const tooth=(a:number,z:number,size=rad)=>off(joint,size*cos(a),size*sin(a),z)
       const count=Math.max(10,Math.round(rad*1.6)),step=360/count
       for(let t=0;t<count;t++){
          const a=step*t,b=a+step*.76,c=a+step*.96
          const h=low-Math.min(2.1,rad*.25)
          shell.tri(color.band,tooth(b,h),tooth(c,low),tooth(a,low))
          shell.quad(color.steel,tooth(a,low),tooth(a,low,rad-wall),tooth(b,h,rad-wall),tooth(b,h))
       }
       shell.cylinder(axis(top-wall),axis(top+14),w,color.band)
       shell.cylinder(axis(top+14),axis(top+20),w*1.6,color.dark,32,w*2.3)
       shell.cylinder(axis(top+20),axis(top+27),w*2.3,color.steel,32)
    }else{
       for(const j of ends){
          if(pose==='detail'&&j!==i)continue
          const c=m.cuts[j],support=c.contact!
          const at=pt(c.pivot.x,c.pivot.y,sideSign(m.side)*support.center)
          shell.cylinder(off(at,0,0,-support.width/2),off(at,0,0,support.width/2),support.diameter/2,'#637a93',120)
       }
    }
 }
 const parts=shell.parts(),span=Math.max(m.od,d.diameter)
 let camera:Camera
 if(pose==='detail'){
   camera={basis:turn(aligned,37,18),origin:add(joint,mul(s.direction,d.axisTrim+r*.47)),
     width:span*3.5,height:span*2.12,depth:(m.chord+3*span)*2.5}
 }else if(pose==='end'){
   camera={basis:axisCamera(mul(s.direction,-1),Z),origin:joint,width:m.od*2,height:m.od*1.89,depth:(m.chord+3*span)*2.5}
 }else{
   const basis=pose==='mill'?aligned:asBuilt
   camera=viewCamera(parts,basis)
   for(const j of ends){
     const cut=m.cuts[j]
     const at=add(cut.pivot,mul(cut.direction,cut.contact!.axisTrim+1.5))
     markers.push({at,text:m.code[j],dy:pose==='mill'?34:-28,dx:pose==='mill'?(i===j?-18:-7):0,ink:i===j?'#175eb0':'#364b65'})
   }
 }
 return {camera,parts,markers}
}

export function MemberInspect({m,offSquare,marks,locked}:{m:Arm,offSquare:boolean,marks:boolean,locked?:EndIndex}){
 const [chosen,select]=useState<EndIndex>(0),[pose,change]=useState<Pose>('mill')
 const i=locked??chosen
 const [show,toggle]=useState(true),[free,rotate]=useState(false)
 const item=useMemo(()=>inspectArm(m,i,pose,show),[m,i,pose,show])
 const c=m.cuts[i],d=c.contact
 if(!item||!d)return null
 const [single,double]=clockText(c,marks)
 const front=pose==='end',mill=pose==='mill'
 const label=free?'Free orbit · reset to use setup':mill?'Operator · drive up':front?'From '+c.joint+' along its straight':pose==='detail'?'Joint '+c.joint+' · oblique':'Drive side view'
 return <div className="motionPaper maCard" data-testid="inspect-arm">
    <div className="maFlex"><h3>{pairName(m)} · {c.joint} at saw</h3>
      {locked==null?<Button icon={ArrowRightLeft} onClick={()=>select(i?0:1)}>Swap to {m.code[1-i]}</Button>:<b>{m.code[1-i]} to right</b>}
    </div>
    <div className="maFlex">
      <Segment label="Arm camera" value={pose} options={modes} onChange={change}/>
      {!front&&<Switch label={mill?'Show hole saw':'Round support'} value={show} set={toggle}/>}
    </div>
    <div className="maFlex maInspectionRead" aria-live="polite">
      <b className="maAngle">{angleText(c,offSquare)}</b><strong>{cue(m,i)}</strong><b>Hole saw Ø{mm(d.diameter,3)}</b>
    </div>
    <div className="maOrbit">
     <Viewer {...item} label="Rotate a moving tube" orientation={pairName(m)+pose+c.joint} onRotate={rotate}
       overlay={(project,w,h,scale)=>{
          if(free)return null
          const {x,y}=project(c.pivot)
          if(mill){
             const a=(c.rise?1:-1)*c.tilt,delta=m.od*.5*scale+13
             const from=d.root*scale+2,to=Math.min(c.straight,m.rootSpan!+d.root)*scale-2
             const start=pt(x+from*cos(a)-delta*sin(a),y-from*sin(a)-delta*cos(a))
             const stop=pt(x+to*cos(a)-delta*sin(a),y-to*sin(a)-delta*cos(a))
             const mid=(start.x+stop.x)/2,top=Math.min(start.y,stop.y)
             const height=Math.max(26,top-17)
             const fit=to>from+18&&start.x>7&&stop.x<w-7&&top>11&&stop.y<h-7&&start.y<h-7
             const arrow=c.tilt<.005?'Level':(c.rise?'Up ':'Down ')+deg(c.tilt)
             return <>
              <g strokeWidth={1} stroke="#7c97b2" strokeDasharray="5 5">
               <line x1={0} y1={y} x2={w} y2={y}/>
               {!show&&<line x1={x} y1={0} x2={x} y2={h}/>}
              </g>
              {fit&&<g>
               <line x1={start.x} y1={start.y} x2={stop.x} y2={stop.y} stroke="#165db8" strokeWidth={2}/>
               <path d="M-9 -4 L0 0 L-9 4" transform={`translate(${stop.x} ${stop.y}) rotate(${-a})`} stroke="#165db8" strokeWidth={2} fill="none"/>
               {mid>72&&mid<w-100&&top>52&&<g>
                <rect x={mid-70} y={height-13} width={140} height={24} rx={6} fill="#e4efff"/>
                <text x={mid} y={height+3} fill="#124688" fontSize={12} fontWeight={650} textAnchor="middle">Vise · {arrow}</text>
               </g>}
              </g>}
             </>
          }
          if(!front)return null
          const r=m.od*scale/2
          return <g transform={`translate(${x},${y})`}>
             {['Top','You','Vise','Away'].map((s,j)=>{
                const a=j*90
                return <text key={s} x={(r+29)*sin(a)} y={5-(r+26)*cos(a)} textAnchor="middle" stroke="white" strokeWidth={4} paintOrder="stroke" fontSize={13} fill="#152e4c" fontWeight={600}>{marks?['12','3','6','9'][j]:s}</text>
             })}
             {[c.singleClock,c.doubleClock-2,c.doubleClock+2].map((a,k)=>
              <line key={k} x1={r*sin(a)} y1={-r*cos(a)} x2={(r+14)*sin(a)} y2={-(r+14)*cos(a)} strokeWidth={k?2.5:4} stroke={k?color.orange:color.blue}/>)}
          </g>
       }}/>
     <div className="poseLabel">{label}</div>
    </div>
    <div className="inspectKey">
      <span><i className="stripe single"/> Single · <b>{single}</b></span>
      <span><i className="stripe double"/> Double · <b>{double}</b></span>
    </div>
    <small>{free?'Double-click the model to restore the reference. ':!mill?'Setup values refer to At mill. ':''}Set the vise from the straight at {c.joint}. The opposite tip can curve the other way. Check actual tool depth and vise clearance.</small>
 </div>
}
