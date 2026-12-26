import React from 'react'
import type {Scene,V} from './types'
import {installedPart} from './rearPartsData'
import {dropoutBody} from './scene/dropoutBody'
import {yokeArm} from './scene/yokeBody'
import {DropoutArt,YokeArt} from './RearArtwork'
import {placedModels} from './partModels'
import {modelOutline} from './scene/referenceOutline'
import {At,Line,Disc,Bolt} from './RunningGear'
import {add,pt,mid,sub,unit,vec,xy,mul,perp,dist,linePath,shade} from './math'
import {atJoint,hardwareAnchor,jointLines,locateHood,hoodOutline,shoulderRadius} from './scene/stayHardware'

export const hasRearParts=(scene:Scene)=>!scene.s.motion&&!!(scene.doc.design.g.yoke||installedPart(scene.doc,'dropout')||scene.doc.design.g.sliderModel!=='fixed'||scene.s.stayJoints?.length||scene.doc.design.hoods?.length||placedModels(scene).length)
function stem(from:V,to:V,r:number,w:number){
 const n=unit(perp(sub(to,from)))
 return linePath([add(from,mul(n,r)),add(to,mul(n,w)),sub(to,mul(n,w)),sub(from,mul(n,r))],true)
}
// The hardware body is a context sketch. The hood, axial stop, plug
// and socket use the dimensions and positions in the actual design.
export function RearParts({scene,ink,front=false}:{scene:Scene,ink:boolean,front?:boolean}){
 const {s,doc}=scene,{g}=doc.design,k=doc.style
 const axle=s.p.rear,slider=g.sliderModel!=='fixed',axis=vec(slider?g.sliderAxis:0)
 const a=slider?add(axle,mul(axis,g.sliderPosition+(g.sliderOffset||0))):axle,b=slider?sub(a,mul(axis,installedPart(doc,'dropout')?.travel||g.sliderTravel)):axle
 const base=mid(a,b)
 const edge=ink?'#38475a':shade(k.accent,-.45),fill=ink?'white':k.accent,plate=ink?'white':k.frame
 const steel=ink?'white':shade(k.accent,.15)
 const drawings=front?[]:placedModels(scene).filter(p=>!p.left||p.model.side==='left')
   .map(p=>({...p,path:modelOutline(p.model)})).filter(p=>p.path)
 const drop=drawings.some(p=>p.model.mount==='dropout'&&!p.left)
 const yoke=drawings.some(p=>p.model.mount==='yoke'&&!p.left)
 const body=!front&&!drop?dropoutBody(scene):undefined
 const drive=!front&&!yoke?yokeArm(scene,false):undefined
 const far=drive&&g.yokeSplit&&!drawings.some(q=>q.left&&q.model.mount==='yoke')?yokeArm(scene,true):undefined
 const style={stroke:edge,strokeWidth:ink?1.25:1.4,fill}
 return <g data-hardware-view={front?'outside':'body'} data-outline={ink&&!front?'dropout':undefined} strokeLinejoin="round">
   {!front&&<>
     {drawings.map((p,i)=><At key={i} p={p.start} a={p.angle}>
        <path data-placed-part={p.model.mount} d={p.path} {...style} fill={steel} fillRule="evenodd" opacity={p.left?.47:1} strokeWidth={ink?1:.85}/>
     </At>)}
     {!drop&&!body&&['cs','ss'].map(id=>{
        const f=atJoint(s,id,'A'),pad=doc.design.hoods?.find(h=>h.id===id),at=hardwareAnchor(scene,id,'A')
        const target=pad?sub(at,mul(vec(pad.clock+locateHood(scene,pad).axis),1)):at
        return <path key={id} d={stem(base,target,15,f?shoulderRadius(f):pad?Math.min(5,pad.od/5):7)} {...style} fill={plate}/>
     })}
     {drive?<YokeArt scene={scene} ink={ink} drive={drive} left={far}/>:!yoke&&g.yoke&&<path d={stem(s.p.bb,hardwareAnchor(scene,'cs','B'),14,10)} {...style}/>}
     {body&&<DropoutArt scene={scene} body={body} ink={ink}/>}
     {!drop&&slider&&!body?<><Line a={a} b={b} w={31} c={edge}/><Line a={a} b={b} w={28.5} c={plate}/><Line a={a} b={b} w={g.rearAxle+1.5} c={edge}/><Line a={a} b={b} w={g.rearAxle} c={fill}/></>:null}
     {!drop&&!body&&<Disc p={axle} r={15} fill={fill} stroke={edge} w={1.5}/>}
     {ink?<Disc p={axle} r={g.rearAxle/2} fill="white" stroke={edge} w={1.45}/>:<At p={axle}><Bolt r={9}/></At>}
     {!drop&&!body&&doc.design.hoods?.filter(h=>!h.id.endsWith('L')).map(h=>
       <path key={h.id} data-hood={h.id} d={linePath(hoodOutline(locateHood(scene,h)),true)} {...style} fill={steel}/>)}
   </>}
   {s.stayJoints?.filter(f=>!f.spec.id.endsWith('L')).map(f=>{
      const {spec:j}=f,z=jointLines(f),socket=j.kind==='socket'
      return <g key={j.id+j.end} data-interface={j.id+'-'+j.end+'-'+j.kind}>
        {!front&&!(j.end==='A'?drop:yoke||drive&&!drive.measured)&&<path d={linePath(z.base,true)} {...style} fill={steel}/>}
        {socket===front&&(socket||!(j.end==='A'?drop:yoke))&&j.depth>0&&j.diameter>0&&<path d={linePath(z.part,true)} {...style} fill={socket&&!j.wall?'none':steel} strokeDasharray={socket&&!j.wall?'2 2':undefined}/>}
      </g>
   })}
 </g>
}
