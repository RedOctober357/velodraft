import React,{useMemo,useState} from 'react'
import {viewCamera} from '../scene/assembly'
import {Viewer} from '../scene/Viewer'
import {turn,Basis,X,Y,Z} from '../scene/model'
import {rockerModel,ShowRocker} from '../scene/rockers'
import {mul,off} from '../math'
import {Side,View,Plate,sideName} from './plates'

export function RockerModel({plate:p,which,side,view,selected}:{plate:Plate,which:ShowRocker,side:Side,view:View,selected:string}){
 const [free,rotated]=useState(false)
 const item=useMemo(()=>{
   const part=rockerModel(p,which,side,view,selected)
   if(!part)return
   const {parts,sign,centers,pitch}=part
   const basis:Basis=[X,mul(Y,sign),mul(Z,sign)]
   const single=which==='plate',split=which==='split'
   const c=turn(basis,split?51:single?24:36,split?-14:-18)
   const camera=viewCamera(parts,c)
   const z=single&&view==='inside'?p.gap/2:p.outer/2+pitch*3
   const at=off(centers[p.key.indexOf(selected)],0,0,side==='drive'?z:-z)
   return {parts,camera,markers:[{at,text:selected,dx:-22,dy:-23,ink:'#aa441b'}]}
 },[p,which,side,view,selected])
 if(!item)return <div className="rpWarnings">No drilled solid available. Check the profile and seat dimensions below.</div>
 return <>
   <div className="rpFace rpOrbit">
    <Viewer parts={item.parts} camera={item.camera} markers={item.markers} ground={false} label="Rocker model"
      orientation={p.key+which+side+view} onRotate={rotated}/>
   </div>
   <div className="rpCaption">
    <b>{free?'Free orbit':sideName(side)+(which==='plate'?' · '+view+' face':' side')}</b>
    <span>{which==='split'?'Separated along each pivot axis · shafts hidden':which==='pair'?'Assembled · fasteners schematic':'Bare plate · check shoulders and pocket faces'}</span>
   </div>
 </>
}
