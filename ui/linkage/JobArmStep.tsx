import React from 'react'
import type {Position} from '../jobs'
import type {Shop} from '../types'
import {Arm} from './members'
import {ArmRehearsal} from './ArmRehearsal'
import {MemberInspect} from './MemberInspect'
import {SheetPreview} from '../print/svg'
import {blankArt,layoutArt} from './memberPrint'

// A job step always follows the selected physical joint. The model can
// orbit without changing which end receives the work entry.
export function JobArmStep({arm:m,line,shop}:{arm:Arm,line:Position,shop:Shop}){
 const [,step,key]=line.op.id.split('.')
 const joint=step==='joint'&&m.code[1]===key?1:0
 const view=step==='joint'&&m.wrapReady
 const blank=step==='layout'&&m.blank!=null
 return <div className="jobArmStep" data-testid="arm-operation">
   {step==='bend'&&<ArmRehearsal m={m} index={Number(key)-1}/>}
   {view&&<MemberInspect m={m} locked={joint} offSquare={shop.angle==='off'} marks={false}/>}
   <div className="stepInstructions">
    {line.op.details.slice(view?3:step==='bend'?3:0).map((s,i)=><p key={i}>{s}</p>)}
   </div>
   {blank&&<SheetPreview sheet={blankArt(m)}/>}
   {step==='fit'&&m.developed!=null&&<SheetPreview sheet={layoutArt(m)}/>}
 </div>
}
