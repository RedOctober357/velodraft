import React from 'react'
import type {Scene} from '../types'
import type {Frame} from '../linkage/model'
import {placedModels} from '../partModels'
import {modelOutline} from '../scene/referenceOutline'
import {yokeArm} from '../scene/yokeBody'
import {YokeArt} from '../RearArtwork'
import {At} from '../RunningGear'
import {mounted} from './placement'

export function MovingArt({scene,frame,ink}:{scene:Scene,frame:Frame,ink:boolean}){
 const part=mounted(scene,frame)
 if(!part)return null
 const {pose,neutral,saved}=part
 const models=placedModels(neutral).filter(p=>p.model.mount==='yoke')
 const arm=(left:boolean)=>models.some(p=>p.left===left||p.model.side==='whole')?undefined:yokeArm(neutral,left)
 const drive=arm(false),far=arm(true)
 return <g data-moving-yoke={saved.choice} data-yoke-host={saved.on} transform={'translate('+pose.origin.x+' '+pose.origin.y+') rotate('+pose.turn+')'}>
   {(drive||far)&&<YokeArt showJoint scene={neutral} ink={ink} drive={drive} left={far}/>}
   {models.filter(p=>!p.left||p.model.side==='left').map((p,i)=><At key={i} p={p.start} a={p.angle}>
     <path data-placed-part="yoke" d={modelOutline(p.model)} fill={ink?'white':scene.doc.style.frame}
        fillRule="evenodd" stroke="#32445d" strokeWidth={1.1}/>
   </At>)}
 </g>
}
