import React,{useEffect,useMemo,useState} from 'react'
import {Play,Pause} from 'lucide-react'
import type {Arm} from './members'
import {deg,mm,pairName} from './members'
import {armPlan} from './memberForm'
import {feedPlace} from '../shop'
import {clockLabel,spin} from './memberShop'
import {Viewer} from '../scene/Viewer'
import {bendCamera,bendMesh,Stage} from '../scene/forming'
import {StockDial} from '../BendView'
import {IconButton,Segment} from '../Controls'
import {clamp,fmt} from '../math'

type Props={m:Arm,index:number,select?:(i:number)=>void}
export function ArmRehearsal({m,index,select}:Props){
 if(m.blank==null||!m.bends[index])return null
 // A changed bend cancels a previous replay. Never display its playhead
 // beside dimensions for a different setup.
 return <Replay key={pairName(m)+'-'+index+JSON.stringify([m.dieClock,m.bends])} m={m} index={index} select={select}/>
}
function Replay({m,index,select}:Props){
 const [progress,seek]=useState(0),[playing,play]=useState(false),[view,look]=useState<Stage>('angle')
 const [free,rotated]=useState(false)
 const plan=useMemo(()=>armPlan(m),[m]),die=m.dieClock
 const key=pairName(m)+' / '+index+' / '+view
 const part=m.bends[index],next=m.bends[index+1]
 const mesh=useMemo(()=>bendMesh(m,plan,index,die,progress),[m,plan,index,die,progress])
 const camera=useMemo(()=>bendCamera(m,plan,index,die,view),[m,plan,index,die,view])
 const state=mesh.state,at=progress<=0?'Before turn':progress<1?'Turning':progress===1?'Indexed':progress<2?'Forming':'Bent'
 const [a,b]=m.code
 const move=(v:number)=>{play(false);seek(v)}
 useEffect(()=>{
   if(!playing)return
   let id=0,last=-1
   const start=performance.now()-progress*1800
   const frame=(t:number)=>{
     if(t-last>39){
       const q=clamp((t-start)/1800,0,2)
       seek(q);last=t
       if(q===2){play(false);return}
     }
     id=requestAnimationFrame(frame)
   }
   id=requestAnimationFrame(frame)
   return()=>cancelAnimationFrame(id)
 },[playing])
 const turn=Math.abs(part.stockTurn)<.005?'No turn':part.stockTurn>0?'Clockwise':'Counterclockwise'
 return <div className="armBend" data-testid="arm-rehearsal">
  <div className="maFlex">
   <h3>{pairName(m)} · Bend {index+1} of {m.bends.length}</h3>
   {select&&m.bends.length>1&&<Segment label="Rehearsal bend" value={String(index)}
    options={m.bends.map((_,i)=>[String(i),'Step '+(i+1)] as [string,string])} onChange={k=>select(+k)}/>}
   <Segment label="Bender camera" value={view} onChange={look} options={[[ 'angle','3D'],['flat','Bend plane'],['from','Along feed']]}/>
  </div>
  <div className="abStage">
   <div className="abObject">
    <div className="rehearseCanvas">
     <Viewer camera={camera} parts={mesh.parts} label={'Bend '+(index+1)+' on '+pairName(m)}
       orientation={key} onRotate={rotated} markers={view==='from'||free?[]:[
         {at:mesh.start,text:a,dx:-20},{at:mesh.end,text:b,dx:20},
         {at:mesh.O,text:'Mark '+fmt(part.mark,2),dy:39,ink:'#925019'}
       ]}/>
     <div className="rehearseBadge" data-testid="arm-phase">{at} · {deg(state.theta)}</div>
    </div>
    <div className="phaseChange">
      <IconButton title={playing?'Pause turn':'Play turn and bend'} icon={playing?Pause:Play}
       onClick={()=>{if(!playing&&progress>=2)seek(0);play(!playing)}}/>
      <div className="phaseBar">
       <input type="range" min="0" max="2" step=".01" aria-label="Turn and bend progress" value={progress} onChange={e=>move(+e.target.value)}/>
       <div>{['Before turn','Indexed','Bent'].map((label,i)=><button className={progress===i?'current':''} key={label} onClick={()=>move(i)}>{label}</button>)}</div>
      </div>
    </div>
   </div>
   <div className="abIndex">
    <strong>Look from {a} toward {b}</strong>
    <StockDial stripe={state.stripe} double={state.clockDouble} die={die} target={part.stripeClock} move={part.stockTurn}/>
    <div><b>{turn}{turn!=='No turn'?' · '+deg(part.stockTurn):''}</b>
      <small>Single now · {clockLabel(state.stripe)}</small>
      <div className="abFinish">After turn</div>
      <div className="abStripe">Single · {feedPlace(part.stripeClock)}</div>
      <small>{clockLabel(part.stripeClock)}</small>
      <div className="abStripe double">Double · {feedPlace(part.stripeClock+90)}</div>
      <small>{clockLabel(part.stripeClock+90)}</small>
    </div>
   </div>
  </div>
  <div className="abReads">{[
     ['Raw '+a+' mark',mm(part.mark)],['Straight feed',mm(part.feed)],['Turn stock',spin(part.stockTurn)],
     ['Finished bend',deg(part.geometry.turn)],['Centerline radius',mm(part.geometry.radius,3)]
   ].map(([label,reading])=><div key={label}><small>{label}</small><b>{reading}</b></div>)}</div>
  <small>{index?'Start at the previous stripe position.':'Begin with the single stripe up.'} Keep the die at {feedPlace(m.dieClock)} ({clockLabel(m.dieClock)}). {next?'After this arc, feed '+mm(next.feed)+' to the next start.':mm(m.remaining)+' remains after this arc.'} Ideal bend. Check tool and clamp clearance on scrap.</small>
 </div>
}
